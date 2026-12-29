/**
 * 生产退料申请（前端 Mock）
 * 审核通过后：有线边仓则生成退料出库；无线边仓则生成待入库的退料入库。
 */
import { reactive, watch } from 'vue'
import dayjs from 'dayjs'
import {
  createMaterialReturnSeed,
  materialReturnModeLabel,
  MATERIAL_RETURN_MODES,
  MATERIAL_RETURN_AUDIT,
  MATERIAL_RETURN_AUDIT_OPTIONS,
} from '@/mock/materialReturnSeed'
import {
  appendOutboundOrder,
  getOutboundOrderById,
  outboundState,
  resolveOutboundInitialStatus,
} from '@/store/outboundStore'
import { addInboundOrder } from '@/store/inboundOrderStore'
import { OUTBOUND_SOURCE } from '@/mock/outboundOptions'
import { AUTO_APPROVE_TYPES, isAutoApproveEnabled } from '@/store/functionParamStore'
import { listReturnableMaterialLines, validateReturnLines } from '@/utils/materialReturnQty'
import { persistJson, safeSetItem } from '@/utils/safeStorage'
import { adjustStockQty, getStockQty } from '@/store/stockStore'

export const MATERIAL_RETURN_STORAGE_KEY = 'i_doms_material_returns'
const SEED_VERSION_KEY = 'i_doms_material_returns_seed_v'
const CURRENT_SEED_VERSION = '1'

export {
  materialReturnModeLabel,
  MATERIAL_RETURN_MODES,
  MATERIAL_RETURN_AUDIT,
  MATERIAL_RETURN_AUDIT_OPTIONS,
}

function formatNow() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

function generateReturnNo(items) {
  const ymd = dayjs().format('YYYYMMDD')
  const prefix = `MT${ymd}`
  const max = (items || []).reduce((m, r) => {
    const str = String(r.returnNo || '')
    if (!str.startsWith(prefix)) return m
    return Math.max(m, Number(str.slice(prefix.length)) || 0)
  }, 0)
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

function loadItems() {
  try {
    const raw = localStorage.getItem(MATERIAL_RETURN_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed?.items)) return parsed.items
  } catch {
    /* ignore */
  }
  return null
}

function persist() {
  persistJson(MATERIAL_RETURN_STORAGE_KEY, { items: materialReturnState.items })
  safeSetItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
}

/** 演示：线边仓若无对应物料库存，按已出库领料量补期初，便于退料出库确认 */
function ensureDemoLineSideStock() {
  const seeds = [
    { warehouse: '线边仓-装配', itemCode: 'M-090', itemName: '密封垫片', qty: 4, unit: '件' },
    { warehouse: '线边仓-装配', itemCode: 'M-091', itemName: '紧固件套装', qty: 2, unit: '件' },
    { warehouse: '线边仓-机加', itemCode: 'M-301', itemName: '泵轴', qty: 10, unit: '件' },
  ]
  seeds.forEach((row) => {
    if (getStockQty(row.warehouse, row.itemCode) > 0) return
    adjustStockQty({
      warehouse: row.warehouse,
      itemCode: row.itemCode,
      itemName: row.itemName,
      unit: row.unit,
      delta: row.qty,
    })
  })

  // 已出库领料若领入仓无库存，按已出库数量补期初，避免工单退料无法确认出库
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!['已出库', '部分出库'].includes(order.status)) return
    const warehouse = String(order.receiveWarehouse || '').trim()
    if (!warehouse) return
    ;(order.lineItems || []).forEach((line) => {
      if ((line.lineStatus || '待出库') !== '已出库') return
      const itemCode = String(line.itemCode || '').trim()
      const qty = Number(line.shipQty) || 0
      if (!itemCode || !(qty > 0)) return
      if (getStockQty(warehouse, itemCode) > 0) return
      adjustStockQty({
        warehouse,
        itemCode,
        itemName: line.itemName || '',
        unit: line.unit || '件',
        delta: qty,
      })
    })
  })
}

