/**
 * 工作中心（组织机构）主数据 — 前端 Mock
 * 支持公司→工厂→部门→车间等层级；业务下拉一般取启用中的名称列表
 */
import { reactive, watch } from 'vue'
import dayjs from 'dayjs'
import { persistJson } from '@/utils/safeStorage'

const STORAGE_KEY = 'i_doms_work_centers'
const SEED_VERSION_KEY = 'i_doms_work_centers_seed_v'
const CURRENT_SEED_VERSION = '1'

/** 机构类型（与原型下拉一致） */
export const WORK_CENTER_ORG_TYPES = [
  { label: '公司', value: '公司' },
  { label: '工厂', value: '工厂' },
  { label: '部门', value: '部门' },
  { label: '车间', value: '车间' },
  { label: '人员', value: '人员' },
]

/** 可作为「工作中心」业务选项的机构类型（不含公司/人员） */
const SELECTABLE_ORG_TYPES = new Set(['工厂', '部门', '车间'])

function createSeed() {
  const today = dayjs().format('YYYY-MM-DD')
  const companyId = 'wc-org-co'
  const factoryId = 'wc-default'
  return [
    {
      id: companyId,
      code: 'ORG-CO',
      name: '示例公司',
      orgType: '公司',
      parentId: '',
      managerName: 'admin1',
      enabled: true,
      remark: '根节点',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: factoryId,
      code: 'WC-DEFAULT',
      name: '默认工厂',
      orgType: '工厂',
      parentId: companyId,
      managerName: 'admin1',
      enabled: true,
      remark: '默认工厂',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-pump',
      code: 'WC-PUMP',
      name: '机泵',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-asm-center',
      code: 'WC-ASM-CTR',
      name: '组装中心',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-machine',
      code: 'WC-MACH',
      name: '机加车间',
      orgType: '车间',
      parentId: factoryId,
      managerName: '李四',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-assemble',
      code: 'WC-ASM',
      name: '装配车间',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-final',
      code: 'WC-FINAL',
      name: '总装车间',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-heat',
      code: 'WC-HEAT',
      name: '热处理车间',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '',
      updatedAt: today,
      createdAt: today,
    },
    {
      id: 'wc-mech',
      code: 'WC-MECH',
      name: '机械中心',
      orgType: '车间',
      parentId: factoryId,
      managerName: '',
      enabled: true,
      remark: '兼容仓库主数据所属工作中心',
      updatedAt: today,
      createdAt: today,
    },
  ]
}

function loadInitial() {
  try {
    const ver = localStorage.getItem(SEED_VERSION_KEY)
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw && ver === CURRENT_SEED_VERSION) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed?.list)) return parsed.list
    }
  } catch {
    /* ignore */
  }
  const seed = createSeed()
  try {
    localStorage.setItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
    persistJson(STORAGE_KEY, { list: seed })
  } catch {
    /* ignore */
  }
  return seed
}

function persist() {
  persistJson(STORAGE_KEY, { list: workCenterState.list })
}

export const workCenterState = reactive({
  list: loadInitial(),
})

watch(
  () => workCenterState.list,
  () => persist(),
  { deep: true },
)

/** 按 id 取节点 */
export function getWorkCenterById(id) {
  if (!id) return null
  return workCenterState.list.find((r) => r.id === id) || null
}

/** 上级机构显示名 */
export function getWorkCenterParentName(row) {
  if (!row?.parentId) return '—'
  return getWorkCenterById(row.parentId)?.name || '—'
}

/**
 * 业务下拉用名称列表（启用 + 工厂/部门/车间）
 * 兼容原 workCenterOptions / WAREHOUSE_WORK_CENTERS
 */
export function getWorkCenterNameOptions() {
  void workCenterState.list
  return workCenterState.list
    .filter((r) => r.enabled !== false && SELECTABLE_ORG_TYPES.has(r.orgType))
    .map((r) => r.name)
}

/**
 * 仅「车间」类型且启用的名称（库存扣减默认仓配置等场景）
 */
export function getWorkshopNameOptions() {
  void workCenterState.list
  return workCenterState.list
    .filter((r) => r.enabled !== false && r.orgType === '车间')
    .map((r) => r.name)
}

/** a-select options */
export function getWorkCenterSelectOptions() {
  return getWorkCenterNameOptions().map((name) => ({ label: name, value: name }))
}

