/**
 * 成品入库 · 成品检门控
 * 工单没有成品检、快速入库未挂工单：不阻断。
 * 已有成品检时：待质检/检验中、不通过且无可入库数量、入库数量超过合格+让步 → 按门控强度预警或阻断。
 */
import { getQcGatePolicyByBizScope } from '@/store/functionParamStore'
import { QC_TASK_RESULT } from '@/constants/qcTaskResult'
import { QC_TASK_STATUS, listQcTasks } from '@/store/qcTaskStore'
import { resolveInboundableQty } from '@/utils/qcTreatmentPlan'
import { collectFinishedInboundWorkOrderRefs } from '@/utils/finishedInboundWorkOrderGate'

const OPEN_STATUSES = new Set([QC_TASK_STATUS.PENDING, '检验中', '检测中'])

function pass(warnings = []) {
  return { ok: true, blocked: false, warnings, messages: [], message: warnings.join('；') }
}

function fail(messages) {
  const text = messages.join('；')
  return { ok: false, blocked: true, warnings: [], messages, message: text }
}

function taskWorkOrderKeys(task = {}) {
  return [task.workOrderNo, task.sourceDocNo, task.workOrderId]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
}

function taskMatchesWorkOrder(task, ref = {}) {
  const keys = new Set(taskWorkOrderKeys(task))
  const id = String(ref.id || ref.workOrderId || '').trim()
  const code = String(ref.code || ref.workOrderNo || ref.workOrderCode || '').trim()
  if (id && keys.has(id)) return true
  if (code && keys.has(code)) return true
  return false
}

function taskProductCodes(task = {}) {
  const codes = new Set()
  const header = String(task.itemCode || '').trim()
  if (header) codes.add(header)
  ;(task.lineItems || []).forEach((line) => {
    const code = String(line.itemCode || '').trim()
    if (code) codes.add(code)
  })
  return codes
}

function taskMatchesProduct(task, itemCode) {
  const code = String(itemCode || '').trim()
  if (!code) return true
  const codes = taskProductCodes(task)
  if (!codes.size) return true
  return codes.has(code)
}

function resolveLineInboundableQty(line = {}, task = {}) {
  const bucket = resolveInboundableQty(line)
  if (bucket > 0) return bucket
  const accept = Number(line.acceptInboundQty)
  if (Number.isFinite(accept) && accept > 0) return accept
  const result = line.lineQcResult || task.qcResult
  if (result === QC_TASK_RESULT.PASS) {
    return (
      Number(line.inspectQty) || Number(line.receiptQty) || Number(line.scheduleQty) || 0
    )
  }
  return 0
}

function resolveTaskInboundableQty(task, itemCode) {
  const lines = Array.isArray(task.lineItems) ? task.lineItems : []
  const code = String(itemCode || '').trim()
  const matched = code
    ? lines.filter((line) => String(line.itemCode || '').trim() === code)
    : lines
  const target = matched.length ? matched : lines
  if (!target.length) {
    return resolveLineInboundableQty(task, task)
  }
  return target.reduce((sum, line) => sum + resolveLineInboundableQty(line, task), 0)
}

function collectInboundUnits(source = {}, options = {}) {
  const refs = collectFinishedInboundWorkOrderRefs(source)
  if (!refs.length) return []

  const lineIds = Array.isArray(options.lineIds) ? new Set(options.lineIds) : null
  const rawLines = Array.isArray(source.lines)
    ? source.lines
    : Array.isArray(source.lineItems)
      ? source.lineItems
      : []
  const lines = rawLines.filter((line) => {
    if (lineIds && line.id && !lineIds.has(line.id)) return false
    const status = line.lineStatus || '待入库'
    if (options.pendingOnly && (status === '已入库' || status === '已拒绝')) return false
    return true
  })

  if (!lines.length) {
    return refs.map((ref) => ({
      workOrderId: ref.id,
      workOrderNo: ref.code,
      itemCode: '',
      itemName: '',
      qty: 0,
    }))
  }

  return lines.map((line) => {
    const lineWoCode = String(
      line.sourceWorkOrderCode || line.workOrderCode || line.sourceDocNo || '',
    ).trim()
    const lineWoId = String(line.sourceWorkOrderId || line.workOrderId || '').trim()
    const fallback = refs.length === 1 ? refs[0] : refs.find((ref) => ref.code === lineWoCode) || refs[0]
    return {
      workOrderId: lineWoId || fallback?.id || '',
      workOrderNo: lineWoCode || fallback?.code || '',
      itemCode: String(line.itemCode || '').trim(),
      itemName: String(line.itemName || '').trim(),
      qty: Number(line.qty) || 0,
    }
  })
}

