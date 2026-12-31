/**
 * 工单用料核对表
 * 计划金额：优先取完整批次金额；没有批次金额时，再用计划用量 × 标准单价(不含税)
 * 实际：已确认完工扣减 + 下料实耗 × 领料出库批次 unitCost
 * 余料：已领 − 已确认退料 − 已耗，仍留在现场未退回的数量
 */
import dayjs from 'dayjs'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import { outboundState } from '@/store/outboundStore'
import { materialRequisitionState } from '@/store/materialRequisitionStore'
import { cutSettleState } from '@/store/cutSettleStore'
import { materialInfoState } from '@/store/materialInfoStore'
import { getBatchById } from '@/store/stockBatchStore'
import { listMaterialReturns, MATERIAL_RETURN_AUDIT } from '@/store/materialReturnStore'
import { MATERIAL_DEDUCT_STATUS } from '@/mock/materialRequisitionRecords'
import { getMaterialCostAdjust } from '@/store/workOrderMaterialCostAdjustStore'

export const RECONCILE_STATUS = {
  OPEN: '系统核对中',
  DONE: '系统核对完成',
}

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function round3(v) {
  return Math.round(num(v) * 1000) / 1000
}

function money(v) {
  return Math.round(num(v) * 100) / 100
}

function includesKw(hay, kw) {
  const q = String(kw || '')
    .trim()
    .toLowerCase()
  if (!q) return true
  return String(hay || '')
    .toLowerCase()
    .includes(q)
}

function woCode(wo) {
  return String(wo?.code || wo?.workOrderNo || '').trim()
}

function woPlanDates(wo) {
  const start = String(wo?.planStartDate || wo?.planDateRange?.[0] || '').trim()
  const end = String(wo?.planEndDate || wo?.planDateRange?.[1] || '').trim()
  return { start, end }
}

function planDateText(wo) {
  const { start, end } = woPlanDates(wo)
  if (start && end) return `${start} ~ ${end}`
  if (start) return start
  if (end) return end
  return '—'
}

function dateInRange(dateText, range) {
  if (!dateText) return false
  const d = dayjs(dateText)
  if (!d.isValid()) return false
  return !d.isBefore(dayjs(range[0]).startOf('day')) && !d.isAfter(dayjs(range[1]).endOf('day'))
}

function planOverlaps(wo, range) {
  if (!range?.[0] || !range?.[1]) return true
  const { start, end } = woPlanDates(wo)
  const from = start || end
  const to = end || start
  if (!from) return dateInRange(wo?.createdAt, range)
  const woStart = dayjs(from).startOf('day')
  const woEnd = dayjs(to).endOf('day')
  if (!woStart.isValid() || !woEnd.isValid()) return false
  return (
    !woEnd.isBefore(dayjs(range[0]).startOf('day')) &&
    !woStart.isAfter(dayjs(range[1]).endOf('day'))
  )
}

function doneQtyOf(wo) {
  return round3(wo?.finishedQty ?? wo?.completedQty ?? wo?.finishQty ?? wo?.goodQty)
}

function isCompleted(wo) {
  return wo?.status === '已完成' || wo?.status === '完成'
}

function isNotStarted(wo) {
  const status = wo?.status
  return !status || status === '待下发' || status === '已下发' || status === '部分下发'
}

function includeInReconcile(wo) {
  return !isNotStarted(wo)
}

function excludeReasonOf(wo) {
  if (!wo?.status || wo.status === '待下发') return '待下发工单尚未进入用料核对'
  if (wo.status === '已下发' || wo.status === '部分下发') {
    return '已下发但未执行的工单尚未进入用料核对'
  }
  return '该工单尚未进入用料核对'
}

function planAmountOf({ planQty, itemCode, issuedQty, batchAmount }) {
  const issued = num(issuedQty) > 0.0001
  if (batchAmount != null && (issued || Number(batchAmount) !== 0)) return money(batchAmount)
  const price = itemCode ? standardPrice(itemCode) : null
  if (price == null) return planQty > 0 ? null : 0
  return money(planQty * price)
}

function standardPrice(code) {
  const m = (materialInfoState.materials || []).find((x) => x.code === code)
  if (!m) return null
  const p = m.unitPrice
  if (p == null || p === '') return null
  const n = Number(p)
  return Number.isFinite(n) ? n : null
}

function nodeCode(node) {
  return String(node?.code || node?.materialCode || node?.itemCode || '').trim()
}

