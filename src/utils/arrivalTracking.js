/**
 * 生产管理 · 到货跟踪（关键件：已到货 / 预计到货）
 */
import dayjs from 'dayjs'
import { purchaseOrderState } from '@/store/purchaseOrderStore'
import {
  ensureDemoKeyPartFlags,
  isMasterItemKeyPart,
  keyPartArrivalState,
  listKeyPartArrivals,
} from '@/store/keyPartArrivalStore'
import { inboundOrderState } from '@/store/inboundOrderStore'
import { purchaseReceiptState } from '@/store/purchaseReceiptStore'
import { calcPoLineRemainInboundQty, calcPoLineReceivedQty } from '@/utils/purchaseLineInbound'
import { adjustStockQty, getStockQty, stockState } from '@/store/stockStore'

const CLOSED_PO_STATUSES = new Set(['草稿', '待提交', '已拒绝', '已作废', '已完成', '已取消'])

const ARRIVAL_TRACK_DEMO_PO_ID = 'po-arrival-track-demo'

/** 「按销售订单」Tab 专用演示销售单号 */
export const ARRIVAL_SO_DEMO_NO = 'SO-ARRIVAL-DEMO-001'

function todayStr() {
  return dayjs().format('YYYY-MM-DD')
}

/**
 * 通用列表筛选：供应商 / 单号(采/入/检) / 物料信息 / 仓库 / 入库状态 / 质检状态
 */
function matchArrivalCommonFilters(row, filters = {}) {
  if (!matchText(row.supplier, filters.supplier)) return false
  if (!matchText(row.warehouse, filters.warehouse)) return false
  if (!matchText(row.inboundStatus, filters.inboundStatus)) return false
  if (!matchText(row.qcStatus, filters.qcStatus)) return false
  if (!matchText(row.qcResult, filters.qcResult)) return false
  const docQ = String(filters.docNo || '').trim().toLowerCase()
  if (docQ) {
    const blob = [row.orderNo, row.docNo, row.inboundDocNo, row.qcNo]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    if (!blob.includes(docQ)) return false
  }
  const itemQ = String(filters.itemInfo || '').trim().toLowerCase()
  if (itemQ) {
    const blob = [row.itemCode, row.itemName, row.specModel]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    if (!blob.includes(itemQ)) return false
  }
  return true
}

