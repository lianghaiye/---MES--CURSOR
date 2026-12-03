import { formatNumber } from '@/utils/numberFormat'
import dayjs from 'dayjs'
import { findLinkedSalesOutbound, sumOutboundLineQty } from '@/utils/deliveryOutbound'
import { sumSelectedShipQty } from '@/utils/shipEbom'

export const DELIVERY_STATUS_OPTIONS = ['待发货', '待出库', '已发货', '已收货']

export function hasReturnReceipts(row) {
  return Array.isArray(row?.returnReceipts) && row.returnReceipts.length > 0
}
/** 申请发货数量 */
export function calcApplyShipQty(application) {
  if (!application) return 0
  const whole = (application.lineItems || []).reduce((s, l) => s + (Number(l.shipQty) || 0), 0)
  const scatter = (application.scatterShipments || []).reduce(
    (s, ship) => s + sumSelectedShipQty(ship),
    0,
  )
  return whole + scatter
}

/** 发货总金额（不含税） */
export function calcDeliveryAmountExTax(application) {
  if (!application) return 0
  const sumRows = (rows = []) => rows.reduce((s, l) => s + (Number(l.deliveryAmountExTax) || 0), 0)
  const whole = sumRows(application.lineItems)
  const scatter = sumRows(application.scatterShipments)
  return Math.round((whole + scatter) * 100) / 100
}

/** 发货总额（含税） */
export function calcDeliveryAmountInTax(application) {
  if (!application) return 0
  const sumRows = (rows = []) =>
    rows.reduce((s, l) => {
      const explicit = Number(l.deliveryAmountInTax)
      if (Number.isFinite(explicit)) return s + explicit
      const qty = Number(l.shipQty) || 0
      const price = Number(l.unitPriceInTax) || 0
      if (qty > 0 && price > 0) return s + Math.round(qty * price * 100) / 100
      return s
    }, 0)
  return (
    Math.round((sumRows(application.lineItems) + sumRows(application.scatterShipments)) * 100) / 100
  )
}

/** 发货重量：明细行 shipWeight 优先，否则按件重 × 数量 */
export function calcShipWeight(application) {
  if (!application) return 0
  const whole = (application.lineItems || []).reduce((s, l) => {
    const explicit = Number(l.shipWeight)
    if (Number.isFinite(explicit) && explicit > 0) {
      return s + explicit
    }
    const w = Number(l.itemWeightKg) || 0
    const q = Number(l.shipQty) || 0
    return s + w * q
  }, 0)
  return Math.round(whole * 10000) / 10000
}

/** 实际出库数量（1:1 关联销售出库单，已出库时按明细汇总） */
export function calcActualOutboundQty(deliveryRow) {
  if (!deliveryRow) return 0
  const ob = findLinkedSalesOutbound(deliveryRow)
  if (!ob || ob.status !== '已出库') return Number(deliveryRow.actualOutboundQty) || 0
  return sumOutboundLineQty(ob)
}

export function resolveDeliveryOrderStatus(row) {
  if (row.deliveryStatus === '已收货' || hasReturnReceipts(row)) return '已收货'
  if (row.deliveryStatus === '已发货') return '已发货'
  const ob = findLinkedSalesOutbound(row)
  if (ob?.status === '已出库') return '已发货'
  if (row.applyOutbound && ob) return '待出库'
  return '待发货'
}

export function deliveryStatusColor(status) {
  const map = {
    待发货: 'default',
    待出库: 'processing',
    已发货: 'success',
    已收货: 'cyan',
    已出库: 'success',
    已提交: 'processing',
    部分发货: 'warning',
    已发完: 'success',
  }
  return map[status] || 'default'
}

/** 实际出库数量展示为整数 */
export function formatOutboundQtyInt(val) {
  const n = Number(val)
  if (Number.isNaN(n)) return '0'
  return String(Math.round(n))
}

/** 发货重量：有小数显示有效小数位（最多4位），无小数只显示整数 */
export function formatShipWeight(val) {
  return formatNumber(val, 4, { empty: '0' })
}

export function formatAmountExTax(val) {
  const n = Number(val) || 0
  return n.toFixed(2)
}