function findFinishedQcTasks(unit) {
  return listQcTasks({ bizScope: '成品检' }).filter((task) => {
    if (task.qcStatus === QC_TASK_STATUS.CANCELLED) return false
    if (!taskMatchesWorkOrder(task, unit)) return false
    return taskMatchesProduct(task, unit.itemCode)
  })
}

function sumAlreadyInboundQty(unit, source = {}, options = {}) {
  // eslint-disable-next-line global-require
  const { inboundOrderState } = require('@/store/inboundOrderStore')
  const excludeOrderId = String(options.excludeOrderId || source.id || '').trim()
  const woNo = String(unit.workOrderNo || '').trim()
  const itemCode = String(unit.itemCode || '').trim()
  let sum = 0

  ;(inboundOrderState.orders || []).forEach((order) => {
    if (order.inboundType !== '成品入库') return
    const sameOrder = excludeOrderId && order.id === excludeOrderId
    const woHit =
      (order.workOrders || []).some((row) => {
        const code = String(row.workOrderNo || row.code || row.workOrderCode || '').trim()
        const id = String(row.workOrderId || row.id || '').trim()
        return (woNo && code === woNo) || (unit.workOrderId && id === unit.workOrderId)
      }) || String(order.sourceOrderNo || '').trim() === woNo
    if (!sameOrder && !woHit) return

    ;(order.lineItems || []).forEach((line) => {
      if ((line.lineStatus || '待入库') !== '已入库') return
      if (itemCode && String(line.itemCode || '').trim() !== itemCode) return
      const lineWo = String(
        line.sourceWorkOrderCode || line.workOrderCode || line.sourceDocNo || '',
      ).trim()
      if (woNo && lineWo && lineWo !== woNo && !sameOrder) return
      if (sameOrder && options.lineIds && options.lineIds.includes(line.id)) return
      sum += Number(line.qty) || 0
    })
  })
  return sum
}

function unitLabel(unit) {
  const wo = unit.workOrderNo || unit.workOrderId || '工单'
  const product = unit.itemName || unit.itemCode
  return product ? `工单 ${wo} / ${product}` : `工单 ${wo}`
}

/**
 * @param {object} source 申请单、入库单或提交载荷
 * @param {{ excludeOrderId?: string, lineIds?: string[], pendingOnly?: boolean }} [options]
 */
export function evaluateFinishedInboundQcGate(source = {}, options = {}) {
  const inboundType = String(source.inboundType || '').trim()
  if (inboundType && inboundType !== '成品入库') return pass()

  const units = collectInboundUnits(source, options)
  if (!units.length) return pass()

  const issues = []
  units.forEach((unit) => {
    if (!unit.workOrderNo && !unit.workOrderId) return
    const tasks = findFinishedQcTasks(unit)
    if (!tasks.length) return

    const open = tasks.filter((task) => OPEN_STATUSES.has(task.qcStatus))
    if (open.length) {
      issues.push(
        `${unitLabel(unit)} 成品检尚未完成（${open.map((t) => t.qcNo || t.id).join('、')}）`,
      )
      return
    }

    const completed = tasks.filter((task) => task.qcStatus === QC_TASK_STATUS.COMPLETED)
    if (!completed.length) return

    const inboundable = completed.reduce(
      (sum, task) => sum + resolveTaskInboundableQty(task, unit.itemCode),
      0,
    )
    if (!(inboundable > 0)) {
      issues.push(`${unitLabel(unit)} 成品检不通过且无可入库数量（合格数/让步合格数）`)
      return
    }

    const already = sumAlreadyInboundQty(unit, source, options)
    const requestQty = Number(unit.qty) || 0
    if (requestQty > 0 && already + requestQty - inboundable > 1e-9) {
      issues.push(
        `${unitLabel(unit)} 入库数量不得超过成品检合格+让步（可入 ${inboundable}，已入 ${already}，本次 ${requestQty}）`,
      )
    }
  })

  if (!issues.length) return pass()

  const hard = getQcGatePolicyByBizScope('成品检') === 'hard'
  if (hard) return fail(issues)
  return pass(issues)
}
