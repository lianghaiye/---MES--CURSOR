/**
 * 备件消耗与库存汇总（维修登记消耗 + 仓库现存量 + 申领出库量）
 */
import { SPARE_DEFAULT_WAREHOUSE, SPARE_REQ_AUDIT } from '@/mock/spareRequisitionSeed'
import { equipmentState } from '@/store/equipmentStore'
import {
  equipmentSparePartState,
  listEquipmentSpareParts,
} from '@/store/equipmentSparePartStore'
import { listSpareRequisitions } from '@/store/spareRequisitionStore'
import { getOutboundOrderById } from '@/store/outboundStore'
import { getStockQty, stockState } from '@/store/stockStore'

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 某编码在各仓现存量合计 */
export function getWarehouseStockTotalByItemCode(itemCode) {
  const code = String(itemCode || '').trim()
  if (!code) return 0
  void stockState.records.length
  return stockState.records
    .filter((r) => String(r.itemCode || '').trim() === code)
    .reduce((sum, r) => sum + num(r.qty), 0)
}

/** 默认仓（或指定仓）现存量 */
export function getWarehouseStockQty(itemCode, warehouseName) {
  const code = String(itemCode || '').trim()
  const wh =
    String(warehouseName || '').trim() || SPARE_DEFAULT_WAREHOUSE
  if (!code) return 0
  void stockState.records.length
  return getStockQty(wh, code)
}

/**
 * 申领相关数量（按备件编码）
 * - approvedPendingOutbound：审核通过但出库未全部确认
 * - confirmedOutbound：关联出库单已出库行数量合计（即「申领后已出库扣减量」）
 */
export function summarizeSpareRequisitionQtyByItemCode() {
  const map = new Map()
  const ensure = (code) => {
    if (!map.has(code)) {
      map.set(code, {
        itemCode: code,
        approvedPendingOutboundQty: 0,
        confirmedOutboundQty: 0,
      })
    }
    return map.get(code)
  }

  listSpareRequisitions({}).forEach((req) => {
    if (req.auditStatus !== SPARE_REQ_AUDIT.APPROVED) return
    const refs = []
    ;(req.outboundOrders || []).forEach((r) => {
      if (r?.id) refs.push(r.id)
    })
    if (req.outboundId) refs.push(req.outboundId)
    const uniqueIds = [...new Set(refs.filter(Boolean))]
    const outboundOrders = uniqueIds.map((id) => getOutboundOrderById(id)).filter(Boolean)

    if (!outboundOrders.length) {
      // 已审但尚未生成出库（异常/演示缺口）时，按申领行计「待出库」
      ;(req.lines || []).forEach((line) => {
        const code = String(line.itemCode || '').trim()
        if (!code) return
        ensure(code).approvedPendingOutboundQty += num(line.shipQty)
      })
      return
    }

    outboundOrders.forEach((order) => {
      ;(order.lineItems || []).forEach((line) => {
        const code = String(line.itemCode || '').trim()
        if (!code) return
        const qty = num(line.shipQty ?? line.qty)
        const st = line.lineStatus || order.status || ''
        if (st === '已出库') {
          ensure(code).confirmedOutboundQty += qty
        } else if (st !== '已拒绝') {
          ensure(code).approvedPendingOutboundQty += qty
        }
      })
    })
  })

  return map
}

