/**
 * 待采购清单 → 新增采购单：sessionStorage 预填（读后即清）
 */
import { getRequisitionsByIds } from '@/store/purchaseRequisitionStore'
import { mergeRequisitionLines, pickHighestUrgency } from '@/utils/purchaseMerge'
import {
  uniqueLineIdsFromPendingLines,
  uniqueReqIdsFromPendingLines,
} from '@/utils/pendingPurchaseList'
import { createPoLineItem } from '@/mock/purchaseOrders'

export const PENDING_PURCHASE_PO_PREFILL_KEY = 'i_doms_pending_purchase_po_prefill'

/** 将待采购勾选行转为新增采购单预填（头字段 + PO 明细） */
export function buildPendingPurchasePoPrefill(pendingRows = []) {
  const reqIds = uniqueReqIdsFromPendingLines(pendingRows)
  const lineIds = uniqueLineIdsFromPendingLines(pendingRows)
  if (!reqIds.length || !lineIds.length) {
    return { ok: false, message: '未找到对应采购申请明细' }
  }
  const requisitions = getRequisitionsByIds(reqIds)
  if (!requisitions.length) {
    return { ok: false, message: '未找到可生成的采购申请' }
  }
  const merged = mergeRequisitionLines(requisitions, {
    onlyPending: true,
    lineIds,
  })
  if (!merged.length) {
    return { ok: false, message: '所选物料没有待采购残量' }
  }

  const reqNos = [...new Set(merged.flatMap((r) => r.sourceReqNos || []))]
  const salesNos = [...new Set(merged.flatMap((r) => r.sourceSalesOrderNos || []).filter(Boolean))]
  const warehouses = [
    ...new Set(merged.map((r) => String(r.receivingWarehouse || '').trim()).filter(Boolean)),
  ]
  const deliveryDates = merged
    .map((r) => r.deliveryDate)
    .filter(Boolean)
    .sort()
  const urgency = pickHighestUrgency(...merged.map((r) => r.urgency))

  const lineItems = merged.map((row) =>
    createPoLineItem({
      productName: row.materialName || '',
      productCode: row.materialCode || '',
      itemName: row.materialName || '',
      itemCode: row.materialCode || '',
      itemType: row.materialType || '物料',
      specModel: row.specModel || '',
      material: row.material || '',
      stockQty: Number(row.stockQty) || 0,
      purchaseQty: Number(row.planPurchaseQty) || 0,
      unit: row.unit || row.purchaseUnit || '件',
      purchaseUnit: row.purchaseUnit || row.unit || '件',
      inventoryUnit: row.inventoryUnit || '',
      settleUnit: row.settleUnit || '',
      settleQty: row.settleQty,
      standardUnitWeight: row.standardUnitWeight,
      blankSizeText: row.blankSizeText || '',
      blankSize: row.blankSize || null,
      blankSizeMode: row.blankSizeMode || '',
      orderSizeText: row.orderSizeText || row.blankSizeText || '',
      orderSize: row.orderSize ?? row.blankSize ?? null,
      orderSizeMode: row.orderSizeMode || row.blankSizeMode || '',
      orderSizeFromPlan: row.orderSizeFromPlan === true,
      orderSizeLocked: row.orderSizeLocked === true || row.orderSizeFromPlan === true,
      variantSummary: row.variantSummary || '',
      unitPriceExTax: Number(row.unitPriceExTax) || 0,
      taxRate: row.taxRate ?? 13,
      unitPriceInTax: Number(row.unitPriceInTax) || 0,
      totalPriceExTax: Number(row.totalPriceExTax) || 0,
      totalPriceInTax: Number(row.totalPriceInTax) || 0,
      receivingMode: row.receivingMode || '正常收货',
      receivingWarehouse: row.receivingWarehouse || '',
      deliveryDate: row.deliveryDate || '',
      salesOrderNo: (row.sourceSalesOrderNos || [])[0] || '',
      urgency: row.urgency || '正常',
      remark: row.remark || '',
      sourceReqNos: row.sourceReqNos || [],
      sourceLineIds: row.sourceLineIds || [],
      sourceReqIds: row.sourceReqIds || [],
    }),
  )

  return {
    ok: true,
    prefill: {
      header: {
        supplier: '',
        reqNo: reqNos.join(','),
        salesOrderNo: salesNos.join(','),
        workOrderNo: '',
        deliveryDate: deliveryDates[0] || '',
        receivingWarehouse: warehouses.length === 1 ? warehouses[0] : '',
        urgency: urgency || '正常',
        orderSource: salesNos.length ? '外购销售' : '采购申请',
        applyType: '生产物资采购',
        settlementType: merged[0]?.settlementType || '先款后货',
        leadTimeDays: merged[0]?.leadTimeDays ?? 12,
        fromPendingPurchase: true,
      },
      lineItems,
    },
  }
}

export function savePendingPurchasePoPrefill(prefill) {
  try {
    sessionStorage.setItem(PENDING_PURCHASE_PO_PREFILL_KEY, JSON.stringify(prefill || null))
  } catch {
    /* ignore */
  }
}

/** 读取并清除预填 */
export function loadPendingPurchasePoPrefill() {
  try {
    const raw = sessionStorage.getItem(PENDING_PURCHASE_PO_PREFILL_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_PURCHASE_PO_PREFILL_KEY)
    const parsed = JSON.parse(raw)
    if (!parsed?.lineItems?.length) return null
    return parsed
  } catch {
    return null
  }
}