function nodeName(node, code) {
  return node?.name || node?.itemName || code || ''
}

function nodeSpec(node) {
  return node?.spec || node?.specModel || ''
}

function nodeUnitUsage(node) {
  return num(node?.unitUsage ?? node?.unitQty) || 0
}

function materialTreeOf(wo) {
  const snap = wo?.ebomSnapshot?.materials
  if (snap?.length) return snap
  return wo?.componentLines || wo?.bomLines || []
}

function flattenLeaves(nodes, parentUsage = 1, out = []) {
  ;(nodes || []).forEach((node) => {
    const own = nodeUnitUsage(node)
    const exploded = round3(parentUsage * own)
    if (node?.children?.length) {
      flattenLeaves(node.children, exploded > 0 ? exploded : parentUsage, out)
      return
    }
    const code = nodeCode(node)
    if (!code) return
    out.push({
      itemCode: code,
      itemName: nodeName(node, code),
      specModel: nodeSpec(node),
      unit: node.unit || '件',
      unitUsage: exploded,
    })
  })
  return out
}

function planMaterialsOf(wo) {
  return flattenLeaves(materialTreeOf(wo), 1, [])
}

function walkEbomTree(nodes, parentUsage, level, parentCode, out) {
  ;(nodes || []).forEach((node, index) => {
    const code = nodeCode(node)
    const children = Array.isArray(node?.children) ? node.children : []
    const own = nodeUnitUsage(node)
    const exploded = round3(parentUsage * own)
    const childParentUsage = exploded > 0 ? exploded : parentUsage
    if (code || children.length) {
      out.push({
        itemCode: code,
        itemName: nodeName(node, code) || '—',
        specModel: nodeSpec(node),
        unit: node.unit || (children.length ? '套' : '件'),
        unitUsage: exploded,
        level,
        parentCode: parentCode || '',
        isGroup: children.length > 0,
        treeIndex: index,
      })
    }
    if (children.length) {
      walkEbomTree(children, childParentUsage, level + 1, code, out)
    }
  })
  return out
}

function outboundMatchesWorkOrder(order, wo) {
  const id = String(wo?.id || '')
  const code = woCode(wo)
  if (!id && !code) return false
  if (id && String(order.workOrderId || '') === id) return true
  if (code && String(order.workOrderNo || order.sourceOrderNo || '') === code) return true
  if (
    (order.workOrders || []).some(
      (w) => (id && String(w.id || '') === id) || (code && String(w.code || '') === code),
    )
  ) {
    return true
  }
  return (order.lineItems || []).some((line) => {
    if (id && String(line.workOrderId || '') === id) return true
    if (code && String(line.workOrderNo || '') === code) return true
    return (line.sourceWorkOrders || []).some(
      (s) =>
        (id && String(s.workOrderId || s.id || '') === id) ||
        (code && String(s.workOrderCode || s.code || '') === code),
    )
  })
}

function issuedOf(wo, itemCode) {
  let qty = 0
  let costQty = 0
  let costAmount = 0
  let missingCost = false
  const batches = []
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!['已出库', '部分出库'].includes(order.status)) return
    if (!outboundMatchesWorkOrder(order, wo)) return
    ;(order.lineItems || []).forEach((line) => {
      if ((line.lineStatus || '待出库') !== '已出库') return
      const code = String(line.itemCode || '').trim()
      if (code !== itemCode) return
      const shipQty = num(line.shipQty)
      if (!(shipQty > 0)) return
      qty = round3(qty + shipQty)
      const allocs = Array.isArray(line.batchAllocations) ? [...line.batchAllocations] : []
      if (!allocs.length && line.pickedBatchId) {
        allocs.push({ batchId: line.pickedBatchId, qty: shipQty })
      }
      if (!allocs.length) {
        missingCost = true
        return
      }
      allocs.forEach((alloc) => {
        const batch = alloc.batchId ? getBatchById(alloc.batchId) : null
        const unitCost = batch?.unitCost
        const aq = num(alloc.qty)
        const hasCost = unitCost != null && unitCost !== '' && Number.isFinite(Number(unitCost))
        batches.push({
          batchId: alloc.batchId || '',
          batchNo: batch?.batchNo || alloc.batchNo || alloc.batchId || '—',
          qty: aq,
          unitCost: hasCost ? Number(unitCost) : null,
          amount: hasCost ? money(aq * Number(unitCost)) : null,
        })
        if (!hasCost) {
          missingCost = true
          return
        }
        costQty = round3(costQty + aq)
        costAmount = money(costAmount + aq * Number(unitCost))
      })
    })
  })
  const unitCost = !missingCost && costQty > 0 ? costAmount / costQty : null
  const batchAmount =
    batches.length && batches.every((b) => b.amount != null)
      ? money(batches.reduce((s, b) => s + b.amount, 0))
      : batches.length
        ? null
        : 0
  const batchText = batches.length
    ? batches
        .map((b) => {
          const cost = b.unitCost == null ? '未计价' : `¥${Number(b.unitCost).toFixed(2)}`
          return `${b.batchNo} × ${b.qty}（${cost}）`
        })
        .join('；')
    : ''
  return { issuedQty: qty, unitCost, batches, batchText, batchAmount }
}

