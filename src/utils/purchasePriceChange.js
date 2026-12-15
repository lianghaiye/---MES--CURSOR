/**
 * 采购订单变更：状态、重算、汇总、审批展示
 * 支持调价、取消行、改数量/交期、整单换供应商（Mock）
 */
import { formatNumber, formatQtyUnit, roundNumber } from '@/utils/numberFormat'
import { hasSettleUnit, resolvePricingQty } from '@/utils/settleUnit'
import {
  calcPoLineInboundSettleQty,
  calcPoLineReceivedQty,
  poLineHasReceiptOrInboundDoc,
} from '@/utils/purchaseLineInbound'

export const PURCHASE_PRICE_CHANGE_STATUS = {
  DRAFT: '草稿',
  PENDING: '待审核',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已作废',
}

/** 列表筛选项（对标销售订单变更） */
export const purchasePriceChangeStatusOptions = [
  { label: PURCHASE_PRICE_CHANGE_STATUS.DRAFT, value: PURCHASE_PRICE_CHANGE_STATUS.DRAFT },
  { label: PURCHASE_PRICE_CHANGE_STATUS.PENDING, value: PURCHASE_PRICE_CHANGE_STATUS.PENDING },
  { label: PURCHASE_PRICE_CHANGE_STATUS.APPROVED, value: PURCHASE_PRICE_CHANGE_STATUS.APPROVED },
  { label: PURCHASE_PRICE_CHANGE_STATUS.REJECTED, value: PURCHASE_PRICE_CHANGE_STATUS.REJECTED },
  { label: PURCHASE_PRICE_CHANGE_STATUS.CANCELLED, value: PURCHASE_PRICE_CHANGE_STATUS.CANCELLED },
]

export const PURCHASE_PRICE_CHANGE_REASON_OPTIONS = [
  { value: '供应商调价', label: '供应商调价' },
  { value: '材质变更', label: '材质变更' },
  { value: '汇率调整', label: '汇率调整' },
  { value: '合同议价', label: '合同议价' },
  { value: '交期调整', label: '交期调整' },
  { value: '其他', label: '其他' },
]

/** 采购订单变更可改的基本信息（不含采购单号） */
export const PURCHASE_ORDER_CHANGE_HEADER_KEYS = [
  'applyType',
  'urgency',
  'salesOrderNo',
  'workOrderNo',
  'contractNo',
  'purchaser',
  'supplier',
  'contactPerson',
  'contactPhone',
  'settlementType',
  'settlementMethod',
  'settlementCycle',
  'deliveryMethod',
  'leadTimeDays',
  'deliveryDate',
  'receivingWarehouse',
  'shippingAddress',
  'remark',
]

export const PURCHASE_ORDER_CHANGE_HEADER_LABELS = {
  applyType: '采购类型',
  urgency: '紧急度',
  salesOrderNo: '销售订单',
  workOrderNo: '生产工单',
  contractNo: '合同编号',
  purchaser: '采购员',
  supplier: '供应商',
  contactPerson: '联系人',
  contactPhone: '联系方式',
  settlementType: '结算类型',
  settlementMethod: '结算方式',
  settlementCycle: '结算周期',
  deliveryMethod: '交货方式',
  leadTimeDays: '供货期/天',
  deliveryDate: '交货日期',
  receivingWarehouse: '收货仓库',
  shippingAddress: '交货地址',
  remark: '备注',
}

function purchaseHeaderScalar(key, value) {
  if (key === 'leadTimeDays') {
    if (value == null || value === '') return null
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }
  if (key === 'deliveryDate') {
    if (!value) return ''
    if (typeof value?.format === 'function') return value.format('YYYY-MM-DD')
    return String(value).slice(0, 10)
  }
  if (value == null || value === undefined) return ''
  return value
}

export function snapshotPurchaseOrderChangeHeader(order = {}) {
  const snap = {}
  PURCHASE_ORDER_CHANGE_HEADER_KEYS.forEach((key) => {
    snap[key] = purchaseHeaderScalar(key, order[key])
  })
  return snap
}

export function isPurchaseOrderChangeHeaderChanged(oldHeader = {}, newHeader = {}) {
  return PURCHASE_ORDER_CHANGE_HEADER_KEYS.some(
    (key) =>
      String(purchaseHeaderScalar(key, oldHeader[key]) ?? '') !==
      String(purchaseHeaderScalar(key, newHeader[key]) ?? ''),
  )
}

