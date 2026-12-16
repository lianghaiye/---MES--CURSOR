<template>
  <a-auto-complete
    :value="draft"
    :options="displayOptions"
    allow-clear
    size="small"
    class="contract-line-product-select"
    placeholder="输入名称/编码搜索"
    :filter-option="false"
    :dropdown-match-select-width="360"
    :get-popup-container="getPopupContainer"
    @search="onSearch"
    @select="onSelectOption"
    @change="onDraftChange"
    @blur="onBlur"
    @dropdown-visible-change="onDropdownVisibleChange"
  >
    <template #dropdownRender="{ menuNode: menu }">
      <div>
        <component :is="menu" />
        <a-divider style="margin: 4px 0" />
        <div class="search-more-row" @mousedown.prevent @click="onMore">选择更多</div>
      </div>
    </template>
  </a-auto-complete>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { productInfoState } from '@/store/productInfoStore'
import { buildBomSubItemPickerRows, filterBomSubItemPickerRows } from '@/utils/bomSubItemPicker'

const props = defineProps({
  productId: { type: String, default: '' },
  productName: { type: String, default: '' },
  productCode: { type: String, default: '' },
  /** 已从主数据选定：失焦恢复名称，避免搜索词覆盖 */
  fromMaster: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'update:productName', 'clear', 'more'])

const DROPDOWN_LIMIT = 8
const draft = ref(props.productName || '')
const searchKeyword = ref('')
const selecting = ref(false)
const openingMore = ref(false)

const productRows = computed(() => {
  void productInfoState.products
  return buildBomSubItemPickerRows({ skipSubItemCount: true }).filter(
    (row) => row.itemType === '产品' && !row.isSpuTemplate,
  )
})

const displayOptions = computed(() => {
  const kw = searchKeyword.value.trim()
  const filtered = filterBomSubItemPickerRows(productRows.value, kw)
  const sliced = kw ? filtered.slice(0, 50) : filtered.slice(0, DROPDOWN_LIMIT)
  const options = sliced.map((row) => ({
    value: row.rowKey,
    label: `[${row.code || '—'}] ${row.name}`,
    item: row,
  }))
  if (props.productId && !options.some((opt) => opt.item?.itemId === props.productId)) {
    const hit = productRows.value.find((row) => row.itemId === props.productId)
    options.unshift({
      value: hit?.rowKey || props.productId,
      label: props.productCode
        ? `[${props.productCode}] ${props.productName || ''}`
        : props.productName || props.productId,
      item: hit || null,
    })
  }
  return options
})

watch(
  () => props.productName,
  (val) => {
    if (selecting.value) return
    draft.value = val || ''
  },
)

function getPopupContainer() {
  return document.body
}

function onSearch(keyword) {
  searchKeyword.value = keyword ?? ''
}

function onDropdownVisibleChange(open) {
  if (open) {
    nextTick(() => {
      searchKeyword.value = ''
    })
    return
  }
  searchKeyword.value = ''
}

function onSelectOption(value, option) {
  selecting.value = true
  const item =
    option?.item || productRows.value.find((row) => row.rowKey === value) || null
  if (!item) {
    selecting.value = false
    return
  }
  emit('select', {
    id: item.itemId,
    code: item.code,
    name: item.name,
    specModel: item.specModel || '',
    material: item.material || '',
    inventoryUnit: item.inventoryUnit || '',
    unitPrice: item.unitPrice,
    pickType: 'sku',
  })
  nextTick(() => {
    draft.value = item.name || ''
    selecting.value = false
    searchKeyword.value = ''
  })
}

function onDraftChange(val) {
  if (selecting.value) return
  const next = val ?? ''
  draft.value = next
  searchKeyword.value = next
  if (!next) emit('clear')
}

function onBlur() {
  if (selecting.value || openingMore.value) {
    openingMore.value = false
    if (props.fromMaster) draft.value = props.productName || ''
    return
  }
  if (props.fromMaster) {
    draft.value = props.productName || ''
    return
  }
  emit('update:productName', String(draft.value || '').trim())
}

function onMore() {
  openingMore.value = true
  emit('more')
}
</script>

<script>
export default { name: 'ContractLineProductSelect' }
</script>

<style lang="less" scoped>
.contract-line-product-select {
  width: 100%;
}

.search-more-row {
  padding: 8px 12px;
  text-align: center;
  color: #1677ff;
  cursor: pointer;
  font-size: 13px;

  &:hover {
    background: #f5f5f5;
  }
}
</style>
