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

function resolveWorkOrderRefs({ workOrderId, workOrderCode, workOrders } = {}) {
  const list = []
  const push = (id, code) => {
    const nextId = String(id || '').trim()
    const nextCode = String(code || '').trim()
    if (!nextId && !nextCode) return
    if (
      list.some(
        (row) => (nextId && row.id === nextId) || (nextCode && row.code === nextCode),
      )
    ) {
      return
    }
    list.push({ id: nextId, code: nextCode })
  }
  ;(workOrders || []).forEach((wo) => {
    push(wo?.id || wo?.workOrderId, wo?.code || wo?.workOrderCode)
  })
  push(workOrderId, workOrderCode)
  return list
}

function resolveReqList({ req, reqs } = {}) {
  if (Array.isArray(reqs) && reqs.length) return reqs.filter(Boolean)
  return req ? [req] : []
}

function resolveReqWorkOrderRefs(reqList = []) {
  const merged = []
  reqList.forEach((req) => {
    resolveWorkOrderRefs({
      workOrderId: req?.workOrderId,
      workOrderCode: req?.workOrderCode,
      workOrders: req?.workOrders,
    }).forEach((ref) => {
      if (
        merged.some(
          (row) => (ref.id && row.id === ref.id) || (ref.code && row.code === ref.code),
        )
      ) {
        return
      }
      merged.push(ref)
    })
  })
  return merged
}

function collectIssuedMap({ workOrderId, workOrderCode, workOrders, req, reqs } = {}) {
  const map = new Map()
  const reqList = resolveReqList({ req, reqs })
  const refs = resolveWorkOrderRefs({ workOrderId, workOrderCode, workOrders })
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!['已出库', '部分出库'].includes(order.status)) return
    const hit = reqList.length
      ? reqList.some((item) => outboundMatchesReq(order, item))
      : refs.some((ref) => outboundMatchesWorkOrder(order, ref.id, ref.code))
    if (!hit) return
    ;(order.lineItems || []).forEach((line) => addIssued(map, line, order))
  })
  return map
}

function deductedQtyOfRefs(refs, itemCode) {
  if (!refs.length) return 0
  return round3(refs.reduce((sum, ref) => sum + deductedQtyOf(ref.id, ref.code, itemCode), 0))
}

function cutSettleQtyOfRefs(refs, itemCode, fallbackCode) {
  const codes = [...new Set(refs.map((ref) => ref.code).filter(Boolean))]
  if (!codes.length) return cutSettleQtyOf(fallbackCode, itemCode)
  return round3(codes.reduce((sum, code) => sum + cutSettleQtyOf(code, itemCode), 0))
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
 * @param {object[]} [opts.workOrders] 多工单合并退料
 * @param {object} [opts.req] 原领料申请
 * @param {object[]} [opts.reqs] 多张原领料申请合并退料
 * @param {object[]} [opts.returns] 已有退料单
 * @param {string} [opts.excludeReturnId]
 */
export function listReturnableMaterialLines(opts = {}) {
  const issuedMap = collectIssuedMap(opts)
  const reqList = resolveReqList(opts)
  const refs = reqList.length ? resolveReqWorkOrderRefs(reqList) : resolveWorkOrderRefs(opts)
  const firstReq = reqList[0]
  const workOrderCode = opts.workOrderCode || firstReq?.workOrderCode || refs[0]?.code || ''
  const workOrderId = opts.workOrderId || firstReq?.workOrderId || refs[0]?.id || ''
  const rows = []
  issuedMap.forEach((item) => {
    const deductedQty = refs.length
      ? deductedQtyOfRefs(refs, item.itemCode)
      : deductedQtyOf(workOrderId, workOrderCode, item.itemCode)
    const cutSettleQty = cutSettleQtyOfRefs(refs, item.itemCode, workOrderCode)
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
    (returnableLines || []).map((r) => [`${r.itemCode}::${r.fromWarehouse}`, r]),
  )
  for (const line of lines) {
    const qty = num(line.returnQty)
    const name = line.itemName || line.itemCode
    if (!(qty > 0)) return { ok: false, message: `「${name}」退料数量须大于 0` }
    if (!String(line.fromWarehouse || '').trim()) {
      return { ok: false, message: `「${name}」缺少出库仓，无法退料` }
    }
    if (!String(line.returnWarehouse || '').trim()) {
      return { ok: false, message: `「${name}」请选择退回仓库` }
    }
    const key = `${line.itemCode}::${line.fromWarehouse || ''}`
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
