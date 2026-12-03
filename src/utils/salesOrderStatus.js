/** 销售订单状态（与采购订单对齐；落库用，不含变更覆盖态） */
export const SALES_ORDER_STATUS = {
  DRAFT: '待提交',
  PENDING: '待审核',
  REJECTED: '已拒绝',
  IN_PROGRESS: '进行中',
  COMPLETED: '已完成',
  VOIDED: '已作废',
}

/**
 * 展示用覆盖态：叠到「单据状态」列，不写回 progressStatus(单据状态)
 * - 变更中：仅待审变更单（草稿不覆盖，仍显示进行中等落库态）
 * - 拒绝变更：最近一次变更已驳回且当前无待审
 */
export const SALES_ORDER_DISPLAY_STATUS = {
  CHANGE_IN_PROGRESS: '变更中',
  CHANGE_REJECTED: '拒绝变更',
}

export const SALES_ORDER_STATUS_OPTIONS = [
  SALES_ORDER_STATUS.DRAFT,
  SALES_ORDER_STATUS.PENDING,
  SALES_ORDER_STATUS.REJECTED,
  SALES_ORDER_STATUS.IN_PROGRESS,
  SALES_ORDER_DISPLAY_STATUS.CHANGE_IN_PROGRESS,
  SALES_ORDER_DISPLAY_STATUS.CHANGE_REJECTED,
  SALES_ORDER_STATUS.COMPLETED,
  SALES_ORDER_STATUS.VOIDED,
]

const LEGACY_STATUS_MAP = {
  未审: SALES_ORDER_STATUS.PENDING,
  已审: SALES_ORDER_STATUS.IN_PROGRESS,
  已终止: SALES_ORDER_STATUS.VOIDED,
}

/** 旧状态 → 新状态 */
export function normalizeSalesOrderProgressStatus(status) {
  if (!status) return SALES_ORDER_STATUS.DRAFT
  return LEGACY_STATUS_MAP[status] || status
}

export function salesOrderStatusColor(status) {
  const map = {
    待提交: 'default',
    待审核: 'warning',
    已拒绝: 'error',
    进行中: 'processing',
    变更中: 'warning',
    拒绝变更: 'error',
    变更已拒绝: 'error', // 兼容旧文案
    已完成: 'success',
    已作废: 'default',
  }
  // 展示覆盖态不走落库归一化，直接取色
  if (
    status === SALES_ORDER_DISPLAY_STATUS.CHANGE_IN_PROGRESS ||
    status === SALES_ORDER_DISPLAY_STATUS.CHANGE_REJECTED ||
    status === '变更已拒绝'
  ) {
    return map[status] || 'error'
  }
  return map[normalizeSalesOrderProgressStatus(status)] || 'default'
}

export function salesDeliveryStatusColor(status) {
  const map = {
    未发货: 'default',
    部分发货: 'processing',
    已发货: 'success',
    已签收: 'success',
  }
  return map[status] || 'default'
}

/** 已审核通过（进行中/已完成；兼容旧「已审」） */
export function isSalesOrderApproved(orderOrStatus) {
  const status = normalizeSalesOrderProgressStatus(
    typeof orderOrStatus === 'string' ? orderOrStatus : orderOrStatus?.progressStatus,
  )
  return (
    status === SALES_ORDER_STATUS.IN_PROGRESS ||
    status === SALES_ORDER_STATUS.COMPLETED ||
    status === '已审'
  )
}
