/** 收入侧回款挂接方式 */
export const PAYMENT_HANG_MODE = {
  CONTRACT: 'contract',
  SALES_ORDER: 'order',
  DELIVERY: 'delivery',
}

export const contractHangModeOptions = [
  { label: '挂合同', value: PAYMENT_HANG_MODE.CONTRACT },
  { label: '挂销售订单', value: PAYMENT_HANG_MODE.SALES_ORDER },
  { label: '挂发货单', value: PAYMENT_HANG_MODE.DELIVERY },
]

export const orderHangModeOptions = [
  { label: '挂订单', value: PAYMENT_HANG_MODE.SALES_ORDER },
  { label: '挂发货单', value: PAYMENT_HANG_MODE.DELIVERY },
]

export function formatJoinedNos(list) {
  const nos = (list || []).map((n) => String(n || '').trim()).filter(Boolean)
  return nos.length ? nos.join('、') : '—'
}

export function formatPaymentDeliveryNos(row) {
  const allocs = Array.isArray(row?.deliveryAllocs) ? row.deliveryAllocs : []
  return formatJoinedNos(allocs.map((a) => a?.deliveryCode))
}

export function formatInvoiceSalesOrderNos(row) {
  const nos = Array.isArray(row?.salesOrderNos) ? row.salesOrderNos : []
  if (nos.length) return formatJoinedNos(nos)
  return row?.salesOrderNo || '—'
}

export function formatInvoiceDeliveryNos(row) {
  const codes = Array.isArray(row?.deliveryCodes) ? row.deliveryCodes : []
  if (codes.length) return formatJoinedNos(codes)
  const allocs = Array.isArray(row?.deliveryAllocs) ? row.deliveryAllocs : []
  return formatJoinedNos(allocs.map((a) => a?.deliveryCode))
}

export function isPlanCleared(node) {
  if (!node) return false
  const unpaid = Number(node.unpaid)
  if (Number.isFinite(unpaid)) return unpaid <= 0 && (Number(node.paid) || 0) > 0
  const plan = Number(node.planAmount) || 0
  const paid = Number(node.paid) || 0
  return plan > 0 && paid + 0.001 >= plan
}