function formatPurchaseHeaderDiffValue(key, value) {
  const v = purchaseHeaderScalar(key, value)
  if (key === 'leadTimeDays') {
    if (v == null || v === '') return '—'
    return String(v)
  }
  if (v == null || v === '') return '—'
  return String(v)
}

export function listPurchaseOrderChangeHeaderDiffs(oldHeader = {}, newHeader = {}) {
  return PURCHASE_ORDER_CHANGE_HEADER_KEYS.filter(
    (key) =>
      String(purchaseHeaderScalar(key, oldHeader[key]) ?? '') !==
      String(purchaseHeaderScalar(key, newHeader[key]) ?? ''),
  ).map((key) => ({
    key,
    label: PURCHASE_ORDER_CHANGE_HEADER_LABELS[key] || key,
    oldValue: formatPurchaseHeaderDiffValue(key, oldHeader[key]),
    newValue: formatPurchaseHeaderDiffValue(key, newHeader[key]),
  }))
}

export function formatPurchaseOrderChangeHeaderValue(key, value) {
  return formatPurchaseHeaderDiffValue(key, value)
}

/** 变更单号前缀：采购价格变更 */
export const PURCHASE_PRICE_CHANGE_NO_PREFIX = 'CGJGBG'

export function purchasePriceChangeStatusColor(status) {
  if (status === PURCHASE_PRICE_CHANGE_STATUS.APPROVED) return 'success'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.REJECTED) return 'error'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.PENDING) return 'warning'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.DRAFT) return 'default'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.CANCELLED) return 'default'
  return 'default'
}

/** 变更原因展示（采购为单选字符串） */
export function formatPurchasePriceChangeReason(reasonType) {
  const text = String(reasonType || '').trim()
  return text || '—'
}

/**
 * 单据状态列展示覆盖态（对齐销售，不写回 order.status）
 * - 变更中：仅待审变更
 * - 拒绝变更：最近一次已驳回且当前无待审
 */
export const ORDER_CHANGE_DISPLAY_STATUS = {
  CHANGE_IN_PROGRESS: '变更中',
  CHANGE_REJECTED: '拒绝变更',
}

/** 采购订单列表「变更状态」展示文案（独立列已弃用，保留兼容） */
export function purchaseOrderChangeStatusLabel(status) {
  if (status === PURCHASE_PRICE_CHANGE_STATUS.PENDING) return '变更审核中'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.APPROVED) return '已通过'
  if (status === PURCHASE_PRICE_CHANGE_STATUS.REJECTED) return '已拒绝'
  return '-'
}

export function purchaseOrderChangeStatusColor(label) {
  if (label === '已通过') return 'success'
  if (label === '已拒绝' || label === '拒绝变更' || label === '变更已拒绝') return 'error'
  if (label === '变更审核中' || label === '变更中') return 'warning'
  return 'default'
}

/** 采购/外协单据状态 Tag 色（含变更覆盖态） */
export function purchaseOrderDisplayStatusColor(status) {
  const map = {
    草稿: 'processing',
    待提交: 'default',
    待审核: 'default',
    进行中: 'processing',
    已拒绝: 'error',
    已完成: 'success',
    已终结: 'warning',
    已作废: 'default',
    变更中: 'warning',
    拒绝变更: 'error',
    变更已拒绝: 'error',
  }
  return map[status] || 'default'
}

export function round2(n) {
  const r = roundNumber(Number(n) || 0, 4)
  return Number.isFinite(r) ? r : 0
}

export function lineChangeAmount(qty, unitPrice) {
  return round2((Number(qty) || 0) * (Number(unitPrice) || 0))
}

function deriveInTax(ex, taxRate) {
  return round2((Number(ex) || 0) * (1 + (Number(taxRate) || 0) / 100))
}

function deriveExTax(inc, taxRate) {
  const rate = Number(taxRate) || 0
  const inTax = Number(inc) || 0
  return rate >= 0 ? round2(inTax / (1 + rate / 100)) : round2(inTax)
}

/** 行上已收货 / 已入库数量（发起时快照，用于数量下限校验） */
export function calcPoLineReceivedOrInboundQty(order, line) {
  const received = calcPoLineReceivedQty(order, line)
  const inbound = calcPoLineInboundSettleQty(order, line)
  return Math.max(received, inbound)
}

