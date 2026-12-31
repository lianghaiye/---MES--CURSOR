/**
 * 退料出库确认后：按退回仓库拆分生成「退料入库」单（头状态已入库），并入账。
 */
import dayjs from 'dayjs'
import { addInboundOrder } from '@/store/inboundOrderStore'
import { adjustStockQty } from '@/store/stockStore'
import { createInboundLine } from '@/mock/inboundOrders'

const MATERIAL_RETURN_OUTBOUND_TYPE = '退料出库'

/**
 * @param {object} order 已完成线边仓扣减的退料出库单
 * @param {{ lineIds?: string[], operator?: string }} [options]
 */
export function transferReturnOutboundToShipWarehouse(order, { lineIds, operator = 'admin1' } = {}) {
  if (!order) return { ok: false, message: '出库单不存在' }
  if (order.outboundType !== MATERIAL_RETURN_OUTBOUND_TYPE) {
    return { ok: true, transferred: false }
  }
  // 新流程：审核时已生成待入库的退料入库单，确认出库不再重复建单
  if (order.inboundOrderId || order.inboundDocNo) {
    return { ok: true, transferred: false }
  }
  const targetLines = (order.lineItems || []).filter((line) => {
    if (lineIds?.length && !lineIds.includes(line.id)) return false
    if (line.stockTransferredToReturn) return false
    if ((line.lineStatus || '待出库') === '已拒绝') return false
    return (Number(line.shipQty) || 0) > 0
  })

  if (!targetLines.length) {
    return { ok: true, transferred: false }
  }

  const groups = new Map()
  for (const line of targetLines) {
    const returnWh = String(line.returnWarehouse || order.returnWarehouse || order.receiveWarehouse || '').trim()
    if (!returnWh) {
      return { ok: false, message: '退料出库单缺少退回仓库' }
    }
    if (!groups.has(returnWh)) groups.set(returnWh, [])
    groups.get(returnWh).push(line)
  }

  const now = dayjs().format('YYYY-MM-DD HH:mm:ss')
  const inboundOrders = []
  if (!Array.isArray(order.linkedInboundOrders)) order.linkedInboundOrders = []

  for (const [returnWh, lines] of groups) {
    const inboundLines = []
    for (const line of lines) {
      const qty = Number(line.shipQty) || 0
      const inboundLine = createInboundLine({
        itemCode: line.itemCode,
        itemName: line.itemName,
        itemType: line.itemType || order.itemType || '物料',
        specAttr: line.specAttr,
        specModel: line.specModel,
        material: line.material,
        drawingNo: line.drawingNo,
        qty,
        unit: line.unit || '件',
        warehouse: returnWh,
        sourceDocNo: order.docNo,
        lineSource: '生产',
        lineStatus: '已入库',
        outboundLineId: line.id,
      })
      adjustStockQty({
        warehouse: returnWh,
        itemCode: line.itemCode,
        itemName: line.itemName || '',
        unit: line.unit || '件',
        delta: qty,
      })
      line.returnWarehouse = returnWh
      line.stockTransferredToReturn = true
      inboundLines.push(inboundLine)
    }

    const inboundOrder = addInboundOrder({
      inboundType: '退料入库',
      status: '已入库',
      warehouse: returnWh,
      itemType: order.itemType || '物料',
      sourceOrderNo: order.materialReturnNo || order.sourceOrderNo || order.docNo,
      sourceType: '退料出库',
      handler: operator,
      creator: operator,
      confirmer: operator,
      confirmedAt: now,
      inboundDate: dayjs().format('YYYY-MM-DD'),
      remark: `由退料出库单 ${order.docNo} 确认出库自动生成`,
      outboundOrderId: order.id,
      outboundDocNo: order.docNo,
      materialReturnId: order.materialReturnId || '',
      materialReturnNo: order.materialReturnNo || '',
      lineItems: inboundLines,
    })

    inboundOrder.status = '已入库'
    inboundOrder.confirmer = operator
    inboundOrder.confirmedAt = now
    ;(inboundOrder.lineItems || []).forEach((l) => {
      l.lineStatus = '已入库'
    })
    order.linkedInboundOrders.push({
      id: inboundOrder.id,
      docNo: inboundOrder.docNo,
      warehouse: returnWh,
      createdAt: now,
    })
    inboundOrders.push(inboundOrder)
  }

  const pendingTransfer = (order.lineItems || []).some((line) => {
    if (line.lineStatus === '已出库' && !line.stockTransferredToReturn) {
      return Number(line.shipQty) > 0
    }
    return false
  })
  if (!pendingTransfer) {
    order.stockTransferredToReturn = true
  }

  return {
    ok: true,
    transferred: true,
    inboundOrder: inboundOrders[0] || null,
    inboundOrders,
  }
}
