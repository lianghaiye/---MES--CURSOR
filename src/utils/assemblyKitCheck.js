/**
 * 总装 / 生产工单「齐套检查」：按工单 EBOM 带出完整物料清单做齐套校验。
 * 不做任何库存锁定 / 占用操作。
 */
import { outboundState } from '@/store/outboundStore'
import { materialRequisitionState } from '@/store/materialRequisitionStore'
import { MATERIAL_DEDUCT_STATUS } from '@/mock/materialRequisitionRecords'
import { getTotalStockQty } from '@/utils/inboundLineHelpers'
import { calcGapQty } from '@/utils/material'
import { resolveWorkOrderAllMaterialLines } from '@/utils/materialReqEbom'
import { getWorkOrderPlanQty } from '@/utils/workOrderScheduleBatch'
import {
  buildPurchaseInTransitMap,
  getInTransitForMaterialCode,
} from '@/utils/planPurchaseInTransit'

/** 转数字，非法值按 0 */
function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/**
 * 汇总本工单已领数量（领料出库已出库 + 倒冲成功/部分）
 * key = `${工单id或编号}::${物料编码}`
 */
function buildIssuedQtyIndex(workOrder) {
  /** @type {Map<string, number>} */
  const map = new Map()
  const woKeys = [workOrder?.id, workOrder?.code].filter(Boolean).map(String)
  if (!woKeys.length) return map

  const add = (itemCode, qty) => {
    const code = String(itemCode || '').trim()
    const q = num(qty)
    if (!code || q <= 0) return
    woKeys.forEach((woKey) => {
      const key = `${woKey}::${code}`
      map.set(key, Math.round((num(map.get(key)) + q) * 1000) / 1000)
    })
  }

  ;(outboundState.orders || []).forEach((order) => {
    if (order.status !== '已出库') return
    if (order.outboundType !== '领料出库' && order.outboundType !== '发料出库') return
    const orderHit =
      woKeys.includes(String(order.workOrderId || '')) ||
      woKeys.includes(String(order.workOrderNo || '')) ||
      woKeys.includes(String(order.sourceOrderNo || ''))
    ;(order.lineItems || []).forEach((line) => {
      const lineHit =
        orderHit ||
        woKeys.includes(String(line.workOrderId || '')) ||
        woKeys.includes(String(line.workOrderNo || '')) ||
        woKeys.includes(String(line.sourceDocNo || '')) ||
        (line.sourceWorkOrders || []).some(
          (s) =>
            woKeys.includes(String(s?.workOrderId || s?.id || '')) ||
            woKeys.includes(String(s?.workOrderCode || s?.code || '')),
        )
      if (!lineHit) return
      add(line.itemCode || line.materialCode || line.inventoryCode, line.shipQty ?? line.actualQty)
    })
  })

  ;(materialRequisitionState.records || []).forEach((rec) => {
    const st = rec.status
    if (st !== MATERIAL_DEDUCT_STATUS.SUCCESS && st !== MATERIAL_DEDUCT_STATUS.PARTIAL) return
    const recHit =
      woKeys.includes(String(rec.workOrderId || '')) ||
      woKeys.includes(String(rec.workOrderNo || '')) ||
      woKeys.includes(String(rec.sourceWorkOrderNo || ''))
    if (!recHit) return
    ;(rec.lines || []).forEach((line) => {
      const lineSt = line.status || st
      if (lineSt !== MATERIAL_DEDUCT_STATUS.SUCCESS && lineSt !== MATERIAL_DEDUCT_STATUS.PARTIAL) {
        return
      }
      add(line.itemCode || line.materialCode || line.code, line.actualQty)
    })
  })

  return map
}

function lookupIssuedQty(index, workOrder, itemCode) {
  const code = String(itemCode || '').trim()
  if (!code || !index) return 0
  let total = 0
  ;[workOrder?.id, workOrder?.code].filter(Boolean).forEach((k) => {
    total += num(index.get(`${k}::${code}`))
  })
  return Math.round(total * 1000) / 1000
}

/**
 * 构建工单齐套检查结果（完整 EBOM 物料清单 + 库存/在途/缺口）
 * @param {object} workOrder 总装工单或生产工单
 * @param {'assembly'|'production'} [source] 工单类型，默认总装
 * @returns {{
 *   planSets: number, readySets: number, issuedSets: number,
 *   lines: Array, shortageCount: number, hasBom: boolean
 * }}
 */
export function buildAssemblyKitCheckResult(workOrder, source = 'assembly') {
  const empty = {
    planSets: 0,
    readySets: 0,
    issuedSets: 0,
    lines: [],
    shortageCount: 0,
    hasBom: false,
  }
  if (!workOrder) return empty

  const variant = source === 'production' ? 'production' : 'assembly'
  const planSets = num(getWorkOrderPlanQty(workOrder) || workOrder.scheduleQty || workOrder.planQty)
  // 按工单 EBOM 带出整单物料（快照 / 组件行 / bomId / 关联生效 BOM）
  const ebomLines = resolveWorkOrderAllMaterialLines(workOrder, variant)
  if (!ebomLines.length) return { ...empty, planSets }

  const issuedIndex = buildIssuedQtyIndex(workOrder)
  const transitMap = buildPurchaseInTransitMap()

  let readySets = Infinity
  let issuedSets = Infinity
  const lines = ebomLines.map((l, idx) => {
    const itemCode = String(l.itemCode || '').trim()
    const perSet = num(l.unitUsage) > 0 ? num(l.unitUsage) : planSets > 0 ? num(l.suggestedQty) / planSets : 0
    const demandQty = num(l.suggestedQty) > 0 ? num(l.suggestedQty) : perSet * (planSets || 1)
    const stockQty = getTotalStockQty(itemCode)
    // 可用数量暂按库存现有量（演示口径；不含锁定占用）
    const availableQty = stockQty
    const gapQty = calcGapQty(demandQty, availableQty)
    const inTransitQty = num(getInTransitForMaterialCode(itemCode, transitMap).inTransitStockQty)
    const requisitionQty = lookupIssuedQty(issuedIndex, workOrder, itemCode)

    if (perSet > 0) {
      readySets = Math.min(readySets, Math.floor(availableQty / perSet))
      issuedSets = Math.min(issuedSets, Math.floor(requisitionQty / perSet))
    }

    return {
      key: l.id || `${itemCode || 'line'}-${idx}`,
      itemName: l.itemName || '—',
      itemCode: itemCode || '—',
      specModel: l.specModel || '—',
      material: l.material || '—',
      // 库存单位：EBOM / 物料档案带入，展示数量时后缀用
      unit: String(l.unit || '').trim() || '件',
      perSetQty: perSet,
      demandQty,
      stockQty,
      inTransitQty,
      availableQty,
      gapQty,
      requisitionQty,
    }
  })

  return {
    planSets,
    readySets: Number.isFinite(readySets) ? Math.min(readySets, planSets || readySets) : planSets,
    issuedSets: Number.isFinite(issuedSets) ? Math.min(issuedSets, planSets || issuedSets) : 0,
    lines,
    shortageCount: lines.filter((l) => l.gapQty > 0).length,
    hasBom: true,
  }
}
