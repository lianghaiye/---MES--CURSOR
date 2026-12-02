/**
 * 发料管理（明细行）导出字段定义。
 * 交互对齐销售订单：ExportExcelModal + useListExport。
 */
import { cell, numCell } from './exportFieldHelpers'

function formatDateTime(val) {
  if (!val) return ''
  return String(val)
}

/** 申请数量带单位，如「20 片」 */
function qtyWithUnit(row) {
  const q = numCell(row.lineApplyQty)
  const u = String(row.unit || '').trim()
  if (!q && q !== '0') return u || ''
  return u ? `${q} ${u}` : q
}

export const outsourcingIssueExportFields = [
  { key: 'outboundStatus', title: '出库状态', getValue: (row) => cell(row, 'outboundStatus') },
  { key: 'issueOrderNo', title: '发料单号', getValue: (row) => cell(row, 'issueOrderNo') },
  { key: 'outboundOrderNo', title: '出库单号', getValue: (row) => cell(row, 'outboundOrderNo') },
  {
    key: 'outsourcingOrderNo',
    title: '外协单号',
    getValue: (row) => cell(row, 'outsourcingOrderNo'),
  },
  { key: 'supplier', title: '供应商', getValue: (row) => cell(row, 'supplier') },
  { key: 'shipWarehouse', title: '出库仓库', getValue: (row) => cell(row, 'shipWarehouse') },
  { key: 'productName', title: '产品名称', getValue: (row) => cell(row, 'productName') },
  { key: 'productCode', title: '产品编码', getValue: (row) => cell(row, 'productCode') },
  { key: 'specModel', title: '规格型号', getValue: (row) => cell(row, 'specModel') },
  { key: 'material', title: '材质', getValue: (row) => cell(row, 'material') },
  { key: 'lineApplyQty', title: '申请数量', getValue: (row) => qtyWithUnit(row) },
  { key: 'confirmedAt', title: '出库时间', getValue: (row) => formatDateTime(row.confirmedAt) },
  { key: 'shipDate', title: '出货日期', getValue: (row) => cell(row, 'shipDate') },
  { key: 'creator', title: '申请人', getValue: (row) => cell(row, 'creator') },
  { key: 'createdAt', title: '申请时间', getValue: (row) => formatDateTime(row.createdAt) },
]
