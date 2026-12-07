import { reactive, watch } from 'vue'
import dayjs from 'dayjs'
import {
  createEquipmentCategorySeed,
  createEquipmentDeviceSeed,
  createInspectionItemSeed,
  createInspectionStandardSeed,
  createInspectionTaskSeed,
  createMaintainItemSeed,
  createMaintainOrderSeed,
  createMaintainPlanSeed,
  createRepairOrderSeed,
  createScheduleSeed,
  normalizeCategory,
  normalizeDevice,
  normalizeInspectionItem,
  normalizeInspectionStandard,
  normalizeMaintainItem,
  normalizeMaintainPlan,
  normalizeSchedule,
  EQUIPMENT_CATEGORY_OPTIONS,
  EQUIPMENT_STATUS,
  INSPECTION_TASK_STATUS,
  MAINTAIN_ORDER_STATUS,
  REPAIR_STATUS,
  CALENDAR_DAY_TYPE,
  SCHEDULE_KIND,
} from '@/mock/equipmentSeed'
import { libraryFieldToEquipmentPlanItem } from '@/mock/equipmentMetricLibrary'
import {
  getEquipmentMetricFieldById,
  registerEquipmentMetricPlanRefChecker,
} from '@/store/equipmentMetricLibraryStore'
import {
  getEquipmentPlanTemplateById,
  listEnabledInspectionPlanAsStandards,
  listEnabledMaintainPlansFromTemplates,
} from '@/store/equipmentPlanTemplateStore'
import {
  equipmentPlanMatchesDevice,
  planTemplateToLegacyStandard,
} from '@/mock/equipmentPlanTemplate'

const STORAGE_KEY = 'i_doms_equipment_v1'
const SEED_VERSION_KEY = 'i_doms_equipment_seed_v'
/** v5：点检/保养项合并为设备指标库（指标库另有独立 seed） */
const CURRENT_SEED_VERSION = '5'

function nowText() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

function loadRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function shouldReseed() {
  return localStorage.getItem(SEED_VERSION_KEY) !== CURRENT_SEED_VERSION
}

function buildSeed() {
  const devices = createEquipmentDeviceSeed()
  const standards = createInspectionStandardSeed()
  return {
    categories: createEquipmentCategorySeed(),
    devices,
    inspectionItems: createInspectionItemSeed(),
    standards,
    inspectionTasks: createInspectionTaskSeed(devices, standards),
    maintainItems: createMaintainItemSeed(),
    maintainPlans: createMaintainPlanSeed(),
    maintainOrders: createMaintainOrderSeed(devices),
    repairOrders: createRepairOrderSeed(devices),
    schedules: createScheduleSeed(),
    scheduleLogs: [],
    // date -> 生产日|休息日|停线日；未配置默认：周末休息、工作日生产
    calendarDays: {},
  }
}

function loadInitial() {
  if (shouldReseed()) return buildSeed()
  const stored = loadRaw()
  if (stored?.devices?.length) {
    return {
      categories: (stored.categories || []).map(normalizeCategory),
      devices: (stored.devices || []).map(normalizeDevice),
      inspectionItems: (stored.inspectionItems || []).map(normalizeInspectionItem),
      standards: (stored.standards || []).map(normalizeInspectionStandard),
      inspectionTasks: stored.inspectionTasks || [],
      maintainItems: (stored.maintainItems || []).map(normalizeMaintainItem),
      maintainPlans: (stored.maintainPlans || []).map(normalizeMaintainPlan),
      maintainOrders: stored.maintainOrders || [],
      repairOrders: stored.repairOrders || [],
      schedules: (stored.schedules || []).map(normalizeSchedule),
      scheduleLogs: stored.scheduleLogs || [],
      calendarDays: stored.calendarDays || {},
    }
  }
  return buildSeed()
}

const initial = loadInitial()

export const equipmentState = reactive({
  categories: initial.categories,
  devices: initial.devices,
  inspectionItems: initial.inspectionItems,
  standards: initial.standards,
  inspectionTasks: initial.inspectionTasks,
  maintainItems: initial.maintainItems,
  maintainPlans: initial.maintainPlans,
  maintainOrders: initial.maintainOrders,
  repairOrders: initial.repairOrders,
  schedules: initial.schedules,
  scheduleLogs: initial.scheduleLogs,
  calendarDays: initial.calendarDays,
})

// 指标库删除前校验：是否被点检/保养方案 itemIds 引用（须在 equipmentState 就绪后注册）
registerEquipmentMetricPlanRefChecker((id) => {
  if (!id) return false
  if ((equipmentState.standards || []).some((s) => (s.itemIds || []).includes(id))) return true
  return (equipmentState.maintainPlans || []).some((p) => (p.itemIds || []).includes(id))
})

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      categories: equipmentState.categories,
      devices: equipmentState.devices,
      inspectionItems: equipmentState.inspectionItems,
      standards: equipmentState.standards,
      inspectionTasks: equipmentState.inspectionTasks,
      maintainItems: equipmentState.maintainItems,
      maintainPlans: equipmentState.maintainPlans,
      maintainOrders: equipmentState.maintainOrders,
      repairOrders: equipmentState.repairOrders,
      schedules: equipmentState.schedules,
      scheduleLogs: equipmentState.scheduleLogs,
      calendarDays: equipmentState.calendarDays,
    }),
  )
  localStorage.setItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION)
}

watch(equipmentState, persist, { deep: true })
persist()

