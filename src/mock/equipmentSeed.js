/**
 * 设备管理：台账 / 分类 / 点检项与方案 / 保养项与方案 / 调度 / 维修 演示种子
 * 对照原型补缺口；视觉仍走 IDOMS 列表规范，不照搬原型皮肤
 */
import dayjs from 'dayjs'

export const EQUIPMENT_STATUS = {
  IN_USE: '在用',
  IDLE: '闲置',
  REPAIRING: '维修中',
  SCRAPPED: '报废',
}

export const EQUIPMENT_STATUS_OPTIONS = Object.values(EQUIPMENT_STATUS).map((v) => ({
  label: v,
  value: v,
}))

/** @deprecated 优先用 store 里可维护分类；保留常量作兜底与旧代码兼容 */
export const EQUIPMENT_CATEGORY_OPTIONS = [
  { label: '机加工设备', value: '机加工设备' },
  { label: '焊接设备', value: '焊接设备' },
  { label: '起重设备', value: '起重设备' },
  { label: '泵类测试台', value: '泵类测试台' },
  { label: '公用设备', value: '公用设备' },
]

/** 调度规则触发类型 */
export const SCHEDULE_KIND = {
  INSPECTION: '点检',
  MAINTAIN: '保养',
}

/** 生产日历日类型（简化，非完整排产日历） */
export const CALENDAR_DAY_TYPE = {
  WORK: '生产日',
  REST: '休息日',
  STOP: '停线日',
}

export const CALENDAR_DAY_TYPE_OPTIONS = Object.values(CALENDAR_DAY_TYPE).map((v) => ({
  label: v,
  value: v,
}))

export const INSPECTION_CYCLE_OPTIONS = [
  { label: '每班', value: '每班' },
  { label: '每日', value: '每日' },
  { label: '每周', value: '每周' },
]

export const INSPECTION_TASK_STATUS = {
  PENDING: '待执行',
  DONE: '已完成',
  ABNORMAL: '异常',
}

export const MAINTAIN_TYPE_OPTIONS = [
  { label: '日常保养', value: '日常保养' },
  { label: '一级保养', value: '一级保养' },
  { label: '二级保养', value: '二级保养' },
  { label: '外委校准', value: '外委校准' },
]

/** 设备二维码深链接（演示）；真环境可换小程序码 / 短链 */
export function buildDeviceQrPayload(code) {
  const c = String(code || '').trim()
  return c ? `idom://equipment/device?code=${encodeURIComponent(c)}` : ''
}

export const MAINTAIN_ORDER_STATUS = {
  PENDING: '待执行',
  DONE: '已完成',
  OVERDUE: '已逾期',
}

export const REPAIR_STATUS = {
  PENDING: '待派工',
  DOING: '维修中',
  ACCEPT: '待验收',
  CLOSED: '已关闭',
}

export const REPAIR_SOURCE_OPTIONS = [
  { label: '人工报修', value: '人工报修' },
  { label: '点检异常', value: '点检异常' },
  { label: '保养异常', value: '保养异常' },
]

function nowText() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

