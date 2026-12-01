/**
 * 到货跟踪 → 领料申请：按采购单带入物料预填
 * 数量规则：到货数量与库存数量均 ≥ 建议用量 → 取建议用量；否则取到货数量
 */

export const ARRIVAL_REQ_PREFILL_KEY = 'i_doms_arrival_req_prefill'

/**
 * 计算领料数量（shipQty）
 * @param {number} arrivalQty 到货数量
 * @param {number} stockQty 库存数量
 * @param {number} suggestedQty 建议用量（领料申请上的建议/需求量）
 */
export function resolveArrivalRequisitionShipQty(arrivalQty, stockQty, suggestedQty) {
  const arrival = Number(arrivalQty) || 0
  const stock = Number(stockQty) || 0
  const suggested = Number(suggestedQty) || 0
  // 尚无建议用量时先按到货数量带入，选工单算出建议后再按规则回写
  if (suggested <= 0) return arrival > 0 ? arrival : 0
  if (arrival >= suggested && stock >= suggested) return suggested
  return arrival
}

/** 写入预填（跳转领料申请前调用） */
export function saveArrivalRequisitionPrefill(parts) {
  try {
    sessionStorage.setItem(ARRIVAL_REQ_PREFILL_KEY, JSON.stringify(parts || []))
  } catch {
    /* ignore quota */
  }
}

/** 读取并清除预填，避免返回再带一次 */
export function loadArrivalRequisitionPrefill() {
  try {
    const raw = sessionStorage.getItem(ARRIVAL_REQ_PREFILL_KEY)
    if (!raw) return []
    sessionStorage.removeItem(ARRIVAL_REQ_PREFILL_KEY)
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