let deviceSeq = equipmentState.devices.length + 1
let standardSeq = equipmentState.standards.length + 1
let taskSeq = equipmentState.inspectionTasks.length + 1
let maintainSeq = equipmentState.maintainOrders.length + 1
let repairSeq = equipmentState.repairOrders.length + 1
let categorySeq = equipmentState.categories.length + 1
let inspItemSeq = equipmentState.inspectionItems.length + 1
let mainItemSeq = equipmentState.maintainItems.length + 1
let mainPlanSeq = equipmentState.maintainPlans.length + 1
function nextNo(prefix, seq) {
  return `${prefix}${dayjs().format('YYYYMMDD')}${String(seq).padStart(3, '0')}`
}

/** 下拉用：优先可维护分类名称，空则回落常量 */
export function listCategorySelectOptions() {
  const names = equipmentState.categories.map((c) => c.name).filter(Boolean)
  const uniq = [...new Set(names)]
  if (!uniq.length) return EQUIPMENT_CATEGORY_OPTIONS
  return uniq.map((n) => ({ label: n, value: n }))
}

/**
 * 设备概览聚合（对齐原型一屏结构）
 * 完好率 = 在用 / (总数 - 报废)；今日任务含点检+保养
 */
export function getEquipmentOverview() {
  const devices = equipmentState.devices
  const today = dayjs().format('YYYY-MM-DD')
  const inUse = devices.filter((d) => d.status === EQUIPMENT_STATUS.IN_USE).length
  const idle = devices.filter((d) => d.status === EQUIPMENT_STATUS.IDLE).length
  const repairing = devices.filter((d) => d.status === EQUIPMENT_STATUS.REPAIRING).length
  const scrapped = devices.filter((d) => d.status === EQUIPMENT_STATUS.SCRAPPED).length
  const activeTotal = Math.max(devices.length - scrapped, 1)
  const intactRate = Math.round((inUse / activeTotal) * 100)

  const todayInsp = equipmentState.inspectionTasks.filter((t) => t.planDate === today)
  const inspDone = todayInsp.filter(
    (t) =>
      t.status === INSPECTION_TASK_STATUS.DONE || t.status === INSPECTION_TASK_STATUS.ABNORMAL,
  ).length
  const inspPending = todayInsp.filter((t) => t.status === INSPECTION_TASK_STATUS.PENDING).length
  const inspTotal = todayInsp.length

  const todayMaintain = equipmentState.maintainOrders.filter(
    (o) => o.planDate === today || String(o.executedAt || '').startsWith(today),
  )
  // 无今日计划日的也把待执行算进今日待办口径
  const maintainPendingAll = equipmentState.maintainOrders.filter(
    (o) => o.status === MAINTAIN_ORDER_STATUS.PENDING,
  )
  const maintainDoneToday = equipmentState.maintainOrders.filter(
    (o) => o.status === MAINTAIN_ORDER_STATUS.DONE && String(o.executedAt || '').startsWith(today),
  ).length
  const maintainPending = maintainPendingAll.length
  const maintainTotal = maintainDoneToday + maintainPending

  const abnormalTasks = equipmentState.inspectionTasks.filter(
    (t) => t.status === INSPECTION_TASK_STATUS.ABNORMAL,
  )
  const closedFromAbnormal = equipmentState.repairOrders.filter(
    (r) => r.source === '点检异常' && r.status === REPAIR_STATUS.CLOSED,
  ).length
  const openAbnormalRepairs = equipmentState.repairOrders.filter(
    (r) =>
      r.source === '点检异常' &&
      r.status !== REPAIR_STATUS.CLOSED,
  ).length
  const loopTotal = Math.max(abnormalTasks.length, closedFromAbnormal + openAbnormalRepairs)
  const loopDone = closedFromAbnormal

  const todayTaskDone = inspDone + maintainDoneToday
  const todayTaskPending = inspPending + maintainPending
  const todayTaskTotal = todayTaskDone + todayTaskPending

  const openRepairs = equipmentState.repairOrders.filter(
    (r) => r.status !== REPAIR_STATUS.CLOSED,
  )
  const pendingRepair = openRepairs.filter((r) => r.status === REPAIR_STATUS.PENDING).length

  // 最近动态：点检完成 / 保养完成 / 报修，按时间倒序取 4 条
  const activities = []
  equipmentState.inspectionTasks
    .filter((t) => t.executedAt)
    .forEach((t) => {
      activities.push({
        who: t.executor || '操作工',
        text: `扫码点检 ${t.deviceCode}`,
        time: t.executedAt,
        tag:
          t.status === INSPECTION_TASK_STATUS.ABNORMAL ? '异常' : '已完成',
        tagColor: t.status === INSPECTION_TASK_STATUS.ABNORMAL ? 'warning' : 'success',
        sort: t.executedAt,
      })
    })
  equipmentState.maintainOrders
    .filter((o) => o.executedAt)
    .forEach((o) => {
      activities.push({
        who: o.executor || '操作工',
        text: `扫码保养 ${o.deviceCode}`,
        time: o.executedAt,
        tag: '已完成',
        tagColor: 'success',
        sort: o.executedAt,
      })
    })
  equipmentState.repairOrders.forEach((r) => {
    activities.push({
      who: r.reporter || '报修人',
      text: `扫码报修 ${r.deviceCode}`,
      time: r.reportedAt || r.createdAt,
      tag: r.status === REPAIR_STATUS.CLOSED ? '已关闭' : '已转工单',
      tagColor: r.status === REPAIR_STATUS.CLOSED ? 'default' : 'processing',
      sort: r.reportedAt || r.createdAt,
    })
  })
  activities.sort((a, b) => String(b.sort).localeCompare(String(a.sort)))

  return {
    deviceTotal: devices.length,
    inUse,
    idle,
    repairing,
    scrapped,
    intactRate,
    qrCovered: devices.filter((d) => d.code).length,
    todayTaskTotal,
    todayTaskDone,
    todayTaskPending,
    inspDone,
    inspTotal: Math.max(inspTotal, inspDone + inspPending),
    maintainDone: maintainDoneToday,
    maintainTotal: Math.max(maintainTotal, 1),
    loopDone,
    loopTotal: Math.max(loopTotal, 1),
    pendingInsp: inspPending,
    pendingMaintain: maintainPending,
    pendingRepair,
    openRepairCount: openRepairs.length,
    openRepairs: openRepairs.slice(0, 5),
    recentActivities: activities.slice(0, 4),
    updatedAt: dayjs().format('MM-DD HH:mm'),
  }
}

