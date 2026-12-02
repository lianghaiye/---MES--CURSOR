/**
 * 外协发料申请单（由外协订单 issueOrders 扁平化）
 */
import { outsourcingOrderState } from '@/store/outsourcingOrderStore'

export const OUTSOURCING_ISSUE_OUTBOUND_STATUS_OPTIONS = ['出库中', '部分出库', '已出库', '已拒绝']

export function outsourcingIssueOutboundStatusColor(status) {
  const map = {
    出库中: 'processing',
    部分出库: 'warning',
    已出库: 'success',
    已拒绝: 'error',
  }
  return map[status] || 'default'
}

export function outsourcingIssueOutboundBadge(status) {
  const map = {
    出库中: 'processing',
    部分出库: 'warning',
    已出库: 'success',
    已拒绝: 'error',
  }
  return map[status] || 'default'
}

function sumLineQty(lines = [], key = 'applyQty') {
  return (lines || []).reduce((s, l) => {
    const v =
      key === 'actualQty' ? Number(l.actualQty) : Number(l.applyQty ?? l.issueQty ?? l.shipQty)
    return s + (Number.isFinite(v) ? v : 0)
  }, 0)
}

function materialSummary(lines = []) {
  const names = (lines || [])
    .map((l) => l.productName || l.itemName || l.productCode || l.itemCode || '')
    .filter(Boolean)
  if (!names.length) return '—'
  if (names.length === 1) return names[0]
  return `${names[0]} 等${names.length}项`
}

/** 扁平化所有外协订单下的发料申请单 */
export function listOutsourcingIssueApplications() {
  const rows = []
  for (const order of outsourcingOrderState.orders || []) {
    for (const io of order.issueOrders || []) {
      const lineItems = io.lineItems || []
      rows.push({
        id: io.id,
        issueOrderNo: io.issueOrderNo || '',
        // 出库单号：优先独立字段，否则与发料单号同号（Mock 常见 CKWX）
        outboundOrderNo: io.outboundOrderNo || io.issueOrderNo || '',
        outsourcingOrderId: io.outsourcingOrderId || order.id,
        outsourcingOrderNo: io.outsourcingOrderNo || order.orderNo || '',
        supplier: io.supplier || order.supplier || '',
        workOrderName: io.workOrderName || order.workOrderName || '',
        salesOrderNo: order.salesOrderNo || '',
        shipWarehouse: io.shipWarehouse || '',
        shipDate: io.shipDate || '',
        outboundStatus: io.outboundStatus || '出库中',
        creator: io.creator || order.creator || '',
        createdAt: io.createdAt || '',
        confirmer: io.confirmer || '',
        // 出库时间：确认出库时间
        confirmedAt: io.confirmedAt || '',
        remark: io.remark || '',
        lineItems,
        productSets: io.productSets || [],
        lineCount: lineItems.length,
        totalQty: sumLineQty(lineItems, 'applyQty'),
        applyQty: sumLineQty(lineItems, 'applyQty'),
        actualQty: sumLineQty(lineItems, 'actualQty'),
        materialSummary: materialSummary(lineItems),
        rawIssueOrder: io,
        rawOutsourcingOrder: order,
      })
    }
  }
  return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

/** 外协订单详情：发料申请汇总行 */
export function listIssueApplicationsForOutsourcingOrder(order) {
  if (!order) return []
  return (order.issueOrders || []).map((io) => {
    const lineItems = io.lineItems || []
    return {
      id: io.id,
      issueOrderNo: io.issueOrderNo || '',
      outboundStatus: io.outboundStatus || '出库中',
      applyQty: sumLineQty(lineItems, 'applyQty'),
      actualQty: sumLineQty(lineItems, 'actualQty'),
      shipDate: io.shipDate || '',
      lineCount: lineItems.length,
      totalQty: sumLineQty(lineItems, 'applyQty'),
      creator: io.creator || '',
      createdAt: io.createdAt || '',
    }
  })
}

export function getOutsourcingIssueApplicationById(id) {
  if (!id) return null
  return listOutsourcingIssueApplications().find((r) => r.id === id) || null
}

/** 明细行文本是否包含关键字（忽略大小写；空关键字视为通过） */
function lineTextIncludes(line, fields, keyword) {
  const kw = String(keyword || '')
    .trim()
    .toLowerCase()
  if (!kw) return true
  return fields.some((key) =>
    String(line?.[key] || '')
      .toLowerCase()
      .includes(kw),
  )
}

/**
 * 发料申请列表筛选。
 * 产品名称/编号/规格/材质：至少一条明细同时满足已填条件。
 */
export function filterOutsourcingIssueApplications(list = [], filters = {}) {
  const productName = String(filters.productName || '').trim()
  const productCode = String(filters.productCode || '').trim()
  const specModel = String(filters.specModel || '').trim()
  const material = String(filters.material || '').trim()
  const hasLineFilter = Boolean(productName || productCode || specModel || material)

  return (list || []).filter((row) => {
    if (filters.issueOrderNo) {
      const kw = String(filters.issueOrderNo).trim().toLowerCase()
      if (
        kw &&
        !String(row.issueOrderNo || '')
          .toLowerCase()
          .includes(kw)
      )
        return false
    }
    if (filters.outboundOrderNo) {
      const kw = String(filters.outboundOrderNo).trim().toLowerCase()
      const no = String(row.outboundOrderNo || row.issueOrderNo || '')
        .toLowerCase()
      if (kw && !no.includes(kw)) return false
    }
    if (filters.outsourcingOrderNo) {
      const kw = String(filters.outsourcingOrderNo).trim().toLowerCase()
      if (
        kw &&
        !String(row.outsourcingOrderNo || '')
          .toLowerCase()
          .includes(kw)
      )
        return false
    }
    if (filters.supplier && row.supplier !== filters.supplier) return false
    if (filters.outboundStatus && row.outboundStatus !== filters.outboundStatus) return false
    if (filters.creator) {
      const kw = String(filters.creator).trim().toLowerCase()
      if (
        kw &&
        !String(row.creator || '')
          .toLowerCase()
          .includes(kw)
      )
        return false
    }
    if (filters.shipWarehouse && row.shipWarehouse !== filters.shipWarehouse) return false
    // 产品类条件：发料单下至少一条明细同时满足已填条件
    if (hasLineFilter) {
      const lines = row.lineItems || []
      const hit = lines.some(
        (line) =>
          lineTextIncludes(line, ['itemName', 'productName'], productName) &&
          lineTextIncludes(line, ['itemCode', 'productCode'], productCode) &&
          lineTextIncludes(line, ['specModel'], specModel) &&
          lineTextIncludes(line, ['material'], material),
      )
      if (!hit) return false
    }
    return true
  })
}

export function listOutsourcingIssueSuppliers() {
  const set = new Set()
  listOutsourcingIssueApplications().forEach((r) => {
    if (r.supplier) set.add(r.supplier)
  })
  return [...set].map((v) => ({ label: v, value: v }))
}

/** 发料单出库仓库筛选项 */
export function listOutsourcingIssueWarehouses() {
  const set = new Set()
  listOutsourcingIssueApplications().forEach((r) => {
    if (r.shipWarehouse) set.add(r.shipWarehouse)
  })
  return [...set].map((v) => ({ label: v, value: v }))
}
