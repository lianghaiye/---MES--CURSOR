/**
 * 生产「生产执行跟踪」：车间视角。
 * 主轴 = 销售订单 → 工单（列表只到工单）；工艺工序在抽屉二次展开。
 * 展示手法对齐订单执行跟踪（扁平面合并、统计卡、抽屉），但行数据来自工单而非销售明细。
 */
import dayjs from 'dayjs'
import { salesOrderState } from '@/store/salesOrderStore'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import {
  formatScheduleProgressLabel,
  isScheduleIncomplete,
  workOrderStatusColor,
} from '@/utils/workOrderStatus'
import { EXEC_NODE_STATUS } from '@/utils/salesOrderExecutionTracking'

export { EXEC_NODE_STATUS, workOrderStatusColor }

/** 无销售订单挂靠时的分组键 */
export const NO_SALES_ORDER_KEY = '__NO_SALES_ORDER__'
export const NO_SALES_ORDER_LABEL = '无销售订单'

function includesText(haystack, needle) {
  if (!needle) return true
  return String(haystack || '')
    .toLowerCase()
    .includes(String(needle).trim().toLowerCase())
}

/** 合并生产工单 + 总装工单（车间要一起盯） */
export function collectShopFloorWorkOrders() {
  const prod = (workOrderState.orders || []).map((wo) => ({
    ...wo,
    _shopKind: 'production',
    _shopKindLabel: String(wo.orderCategory || '').includes('外协')
      ? '外协工单'
      : String(wo.orderCategory || '').includes('维修')
        ? '维修工单'
        : '生产工单',
  }))
  const asm = (assemblyWorkOrderState.orders || []).map((wo) => ({
    ...wo,
    _shopKind: 'assembly',
    _shopKindLabel: '总装工单',
    orderCategory: wo.orderCategory || '总装工单',
  }))
  return [...prod, ...asm]
}

/** 从工单解析销售单号（sourceOrderNo 可能带多单，取首个） */
export function resolveWorkOrderSalesOrderNo(wo) {
  const raw = String(wo?.salesOrderNo || wo?.sourceOrderNo || '').trim()
  if (!raw) return ''
  return raw.split(/[,，\s;/|]+/).filter(Boolean)[0] || ''
}

/** 按销售单号找销售订单 */
export function findSalesOrderForWorkOrder(wo) {
  const orderNo = resolveWorkOrderSalesOrderNo(wo)
  const orderId = wo?.salesOrderId || wo?.sourceSalesOrderId
  const list = salesOrderState.orders || []
  if (orderId) {
    const byId = list.find((o) => o.id === orderId)
    if (byId) return byId
  }
  if (!orderNo) return null
  return (
    list.find((o) => o.orderNo === orderNo) ||
    list.find((o) => String(o.orderNo || '').includes(orderNo)) ||
    null
  )
}

/**
 * 按工单状态推导工序展示状态（工单 processes 常无独立状态字段）
 * 已完成工单：全部完成；待下发：全部未开始；执行中：前半完成、当前进行、后续未开始
 */
export function resolveProcessDisplayRows(wo) {
  const list = Array.isArray(wo?.processes) ? wo.processes : []
  const woStatus = String(wo?.status || '')
  const n = list.length
  let cursor = -1 // 进行中下标；-1 全未开始；n 全完成
  if (woStatus === '已完成' || woStatus === '完成') cursor = n
  else if (woStatus === '待下发') cursor = -1
  else if (woStatus === '终止' || woStatus === '暂停') {
    cursor = n ? Math.min(n - 1, Math.floor(n / 2)) : -1
  } else {
    // 已下发 / 执行中：确定性落在中间工序
    cursor = n ? Math.min(n - 1, Math.max(0, Math.floor((n - 1) * 0.4))) : -1
  }

  return list.map((p, i) => {
    let status = EXEC_NODE_STATUS.NOT_STARTED
    if (cursor >= n || i < cursor) status = EXEC_NODE_STATUS.DONE
    else if (i === cursor) {
      status =
        woStatus === '暂停' || woStatus === '终止'
          ? EXEC_NODE_STATUS.BLOCKED
          : EXEC_NODE_STATUS.DOING
    }
    const executors = Array.isArray(p.executors) ? p.executors.filter(Boolean) : []
    return {
      id: p.id || `op-${i}`,
      index: p.index || i + 1,
      name: p.name || `工序${i + 1}`,
      code: p.processCode || p.code || `OP${String(i + 1).padStart(2, '0')}`,
      status,
      owner: executors[0] || wo?.owner || '—',
      workCenter: wo?.workCenter || '—',
      planEnd: p.finishDate || '—',
      actualEnd: status === EXEC_NODE_STATUS.DONE ? p.finishDate || '—' : '—',
      executorsText: executors.length ? executors.join('、') : '—',
      raw: p,
    }
  })
}