/* ---------- 设备台账 ---------- */
export function listDevices(filters = {}) {
  const code = String(filters.code || '')
    .trim()
    .toUpperCase()
  const name = String(filters.name || '').trim()
  const status = filters.status
  const category = filters.category
  return equipmentState.devices.filter((d) => {
    if (
      code &&
      !String(d.code || '')
        .toUpperCase()
        .includes(code)
    )
      return false
    if (name && !String(d.name || '').includes(name)) return false
    if (status && d.status !== status) return false
    if (category && d.category !== category) return false
    return true
  })
}

export function getDeviceById(id) {
  return equipmentState.devices.find((d) => d.id === id) || null
}

export function addDevice(payload = {}, operator = 'admin1') {
  const code = String(payload.code || '').trim() || `EQ-${String(deviceSeq).padStart(3, '0')}`
  deviceSeq += 1
  if (equipmentState.devices.some((d) => d.code === code)) {
    return { ok: false, message: `设备编码「${code}」已存在` }
  }
  if (!String(payload.name || '').trim()) return { ok: false, message: '请输入设备名称' }
  const t = nowText()
  const row = normalizeDevice({
    ...payload,
    id: `eq-d-${Date.now()}`,
    code,
    creator: operator,
    createdAt: t,
    updater: operator,
    updatedAt: t,
  })
  equipmentState.devices.unshift(row)
  return { ok: true, device: row }
}

export function updateDevice(id, payload = {}, operator = 'admin1') {
  const row = getDeviceById(id)
  if (!row) return { ok: false, message: '设备不存在' }
  const nextCode = payload.code != null ? String(payload.code).trim() : row.code
  if (nextCode && equipmentState.devices.some((d) => d.id !== id && d.code === nextCode)) {
    return { ok: false, message: `设备编码「${nextCode}」已存在` }
  }
  Object.assign(row, normalizeDevice({ ...row, ...payload, code: nextCode }), {
    id: row.id,
    creator: row.creator,
    createdAt: row.createdAt,
    updater: operator,
    updatedAt: nowText(),
  })
  return { ok: true, device: row }
}

export function deleteDevice(id) {
  const idx = equipmentState.devices.findIndex((d) => d.id === id)
  if (idx < 0) return { ok: false, message: '设备不存在' }
  const linked =
    equipmentState.inspectionTasks.some(
      (t) => t.deviceId === id && t.status === INSPECTION_TASK_STATUS.PENDING,
    ) ||
    equipmentState.maintainOrders.some(
      (t) => t.deviceId === id && t.status === MAINTAIN_ORDER_STATUS.PENDING,
    ) ||
    equipmentState.repairOrders.some((t) => t.deviceId === id && t.status !== REPAIR_STATUS.CLOSED)
  if (linked) return { ok: false, message: '存在未完成的点检/保养/维修任务，无法删除' }
  equipmentState.devices.splice(idx, 1)
  return { ok: true }
}

/* ---------- 点检标准 ---------- */
export function listInspectionStandards(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.standards.filter((s) => {
    if (filters.enabled != null && Boolean(s.enabled) !== Boolean(filters.enabled)) return false
    if (filters.category && s.category !== filters.category) return false
    if (keyword && !`${s.code}${s.name}`.includes(keyword)) {
      return false
    }
    return true
  })
}

export function addInspectionStandard(payload = {}, operator = 'admin1') {
  const code = String(payload.code || '').trim() || `IS-${String(standardSeq).padStart(3, '0')}`
  standardSeq += 1
  if (!String(payload.name || '').trim()) return { ok: false, message: '请输入标准名称' }
  const items = (payload.items || []).filter((i) => String(i.name || '').trim())
  if (!items.length) return { ok: false, message: '请至少添加一个点检项' }
  const t = nowText()
  const row = normalizeInspectionStandard({
    ...payload,
    id: `eq-is-${Date.now()}`,
    code,
    items,
    creator: operator,
    createdAt: t,
    updater: operator,
    updatedAt: t,
  })
  equipmentState.standards.unshift(row)
  return { ok: true, standard: row }
}

export function updateInspectionStandard(id, payload = {}, operator = 'admin1') {
  const row = equipmentState.standards.find((s) => s.id === id)
  if (!row) return { ok: false, message: '点检标准不存在' }
  const items = (payload.items || row.items || []).filter((i) => String(i.name || '').trim())
  if (!items.length) return { ok: false, message: '请至少添加一个点检项' }
  Object.assign(
    row,
    normalizeInspectionStandard({
      ...row,
      ...payload,
      items,
      updater: operator,
      updatedAt: nowText(),
    }),
    { id: row.id, creator: row.creator, createdAt: row.createdAt },
  )
  return { ok: true, standard: row }
}

export function deleteInspectionStandard(id) {
  const idx = equipmentState.standards.findIndex((s) => s.id === id)
  if (idx < 0) return { ok: false, message: '点检标准不存在' }
  equipmentState.standards.splice(idx, 1)
  return { ok: true }
}