/** 订单任一明细已有收货/入库则禁止整单换供应商 */
export function purchaseOrderHasAnyReceiptOrInbound(order) {
  for (const line of order?.lineItems || []) {
    if (poLineHasReceiptOrInboundDoc(order, line)) return true
    if (calcPoLineReceivedOrInboundQty(order, line) > 1e-9) return true
  }
  return false
}

/** 头供应商是否变更：newSupplierId 有值且不等于 oldSupplierId */
export function isPurchasePriceChangeSupplierChanged(record = {}) {
  const oldId = String(record.oldSupplierId || record.supplierName || '').trim()
  const newId = String(record.newSupplierId || '').trim()
  return Boolean(newId) && newId !== oldId
}

/** 从采购订单解析供应商快照（Mock 用供应商名称作 id） */
export function resolvePurchasePriceChangeSupplierFields(order) {
  const name = String(order?.supplier || '').trim()
  return {
    supplierName: name,
    oldSupplierId: name,
    oldSupplierName: name,
    newSupplierId: '',
    newSupplierName: '',
  }
}

/** 行交期：行无则取头 deliveryDate */
function resolveLineDeliveryDate(order, line) {
  return String(line?.deliveryDate || order?.deliveryDate || '').trim() || ''
}

/** 未取消行行交期的最晚值，用于回写订单头 deliveryDate */
export function resolveLatestDeliveryDateFromLines(lines = []) {
  const dates = (lines || [])
    .filter((row) => !row.cancelled)
    .map((row) => String(row.newDeliveryDate || row.deliveryDate || '').trim())
    .filter(Boolean)
  if (!dates.length) return ''
  return [...dates].sort().pop()
}

/** 未生成收货/入库单时才可「取消行」 */
export function canCancelPurchasePriceChangeLine(row) {
  if (!row || row.cancelled || row.oldCancelled) return false
  return !row.hasReceiptOrInbound
}

export function isPurchasePriceChangeLineChanged(row) {
  if (!row) return false
  if (Boolean(row.cancelled) !== Boolean(row.oldCancelled)) return true
  const numericChecks = [
    [row.newUnitPriceExTax, row.oldUnitPriceExTax],
    [row.newUnitPriceInTax, row.oldUnitPriceInTax],
    [row.newQty, row.oldQty],
    [row.newPurchaseQty, row.oldPurchaseQty],
  ]
  if (numericChecks.some(([a, b]) => Math.abs((Number(a) || 0) - (Number(b) || 0)) > 1e-9)) {
    return true
  }
  const oldDate = String(row.oldDeliveryDate || '').trim()
  const newDate = String(row.newDeliveryDate || '').trim()
  if (oldDate !== newDate) return true
  return false
}

export function buildPurchasePriceChangeDraftLines(order) {
  return (order?.lineItems || [])
    .filter((line) => line.productName || line.itemName || line.productCode || line.itemCode)
    .map((line) => {
      const qty = resolvePricingQty(line)
      const taxRate = Number(line.taxRate) || 0
      const oldUnitPriceExTax = round2(Number(line.unitPriceExTax) || 0)
      const oldUnitPriceInTax = round2(
        Number(line.unitPriceInTax) || deriveInTax(oldUnitPriceExTax, taxRate),
      )
      const alreadyCancelled = Boolean(line.cancelled)
      const receivedOrInboundQty = calcPoLineReceivedOrInboundQty(order, line)
      const deliveryDate = resolveLineDeliveryDate(order, line)
      const purchaseUnit = String(line.unit || line.purchaseUnit || '').trim()
      const settleUnit = String(line.settleUnit || '').trim()
      const purchaseQty = Number(line.purchaseQty) || 0
      const row = {
        poLineId: line.id,
        productCode: line.productCode || line.itemCode || '',
        productName: line.productName || line.itemName || '',
        specModel: line.specModel || '',
        material: line.material || '',
        /** 展示/对比用：有结算单位时代表结算单位，否则为采购单位 */
        unit: settleUnit || purchaseUnit,
        purchaseUnit,
        settleUnit,
        qty,
        oldQty: qty,
        newQty: qty,
        purchaseQty,
        oldPurchaseQty: purchaseQty,
        newPurchaseQty: purchaseQty,
        receivedOrInboundQty,
        oldDeliveryDate: deliveryDate,
        newDeliveryDate: deliveryDate,
        taxRate,
        oldCancelled: alreadyCancelled,
        cancelled: alreadyCancelled,
        hasReceiptOrInbound: poLineHasReceiptOrInboundDoc(order, line),
        oldUnitPriceExTax,
        oldUnitPriceInTax,
        newUnitPriceExTax: oldUnitPriceExTax,
        newUnitPriceInTax: oldUnitPriceInTax,
      }
      return recalcPurchasePriceChangeLine(row, { taxModeExcluding: true })
    })
}