/** 将销售订单上的发货申请转为发货单列表行 */
export function mapApplicationToDeliveryOrder(application, salesOrder) {
  const applyShipQty = calcApplyShipQty(application)
  const totalAmountExTax = calcDeliveryAmountExTax(application)
  const totalAmountInTax = calcDeliveryAmountInTax(application)
  const shipWeight = application.shipWeight ?? calcShipWeight(application)
  const deliveryCode = application.deliveryCode || ''
  const salesOrderNo = salesOrder?.orderNo || application.salesOrderNo || ''

  const row = {
    id: application.id || `do-${Date.now()}`,
    deliveryCode,
    salesOrderId: salesOrder?.id || application.salesOrderId || '',
    sourceOrderNo: salesOrderNo,
    salesOrderNo,
    customerName: application.customerName || salesOrder?.customerName || '',
    salesperson: salesOrder?.salesperson || application.salesperson || '',
    documentDate: (
      application.deliveryDate ||
      application.createdAt ||
      dayjs().format('YYYY-MM-DD')
    ).slice(0, 10),
    applyShipQty,
    outboundOrderId: '',
    shipWeight,
    totalAmountInTax,
    totalAmountExTax,
    shipmentMethod: application.shipmentMethod || '',
    logisticsNo: application.logisticsNo || '',
    freightAmount: Number(application.freightAmount) || 0,
    returnReceipts: Array.isArray(application.returnReceipts) ? application.returnReceipts : [],
    operationLogs: Array.isArray(application.operationLogs) ? [...application.operationLogs] : [],
    receivedAt: application.receivedAt || '',
    contactPerson: application.contactPerson || salesOrder?.contactPerson || '',
    contactPhone: application.contactPhone || salesOrder?.contactPhone || '',
    deliveryAddress: application.deliveryAddress || '',
    driverName: application.driverName || '',
    driverPhone: application.driverPhone || '',
    plateNo: application.plateNo || '',
    applyOutbound: Boolean(application.applyOutbound),
    outboundWarehouse: application.outboundWarehouse || '',
    deliveryStatus: application.status || '待发货',
    remark: application.remark || '',
    creator: application.creator || salesOrder?.creator || salesOrder?.salesperson || 'admin1',
    createdAt: application.createdAt || dayjs().format('YYYY-MM-DD HH:mm'),
    operator:
      application.operator ||
      application.updater ||
      application.creator ||
      salesOrder?.salesperson ||
      'admin1',
    operatedAt:
      application.operatedAt ||
      application.updatedAt ||
      application.createdAt ||
      dayjs().format('YYYY-MM-DD HH:mm'),
    lineItems: application.lineItems || [],
    scatterShipments: application.scatterShipments || [],
    shipAttachments: application.shipAttachments || [],
    deliveryType: application.deliveryType || '',
    deliveryKind: application.deliveryKind || 'normal',
    accessoryReshipReason: application.accessoryReshipReason || '',
    rawApplication: application,
  }
  row.actualOutboundQty = calcActualOutboundQty(row)
  const linked = findLinkedSalesOutbound(row)
  if (linked) row.outboundOrderId = linked.id
  row.deliveryStatus = resolveDeliveryOrderStatus(row)
  return row
}

/** 发货单下整机行 + 散件行是否命中产品类筛选（任一明细满足已填条件） */
function deliveryOrderMatchesProductFilters(order, filters = {}) {
  const productName = String(filters.productName || '').trim().toLowerCase()
  const productCode = String(filters.productCode || '').trim().toLowerCase()
  const specModel = String(filters.specModel || '').trim().toLowerCase()
  const material = String(filters.material || '').trim().toLowerCase()
  if (!productName && !productCode && !specModel && !material) return true

  const hitLine = (line) => {
    if (!line) return false
    if (productName && !String(line.productName || line.itemName || '').toLowerCase().includes(productName)) {
      return false
    }
    if (
      productCode &&
      !String(line.productCode || line.itemCode || '').toLowerCase().includes(productCode)
    ) {
      return false
    }
    if (specModel && !String(line.specModel || '').toLowerCase().includes(specModel)) return false
    if (material && !String(line.material || '').toLowerCase().includes(material)) return false
    return true
  }

  const lines = Array.isArray(order?.lineItems) ? order.lineItems : []
  if (lines.some(hitLine)) return true
  const scatter = Array.isArray(order?.scatterShipments) ? order.scatterShipments : []
  return scatter.some(hitLine)
}

