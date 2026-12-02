/**
 * 发料单打印预览：与领料单同款 sessionStorage + 新窗口预览。
 * 数据源为发料申请（issueOrders 扁平化行），非外协订单整单。
 */

const STORAGE_PREFIX = 'outsourcing-issue-print-preview:'

function formatPrintFieldValue(value) {
  if (value === 0) return '0'
  return String(value ?? '').trim()
}

function formatPrintQty(val) {
  if (val == null || val === '') return ''
  const n = Number(val)
  if (!Number.isFinite(n)) return String(val)
  if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n))
  return String(Math.round(n * 10000) / 10000)
}

/**
 * 构建单张发料单打印数据（含发料物料明细）。
 * @param {object} record - listOutsourcingIssueApplications 返回的发料申请
 */
export function buildOutsourcingIssueAppPrintPayload(record, options = {}) {
  if (!record) return null

  const lineItems = (record.lineItems || []).map((line, index) => {
    const applyQty = line.applyQty != null ? line.applyQty : line.issueQty ?? line.shipQty
    const unit = formatPrintFieldValue(line.unit)
    const qtyText = formatPrintQty(applyQty)
    // 申请数量与单位合并，如「37.5 kg」
    const applyQtyText = qtyText ? (unit ? `${qtyText} ${unit}` : qtyText) : ''
    return {
      seq: index + 1,
      productCode: formatPrintFieldValue(line.productCode || line.itemCode),
      productName: formatPrintFieldValue(line.productName || line.itemName),
      specModel: formatPrintFieldValue(line.specModel),
      material: formatPrintFieldValue(line.material),
      drawingNo: formatPrintFieldValue(line.drawingNo),
      applyQtyText,
      shipWarehouse: formatPrintFieldValue(line.shipWarehouse || record.shipWarehouse),
      sourceProductText: formatPrintFieldValue(line.sourceProductText),
      remark: formatPrintFieldValue(line.remark),
    }
  })

  const totalApplyQty = (record.lineItems || []).reduce((s, l) => {
    const q = l.applyQty != null ? l.applyQty : l.issueQty ?? l.shipQty
    return s + (Number(q) || 0)
  }, 0)

  const basicFields = [
    { label: '出库单号', value: record.outboundOrderNo || record.issueOrderNo },
    { label: '外协单号', value: record.outsourcingOrderNo },
    { label: '供应商', value: record.supplier },
    { label: '出库仓库', value: record.shipWarehouse },
    { label: '出库状态', value: record.outboundStatus },
    { label: '出货日期', value: record.shipDate },
    { label: '申请人', value: record.creator },
    { label: '申请时间', value: record.createdAt, span: 2 },
    { label: '备注', value: record.remark, wide: true },
  ].map((field) => ({
    ...field,
    value: formatPrintFieldValue(field.value === '—' ? '' : field.value),
  }))

  return {
    issueOrderNo: formatPrintFieldValue(record.issueOrderNo),
    title: '发料单',
    basicFields,
    lineItems,
    summary: {
      lineCount: String(lineItems.length),
      totalApplyQty: formatPrintQty(totalApplyQty || record.totalQty),
    },
    paper: options.paper || 'A4',
    orientation: options.orientation || 'portrait',
    printedAt: new Date().toISOString(),
  }
}

export function buildOutsourcingIssueAppBatchPrintPayload(records, options = {}) {
  const sheets = (records || [])
    .map((row) => buildOutsourcingIssueAppPrintPayload(row, options))
    .filter(Boolean)
  if (!sheets.length) return null
  return {
    sheets,
    paper: options.paper || 'A4',
    orientation: options.orientation || 'portrait',
    printedAt: new Date().toISOString(),
  }
}

export function saveOutsourcingIssuePrintPayload(payload) {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(payload))
  return key
}

export function loadOutsourcingIssuePrintPayload(key) {
  if (!key) return null
  const raw = sessionStorage.getItem(STORAGE_PREFIX + key)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function openOutsourcingIssuePrintPreview(router, payload, { autoPrint = false } = {}) {
  const key = saveOutsourcingIssuePrintPayload(payload)
  const query = { key }
  if (autoPrint) query.autoPrint = '1'
  const { href } = router.resolve({ name: 'procurement-outsourcing-issue-preview', query })
  window.open(href, '_blank')
}
