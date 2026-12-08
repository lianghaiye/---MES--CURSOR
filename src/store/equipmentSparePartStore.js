/**
 * 设备备件台账 Store（主数据；不扣库存）
 */
import { reactive } from 'vue'
import dayjs from 'dayjs'
import {
  buildSpareSnapshotText,
  createEquipmentSparePartSeed,
  formatSparePartLabel,
  matchSparePartIdByName,
  nextSparePartCode,
} from '@/mock/equipmentSpareParts'

const SEED_KEY = 'i_doms_equipment_spare_parts_v'
const SEED_VERSION = '1'
const DATA_KEY = 'i_doms_equipment_spare_parts_data_v1'

function nowText() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

/** 读本地；版本不一致则重种 */
function loadParts() {
  try {
    if (localStorage.getItem(SEED_KEY) !== SEED_VERSION) {
      const seed = createEquipmentSparePartSeed()
      localStorage.setItem(SEED_KEY, SEED_VERSION)
      localStorage.setItem(DATA_KEY, JSON.stringify(seed))
      return seed
    }
    const raw = localStorage.getItem(DATA_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return createEquipmentSparePartSeed()
}

function persist() {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(equipmentSparePartState.parts))
    localStorage.setItem(SEED_KEY, SEED_VERSION)
  } catch {
    /* ignore */
  }
}

export const equipmentSparePartState = reactive({
  parts: loadParts(),
})

/** 列表筛选 */
export function listEquipmentSpareParts(filters = {}) {
  const status = filters.status
  const code = String(filters.code || '').trim()
  const name = String(filters.name || '').trim()
  const spec = String(filters.spec || '').trim()
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  return equipmentSparePartState.parts
    .filter((row) => {
      if (status && row.status !== status) return false
      if (code && !(row.code || '').includes(code)) return false
      if (name && !(row.name || '').includes(name)) return false
      if (spec && !(row.spec || '').includes(spec)) return false
      if (keyword) {
        const hay = `${row.code || ''} ${row.name || ''} ${row.spec || ''}`.toLowerCase()
        if (!hay.includes(keyword)) return false
      }
      return true
    })
    .slice()
    .sort((a, b) => String(a.code).localeCompare(String(b.code)))
}

export function getEquipmentSparePartById(id) {
  return equipmentSparePartState.parts.find((p) => p.id === id) || null
}

export function getEquipmentSparePartByCode(code) {
  const c = String(code || '')
    .trim()
    .toUpperCase()
  if (!c) return null
  return (
    equipmentSparePartState.parts.find(
      (p) =>
        String(p.code || '')
          .trim()
          .toUpperCase() === c,
    ) || null
  )
}

/** 选择器用：启用备件；已选停用项仍带回保证回显 */
export function listEnabledSparePartOptions(extraIds = []) {
  const extra = new Set((extraIds || []).filter(Boolean))
  return equipmentSparePartState.parts
    .filter((p) => p.status === '启用' || extra.has(p.id))
    .map((p) => ({
      value: p.id,
      label: formatSparePartLabel(p),
      disabled: p.status !== '启用',
      part: p,
    }))
}

export function resolveSpareDisplayText(ids = [], fallbackText = '') {
  const text = buildSpareSnapshotText(equipmentSparePartState.parts, ids)
  if (text) return text
  const fb = String(fallbackText || '').trim()
  return fb && fb !== '无' ? fb : ''
}

export function matchSpareIdsFromText(nameText) {
  const id = matchSparePartIdByName(equipmentSparePartState.parts, nameText)
  return id ? [id] : []
}

/** 新增备件 */
export function addEquipmentSparePart(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入备件名称' }
  const unit = String(payload.unit || '').trim() || '个'
  const code = String(payload.code || '').trim() || nextSparePartCode(equipmentSparePartState.parts)
  if (getEquipmentSparePartByCode(code)) {
    return { ok: false, message: `备件编码「${code}」已存在` }
  }
  const safeQty =
    payload.safeQty != null && payload.safeQty !== '' ? Number(payload.safeQty) : null
  if (safeQty != null && (Number.isNaN(safeQty) || safeQty < 0)) {
    return { ok: false, message: '安全库存须为不小于 0 的数字' }
  }
  const now = nowText()
  const row = {
    id: payload.id || `eq-sp-${Date.now()}`,
    code,
    name,
    spec: String(payload.spec || '').trim(),
    unit,
    safeQty,
    remark: String(payload.remark || '').trim(),
    status: payload.status || '启用',
    creator: operator,
    createdAt: now,
    updater: operator,
    updatedAt: now,
  }
  equipmentSparePartState.parts.push(row)
  persist()
  return { ok: true, part: row }
}

/** 更新备件（编码不可改） */
export function updateEquipmentSparePart(id, payload = {}, operator = 'admin1') {
  const idx = equipmentSparePartState.parts.findIndex((p) => p.id === id)
  if (idx < 0) return { ok: false, message: '备件不存在' }
  const name = String(payload.name != null ? payload.name : equipmentSparePartState.parts[idx].name)
    .trim()
  if (!name) return { ok: false, message: '请输入备件名称' }
  const unit =
    String(payload.unit != null ? payload.unit : equipmentSparePartState.parts[idx].unit).trim() ||
    '个'
  let safeQty = equipmentSparePartState.parts[idx].safeQty
  if (payload.safeQty !== undefined) {
    safeQty =
      payload.safeQty != null && payload.safeQty !== '' ? Number(payload.safeQty) : null
    if (safeQty != null && (Number.isNaN(safeQty) || safeQty < 0)) {
      return { ok: false, message: '安全库存须为不小于 0 的数字' }
    }
  }
  const prev = equipmentSparePartState.parts[idx]
  equipmentSparePartState.parts[idx] = {
    ...prev,
    name,
    spec: payload.spec != null ? String(payload.spec).trim() : prev.spec,
    unit,
    safeQty,
    remark: payload.remark != null ? String(payload.remark).trim() : prev.remark,
    status: payload.status != null ? payload.status : prev.status,
    updater: operator,
    updatedAt: nowText(),
  }
  persist()
  return { ok: true, part: equipmentSparePartState.parts[idx] }
}

/** 启用 / 停用 */
export function setEquipmentSparePartStatus(id, status, operator = 'admin1') {
  if (!['启用', '停用'].includes(status)) return { ok: false, message: '状态无效' }
  return updateEquipmentSparePart(id, { status }, operator)
}