export function recalcPurchasePriceChangeLine(row, options = {}) {
  const taxModeExcluding = options.taxModeExcluding !== false
  const oldQty = Number(row.oldQty ?? row.qty) || 0
  let newQty = Number(row.newQty ?? row.qty) || 0
  if (row.cancelled) newQty = 0
  const oldPurchaseQty = Number(row.oldPurchaseQty ?? row.purchaseQty) || 0
  let newPurchaseQty = Number(row.newPurchaseQty ?? row.purchaseQty) || 0
  if (row.cancelled) newPurchaseQty = 0
  // 无结算单位时只有一个数量口径：采购量与计价量保持一致
  // 有结算单位时两边各自实填，互不按换算比例覆盖
  if (!row.cancelled && !hasSettleUnit(row) && Number.isFinite(Number(row.newQty))) {
    newPurchaseQty = newQty
  }
  const taxRate = Number(row.taxRate) || 0
  row.taxRate = taxRate
  row.oldQty = oldQty
  row.newQty = newQty
  row.qty = newQty
  row.oldPurchaseQty = oldPurchaseQty
  row.newPurchaseQty = newPurchaseQty
  row.purchaseQty = newPurchaseQty

  row.oldUnitPriceExTax = round2(Number(row.oldUnitPriceExTax) || 0)
  row.oldUnitPriceInTax = round2(
    Number(row.oldUnitPriceInTax) || deriveInTax(row.oldUnitPriceExTax, taxRate),
  )
  row.oldAmountExTax = lineChangeAmount(oldQty, row.oldUnitPriceExTax)
  row.oldAmountInTax = lineChangeAmount(oldQty, row.oldUnitPriceInTax)

  if (taxModeExcluding) {
    row.newUnitPriceExTax = round2(Number(row.newUnitPriceExTax) || 0)
    row.newUnitPriceInTax = deriveInTax(row.newUnitPriceExTax, taxRate)
  } else {
    row.newUnitPriceInTax = round2(Number(row.newUnitPriceInTax) || 0)
    row.newUnitPriceExTax = deriveExTax(row.newUnitPriceInTax, taxRate)
  }

  row.newAmountExTax = lineChangeAmount(newQty, row.newUnitPriceExTax)
  row.newAmountInTax = lineChangeAmount(newQty, row.newUnitPriceInTax)
  row.deltaAmountExTax = round2(row.newAmountExTax - row.oldAmountExTax)
  row.deltaAmountInTax = round2(row.newAmountInTax - row.oldAmountInTax)
  return row
}

export function summarizePurchasePriceChangeLines(lines = []) {
  const changed = (lines || []).filter(isPurchasePriceChangeLineChanged)
  const oldAmountExTax = round2(
    (lines || []).reduce((s, row) => s + (Number(row.oldAmountExTax) || 0), 0),
  )
  const newAmountExTax = round2(
    (lines || []).reduce((s, row) => s + (Number(row.newAmountExTax) || 0), 0),
  )
  const oldAmountInTax = round2(
    (lines || []).reduce((s, row) => s + (Number(row.oldAmountInTax) || 0), 0),
  )
  const newAmountInTax = round2(
    (lines || []).reduce((s, row) => s + (Number(row.newAmountInTax) || 0), 0),
  )
  return {
    changedCount: changed.length,
    oldAmountExTax,
    newAmountExTax,
    deltaAmountExTax: round2(newAmountExTax - oldAmountExTax),
    oldAmountInTax,
    newAmountInTax,
    deltaAmountInTax: round2(newAmountInTax - oldAmountInTax),
    changedLines: changed,
  }
}

