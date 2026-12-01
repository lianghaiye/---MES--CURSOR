import { outboundState } from '@/store/outboundStore'
import { normalizeOutboundStatus, outboundStatusColor } from '@/mock/outboundOptions'
import { salesDeliveryStatusColor } from '@/utils/salesOrderStatus'

/** 合并展示里出库段的固定顺序：待出库 → 部分出库 → 已出库 */
const OUTBOUND_PARTS = ['待出库', '部分出库', '已出库']

/**
 * 出库单状态收成发货列上的三档。
 * 待申领人确认仍视为还没出完，并进「待出库」；已拒绝不进这列。
 */
function toDisplayOutboundPart(status) {
  const normalized = normalizeOutboundStatus(status)
  if (normalized === '待出库' || normalized === '待申领人确认') return '待出库'
  if (normalized === '部分出库') return '部分出库'
  if (normalized === '已出库') return '已出库'
  return ''
}

/** 本单发货申请上的发货单号，用来认出库单是不是这张销售订单带出来的 */
function deliveryCodesOf(order) {
  const codes = new Set()
  for (const app of order?.deliveryApplications || []) {
    if (app?.deliveryCode) codes.add(String(app.deliveryCode))
  }
  return codes
}

/** 只认销售出库，且单头或明细能对上这张销售订单 / 它的发货单 */
function outboundBelongsToSalesOrder(outbound, order) {
  if (!outbound || outbound.outboundType !== '销售出库' || !order) return false
  const orderNo = order.orderNo || ''
  const orderId = order.id || ''
  if (orderId && outbound.salesOrderId === orderId) return true
  if (orderNo && outbound.salesOrderNo === orderNo) return true
  const codes = deliveryCodesOf(order)
  if (outbound.linkedDeliveryCode && codes.has(String(outbound.linkedDeliveryCode))) return true
  if (outbound.sourceOrderNo && codes.has(String(outbound.sourceOrderNo))) return true
  return (outbound.lineItems || []).some(
    (line) =>
      (orderId && line?.salesOrderId === orderId) || (orderNo && line?.salesOrderNo === orderNo),
  )
}

/** 这张销售订单上同时存在的出库状态（去重、按固定顺序） */
export function listSalesOrderOutboundStatusParts(order) {
  const found = new Set()
  for (const outbound of outboundState.orders || []) {
    if (!outboundBelongsToSalesOrder(outbound, order)) continue
    const part = toDisplayOutboundPart(outbound.status)
    if (part) found.add(part)
  }
  return OUTBOUND_PARTS.filter((part) => found.has(part))
}

/**
 * 发货状态与出库状态合并后的展示段。
 * 未发货、已签收单独显示；一旦有发货申请或销售出库单，就进入
 * 部分发货/待出库/部分出库 或 已发货/待出库/已出库。
 * 多种出库状态同时存在时按 待出库、部分出库、已出库 依次接上。
 */
export function resolveSalesOrderFulfillmentParts(order) {
  const stored = order?.deliveryStatus || '未发货'
  if (stored === '已签收') return ['已签收']

  const outboundParts = listSalesOrderOutboundStatusParts(order)
  const hasShipment = outboundParts.length > 0 || (order?.deliveryApplications || []).length > 0
  // 还没申请发货、也没有销售出库单，保持「未发货」
  if (!hasShipment && (stored === '未发货' || !stored)) return ['未发货']

  // 已有发货动作时，订单头若仍是「未发货」（历史数据没回写），按部分发货展示
  const delivery = stored === '已发货' ? '已发货' : '部分发货'
  return outboundParts.length ? [delivery, ...outboundParts] : [delivery]
}

/** 导出、打印、纯文本处用斜杠拼成一串 */
export function formatSalesOrderFulfillmentStatus(order) {
  return resolveSalesOrderFulfillmentParts(order).join('/')
}

/** 发货段沿用发货状态色，出库段沿用出库状态色 */
export function salesFulfillmentPartColor(part) {
  if (OUTBOUND_PARTS.includes(part)) return outboundStatusColor(part)
  return salesDeliveryStatusColor(part)
}