/** 维修工单备件消耗明细行 */
export function listRepairSpareConsumptionLines(filters = {}) {
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const sparePartId = String(filters.sparePartId || '').trim()
  const itemCode = String(filters.itemCode || '').trim()
  const rows = []

  void equipmentState.repairOrders?.length
  ;(equipmentState.repairOrders || []).forEach((order) => {
    const usages = Array.isArray(order.spareUsages) ? order.spareUsages : []
    if (usages.length) {
      usages.forEach((u, idx) => {
        const partId = String(u.sparePartId || '').trim()
        const part = partId
          ? equipmentSparePartState.parts.find((p) => p.id === partId)
          : null
        const code = part?.code || ''
        const name = u.name || part?.name || partId || '—'
        rows.push({
          id: `${order.id}-u-${idx}`,
          repairId: order.id,
          repairNo: order.orderNo || '',
          deviceCode: order.deviceCode || '',
          deviceName: order.deviceName || '',
          repairStatus: order.status || '',
          handler: order.handler || '',
          finishedAt: order.finishedAt || order.closedAt || '',
          sparePartId: partId,
          itemCode: code,
          itemName: name,
          qty: num(u.qty) || 1,
          unit: part?.unit || '个',
          source: '维修登记',
        })
      })
      return
    }
    // 仅有文本快照时无法按件拆分，整单一条
    if (order.spareParts && String(order.spareParts).trim()) {
      rows.push({
        id: `${order.id}-text`,
        repairId: order.id,
        repairNo: order.orderNo || '',
        deviceCode: order.deviceCode || '',
        deviceName: order.deviceName || '',
        repairStatus: order.status || '',
        handler: order.handler || '',
        finishedAt: order.finishedAt || order.closedAt || '',
        sparePartId: '',
        itemCode: '',
        itemName: String(order.spareParts).trim(),
        qty: null,
        unit: '',
        source: '维修登记(文本)',
      })
    }
  })

  return rows.filter((row) => {
    if (sparePartId && row.sparePartId !== sparePartId) return false
    if (itemCode && row.itemCode !== itemCode) return false
    if (keyword) {
      const hay =
        `${row.repairNo} ${row.deviceCode} ${row.deviceName} ${row.itemCode} ${row.itemName}`.toLowerCase()
      if (!hay.includes(keyword)) return false
    }
    return true
  })
}

/**
 * 备件维度汇总：仓库库存 + 申领出库 + 维修消耗
 * 「仓库现存量」= 库存模块当前数量（确认出库后已扣减，即申领扣库后的库存）
 * 「已申领出库量」= 申领关联出库已确认数量
 * 「维修登记消耗」= 维修完工填写的用量（不扣库存）
 */
export function listSpareConsumptionSummary(filters = {}) {
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const reqMap = summarizeSpareRequisitionQtyByItemCode()
  const repairLines = listRepairSpareConsumptionLines({})
  const repairQtyByPartId = new Map()
  const repairQtyByCode = new Map()

  repairLines.forEach((line) => {
    const q = num(line.qty)
    if (line.sparePartId) {
      repairQtyByPartId.set(
        line.sparePartId,
        (repairQtyByPartId.get(line.sparePartId) || 0) + q,
      )
    }
    if (line.itemCode) {
      repairQtyByCode.set(line.itemCode, (repairQtyByCode.get(line.itemCode) || 0) + q)
    }
  })

  void equipmentSparePartState.parts.length
  void stockState.records.length

  return listEquipmentSpareParts({ includeArchived: false, ...filters })
    .filter((part) => {
      if (!keyword) return true
      const hay = `${part.code || ''} ${part.name || ''} ${part.spec || ''}`.toLowerCase()
      return hay.includes(keyword)
    })
    .map((part) => {
      const code = part.code || ''
      const whName = part.defaultWarehouseName || SPARE_DEFAULT_WAREHOUSE
      const req = reqMap.get(code) || {
        approvedPendingOutboundQty: 0,
        confirmedOutboundQty: 0,
      }
      const warehouseStockQty = getWarehouseStockQty(code, whName)
      const warehouseStockTotal = getWarehouseStockTotalByItemCode(code)
      const repairConsumedQty =
        (part.id && repairQtyByPartId.get(part.id)) ||
        (code && repairQtyByCode.get(code)) ||
        0
      return {
        id: part.id,
        code,
        name: part.name || '',
        spec: part.spec || '',
        unit: part.unit || '个',
        category: part.category || '',
        defaultWarehouseName: whName,
        /** 默认仓库现存量（申领确认出库后已扣减） */
        warehouseStockQty,
        /** 各仓合计现存量 */
        warehouseStockTotal,
        /** 已申领且已出库数量 */
        confirmedOutboundQty: req.confirmedOutboundQty,
        /** 已申领待出库数量 */
        approvedPendingOutboundQty: req.approvedPendingOutboundQty,
        /** 维修工单登记消耗（不扣库） */
        repairConsumedQty,
        status: part.status,
      }
    })
}
