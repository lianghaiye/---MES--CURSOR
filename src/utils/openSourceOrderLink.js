/**
 * 来源单号 / 销售单号蓝链：跳转销售订单或工单；带模块权限钩子（本期恒通过）。
 */
import { message } from 'ant-design-vue'
import { findSalesOrderByOrderNo } from '@/store/salesOrderStore'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import { findPurchaseRequisitionByReqNo } from '@/store/purchaseRequisitionStore'

/** 模块 key → 提示用中文名 */
const MODULE_LABELS = {
  sales: '销售管理',
  production: '生产管理',
  procurement: '采购管理',
}

/**
 * 模块权限钩子。
 * 本期恒返回 true；后续接真权限时只改本函数（按用户菜单 / 角色判断）。
 * @param {string} moduleKey - 如 sales / production
 * @returns {boolean}
 */
export function canAccessSourceModule(moduleKey) {
  void moduleKey
  return true
}

/**
 * 取列表行展示用的来源单号（空串表示无值）。
 * @param {object} record
 * @returns {string}
 */
export function sourceOrderNoOf(record) {
  return String(record?.sourceOrderNo || record?.sourceWorkOrderNo || '').trim()
}

/**
 * 规范化可点击单号：去空白，占位符「—」视为空。
 * @param {string} orderNo
 * @returns {string}
 */
function normalizeClickableNo(orderNo) {
  const no = String(orderNo || '').trim()
  if (!no || no === '—') return ''
  return no
}

/**
 * 拆分多单号字符串（逗号 / 顿号 / 中文逗号）。
 * @param {string} value
 * @returns {string[]}
 */
export function splitDocNos(value) {
  return String(value || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 打开采购申请详情（采购申请单号 / 来源单号蓝链）。
 * @returns {'ok'|'denied'|'empty'|'not_found'}
 */
export function openPurchaseRequisitionByNo({ orderNo, openTab, router }) {
  const no = normalizeClickableNo(orderNo)
  if (!no) return 'empty'

  const req = findPurchaseRequisitionByReqNo(no)
  if (!req) {
    message.info('未找到关联采购申请单')
    return 'not_found'
  }
  if (!canAccessSourceModule('procurement')) {
    message.warning(`暂无「${MODULE_LABELS.procurement}」模块权限，请联系管理员`)
    return 'denied'
  }
  const path = `/procurement/purchase-req/${req.id}`
  openTab(path, `采购申请 ${no}`)
  router.push({ name: 'procurement-purchase-req-detail', params: { id: req.id } })
  return 'ok'
}

/**
 * 打开销售订单详情（销售单号蓝链专用）。
 * @returns {'ok'|'denied'|'empty'|'not_found'}
 */
export function openSalesOrderByNo({ orderNo, openTab, router }) {
  const no = normalizeClickableNo(orderNo)
  if (!no) return 'empty'

  const salesOrder = findSalesOrderByOrderNo(no)
  if (!salesOrder) {
    message.info('未找到关联销售订单')
    return 'not_found'
  }
  if (!canAccessSourceModule('sales')) {
    message.warning(`暂无「${MODULE_LABELS.sales}」模块权限，请联系管理员`)
    return 'denied'
  }
  const path = `/sales/orders/${salesOrder.id}`
  openTab(path, `销售订单 ${no}`)
  router.push(path)
  return 'ok'
}

/**
 * 按来源单号识别并打开目标单据。
 * 优先销售订单详情，其次生产/总装工单列表（带 code 定位）。
 *
 * @param {object} options
 * @param {string} options.orderNo - 来源单号
 * @param {(path: string, title: string) => void} options.openTab
 * @param {import('vue-router').Router} options.router
 * @returns {'ok'|'denied'|'empty'|'not_found'}
 */
export function openSourceOrderByNo({ orderNo, openTab, router }) {
  const no = normalizeClickableNo(orderNo)
  if (!no) return 'empty'

  // 1) 销售订单：按单号命中则进详情（不在此处 toast，由本函数统一「未找到」文案）
  const salesOrder = findSalesOrderByOrderNo(no)
  if (salesOrder) {
    if (!canAccessSourceModule('sales')) {
      message.warning(`暂无「${MODULE_LABELS.sales}」模块权限，请联系管理员`)
      return 'denied'
    }
    const path = `/sales/orders/${salesOrder.id}`
    openTab(path, `销售订单 ${no}`)
    router.push(path)
    return 'ok'
  }

  // 2) 工单：总装优先于生产（与领料列表一致）
  const inAssembly = assemblyWorkOrderState.orders.some((o) => o.code === no)
  const inProduction = workOrderState.orders.some((o) => o.code === no)
  if (inAssembly || inProduction) {
    if (!canAccessSourceModule('production')) {
      message.warning(`暂无「${MODULE_LABELS.production}」模块权限，请联系管理员`)
      return 'denied'
    }
    const basePath = inAssembly ? '/production/assembly-work-orders' : '/production/work-orders'
    openTab(`${basePath}?code=${encodeURIComponent(no)}`, `工单 ${no}`)
    router.push({ path: basePath, query: { code: no } })
    return 'ok'
  }

  message.info('未找到关联单据')
  return 'not_found'
}
