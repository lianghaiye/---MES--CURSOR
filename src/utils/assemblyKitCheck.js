/**
 * 总装 / 生产工单「齐套检查」：只读校验，不做任何库存锁定 / 占用操作。
 * 数据复用「齐套进度」看板（按对应工单维度）的物料明细，口径与该看板一致。
 */
import { buildKitSupplyDashboard, KIT_VIEW_MODE } from '@/utils/kitSupplyDashboard'

/** 转数字，非法值按 0 */
function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/**
 * 单套用量：优先取 BOM 单位用量；缺失时用「需求数 / 工单计划数」反推
 * @param {object} line 齐套物料行
 * @param {number} planQty 工单计划套数
 */
function resolvePerSetQty(line, planQty) {
  const usage = num(line.unitUsage)
  if (usage > 0) return usage
  return planQty > 0 ? num(line.demandQty) / planQty : 0
}

/**
 * 构建工单齐套检查结果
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

  // 齐套行 id 约定：总装工单 awo-{工单id}；生产工单 wo-{工单id}
  const isAssembly = source !== 'production'
  const dashboard = buildKitSupplyDashboard({
    kitView: isAssembly ? KIT_VIEW_MODE.ASSEMBLY_WORK_ORDER : KIT_VIEW_MODE.PRODUCTION_WORK_ORDER,
  })
  const rowId = `-${workOrder.id}`
  const row = (dashboard.kitting || []).find((r) => r.id === rowId)
  const planSets = num(row?.qty ?? workOrder.scheduleQty ?? workOrder.planQty)
  const srcLines = row?.allLines || []
  // 未关联到计划 BOM：没有物料明细，无法判断齐套
  if (!srcLines.length) return { ...empty, planSets }

  let readySets = Infinity
  let issuedSets = Infinity
  const lines = srcLines.map((l) => {
    const perSet = resolvePerSetQty(l, planSets)
    const availableQty = num(l.availableQty)
    // 该物料最多能凑几套 = 可用数 / 单套用量（向下取整）
    if (perSet > 0) {
      readySets = Math.min(readySets, Math.floor(availableQty / perSet))
      issuedSets = Math.min(issuedSets, Math.floor(num(l.requisitionQty) / perSet))
    }
    return {
      key: l.id,
      itemName: l.itemName || '—',
      itemCode: l.itemCode || '—',
      specModel: l.specModel || '—',
      material: l.material || '—',
      perSetQty: perSet,
      stockQty: num(l.physicalQty ?? l.stockQty),
      inTransitQty: num(l.inTransitQty),
      availableQty,
      gapQty: num(l.gapQty),
    }
  })

  return {
    planSets,
    // 可齐套套数不超过计划套数
    readySets: Number.isFinite(readySets) ? Math.min(readySets, planSets) : planSets,
    issuedSets: Number.isFinite(issuedSets) ? Math.min(issuedSets, planSets) : 0,
    lines,
    shortageCount: lines.filter((l) => l.gapQty > 0).length,
    hasBom: true,
  }
}