/* ---------- 点检任务 ---------- */
export function listInspectionTasks(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.inspectionTasks.filter((t) => {
    if (filters.status && t.status !== filters.status) return false
    if (filters.planDate && t.planDate !== filters.planDate) return false
    if (
      keyword &&
      !`${t.taskNo}${t.deviceCode}${t.deviceName}${t.standardName}`.includes(keyword)
    ) {
      return false
    }
    return true
  })
}

/** 解析某日生产日历类型；未配置时：周六日=休息日，其余=生产日 */
export function getCalendarDayType(dateStr) {
  const key = dateStr || dayjs().format('YYYY-MM-DD')
  if (equipmentState.calendarDays[key]) return equipmentState.calendarDays[key]
  const d = dayjs(key).day()
  return d === 0 || d === 6 ? CALENDAR_DAY_TYPE.REST : CALENDAR_DAY_TYPE.WORK
}

/** 仅生产日允许自动生成点检；休息日跳过，停线日顺延到下个生产日由人工再点 */
export function isScheduleGenerateDay(dateStr) {
  return getCalendarDayType(dateStr) === CALENDAR_DAY_TYPE.WORK
}

/** 循环切换：生产日 → 休息日 → 停线日 → 清除自定义（回默认） */
export function cycleCalendarDay(dateStr) {
  const key = dateStr || dayjs().format('YYYY-MM-DD')
  const order = [CALENDAR_DAY_TYPE.WORK, CALENDAR_DAY_TYPE.REST, CALENDAR_DAY_TYPE.STOP]
  const cur = equipmentState.calendarDays[key]
  if (!cur) {
    equipmentState.calendarDays[key] = CALENDAR_DAY_TYPE.REST
    return equipmentState.calendarDays[key]
  }
  const idx = order.indexOf(cur)
  if (idx < 0 || idx === order.length - 1) {
    delete equipmentState.calendarDays[key]
    return getCalendarDayType(key)
  }
  equipmentState.calendarDays[key] = order[idx + 1]
  return equipmentState.calendarDays[key]
}

export function setCalendarDayType(dateStr, type) {
  const key = dateStr || dayjs().format('YYYY-MM-DD')
  if (!type) {
    delete equipmentState.calendarDays[key]
    return getCalendarDayType(key)
  }
  equipmentState.calendarDays[key] = type
  return type
}

/**
 * 按点检方案生成当日待执行任务（演示）
 * 优先：设备绑定的 inspPlanId；否则按方案适用分类匹配
 */
export function generateInspectionTasksForToday(operator = 'admin1') {
  const today = dayjs().format('YYYY-MM-DD')
  if (!isScheduleGenerateDay(today)) {
    return {
      ok: true,
      created: 0,
      skipped: true,
      message: `今日为「${getCalendarDayType(today)}」，跳过点检任务生成`,
    }
  }
  let created = 0
  // 优先读设备维保模板（业务类型=点检）；无则回落旧 standards
  const standards = listEnabledInspectionPlanAsStandards()
  const list = standards.length
    ? standards
    : equipmentState.standards.filter((s) => s.enabled)
  list.forEach((std) => {
    // 适用范围：全局 / 单设备 / 分类（对齐质检模板）；兼容旧 inspPlanId 绑定
    const devices = equipmentState.devices.filter((d) => {
      if (d.status === EQUIPMENT_STATUS.SCRAPPED) return false
      if (d.inspPlanId) return d.inspPlanId === std.id
      if (std.scopeType || (std.objects && std.objects.length)) {
        return equipmentPlanMatchesDevice(std, d)
      }
      return d.category === std.category
    })
    devices.forEach((device) => {
      const exists = equipmentState.inspectionTasks.some(
        (t) => t.planDate === today && t.standardId === std.id && t.deviceId === device.id,
      )
      if (exists) return
      taskSeq += 1
      equipmentState.inspectionTasks.unshift({
        id: `eq-it-${Date.now()}-${taskSeq}`,
        taskNo: nextNo('DJ', taskSeq),
        standardId: std.id,
        standardName: std.name,
        deviceId: device.id,
        deviceCode: device.code,
        deviceName: device.name,
        planDate: today,
        status: INSPECTION_TASK_STATUS.PENDING,
        executor: '',
        executedAt: '',
        results: [],
        remark: '',
        createdAt: nowText(),
        creator: operator,
      })
      created += 1
    })
  })
  return { ok: true, created }
}

export function executeInspectionTask(id, payload = {}, operator = 'admin1') {
  const task = equipmentState.inspectionTasks.find((t) => t.id === id)
  if (!task) return { ok: false, message: '点检任务不存在' }
  if (task.status !== INSPECTION_TASK_STATUS.PENDING) {
    return { ok: false, message: '任务已执行，不可重复提交' }
  }
  const standard =
    equipmentState.standards.find((s) => s.id === task.standardId) ||
    planTemplateToLegacyStandard(getEquipmentPlanTemplateById(task.standardId))
  const items = resolveStandardItems(standard || { id: task.standardId })
  const resultMap = payload.results || {}
  const results = items.map((item) => {
    const r = resultMap[item.id] || {}
    const ok = r.ok !== false
    return {
      itemId: item.id,
      name: item.name,
      checkType: item.checkType,
      standard: item.standard,
      ok,
      value: r.value ?? '',
      note: r.note || '',
    }
  })
  const hasAbnormal = results.some((r) => !r.ok)
  task.results = results
  task.executor = payload.executor || operator
  task.executedAt = nowText()
  task.remark = payload.remark || ''
  task.status = hasAbnormal ? INSPECTION_TASK_STATUS.ABNORMAL : INSPECTION_TASK_STATUS.DONE

  let repair = null
  if (hasAbnormal && payload.createRepair !== false) {
    const abnormalNames = results
      .filter((r) => !r.ok)
      .map((r) => r.name)
      .join('、')
    const res = addRepairOrder(
      {
        deviceId: task.deviceId,
        source: '点检异常',
        faultDesc: `点检任务 ${task.taskNo} 异常项：${abnormalNames}`,
        reporter: task.executor,
      },
      operator,
    )
    if (res.ok) repair = res.order
  }
  return { ok: true, task, repair }
}