function consumedOf(wo, itemCode) {
  let sum = 0
  const id = String(wo?.id || '')
  const code = woCode(wo)
  ;(materialRequisitionState.records || []).forEach((rec) => {
    const hit =
      (id && String(rec.workOrderId || '') === id) ||
      (code && String(rec.workOrderNo || rec.sourceWorkOrderNo || '') === code)
    if (!hit) return
    ;(rec.lines || []).forEach((line) => {
      const lineCode = String(line.materialCode || line.itemCode || '').trim()
      if (lineCode !== itemCode) return
      const st = line.status || rec.status
      if (st !== MATERIAL_DEDUCT_STATUS.SUCCESS && st !== MATERIAL_DEDUCT_STATUS.PARTIAL) return
      sum += num(line.actualQty)
    })
  })
  ;(cutSettleState.records || []).forEach((row) => {
    if (row.status !== '已确认') return
    ;(row.lines || []).forEach((line) => {
      const lineCode = String(line.itemCode || '').trim()
      if (lineCode !== itemCode) return
      const lineWo = String(line.workOrderNo || row.workOrderNo || '')
      if (code && lineWo && lineWo !== code) return
      if (code && !lineWo && String(row.workOrderNo || '') !== code) return
      sum += num(line.actualConsumeMeters ?? line.actualConsumeQty)
    })
  })
  return round3(sum)
}

function returnedOf(wo, itemCode) {
  let sum = 0
  const id = String(wo?.id || '')
  const code = woCode(wo)
  listMaterialReturns().forEach((row) => {
    if (row.auditStatus !== MATERIAL_RETURN_AUDIT.APPROVED) return
    const settled =
      row.outboundStatus === '已出库' ||
      row.outboundStatus === '无需出库' ||
      row.inboundStatus === '已入库'
    if (!settled) return
    const hit =
      (id && String(row.workOrderId || '') === id) ||
      (code && String(row.workOrderCode || '') === code) ||
      (row.workOrders || []).some(
        (w) => (id && String(w.id || '') === id) || (code && String(w.code || '') === code),
      )
    if (!hit) return
    ;(row.lines || []).forEach((line) => {
      if (String(line.itemCode || '') !== itemCode) return
      sum += num(line.returnQty)
    })
  })
  return round3(sum)
}

function hasOpenDeduct(wo) {
  const id = String(wo?.id || '')
  const code = woCode(wo)
  return (materialRequisitionState.records || []).some((rec) => {
    const hit =
      (id && String(rec.workOrderId || '') === id) ||
      (code && String(rec.workOrderNo || rec.sourceWorkOrderNo || '') === code)
    if (!hit) return false
    const st = rec.status
    if (st === MATERIAL_DEDUCT_STATUS.PENDING || st === MATERIAL_DEDUCT_STATUS.FAILED) return true
    return (rec.lines || []).some((line) => {
      const lineSt = line.status || st
      return lineSt === MATERIAL_DEDUCT_STATUS.PENDING || lineSt === MATERIAL_DEDUCT_STATUS.FAILED
    })
  })
}

function hasOpenReturn(wo) {
  const id = String(wo?.id || '')
  const code = woCode(wo)
  return listMaterialReturns().some((row) => {
    if (row.auditStatus !== MATERIAL_RETURN_AUDIT.PENDING) return false
    return (
      (id && String(row.workOrderId || '') === id) ||
      (code && String(row.workOrderCode || '') === code)
    )
  })
}

