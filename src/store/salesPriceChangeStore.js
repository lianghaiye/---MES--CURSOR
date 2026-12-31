import { reactive, watch } from 'vue'
import { persistJson } from '@/utils/safeStorage'
import dayjs from 'dayjs'
import { getSalesOrderById, recalcOrderAmounts } from '@/store/salesOrderStore'
import { syncIndustrialLabelsAfterOrderQtyChange } from '@/store/industrialLabelStore'
import { AUTO_APPROVE_TYPES, isAutoApproveEnabled } from '@/store/functionParamStore'
import { recalcSalesLinePricing } from '@/utils/salesOrderPricing'
import {
  ORDER_CHANGE_HEADER_KEYS,
  PRICE_CHANGE_STATUS,
  isCustomerChanged,
  isOrderChangeHeaderChanged,
  isPriceChangeLineChanged,
  normalizePriceChangeRecord,
  normalizeReasonTypes,
  recalcPriceChangeLine,
  snapshotOrderChangeHeader,
  summarizePriceChangeLines,
} from '@/utils/salesPriceChange'
import {
  SALES_ORDER_STATUS,
  SALES_ORDER_DISPLAY_STATUS,
  normalizeSalesOrderProgressStatus,
} from '@/utils/salesOrderStatus'
import { ensureSalesApprovalDemoPriceChanges } from '@/mock/salesApprovalDemoSeed'
import { ensureSalesOrderChangeFullDiffDemoPriceChanges } from '@/mock/salesOrderChangeFullDiffDemoSeed'

const STORAGE_KEY = 'i_doms_sales_price_changes'
const DATA_VERSION = 4

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.orders)) return null
    const version = Number(parsed.version)
    if (!Number.isFinite(version) || version < 1 || version > DATA_VERSION) return null
    return parsed.orders.map((record) => normalizePriceChangeRecord(record))
  } catch {
    /* ignore */
  }
  return null
}

function persist() {
  persistJson(STORAGE_KEY, {
    version: DATA_VERSION,
    orders: salesPriceChangeState.orders,
  })
}

function buildSeed() {
  return [
    normalizePriceChangeRecord({
      id: 'spc-seed-1',
      changeNo: 'JGBG20260515001',
      salesOrderId: 'so-seed-1',
      salesOrderNo: '1-20260512-005',
      status: PRICE_CHANGE_STATUS.APPROVED,
      reasonType: '设计变更',
      reason: '客户确认叶轮材质升级，未发货部分按新单价执行。',
      oldCustomerName: '山东化工泵业集团',
      newCustomerName: '山东化工泵业集团',
      taxModeExcluding: true,
      lines: [
        {
          salesLineId: 'line-seed-1a',
          productCode: 'CP2610001',
          productName: '清水离心泵 ISG50-160',
          specModel: 'ISG50-160',
          material: '铸铁',
          unit: '台',
          qty: 3,
          taxRate: 13,
          listUnitPriceExTax: 9800,
          oldUnitPriceExTax: 9800,
          oldUnitPriceInTax: 11074,
          newUnitPriceExTax: 10800,
          newUnitPriceInTax: 12204,
          oldLineDiscountRate: 1,
          newLineDiscountRate: 1.102,
        },
      ],
      creator: '王芳',
      createdAt: '2026-05-15 11:20',
      submitter: '王芳',
      submittedAt: '2026-05-15 11:20',
      approver: 'admin1',
      approvedAt: '2026-05-15 14:05',
      opinion: '同意按材质升级调价',
    }),
  ]
}

const stored = loadFromStorage()

export const salesPriceChangeState = reactive({
  // 审批演示变更 + 全字段改动演示变更（按 id 注入/覆盖）
  orders: ensureSalesOrderChangeFullDiffDemoPriceChanges(
    ensureSalesApprovalDemoPriceChanges(stored || buildSeed()),
  ),
})

watch(() => salesPriceChangeState.orders, persist, { deep: true })

function nextChangeNo() {
  const prefix = `JGBG${dayjs().format('YYYYMMDD')}`
  const seq =
    salesPriceChangeState.orders.filter((o) => String(o.changeNo || '').startsWith(prefix)).length +
    1
  return `${prefix}${String(seq).padStart(3, '0')}`
}