/* ---------- 保养工单 ---------- */
export function listMaintainOrders(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.maintainOrders.filter((t) => {
    if (filters.status && t.status !== filters.status) return false
    if (filters.maintainType && t.maintainType !== filters.maintainType) return false
    if (keyword && !`${t.orderNo}${t.deviceCode}${t.deviceName}`.includes(keyword)) return false
    return true
  })
}

export function addMaintainOrder(payload = {}, operator = 'admin1') {
  const device = getDeviceById(payload.deviceId)
  if (!device) return { ok: false, message: '请选择设备' }
  maintainSeq += 1
  const items = (payload.items || [])
    .map((it, i) => ({
      id: it.id || `m-${i + 1}`,
      name: String(it.name || '').trim(),
      done: false,
    }))
    .filter((it) => it.name)
  if (!items.length) return { ok: false, message: '请至少添加一个保养项' }
  const row = {
    id: `eq-mo-${Date.now()}`,
    orderNo: nextNo('BY', maintainSeq),
    deviceId: device.id,
    deviceCode: device.code,
    deviceName: device.name,
    maintainType: payload.maintainType || '日常保养',
    planDate: payload.planDate || dayjs().format('YYYY-MM-DD'),
    status: MAINTAIN_ORDER_STATUS.PENDING,
    items,
    executor: '',
    executedAt: '',
    remark: payload.remark || '',
    createdAt: nowText(),
    creator: operator,
  }
  equipmentState.maintainOrders.unshift(row)
  return { ok: true, order: row }
}

export function executeMaintainOrder(id, payload = {}, operator = 'admin1') {
  const order = equipmentState.maintainOrders.find((o) => o.id === id)
  if (!order) return { ok: false, message: '保养工单不存在' }
  if (order.status === MAINTAIN_ORDER_STATUS.DONE) {
    return { ok: false, message: '工单已完成' }
  }
  const doneMap = payload.doneMap || {}
  order.items = (order.items || []).map((it) => ({
    ...it,
    done: doneMap[it.id] != null ? Boolean(doneMap[it.id]) : true,
  }))
  order.executor = payload.executor || operator
  order.executedAt = nowText()
  order.remark = payload.remark || order.remark
  order.status = MAINTAIN_ORDER_STATUS.DONE
  return { ok: true, order }
}

/* ---------- 维修工单 ---------- */
export function listRepairOrders(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.repairOrders.filter((t) => {
    if (filters.status && t.status !== filters.status) return false
    if (filters.source && t.source !== filters.source) return false
    if (keyword && !`${t.orderNo}${t.deviceCode}${t.deviceName}${t.faultDesc}`.includes(keyword)) {
      return false
    }
    return true
  })
}

export function addRepairOrder(payload = {}, operator = 'admin1') {
  const device = getDeviceById(payload.deviceId)
  if (!device) return { ok: false, message: '请选择设备' }
  if (!String(payload.faultDesc || '').trim()) return { ok: false, message: '请填写故障描述' }
  repairSeq += 1
  const t = nowText()
  const row = {
    id: `eq-ro-${Date.now()}-${repairSeq}`,
    orderNo: nextNo('WX', repairSeq),
    deviceId: device.id,
    deviceCode: device.code,
    deviceName: device.name,
    source: payload.source || '人工报修',
    faultDesc: String(payload.faultDesc).trim(),
    status: REPAIR_STATUS.PENDING,
    reporter: payload.reporter || operator,
    handler: '',
    result: '',
    sparePartIds: [],
    sparePartsExtra: '',
    spareParts: '',
    reportedAt: t,
    closedAt: '',
    remark: payload.remark || '',
    createdAt: t,
    updatedAt: t,
  }
  equipmentState.repairOrders.unshift(row)
  if (device.status === EQUIPMENT_STATUS.IN_USE) {
    device.status = EQUIPMENT_STATUS.REPAIRING
    device.updatedAt = t
  }
  return { ok: true, order: row }
}

export function updateRepairOrder(id, payload = {}, operator = 'admin1') {
  const order = equipmentState.repairOrders.find((o) => o.id === id)
  if (!order) return { ok: false, message: '维修工单不存在' }
  const nextStatus = payload.status || order.status
  if (payload.handler != null) order.handler = payload.handler
  if (payload.result != null) order.result = payload.result
  if (payload.sparePartIds != null) {
    order.sparePartIds = Array.isArray(payload.sparePartIds)
      ? payload.sparePartIds.filter(Boolean)
      : []
  }
  if (payload.sparePartsExtra != null) order.sparePartsExtra = payload.sparePartsExtra
  if (payload.spareParts != null) order.spareParts = payload.spareParts
  if (payload.remark != null) order.remark = payload.remark
  order.status = nextStatus
  order.updatedAt = nowText()
  order.updater = operator

  const device = getDeviceById(order.deviceId)
  if (nextStatus === REPAIR_STATUS.CLOSED) {
    order.closedAt = nowText()
    if (device && device.status === EQUIPMENT_STATUS.REPAIRING) {
      device.status = EQUIPMENT_STATUS.IN_USE
      device.updatedAt = nowText()
    }
  } else if (
    (nextStatus === REPAIR_STATUS.DOING || nextStatus === REPAIR_STATUS.ACCEPT) &&
    device &&
    device.status === EQUIPMENT_STATUS.IN_USE
  ) {
    device.status = EQUIPMENT_STATUS.REPAIRING
    device.updatedAt = nowText()
  }
  return { ok: true, order }
}