function hasOpenCutSettle(wo) {
  const code = woCode(wo)
  if (!code) return false
  return (cutSettleState.records || []).some((row) => {
    if (row.status === '已确认') return false
    if (String(row.workOrderNo || '') === code) return true
    return (row.lines || []).some((line) => String(line.workOrderNo || '') === code)
  })
}

function lineStatusOf(line) {
  if (line.unsettledQty > 0.0001) return '余料'
  if (line.consumedQty <= 0.0001 && line.planQty > 0.0001) return '未用'
  if (line.consumedQty - line.planQty > 0.0001) return '超耗'
  return '按计划'
}

function buildLines(wo) {
  const doneQty = doneQtyOf(wo)
  const map = new Map()
  planMaterialsOf(wo).forEach((mat) => {
    const prev = map.get(mat.itemCode) || {
      itemCode: mat.itemCode,
      itemName: mat.itemName,
      specModel: mat.specModel,
      unit: mat.unit,
      unitUsage: 0,
    }
    prev.unitUsage = round3(prev.unitUsage + mat.unitUsage)
    if (!prev.itemName) prev.itemName = mat.itemName
    map.set(mat.itemCode, prev)
  })

  const codes = new Set(map.keys())
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!outboundMatchesWorkOrder(order, wo)) return
    ;(order.lineItems || []).forEach((line) => {
      const code = String(line.itemCode || '').trim()
      if (!code || codes.has(code)) return
      codes.add(code)
      map.set(code, {
        itemCode: code,
        itemName: line.itemName || code,
        specModel: line.specModel || '',
        unit: line.unit || '件',
        unitUsage: 0,
      })
    })
  })

  return [...map.values()].map((mat) => {
    const planQty = round3(mat.unitUsage * doneQty)
    const issued = issuedOf(wo, mat.itemCode)
    const returnedQty = returnedOf(wo, mat.itemCode)
    const consumedQty = consumedOf(wo, mat.itemCode)
    const unsettledQty = round3(Math.max(0, issued.issuedQty - returnedQty - consumedQty))
    const planAmount = planAmountOf({
      planQty,
      itemCode: mat.itemCode,
      issuedQty: issued.issuedQty,
      batchAmount: issued.batchAmount,
    })
    const actualAmount =
      issued.unitCost == null ? (consumedQty > 0 ? null : 0) : money(consumedQty * issued.unitCost)
    const unsettledAmount =
      issued.unitCost == null
        ? unsettledQty > 0
          ? null
          : 0
        : money(unsettledQty * issued.unitCost)
    const row = {
      workOrderNo: woCode(wo) || wo.id,
      productName: wo.productName || '—',
      itemCode: mat.itemCode,
      itemName: mat.itemName || mat.itemCode,
      specModel: mat.specModel || '',
      unit: mat.unit || '件',
      planQty,
      issuedQty: issued.issuedQty,
      returnedQty,
      consumedQty,
      unsettledQty,
      planAmount,
      actualAmount,
      unsettledAmount,
      unitCost: issued.unitCost,
      batches: issued.batches,
      batchText: issued.batchText,
      batchAmount: issued.batchAmount,
      systemConsumedQty: consumedQty,
      systemActualAmount: actualAmount,
      systemBatchAmount: issued.batchAmount,
      systemPlanAmount: planAmount,
      planAmountSource:
        issued.issuedQty > 0.0001 && issued.batchAmount != null ? 'batch' : 'standard',
      adjusted: false,
      editable: true,
    }
    applyReportAdjust(row)
    return row
  })
}

function applyReportAdjust(row) {
  const adj = getMaterialCostAdjust(row.workOrderNo, row.itemCode)
  if (!adj) {
    row.lineStatus = lineStatusOf(row)
    row.adjusted = false
    return row
  }
  if (adj.consumedQty != null && Number.isFinite(Number(adj.consumedQty))) {
    row.consumedQty = round3(adj.consumedQty)
  }
  row.unsettledQty = round3(Math.max(0, row.issuedQty - row.returnedQty - row.consumedQty))
  if (adj.batchAmount != null && Number.isFinite(Number(adj.batchAmount))) {
    row.batchAmount = money(adj.batchAmount)
    row.batchAmountAdjusted = true
    if (row.issuedQty > 0.0001) row.unitCost = row.batchAmount / row.issuedQty
  }
  row.planAmount = planAmountOf({
    planQty: row.planQty,
    itemCode: row.itemCode,
    issuedQty: row.issuedQty,
    batchAmount: row.batchAmount,
  })
  row.planAmountSource = row.issuedQty > 0.0001 && row.batchAmount != null ? 'batch' : 'standard'
  if (adj.actualAmount != null && Number.isFinite(Number(adj.actualAmount))) {
    row.actualAmount = money(adj.actualAmount)
  } else if (adj.consumedQty != null || adj.batchAmount != null) {
    row.actualAmount =
      row.unitCost == null
        ? row.consumedQty > 0
          ? null
          : 0
        : money(row.consumedQty * row.unitCost)
  }
  row.unsettledAmount =
    row.unitCost == null
      ? row.unsettledQty > 0
        ? null
        : 0
      : money(row.unsettledQty * row.unitCost)
  row.lineStatus = lineStatusOf(row)
  row.adjusted = true
  return row
}

