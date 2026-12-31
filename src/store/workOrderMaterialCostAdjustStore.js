/**
 * 工单用料核对表：报表层调整（实际耗用 / 实际金额 / 批次金额）
 * 只覆盖报表展示与汇总，不回写领料、扣减、出库、退料等业务单据。
 */
import { reactive } from 'vue'
import { persistJson } from '@/utils/safeStorage'

const STORAGE_KEY = 'i_doms_wo_material_cost_report_adjust'

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export const workOrderMaterialCostAdjustState = reactive({
  items: load(),
})

function persist() {
  persistJson(STORAGE_KEY, workOrderMaterialCostAdjustState.items)
}

export function materialCostAdjustKey(workOrderNo, itemCode) {
  return `${String(workOrderNo || '').trim()}::${String(itemCode || '').trim()}`
}

export function getMaterialCostAdjust(workOrderNo, itemCode) {
  const key = materialCostAdjustKey(workOrderNo, itemCode)
  if (!key.startsWith('::') && !key.endsWith('::')) {
    return workOrderMaterialCostAdjustState.items[key] || null
  }
  return null
}

export function saveMaterialCostAdjust(workOrderNo, itemCode, patch = {}) {
  const key = materialCostAdjustKey(workOrderNo, itemCode)
  if (!String(workOrderNo || '').trim() || !String(itemCode || '').trim()) return null
  const prev = workOrderMaterialCostAdjustState.items[key] || {}
  const next = { ...prev }
  if (Object.prototype.hasOwnProperty.call(patch, 'consumedQty')) {
    if (patch.consumedQty == null || patch.consumedQty === '') delete next.consumedQty
    else next.consumedQty = Number(patch.consumedQty)
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'actualAmount')) {
    if (patch.actualAmount == null || patch.actualAmount === '') delete next.actualAmount
    else next.actualAmount = Number(patch.actualAmount)
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'batchAmount')) {
    if (patch.batchAmount == null || patch.batchAmount === '') delete next.batchAmount
    else next.batchAmount = Number(patch.batchAmount)
  }
  const hasConsumed = next.consumedQty != null && Number.isFinite(Number(next.consumedQty))
  const hasAmount = next.actualAmount != null && Number.isFinite(Number(next.actualAmount))
  const hasBatchAmount = next.batchAmount != null && Number.isFinite(Number(next.batchAmount))
  if (!hasConsumed && !hasAmount && !hasBatchAmount) {
    delete workOrderMaterialCostAdjustState.items[key]
    persist()
    return null
  }
  next.updatedAt = new Date().toISOString()
  workOrderMaterialCostAdjustState.items[key] = next
  persist()
  return next
}

export function clearMaterialCostAdjust(workOrderNo, itemCode) {
  const key = materialCostAdjustKey(workOrderNo, itemCode)
  if (!workOrderMaterialCostAdjustState.items[key]) return
  delete workOrderMaterialCostAdjustState.items[key]
  persist()
}
