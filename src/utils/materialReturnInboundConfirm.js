/**
 * 退料入库确认：扣减线边仓（出库仓），并把对应退料出库单记为已出库。
 * 入库仓入账仍由入库确认原流程完成。
 */
import { isMaterialReturnInbound } from '@/utils/inboundRelatedDocs'
import {
  getOutboundOrderByDocNo,
  getOutboundOrderById,
  shipMaterialReturnOutboundLines,
} from '@/store/outboundStore'

function resolveLinkedOutbound(inbound) {
  if (!inbound) return null
  if (inbound.outboundOrderId) {
    const byId = getOutboundOrderById(inbound.outboundOrderId)
    if (byId) return byId
  }
  if (inbound.outboundDocNo) {
    const byNo = getOutboundOrderByDocNo(inbound.outboundDocNo)
    if (byNo) return byNo
  }
  return null
}

function matchOutboundLine(outbound, inboundLine) {
  const lines = outbound?.lineItems || []
  if (inboundLine?.materialReturnLineId) {
    const byReturnLine = lines.find((l) => l.materialReturnLineId === inboundLine.materialReturnLineId)
    if (byReturnLine) return byReturnLine
  }
  if (inboundLine?.outboundLineId) {
    const byId = lines.find((l) => l.id === inboundLine.outboundLineId)
    if (byId) return byId
  }
  const code = String(inboundLine?.itemCode || '').trim()
  return lines.find(
    (l) =>
      String(l.itemCode || '').trim() === code && (l.lineStatus || '待出库') !== '已出库',
  )
}

/**
 * @param {object} inbound
 * @param {object[]} pendingLines
 * @param {string} [operator]
 */
export function settleMaterialReturnOnInboundConfirm(inbound, pendingLines, operator = 'admin1') {
  if (!isMaterialReturnInbound(inbound)) return { ok: true, skipped: true }
  const outbound = resolveLinkedOutbound(inbound)
  // 旧单：审核时未生成出库单，确认入库只做入库仓入账
  if (!outbound) return { ok: true, skipped: true }

  const lineIds = []
  for (const inboundLine of pendingLines || []) {
    const outboundLine = matchOutboundLine(outbound, inboundLine)
    if (!outboundLine) {
      return {
        ok: false,
        message: `退料入库单 ${inbound.docNo || ''} 找不到对应出库明细 ${inboundLine.itemCode || ''}`.trim(),
      }
    }
    if ((outboundLine.lineStatus || '待出库') !== '已出库') lineIds.push(outboundLine.id)
  }

  if (!lineIds.length) {
    return { ok: true, outbound, skipped: true }
  }

  const shipped = shipMaterialReturnOutboundLines(outbound, lineIds, operator)
  if (!shipped.ok) return shipped
  return { ok: true, outbound }
}
