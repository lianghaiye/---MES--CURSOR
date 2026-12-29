/**
 * 采购订单行级收货/入库占用（对齐销售「已申请发货」逻辑）
 * 两条路径共用采购数量池：
 * - 先收货再入库 / 质检后入库
 * - 直接入库
 *
 * 进度格式：已入库 / 待入占用 / 采购数量
 * - 已入库 = 已确认入库数量
 * - 待入占用 = 收货单未结清占用 + 未确认入库单占用
 *   （收货 openOccupy 已扣除挂在该收货下的未确认入库量，避免双计）
 *
 * 注意：不顶层 import inboundOrderStore，避免与 purchaseOrderStore 循环依赖导致 TDZ。
 */
import { purchaseReceiptState } from '@/store/purchaseReceiptStore'
import { calcReceiptLineOpenOccupyQty } from '@/utils/purchaseReceiptSettle'
import { formatNumber } from '@/utils/numberFormat'

function getInboundOrders() {
  // eslint-disable-next-line global-require
  const { inboundOrderState } = require('@/store/inboundOrderStore')
  return inboundOrderState?.orders || []
}

function lineIdMatches(row, lineId) {
  return row.poLineId === lineId || row.id === lineId
}

function isActiveInboundOrder(order) {
  if (!order) return false
  const status = order.status || ''
  return status !== '已作废' && status !== '已取消'
}

function isConfirmedInboundOrder(order) {
  return order?.status === '已完成' || order?.status === '已入库' || order?.status === '已确认'
}

/** 整单已确认，或该明细已单独确认入库 */
function isInboundLineConfirmed(order, line) {
  if ((line?.lineStatus || '') === '已拒绝') return false
  if ((line?.lineStatus || '') === '已入库') return true
  return isConfirmedInboundOrder(order)
}

function isPendingInboundOrder(order) {
  if (!isActiveInboundOrder(order) || isConfirmedInboundOrder(order)) return false
  const status = order.status || ''
  // 待处理会映射为待入库；部分入库表示入库单行尚未全部确认
  return (
    status === '待入库' ||
    status === '待处理' ||
    status === '部分入库' ||
    status === '入库中'
  )
}

function isActivePurchaseReceipt(receipt) {
  if (!receipt) return false
  const status = receipt.receiptStatus || ''
  return status !== '已作废' && status !== '作废' && status !== '已取消'
}

function listInboundOrdersForPo(po) {
  if (!po) return []
  return getInboundOrders().filter(
    (o) =>
      isActiveInboundOrder(o) && (o.purchaseOrderId === po.id || o.sourceOrderNo === po.orderNo),
  )
}

function listPurchaseReceiptsForPo(po) {
  if (!po) return []
  return (purchaseReceiptState.receipts || []).filter(
    (r) =>
      isActivePurchaseReceipt(r) &&
      (r.purchaseOrderId === po.id || r.purchaseOrderNo === po.orderNo),
  )
}

function hasUnfinishedPoInbound(po) {
  return listInboundOrdersForPo(po).some((order) => isPendingInboundOrder(order))
}

/**
 * 有效收货数量：未作废收货单明细（收货数 − 已释放）。
 * 作废、终结/质检释放后的未保留量不计入，避免关单后仍显示已收货。
 */
export function calcPoLineReceiptQty(po, line) {
  if (!line) return 0
  const lineId = line.id
  let total = 0
  listPurchaseReceiptsForPo(po).forEach((receipt) => {
    ;(receipt.lineItems || []).forEach((li) => {
      if (!lineIdMatches(li, lineId)) return
      const receiptQty = Number(li.receiptQty) || 0
      const released = Number(li.releasedQty) || 0
      total += Math.max(0, receiptQty - released)
    })
  })
  return total
}

/** 关闭不可入数量 B：质检退货 + 已完成未入库退货 */
function calcPoLineClosedQty(po, line) {
  let closed = 0
  try {
    // eslint-disable-next-line global-require
    const { calcPoLineQcReturnQty } = require('@/utils/purchaseOrderQc')
    closed += calcPoLineQcReturnQty(po, line) || 0
  } catch {
    /* ignore */
  }
  try {
    // eslint-disable-next-line global-require
    const { calcPoLineCompletedReturnQty } = require('@/utils/orderReturnLines')
    closed += calcPoLineCompletedReturnQty(po, line) || 0
  } catch {
    /* ignore */
  }
  return closed
}

function lineInboundMetrics(po, line) {
  const purchaseQty = Number(line?.purchaseQty) || 0
  const received = calcPoLineReceivedQty(po, line)
  const closedQty = calcPoLineClosedQty(po, line)
  const receiptQty = calcPoLineReceiptQty(po, line)
  return {
    purchaseQty,
    received,
    closedQty,
    receiptQty,
    closed: purchaseQty > 0 && received + closedQty >= purchaseQty - 1e-9,
  }
}

