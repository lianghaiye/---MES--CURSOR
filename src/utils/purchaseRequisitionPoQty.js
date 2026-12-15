/**
 * 采购申请行：已下采购量 / 待采购残量 / 生成状态同步
 * 待采购数量 = max(0, 计划采购量 − 已下采购量)
 */
import { roundNumber } from '@/utils/numberFormat'

function roundQty(n) {
  const r = roundNumber(Number(n) || 0, 4)
  return Number.isFinite(r) ? r : 0
}

export const PR_PO_GEN_STATUS = {
  NONE: '未生成采购',
  PARTIAL: '部分生成采购',
  DONE: '已生成采购',
}

export function getLinePlanPurchaseQty(line) {
  return roundQty(line?.planPurchaseQty)
}

/** 已下采购量（生成 PO 累计）；缺省时按「已生成」整行回填计划量 */
export function getLineOrderedPurchaseQty(line) {
  if (line == null) return 0
  if (line.orderedPurchaseQty != null && line.orderedPurchaseQty !== '') {
    return roundQty(line.orderedPurchaseQty)
  }
  if ((line.poGenStatus || PR_PO_GEN_STATUS.NONE) === PR_PO_GEN_STATUS.DONE) {
    return getLinePlanPurchaseQty(line)
  }
  return 0
}

/** 待采购残量 */
export function getLinePendingPurchaseQty(line) {
  return Math.max(0, roundQty(getLinePlanPurchaseQty(line) - getLineOrderedPurchaseQty(line)))
}

/** 按已下量回写 poGenStatus（不改落库计划量） */
export function syncLinePoGenFromOrdered(line) {
  if (!line) return line
  const plan = getLinePlanPurchaseQty(line)
  const ordered = getLineOrderedPurchaseQty(line)
  line.orderedPurchaseQty = ordered
  if (plan <= 0 || ordered <= 0) {
    line.poGenStatus = PR_PO_GEN_STATUS.NONE
  } else if (ordered + 1e-9 >= plan) {
    line.poGenStatus = PR_PO_GEN_STATUS.DONE
    line.orderedPurchaseQty = plan
  } else {
    line.poGenStatus = PR_PO_GEN_STATUS.PARTIAL
  }
  return line
}

/** 仍有待采残量则可进入待采购清单 / 再次生成 */
export function isLinePendingPo(line) {
  return getLinePendingPurchaseQty(line) > 0
}

/**
 * 确认生成时：把本行生成数量 Q 按源申请行待采量 FIFO 摊到 orderedPurchaseQty
 * @param {Array<{ id?: string, planPurchaseQty?: number, orderedPurchaseQty?: number, poGenStatus?: string }>} sourceLines
 * @param {number} generateQty
 */
export function allocateOrderedPurchaseQty(sourceLines = [], generateQty) {
  let remain = roundQty(generateQty)
  ;(sourceLines || []).forEach((line) => {
    if (!line || remain <= 0) return
    const pending = getLinePendingPurchaseQty(line)
    if (pending <= 0) {
      syncLinePoGenFromOrdered(line)
      return
    }
    const take = Math.min(pending, remain)
    line.orderedPurchaseQty = roundQty(getLineOrderedPurchaseQty(line) + take)
    remain = roundQty(remain - take)
    syncLinePoGenFromOrdered(line)
  })
  return roundQty(generateQty) - remain
}