/** 当前工序 + 工艺进度文案 */
export function resolveCurrentProcessInfo(wo) {
  const processes = resolveProcessDisplayRows(wo)
  if (!processes.length) {
    return { currentProcessName: '—', processProgressText: '—', processes: [] }
  }
  const doneCount = processes.filter((p) => p.status === EXEC_NODE_STATUS.DONE).length
  const processProgressText = `${doneCount}/${processes.length}`
  const doing = processes.find((p) => p.status === EXEC_NODE_STATUS.DOING)
  if (doing) {
    return { currentProcessName: doing.name, processProgressText, processes }
  }
  if (processes.every((p) => p.status === EXEC_NODE_STATUS.DONE)) {
    return { currentProcessName: '工艺完成', processProgressText, processes }
  }
  if (processes.some((p) => p.status === EXEC_NODE_STATUS.BLOCKED)) {
    const blocked = processes.find((p) => p.status === EXEC_NODE_STATUS.BLOCKED)
    return {
      currentProcessName: blocked?.name || '—',
      processProgressText,
      processes,
    }
  }
  const next = processes.find((p) => p.status === EXEC_NODE_STATUS.NOT_STARTED)
  return {
    currentProcessName: next?.name || '—',
    processProgressText,
    processes,
  }
}

/** 计划结束日是否已过且工单未完成 */
export function isWorkOrderPlanOverdue(wo) {
  const status = String(wo?.status || '')
  if (status === '已完成' || status === '完成' || status === '终止') return false
  const end = Array.isArray(wo?.planDateRange) ? wo.planDateRange[1] : wo?.planEndDate
  if (!end || !dayjs(end).isValid()) return false
  return dayjs(end).startOf('day').isBefore(dayjs().startOf('day'))
}

function pickLineProductFields(line) {
  if (!line) {
    return {
      name: '—',
      code: '—',
      specModel: '—',
      material: '—',
      drawingNo: '—',
      lineId: '',
    }
  }
  return {
    name: line.productName || line.itemName || '—',
    code: line.productCode || line.itemCode || '—',
    specModel: line.specModel || '—',
    material: line.material || '—',
    drawingNo: line.drawingNo || '—',
    lineId: String(line.id || ''),
  }
}

/** 无销售单/挂不上明细时：用工单制品顶主产品，避免列表主产品列全空 */
function fallbackMainFromWorkOrder(wo) {
  return {
    name: wo?.productName || wo?.itemName || '—',
    code: wo?.materialCode || wo?.productCode || '—',
    specModel: wo?.specModel || wo?.productSpec || '—',
    material: wo?.material || '—',
    drawingNo: wo?.drawingNo || '—',
    lineId: String(wo?.salesLineId || ''),
  }
}

function lineMatchesWoProduct(line, wo) {
  if (!line || !wo) return false
  const code = String(wo.materialCode || wo.productCode || '')
    .trim()
    .toLowerCase()
  const name = String(wo.productName || wo.itemName || '')
    .trim()
    .toLowerCase()
  const lc = String(line.productCode || line.itemCode || '')
    .trim()
    .toLowerCase()
  const ln = String(line.productName || line.itemName || '')
    .trim()
    .toLowerCase()
  if (code && lc && code === lc) return true
  if (name && ln && name === ln) return true
  return false
}

/**
 * 解析销售「主产品」（销售明细整机/成品行）
 * 优先销售明细；对不上时回落工单制品，避免搜索后主产品列全「—」
 */