export function normalizePurchasePriceChangeLine(row, taxModeExcluding = true) {
  const next = { ...row }
  if (next.taxRate == null || next.taxRate === '') next.taxRate = 13
  if (next.oldQty == null) next.oldQty = Number(next.qty) || 0
  if (next.newQty == null) next.newQty = Number(next.qty) || 0
  if (next.oldPurchaseQty == null) next.oldPurchaseQty = Number(next.purchaseQty) || 0
  if (next.newPurchaseQty == null) next.newPurchaseQty = Number(next.purchaseQty) || 0
  if (next.settleUnit == null) next.settleUnit = ''
  if (!String(next.purchaseUnit || '').trim()) {
    const u = String(next.unit || '').trim()
    const s = String(next.settleUnit || '').trim()
    // 有结算单位且 unit 已被写成结算单位时，不要误当采购单位
    next.purchaseUnit = s && u === s ? '' : u
  }
  if (next.receivedOrInboundQty == null) next.receivedOrInboundQty = 0
  if (next.oldDeliveryDate == null) next.oldDeliveryDate = ''
  if (next.newDeliveryDate == null) next.newDeliveryDate = next.oldDeliveryDate || ''
  if (next.oldCancelled == null) next.oldCancelled = false
  if (next.cancelled == null) next.cancelled = Boolean(next.oldCancelled)
  if (next.hasReceiptOrInbound == null) next.hasReceiptOrInbound = false
  return recalcPurchasePriceChangeLine(next, { taxModeExcluding })
}

export function normalizePurchasePriceChangeRecord(record) {
  if (!record) return record
  const taxModeExcluding = record.taxModeExcluding !== false
  const lines = (record.lines || []).map((row) =>
    normalizePurchasePriceChangeLine(row, taxModeExcluding),
  )
  const summary = summarizePurchasePriceChangeLines(lines)
  const supplierName = String(record.supplierName || record.oldSupplierName || '').trim()
  const oldSupplierId = String(record.oldSupplierId || supplierName).trim()
  const oldSupplierName = String(record.oldSupplierName || supplierName).trim()
  const newSupplierId = String(record.newSupplierId || '').trim()
  const newSupplierName = String(record.newSupplierName || record.newSupplierId || '').trim()
  const headerOld =
    record.headerOld ||
    snapshotPurchaseOrderChangeHeader({
      supplier: oldSupplierName || oldSupplierId,
    })
  const headerNew =
    record.headerNew ||
    snapshotPurchaseOrderChangeHeader({
      ...headerOld,
      supplier: newSupplierName || newSupplierId || headerOld.supplier,
    })
  return {
    ...record,
    taxModeExcluding,
    supplierName: supplierName || oldSupplierName,
    oldSupplierId,
    oldSupplierName,
    newSupplierId,
    newSupplierName,
    headerOld,
    headerNew,
    lines,
    oldAmountExTax: summary.oldAmountExTax,
    newAmountExTax: summary.newAmountExTax,
    deltaAmountExTax: summary.deltaAmountExTax,
    oldAmountInTax: summary.oldAmountInTax,
    newAmountInTax: summary.newAmountInTax,
    deltaAmountInTax: summary.deltaAmountInTax,
  }
}

function formatGroupedSmartMoney(absVal, maxDecimals = 4) {
  const text = formatNumber(absVal, maxDecimals, { empty: '' })
  if (!text) return '—'
  const neg = text.startsWith('-')
  const raw = neg ? text.slice(1) : text
  const [intPart, dec] = raw.split('.')
  const withSep = Number(intPart).toLocaleString('zh-CN')
  return `${neg ? '-' : ''}${withSep}${dec != null ? `.${dec}` : ''}`
}

export function formatPurchasePriceChangeMoney(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  const prefix = n > 0 ? '+' : n < 0 ? '-' : ''
  return `${prefix}￥${formatGroupedSmartMoney(Math.abs(n))}`
}

export function formatPurchasePriceChangeAbsMoney(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  const sign = n < 0 ? '-' : ''
  return `${sign}￥${formatGroupedSmartMoney(Math.abs(n))}`
}

function scalarDiffer(a, b) {
  return String(a ?? '') !== String(b ?? '')
}

function numDiffer(a, b) {
  return Math.abs((Number(a) || 0) - (Number(b) || 0)) > 1e-9
}

function lineCompareSubject(line) {
  return line?.productName || line?.productCode || '明细'
}

