/**
 * 领料明细「类别」展示：`(编码) 名称`，对齐主数据表单下拉（如「(004) 部件」）。
 */
import { materialInfoState } from '@/store/materialInfoStore'
import { productInfoState } from '@/store/productInfoStore'
import { findMaterialCategory } from '@/store/materialCategoryStore'
import { findProductCategory } from '@/store/productCategoryStore'

/** 拼类别文案；缺编码或缺名称时尽量保留已有一侧 */
function formatCategoryLabel(code, name) {
  const c = String(code || '').trim()
  const n = String(name || '').trim()
  if (c && n) return `(${c}) ${n}`
  if (n) return n
  if (c) return `(${c})`
  return ''
}

/** 从类别树节点或主数据散字段取文案 */
function labelFromCatOrFields(cat, fallbackCode, fallbackName) {
  if (cat?.code || cat?.title) return formatCategoryLabel(cat.code, cat.title)
  return formatCategoryLabel(fallbackCode, fallbackName)
}

/** 解析明细行对应的物料主数据 / 产品主数据 */
function resolveLineMaster(line) {
  const itemCode = String(line?.itemCode || line?.materialCode || '').trim()
  if (!itemCode) return { mat: null, prod: null }
  const mat = (materialInfoState.materials || []).find((m) => m.code === itemCode) || null
  const prod = (productInfoState.products || []).find((p) => p.code === itemCode) || null
  return { mat, prod }
}

/**
 * 单行物料类别 key（用于搜索下拉精确匹配）。
 * 优先明细行 categoryKey；否则反查物料/产品主数据上的类别 key。
 */
export function resolveMaterialReqLineCategoryKey(line) {
  if (!line) return ''
  const self = String(line.categoryKey || line.materialCategoryKey || '').trim()
  if (self) return self
  const { mat, prod } = resolveLineMaster(line)
  if (mat) return String(mat.materialCategoryKey || mat.categoryKey || '').trim()
  if (prod) {
    return String(
      prod.materialCategoryKey || prod.productCategoryKey || prod.categoryKey || '',
    ).trim()
  }
  return ''
}

/**
 * 单行物料类别文案。
 * 优先明细行自带 categoryCode/Name；否则按物料/产品编码反查主数据。
 */
export function resolveMaterialReqLineCategoryText(line) {
  if (!line) return '—'
  const self = formatCategoryLabel(line.categoryCode, line.categoryName)
  if (self) return self

  const { mat, prod } = resolveLineMaster(line)
  if (mat) {
    const cat = findMaterialCategory(mat.materialCategoryKey || mat.categoryKey)
    const text = labelFromCatOrFields(cat, mat.categoryCode, mat.categoryName)
    if (text) return text
  }
  if (prod) {
    const cat =
      findProductCategory(prod.productCategoryKey || prod.categoryKey) ||
      findMaterialCategory(prod.materialCategoryKey || prod.categoryKey)
    const text = labelFromCatOrFields(cat, prod.categoryCode, prod.categoryName)
    if (text) return text
  }
  return '—'
}

/** 单据视图：申请单下物料类别去重汇总 */
export function relatedCategoryText(record) {
  if (!record?.lines?.length) return '—'
  const list = [
    ...new Set(
      (record.lines || [])
        .map((l) => resolveMaterialReqLineCategoryText(l))
        .filter((t) => t && t !== '—'),
    ),
  ]
  return list.length ? list.join('、') : '—'
}