export function resolveMainProductFields(salesOrder, wo) {
  if (!salesOrder) return fallbackMainFromWorkOrder(wo)

  const lines = Array.isArray(salesOrder.lineItems) ? salesOrder.lineItems : []
  const lineId = String(wo?.salesLineId || '')
  if (lineId) {
    const byId = lines.find((l) => String(l.id || '') === lineId)
    if (byId) return pickLineProductFields(byId)
  }
  // 工单制品本身就是某条销售明细 → 主产品即该行
  const exact = lines.find((l) => lineMatchesWoProduct(l, wo))
  if (exact) return pickLineProductFields(exact)
  // 工单显式挂了主产品名
  const explicitName =
    wo?.mainProductName || wo?.parentProductName || wo?.finishedProductName || ''
  if (explicitName) {
    const hit = lines.find(
      (l) => String(l.productName || l.itemName || '') === String(explicitName),
    )
    if (hit) return pickLineProductFields(hit)
    return {
      name: explicitName,
      code: wo.mainProductCode || wo.parentProductCode || '—',
      specModel: wo.mainSpecModel || '—',
      material: wo.mainMaterial || '—',
      drawingNo: wo.mainDrawingNo || '—',
      lineId: '',
    }
  }
  // bom 字段有时写的是成品名
  if (wo?.bom && lines.length) {
    const bomName = String(wo.bom).trim()
    const hit = lines.find((l) => {
      const n = String(l.productName || l.itemName || '')
      return n === bomName || bomName.includes(n) || n.includes(bomName)
    })
    if (hit) return pickLineProductFields(hit)
  }
  if (lines.length === 1) return pickLineProductFields(lines[0])
  // 多明细且未挂 salesLineId：仍用工单制品顶住展示，不留空列
  return fallbackMainFromWorkOrder(wo)
}

/** 主产品合并键：同销售单下按主产品编码/名称 */
export function buildProductGroupKey(salesOrderKey, productCode, productName) {
  const code = String(productCode || '').trim()
  const name = String(productName || '').trim()
  const productPart = code && code !== '—' ? `c:${code}` : `n:${name || '—'}`
  return `${salesOrderKey}||${productPart}`
}

/**
 * 单张工单跟踪行
 * 轴：销售订单 → 主产品（销售明细）→ 工单（BOM 展开的制品在工单列）
 */
export function buildWorkOrderTrackingRow(wo) {
  if (!wo) return null
  const salesOrder = findSalesOrderForWorkOrder(wo)
  const orderNo = salesOrder?.orderNo || resolveWorkOrderSalesOrderNo(wo) || ''
  const salesOrderKey = orderNo || (salesOrder?.id ? String(salesOrder.id) : NO_SALES_ORDER_KEY)
  const main = resolveMainProductFields(salesOrder, wo)
  const processInfo = resolveCurrentProcessInfo(wo)
  const planStart = Array.isArray(wo.planDateRange) ? wo.planDateRange[0] : ''
  const planEnd = Array.isArray(wo.planDateRange) ? wo.planDateRange[1] : wo.planEndDate || ''
  const overdue = isWorkOrderPlanOverdue(wo)
  const scheduleIncomplete = isScheduleIncomplete(wo)

  // 工单制品：BOM 下级件 / 本层加工对象（与主产品区分）
  const partName = wo.productName || wo.itemName || '—'
  const partCode = wo.materialCode || wo.productCode || '—'
  const partSpec = wo.specModel || wo.productSpec || '—'
  const partMaterial = wo.material || '—'
  const partDrawing = wo.drawingNo || '—'
  const mainProductKey = buildProductGroupKey(salesOrderKey, main.code, main.name)

  let blockHint = ''
  if (wo.status === '暂停') blockHint = '工单已暂停'
  else if (wo.status === '终止') blockHint = '工单已终止'
  else if (overdue) blockHint = `计划结束 ${planEnd || '—'} 已过`
  else if (scheduleIncomplete) blockHint = '排产未排完'
  else if (wo.status === '执行中') blockHint = `当前工序：${processInfo.currentProcessName}`

  return {
    rowKey: `wo-${wo.id}`,
    // —— 销售订单轴（合并列）——
    salesOrderKey,
    salesOrderId: salesOrder?.id || '',
    orderNo: orderNo || NO_SALES_ORDER_LABEL,
    customerName:
      salesOrder?.customerName || wo.customerName || wo.customer || '—',
    salesperson: salesOrder?.salesperson || wo.salesperson || '—',
    // —— 主产品轴（销售明细；同主产品下多 BOM 工单合并这些列）——
    mainProductKey,
    productKey: mainProductKey,
    mainProductName: main.name || '—',
    mainProductCode: main.code || '—',
    mainSpecModel: main.specModel || '—',
    mainMaterial: main.material || '—',
    mainDrawingNo: main.drawingNo || '—',
    salesLineId: main.lineId || wo.salesLineId || '',
    // —— 工单制品（本工单加工对象）——
    partName: partName || '—',
    partCode: partCode || '—',
    partSpecModel: partSpec || '—',
    partMaterial: partMaterial || '—',
    partDrawingNo: partDrawing || '—',
    // 兼容旧筛选项名：产品名称/编码默认指主产品
    productName: main.name || '—',
    productCode: main.code || '—',
    specModel: main.specModel || '—',
    material: main.material || '—',
    drawingNo: main.drawingNo || '—',
    // —— 工单行 ——
    workOrderId: wo.id,
    workOrderCode: wo.code || wo.orderNo || '—',
    workOrderName: wo.name || '—',
    shopKind: wo._shopKind || 'production',
    shopKindLabel: wo._shopKindLabel || wo.orderCategory || '生产工单',
    orderCategory: wo.orderCategory || '生产工单',
    status: wo.status || '—',
    workCenter: wo.workCenter || '—',
    owner: wo.owner || wo.personInCharge || '—',
    planQty: Number(wo.planQty) || 0,
    scheduleProgressText: formatScheduleProgressLabel(wo),
    planStart: planStart || '—',
    planEnd: planEnd || '—',
    overdue,
    overdueLabel: overdue ? '逾期' : '未逾期',
    scheduleIncomplete,
    urgency: wo.urgency || '',
    currentProcessName: processInfo.currentProcessName,
    processProgressText: processInfo.processProgressText,
    blockHint: blockHint || '—',
    processRows: processInfo.processes,
    workOrder: wo,
    salesOrder,
  }
}

