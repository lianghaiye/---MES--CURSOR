/**
 * 生产退料可退数量：
 * 已领入线边 − 已完工扣减 − 已退料（含待审占用）− 下料已结算实耗
 */
import { outboundState } from '@/store/outboundStore'
import { materialRequisitionState } from '@/store/materialRequisitionStore'
import { MATERIAL_DEDUCT_STATUS } from '@/mock/materialRequisitionRecords'
import { cutSettleState } from '@/store/cutSettleStore'
import { getStockQty } from '@/store/stockStore'
import { MATERIAL_RETURN_AUDIT } from '@/mock/materialReturnSeed'

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function round3(v) {
  return Math.round(num(v) * 1000) / 1000
}

function lineIssuedQty(line) {
  const status = line.lineStatus || '待出库'
  if (status !== '已出库') return 0
  return num(line.shipQty ?? line.actualQty)
}

function outboundMatchesWorkOrder(order, workOrderId, workOrderCode) {
  const ids = [workOrderId].filter(Boolean).map(String)
  const codes = [workOrderCode].filter(Boolean).map(String)
  if (!ids.length && !codes.length) return false
  if (ids.includes(String(order.workOrderId || ''))) return true
  if (codes.includes(String(order.workOrderNo || order.sourceOrderNo || ''))) return true
  if ((order.workOrders || []).some((w) => ids.includes(String(w.id || '')) || codes.includes(String(w.code || '')))) {
    return true
  }
  return (order.lineItems || []).some((line) => {
    if (ids.includes(String(line.workOrderId || '')) || codes.includes(String(line.workOrderNo || ''))) {
      return true
    }
    return (line.sourceWorkOrders || []).some(
      (s) => ids.includes(String(s.workOrderId || s.id || '')) || codes.includes(String(s.workOrderCode || s.code || '')),
    )
  })
}

function outboundMatchesReq(order, req) {
  if (!req) return false
  if (req.id && (order.materialReqId === req.id || order.sourceOrderNo === req.reqNo)) return true
  if (req.reqNo && (order.materialReqNo === req.reqNo || order.sourceOrderNo === req.reqNo)) return true
  const refs = Array.isArray(req.outboundOrders) ? req.outboundOrders : []
  if (req.outboundId && order.id === req.outboundId) return true
  if (req.outboundDocNo && String(req.outboundDocNo).includes(order.docNo)) return true
  return refs.some((r) => r.id === order.id || r.docNo === order.docNo)
}

function addIssued(map, line, order) {
  const code = String(line.itemCode || line.materialCode || '').trim()
  const qty = lineIssuedQty(line)
  if (!code || !(qty > 0)) return
  const fromWarehouse = String(order.receiveWarehouse || '').trim()
  const returnWarehouse = String(line.shipWarehouse || order.warehouse || '').trim()
  const key = `${code}::${fromWarehouse}::${returnWarehouse}`
  const prev = map.get(key) || {
    itemCode: code,
    itemName: line.itemName || line.materialName || code,
    specModel: line.specModel || '',
    material: line.material || '',
    drawingNo: line.drawingNo || '',
    unit: line.unit || '件',
    issuedQty: 0,
    fromWarehouse,
    returnWarehouse,
    materialReqNo: order.materialReqNo || order.sourceOrderNo || '',
  }
  prev.issuedQty = round3(prev.issuedQty + qty)
  map.set(key, prev)
}

function collectIssuedMap({ workOrderId, workOrderCode, req } = {}) {
  const map = new Map()
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!['已出库', '部分出库'].includes(order.status)) return
    const hit = req
      ? outboundMatchesReq(order, req)
      : outboundMatchesWorkOrder(order, workOrderId, workOrderCode)
    if (!hit) return
    ;(order.lineItems || []).forEach((line) => addIssued(map, line, order))
  })
  return map
}

function deductedQtyOf(workOrderId, workOrderCode, itemCode) {
  if (!workOrderId && !workOrderCode) return 0
  let sum = 0
  ;(materialRequisitionState.records || []).forEach((rec) => {
    const st = rec.status
    if (st !== MATERIAL_DEDUCT_STATUS.SUCCESS && st !== MATERIAL_DEDUCT_STATUS.PARTIAL) return
    const hit =
      (workOrderId && String(rec.workOrderId || '') === String(workOrderId)) ||
      (workOrderCode && String(rec.workOrderNo || rec.sourceWorkOrderNo || '') === String(workOrderCode))
    if (!hit) return
    ;(rec.lines || []).forEach((line) => {
      const code = String(line.materialCode || line.itemCode || '').trim()
      if (code !== itemCode) return
      const lineSt = line.status || st
      if (lineSt !== MATERIAL_DEDUCT_STATUS.SUCCESS && lineSt !== MATERIAL_DEDUCT_STATUS.PARTIAL) return
      sum += num(line.actualQty)
    })
  })
  return round3(sum)
}