export function listPriceChangesByOrderId(salesOrderId) {
  return (salesPriceChangeState.orders || [])
    .filter((o) => o.salesOrderId === salesOrderId)
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

export function getPriceChangeById(id) {
  return (salesPriceChangeState.orders || []).find((o) => o.id === id) || null
}

export function listAllPriceChanges() {
  return (salesPriceChangeState.orders || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

export function getPendingPriceChange(salesOrderId) {
  return (
    (salesPriceChangeState.orders || []).find(
      (o) => o.salesOrderId === salesOrderId && o.status === PRICE_CHANGE_STATUS.PENDING,
    ) || null
  )
}

/** 草稿或待审均视为占用：同一订单不可再开新变更 */
export function getBlockingPriceChange(salesOrderId) {
  return (
    (salesPriceChangeState.orders || []).find(
      (o) =>
        o.salesOrderId === salesOrderId &&
        (o.status === PRICE_CHANGE_STATUS.PENDING || o.status === PRICE_CHANGE_STATUS.DRAFT),
    ) || null
  )
}

/**
 * 订单变更状态（变更单选择器等仍可用；销售订单列表已并入单据状态列）
 * 未发起 → `-`；草稿 → `变更草稿`；待审核 → `变更审核中`；最近一次已审结 → `已通过` / `已拒绝`
 */
export function resolveSalesOrderChangeStatus(salesOrderId) {
  if (!salesOrderId) return '-'
  if (getPendingPriceChange(salesOrderId)) return '变更审核中'
  const draft = (salesPriceChangeState.orders || []).find(
    (o) => o.salesOrderId === salesOrderId && o.status === PRICE_CHANGE_STATUS.DRAFT,
  )
  if (draft) return '变更草稿'
  const latest = listPriceChangesByOrderId(salesOrderId)[0]
  if (!latest) return '-'
  if (latest.status === PRICE_CHANGE_STATUS.APPROVED) return '已通过'
  if (latest.status === PRICE_CHANGE_STATUS.REJECTED) return '已拒绝'
  return '-'
}

/**
 * 销售订单「单据状态」展示值：待审变更覆盖为「变更中」，驳回为「拒绝变更」，通过后回落落库态。
 * 草稿变更不覆盖（仍显示进行中等）。不改写 order.progressStatus(单据状态)。
 * @param {object|null} order 销售订单
 * @returns {string}
 */
export function resolveSalesOrderDisplayProgressStatus(order) {
  const base = normalizeSalesOrderProgressStatus(order?.progressStatus)
  const id = order?.id
  if (!id) return base
  // 仅待审 → 「变更中」；草稿仍展示进行中等落库态
  if (getPendingPriceChange(id)) return SALES_ORDER_DISPLAY_STATUS.CHANGE_IN_PROGRESS
  const latest = listPriceChangesByOrderId(id)[0]
  // 最近一次已驳回且当前无待审 → 「拒绝变更」
  if (latest?.status === PRICE_CHANGE_STATUS.REJECTED) {
    return SALES_ORDER_DISPLAY_STATUS.CHANGE_REJECTED
  }
  // 已通过 / 草稿占用 / 已作废 / 无变更 → 落库 progressStatus
  return base
}

export function getPendingPriceChangeDeliveryBlock(salesOrderId) {
  const pending = getPendingPriceChange(salesOrderId)
  if (!pending) return ''
  return `存在待审核的订单变更「${pending.changeNo}」，请先完成审核后再申请发货`
}

export function canApplySalesPriceChange(order) {
  return normalizeSalesOrderProgressStatus(order?.progressStatus) === SALES_ORDER_STATUS.IN_PROGRESS
}

/**
 * 组装并校验变更内容；成功返回 payload，失败返回 { ok:false }
 * asDraft 为 true 时仍校验「至少改一项」，便于草稿可再次提交
 */
function buildSalesPriceChangePayload({
  salesOrder,
  lines,
  reasonType,
  reason,
  taxModeExcluding = true,
  oldCustomerName = '',
  newCustomerName = '',
  headerOld = null,
  headerNew = null,
}) {
  if (!canApplySalesPriceChange(salesOrder)) {
    return { ok: false, message: '仅「进行中」的销售订单可申请订单变更' }
  }
  const prepared = (lines || []).map((row) => {
    const next = { ...row }
    delete next._newDiscountPercent
    return recalcPriceChangeLine(next, {
      taxModeExcluding: taxModeExcluding !== false,
      editMode: 'unitPrice',
    })
  })
  const overOccupied = prepared.find(
    (row) => Number(row.newQty) + 1e-9 < (Number(row.appliedShipQty) || 0),
  )
  if (overOccupied) {
    return {
      ok: false,
      message: `「${overOccupied.productName || overOccupied.productCode}」销售数量不能小于已占用发货数量 ${overOccupied.appliedShipQty}`,
    }
  }
  const summary = summarizePriceChangeLines(prepared)
  const originHeader = snapshotOrderChangeHeader(headerOld || salesOrder)
  const nextHeader = snapshotOrderChangeHeader({
    ...(headerNew || salesOrder),
    customerName: newCustomerName || headerNew?.customerName || salesOrder?.customerName,
  })
  const originCustomer = String(
    oldCustomerName || originHeader.customerName || salesOrder?.customerName || '',
  ).trim()
  const nextCustomer = String(newCustomerName || nextHeader.customerName || originCustomer).trim()
  nextHeader.customerName = nextCustomer
  const customerChanged = isCustomerChanged({
    oldCustomerName: originCustomer,
    newCustomerName: nextCustomer,
  })
  const headerChanged = isOrderChangeHeaderChanged(originHeader, nextHeader)
  if (!summary.changedCount && !customerChanged && !headerChanged) {
    return { ok: false, message: '请至少修改一项基本信息或一行明细' }
  }
  const reasons = normalizeReasonTypes(reasonType)
  if (!reasons.length) {
    return { ok: false, message: '请选择变更原因' }
  }
  if (!nextCustomer) {
    return { ok: false, message: '请选择客户名称' }
  }
  return {
    ok: true,
    prepared,
    summary,
    originHeader,
    nextHeader,
    originCustomer,
    nextCustomer,
    reasons,
    taxModeExcluding: taxModeExcluding !== false,
    reasonText: String(reason || '').trim(),
  }
}

/**
 * 新建订单变更；asDraft=true 暂存草稿，否则直接进待审核
 */
export function submitSalesPriceChange({
  salesOrder,
  lines,
  reasonType,
  reason,
  taxModeExcluding = true,
  oldCustomerName = '',
  newCustomerName = '',
  headerOld = null,
  headerNew = null,
  operator = 'admin1',
  asDraft = false,
}) {
  if (getBlockingPriceChange(salesOrder.id)) {
    return { ok: false, message: '已有草稿或待审核的订单变更，请先处理后再发起' }
  }
  const built = buildSalesPriceChangePayload({
    salesOrder,
    lines,
    reasonType,
    reason,
    taxModeExcluding,
    oldCustomerName,
    newCustomerName,
    headerOld,
    headerNew,
  })
  if (!built.ok) return built

  const now = dayjs().format('YYYY-MM-DD HH:mm')
  const record = {
    id: `spc-${Date.now()}`,
    changeNo: nextChangeNo(),
    salesOrderId: salesOrder.id,
    salesOrderNo: salesOrder.orderNo,
    status: asDraft ? PRICE_CHANGE_STATUS.DRAFT : PRICE_CHANGE_STATUS.PENDING,
    reasonType: built.reasons,
    reason: built.reasonText,
    taxModeExcluding: built.taxModeExcluding,
    oldCustomerName: built.originCustomer,
    newCustomerName: built.nextCustomer,
    headerOld: built.originHeader,
    headerNew: built.nextHeader,
    lines: built.prepared,
    oldAmountExTax: built.summary.oldAmountExTax,
    newAmountExTax: built.summary.newAmountExTax,
    deltaAmountExTax: built.summary.deltaAmountExTax,
    oldAmountInTax: built.summary.oldAmountInTax,
    newAmountInTax: built.summary.newAmountInTax,
    deltaAmountInTax: built.summary.deltaAmountInTax,
    creator: operator,
    createdAt: now,
    submitter: asDraft ? '' : operator,
    submittedAt: asDraft ? '' : now,
    approver: '',
    approvedAt: '',
    opinion: '',
    autoApproved: false,
  }
  salesPriceChangeState.orders.unshift(record)
  persist()

  if (asDraft) {
    return { ok: true, record, message: '已暂存为草稿' }
  }

  if (isAutoApproveEnabled(AUTO_APPROVE_TYPES.SALES_ORDER_PRICE_CHANGE)) {
    const approved = approveSalesPriceChange(record.id, operator, '系统自动审批通过', {
      autoApproved: true,
    })
    if (!approved.ok) return approved
    return {
      ok: true,
      record: approved.change,
      autoApproved: true,
      message: approved.message
        ? approved.message.replace('订单变更已通过', '订单变更已自动审批通过')
        : '订单变更已自动审批通过，订单信息已更新',
    }
  }

  return { ok: true, record, message: '订单变更已提交审核' }
}

/** 更新草稿/已驳回变更单内容（不改状态） */
export function updateSalesPriceChange(
  id,
  {
    salesOrder,
    lines,
    reasonType,
    reason,
    taxModeExcluding = true,
    oldCustomerName = '',
    newCustomerName = '',
    headerOld = null,
    headerNew = null,
  },
) {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (
    change.status !== PRICE_CHANGE_STATUS.DRAFT &&
    change.status !== PRICE_CHANGE_STATUS.REJECTED
  ) {
    return { ok: false, message: '仅草稿或已驳回可编辑' }
  }
  const order = salesOrder || getSalesOrderById(change.salesOrderId)
  if (!order) return { ok: false, message: '销售订单不存在' }
  const built = buildSalesPriceChangePayload({
    salesOrder: order,
    lines,
    reasonType,
    reason,
    taxModeExcluding,
    oldCustomerName,
    newCustomerName,
    headerOld,
    headerNew,
  })
  if (!built.ok) return built

  change.reasonType = built.reasons
  change.reason = built.reasonText
  change.taxModeExcluding = built.taxModeExcluding
  change.oldCustomerName = built.originCustomer
  change.newCustomerName = built.nextCustomer
  change.headerOld = built.originHeader
  change.headerNew = built.nextHeader
  change.lines = built.prepared
  change.oldAmountExTax = built.summary.oldAmountExTax
  change.newAmountExTax = built.summary.newAmountExTax
  change.deltaAmountExTax = built.summary.deltaAmountExTax
  change.oldAmountInTax = built.summary.oldAmountInTax
  change.newAmountInTax = built.summary.newAmountInTax
  change.deltaAmountInTax = built.summary.deltaAmountInTax
  persist()
  return { ok: true, change, message: '已保存' }
}

/** 草稿/已驳回 → 待审核（列表「提交审核 / 再次提交」） */
export function submitExistingSalesPriceChange(id, operator = 'admin1') {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (
    change.status !== PRICE_CHANGE_STATUS.DRAFT &&
    change.status !== PRICE_CHANGE_STATUS.REJECTED
  ) {
    return { ok: false, message: '仅草稿或已驳回可提交审核' }
  }
  const now = dayjs().format('YYYY-MM-DD HH:mm')
  change.status = PRICE_CHANGE_STATUS.PENDING
  change.submitter = operator
  change.submittedAt = now
  change.approver = ''
  change.approvedAt = ''
  change.opinion = ''
  change.autoApproved = false
  persist()

  if (isAutoApproveEnabled(AUTO_APPROVE_TYPES.SALES_ORDER_PRICE_CHANGE)) {
    const approved = approveSalesPriceChange(change.id, operator, '系统自动审批通过', {
      autoApproved: true,
    })
    if (!approved.ok) return approved
    return {
      ok: true,
      record: approved.change,
      autoApproved: true,
      message: approved.message
        ? approved.message.replace('订单变更已通过', '订单变更已自动审批通过')
        : '订单变更已自动审批通过，订单信息已更新',
    }
  }
  return { ok: true, record: change, message: '订单变更已提交审核' }
}

/** 待审核 → 草稿（撤消审核） */
export function withdrawSalesPriceChange(id) {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (change.status !== PRICE_CHANGE_STATUS.PENDING) {
    return { ok: false, message: '仅待审核单据可撤消审核' }
  }
  change.status = PRICE_CHANGE_STATUS.DRAFT
  change.submitter = ''
  change.submittedAt = ''
  change.approver = ''
  change.approvedAt = ''
  change.opinion = ''
  change.autoApproved = false
  persist()
  return { ok: true, change, message: '已撤消为草稿' }
}

/** 仅草稿/已驳回可作废；待审须先撤消审核 */
export function cancelSalesPriceChange(id) {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (
    change.status !== PRICE_CHANGE_STATUS.DRAFT &&
    change.status !== PRICE_CHANGE_STATUS.REJECTED
  ) {
    return { ok: false, message: '待审变更单请先撤消审核后再作废' }
  }
  change.status = PRICE_CHANGE_STATUS.CANCELLED
  persist()
  return { ok: true, change, message: '已作废' }
}

function applyApprovedPrices(change) {
  const order = getSalesOrderById(change.salesOrderId)
  if (!order) return { ok: false, message: '销售订单不存在' }
  const lineMap = new Map((order.lineItems || []).map((l) => [l.id, l]))
  const taxModeExcluding = change.taxModeExcluding !== false
  const headerNew = change.headerNew
  if (headerNew) {
    ORDER_CHANGE_HEADER_KEYS.forEach((key) => {
      if (headerNew[key] === undefined) return
      order[key] = headerNew[key]
    })
  } else if (isCustomerChanged(change)) {
    order.customerName = String(change.newCustomerName || '').trim()
  }
  for (const row of change.lines || []) {
    const line = lineMap.get(row.salesLineId)
    if (!line || !isPriceChangeLineChanged(row)) continue
    const nextQty = Number(row.newQty)
    if (Number.isFinite(nextQty)) {
      line.salesQty = nextQty
      line.qty = nextQty
    }
    if (row.newDeliveryDate != null) {
      line.deliveryDate = String(row.newDeliveryDate || '').slice(0, 10)
    }
    if (row.newSupplementDesc != null) {
      line.supplementDesc = String(row.newSupplementDesc || '')
    }
    if (row.newTaxRate != null && row.newTaxRate !== '') {
      line.taxRate = Number(row.newTaxRate) || 0
    }
    line.cancelled = Boolean(row.cancelled)
    if (taxModeExcluding) {
      const newEx = Number(row.newUnitPriceExTax)
      if (Number.isFinite(newEx)) line.unitPriceExTax = newEx
      recalcSalesLinePricing(line, { taxModeExcluding: true, editMode: 'unitPrice' })
    } else {
      const newIn = Number(row.newUnitPriceInTax)
      line.unitPriceInTax = Number.isFinite(newIn) ? newIn : Number(line.unitPriceInTax) || 0
      recalcSalesLinePricing(line, { taxModeExcluding: false, editMode: 'unitPrice' })
    }
  }
  recalcOrderAmounts(order)
  return { ok: true, order }
}

export function approveSalesPriceChange(id, operator = 'admin1', opinion = '', extra = {}) {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (change.status !== PRICE_CHANGE_STATUS.PENDING) {
    return { ok: false, message: '仅待审核单据可通过' }
  }
  const applied = applyApprovedPrices(change)
  if (!applied.ok) return applied

  let industrialHint = ''
  try {
    const qtyTouchedLineIds = (change.lines || [])
      .filter((row) => {
        if (!isPriceChangeLineChanged(row)) return false
        if (row.cancelled) return true
        const oldQty = Number(row.oldQty)
        const newQty = Number(row.newQty)
        return Number.isFinite(newQty) && (!Number.isFinite(oldQty) || oldQty !== newQty)
      })
      .map((row) => row.salesLineId)
      .filter(Boolean)
    if (qtyTouchedLineIds.length) {
      const syncRes = syncIndustrialLabelsAfterOrderQtyChange(applied.order, {
        operator,
        lineIds: qtyTouchedLineIds,
        remark: `订单变更 ${change.changeNo || ''} 数量调整补申请 SN`.trim(),
        voidReason: `订单变更 ${change.changeNo || ''} 数量减少作废多余 SN`.trim(),
      })
      if (syncRes?.message && syncRes.message !== '工业标识数量无需调整') {
        industrialHint = syncRes.message
      }
    }
  } catch {
    industrialHint = '工业标识同步异常，请在订单详情核对 SN'
  }

  change.status = PRICE_CHANGE_STATUS.APPROVED
  change.approver = operator
  change.approvedAt = dayjs().format('YYYY-MM-DD HH:mm')
  change.opinion = opinion || '同意'
  change.autoApproved = Boolean(extra.autoApproved)
  persist()
  const message = industrialHint
    ? `订单变更已通过，订单信息已更新；${industrialHint}`
    : '订单变更已通过，订单信息已更新'
  return { ok: true, change, message, industrialHint }
}

export function rejectSalesPriceChange(id, operator = 'admin1', opinion = '') {
  const change = salesPriceChangeState.orders.find((o) => o.id === id)
  if (!change) return { ok: false, message: '订单变更单不存在' }
  if (change.status !== PRICE_CHANGE_STATUS.PENDING) {
    return { ok: false, message: '仅待审核单据可驳回' }
  }
  change.status = PRICE_CHANGE_STATUS.REJECTED
  change.approver = operator
  change.approvedAt = dayjs().format('YYYY-MM-DD HH:mm')
  change.opinion = opinion || '驳回'
  persist()
  return { ok: true, change, message: '订单变更已驳回' }
}