export function filterDeliveryOrders(list, filters = {}) {
  return (list || []).filter((row) => {
    if (filters.deliveryCode && !row.deliveryCode?.includes(filters.deliveryCode)) return false
    if (filters.sourceOrderNo && !row.sourceOrderNo?.includes(filters.sourceOrderNo)) return false
    if (filters.customerName && row.customerName !== filters.customerName) return false
    if (filters.salesperson && row.salesperson !== filters.salesperson) return false
    if (filters.deliveryStatus && row.deliveryStatus !== filters.deliveryStatus) return false
    if (filters.documentDateRange?.length === 2) {
      const d = row.documentDate || ''
      if (d < filters.documentDateRange[0] || d > filters.documentDateRange[1]) return false
    }
    // 产品四条件：任一明细命中且已填项全部满足
    if (!deliveryOrderMatchesProductFilters(row, filters)) return false
    return true
  })
}

/**
 * 发货管理「明细视图」：按整机行 + 散件行拆成一行一物料；头字段冗余便于合并单元格。
 * 无明细时仍占一行（物料字段为 —），对齐销售订单明细视图。
 * @param {object[]} orders 筛选后的发货单
 * @returns {object[]}
 */
export function flattenDeliveryOrderDetailRows(orders = []) {
  const rows = []
  ;(orders || []).forEach((order) => {
    const base = {
      delivery: order,
      deliveryId: order.id,
      deliveryCode: order.deliveryCode || '',
      deliveryStatus: order.deliveryStatus || '',
      sourceOrderNo: order.sourceOrderNo || order.salesOrderNo || '',
      customerName: order.customerName || '',
      salesperson: order.salesperson || '',
      applyShipQty: order.applyShipQty,
      actualOutboundQty: order.actualOutboundQty,
      totalShipWeight: order.shipWeight,
      totalAmountInTax: order.totalAmountInTax,
      totalAmountExTax: order.totalAmountExTax,
      shipmentMethod: order.shipmentMethod || '',
      logisticsNo: order.logisticsNo || '',
      freightAmount: order.freightAmount,
      contactPerson: order.contactPerson || '',
      contactPhone: order.contactPhone || '',
      deliveryAddress: order.deliveryAddress || '',
      driverName: order.driverName || '',
      driverPhone: order.driverPhone || '',
      plateNo: order.plateNo || '',
      creator: order.creator || '',
      createdAt: order.createdAt || '',
      operator: order.operator || '',
      operatedAt: order.operatedAt || '',
    }

    const lineItems = Array.isArray(order.lineItems) ? order.lineItems : []
    const scatter = Array.isArray(order.scatterShipments) ? order.scatterShipments : []

    if (!lineItems.length && !scatter.length) {
      rows.push({
        ...base,
        rowKey: `${order.id}__empty`,
        lineKind: 'empty',
        productName: '—',
        productCode: '—',
        specModel: '—',
        material: '—',
        deliveryMode: '—',
        unit: '—',
        shipWarehouse: '—',
        lineShipQty: null,
        lineShipWeight: null,
        lineAmountInTax: null,
        lineAmountExTax: null,
      })
      return
    }

    lineItems.forEach((line, idx) => {
      rows.push({
        ...base,
        rowKey: `${order.id}__line__${line.id || idx}`,
        lineKind: 'whole',
        productName: line.productName || line.itemName || '—',
        productCode: line.productCode || line.itemCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        deliveryMode: line.deliveryMode || '整件',
        unit: line.unit || '',
        shipWarehouse: line.shipWarehouse || order.outboundWarehouse || '—',
        lineShipQty: Number(line.shipQty) || 0,
        lineShipWeight: Number(line.shipWeight) || 0,
        lineAmountInTax: Number(line.deliveryAmountInTax) || 0,
        lineAmountExTax: Number(line.deliveryAmountExTax) || 0,
      })
    })

    scatter.forEach((ship, idx) => {
      const sets = Number(ship.shipSets) || 0
      const qty = sumSelectedShipQty(ship)
      rows.push({
        ...base,
        rowKey: `${order.id}__scatter__${ship.id || ship.salesLineId || idx}`,
        lineKind: 'scatter',
        productName: ship.productName || ship.itemName || '—',
        productCode: ship.productCode || ship.itemCode || '—',
        specModel: ship.specModel || '—',
        material: ship.material || '—',
        deliveryMode: '散件',
        unit: ship.unit || '',
        shipWarehouse: ship.shipWarehouse || order.outboundWarehouse || '—',
        // 散件：数量展示优先套数，无套数则用勾选物料合计数量
        lineShipQty: sets > 0 ? sets : qty,
        lineShipWeight: Number(ship.shipWeight) || 0,
        lineAmountInTax: Number(ship.deliveryAmountInTax) || 0,
        lineAmountExTax: Number(ship.deliveryAmountExTax) || 0,
      })
    })
  })
  return rows
}
