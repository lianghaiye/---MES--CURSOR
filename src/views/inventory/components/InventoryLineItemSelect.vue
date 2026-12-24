<template>
  <a-select
    :value="selectValue"
    mode="multiple"
    show-search
    allow-clear
    size="small"
    :placeholder="placeholder"
    style="width: 100%"
    :filter-option="false"
    :options="displayOptions"
    :dropdown-match-select-width="360"
    :max-tag-count="dropdownOpen ? 0 : 1"
    @search="onSearch"
    @dropdown-visible-change="onDropdownVisibleChange"
    @change="onSelectChange"
  >
    <template #dropdownRender="{ menuNode: menu }">
      <div>
        <component :is="menu" />
        <a-divider style="margin: 4px 0" />
        <div class="footer-row">
          <span class="search-more-row" @mousedown.prevent @click="openPicker">搜索更多...</span>
          <a-button
            v-if="dropdownOpen && draftKeys.length"
            type="link"
            size="small"
            @mousedown.prevent
            @click="commitDraft"
          >
            确定 ({{ draftKeys.length }})
          </a-button>
        </div>
      </div>
    </template>
  </a-select>

  <SelectBomMaterialModal
    v-model:open="pickerOpen"
    title="选择产品"
    :multiple="true"
    hide-add-material
    :include-spu-templates="!isSpareSource"
    :spu-can-sell-only="false"
    :enable-catalog-source-filter="enableCatalogSourceFilter"
    :default-catalog-source="catalogSource"
    @selected="onPicked"
  />
</template>

<script setup>
/**
 * 明细行选料：下拉多选 +「搜索更多」多选；提交 select-many
 * 关闭下拉或点「确定」时提交；展示上关闭后只回显当前行编码
 */
import { computed, ref } from 'vue'
import { buildBomSubItemPickerRows, filterBomSubItemPickerRows } from '@/utils/bomSubItemPicker'
import SelectBomMaterialModal from '@/views/product-process/components/SelectBomMaterialModal.vue'
import {
  PICKER_SOURCE_PRODUCT,
  buildSparePartPickerRows,
  isSparePickerSource,
} from '@/utils/purchasePickerSource'
import { equipmentSparePartState } from '@/store/equipmentSparePartStore'

const props = defineProps({
  value: { type: String, default: '' },
  fallbackName: { type: String, default: '' },
  placeholder: { type: String, default: '搜索编码/名称' },
  /** 采购选品默认来源 */
  catalogSource: { type: String, default: PICKER_SOURCE_PRODUCT },
  enableCatalogSourceFilter: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'select-many', 'clear'])

const pickerOpen = ref(false)
const searchKeyword = ref('')
const dropdownOpen = ref(false)
/** 下拉打开期间勾选的编码 */
const draftKeys = ref([])
const DROPDOWN_LIMIT = 8

const isSpareSource = computed(
  () => props.enableCatalogSourceFilter && isSparePickerSource(props.catalogSource),
)

const allRows = computed(() => {
  if (isSpareSource.value) {
    void equipmentSparePartState.parts
    return buildSparePartPickerRows()
  }
  return buildBomSubItemPickerRows({
    skipSubItemCount: true,
    includeSpuTemplates: true,
    spuCanSellOnly: false,
  })
})

const selectValue = computed(() => {
  if (dropdownOpen.value) return draftKeys.value
  return props.value ? [props.value] : []
})

const displayOptions = computed(() => {
  const kw = searchKeyword.value.trim()
  const filtered = filterBomSubItemPickerRows(allRows.value, kw)
  const sliced = kw ? filtered.slice(0, 50) : filtered.slice(0, DROPDOWN_LIMIT)
  const options = sliced.map((row) => ({
    label: `[${row.code}] ${row.name}`,
    value: row.code,
    item: row,
  }))
  const codesToKeep = new Set([
    ...(dropdownOpen.value ? draftKeys.value : []),
    ...(props.value ? [props.value] : []),
  ])
  for (const code of codesToKeep) {
    if (!code || options.some((o) => o.value === code)) continue
    const hit = allRows.value.find((r) => r.code === code)
    options.unshift({
      label: hit ? `[${hit.code}] ${hit.name}` : props.fallbackName || code,
      value: code,
      item: hit || null,
    })
  }
  return options
})

function resolveItemsByCodes(codes) {
  const list = []
  for (const code of codes || []) {
    const hit = allRows.value.find((r) => r.code === code)
    if (hit) list.push(hit)
  }
  return list
}

function emitMany(items) {
  const list = (Array.isArray(items) ? items : items ? [items] : []).filter(Boolean)
  if (!list.length) return
  emit('select-many', list)
  emit('select', list[0])
}

function onSearch(keyword) {
  searchKeyword.value = keyword
}

function onDropdownVisibleChange(open) {
  dropdownOpen.value = open
  if (open) {
    draftKeys.value = []
    searchKeyword.value = ''
    return
  }
  // 关闭下拉：若有勾选则提交
  if (draftKeys.value.length) {
    commitDraft()
  }
  searchKeyword.value = ''
}

function onSelectChange(keys) {
  if (!dropdownOpen.value) {
    // 关闭态点清空
    if (!keys || !keys.length) {
      emit('clear')
    }
    return
  }
  draftKeys.value = Array.isArray(keys) ? keys.filter(Boolean) : []
}

function commitDraft() {
  const items = resolveItemsByCodes(draftKeys.value)
  draftKeys.value = []
  dropdownOpen.value = false
  emitMany(items)
}

function openPicker() {
  pickerOpen.value = true
}

function mapPickedPayload(payload) {
  if (!payload) return null
  if (payload.pickType === 'spu' || payload.isSpuTemplate) return payload
  return (
    allRows.value.find(
      (r) => r.itemType === payload.itemType && String(r.itemId) === String(payload.id),
    ) ||
    allRows.value.find((r) => r.code === payload.code) ||
    payload
  )
}

function onPicked(items) {
  const raw = Array.isArray(items) ? items : items ? [items] : []
  const list = raw.map(mapPickedPayload).filter(Boolean)
  emitMany(list)
}
</script>

<script>
export default { name: 'InventoryLineItemSelect' }
</script>

<style lang="less" scoped>
.footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 8px;
}

.search-more-row {
  padding: 4px 8px;
  color: #1677ff;
  cursor: pointer;
  font-size: 13px;

  &:hover {
    background: #f5f5f5;
  }
}
</style>