/** 设备分类种子：一级 + 叶子（叶子名称与历史台账 category 对齐） */
export function createEquipmentCategorySeed() {
  const t = nowText()
  return [
    {
      id: 'eq-cat-root',
      code: 'C01',
      name: '生产设备',
      parentId: null,
      level: 1,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-cat-cnc',
      code: 'C0101',
      name: '机加工设备',
      parentId: 'eq-cat-root',
      level: 2,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-cat-weld',
      code: 'C0102',
      name: '焊接设备',
      parentId: 'eq-cat-root',
      level: 2,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-cat-crane',
      code: 'C0103',
      name: '起重设备',
      parentId: 'eq-cat-root',
      level: 2,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-cat-pump',
      code: 'C0104',
      name: '泵类测试台',
      parentId: 'eq-cat-root',
      level: 2,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-cat-util',
      code: 'C02',
      name: '公用设备',
      parentId: null,
      level: 1,
      remark: '可作叶子直接挂台账',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

/** 点检项标准库 */
export function createInspectionItemSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-ii-1',
      code: 'JC-01',
      name: '急停按钮有效',
      part: '操作面板',
      method: '试按',
      checkType: '勾选',
      standard: '按下立即停机',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-2',
      code: 'JC-02',
      name: '润滑油位',
      part: '油箱',
      method: '目视',
      checkType: '勾选',
      standard: '介于上下限之间',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-3',
      code: 'JC-03',
      name: '主轴温升',
      part: '主轴',
      method: '仪表',
      checkType: '数值',
      standard: '≤60',
      unit: '℃',
      min: '',
      max: '60',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-4',
      code: 'JC-04',
      name: '防护罩完好',
      part: '防护',
      method: '目视',
      checkType: '勾选',
      standard: '无松动破损',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-5',
      code: 'JC-05',
      name: '制动器灵敏',
      part: '制动',
      method: '试吊',
      checkType: '勾选',
      standard: '空载试吊正常',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-6',
      code: 'JC-06',
      name: '钢丝绳无断丝',
      part: '钢丝绳',
      method: '目视',
      checkType: '勾选',
      standard: '目视合格',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-ii-7',
      code: 'JC-07',
      name: '限位开关',
      part: '限位',
      method: '试按',
      checkType: '勾选',
      standard: '上下限位有效',
      unit: '',
      min: '',
      max: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

/** 保养项标准库 */
export function createMaintainItemSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-mi-1',
      code: 'BY-01',
      name: '清理导轨及防护罩',
      maintainType: '一级保养',
      content: '清除积屑、检查防护罩紧固',
      hours: 0.5,
      spare: '无',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-mi-2',
      code: 'BY-02',
      name: '检查液压油/切削液',
      maintainType: '一级保养',
      content: '目视液位与清洁度，不足则补充',
      hours: 0.3,
      spare: '切削液',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-mi-3',
      code: 'BY-03',
      name: '紧固松动螺栓',
      maintainType: '日常保养',
      content: '关键部位力矩复查',
      hours: 0.4,
      spare: '无',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-mi-4',
      code: 'BY-04',
      name: '清理焊枪嘴',
      maintainType: '日常保养',
      content: '清理飞溅、检查导电嘴磨损',
      hours: 0.2,
      spare: '导电嘴',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-mi-5',
      code: 'BY-05',
      name: '检查接地线',
      maintainType: '日常保养',
      content: '接地可靠、无破损',
      hours: 0.2,
      spare: '无',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

/** 保养方案：按分类 + 项组合 + 周期 */
export function createMaintainPlanSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-mp-1',
      code: 'MP-CNC-M',
      name: '数控设备月度一级保养',
      category: '机加工设备',
      cycleDays: 30,
      leadDays: 3,
      needStop: true,
      role: '设备责任人',
      itemIds: ['eq-mi-1', 'eq-mi-2', 'eq-mi-3'],
      enabled: true,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-mp-2',
      code: 'MP-WELD-D',
      name: '焊机日常保养',
      category: '焊接设备',
      cycleDays: 1,
      leadDays: 0,
      needStop: false,
      role: '操作工',
      itemIds: ['eq-mi-4', 'eq-mi-5'],
      enabled: true,
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

/** 定时调度规则（简化：每日定点，不做完整生产日历） */
export function createScheduleSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-sch-1',
      name: '每日点检任务生成',
      kind: SCHEDULE_KIND.INSPECTION,
      time: '07:30',
      enabled: true,
      remark: '按已启用点检方案匹配分类下设备生成当日任务',
      lastRunAt: '',
      lastResult: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'eq-sch-2',
      name: '保养方案到期生成',
      kind: SCHEDULE_KIND.MAINTAIN,
      time: '09:00',
      enabled: true,
      remark: '按保养方案周期与提前天数生成保养工单',
      lastRunAt: '',
      lastResult: '',
      creator: '系统管理员',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

export function createEquipmentDeviceSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-d-1',
      code: 'EQ-CNC-001',
      name: '数控车床 #1',
      category: '机加工设备',
      model: 'CK6140',
      workshop: '机加车间',
      location: 'A区-01',
      status: EQUIPMENT_STATUS.IN_USE,
      responsible: '张工',
      manufacturer: '沈阳机床',
      installDate: '2023-03-15',
      serialNo: 'SN-CNC-2023-0015',
      inspPlanId: '',
      mainPlanId: '',
      remark: '主轴轴承已于 2025 年更换',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
    {
      id: 'eq-d-2',
      code: 'EQ-WELD-002',
      name: '氩弧焊机 #2',
      category: '焊接设备',
      model: 'WSME-315',
      workshop: '焊接车间',
      location: 'B区-03',
      status: EQUIPMENT_STATUS.IN_USE,
      responsible: '李师傅',
      manufacturer: '奥太',
      installDate: '2022-11-08',
      serialNo: 'WSME315-2201108',
      inspPlanId: '',
      mainPlanId: '',
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
    {
      id: 'eq-d-3',
      code: 'EQ-CRANE-003',
      name: '5T 行车',
      category: '起重设备',
      model: 'LDA-5t',
      workshop: '装配车间',
      location: '跨度1',
      status: EQUIPMENT_STATUS.IN_USE,
      responsible: '王班长',
      manufacturer: '卫华',
      installDate: '2021-06-20',
      serialNo: 'LDA5T-210620',
      inspPlanId: '',
      mainPlanId: '',
      remark: '特种设备，需年检',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
    {
      id: 'eq-d-4',
      code: 'EQ-TEST-004',
      name: '水泵性能测试台',
      category: '泵类测试台',
      model: 'PTS-200',
      workshop: '试验车间',
      location: '试车房-2',
      status: EQUIPMENT_STATUS.IDLE,
      responsible: '赵工',
      manufacturer: '自制',
      installDate: '2024-01-10',
      serialNo: '',
      inspPlanId: '',
      mainPlanId: '',
      remark: '待校准压力传感器',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
  ]
}

export function createInspectionStandardSeed() {
  const t = nowText()
  return [
    {
      id: 'eq-is-1',
      code: 'IS-CNC-DAY',
      name: '数控车床日点检',
      category: '机加工设备',
      cycle: '每日',
      enabled: true,
      // 引用点检项库；执行时仍可回落嵌套 items 快照
      itemIds: ['eq-ii-1', 'eq-ii-2', 'eq-ii-3', 'eq-ii-4'],
      items: [
        {
          id: 'eq-ii-1',
          name: '急停按钮有效',
          checkType: '勾选',
          standard: '按下立即停机',
          required: true,
        },
        {
          id: 'eq-ii-2',
          name: '润滑油位',
          checkType: '勾选',
          standard: '介于上下限之间',
          required: true,
        },
        { id: 'eq-ii-3', name: '主轴温升', checkType: '数值', standard: '≤60', required: true },
        { id: 'eq-ii-4', name: '防护罩完好', checkType: '勾选', standard: '无松动破损', required: true },
      ],
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
    {
      id: 'eq-is-2',
      code: 'IS-CRANE-SHIFT',
      name: '行车班前点检',
      category: '起重设备',
      cycle: '每班',
      enabled: true,
      itemIds: ['eq-ii-5', 'eq-ii-6', 'eq-ii-7'],
      items: [
        {
          id: 'eq-ii-5',
          name: '制动器灵敏',
          checkType: '勾选',
          standard: '空载试吊正常',
          required: true,
        },
        { id: 'eq-ii-6', name: '钢丝绳无断丝', checkType: '勾选', standard: '目视合格', required: true },
        { id: 'eq-ii-7', name: '限位开关', checkType: '勾选', standard: '上下限位有效', required: true },
      ],
      remark: '',
      creator: '系统管理员',
      createdAt: t,
      updater: '系统管理员',
      updatedAt: t,
    },
  ]
}

export function createInspectionTaskSeed(devices = [], standards = []) {
  const today = dayjs().format('YYYY-MM-DD')
  const t = nowText()
  const cnc = devices.find((d) => d.code === 'EQ-CNC-001') || devices[0]
  const crane = devices.find((d) => d.code === 'EQ-CRANE-003') || devices[2]
  const stdCnc = standards.find((s) => s.code === 'IS-CNC-DAY') || standards[0]
  const stdCrane = standards.find((s) => s.code === 'IS-CRANE-SHIFT') || standards[1]
  return [
    {
      id: 'eq-it-1',
      taskNo: `DJ${dayjs().format('YYYYMMDD')}001`,
      standardId: stdCnc?.id,
      standardName: stdCnc?.name || '数控车床日点检',
      deviceId: cnc?.id,
      deviceCode: cnc?.code,
      deviceName: cnc?.name,
      planDate: today,
      status: INSPECTION_TASK_STATUS.PENDING,
      executor: '',
      executedAt: '',
      results: [],
      remark: '',
      createdAt: t,
    },
    {
      id: 'eq-it-2',
      taskNo: `DJ${dayjs().format('YYYYMMDD')}002`,
      standardId: stdCrane?.id,
      standardName: stdCrane?.name || '行车班前点检',
      deviceId: crane?.id,
      deviceCode: crane?.code,
      deviceName: crane?.name,
      planDate: today,
      status: INSPECTION_TASK_STATUS.PENDING,
      executor: '',
      executedAt: '',
      results: [],
      remark: '',
      createdAt: t,
    },
  ]
}

export function createMaintainOrderSeed(devices = []) {
  const today = dayjs().format('YYYY-MM-DD')
  const nextWeek = dayjs().add(7, 'day').format('YYYY-MM-DD')
  const t = nowText()
  const cnc = devices.find((d) => d.code === 'EQ-CNC-001') || devices[0]
  const weld = devices.find((d) => d.code === 'EQ-WELD-002') || devices[1]
  return [
    {
      id: 'eq-mo-1',
      orderNo: `BY${dayjs().format('YYYYMMDD')}001`,
      deviceId: cnc?.id,
      deviceCode: cnc?.code,
      deviceName: cnc?.name,
      maintainType: '一级保养',
      planDate: today,
      status: MAINTAIN_ORDER_STATUS.PENDING,
      items: [
        { id: 'm1', name: '清理导轨及防护罩', done: false },
        { id: 'm2', name: '检查液压油/切削液', done: false },
        { id: 'm3', name: '紧固松动螺栓', done: false },
      ],
      executor: '',
      executedAt: '',
      remark: '',
      createdAt: t,
    },
    {
      id: 'eq-mo-2',
      orderNo: `BY${dayjs().format('YYYYMMDD')}002`,
      deviceId: weld?.id,
      deviceCode: weld?.code,
      deviceName: weld?.name,
      maintainType: '日常保养',
      planDate: nextWeek,
      status: MAINTAIN_ORDER_STATUS.PENDING,
      items: [
        { id: 'm1', name: '清理焊枪嘴', done: false },
        { id: 'm2', name: '检查接地线', done: false },
      ],
      executor: '',
      executedAt: '',
      remark: '',
      createdAt: t,
    },
  ]
}

export function createRepairOrderSeed(devices = []) {
  const t = nowText()
  const test = devices.find((d) => d.code === 'EQ-TEST-004') || devices[3]
  return [
    {
      id: 'eq-ro-1',
      orderNo: `WX${dayjs().format('YYYYMMDD')}001`,
      deviceId: test?.id,
      deviceCode: test?.code,
      deviceName: test?.name,
      source: '人工报修',
      faultDesc: '压力传感器读数漂移，无法完成水泵性能试验',
      status: REPAIR_STATUS.PENDING,
      reporter: '赵工',
      handler: '',
      result: '',
      spareParts: '',
      reportedAt: t,
      closedAt: '',
      remark: '',
      createdAt: t,
      updatedAt: t,
    },
  ]
}

export function normalizeDevice(row = {}) {
  return {
    id: row.id || `eq-d-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    category: row.category || '公用设备',
    model: row.model || '',
    workshop: row.workshop || '',
    location: row.location || '',
    status: row.status || EQUIPMENT_STATUS.IN_USE,
    responsible: row.responsible || '',
    manufacturer: row.manufacturer || '',
    installDate: row.installDate || '',
    // 厂家出厂序列号（与系统设备编码 code 区分）
    serialNo: String(row.serialNo || '').trim(),
    // 历史字段保留：台账表单已不绑方案，调度按分类匹配；导入/旧数据可读
    inspPlanId: row.inspPlanId || '',
    mainPlanId: row.mainPlanId || '',
    remark: row.remark || '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updater: row.updater || row.creator || 'admin1',
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeCategory(row = {}) {
  return {
    id: row.id || `eq-cat-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    parentId: row.parentId || null,
    level: Number(row.level) === 2 ? 2 : 1,
    remark: row.remark || '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeInspectionItem(row = {}) {
  return {
    id: row.id || `eq-ii-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    part: row.part || '',
    method: row.method || '',
    checkType: row.checkType === '数值' ? '数值' : '勾选',
    standard: row.standard || '',
    unit: row.unit || '',
    min: row.min ?? '',
    max: row.max ?? '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeMaintainItem(row = {}) {
  return {
    id: row.id || `eq-mi-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    maintainType: row.maintainType || '日常保养',
    content: row.content || '',
    hours: Number(row.hours) || 0,
    spare: row.spare || '无',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeMaintainPlan(row = {}) {
  return {
    id: row.id || `eq-mp-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    category: row.category || '',
    cycleDays: Number(row.cycleDays) > 0 ? Number(row.cycleDays) : 30,
    leadDays: Number(row.leadDays) >= 0 ? Number(row.leadDays) : 0,
    needStop: row.needStop !== false,
    role: row.role || '',
    itemIds: Array.isArray(row.itemIds) ? row.itemIds.filter(Boolean) : [],
    // 可选明细快照（与点检方案一致，便于打开编辑回显）
    items: Array.isArray(row.items) ? row.items.map((it) => ({ ...it })) : [],
    enabled: row.enabled !== false,
    remark: row.remark || '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeSchedule(row = {}) {
  return {
    id: row.id || `eq-sch-${Date.now()}`,
    name: String(row.name || '').trim(),
    kind: row.kind === SCHEDULE_KIND.MAINTAIN ? SCHEDULE_KIND.MAINTAIN : SCHEDULE_KIND.INSPECTION,
    time: row.time || '08:00',
    enabled: row.enabled !== false,
    remark: row.remark || '',
    lastRunAt: row.lastRunAt || '',
    lastResult: row.lastResult || '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}

export function normalizeInspectionStandard(row = {}) {
  // 明细可来自设备指标库快照：保留 type/code/判定字段，兼容旧 checkType
  const items = Array.isArray(row.items)
    ? row.items.map((it, i) => ({
        ...it,
        id: it.id || `item-${i + 1}`,
        code: it.code || '',
        name: String(it.name || '').trim(),
        type: it.type || '',
        checkType: it.checkType === '数值' || it.type === 'number' ? '数值' : '勾选',
        standard: it.standard || it.standardText || '',
        standardText: it.standardText || it.standard || '',
        required: it.required !== false,
        libraryFieldId: it.libraryFieldId || it.id || '',
      }))
    : []
  return {
    id: row.id || `eq-is-${Date.now()}`,
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    category: row.category || '',
    cycle: row.cycle || '每日',
    enabled: row.enabled !== false,
    itemIds: Array.isArray(row.itemIds) ? row.itemIds.filter(Boolean) : items.map((i) => i.id),
    items,
    remark: row.remark || '',
    creator: row.creator || 'admin1',
    createdAt: row.createdAt || nowText(),
    updater: row.updater || row.creator || 'admin1',
    updatedAt: row.updatedAt || row.createdAt || nowText(),
  }
}
