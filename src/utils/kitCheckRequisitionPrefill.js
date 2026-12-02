/**
 * 齐套检查弹窗 → 领料申请：勾选物料预填
 * 与到货跟踪预填类似，用 sessionStorage 跨页带物料编码清单；读后即清，避免返回再带一次。
 */

export const KIT_CHECK_REQ_PREFILL_KEY = 'i_doms_kit_check_req_prefill'

/**
 * 写入勾选物料预填（跳转领料申请前调用）
 * @param {Array<{ itemCode: string, itemName?: string, specModel?: string, material?: string, perSetQty?: number, gapQty?: number, availableQty?: number }>} parts
 */
export function saveKitCheckRequisitionPrefill(parts) {
  try {
    sessionStorage.setItem(KIT_CHECK_REQ_PREFILL_KEY, JSON.stringify(parts || []))
  } catch {
    /* ignore quota */
  }
}

/**
 * 读取并清除勾选物料预填
 * @returns {Array}
 */
export function loadKitCheckRequisitionPrefill() {
  try {
    const raw = sessionStorage.getItem(KIT_CHECK_REQ_PREFILL_KEY)
    if (!raw) return []
    sessionStorage.removeItem(KIT_CHECK_REQ_PREFILL_KEY)
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
