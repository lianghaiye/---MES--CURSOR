/**
 * 采购订单列表导出字段（单据行）。
 * 交互对齐外协订单：ExportExcelModal + useListExport。
 */
import { cell, numCell } from './exportFieldHelpers'
import { formatQty } from '@/utils/numberFormat'
import { computePurchaseOrderOverdueStatus } from '@/mock/purchaseOrders'
import { resolvePurchaseOrderChangeStatus } from '@/store/purchasePriceChangeStore'

function formatDateTime(val) {
  if (!val) return ''
  return String(val)
}

function formatPurchaseQty(row) {
  const lines = row?.lineItems || []
  const total =
    row?.totalQty != null && row.totalQty !== ''
      ? Number(row.totalQty)
      : lines.reduce((sum, line) => sum + (Number(line.purchaseQty) || 0), 0)
  return `${formatQty(total)}/${lines.length}`
}

export const purchaseOrderExportFields = [
  { key: 'status', title: '状态', getValue: (row) => cell(row, 'status') },
  { key: 'orderNo', title: '采购单号', getValue: (row) => cell(row, 'orderNo') },
  { key: 'inboundStatus', title: '入库状态', getValue: (row) => cell(row, 'inboundStatus') },
  { key: 'accountStatus', title: '入账状态', getValue: (row) => cell(row, 'accountStatus') },
  {
    key: 'overdueStatus',
    title: '逾期状态',
    getValue: (row) => row.overdueStatus || computePurchaseOrderOverdueStatus(row) || '',
  },
  {
    key: 'changeStatus',
    title: '变更状态',
    getValue: (row) => resolvePurchaseOrderChangeStatus(row?.id) || '',
  },
  { key: 'reqNo', title: '来源单号', getValue: (row) => cell(row, 'reqNo') },
  {
    key: 'urgency',
    title: '紧急度',
    getValue: (row) => cell(row, 'urgency') || '正常',
  },
  { key: 'applyType', title: '采购类型', getValue: (row) => cell(row, 'applyType') },
  { key: 'supplier', title: '供应商', getValue: (row) => cell(row, 'supplier') },
  { key: 'purchaseQty', title: '采购数量', getValue: (row) => formatPurchaseQty(row) },
  { key: 'amountInTax', title: '整单总价', getValue: (row) => numCell(row.amountInTax) },
  { key: 'contractNo', title: '合同编号', getValue: (row) => cell(row, 'contractNo') },
  { key: 'workOrderNo', title: '生产工单号', getValue: (row) => cell(row, 'workOrderNo') },
  { key: 'settlementType', title: '结算类型', getValue: (row) => cell(row, 'settlementType') },
  { key: 'settlementCycle', title: '结算周期', getValue: (row) => cell(row, 'settlementCycle') },
  { key: 'settlementMethod', title: '结算方式', getValue: (row) => cell(row, 'settlementMethod') },
  { key: 'deliveryMethod', title: '交货方式', getValue: (row) => cell(row, 'deliveryMethod') },
  { key: 'leadTimeDays', title: '供货期/天', getValue: (row) => cell(row, 'leadTimeDays') },
  { key: 'deliveryDate', title: '交货日期', getValue: (row) => cell(row, 'deliveryDate') },
  { key: 'purchaser', title: '采购员', getValue: (row) => cell(row, 'purchaser') },
  { key: 'orderSource', title: '订单来源', getValue: (row) => cell(row, 'orderSource') },
  { key: 'approverName', title: '审批人', getValue: (row) => cell(row, 'approverName') },
  { key: 'approvedAt', title: '审批时间', getValue: (row) => formatDateTime(row.approvedAt) },
  { key: 'creator', title: '创建人', getValue: (row) => cell(row, 'creator') },
  { key: 'createdAt', title: '创建时间', getValue: (row) => formatDateTime(row.createdAt) },
  { key: 'updater', title: '更新人', getValue: (row) => cell(row, 'updater') },
  { key: 'updatedAt', title: '更新时间', getValue: (row) => formatDateTime(row.updatedAt) },
]