/** 采购单是否关联指定销售订单号（表头 CSV / 行 sourceSalesOrderNos / 行 salesOrderNo） */
function poMatchesSalesOrderNo(po, salesOrderNo) {
  const q = String(salesOrderNo || '')
    .trim()
    .toLowerCase()
  if (!q) return false
  const headerBits = String(po?.salesOrderNo || '')
    .split(/[,，、\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  if (headerBits.some((s) => s.includes(q) || q.includes(s))) return true
  if (
    String(po?.sourceOrderNo || '')
      .toLowerCase()
      .includes(q)
  ) {
    return true
  }
  return (po?.lineItems || []).some((line) => {
    const fromArr = (line?.sourceSalesOrderNos || []).map((n) => String(n || '').toLowerCase())
    if (fromArr.some((s) => s.includes(q) || q.includes(s))) return true
    const lineSo = String(line?.salesOrderNo || '').toLowerCase()
    return lineSo.includes(q) || (lineSo && q.includes(lineSo))
  })
}

/** 行上展示用的销售订单号（优先行来源，否则表头） */
function resolveLineSalesOrderNo(po, line) {
  const fromArr = (line?.sourceSalesOrderNos || []).map((n) => String(n || '').trim()).filter(Boolean)
  if (fromArr.length) return fromArr.join('、')
  const lineSo = String(line?.salesOrderNo || '').trim()
  if (lineSo) return lineSo
  return String(po?.salesOrderNo || '').trim()
}

/** 按销售订单追溯时排除的采购单状态（无业务意义或未正式下达） */
const SO_TRACE_EXCLUDED_PO_STATUSES = new Set(['草稿', '已作废', '已取消'])

function matchText(value, query) {
  const q = String(query || '').trim()
  if (!q) return true
  return String(value || '')
    .toLowerCase()
    .includes(q.toLowerCase())
}

export const ARRIVED_RANGE_OPTIONS = [
  { value: 7, label: '近7天' },
  { value: 15, label: '近15天' },
  { value: 30, label: '近30天' },
]

export const DEFAULT_ARRIVED_RANGE_DAYS = 7

function normalizeArrivedRangeDays(days) {
  const n = Number(days)
  if (n === 15 || n === 30) return n
  return DEFAULT_ARRIVED_RANGE_DAYS
}

function isWithinRecentDays(dateText, days) {
  const raw = String(dateText || '').trim()
  if (!raw) return false
  const t = dayjs(raw)
  if (!t.isValid()) return false
  const start = dayjs()
    .startOf('day')
    .subtract(normalizeArrivedRangeDays(days) - 1, 'day')
  return !t.isBefore(start)
}

function isArrivedToday(dateText) {
  const raw = String(dateText || '').trim()
  if (!raw) return false
  const t = dayjs(raw)
  return t.isValid() && t.format('YYYY-MM-DD') === todayStr()
}

function resolveItemStockQty(itemCode, warehouse) {
  const code = String(itemCode || '').trim()
  if (!code) return 0
  const wh = String(warehouse || '').trim()
  if (wh) return Number(getStockQty(wh, code)) || 0
  return (stockState.records || [])
    .filter((r) => String(r.itemCode || '') === code)
    .reduce((sum, r) => sum + (Number(r.qty) || 0), 0)
}

function findPurchaseOrderIdByNo(orderNo) {
  const no = String(orderNo || '').trim()
  if (!no) return ''
  const hit = (purchaseOrderState.orders || []).find((o) => String(o.orderNo || '').trim() === no)
  return hit?.id || ''
}

function resolveInboundOrderId(inboundOrderId, inboundDocNo) {
  const id = String(inboundOrderId || '').trim()
  if (id) return id
  const docNo = String(inboundDocNo || '').trim()
  if (!docNo) return ''
  const hit = (inboundOrderState.orders || []).find((o) => String(o.docNo || '').trim() === docNo)
  return hit?.id || ''
}

/** 按采购单号取最近一张收货单的质检信息 */
function resolveQcMetaByPurchaseOrderNo(orderNo) {
  const no = String(orderNo || '').trim()
  if (!no) return { qcNo: '', qcStatus: '—', qcResult: '—' }
  void purchaseReceiptState.receipts
  const list = (purchaseReceiptState.receipts || []).filter(
    (r) => String(r.purchaseOrderNo || '').trim() === no,
  )
  if (!list.length) return { qcNo: '', qcStatus: '—', qcResult: '—' }
  const r = list[list.length - 1]
  return {
    qcNo: String(r.qcNo || '').trim(),
    qcStatus: String(r.qcStatus || '未质检').trim() || '未质检',
    qcResult: String(r.qcResult || '').trim() || '—',
  }
}

/**
 * 相邻行合并：keys 为嵌套合并键（前缀相同才合并当前键）
 * @returns {Record<string, number[]>} 各列 rowSpan 数组
 */
export function buildNestedAdjacentRowSpans(rows = [], keys = []) {
  const result = Object.fromEntries(keys.map((k) => [k, rows.map(() => 1)]))
  if (!rows.length || !keys.length) return result

  keys.forEach((key, keyIdx) => {
    const spans = result[key]
    let i = 0
    while (i < rows.length) {
      let j = i + 1
      while (j < rows.length) {
        const sameParents = keys.slice(0, keyIdx + 1).every((k) => {
          return String(rows[i][k] ?? '') === String(rows[j][k] ?? '')
        })
        if (!sameParents) break
        j += 1
      }
      const span = j - i
      spans[i] = span
      for (let k = i + 1; k < j; k += 1) spans[k] = 0
      i = j
    }
  })
  return result
}

/** 已到货：来自关键件入库消息；按近 N 天筛选（默认 7 天） */
export function listArrivedArrivalTrackingRows(filters = {}) {
  void keyPartArrivalState.messages
  void stockState.records
  void inboundOrderState.orders
  void purchaseOrderState.orders
  ensureArrivalTrackingDemoStock()
  const rangeDays = normalizeArrivedRangeDays(filters.rangeDays)
  const list = listKeyPartArrivals().map((m) => {
    const orderNo = m.sourceOrderNo || ''
    const qc = resolveQcMetaByPurchaseOrderNo(orderNo)
    const po = (purchaseOrderState.orders || []).find(
      (o) => String(o.orderNo || '').trim() === orderNo,
    )
    // 消息上已落库的销售订单号优先；旧数据再按采购单反查
    let salesOrderNo = String(m.salesOrderNo || '').trim()
    if (!salesOrderNo) salesOrderNo = String(po?.salesOrderNo || '').trim()
    return {
      id: m.id,
      trackType: 'arrived',
      itemCode: m.itemCode,
      itemName: m.itemName,
      specModel: m.specModel || '',
      qty: Number(m.qty) || 0,
      stockQty: resolveItemStockQty(m.itemCode, m.warehouse),
      unit: m.unit || '',
      warehouse: m.warehouse || '',
      supplier: m.supplier || po?.supplier || '',
      docNo: m.inboundDocNo || '',
      inboundDocNo: m.inboundDocNo || '',
      inboundOrderId: resolveInboundOrderId(m.inboundOrderId, m.inboundDocNo),
      orderNo,
      orderId: po?.id || findPurchaseOrderIdByNo(orderNo),
      salesOrderNo,
      arrivedAt: m.confirmedAt || '',
      expectedDate: '',
      // 与预计到货共用「时间」列
      timeCol: m.confirmedAt || '—',
      remainQty: 0,
      purchaseQty: Number(m.qty) || 0,
      receivedQty: Number(m.qty) || 0,
      status: '已到货',
      statusTone: 'success',
      overdue: false,
      inboundStatus: '已入库',
      qcNo: qc.qcNo,
      qcStatus: qc.qcStatus === '—' ? '已完成' : qc.qcStatus,
      qcResult: qc.qcResult,
      purchaser: po?.purchaser || '—',
      // 采购日期取审核时间，与按销售订单 Tab 一致
      purchaseDate: String(po?.approvedAt || '').trim() || '—',
    }
  })

  const filtered = list.filter((row) => {
    if (!isWithinRecentDays(row.arrivedAt, rangeDays)) return false
    return matchArrivalCommonFilters(row, filters)
  })

  // 合并列需要相邻同值：销售单 → 供应商 → 采购单 → 到货时间倒序
  filtered.sort((a, b) => {
    const soCmp = String(a.salesOrderNo || '').localeCompare(String(b.salesOrderNo || ''))
    if (soCmp) return soCmp
    const supplierCmp = String(a.supplier || '').localeCompare(String(b.supplier || ''))
    if (supplierCmp) return supplierCmp
    const orderCmp = String(a.orderNo || '').localeCompare(String(b.orderNo || ''))
    if (orderCmp) return orderCmp
    return String(b.arrivedAt || '').localeCompare(String(a.arrivedAt || ''))
  })
  return filtered
}

function resolveExpectedStatus(deliveryDate, remainQty) {
  if (remainQty <= 1e-9) {
    return { status: '已到齐', statusTone: 'success', overdue: false }
  }
  const d = String(deliveryDate || '').slice(0, 10)
  if (!d) {
    return { status: '待到货', statusTone: 'default', overdue: false }
  }
  const today = todayStr()
  if (d < today) {
    return { status: '已逾期', statusTone: 'error', overdue: true }
  }
  if (d === today) {
    return { status: '今日到期', statusTone: 'warning', overdue: false }
  }
  return { status: '待到货', statusTone: 'processing', overdue: false }
}

/**
 * 预计到货：进行中的采购订单中，关键件且仍有待入数量的明细
 */
export function listExpectedArrivalTrackingRows(filters = {}) {
  ensureExpectedKeyPartDemoLines()
  void purchaseOrderState.orders

  const rows = []
  ;(purchaseOrderState.orders || []).forEach((po) => {
    if (!po || CLOSED_PO_STATUSES.has(po.status)) return
    const isArrivalDemoPo = po.id === ARRIVAL_TRACK_DEMO_PO_ID
    ;(po.lineItems || []).forEach((line) => {
      if (line?.cancelled) return
      const itemCode = String(line.itemCode || line.productCode || '').trim()
      if (!itemCode || !isMasterItemKeyPart(itemCode)) return
      const purchaseQty = Number(line.purchaseQty ?? line.qty) || 0
      let remainQty = calcPoLineRemainInboundQty(po, line)
      let receivedQty = calcPoLineReceivedQty(po, line)
      // 演示单：保证 3 条关键件始终出现在预计到货
      if (isArrivalDemoPo && remainQty <= 1e-9) {
        remainQty = purchaseQty
        receivedQty = 0
      }
      if (remainQty <= 1e-9) return
      const expectedDate = String(line.deliveryDate || po.deliveryDate || '').slice(0, 10)
      const st = resolveExpectedStatus(expectedDate, remainQty)
      const qc = resolveQcMetaByPurchaseOrderNo(po.orderNo)
      const warehouse = line.receivingWarehouse || ''
      rows.push({
        id: `exp-${po.id}-${line.id || itemCode}`,
        trackType: 'expected',
        itemCode,
        itemName: line.itemName || line.productName || '',
        specModel: line.specModel || '',
        qty: remainQty,
        unit: line.unit || line.purchaseUnit || line.inventoryUnit || '',
        warehouse,
        stockQty: resolveItemStockQty(itemCode, warehouse),
        supplier: po.supplier || '',
        // 预计到货尚未入完：入库单号先空；采购单号走 orderNo
        docNo: '',
        inboundDocNo: '',
        inboundOrderId: '',
        orderId: po.id || '',
        orderNo: po.orderNo || '',
        salesOrderNo: resolveLineSalesOrderNo(po, line),
        arrivedAt: '',
        expectedDate,
        // 与已到货共用「时间」列：预计到货展示约定交货日
        timeCol: expectedDate || '—',
        remainQty,
        purchaseQty,
        receivedQty,
        status: st.status,
        statusTone: st.statusTone,
        overdue: st.overdue,
        poStatus: po.status || '',
        inboundStatus: po.inboundStatus || '',
        qcNo: qc.qcNo,
        qcStatus: qc.qcStatus,
        qcResult: qc.qcResult,
        purchaser: po.purchaser || '—',
        purchaseDate: String(po.approvedAt || '').trim() || '—',
      })
    })
  })

  // 与已到货一致：先按销售单/供应商/采购单归并，再按逾期优先、交货日
  rows.sort((a, b) => {
    const soCmp = String(a.salesOrderNo || '').localeCompare(String(b.salesOrderNo || ''))
    if (soCmp) return soCmp
    const supplierCmp = String(a.supplier || '').localeCompare(String(b.supplier || ''))
    if (supplierCmp) return supplierCmp
    const orderCmp = String(a.orderNo || '').localeCompare(String(b.orderNo || ''))
    if (orderCmp) return orderCmp
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1
    return String(a.expectedDate || '9999').localeCompare(String(b.expectedDate || '9999'))
  })

  return rows.filter((row) => {
    if (filters.overdueOnly && !row.overdue) return false
    if (filters.status && row.status !== filters.status) return false
    return matchArrivalCommonFilters(row, filters)
  })
}

export function getArrivalTrackingSummary(filters = {}) {
  const arrived = listArrivedArrivalTrackingRows({
    rangeDays: filters.rangeDays ?? DEFAULT_ARRIVED_RANGE_DAYS,
  })
  const expected = listExpectedArrivalTrackingRows()
  // 今日到货：按关键件入库消息 confirmedAt 为当天统计，不跟近7/15/30 联动
  const todayArrivedCount = listKeyPartArrivals().filter((m) =>
    isArrivedToday(m.confirmedAt),
  ).length
  return {
    arrivedCount: arrived.length,
    todayArrivedCount,
    arrivedRangeDays: normalizeArrivedRangeDays(filters.rangeDays),
    expectedCount: expected.length,
    overdueCount: expected.filter((r) => r.overdue).length,
    dueTodayCount: expected.filter((r) => r.status === '今日到期').length,
  }
}

/**
 * 按销售订单 Tab 概览：基于当前筛选后的关联采购物料行汇总
 */
export function getSalesOrderArrivalSummary(rows = []) {
  const list = Array.isArray(rows) ? rows : []
  const poSet = new Set()
  const supplierSet = new Set()
  let pendingInbound = 0
  let overdue = 0
  let dueToday = 0
  let fullyReceived = 0
  let abnormalQc = 0
  const today = todayStr()
  list.forEach((r) => {
    if (r.orderNo) poSet.add(r.orderNo)
    if (r.supplier) supplierSet.add(r.supplier)
    const remain = Number(r.remainQty) || 0
    if (remain > 1e-9) {
      pendingInbound += 1
      if (r.overdue) overdue += 1
      const d = String(r.expectedDate || '').slice(0, 10)
      if (d && d === today) dueToday += 1
    } else {
      fullyReceived += 1
    }
    const result = String(r.qcResult || '')
    if (result.includes('让步') || result.includes('拒收') || result.includes('不通过')) {
      abnormalQc += 1
    }
  })
  return {
    purchaseOrderCount: poSet.size,
    supplierCount: supplierSet.size,
    materialLineCount: list.length,
    pendingInboundCount: pendingInbound,
    fullyReceivedCount: fullyReceived,
    overdueCount: overdue,
    dueTodayCount: dueToday,
    abnormalQcCount: abnormalQc,
  }
}

/**
 * 按销售订单：查出关联采购订单上的全部物料行（不限关键件）
 * - 填了 salesOrderNo：按该单过滤（排除草稿/已作废/已取消）
 * - 未填：全量展示「未完成采购单」上已挂销售订单号的物料行（与预计到货同一套关闭态口径）
 */
export function listSalesOrderArrivalTrackingRows(filters = {}) {
  ensureExpectedKeyPartDemoLines()
  ensureSalesOrderArrivalDemoData()
  void purchaseOrderState.orders
  void stockState.records
  void purchaseReceiptState.receipts
  const so = String(filters.salesOrderNo || '').trim()
  // 无销售单号 → 只看未完成采购；有单号 → 仍排除草稿/作废/取消，可含已完成便于整单追溯
  const unfinishedOnly = !so

  const rows = []
  ;(purchaseOrderState.orders || []).forEach((po) => {
    if (!po) return
    if (unfinishedOnly) {
      if (CLOSED_PO_STATUSES.has(po.status)) return
    } else if (SO_TRACE_EXCLUDED_PO_STATUSES.has(po.status)) {
      return
    }
    if (so && !poMatchesSalesOrderNo(po, so)) return
    ;(po.lineItems || []).forEach((line) => {
      if (line?.cancelled) return
      const itemCode = String(line.itemCode || line.productCode || '').trim()
      if (!itemCode) return
      const lineSalesOrderNo = resolveLineSalesOrderNo(po, line)
      // 全量模式：没有销售订单号的行不进列表（无法按销售单归并）
      if (unfinishedOnly && !lineSalesOrderNo) return
      const { receivedQty, remainQty, purchaseQty } = resolveDemoAwareReceivedRemain(po, line)
      const expectedDate = String(line.deliveryDate || po.deliveryDate || '').slice(0, 10)
      const st = resolveExpectedStatus(expectedDate, remainQty)
      // 已入齐时状态改为已到齐，便于与预计到货口径区分
      const status = remainQty <= 1e-9 ? '已到齐' : st.status
      const statusTone = remainQty <= 1e-9 ? 'success' : st.statusTone
      const qc = resolveQcMetaByPurchaseOrderNo(po.orderNo)
      const warehouse = line.receivingWarehouse || ''
      rows.push({
        id: `so-${po.id}-${line.id || itemCode}`,
        trackType: 'by-sales-order',
        salesOrderNo: lineSalesOrderNo,
        itemCode,
        itemName: line.itemName || line.productName || '',
        specModel: line.specModel || '',
        qty: remainQty > 1e-9 ? remainQty : purchaseQty,
        unit: line.unit || line.purchaseUnit || line.inventoryUnit || '',
        warehouse,
        stockQty: resolveItemStockQty(itemCode, warehouse),
        supplier: po.supplier || '',
        docNo: po.orderNo || '',
        orderId: po.id || '',
        orderNo: po.orderNo || '',
        arrivedAt: '',
        expectedDate,
        remainQty,
        purchaseQty,
        receivedQty,
        status,
        statusTone,
        overdue: remainQty > 1e-9 && st.overdue,
        poStatus: po.status || '',
        inboundStatus: po.inboundStatus || '',
        qcNo: qc.qcNo,
        qcStatus: qc.qcStatus,
        qcResult: qc.qcResult,
        purchaser: po.purchaser || '—',
        // 采购日期取审核时间
        purchaseDate: String(po.approvedAt || '').trim() || '—',
        isKeyPart: isMasterItemKeyPart(itemCode),
      })
    })
  })

  // 合并展示需要：销售单 → 供应商 → 采购单 → 物料
  rows.sort((a, b) => {
    const soCmp = String(a.salesOrderNo).localeCompare(String(b.salesOrderNo))
    if (soCmp) return soCmp
    const supplierCmp = String(a.supplier).localeCompare(String(b.supplier))
    if (supplierCmp) return supplierCmp
    const poCmp = String(a.orderNo).localeCompare(String(b.orderNo))
    if (poCmp) return poCmp
    return String(a.itemCode).localeCompare(String(b.itemCode))
  })

  return rows.filter((row) => matchArrivalCommonFilters(row, filters))
}

/** 示例销售订单号（有 Mock 采购关联，便于验收） */
export const ARRIVAL_TRACK_SAMPLE_SALES_ORDER_NOS = [
  ARRIVAL_SO_DEMO_NO,
  'SO-20260801-001',
  'SO-20260710-008',
  'SO-20261102-AT',
]

/**
 * 「按销售订单」演示数据：1 销售单 → 多供应商 → 多采购单 → 多物料
 * 固定 id upsert，不依赖 localStorage 是否已有种子
 */
function ensureSalesOrderArrivalDemoData() {
  const orders = purchaseOrderState.orders || []
  const demos = [
    {
      id: 'po-so-arrival-demo-1',
      orderNo: 'CGDD-DEMO-001',
      supplier: '苏州精锻齿轮',
      status: '进行中',
      inboundStatus: '部分入库',
      purchaser: '张采购',
      approvedAt: dayjs().subtract(5, 'day').format('YYYY-MM-DD HH:mm'),
      deliveryDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      lines: [
        {
          id: 'po-so-demo-l1',
          itemCode: 'M-GEAR-SHAFT',
          itemName: '齿轮轴',
          specModel: '40Cr Φ45',
          purchaseQty: 200,
          unit: '件',
          warehouse: '零件仓 A01',
          receivedHint: 120,
        },
        {
          id: 'po-so-demo-l2',
          itemCode: 'M-PLANET-GEAR',
          itemName: '行星齿轮',
          specModel: '20CrMnTi m3',
          purchaseQty: 120,
          unit: '件',
          warehouse: '零件仓 A01',
          receivedHint: 0,
        },
      ],
      receipt: {
        id: 'pr-so-arrival-demo-1',
        receiptNo: 'CGSH-DEMO-001',
        qcNo: 'QC-DEMO-001',
        qcStatus: '质检中',
        qcResult: '检验中',
      },
    },
    {
      id: 'po-so-arrival-demo-2',
      orderNo: 'CGDD-DEMO-002',
      supplier: '宁波铸件厂',
      status: '进行中',
      inboundStatus: '已入库',
      purchaser: '李采购',
      approvedAt: dayjs().subtract(8, 'day').format('YYYY-MM-DD HH:mm'),
      deliveryDate: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
      lines: [
        {
          id: 'po-so-demo-l3',
          itemCode: 'M-HOUSING',
          itemName: '减速机箱体',
          specModel: 'HT250',
          purchaseQty: 150,
          unit: '件',
          warehouse: '毛坯仓 A02',
          receivedHint: 150,
        },
      ],
      receipt: {
        id: 'pr-so-arrival-demo-2',
        receiptNo: 'CGSH-DEMO-002',
        qcNo: 'QC-DEMO-002',
        qcStatus: '已完成',
        qcResult: '允收',
      },
    },
    {
      id: 'po-so-arrival-demo-3',
      orderNo: 'CGDD-DEMO-003',
      supplier: '宁波铸件厂',
      status: '进行中',
      inboundStatus: '待入库',
      purchaser: '李采购',
      approvedAt: dayjs().subtract(3, 'day').format('YYYY-MM-DD HH:mm'),
      deliveryDate: dayjs().add(4, 'day').format('YYYY-MM-DD'),
      lines: [
        {
          id: 'po-so-demo-l4',
          itemCode: 'M-END-COVER',
          itemName: '端盖',
          specModel: 'HT200',
          purchaseQty: 80,
          unit: '件',
          warehouse: '毛坯仓 A02',
          receivedHint: 0,
        },
        {
          id: 'po-so-demo-l5',
          itemCode: 'M-FLANGE',
          itemName: '法兰盘',
          specModel: 'DN80 PN16',
          purchaseQty: 60,
          unit: '片',
          warehouse: '零件仓 A03',
          receivedHint: 20,
        },
      ],
      receipt: {
        id: 'pr-so-arrival-demo-3',
        receiptNo: 'CGSH-DEMO-003',
        qcNo: '',
        qcStatus: '未质检',
        qcResult: '',
      },
    },
    {
      id: 'po-so-arrival-demo-4',
      orderNo: 'CGDD-DEMO-004',
      supplier: '东莞联达传动',
      status: '已完成',
      inboundStatus: '已入库',
      purchaser: '王采购',
      approvedAt: dayjs().subtract(12, 'day').format('YYYY-MM-DD HH:mm'),
      deliveryDate: dayjs().subtract(4, 'day').format('YYYY-MM-DD'),
      lines: [
        {
          id: 'po-so-demo-l6',
          itemCode: 'M-BEARING-6208',
          itemName: '球轴承',
          specModel: '6208-2RS',
          purchaseQty: 80,
          unit: '套',
          warehouse: '零件仓 A03',
          receivedHint: 78,
        },
        {
          id: 'po-so-demo-l7',
          itemCode: 'M-OIL-SEAL',
          itemName: '骨架油封',
          specModel: 'TC 45×65×10',
          purchaseQty: 200,
          unit: '件',
          warehouse: '零件仓 A03',
          receivedHint: 200,
        },
      ],
      receipt: {
        id: 'pr-so-arrival-demo-4',
        receiptNo: 'CGSH-DEMO-004',
        qcNo: 'QC-DEMO-004',
        qcStatus: '已完成',
        qcResult: '让步接收',
      },
    },
  ]

  demos.forEach((d) => {
    let po = orders.find((o) => o.id === d.id)
    const lineItems = d.lines.map((l) => ({
      id: l.id,
      itemCode: l.itemCode,
      itemName: l.itemName,
      specModel: l.specModel,
      purchaseQty: l.purchaseQty,
      qty: l.purchaseQty,
      unit: l.unit,
      purchaseUnit: l.unit,
      deliveryDate: d.deliveryDate,
      receivingWarehouse: l.warehouse,
      cancelled: false,
      // 用已入数量提示字段驱动入库进度（calc 若无入库明细则靠此兜底）
      receivedQty: l.receivedHint,
      inboundQty: l.receivedHint,
    }))
    if (!po) {
      po = {
        id: d.id,
        orderNo: d.orderNo,
        salesOrderNo: ARRIVAL_SO_DEMO_NO,
        supplier: d.supplier,
        status: d.status,
        inboundStatus: d.inboundStatus,
        purchaser: d.purchaser,
        approvedAt: d.approvedAt,
        deliveryDate: d.deliveryDate,
        documentDate: todayStr(),
        createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
        lineItems,
        remark: '到货跟踪·按销售订单演示单',
      }
      orders.unshift(po)
    } else {
      po.salesOrderNo = ARRIVAL_SO_DEMO_NO
      po.supplier = d.supplier
      po.status = d.status
      po.inboundStatus = d.inboundStatus
      po.purchaser = d.purchaser
      po.approvedAt = d.approvedAt
      po.deliveryDate = d.deliveryDate
      po.lineItems = lineItems
    }

    // 演示库存：保证「库存数量」列有数
    d.lines.forEach((l) => {
      const cur = Number(getStockQty(l.warehouse, l.itemCode)) || 0
      if (cur > 0) return
      adjustStockQty({
        warehouse: l.warehouse,
        itemCode: l.itemCode,
        itemName: l.itemName,
        itemType: '物料',
        unit: l.unit,
        delta: Math.max(l.receivedHint, 10),
      })
    })

    // 演示收货单：带出质检状态/结果
    const receipts = purchaseReceiptState.receipts || []
    let receipt = receipts.find((r) => r.id === d.receipt.id)
    if (!receipt) {
      receipts.unshift({
        id: d.receipt.id,
        receiptNo: d.receipt.receiptNo,
        purchaseOrderNo: d.orderNo,
        purchaseOrderId: d.id,
        supplier: d.supplier,
        purchaser: d.purchaser,
        qcNo: d.receipt.qcNo,
        qcStatus: d.receipt.qcStatus,
        qcResult: d.receipt.qcResult || '',
        inboundStatus: d.inboundStatus,
        receiptStatus: '进行中',
        createdAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        lineItems: [],
      })
    } else {
      receipt.purchaseOrderNo = d.orderNo
      receipt.qcNo = d.receipt.qcNo
      receipt.qcStatus = d.receipt.qcStatus
      receipt.qcResult = d.receipt.qcResult || ''
    }
  })
}

/**
 * 行进度：优先用入库计算；演示行若无入库明细，用 line.receivedQty / inboundQty 兜底
 */
function resolveDemoAwareReceivedRemain(po, line) {
  let receivedQty = calcPoLineReceivedQty(po, line)
  let remainQty = calcPoLineRemainInboundQty(po, line)
  const purchaseQty = Number(line.purchaseQty ?? line.qty) || 0
  const hint = Number(line.receivedQty ?? line.inboundQty)
  const isDemo = String(po?.id || '').startsWith('po-so-arrival-demo')
  if (isDemo && Number.isFinite(hint) && receivedQty <= 1e-9 && hint >= 0) {
    receivedQty = Math.min(hint, purchaseQty)
    remainQty = Math.max(purchaseQty - receivedQty, 0)
  }
  return { receivedQty, remainQty, purchaseQty }
}

const EXPECTED_DEMO_LINES = [
  {
    id: 'po-line-kpa-bolt',
    itemCode: 'MAT-BOLT-M12',
    itemName: '六角螺栓 M12',
    specModel: 'M12×40',
    purchaseQty: 500,
    unit: '件',
    deliveryDateOffset: -1,
  },
  {
    id: 'po-line-kpa-bearing',
    itemCode: 'MAT-BEARING-6205',
    itemName: '轴承 6205',
    specModel: '6205-2RS',
    purchaseQty: 80,
    unit: '件',
    deliveryDateOffset: 0,
  },
  {
    id: 'po-line-kpa-unit',
    itemCode: 'WL-BEARING-6205-UNIT',
    itemName: '深沟球轴承 6205（单单位演示）',
    specModel: '6205-2RS',
    purchaseQty: 120,
    unit: '件',
    deliveryDateOffset: 3,
  },
]

/** 演示库存：保证已到货列表「库存数量」有值可看 */
function ensureArrivalTrackingDemoStock() {
  const seeds = [
    { itemCode: 'MAT-BOLT-M12', itemName: '六角螺栓 M12', qty: 860 },
    { itemCode: 'MAT-BEARING-6205', itemName: '轴承 6205', qty: 126 },
    { itemCode: 'WL-BEARING-6205-UNIT', itemName: '深沟球轴承 6205（单单位演示）', qty: 55 },
  ]
  seeds.forEach((s) => {
    const current = Number(getStockQty('原料仓', s.itemCode)) || 0
    if (current > 0) return
    adjustStockQty({
      warehouse: '原料仓',
      itemCode: s.itemCode,
      itemName: s.itemName,
      itemType: '物料',
      unit: '件',
      delta: s.qty,
    })
  })
}

/**
 * 演示：固定维护一张「到货跟踪」专用采购单 + 3 条关键件待入行（可重复调用）
 */
function ensureExpectedKeyPartDemoLines() {
  ensureDemoKeyPartFlags()
  ensureArrivalTrackingDemoStock()

  const orders = purchaseOrderState.orders || []
  let po = orders.find((o) => o.id === ARRIVAL_TRACK_DEMO_PO_ID)
  if (!po) {
    po = {
      id: ARRIVAL_TRACK_DEMO_PO_ID,
      orderNo: 'CG20261102001',
      salesOrderNo: 'SO-20261102-AT',
      supplier: '轴承专营店',
      status: '进行中',
      inboundStatus: '待入库',
      deliveryDate: dayjs().add(2, 'day').format('YYYY-MM-DD'),
      documentDate: todayStr(),
      createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
      lineItems: [],
      remark: '到货跟踪·关键件预计到货演示单',
    }
    orders.unshift(po)
  } else {
    po.status = '进行中'
    // 补销售订单号，便于「按销售订单」Tab 演示
    if (!String(po.salesOrderNo || '').trim()) po.salesOrderNo = 'SO-20261102-AT'
    po.inboundStatus = po.inboundStatus === '已入库' ? '部分入库' : po.inboundStatus || '待入库'
  }

  if (!Array.isArray(po.lineItems)) po.lineItems = []
  EXPECTED_DEMO_LINES.forEach((d) => {
    const deliveryDate = dayjs().add(d.deliveryDateOffset, 'day').format('YYYY-MM-DD')
    const hit = po.lineItems.find((l) => l.id === d.id)
    if (hit) {
      hit.itemCode = d.itemCode
      hit.itemName = d.itemName
      hit.specModel = d.specModel
      hit.purchaseQty = d.purchaseQty
      hit.qty = d.purchaseQty
      hit.unit = d.unit
      hit.purchaseUnit = d.unit
      hit.deliveryDate = deliveryDate
      hit.receivingWarehouse = '原料仓'
      hit.cancelled = false
      return
    }
    po.lineItems.push({
      id: d.id,
      itemCode: d.itemCode,
      itemName: d.itemName,
      specModel: d.specModel,
      purchaseQty: d.purchaseQty,
      qty: d.purchaseQty,
      unit: d.unit,
      purchaseUnit: d.unit,
      deliveryDate,
      receivingWarehouse: '原料仓',
      cancelled: false,
    })
  })
}