function createInitial() {
  ensureDemoLineSideStock()
  const version = localStorage.getItem(SEED_VERSION_KEY)
  const cached = loadItems()
  if (version !== CURRENT_SEED_VERSION && (!cached || !cached.length)) {
    const seeded = createMaterialReturnSeed()
    persistJson(MATERIAL_RETURN_STORAGE_KEY, { items: seeded })
    safeSetItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
    return seeded
  }
  if (cached) {
    safeSetItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
    return cached
  }
  const seeded = createMaterialReturnSeed()
  persistJson(MATERIAL_RETURN_STORAGE_KEY, { items: seeded })
  safeSetItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
  return seeded
}

export const materialReturnState = reactive({
  items: createInitial(),
})

watch(
  () => materialReturnState.items,
  () => persist(),
  { deep: true },
)

function enrich(row) {
  return {
    ...row,
    modeLabel: materialReturnModeLabel(row.mode),
    auditStatus: row.auditStatus || MATERIAL_RETURN_AUDIT.PENDING,
    outboundStatus: row.outboundStatus || '—',
    inboundStatus: row.inboundStatus || '—',
  }
}

export function listMaterialReturns() {
  return materialReturnState.items
    .map(enrich)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

export function getMaterialReturnById(id) {
  const row = materialReturnState.items.find((r) => r.id === id)
  return row ? enrich(row) : null
}

export function refreshMaterialReturns() {
  const cached = loadItems()
  if (cached) materialReturnState.items = cached
}

function applyOutboundRefs(record, orders) {
  const list = orders || []
  record.outboundOrders = list.map((o) => ({ id: o.id, docNo: o.docNo, status: o.status }))
  record.outboundId = list[0]?.id || ''
  record.outboundDocNo = list.map((o) => o.docNo).filter(Boolean).join('、')
  record.outboundStatus = list[0]?.status || '待出库'
}

function applyInboundRef(record, inbound) {
  if (!inbound) return
  applyInboundRefs(record, [inbound])
}

function applyInboundRefs(record, inbounds) {
  const list = (inbounds || []).filter(Boolean)
  if (!list.length) return
  const nos = [
    ...String(record.inboundDocNo || '')
      .split('、')
      .map((s) => s.trim())
      .filter(Boolean),
    ...list.map((i) => i.docNo).filter(Boolean),
  ]
  record.inboundId = record.inboundId || list[0].id
  record.inboundDocNo = [...new Set(nos)].join('、')
  record.inboundStatus = list.every((i) => i.status === '已入库')
    ? '已入库'
    : list[0].status || '待入库'
}

function groupReturnLinesByWarehouse(record) {
  const groups = new Map()
  ;(record.lines || []).forEach((line) => {
    const returnWh = String(line.returnWarehouse || record.returnWarehouse || '').trim()
    const fromWh = String(line.fromWarehouse || record.fromWarehouse || '').trim()
    const key = `${fromWh}::${returnWh}`
    if (!groups.has(key)) groups.set(key, { fromWh, returnWh, lines: [] })
    groups.get(key).lines.push(line)
  })
  return [...groups.values()]
}

function createOutboundForReturn(record) {
  const groups = groupReturnLinesByWarehouse(record)
  if (!groups.length) return { ok: false, message: '请至少添加一条退料明细' }
  const orders = []
  for (const group of groups) {
    if (!group.fromWh) return { ok: false, message: '请选择退料出库仓（线边仓）' }
    if (!group.returnWh) return { ok: false, message: '请选择退回仓库' }
    const lineItems = group.lines.map((line) => ({
      itemCode: line.itemCode,
      itemName: line.itemName,
      itemType: '物料',
      specModel: line.specModel,
      material: line.material,
      drawingNo: line.drawingNo,
      shipQty: line.returnQty,
      applyQty: line.returnQty,
      unit: line.unit || '件',
      shipWarehouse: group.fromWh,
      lineSource: '生产退料',
      sourceDocNo: record.returnNo,
      workOrderNo: record.workOrderCode || '',
    }))
    const result = appendOutboundOrder({
      id: `ob-mret-${Date.now()}-${orders.length}`,
      outboundType: '退料出库',
      status: resolveOutboundInitialStatus('退料出库'),
      handler: record.applicant || '管理员',
      creator: record.applicant || '管理员',
      warehouse: group.fromWh,
      receiveWarehouse: group.returnWh,
      returnWarehouse: group.returnWh,
      workshop: record.workshop || '',
      sourceOrderNo: record.returnNo,
      materialReturnId: record.id,
      materialReturnNo: record.returnNo,
      materialReqNo: record.materialReqNo || '',
      workOrderNo: record.workOrderCode || '',
      workOrders: record.workOrders || [],
      remark: record.reason ? `生产退料：${record.reason}` : `生产退料（${record.returnNo}）`,
      sourceChannel: OUTBOUND_SOURCE.BUSINESS,
      lineItems,
    })
    if (!result.ok) return result
    orders.push(result.order)
  }
  return { ok: true, orders, order: orders[0] }
}

function createPendingInboundForReturn(record) {
  const groups = groupReturnLinesByWarehouse(record)
  if (!groups.length) return { ok: false, message: '请至少添加一条退料明细' }
  const inbounds = []
  for (const group of groups) {
    if (!group.returnWh) return { ok: false, message: '请选择退回仓库' }
    const inbound = addInboundOrder({
      inboundType: '退料入库',
      status: '待入库',
      warehouse: group.returnWh,
      itemType: '物料',
      sourceOrderNo: record.returnNo,
      sourceType: '生产退料',
      handler: record.applicant || '管理员',
      creator: record.applicant || '管理员',
      remark: record.reason ? `生产退料：${record.reason}` : `生产退料（${record.returnNo}）`,
      materialReturnId: record.id,
      materialReturnNo: record.returnNo,
      lineItems: group.lines.map((line) => ({
        itemCode: line.itemCode,
        itemName: line.itemName,
        specModel: line.specModel,
        material: line.material,
        drawingNo: line.drawingNo,
        qty: line.returnQty,
        unit: line.unit || '件',
        warehouse: group.returnWh,
        sourceDocNo: record.returnNo,
        lineSource: '生产',
      })),
    })
    inbounds.push(inbound)
  }
  return { ok: true, inbound: inbounds[0], inbounds }
}

function createDocsAfterApprove(record) {
  if (String(record.fromWarehouse || '').trim()) {
    const outboundResult = createOutboundForReturn(record)
    if (!outboundResult.ok) return outboundResult
    applyOutboundRefs(record, outboundResult.orders)
    return outboundResult
  }
  const inboundResult = createPendingInboundForReturn(record)
  if (!inboundResult.ok) return inboundResult
  applyInboundRefs(record, inboundResult.inbounds || [inboundResult.inbound])
  record.outboundStatus = '无需出库'
  return inboundResult
}

export function submitMaterialReturn(payload) {
  const lines = (payload.lines || []).filter((l) => Number(l.returnQty) > 0)
  const returnable = listReturnableMaterialLines({
    workOrderId: payload.workOrderId,
    workOrderCode: payload.workOrderCode,
    req: payload.req,
    returns: materialReturnState.items,
  })
  const check = validateReturnLines(lines, returnable)
  if (!check.ok) return check
  if (!payload.returnWarehouse) return { ok: false, message: '请选择退回仓库' }

  const autoApprove = isAutoApproveEnabled(AUTO_APPROVE_TYPES.MATERIAL_RETURN)
  const record = {
    id: `mret-${Date.now()}`,
    returnNo: generateReturnNo(materialReturnState.items),
    mode: payload.mode || MATERIAL_RETURN_MODES.WORK_ORDER,
    workOrderId: payload.workOrderId || '',
    workOrderCode: payload.workOrderCode || '',
    workOrders: payload.workOrders || [],
    materialReqId: payload.materialReqId || payload.req?.id || '',
    materialReqNo: payload.materialReqNo || payload.req?.reqNo || '',
    workshop: payload.workshop || '',
    fromWarehouse: payload.fromWarehouse || lines[0]?.fromWarehouse || '',
    returnWarehouse: payload.returnWarehouse,
    reason: payload.reason || '',
    remark: payload.remark || '',
    lineCount: lines.length,
    totalQty: lines.reduce((s, l) => s + (Number(l.returnQty) || 0), 0),
    lines: lines.map((l, idx) => ({
      ...l,
      id: l.id || `mret-line-${Date.now()}-${idx}`,
      returnQty: Number(l.returnQty) || 0,
    })),
    outboundId: '',
    outboundDocNo: '',
    outboundStatus: '—',
    inboundId: '',
    inboundDocNo: '',
    inboundStatus: '—',
    auditStatus: autoApprove ? MATERIAL_RETURN_AUDIT.APPROVED : MATERIAL_RETURN_AUDIT.PENDING,
    rejectReason: '',
    applicant: payload.applicant || '管理员',
    createdAt: formatNow(),
  }

  if (autoApprove) {
    const docs = createDocsAfterApprove(record)
    if (!docs.ok) return docs
    record.auditor = '系统自动审批'
    record.auditedAt = formatNow()
  }

  materialReturnState.items.unshift(record)
  return { ok: true, record: enrich(record) }
}

export function approveMaterialReturn(id, auditor = '管理员') {
  const row = materialReturnState.items.find((r) => r.id === id)
  if (!row) return { ok: false, message: '退料单不存在' }
  if ((row.auditStatus || MATERIAL_RETURN_AUDIT.PENDING) !== MATERIAL_RETURN_AUDIT.PENDING) {
    return { ok: false, message: '仅待审核退料单可审核通过' }
  }
  const docs = createDocsAfterApprove(row)
  if (!docs.ok) return docs
  row.auditStatus = MATERIAL_RETURN_AUDIT.APPROVED
  row.rejectReason = ''
  row.auditor = auditor
  row.auditedAt = formatNow()
  return { ok: true, record: enrich(row) }
}

export function rejectMaterialReturn(id, reason = '', auditor = '管理员') {
  const row = materialReturnState.items.find((r) => r.id === id)
  if (!row) return { ok: false, message: '退料单不存在' }
  if ((row.auditStatus || MATERIAL_RETURN_AUDIT.PENDING) !== MATERIAL_RETURN_AUDIT.PENDING) {
    return { ok: false, message: '仅待审核退料单可驳回' }
  }
  row.auditStatus = MATERIAL_RETURN_AUDIT.REJECTED
  row.rejectReason = reason || ''
  row.auditor = auditor
  row.auditedAt = formatNow()
  return { ok: true, record: enrich(row) }
}

export function syncMaterialReturnOnOutboundConfirm(order, inboundOrder) {
  if (!order || order.outboundType !== '退料出库') return null
  const row = materialReturnState.items.find(
    (r) => r.id === order.materialReturnId || r.returnNo === order.materialReturnNo,
  )
  if (!row) return null
  const related = (row.outboundOrders || [])
    .map((ref) => getOutboundOrderById(ref.id) || ref)
    .filter(Boolean)
  const statuses = related.map((o) => o.status || '')
  if (statuses.length && statuses.every((s) => s === '已出库')) row.outboundStatus = '已出库'
  else if (statuses.some((s) => s === '已出库' || s === '部分出库')) row.outboundStatus = '部分出库'
  else row.outboundStatus = (getOutboundOrderById(order.id) || order).status || '已出库'
  if (inboundOrder) applyInboundRef(row, inboundOrder)
  return enrich(row)
}

export function syncMaterialReturnOnOutboundRefuse(order) {
  if (!order || order.outboundType !== '退料出库') return null
  const row = materialReturnState.items.find(
    (r) => r.id === order.materialReturnId || r.returnNo === order.materialReturnNo,
  )
  if (!row) return null
  row.outboundStatus = order.status || '已拒绝'
  return enrich(row)
}

export function listMaterialReturnsByWorkOrder(workOrder) {
  if (!workOrder) return []
  const id = String(workOrder.id || '')
  const code = String(workOrder.code || '')
  return listMaterialReturns().filter((r) => {
    if (id && String(r.workOrderId || '') === id) return true
    if (code && String(r.workOrderCode || '') === code) return true
    return (r.workOrders || []).some((w) => String(w.id || '') === id || String(w.code || '') === code)
  })
}