export function dispatchRepairOrder(id, handler, operator = 'admin1') {
  if (!String(handler || '').trim()) return { ok: false, message: '请填写维修人' }
  return updateRepairOrder(
    id,
    { handler: String(handler).trim(), status: REPAIR_STATUS.DOING },
    operator,
  )
}

export function finishRepairOrder(id, payload = {}, operator = 'admin1') {
  if (!String(payload.result || '').trim()) return { ok: false, message: '请填写处理结果' }
  return updateRepairOrder(
    id,
    {
      result: payload.result,
      // 备件主数据 id + 文本快照（不扣库存）
      sparePartIds: Array.isArray(payload.sparePartIds)
        ? payload.sparePartIds.filter(Boolean)
        : [],
      sparePartsExtra: String(payload.sparePartsExtra || '').trim(),
      spareParts: payload.spareParts || '',
      remark: payload.remark,
      status: REPAIR_STATUS.ACCEPT,
    },
    operator,
  )
}

export function acceptRepairOrder(id, operator = 'admin1') {
  return updateRepairOrder(id, { status: REPAIR_STATUS.CLOSED }, operator)
}

/* ---------- 设备分类 ---------- */
export function listCategories(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.categories
    .filter((c) => {
      if (!keyword) return true
      return `${c.code}${c.name}`.includes(keyword)
    })
    .slice()
    .sort((a, b) => String(a.code).localeCompare(String(b.code)))
}

export function addCategory(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入分类名称' }
  if (equipmentState.categories.some((c) => c.name === name)) {
    return { ok: false, message: `分类「${name}」已存在` }
  }
  const parentId = payload.parentId || null
  const parent = parentId ? equipmentState.categories.find((c) => c.id === parentId) : null
  if (parentId && !parent) return { ok: false, message: '上级分类不存在' }
  if (parent && parent.level >= 2) return { ok: false, message: '最多两级分类' }
  categorySeq += 1
  const code =
    String(payload.code || '').trim() ||
    (parent ? `${parent.code}${String(categorySeq).padStart(2, '0')}` : `C${String(categorySeq).padStart(2, '0')}`)
  const t = nowText()
  const row = normalizeCategory({
    id: `eq-cat-${Date.now()}`,
    code,
    name,
    parentId: parent ? parent.id : null,
    level: parent ? 2 : 1,
    remark: payload.remark || '',
    creator: operator,
    createdAt: t,
    updatedAt: t,
  })
  equipmentState.categories.push(row)
  return { ok: true, category: row }
}

export function updateCategory(id, payload = {}) {
  const row = equipmentState.categories.find((c) => c.id === id)
  if (!row) return { ok: false, message: '分类不存在' }
  const name = String(payload.name != null ? payload.name : row.name).trim()
  if (!name) return { ok: false, message: '请输入分类名称' }
  if (equipmentState.categories.some((c) => c.id !== id && c.name === name)) {
    return { ok: false, message: `分类「${name}」已存在` }
  }
  // 改名时同步台账 / 方案上的 category 文本
  const oldName = row.name
  if (payload.code != null) row.code = String(payload.code).trim() || row.code
  row.name = name
  if (payload.remark != null) row.remark = payload.remark
  row.updatedAt = nowText()
  if (oldName !== name) {
    equipmentState.devices.forEach((d) => {
      if (d.category === oldName) d.category = name
    })
    equipmentState.standards.forEach((s) => {
      if (s.category === oldName) s.category = name
    })
    equipmentState.maintainPlans.forEach((p) => {
      if (p.category === oldName) p.category = name
    })
  }
  return { ok: true, category: row }
}

export function deleteCategory(id) {
  const row = equipmentState.categories.find((c) => c.id === id)
  if (!row) return { ok: false, message: '分类不存在' }
  if (equipmentState.categories.some((c) => c.parentId === id)) {
    return { ok: false, message: '请先删除子分类' }
  }
  if (equipmentState.devices.some((d) => d.category === row.name)) {
    return { ok: false, message: '仍有设备使用该分类，无法删除' }
  }
  const idx = equipmentState.categories.findIndex((c) => c.id === id)
  equipmentState.categories.splice(idx, 1)
  return { ok: true }
}

export function countDevicesByCategoryName(name) {
  return equipmentState.devices.filter((d) => d.category === name).length
}

/* ---------- 点检项库 ---------- */
export function listInspectionItems(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.inspectionItems.filter((it) => {
    if (!keyword) return true
    return `${it.code}${it.name}${it.part}${it.standard}`.includes(keyword)
  })
}

export function addInspectionItem(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入点检项名称' }
  inspItemSeq += 1
  const code = String(payload.code || '').trim() || `JC-${String(inspItemSeq).padStart(2, '0')}`
  if (equipmentState.inspectionItems.some((i) => i.code === code)) {
    return { ok: false, message: `编码「${code}」已存在` }
  }
  const t = nowText()
  const row = normalizeInspectionItem({
    ...payload,
    id: `eq-ii-${Date.now()}`,
    code,
    name,
    creator: operator,
    createdAt: t,
    updatedAt: t,
  })
  equipmentState.inspectionItems.unshift(row)
  return { ok: true, item: row }
}

export function updateInspectionItem(id, payload = {}) {
  const row = equipmentState.inspectionItems.find((i) => i.id === id)
  if (!row) return { ok: false, message: '点检项不存在' }
  Object.assign(row, normalizeInspectionItem({ ...row, ...payload, id: row.id, createdAt: row.createdAt }), {
    updatedAt: nowText(),
  })
  return { ok: true, item: row }
}