function emptyQtyFields() {
  return {
    planQty: 0,
    issuedQty: 0,
    returnedQty: 0,
    consumedQty: 0,
    unsettledQty: 0,
    planAmount: null,
    actualAmount: null,
    unsettledAmount: null,
    unitCost: null,
    batches: [],
    batchText: '',
    batchAmount: null,
    systemConsumedQty: 0,
    systemActualAmount: null,
    systemBatchAmount: null,
    systemPlanAmount: null,
    planAmountSource: 'standard',
    adjusted: false,
    editable: false,
    lineStatus: '—',
  }
}

function buildTreeLines(wo) {
  const doneQty = doneQtyOf(wo)
  const reconcileLines = buildLines(wo)
  const reconcileMap = new Map(reconcileLines.map((line) => [line.itemCode, line]))
  const treeNodes = walkEbomTree(materialTreeOf(wo), 1, 1, '', [])
  const used = new Set()
  const rows = []

  treeNodes.forEach((node, index) => {
    const rec = node.itemCode ? reconcileMap.get(node.itemCode) : null
    const hasOwnMovement = Boolean(
      rec && (rec.issuedQty > 0.0001 || rec.returnedQty > 0.0001 || rec.consumedQty > 0.0001),
    )
    const planQty = round3(node.unitUsage * doneQty)
    const planAmount = planAmountOf({
      planQty,
      itemCode: node.itemCode,
      issuedQty: rec?.issuedQty,
      batchAmount: rec?.batchAmount,
    })

    if (node.isGroup && !hasOwnMovement) {
      rows.push({
        workOrderNo: woCode(wo) || wo.id,
        productName: wo.productName || '—',
        itemCode: node.itemCode || '—',
        itemName: node.itemName,
        specModel: node.specModel || '',
        unit: node.unit || '套',
        ...emptyQtyFields(),
        planQty,
        planAmount,
        issuedQty: null,
        returnedQty: null,
        consumedQty: doneQty > 0.0001 ? planQty : null,
        unsettledQty: null,
        actualAmount: null,
        unsettledAmount: null,
        batchAmount: null,
        lineStatus: doneQty > 0.0001 ? '自制耗用' : '—',
        level: node.level,
        parentCode: node.parentCode,
        isGroup: true,
        editable: false,
        rowKind: 'group',
        __treeKey: `${woCode(wo)}-g-${node.level}-${index}-${node.itemCode || node.itemName}`,
      })
      return
    }

    if (node.itemCode && used.has(node.itemCode) && rec) {
      rows.push({
        ...rec,
        planQty,
        planAmount,
        issuedQty: null,
        returnedQty: null,
        consumedQty: null,
        unsettledQty: null,
        actualAmount: null,
        unsettledAmount: null,
        batches: [],
        batchText: '',
        batchAmount: null,
        lineStatus: '同料已计入',
        adjusted: false,
        editable: false,
        level: node.level,
        parentCode: node.parentCode,
        isGroup: false,
        rowKind: 'dup',
        __treeKey: `${woCode(wo)}-d-${node.level}-${index}-${node.itemCode}`,
      })
      return
    }

    if (rec && node.itemCode) {
      used.add(node.itemCode)
      rows.push({
        ...rec,
        itemName: node.itemName || rec.itemName,
        specModel: node.specModel || rec.specModel,
        unit: node.unit || rec.unit,
        planQty,
        planAmount,
        level: node.level,
        parentCode: node.parentCode,
        isGroup: Boolean(node.isGroup),
        editable: true,
        rowKind: 'leaf',
        __treeKey: `${woCode(wo)}-l-${node.level}-${index}-${node.itemCode}`,
      })
      rows[rows.length - 1].lineStatus = lineStatusOf(rows[rows.length - 1])
      return
    }

    rows.push({
      workOrderNo: woCode(wo) || wo.id,
      productName: wo.productName || '—',
      itemCode: node.itemCode || '—',
      itemName: node.itemName,
      specModel: node.specModel || '',
      unit: node.unit || '件',
      ...emptyQtyFields(),
      planQty,
      planAmount,
      lineStatus: planQty > 0.0001 ? '未用' : '按计划',
      editable: Boolean(node.itemCode),
      level: node.level,
      parentCode: node.parentCode,
      isGroup: false,
      rowKind: 'leaf',
      __treeKey: `${woCode(wo)}-x-${node.level}-${index}-${node.itemCode || node.itemName}`,
    })
    if (node.itemCode) used.add(node.itemCode)
  })

  reconcileLines.forEach((line) => {
    if (used.has(line.itemCode)) return
    used.add(line.itemCode)
    rows.push({
      ...line,
      level: 1,
      parentCode: '',
      isGroup: false,
      rowKind: 'extra',
      __treeKey: `${woCode(wo)}-e-${line.itemCode}`,
    })
  })

  rollupGroupAmounts(rows)
  return rows
}

