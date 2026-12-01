/**
 * 成品/半成品入库 — 工单清单（对齐领料出库）
 */
import {
  OUTBOUND_WORK_ORDER_COLUMNS,
  enrichOutboundWorkOrderRow,
  findLinkedWorkOrder,
  snapshotWorkOrdersForOutbound,
} from '@/utils/outboundWorkOrders'

export const INBOUND_WORK_ORDER_COLUMNS = OUTBOUND_WORK_ORDER_COLUMNS

export const enrichInboundWorkOrderRow = enrichOutboundWorkOrderRow

export { findLinkedWorkOrder, snapshotWorkOrdersForOutbound as snapshotWorkOrdersForInbound }

export function isProductionInboundType(inboundType) {
  return inboundType === '成品入库' || inboundType === '半成品入库'
}

/** 关联单据 Tab 列表字段（成品/半成品入库详情） */
export const INBOUND_RELATED_WORK_ORDER_COLUMNS = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '工单编号', key: 'code', width: 150 },
  { title: '工单类型', dataIndex: 'orderCategory', width: 100 },
  { title: '销售单号', key: 'salesOrderNo', width: 140, ellipsis: true },
  { title: '产品名称', dataIndex: 'productName', width: 150, ellipsis: true },
  { title: '产品编码', dataIndex: 'productCode', width: 120, ellipsis: true },
  { title: '规格型号', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '图号', dataIndex: 'drawingNo', width: 110, ellipsis: true },
  { title: '变体属性', dataIndex: 'variantSummary', width: 140, ellipsis: true },
  { title: '工作中心', dataIndex: 'workCenter', width: 110, ellipsis: true },
  { title: '工艺路线', dataIndex: 'processRouteName', width: 130, ellipsis: true },
  { title: '关联BOM', dataIndex: 'bom', width: 140, ellipsis: true },
  { title: '入库数量', key: 'inboundQty', width: 100, align: 'right' },
  { title: '入库批次号', key: 'batchNos', width: 180, ellipsis: true },
]

/**
 * 解析入库单关联的工单（成品/半成品入库详情「关联单据」Tab 用）。
 * 工单来源有三种写法，需统一：
 *  - 小程序/申请单快照：{ code, id, salesOrderNo, planQty... }
 *  - 质检生成入库单：{ workOrderNo, workOrderId, qty }（工单号字段叫 workOrderNo）
 *  - 兜底：仅有 sourceOrderNo(源单号) 且 sourceType(源单类型) 为生产工单
 * 工单主数据（工作中心、工艺路线、BOM、工单类型等）以工单库为准，快照仅作兜底。
 * @param {object} order 入库单
 * @param {Array} batches 库存批次列表（用于确认入库后反查批次号）
 * @returns {Array} 每个工单一行
 */
export function listInboundRelatedWorkOrderRows(order, batches = []) {
  if (!order || !isProductionInboundType(order.inboundType)) return []

  const lines = Array.isArray(order.lineItems) ? order.lineItems : []

  // 1. 收集原始工单引用，按「id 或 编号」去重
  const refs = []
  const seen = new Set()
  const pushRef = (raw = {}) => {
    const code = String(raw.code || raw.workOrderCode || raw.workOrderNo || '').trim()
    const id = String(raw.id || raw.workOrderId || '').trim()
    const key = id || code
    if (!key || seen.has(key)) return
    seen.add(key)
    refs.push({ ...raw, code, id })
  }
  ;(Array.isArray(order.workOrders) ? order.workOrders : []).forEach(pushRef)
  if (!refs.length) {
    const sourceNo = String(order.sourceOrderNo || '').trim()
    // 多工单合并的源单号用「、」拼接，无法还原单个工单，此处仅处理单工单
    if (sourceNo && !sourceNo.includes('、') && order.sourceType === '生产工单') {
      pushRef({ code: sourceNo })
    }
  }
  if (!refs.length) return []

  return refs.map((ref) => {
    const wo = findLinkedWorkOrder({ id: ref.id, code: ref.code })
    const code = ref.code || wo?.code || ''

    // 2. 匹配本工单对应的入库明细：明细来源单据号=工单号；只有一个工单时全部明细都归它
    const matched = lines.filter(
      (l) =>
        (code && (l.sourceDocNo === code || l.sourceWorkOrderCode === code)) ||
        (ref.id && l.sourceWorkOrderId === ref.id),
    )
    const ownLines = matched.length ? matched : refs.length === 1 ? lines : []
    const firstLine = ownLines[0] || {}

    // 3. 入库数量：优先明细合计，其次快照里的数量
    const lineQty = ownLines.reduce((sum, l) => sum + (Number(l.qty) || 0), 0)
    const inboundQty = ownLines.length ? lineQty : (ref.qty ?? null)

    // 4. 入库批次号：明细 batchNos（确认入库时回写）；没有则按入库单号 + 产品编码反查库存批次
    const batchSet = new Set()
    ownLines.forEach((l) => (l.batchNos || []).forEach((no) => no && batchSet.add(String(no))))
    if (!batchSet.size && order.docNo) {
      const codes = new Set(ownLines.map((l) => l.itemCode).filter(Boolean))
      ;(batches || []).forEach((b) => {
        if (b.sourceDocNo === order.docNo && (!codes.size || codes.has(b.itemCode))) {
          if (b.batchNo) batchSet.add(String(b.batchNo))
        }
      })
    }

    return {
      key: ref.id || code,
      id: ref.id || wo?.id || '',
      code,
      orderCategory: wo?.orderCategory || ref.orderCategory || '',
      salesOrderNo:
        ref.salesOrderNo || wo?.sourceOrderNo || firstLine.salesOrderNo || order.salesOrderNo || '',
      productName: wo?.productName || ref.productName || firstLine.itemName || '',
      productCode:
        wo?.productCode || wo?.materialCode || ref.productCode || firstLine.itemCode || '',
      specModel: wo?.specModel || wo?.productSpec || ref.specModel || firstLine.specModel || '',
      material: wo?.material || ref.material || firstLine.material || '',
      drawingNo: wo?.drawingNo || ref.drawingNo || firstLine.drawingNo || '',
      variantSummary: wo?.variantSummary || ref.variantSummary || firstLine.variantSummary || '',
      workCenter: wo?.workCenter || ref.workCenter || '',
      processRouteName: wo?.processRouteName || ref.processRouteName || '',
      bom: wo?.bomLabel || wo?.bom || ref.bom || '',
      inboundQty,
      batchNos: [...batchSet],
    }
  })
}

/** 从入库单解析工单清单（仅成品/半成品入库） */
export function resolveInboundWorkOrders(order) {
  if (!order || !isProductionInboundType(order.inboundType)) return []

  const fromOrder = Array.isArray(order.workOrders) ? order.workOrders : []
  if (fromOrder.length) {
    return fromOrder.map(enrichInboundWorkOrderRow)
  }

  // 兼容：仅有源单工单号时拼一条
  const code = String(order.sourceOrderNo || '').trim()
  if (code && !code.includes('、') && order.sourceType === '生产工单') {
    return [
      enrichInboundWorkOrderRow({
        code,
        productName: order.productName || order.lineItems?.[0]?.itemName || '',
        productCode: order.lineItems?.[0]?.itemCode || '',
      }),
    ]
  }

  return []
}