export function deleteInspectionItem(id) {
  const used = equipmentState.standards.some((s) => (s.itemIds || []).includes(id))
  if (used) return { ok: false, message: '已被点检方案引用，无法删除' }
  const idx = equipmentState.inspectionItems.findIndex((i) => i.id === id)
  if (idx < 0) return { ok: false, message: '点检项不存在' }
  equipmentState.inspectionItems.splice(idx, 1)
  return { ok: true }
}

/**
 * 按方案拼执行用点检项：
 * 1) 设备维保模板 fields
 * 2) 指标库 itemIds
 * 3) 内嵌 items / 旧 inspectionItems
 */
export function resolveStandardItems(standard) {
  if (!standard) return []
  const plan = getEquipmentPlanTemplateById(standard.id)
  if (plan?.fields?.length) {
    return planTemplateToLegacyStandard(plan).items
  }
  const ids = standard.itemIds || []
  if (ids.length) {
    const fromMetric = ids
      .map((id) => getEquipmentMetricFieldById(id))
      .filter(Boolean)
      .map((f) => libraryFieldToEquipmentPlanItem(f))
    if (fromMetric.length) return fromMetric
    const mapped = ids
      .map((id) => equipmentState.inspectionItems.find((i) => i.id === id))
      .filter(Boolean)
      .map((i) => ({
        id: i.id,
        name: i.name,
        checkType: i.checkType,
        standard: i.standard,
        required: true,
      }))
    if (mapped.length) return mapped
  }
  return standard.items || []
}

/* ---------- 保养项 / 保养方案 ---------- */
export function listMaintainItems(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.maintainItems.filter((it) => {
    if (filters.maintainType && it.maintainType !== filters.maintainType) return false
    if (!keyword) return true
    return `${it.code}${it.name}${it.content}`.includes(keyword)
  })
}

export function addMaintainItem(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入保养项名称' }
  mainItemSeq += 1
  const code = String(payload.code || '').trim() || `BY-${String(mainItemSeq).padStart(2, '0')}`
  const t = nowText()
  const row = normalizeMaintainItem({
    ...payload,
    id: `eq-mi-${Date.now()}`,
    code,
    name,
    creator: operator,
    createdAt: t,
    updatedAt: t,
  })
  equipmentState.maintainItems.unshift(row)
  return { ok: true, item: row }
}

export function updateMaintainItem(id, payload = {}) {
  const row = equipmentState.maintainItems.find((i) => i.id === id)
  if (!row) return { ok: false, message: '保养项不存在' }
  Object.assign(row, normalizeMaintainItem({ ...row, ...payload, id: row.id, createdAt: row.createdAt }), {
    updatedAt: nowText(),
  })
  return { ok: true, item: row }
}

export function deleteMaintainItem(id) {
  const used = equipmentState.maintainPlans.some((p) => (p.itemIds || []).includes(id))
  if (used) return { ok: false, message: '已被保养方案引用，无法删除' }
  const idx = equipmentState.maintainItems.findIndex((i) => i.id === id)
  if (idx < 0) return { ok: false, message: '保养项不存在' }
  equipmentState.maintainItems.splice(idx, 1)
  return { ok: true }
}

export function listMaintainPlans(filters = {}) {
  const keyword = String(filters.keyword || '').trim()
  return equipmentState.maintainPlans.filter((p) => {
    if (filters.category && p.category !== filters.category) return false
    if (filters.enabled != null && Boolean(p.enabled) !== Boolean(filters.enabled)) return false
    if (!keyword) return true
    return `${p.code}${p.name}`.includes(keyword)
  })
}

export function addMaintainPlan(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入方案名称' }
  if (!String(payload.category || '').trim()) return { ok: false, message: '请选择适用分类' }
  const itemIds = (payload.itemIds || []).filter(Boolean)
  if (!itemIds.length) return { ok: false, message: '请至少选择一个保养项' }
  mainPlanSeq += 1
  const code = String(payload.code || '').trim() || `MP-${String(mainPlanSeq).padStart(2, '0')}`
  const t = nowText()
  const row = normalizeMaintainPlan({
    ...payload,
    id: `eq-mp-${Date.now()}`,
    code,
    name,
    itemIds,
    creator: operator,
    createdAt: t,
    updatedAt: t,
  })
  equipmentState.maintainPlans.unshift(row)
  return { ok: true, plan: row }
}

export function updateMaintainPlan(id, payload = {}) {
  const row = equipmentState.maintainPlans.find((p) => p.id === id)
  if (!row) return { ok: false, message: '保养方案不存在' }
  const itemIds = payload.itemIds != null ? payload.itemIds.filter(Boolean) : row.itemIds
  if (!itemIds.length) return { ok: false, message: '请至少选择一个保养项' }
  Object.assign(
    row,
    normalizeMaintainPlan({ ...row, ...payload, itemIds, id: row.id, createdAt: row.createdAt }),
    { updatedAt: nowText() },
  )
  return { ok: true, plan: row }
}

export function deleteMaintainPlan(id) {
  if (equipmentState.devices.some((d) => d.mainPlanId === id)) {
    return { ok: false, message: '仍有设备绑定该方案，无法删除' }
  }
  const idx = equipmentState.maintainPlans.findIndex((p) => p.id === id)
  if (idx < 0) return { ok: false, message: '保养方案不存在' }
  equipmentState.maintainPlans.splice(idx, 1)
  return { ok: true }
}

