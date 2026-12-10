/**
 * 明细行选料多选：当前行填第一项，其余插在当前行后
 */

/**
 * @param {object} opts
 * @param {object} opts.record 当前行
 * @param {object[]} opts.items 所选物料（已规范化）
 * @param {object[]} opts.lines 明细数组（可写）
 * @param {(item: object) => object} opts.createLine 由物料生成新行
 * @param {(record: object, item: object) => void} opts.applyToRecord 把物料写入当前行
 * @param {boolean} [opts.skipDuplicateByCode=false] 是否跳过明细中已有编码（BOM）
 * @param {(row: object) => string} [opts.getLineCode] 从明细行取编码
 * @param {(item: object) => string} [opts.getItemCode] 从选中项取编码
 * @returns {{ applied: number, skipped: number }}
 */
export function applyLineItemMultiPick(opts = {}) {
  const {
    record,
    items,
    lines,
    createLine,
    applyToRecord,
    skipDuplicateByCode = false,
    getLineCode = (row) => String(row?.itemCode || row?.materialCode || row?.code || '').trim(),
    getItemCode = (item) => String(item?.code || item?.itemCode || item?.materialCode || '').trim(),
  } = opts

  if (!record || !Array.isArray(lines) || typeof createLine !== 'function') {
    return { applied: 0, skipped: 0 }
  }
  if (typeof applyToRecord !== 'function') {
    return { applied: 0, skipped: 0 }
  }

  let list = (Array.isArray(items) ? items : items ? [items] : []).filter(Boolean)
  let skipped = 0

  if (skipDuplicateByCode) {
    const existing = new Set()
    for (const row of lines) {
      if (row === record || row?.id === record.id) continue
      const c = getLineCode(row)
      if (c) existing.add(c)
    }
    const keep = []
    for (const item of list) {
      const c = getItemCode(item)
      if (c && existing.has(c)) {
        skipped += 1
        continue
      }
      if (c) existing.add(c)
      keep.push(item)
    }
    list = keep
  }

  // 无编码的项仍允许落入（如部分 SPU 草稿），不强制跳过
  if (!list.length) return { applied: 0, skipped }

  applyToRecord(record, list[0])
  let applied = 1
  const baseIdx = lines.findIndex((r) => r === record || (r?.id != null && r.id === record.id))
  let insertAt = baseIdx >= 0 ? baseIdx + 1 : lines.length

  for (let i = 1; i < list.length; i += 1) {
    const row = createLine(list[i])
    if (!row) continue
    lines.splice(insertAt, 0, row)
    insertAt += 1
    applied += 1
  }

  return { applied, skipped }
}
