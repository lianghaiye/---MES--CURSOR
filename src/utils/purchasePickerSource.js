/**
 * 采购选品来源：产品库 / 备件库
 * 备件采购默认备件库；其它采购类型默认产品库
 */

import { listEquipmentSpareParts } from '@/store/equipmentSparePartStore'

export const PICKER_SOURCE_PRODUCT = 'product'
export const PICKER_SOURCE_SPARE = 'spare'

export const PICKER_SOURCE_OPTIONS = [
  { label: '产品库', value: PICKER_SOURCE_PRODUCT },
  { label: '备件库', value: PICKER_SOURCE_SPARE },
]

export const SPARE_PURCHASE_TYPE = '备件采购'

/** 按采购类型给出默认选品来源 */
export function resolveDefaultPickerSource(purchaseType) {
  return String(purchaseType || '').trim() === SPARE_PURCHASE_TYPE
    ? PICKER_SOURCE_SPARE
    : PICKER_SOURCE_PRODUCT
}

export function isSparePickerSource(source) {
  return String(source || '').trim() === PICKER_SOURCE_SPARE
}

/** 备件台账 → 选品行（对齐 BOM 选品行字段） */
export function buildSparePartPickerRows() {
  return listEquipmentSpareParts({ archiveScope: 'active' })
    .filter((p) => p.status !== '停用')
    .map((p) => ({
      rowKey: `备件-${p.id}`,
      itemType: '备件',
      itemId: p.id,
      name: p.name || '',
      code: p.code || '',
      specModel: p.spec || p.specModel || '',
      categoryName: p.category || '',
      categoryKey: p.categoryId || '',
      parentCategoryKey: p.categoryId || '',
      material: p.material || '',
      drawingNo: '',
      inventoryUnit: p.unit || '件',
      purchaseUnit: p.unit || '件',
      unit: p.unit || '件',
      productAttribute: '',
      materialType: '备件',
      supplyForm: '外购件',
      weight: '',
      processRoute: '',
      defaultWarehouse: p.defaultWarehouseName || '',
      defaultSupplier: '',
      defaultWorkCenter: '',
      createdAt: p.createdAt || '',
      creator: p.creator || 'admin',
      unitPrice: Number(p.unitPrice) || 0,
      inputTaxRate: p.inputTaxRate ?? 13,
      subItemCount: 0,
      spuId: '',
      spuName: '',
      variantValues: {},
      materialGradeId: '',
      variantSummary: '',
      variantTooltip: '',
      isSpuTemplate: false,
      catalogKind: 'sku',
      catalogSource: PICKER_SOURCE_SPARE,
    }))
}

/** 备件主数据，供采购明细映射单位/税率 */
export function resolveSparePickerMaster(payload = {}) {
  const rows = buildSparePartPickerRows()
  const id = String(payload.id || payload.itemId || '').trim()
  const code = String(payload.code || '').trim()
  const hit =
    (id && rows.find((r) => String(r.itemId) === id)) ||
    (code && rows.find((r) => r.code === code)) ||
    null
  if (!hit) return payload
  return {
    ...hit,
    ...payload,
    inventoryUnit: hit.inventoryUnit || payload.inventoryUnit || payload.unit,
    purchaseUnit: hit.purchaseUnit || payload.purchaseUnit || payload.unit,
    unit: hit.unit || payload.unit,
    inputTaxRate: hit.inputTaxRate ?? payload.inputTaxRate ?? 13,
  }
}