function descendantLeaves(rows, groupIndex) {
  const group = rows[groupIndex]
  const leaves = []
  for (let i = groupIndex + 1; i < rows.length; i += 1) {
    if (rows[i].level <= group.level) break
    if (rows[i].rowKind === 'leaf' || rows[i].rowKind === 'extra') leaves.push(rows[i])
  }
  return leaves
}

function rollupGroupAmounts(rows) {
  rows.forEach((row, index) => {
    if (row.rowKind !== 'group') return
    const leaves = descendantLeaves(rows, index)
    if (!leaves.length) return
    row.planAmount = sumAmount(leaves, 'planAmount')
    row.actualAmount = sumAmount(leaves, 'actualAmount')
    row.unsettledAmount = sumAmount(leaves, 'unsettledAmount')
    row.batchAmount = sumAmount(leaves, 'batchAmount')
    row.amountRolledUp = true
  })
}

export function findWorkOrderForMaterialCost(workOrderNo) {
  const key = String(workOrderNo || '').trim()
  if (!key) return null
  const list = [...(workOrderState.orders || []), ...(assemblyWorkOrderState.orders || [])]
  return list.find((wo) => woCode(wo) === key || String(wo.id || '') === key) || null
}

function sumAmount(lines, key) {
  let sum = 0
  let missing = false
  lines.forEach((line) => {
    if (line[key] == null) {
      if (key === 'planAmount' && line.planQty > 0) missing = true
      if (key === 'actualAmount' && line.consumedQty > 0) missing = true
      if (key === 'unsettledAmount' && line.unsettledQty > 0) missing = true
      if (key === 'batchAmount' && line.issuedQty > 0) missing = true
      return
    }
    sum = money(sum + line[key])
  })
  return missing ? null : sum
}

export function buildWorkOrderMaterialCostLines(filters = {}) {
  const list = [...(workOrderState.orders || []), ...(assemblyWorkOrderState.orders || [])]
  const lines = []
  list.forEach((wo) => {
    if (!includeInReconcile(wo)) return
    if (!planOverlaps(wo, filters.dateRange)) return
    const hay = `${woCode(wo)} ${wo.productName || ''} ${wo.name || ''}`
    if (!includesKw(hay, filters.keyword)) return
    buildLines(wo).forEach((line) => lines.push(line))
  })
  if (filters.reconcileStatus) {
    const summaries = buildWorkOrderMaterialCostRows({ ...filters, reconcileStatus: undefined })
    const allow = new Set(
      summaries
        .filter((r) => r.reconcileStatus === filters.reconcileStatus)
        .map((r) => r.workOrderNo),
    )
    return lines.filter((line) => allow.has(line.workOrderNo))
  }
  return lines
}

