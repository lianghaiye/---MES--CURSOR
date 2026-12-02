/**
 * 外协异常处理（明细行）导出字段。
 * 交互对齐发料管理 / 销售订单：ExportExcelModal + useListExport。
 */
import { cell, numCell } from './exportFieldHelpers'

function formatDateTime(val) {
  if (!val) return ''
  return String(val)
}

/** 处理数量带单位，如「2 件」 */
function qtyWithUnit(row) {
  const q = numCell(row.lineReturnQty)
  const u = String(row.unit || '').trim()
  if (!q && q !== '0') return u || ''
  return u ? `${q} ${u}` : q
}

export const outsourcingReturnExportFields = [
  { key: 'status', title: '状态', getValue: (row) => cell(row, 'status') },
  { key: 'outboundStatus', title: '出库状态', getValue: (row) => cell(row, 'outboundStatus') },
  { key: 'returnNo', title: '异常处理单号', getValue: (row) => cell(row, 'returnNo') },
  {
    key: 'outsourcingOrderNo',
    title: '外协单号',
    getValue: (row) => cell(row, 'outsourcingOrderNo'),
  },
  { key: 'supplier', title: '供应商', getValue: (row) => cell(row, 'supplier') },
  { key: 'lineReturnType', title: '异常类型', getValue: (row) => cell(row, 'lineReturnType') },
  { key: 'productName', title: '产品名称', getValue: (row) => cell(row, 'productName') },
  { key: 'productCode', title: '产品编号', getValue: (row) => cell(row, 'productCode') },
  { key: 'specModel', title: '规格型号', getValue: (row) => cell(row, 'specModel') },
  { key: 'material', title: '材质', getValue: (row) => cell(row, 'material') },
  { key: 'lineReturnQty', title: '处理数量', getValue: (row) => qtyWithUnit(row) },
  { key: 'shipWarehouse', title: '出货仓库', getValue: (row) => cell(row, 'shipWarehouse') },
  { key: 'creator', title: '创建人', getValue: (row) => cell(row, 'creator') },
  { key: 'createdAt', title: '创建时间', getValue: (row) => formatDateTime(row.createdAt) },
  { key: 'updater', title: '更新人', getValue: (row) => cell(row, 'updater') },
  { key: 'updatedAt', title: '更新时间', getValue: (row) => formatDateTime(row.updatedAt) },
]