function cutSettleQtyOf(workOrderCode, itemCode) {
  let sum = 0
  ;(cutSettleState.records || []).forEach((row) => {
    if (row.status !== '已确认') return
    ;(row.lines || []).forEach((line) => {
      const code = String(line.itemCode || '').trim()
      if (code !== itemCode) return
      if (workOrderCode && String(line.workOrderNo || row.workOrderNo || '') !== String(workOrderCode)) {
        return
      }
      sum += num(line.actualConsumeMeters ?? line.actualConsumeQty)
    })
  })
  return round3(sum)
}

function occupiedReturnQty(returns, itemCode, fromWarehouse, excludeId) {
  let sum = 0
  ;(returns || []).forEach((row) => {
    if (excludeId && row.id === excludeId) return
    if (row.auditStatus === MATERIAL_RETURN_AUDIT.REJECTED) return
    ;(row.lines || []).forEach((line) => {
      if (String(line.itemCode || '') !== itemCode) return
      if (fromWarehouse && String(line.fromWarehouse || row.fromWarehouse || '') !== fromWarehouse) return
      sum += num(line.returnQty)
    })
  })
  return round3(sum)
}

/**
 * @param {object} opts
 * @param {string} [opts.workOrderId]
 * @param {string} [opts.workOrderCode]
 * @param {object} [opts.req] 原领料申请
 * @param {object[]} [opts.returns] 已有退料单
 * @param {string} [opts.excludeReturnId]
 */
export function listReturnableMaterialLines(opts = {}) {
  const issuedMap = collectIssuedMap(opts)
  const workOrderCode = opts.workOrderCode || opts.req?.workOrderCode || ''
  const workOrderId = opts.workOrderId || opts.req?.workOrderId || ''
  const rows = []
  issuedMap.forEach((item) => {
    const deductedQty = deductedQtyOf(workOrderId, workOrderCode, item.itemCode)
    const cutSettleQty = cutSettleQtyOf(workOrderCode, item.itemCode)
    const returnedQty = occupiedReturnQty(
      opts.returns,
      item.itemCode,
      item.fromWarehouse,
      opts.excludeReturnId,
    )
    const returnableQty = round3(
      Math.max(0, item.issuedQty - deductedQty - returnedQty - cutSettleQty),
    )
    if (!(returnableQty > 0)) return
    const stockWarehouse = item.fromWarehouse || item.returnWarehouse
    rows.push({
      ...item,
      deductedQty,
      cutSettleQty,
      returnedQty,
      returnableQty,
      stockQty: stockWarehouse ? getStockQty(stockWarehouse, item.itemCode) : 0,
    })
  })
  return rows.sort((a, b) => String(a.itemCode).localeCompare(String(b.itemCode)))
}

export function validateReturnLines(lines, returnableLines) {
  if (!lines?.length) return { ok: false, message: '请至少添加一条退料明细' }
  const map = new Map(
    (returnableLines || []).map((r) => [`${r.itemCode}::${r.fromWarehouse}::${r.returnWarehouse}`, r]),
  )
  for (const line of lines) {
    const qty = num(line.returnQty)
    const name = line.itemName || line.itemCode
    if (!(qty > 0)) return { ok: false, message: `「${name}」退料数量须大于 0` }
    const key = `${line.itemCode}::${line.fromWarehouse || ''}::${line.returnWarehouse || ''}`
    const hit =
      map.get(key) ||
      (returnableLines || []).find((r) => r.itemCode === line.itemCode)
    if (!hit) return { ok: false, message: `「${name}」当前不可退，请确认已领料出库` }
    if (qty - hit.returnableQty > 0.0001) {
      return { ok: false, message: `「${name}」退料数量不可超过可退数量 ${hit.returnableQty}` }
    }
    if (hit.stockQty != null && qty - num(hit.stockQty) > 0.0001) {
      return { ok: false, message: `「${name}」退料数量不可超过线边仓可用库存 ${hit.stockQty}` }
    }
  }
  return { ok: true }
}