export function buildWorkOrderMaterialCostTreeLines(filters = {}) {
  const list = [...(workOrderState.orders || []), ...(assemblyWorkOrderState.orders || [])]
  const lines = []
  list.forEach((wo) => {
    if (!includeInReconcile(wo)) return
    if (!planOverlaps(wo, filters.dateRange)) return
    const hay = `${woCode(wo)} ${wo.productName || ''} ${wo.name || ''}`
    if (!includesKw(hay, filters.keyword)) return
    buildTreeLines(wo).forEach((line) => lines.push(line))
  })
  if (filters.reconcileStatus) {
    const summaries = buildWorkOrderMaterialCostRows({ ...filters, reconcileStatus: undefined })
    const allow = new Set(
      summaries
        .filter((r) => r.reconcileStatus === filters.reconcileStatus)
        .map((r) => r.workOrderNo),
    )
    return lines.filter((line) => allow.has(line.workOrderNo))
  }
  return lines
}

export function buildWorkOrderMaterialCostDetail(workOrderNo) {
  const wo = findWorkOrderForMaterialCost(workOrderNo)
  if (!wo) return null
  if (!includeInReconcile(wo)) {
    return {
      workOrderNo: woCode(wo) || wo.id,
      excludedFromReconcile: true,
      pendingDispatch: true,
      excludeReason: excludeReasonOf(wo),
      status: wo.status || '待下发',
      productName: wo.productName || '—',
      lines: [],
    }
  }
  const lines = buildTreeLines(wo)
  const reconcileLines = buildLines(wo)
  const unsettledQty = round3(reconcileLines.reduce((s, l) => s + l.unsettledQty, 0))
  const open =
    !isCompleted(wo) ||
    unsettledQty > 0.0001 ||
    hasOpenDeduct(wo) ||
    hasOpenReturn(wo) ||
    hasOpenCutSettle(wo)
  const planAmount = sumAmount(reconcileLines, 'planAmount')
  const actualAmount = sumAmount(reconcileLines, 'actualAmount')
  const unsettledAmount = sumAmount(reconcileLines, 'unsettledAmount')
  return {
    workOrderNo: woCode(wo) || wo.id,
    workOrderId: wo.id,
    orderCategory: wo.orderCategory || '生产工单',
    productName: wo.productName || '—',
    status: wo.status || '—',
    planDate: planDateText(wo),
    planStartDate: woPlanDates(wo).start || '—',
    planEndDate: woPlanDates(wo).end || '—',
    doneQty: doneQtyOf(wo),
    materialSkuCount: reconcileLines.length,
    planAmount,
    actualAmount,
    diffAmount:
      planAmount == null || actualAmount == null ? null : money(actualAmount - planAmount),
    unsettledAmount,
    reconcileStatus: open ? RECONCILE_STATUS.OPEN : RECONCILE_STATUS.DONE,
    lines,
  }
}

export function buildWorkOrderMaterialCostRows(filters = {}, opts = {}) {
  const list = [...(workOrderState.orders || []), ...(assemblyWorkOrderState.orders || [])]
  const rows = []
  list.forEach((wo) => {
    if (!includeInReconcile(wo)) return
    if (!planOverlaps(wo, filters.dateRange)) return
    const hay = `${woCode(wo)} ${wo.productName || ''} ${wo.name || ''}`
    if (!includesKw(hay, filters.keyword)) return
    const lines = buildLines(wo)
    const unsettledQty = round3(lines.reduce((s, l) => s + l.unsettledQty, 0))
    const open =
      !isCompleted(wo) ||
      unsettledQty > 0.0001 ||
      hasOpenDeduct(wo) ||
      hasOpenReturn(wo) ||
      hasOpenCutSettle(wo)
    const reconcileStatus = open ? RECONCILE_STATUS.OPEN : RECONCILE_STATUS.DONE
    if (
      !opts.skipStatus &&
      filters.reconcileStatus &&
      reconcileStatus !== filters.reconcileStatus
    ) {
      return
    }
    const planAmount = sumAmount(lines, 'planAmount')
    const actualAmount = sumAmount(lines, 'actualAmount')
    const unsettledAmount = sumAmount(lines, 'unsettledAmount')
    rows.push({
      workOrderNo: woCode(wo) || wo.id,
      orderCategory: wo.orderCategory || '生产工单',
      productName: wo.productName || '—',
      status: wo.status || '—',
      planDate: planDateText(wo),
      planStartDate: woPlanDates(wo).start || '—',
      planEndDate: woPlanDates(wo).end || '—',
      doneQty: doneQtyOf(wo),
      materialSkuCount: lines.length,
      planAmount,
      actualAmount,
      diffAmount:
        planAmount == null || actualAmount == null ? null : money(actualAmount - planAmount),
      unsettledAmount,
      reconcileStatus,
    })
  })
  return rows
}
