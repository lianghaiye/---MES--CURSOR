/**
 * 成品入库 · 工单完成门控
 * 功能参数「工单未完成不允许成品入库」开启后：
 * 关联工单须为「已完成」；快速入库未挂工单时不拦。
 */
import { isBlockFinishedInboundUntilWorkOrderComplete } from '@/store/functionParamStore'
import { findLinkedWorkOrder } from '@/utils/outboundWorkOrders'
import { normalizeWorkOrderStatusLabel } from '@/utils/workOrderStatus'

function pushWorkOrderRef(refs, seen, raw = {}) {
  const code = String(raw.code || raw.workOrderCode || raw.workOrderNo || '').trim()
  const id = String(raw.id || raw.workOrderId || '').trim()
  const key = id || code
  if (!key || seen.has(key)) return
  seen.add(key)
  refs.push({ id, code, workOrderId: id, workOrderCode: code })
}

/** 从申请单 / 入库单 / 提交载荷收集关联工单 */
export function collectFinishedInboundWorkOrderRefs(source = {}) {
  const refs = []
  const seen = new Set()
  ;(Array.isArray(source.workOrders) ? source.workOrders : []).forEach((row) =>
    pushWorkOrderRef(refs, seen, row),
  )
  pushWorkOrderRef(refs, seen, {
    id: source.workOrderId,
    code: source.workOrderCode,
  })
  const lines = Array.isArray(source.lines)
    ? source.lines
    : Array.isArray(source.lineItems)
      ? source.lineItems
      : []
  lines.forEach((line) => {
    pushWorkOrderRef(refs, seen, {
      id: line.sourceWorkOrderId || line.workOrderId,
      code: line.sourceWorkOrderCode || line.workOrderCode,
    })
  })
  if (!refs.length) {
    const sourceNo = String(source.sourceOrderNo || '').trim()
    const sourceType = String(source.sourceType || '')
    const looksLikeWorkOrderSource =
      sourceType.includes('工单') || sourceType === '成品检' || sourceType === '生产工单'
    if (sourceNo && !sourceNo.includes('、') && looksLikeWorkOrderSource) {
      pushWorkOrderRef(refs, seen, { code: sourceNo })
    }
  }
  return refs
}

export function isWorkOrderCompletedForInbound(workOrder) {
  return normalizeWorkOrderStatusLabel(workOrder?.status) === '已完成'
}

/**
 * @param {object} source 申请单、入库单或提交载荷
 * @returns {{ ok: boolean, message?: string }}
 */
export function evaluateFinishedInboundWorkOrderGate(source = {}) {
  if (!isBlockFinishedInboundUntilWorkOrderComplete()) return { ok: true }
  const inboundType = String(source.inboundType || '').trim()
  if (inboundType && inboundType !== '成品入库') return { ok: true }

  const refs = collectFinishedInboundWorkOrderRefs(source)
  if (!refs.length) return { ok: true }

  const problems = []
  refs.forEach((ref) => {
    const wo = findLinkedWorkOrder(ref)
    const label = ref.code || ref.id
    if (!wo) {
      problems.push(`工单 ${label} 不存在或未完成`)
      return
    }
    if (!isWorkOrderCompletedForInbound(wo)) {
      problems.push(
        `工单 ${wo.code || label} 未完成（当前${wo.status || '未完成'}），不允许成品入库`,
      )
    }
  })

  if (!problems.length) return { ok: true }
  return { ok: false, message: problems.join('；') }
}
