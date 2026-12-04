/**
 * 工作中心默认扣减仓库配置（前端 Mock）
 * - 每工作中心 1 个默认仓；空 = 未配置，解析时回退旧逻辑
 * - 持久化 key：i_doms_work_center_deduct_warehouse
 */
import { reactive } from 'vue'
import { persistJson } from '@/utils/safeStorage'
import { getWorkshopNameOptions } from '@/store/workCenterStore'
import { warehouseState } from '@/store/warehouseStore'

const STORAGE_KEY = 'i_doms_work_center_deduct_warehouse'

/** 规范化一行配置；无工作中心则丢弃 */
function normalizeRow(raw) {
  const workCenter = String(raw?.workCenter || '').trim()
  const warehouseName = String(raw?.warehouseName || '').trim()
  const warehouseCode = String(raw?.warehouseCode || '').trim()
  if (!workCenter) return null
  return { workCenter, warehouseName, warehouseCode }
}

/** 从 localStorage 加载；只保留至少有仓名或编码的行 */
function loadRows() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    const list = Array.isArray(parsed?.rows) ? parsed.rows : Array.isArray(parsed) ? parsed : []
    return list
      .map(normalizeRow)
      .filter(Boolean)
      .filter((r) => r.warehouseName || r.warehouseCode)
  } catch {
    return []
  }
}

/** 持久化：只写入至少有仓的行 */
function persist() {
  const rows = workCenterDeductWarehouseState.rows.filter((r) => r.warehouseName || r.warehouseCode)
  persistJson(STORAGE_KEY, { rows })
}

export const workCenterDeductWarehouseState = reactive({
  rows: loadRows(),
})

/**
 * 在启用仓库中按编码优先、名称其次查找
 * @returns {object|null} 仓库行
 */
export function findEnabledWarehouseByCodeOrName({ warehouseCode, warehouseName } = {}) {
  void warehouseState.warehouses
  const list = warehouseState.warehouses || []
  const code = String(warehouseCode || '').trim()
  const name = String(warehouseName || '').trim()
  if (code) {
    const byCode = list.find((w) => w.enabled !== false && String(w.code || '').trim() === code)
    if (byCode) return byCode
  }
  if (name) {
    const byName = list.find((w) => w.enabled !== false && String(w.name || '').trim() === name)
    if (byName) return byName
  }
  return null
}

/**
 * 解析用：有配置且仓仍启用才返回
 * @param {string} workCenter 工作中心
 * @returns {{ warehouseName: string, warehouseCode: string }|null}
 */
export function getDeductWarehouseByWorkCenter(workCenter) {
  const center = String(workCenter || '').trim()
  if (!center) return null
  void workCenterDeductWarehouseState.rows
  const row = workCenterDeductWarehouseState.rows.find((r) => r.workCenter === center)
  if (!row || !(row.warehouseName || row.warehouseCode)) return null
  const hit = findEnabledWarehouseByCodeOrName(row)
  if (!hit) return null
  return { warehouseName: hit.name, warehouseCode: hit.code || '' }
}

/**
 * 编辑器用行集：仅「车间」类型工作中心 ∪ 已保存有仓且仍属车间的孤儿行
 * （非车间节点不出现在扣减仓配置里）
 */
export function listDeductWarehouseRowsForEditor() {
  void workCenterDeductWarehouseState.rows
  const workshops = new Set(getWorkshopNameOptions())
  const map = new Map()
  for (const c of workshops) {
    map.set(c, { workCenter: c, warehouseName: '', warehouseCode: '' })
  }
  for (const r of workCenterDeductWarehouseState.rows) {
    // 只回填仍在车间清单中的配置；非车间历史配置保存时会被清掉
    if (!workshops.has(r.workCenter)) continue
    map.set(r.workCenter, {
      workCenter: r.workCenter,
      warehouseName: r.warehouseName || '',
      warehouseCode: r.warehouseCode || '',
    })
  }
  return Array.from(map.values())
}

/**
 * 保存编辑行：校验停用仓；只写入有仓的行
 * @param {Array} rows 编辑草稿行
 * @returns {{ ok: boolean, message?: string }}
 */
export function saveWorkCenterDeductWarehouses(rows) {
  const next = []
  for (const raw of rows || []) {
    const row = normalizeRow(raw)
    if (!row) continue
    if (!row.warehouseName && !row.warehouseCode) continue
    const hit = findEnabledWarehouseByCodeOrName(row)
    if (!hit) {
      return {
        ok: false,
        message: `工作中心「${row.workCenter}」的仓库已停用或不存在，请改选或清空`,
      }
    }
    next.push({
      workCenter: row.workCenter,
      warehouseName: hit.name,
      warehouseCode: hit.code || '',
    })
  }
  workCenterDeductWarehouseState.rows = next
  persist()
  return { ok: true }
}
