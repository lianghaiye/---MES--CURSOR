/**
 * 外协订单列表导出字段（单据行）。
 * 交互对齐销售订单：ExportExcelModal + useListExport。
 */
import { cell, numCell } from './exportFieldHelpers'
import {
  formatOutsourcingQtySummary,
  formatOutsourcingPlanDateDisplay,
} from '@/mock/outsourcingOrders'
import { outsourceModeLabel } from '@/utils/outsourcingMode'
import { resolveOutsourcingOrderChangeStatus } from '@/store/outsourcingPriceChangeStore'
import { normalizeProcurementDocSource } from '@/constants/procurementDocSource'

function formatDateTime(val) {
  if (!val) return ''
  return String(val)
}

export const outsourcingOrderExportFields = [
  { key: 'status', title: '状态', getValue: (row) => cell(row, 'status') },
  { key: 'orderNo', title: '外协单号', getValue: (row) => cell(row, 'orderNo') },
  {
    key: 'outsourceMode',
    title: '外协类型',
    getValue: (row) => outsourceModeLabel(row.outsourceMode) || cell(row, 'outsourceMode'),
  },
  {
    key: 'sourceProcessName',
    title: '外协工序',
    getValue: (row) => cell(row, 'sourceProcessName'),
  },
  { key: 'issueStatus', title: '发料状态', getValue: (row) => cell(row, 'issueStatus') },
  { key: 'returnStatus', title: '回货状态', getValue: (row) => cell(row, 'returnStatus') },
  { key: 'overdueStatus', title: '逾期状态', getValue: (row) => cell(row, 'overdueStatus') },
  {
    key: 'changeStatus',
    title: '变更状态',
    getValue: (row) => resolveOutsourcingOrderChangeStatus(row?.id) || '',
  },
  { key: 'supplier', title: '供应商', getValue: (row) => cell(row, 'supplier') },
  {
    key: 'qtySummary',
    title: '外协数量',
    getValue: (row) => formatOutsourcingQtySummary(row) || '',
  },
  { key: 'salesOrderNo', title: '销售单号', getValue: (row) => cell(row, 'salesOrderNo') },
  { key: 'contractNo', title: '合同编号', getValue: (row) => cell(row, 'contractNo') },
  {
    key: 'planDate',
    title: '计划日期',
    getValue: (row) => formatOutsourcingPlanDateDisplay(row) || '',
  },
  {
    key: 'amountInTax',
    title: '整单总价',
    getValue: (row) => numCell(row.amountInTax),
  },
  { key: 'settlementType', title: '结算类型', getValue: (row) => cell(row, 'settlementType') },
  { key: 'settlementCycle', title: '结算周期', getValue: (row) => cell(row, 'settlementCycle') },
  { key: 'settlementMethod', title: '结算方式', getValue: (row) => cell(row, 'settlementMethod') },
  {
    key: 'source',
    title: '来源',
    getValue: (row) => normalizeProcurementDocSource(row.source),
  },
  { key: 'sourceOrderNo', title: '来源单号', getValue: (row) => cell(row, 'sourceOrderNo') },
  { key: 'creator', title: '创建人', getValue: (row) => cell(row, 'creator') },
  {
    key: 'createdAt',
    title: '创建时间',
    getValue: (row) => formatDateTime(row.createdAt),
  },
  { key: 'updater', title: '更新人', getValue: (row) => cell(row, 'updater') },
  {
    key: 'updatedAt',
    title: '更新时间',
    getValue: (row) => formatDateTime(row.updatedAt),
  },
]