/** 采购变更对比行：基本信息 + 明细可改字段，列结构对齐销售「字段 / 变更前 / 变更后」 */
export function listPurchaseOrderChangeCompareRows(record) {
  const row = normalizePurchasePriceChangeRecord(record)
  if (!row) return []
  const headerOld =
    row.headerOld ||
    snapshotPurchaseOrderChangeHeader({
      supplier: row.oldSupplierName || row.supplierName || row.oldSupplierId,
    })
  const headerNew =
    row.headerNew ||
    snapshotPurchaseOrderChangeHeader({
      ...headerOld,
      supplier:
        row.newSupplierName ||
        row.newSupplierId ||
        headerOld.supplier ||
        row.oldSupplierName ||
        row.supplierName,
    })
  const rows = listPurchaseOrderChangeHeaderDiffs(headerOld, headerNew).map((item) => ({
    field: item.key,
    label: item.label,
    beforeText: item.oldValue,
    afterText: item.newValue,
  }))
  ;(row.lines || []).forEach((line) => {
    const subject = lineCompareSubject(line)
    const id = line.poLineId || subject
    const push = (suffix, label, beforeText, afterText) => {
      rows.push({
        field: `line:${id}:${suffix}`,
        label: `${subject}·${label}`,
        beforeText,
        afterText,
      })
    }
    if (Boolean(line.cancelled) !== Boolean(line.oldCancelled)) {
      push(
        'cancelled',
        '行状态',
        line.oldCancelled ? '已取消' : '未取消',
        line.cancelled ? '已取消' : '未取消',
      )
    }
    if (hasSettleUnit(line)) {
      if (numDiffer(line.newPurchaseQty, line.oldPurchaseQty)) {
        push(
          'purchaseQty',
          '采购数量',
          formatQtyUnit(line.oldPurchaseQty, line.purchaseUnit || line.unit),
          formatQtyUnit(line.newPurchaseQty, line.purchaseUnit || line.unit),
        )
      }
      if (numDiffer(line.newQty, line.oldQty)) {
        push(
          'settleQty',
          '结算数量',
          formatQtyUnit(line.oldQty, line.settleUnit || line.unit),
          formatQtyUnit(line.newQty, line.settleUnit || line.unit),
        )
      }
    } else if (numDiffer(line.newQty, line.oldQty) || numDiffer(line.newPurchaseQty, line.oldPurchaseQty)) {
      const oldQ = line.oldPurchaseQty ?? line.oldQty
      const newQ = line.newPurchaseQty ?? line.newQty
      push(
        'qty',
        '数量',
        formatQtyUnit(oldQ, line.purchaseUnit || line.unit),
        formatQtyUnit(newQ, line.purchaseUnit || line.unit),
      )
    }
    if (scalarDiffer(line.newDeliveryDate, line.oldDeliveryDate)) {
      push('delivery', '交货日期', line.oldDeliveryDate || '—', line.newDeliveryDate || '—')
    }
    if (numDiffer(line.newUnitPriceExTax, line.oldUnitPriceExTax)) {
      push(
        'priceEx',
        '单价（不含税）',
        formatPurchasePriceChangeAbsMoney(line.oldUnitPriceExTax),
        formatPurchasePriceChangeAbsMoney(line.newUnitPriceExTax),
      )
    }
    if (numDiffer(line.newUnitPriceInTax, line.oldUnitPriceInTax)) {
      push(
        'priceIn',
        '单价（含税）',
        formatPurchasePriceChangeAbsMoney(line.oldUnitPriceInTax),
        formatPurchasePriceChangeAbsMoney(line.newUnitPriceInTax),
      )
    }
  })
  return rows
}

export function buildPurchasePriceChangeApprovalGroups(changes = []) {
  return (changes || []).map((change) => {
    const items = [
      {
        name: change.submitter || change.creator || '—',
        role: '订单变更申请',
        result: '已提交',
        time: change.submittedAt || change.createdAt || '—',
        opinion: [change.reasonType, change.reason].filter(Boolean).join('：'),
      },
    ]
    if (
      change.status === PURCHASE_PRICE_CHANGE_STATUS.APPROVED ||
      change.status === PURCHASE_PRICE_CHANGE_STATUS.REJECTED
    ) {
      items.push({
        name: change.approver || '—',
        role: change.autoApproved ? '系统自动审批' : '订单变更审核',
        result: change.status === PURCHASE_PRICE_CHANGE_STATUS.APPROVED ? '已通过' : '已驳回',
        time: change.approvedAt || '—',
        opinion: change.opinion || '',
      })
    } else {
      items.push({
        name: '—',
        role: '订单变更审核',
        result: '待审核',
        time: '',
        opinion: '',
      })
    }
    return {
      id: change.id,
      changeNo: change.changeNo,
      status: change.status,
      reasonType: change.reasonType,
      items,
    }
  })
}