/** 上级机构下拉：排除自身与子孙，避免环 */
export function getWorkCenterParentOptions(excludeId) {
  void workCenterState.list
  const blocked = new Set()
  if (excludeId) {
    blocked.add(excludeId)
    const queue = [excludeId]
    while (queue.length) {
      const id = queue.shift()
      workCenterState.list.forEach((r) => {
        if (r.parentId === id && !blocked.has(r.id)) {
          blocked.add(r.id)
          queue.push(r.id)
        }
      })
    }
  }
  return workCenterState.list
    .filter((r) => r.enabled !== false && !blocked.has(r.id))
    .map((r) => ({
      label: `${r.name}（${r.orgType}）`,
      value: r.id,
    }))
}

function normalizePayload(payload = {}) {
  return {
    code: String(payload.code || '').trim(),
    name: String(payload.name || '').trim(),
    orgType: String(payload.orgType || '').trim(),
    parentId: String(payload.parentId || '').trim(),
    managerName: String(payload.managerName || '').trim(),
    enabled: payload.enabled !== false,
    remark: String(payload.remark || '').trim(),
  }
}

/** 新增工作中心 */
export function addWorkCenter(payload) {
  const data = normalizePayload(payload)
  if (!data.code) return { ok: false, message: '请输入编码' }
  if (!data.name) return { ok: false, message: '请输入名称' }
  if (!data.orgType) return { ok: false, message: '请选择机构类型' }
  if (workCenterState.list.some((r) => r.code === data.code)) {
    return { ok: false, message: '编码已存在' }
  }
  if (workCenterState.list.some((r) => r.name === data.name)) {
    return { ok: false, message: '名称已存在' }
  }
  if (data.parentId && !getWorkCenterById(data.parentId)) {
    return { ok: false, message: '上级机构不存在' }
  }
  const now = dayjs().format('YYYY-MM-DD')
  const row = {
    id: `wc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...data,
    updatedAt: now,
    createdAt: now,
  }
  workCenterState.list = [row, ...workCenterState.list]
  return { ok: true, record: row }
}

/** 更新工作中心 */
export function updateWorkCenter(id, payload) {
  const idx = workCenterState.list.findIndex((r) => r.id === id)
  if (idx < 0) return { ok: false, message: '记录不存在' }
  const data = normalizePayload(payload)
  if (!data.code) return { ok: false, message: '请输入编码' }
  if (!data.name) return { ok: false, message: '请输入名称' }
  if (!data.orgType) return { ok: false, message: '请选择机构类型' }
  if (workCenterState.list.some((r) => r.code === data.code && r.id !== id)) {
    return { ok: false, message: '编码已存在' }
  }
  if (workCenterState.list.some((r) => r.name === data.name && r.id !== id)) {
    return { ok: false, message: '名称已存在' }
  }
  if (data.parentId === id) return { ok: false, message: '上级机构不能是自身' }
  if (data.parentId) {
    // 禁止挂到自己的子孙下
    const blocked = new Set([id])
    const queue = [id]
    while (queue.length) {
      const cur = queue.shift()
      workCenterState.list.forEach((r) => {
        if (r.parentId === cur && !blocked.has(r.id)) {
          blocked.add(r.id)
          queue.push(r.id)
        }
      })
    }
    if (blocked.has(data.parentId)) {
      return { ok: false, message: '上级机构不能是当前节点的下级' }
    }
    if (!getWorkCenterById(data.parentId)) {
      return { ok: false, message: '上级机构不存在' }
    }
  }
  const prev = workCenterState.list[idx]
  const next = {
    ...prev,
    ...data,
    updatedAt: dayjs().format('YYYY-MM-DD'),
  }
  const copy = workCenterState.list.slice()
  copy[idx] = next
  workCenterState.list = copy
  return { ok: true, record: next }
}

/** 删除：有子节点或挂靠班组时禁止 */
export function removeWorkCenter(id) {
  const row = getWorkCenterById(id)
  if (!row) return { ok: false, message: '记录不存在' }
  if (workCenterState.list.some((r) => r.parentId === id)) {
    return { ok: false, message: '存在下级机构，无法删除' }
  }
  workCenterState.list = workCenterState.list.filter((r) => r.id !== id)
  return { ok: true }
}

/**
 * 挂靠班组数（由调用方传入组别列表，避免与 employeeGroupStore 循环依赖）
 * @param {string} workCenterName
 * @param {Array<{ workCenter?: string, status?: string }>} groups
 */
export function countAttachedGroups(workCenterName, groups = []) {
  const name = String(workCenterName || '').trim()
  if (!name) return 0
  return (groups || []).filter(
    (g) => g.status !== '禁用' && String(g.workCenter || '').trim() === name,
  ).length
}