/**
 * 收货单对待入池的占用（已完成收货单=0；已入库/已释放部分不占）
 */
export function calcPoLineAppliedReceiptQty(po, line) {
  if (!line) return 0
  const lineId = line.id
  let total = 0
  listPurchaseReceiptsForPo(po).forEach((receipt) => {
    ;(receipt.lineItems || []).forEach((li) => {
      if (!lineIdMatches(li, lineId)) return
      total += calcReceiptLineOpenOccupyQty(receipt, li)
    })
  })
  return total
}

/** @deprecated 兼容旧名：现为未确认入库单占用 */
export function calcPoLineAppliedInboundQty(po, line) {
  return calcPoLinePendingInboundQty(po, line)
}

/** 未确认入库单占用数量 */
export function calcPoLinePendingInboundQty(po, line) {
  if (!line) return 0
  const lineId = line.id
  let total = 0
  listInboundOrdersForPo(po).forEach((order) => {
    if (!isPendingInboundOrder(order)) return
    ;(order.lineItems || []).forEach((li) => {
      if (!lineIdMatches(li, lineId)) return
      if ((li.lineStatus || '待入库') === '已入库' || (li.lineStatus || '') === '已拒绝') return
      total += Number(li.qty) || 0
    })
  })
  return total
}

/**
 * 待入占用 = 收货未结清占用 + 未确认入库单占用
 */
export function calcPoLineAppliedOccupyQty(po, line) {
  return calcPoLineAppliedReceiptQty(po, line) + calcPoLinePendingInboundQty(po, line)
}

/** 已确认入库数量（未扣退货；毛入库） */
export function calcPoLineGrossReceivedQty(po, line) {
  if (!line) return 0
  const fromField = Number(line.receivedQty) || 0
  let fromOrders = 0
  listInboundOrdersForPo(po).forEach((order) => {
    ;(order.lineItems || []).forEach((li) => {
      if (!lineIdMatches(li, line.id)) return
      if (!isInboundLineConfirmed(order, li)) return
      fromOrders += Number(li.qty) || 0
    })
  })
  return Math.max(fromField, fromOrders)
}

/** 已确认入库数量（已扣已完成入库退货） */
export function calcPoLineReceivedQty(po, line) {
  if (!line) return 0
  const raw = calcPoLineGrossReceivedQty(po, line)
  try {
    // eslint-disable-next-line global-require
    const { calcPoLineCompletedInboundReturnQty } = require('@/utils/orderReturnLines')
    return Math.max(0, raw - (calcPoLineCompletedInboundReturnQty(po, line) || 0))
  } catch {
    return raw
  }
}

/**
 * 采购行入库时填写的结算数量合计（有效入库单明细 settleQty 之和）
 */
export function calcPoLineInboundSettleQty(po, line) {
  if (!po || !line) return 0
  let total = 0
  listInboundOrdersForPo(po).forEach((order) => {
    ;(order.lineItems || []).forEach((li) => {
      if (!lineIdMatches(li, line.id)) return
      total += Number(li.settleQty) || 0
    })
  })
  return total
}

/** 结算数量展示用单位：优先入库明细 settleUnit，否则采购行 settleUnit */
export function resolvePoLineSettleUnit(po, line) {
  if (!po || !line) return String(line?.settleUnit || '').trim()
  for (const order of listInboundOrdersForPo(po)) {
    for (const li of order.lineItems || []) {
      if (!lineIdMatches(li, line.id)) continue
      const u = String(li.settleUnit || '').trim()
      if (u) return u
    }
  }
  return String(line.settleUnit || '').trim()
}

/** 剩余可收货 / 可申请入库数量 */
export function calcPoLineRemainInboundQty(po, line) {
  if (line?.cancelled) return 0
  const purchaseQty = Number(line?.purchaseQty) || 0
  const applied = calcPoLineAppliedOccupyQty(po, line)
  const received = calcPoLineReceivedQty(po, line)
  let uninboundReturn = 0
  try {
    // eslint-disable-next-line global-require
    const { calcPoLineUninboundReturnQty } = require('@/utils/orderReturnLines')
    uninboundReturn = calcPoLineUninboundReturnQty(po, line) || 0
  } catch {
    uninboundReturn = 0
  }
  // applied 已不含已确认入库；未入库退货扣待收
  return Math.max(0, purchaseQty - (applied + received + uninboundReturn))
}