/**
 * 扁平行：销售订单 → 主产品 → 工单（一行一工单）
 */
export function flattenProductionWorkOrderRows() {
  const wos = collectShopFloorWorkOrders()
  const rows = []
  for (const wo of wos) {
    const row = buildWorkOrderTrackingRow(wo)
    if (row) rows.push(row)
  }
  const statusRank = (s) => {
    const map = { 执行中: 0, 已下发: 1, 待下发: 2, 暂停: 3, 已完成: 4, 完成: 4, 终止: 5 }
    return map[s] ?? 9
  }
  rows.sort((a, b) => {
    const aNo = a.salesOrderKey === NO_SALES_ORDER_KEY ? '\uffff' : a.orderNo
    const bNo = b.salesOrderKey === NO_SALES_ORDER_KEY ? '\uffff' : b.orderNo
    const c = String(aNo).localeCompare(String(bNo), 'zh-CN')
    if (c !== 0) return c
    const pc = String(a.mainProductKey).localeCompare(String(b.mainProductKey), 'zh-CN')
    if (pc !== 0) return pc
    const sr = statusRank(a.status) - statusRank(b.status)
    if (sr !== 0) return sr
    return String(a.workOrderCode).localeCompare(String(b.workOrderCode), 'zh-CN')
  })
  return rows
}

/** 筛选工单扁平行 */
export function filterProductionWorkOrderRows(rows = [], filters = {}) {
  const f = filters || {}
  return (rows || []).filter((row) => {
    if (f.salesOrderNo && !includesText(row.orderNo, f.salesOrderNo)) return false
    if (f.workOrderCode && !includesText(row.workOrderCode, f.workOrderCode)) return false
    if (f.contractNo && !includesText(row.contractNo, f.contractNo)) return false
    if (f.customerName && row.customerName !== f.customerName) return false
    // 主产品筛选
    if (f.productName && !includesText(row.mainProductName, f.productName)) return false
    if (f.productCode && !includesText(row.mainProductCode, f.productCode)) return false
    if (f.specModel && !includesText(row.mainSpecModel, f.specModel)) return false
    if (f.material && !includesText(row.mainMaterial, f.material)) return false
    if (f.drawingNo && !includesText(row.mainDrawingNo, f.drawingNo)) return false
    // 工单制品筛选
    if (f.partName && !includesText(row.partName, f.partName)) return false
    if (f.partCode && !includesText(row.partCode, f.partCode)) return false
    if (f.workCenter && row.workCenter !== f.workCenter) return false
    if (f.owner && row.owner !== f.owner) return false
    if (f.status && row.status !== f.status) return false
    if (f.currentProcessName) {
      // 汇总条「无当前工序」与空值对齐
      if (f.currentProcessName === '（无当前工序）') {
        if (row.currentProcessName && row.currentProcessName !== '—') return false
      } else if (row.currentProcessName !== f.currentProcessName) {
        return false
      }
    }
    if (f.shopKind === 'production' && row.shopKind !== 'production') return false
    if (f.shopKind === 'assembly' && row.shopKind !== 'assembly') return false
    if (f.overdueOnly && !row.overdue) return false
    if (f.scope === 'unfinished') {
      if (row.status === '已完成' || row.status === '完成' || row.status === '终止') return false
    }
    if (f.scope === 'running' && row.status !== '执行中') return false
    if (f.scope === 'overdue' && !row.overdue) return false
    if (f.scope === 'pendingDispatch' && row.status !== '待下发') return false
    if (f.scope === 'assembly' && row.shopKind !== 'assembly') return false
    if (f.scope === 'scheduleIncomplete' && !row.scheduleIncomplete) return false
    if (f.planDateRange?.length === 2) {
      const [a, b] = f.planDateRange
      const end = row.planEnd
      if (!end || end === '—' || end < a || end > b) return false
    }
    return true
  })
}

