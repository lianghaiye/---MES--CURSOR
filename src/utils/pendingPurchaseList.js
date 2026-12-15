/**
 * 待采购清单：按「物料编码 + 单位 + 订货尺寸」汇总待采残量（对齐待入待出按物料汇总形态）
 * 订货尺寸不同不合并；残量一律不带供应商，生成采购订单时再选。
 */
import { purchaseRequisitionState } from '@/store/purchaseRequisitionStore'
import { resolvePrLineSalesOrderNo, pickHighestUrgency } from '@/utils/purchaseMerge'
import {
  getLinePendingPurchaseQty,
  isLinePendingPo,
  syncLinePoGenFromOrdered,
} from '@/utils/purchaseRequisitionPoQty'
import { roundNumber } from '@/utils/numberFormat'

function roundQty(n) {
  const r = roundNumber(Number(n) || 0, 4)
  return Number.isFinite(r) ? r : 0
}

function isOpenRequisition(req) {
  if (!req || req.isGeneratePoDraft) return false
  const st = req.docStatus || ''
  if (st === '已作废' || st === '处理完成') return false
  return true
}

function uniqueTexts(rows, field) {
  const list = []
  const seen = new Set()
  for (const row of rows || []) {
    const text = String(row?.[field] || '').trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    list.push(text)
  }
  return list
}

/** 多值简写：≤2 全展示，否则「A、B 等」 */
function joinBrief(list) {
  if (!list.length) return ''
  if (list.length <= 2) return list.join('、')
  return `${list.slice(0, 2).join('、')} 等`
}

/** 未转完的申请明细（残量 > 0）扁平列表 */
export function listPendingPurchaseSourceLines() {
  const rows = []
  ;(purchaseRequisitionState.requisitions || []).forEach((req) => {
    if (!isOpenRequisition(req)) return
    ;(req.lineItems || []).forEach((line, idx) => {
      syncLinePoGenFromOrdered(line)
      if (!isLinePendingPo(line)) return
      const pendingQty = getLinePendingPurchaseQty(line)
      if (pendingQty <= 0) return
      const lineId = line.id || `${req.id}-${line.inventoryCode || idx}`
      rows.push({
        id: `${req.id}::${lineId}`,
        reqId: req.id,
        reqNo: req.reqNo || '',
        lineId,
        // 残量不带申请行/计划指定供应商，生成 PO 时再选
        supplierName: '',
        materialCode: line.inventoryCode || line.productCode || '',
        materialName: line.inventoryName || line.productName || '',
        specModel: line.specModel || '',
        material: line.material || '',
        orderSizeText: String(line.orderSizeText || line.blankSizeText || '').trim(),
        stockQty: Number(line.stockQty) || 0,
        inventoryUnit: line.inventoryUnit || line.stockUnit || '',
        planPurchaseQty: roundQty(line.planPurchaseQty),
        orderedPurchaseQty: roundQty(line.orderedPurchaseQty),
        pendingQty,
        unit: line.unit || line.purchaseUnit || '件',
        salesOrderNo: resolvePrLineSalesOrderNo(line, req),
        deliveryDate: line.deliveryDate || req.deliveryDate || '',
        urgency: line.urgency || req.urgency || '正常',
        source: req.source || '',
        receivingWarehouse: line.receivingWarehouse || req.receivingWarehouse || '',
      })
    })
  })
  return rows
}

/**
 * 按物料编码 + 单位 + 订货尺寸汇总（残量不带供应商；订货尺寸不同拆行）。
 * 编码为空不合并。
 */
export function groupPendingPurchaseByMaterial(sourceLines = []) {
  const buckets = new Map()
  const loose = []
  for (const row of sourceLines || []) {
    const code = String(row.materialCode || '').trim()
    const unit = String(row.unit || '').trim()
    const orderSize = String(row.orderSizeText || '').trim()
    if (!code) {
      loose.push(row)
      continue
    }
    const key = `${code}||${unit}||${orderSize}`
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(row)
  }

  const buildGroup = (id, list) => {
    const reqNos = uniqueTexts(list, 'reqNo')
    const salesNos = uniqueTexts(list, 'salesOrderNo')
    const dates = uniqueTexts(list, 'deliveryDate').sort()
    const sources = uniqueTexts(list, 'source')
    const specs = uniqueTexts(list, 'specModel')
    const names = uniqueTexts(list, 'materialName')
    const materials = uniqueTexts(list, 'material')
    return {
      id,
      materialCode: String(list[0]?.materialCode || '').trim(),
      materialName: joinBrief(names) || list[0]?.materialName || '',
      specModel: joinBrief(specs),
      material: joinBrief(materials),
      orderSizeText: String(list[0]?.orderSizeText || '').trim(),
      unit: String(list[0]?.unit || '').trim(),
      // 库存为物料现存量，同编码取首行（不累加申请行）
      stockQty: Number(list[0]?.stockQty) || 0,
      inventoryUnit: String(list[0]?.inventoryUnit || '').trim(),
      supplierName: '',
      pendingQty: roundQty(list.reduce((s, r) => s + (Number(r.pendingQty) || 0), 0)),
      planPurchaseQty: roundQty(list.reduce((s, r) => s + (Number(r.planPurchaseQty) || 0), 0)),
      orderedPurchaseQty: roundQty(
        list.reduce((s, r) => s + (Number(r.orderedPurchaseQty) || 0), 0),
      ),
      reqNo: joinBrief(reqNos),
      reqNos,
      salesOrderNo: joinBrief(salesNos),
      deliveryDate: dates.length <= 2 ? dates.join('、') : `${dates.slice(0, 2).join('、')} 等`,
      urgency: pickHighestUrgency(...list.map((r) => r.urgency)),
      source: joinBrief(sources),
      sourceLineIds: list.map((r) => r.lineId).filter(Boolean),
      sourceReqIds: [...new Set(list.map((r) => r.reqId).filter(Boolean))],
      sourceRows: list,
      lineCount: list.length,
    }
  }

  const grouped = [...buckets.entries()]
    .map(([key, list]) => buildGroup(key, list))
    .sort((a, b) => String(a.materialCode).localeCompare(String(b.materialCode), 'zh'))

  const looseRows = loose.map((row, index) =>
    buildGroup(`__empty_${row.id || index}`, [row]),
  )
  return [...grouped, ...looseRows]
}

/** 列表主数据：按物料汇总后的待采购行 */
export function listPendingPurchaseLines() {
  return groupPendingPurchaseByMaterial(listPendingPurchaseSourceLines())
}

export function countPendingPurchaseLines() {
  return listPendingPurchaseLines().length
}

/** 从勾选的汇总行得到去重申请单 id */
export function uniqueReqIdsFromPendingLines(lines = []) {
  const ids = []
  ;(lines || []).forEach((row) => {
    ;(row.sourceReqIds || (row.reqId ? [row.reqId] : [])).forEach((id) => {
      if (id && !ids.includes(id)) ids.push(id)
    })
  })
  return ids
}

/** 从勾选的汇总行得到源申请明细 lineId */
export function uniqueLineIdsFromPendingLines(lines = []) {
  const ids = []
  ;(lines || []).forEach((row) => {
    const list = row.sourceLineIds?.length
      ? row.sourceLineIds
      : row.lineId
        ? [row.lineId]
        : []
    list.forEach((id) => {
      if (id && !ids.includes(id)) ids.push(id)
    })
  })
  return ids
}