/** 明细是否已占满（置灰，不可再收货/入库） */
export function isPoLineOccupyFull(po, line) {
  return calcPoLineRemainInboundQty(po, line) <= 1e-9
}

/**
 * 明细是否已生成过收货单或入库单（有效单据任一明细命中即 true）
 * 用于订单变更「取消行」门控：有下游单据则不可取消
 */
export function poLineHasReceiptOrInboundDoc(po, line) {
  if (!po || !line) return false
  const lineId = line.id
  if (!lineId) return false
  for (const receipt of listPurchaseReceiptsForPo(po)) {
    for (const li of receipt.lineItems || []) {
      if (lineIdMatches(li, lineId)) return true
    }
  }
  for (const order of listInboundOrdersForPo(po)) {
    for (const li of order.lineItems || []) {
      if (lineIdMatches(li, lineId)) return true
    }
  }
  return false
}

/**
 * 明细入库状态（与整单同一优先级，按本行数量判定）
 * 入库中 > 已退货 > 已入库 > 部分入库 > 已收货 > 部分收货 > 待入库
 */
export function calcPoLineInboundStatus(po, line) {
  if (line?.cancelled) return '已入库'
  const metrics = lineInboundMetrics(po, line)
  if (metrics.purchaseQty <= 0) return '待入库'
  if (calcPoLinePendingInboundQty(po, line) > 1e-9) return '入库中'
  if (metrics.closed && metrics.received <= 1e-9) return '已退货'
  if (metrics.closed && metrics.received > 1e-9) return '已入库'
  if (metrics.received > 1e-9) return '部分入库'
  if (metrics.receiptQty >= metrics.purchaseQty - 1e-9) return '已收货'
  if (metrics.receiptQty > 1e-9) return '部分收货'
  return '待入库'
}

/** 整单入库状态 */
export function calcPoHeaderInboundStatus(po) {
  const lines = (po?.lineItems || []).filter((l) => !l.cancelled)
  if (!lines.length) return '已入库'
  if (hasUnfinishedPoInbound(po)) return '入库中'
  const metrics = lines.map((line) => lineInboundMetrics(po, line))
  const allClosed = metrics.every((m) => m.closed)
  const sumReceived = metrics.reduce((s, m) => s + m.received, 0)
  if (allClosed && sumReceived <= 1e-9) return '已退货'
  if (allClosed && sumReceived > 1e-9) return '已入库'
  if (sumReceived > 1e-9) return '部分入库'
  const allReceived = metrics.every(
    (m) => m.purchaseQty > 0 && m.receiptQty >= m.purchaseQty - 1e-9,
  )
  if (allReceived) return '已收货'
  if (metrics.some((m) => m.receiptQty > 1e-9)) return '部分收货'
  return '待入库'
}

/**
 * 明细入账状态（对账口径，优先行上已存值）
 * 未入账 | 入账待确认 | 已入账
 * @deprecated 入库完成≠入账；请用对账单回写的 line.accountStatus
 */
export function calcPoLineAccountStatus(po, line) {
  if (line?.accountStatus) return line.accountStatus
  return '未入账'
}

/**
 * 整单入账状态：由明细 accountStatus 汇总
 */
export function calcPoHeaderAccountStatus(po) {
  const lines = (po?.lineItems || []).filter((l) => !l.cancelled)
  if (!lines.length) return '未入账'
  const statuses = lines.map((l) => l.accountStatus || '未入账')
  if (statuses.every((s) => s === '已入账')) return '已入账'
  if (statuses.every((s) => s === '未入账')) return '未入账'
  if (statuses.every((s) => s === '入账待确认')) return '入账待确认'
  return '部分入账'
}

export function poLineAccountStatusColor(status) {
  const map = {
    未入账: 'default',
    入账待确认: 'warning',
    已入账: 'success',
    部分入账: 'processing',
  }
  return map[status] || 'default'
}

/** 入库进度：已入库 / 待入占用 / 采购数量 */
export function formatInboundProgress(receivedQty, appliedQty, purchaseQty) {
  return `${formatNumber(receivedQty, 4, { empty: '-' })} / ${formatNumber(appliedQty, 4, { empty: '-' })} / ${formatNumber(purchaseQty, 4, { empty: '-' })}`
}

export const INBOUND_PROGRESS_TOOLTIP =
  '格式：已入库数量 / 待入占用（收货未结清+未确认入库单） / 采购数量'

export function poLineInboundStatusColor(status) {
  const map = {
    待入库: 'default',
    部分收货: 'gold',
    已收货: 'orange',
    入库中: 'processing',
    部分入库: 'warning',
    已入库: 'success',
    已退货: 'error',
  }
  return map[status] || 'default'
}