/**
 * 按「当前工序」汇总在制工单数（执行中；可选含已下发）
 * @returns {{ processName: string, runningCount: number, workOrderCodes: string[] }[]}
 */
export function summarizeRunningByCurrentProcess(rows = [], options = {}) {
  const includeDispatched = !!options.includeDispatched
  const map = new Map()
  for (const row of rows || []) {
    const st = row.status
    const isRunning = st === '执行中' || (includeDispatched && st === '已下发')
    if (!isRunning) continue
    const name = row.currentProcessName && row.currentProcessName !== '—'
      ? row.currentProcessName
      : '（无当前工序）'
    if (!map.has(name)) {
      map.set(name, { processName: name, runningCount: 0, workOrderCodes: [] })
    }
    const bucket = map.get(name)
    bucket.runningCount += 1
    bucket.workOrderCodes.push(row.workOrderCode)
  }
  return [...map.values()].sort((a, b) => b.runningCount - a.runningCount)
}

/** 车间统计卡（按工单条数，非合同） */
export function summarizeProductionWorkOrderRows(rows = []) {
  const list = rows || []
  let running = 0
  let overdue = 0
  let pendingDispatch = 0
  let assembly = 0
  let scheduleIncomplete = 0
  let unfinished = 0
  list.forEach((row) => {
    if (row.status === '执行中') running += 1
    if (row.overdue) overdue += 1
    if (row.status === '待下发') pendingDispatch += 1
    if (row.shopKind === 'assembly' && row.status !== '已完成' && row.status !== '完成') {
      assembly += 1
    }
    if (row.scheduleIncomplete) scheduleIncomplete += 1
    if (row.status !== '已完成' && row.status !== '完成' && row.status !== '终止') {
      unfinished += 1
    }
  })
  return {
    unfinished,
    running,
    overdue,
    pendingDispatch,
    assembly,
    scheduleIncomplete,
    total: list.length,
  }
}

/** 同销售单下的工单行（抽屉切换工单） */
export function findWorkOrderRowsBySalesOrderKey(rows = [], salesOrderKey) {
  const key = String(salesOrderKey || '')
  if (!key) return []
  return (rows || []).filter((r) => String(r.salesOrderKey) === key)
}

/** 按工单号定位行 */
export function findWorkOrderRowByCode(rows = [], code) {
  const c = String(code || '').trim()
  if (!c) return null
  return (
    (rows || []).find((r) => r.workOrderCode === c) ||
    (rows || []).find((r) => includesText(r.workOrderCode, c)) ||
    null
  )
}

/**
 * 抽屉工艺轴：把工序行映射成 Steps 节点
 */
export function resolveProcessStepNodes(row) {
  return (row?.processRows || []).map((p) => ({
    key: p.id || p.code,
    label: p.name,
    status: p.status,
    planDate: p.planEnd || '—',
    actualDate: p.actualEnd || '—',
    owner: p.owner || '—',
    workCenter: p.workCenter || '—',
    summary: p.status,
    blockReason: p.status === EXEC_NODE_STATUS.BLOCKED ? '工序阻塞/工单暂停终止' : '—',
    overdueDaysText: '—',
    scheduleCompareText: '—',
    scheduleHint: '—',
    children: [],
  }))
}
