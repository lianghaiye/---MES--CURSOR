/**
 * 领料出库明细「申请数量」：优先行上固化的 applyQty，否则回查领料申请 / 双单位需求量。
 */
import { getMobileMaterialReqById, mobileMaterialReqState } from '@/store/mobileMaterialReqStore'
import { formatQtyWithUnit } from '@/utils/numberFormat'
import { resolveOutboundStockUnit } from '@/utils/outboundLineHelpers'

function asQty(val) {
  if (val == null || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

function findMaterialReqForOutbound(order) {
  if (!order) return null
  if (order.materialReqId) {
    const byId = getMobileMaterialReqById(order.materialReqId)
    if (byId) return byId
  }
  const no = String(order.materialReqNo || order.sourceOrderNo || '').trim()
  if (!no) return null
  return (mobileMaterialReqState.items || []).find((r) => r.reqNo === no) || null
}

function warehouseOf(line) {
  return String(line?.shipWarehouse || line?.warehouse || '').trim()
}

function lookupApplyQtyFromReq(order, line) {
  const req = findMaterialReqForOutbound(order)
  if (!req || !line?.itemCode) return null
  const lines = req.lines || []
  const wh = warehouseOf(line)
  const byCodeWh = lines.filter(
    (l) => l.itemCode === line.itemCode && (!wh || !warehouseOf(l) || warehouseOf(l) === wh),
  )
  const matches = byCodeWh.length ? byCodeWh : lines.filter((l) => l.itemCode === line.itemCode)
  if (!matches.length) return null
  if (matches.length === 1) return asQty(matches[0].shipQty ?? matches[0].demandMeters)
  const sum = matches.reduce((s, l) => s + (Number(l.shipQty ?? l.demandMeters) || 0), 0)
  return Number.isFinite(sum) ? sum : null
}

/** 解析领料出库行申请数量；非领料出库返回 null */
export function resolveOutboundApplyQty(line, order) {
  if (!line) return null
  const stored = asQty(line.applyQty)
  if (stored != null) return stored
  if (order?.outboundType && order.outboundType !== '领料出库') return null

  const fromReq = lookupApplyQtyFromReq(order, line)
  if (fromReq != null) return fromReq

  if (line.isVariableLength) {
    const demand = asQty(line.demandMeters)
    if (demand != null && demand > 0) return demand
  }

  return asQty(line.shipQty)
}

export function formatOutboundApplyQty(line, order) {
  const qty = resolveOutboundApplyQty(line, order)
  if (qty == null) return '—'
  return formatQtyWithUnit(qty, resolveOutboundStockUnit(line))
}

/** 编辑保存前固化申请数量，避免后续改出库数量后丢失 */
export function stampOutboundApplyQty(line, order) {
  if (!line || order?.outboundType !== '领料出库') return line
  if (asQty(line.applyQty) != null) return line
  const qty = resolveOutboundApplyQty(line, order)
  if (qty != null) line.applyQty = qty
  return line
}