/** 按启用保养方案为匹配分类设备生成待执行工单（简化：每方案每设备最多一条待执行） */
export function generateMaintainOrdersFromPlans(operator = 'admin1') {
  const today = dayjs().format('YYYY-MM-DD')
  if (!isScheduleGenerateDay(today)) {
    return {
      ok: true,
      created: 0,
      skipped: true,
      message: `今日为「${getCalendarDayType(today)}」，跳过保养工单生成`,
    }
  }
  let created = 0
  const plansFromTpl = listEnabledMaintainPlansFromTemplates()
  const plans = plansFromTpl.length
    ? plansFromTpl
    : equipmentState.maintainPlans.filter((p) => p.enabled)
  plans.forEach((plan) => {
      const items = (plan.itemIds || [])
        .map((id) => {
          const metric = getEquipmentMetricFieldById(id)
          if (metric) return { id: metric.id, name: metric.name, done: false }
          const legacy = equipmentState.maintainItems.find((i) => i.id === id)
          return legacy ? { id: legacy.id, name: legacy.name, done: false } : null
        })
        .filter(Boolean)
      if (!items.length && (plan.items || []).length) {
        plan.items.forEach((it, idx) => {
          items.push({ id: it.libraryFieldId || it.id || `m-${idx}`, name: it.name, done: false })
        })
      }
      if (!items.length) return
      // 适用范围：全局 / 单设备 / 分类；兼容旧 mainPlanId 绑定
      const devices = equipmentState.devices.filter((d) => {
        if (d.status === EQUIPMENT_STATUS.SCRAPPED) return false
        if (d.mainPlanId) return d.mainPlanId === plan.id
        if (plan.scopeType || (plan.objects && plan.objects.length)) {
          return equipmentPlanMatchesDevice(plan, d)
        }
        return d.category === plan.category
      })
      devices.forEach((device) => {
        const exists = equipmentState.maintainOrders.some(
          (o) =>
            o.deviceId === device.id &&
            o.planId === plan.id &&
            o.status === MAINTAIN_ORDER_STATUS.PENDING,
        )
        if (exists) return
        maintainSeq += 1
        equipmentState.maintainOrders.unshift({
          id: `eq-mo-${Date.now()}-${maintainSeq}`,
          orderNo: nextNo('BY', maintainSeq),
          deviceId: device.id,
          deviceCode: device.code,
          deviceName: device.name,
          planId: plan.id,
          planName: plan.name,
          maintainType: items[0]?.maintainType || '一级保养',
          planDate: dayjs().add(plan.leadDays || 0, 'day').format('YYYY-MM-DD'),
          status: MAINTAIN_ORDER_STATUS.PENDING,
          items,
          executor: '',
          executedAt: '',
          remark: plan.needStop ? '需停机保养' : '',
          createdAt: nowText(),
          creator: operator,
        })
        created += 1
      })
    })
  return { ok: true, created }
}

/* ---------- 定时任务（简化） ---------- */
export function listSchedules() {
  return equipmentState.schedules.slice()
}

export function addSchedule(payload = {}, operator = 'admin1') {
  const name = String(payload.name || '').trim()
  if (!name) return { ok: false, message: '请输入规则名称' }
  const t = nowText()
  const row = normalizeSchedule({
    ...payload,
    id: `eq-sch-${Date.now()}`,
    name,
    creator: operator,
    createdAt: t,
    updatedAt: t,
  })
  equipmentState.schedules.unshift(row)
  return { ok: true, schedule: row }
}

export function updateSchedule(id, payload = {}) {
  const row = equipmentState.schedules.find((s) => s.id === id)
  if (!row) return { ok: false, message: '规则不存在' }
  Object.assign(row, normalizeSchedule({ ...row, ...payload, id: row.id, createdAt: row.createdAt }), {
    updatedAt: nowText(),
  })
  return { ok: true, schedule: row }
}

export function deleteSchedule(id) {
  const idx = equipmentState.schedules.findIndex((s) => s.id === id)
  if (idx < 0) return { ok: false, message: '规则不存在' }
  equipmentState.schedules.splice(idx, 1)
  return { ok: true }
}

/** 立即执行一条调度规则（演示） */
export function runScheduleNow(id, operator = 'admin1') {
  const row = equipmentState.schedules.find((s) => s.id === id)
  if (!row) return { ok: false, message: '规则不存在' }
  if (!row.enabled) return { ok: false, message: '规则已停用' }
  let created = 0
  let kind = row.kind
  let skippedMsg = ''
  if (row.kind === SCHEDULE_KIND.MAINTAIN) {
    const res = generateMaintainOrdersFromPlans(operator)
    created = res.created || 0
    if (res.skipped) skippedMsg = res.message
  } else {
    const res = generateInspectionTasksForToday(operator)
    created = res.created || 0
    kind = SCHEDULE_KIND.INSPECTION
    if (res.skipped) skippedMsg = res.message
  }
  const result = skippedMsg || `生成 ${created} 条${kind}任务`
  row.lastRunAt = nowText()
  row.lastResult = result
  row.updatedAt = nowText()
  equipmentState.scheduleLogs.unshift({
    id: `eq-slog-${Date.now()}`,
    scheduleId: row.id,
    time: row.lastRunAt,
    kind,
    count: created,
    by: '手动触发',
    status: skippedMsg ? '跳过' : '成功',
  })
  if (equipmentState.scheduleLogs.length > 50) equipmentState.scheduleLogs.length = 50
  return { ok: true, created, message: result, skipped: !!skippedMsg }
}

export function listScheduleLogs() {
  return equipmentState.scheduleLogs.slice()
}

export function getMaintainPlanById(id) {
  return equipmentState.maintainPlans.find((p) => p.id === id) || null
}

export function getInspectionStandardById(id) {
  return equipmentState.standards.find((s) => s.id === id) || null
}
