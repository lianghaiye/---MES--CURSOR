<template>
  <a-select
    :value="selectValue"
    :mode="multiple ? 'multiple' : undefined"
    show-search
    allow-clear
    size="small"
    :placeholder="placeholder"
    style="width: 100%"
    :filter-option="false"
    :options="displayOptions"
    :dropdown-match-select-width="320"
    :get-popup-container="getPopupContainer"
    :max-tag-count="multiple && dropdownOpen ? 0 : 1"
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
            v-if="multiple && dropdownOpen && draftKeys.length"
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
    :include-spu-templates="true"
    :multiple="multiple"
    :spu-can-sell-only="false"
    @selected="onPicked"
  />
</template>

<script setup>
/**
 * BOM 子件行选料：多选拆行由父组件 select-many + 去重处理
 */
import { computed, ref } from 'vue'
import { materialInfoState } from '@/store/materialInfoStore'
import { filterBomPickableMaterials, getBomPickableMaterials } from '@/utils/bomMaterialPicker'
import SelectBomMaterialModal from './SelectBomMaterialModal.vue'

const props = defineProps({
  value: { type: String, default: '' },
  fallbackName: { type: String, default: '' },
  placeholder: { type: String, default: '搜索编码/名称' },
  /** 替代件等场景可关多选 */
  multiple: { type: Boolean, default: true },
})

const emit = defineEmits(['select', 'select-many', 'clear', 'rename'])

const pickerOpen = ref(false)
const searchKeyword = ref('')
const dropdownOpen = ref(false)
const draftKeys = ref([])
const DROPDOWN_LIMIT = 8

const selectValue = computed(() => {
  if (props.multiple) {
    if (dropdownOpen.value) return draftKeys.value
    return props.value ? [props.value] : []
  }
  return props.value || undefined
})

const displayOptions = computed(() => {
  void materialInfoState.materials
  const kw = searchKeyword.value.trim()
  const filtered = filterBomPickableMaterials(null, kw)
  const sliced = kw ? filtered.slice(0, 50) : filtered.slice(0, DROPDOWN_LIMIT)
  const options = sliced.map((m) => ({
    value: m.code,
    label: `[${m.code}] ${m.name}`,
    material: m,
  }))
  const codesToKeep = new Set([
    ...(props.multiple && dropdownOpen.value ? draftKeys.value : []),
    ...(props.value ? [props.value] : []),
  ])
  for (const code of codesToKeep) {
    if (!code || options.some((o) => o.value === code)) continue
    const hit = getBomPickableMaterials().find((m) => m.code === code)
    options.unshift({
      value: code,
      label: hit ? `[${hit.code}] ${hit.name}` : props.fallbackName || code,
      material: hit || null,
    })
  }
  return options
})

function getPopupContainer() {
  return document.body
}

function resolveMaterials(codes) {
  const all = getBomPickableMaterials()
  const list = []
  for (const code of codes || []) {
    const hit = all.find((m) => m.code === code)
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
  searchKeyword.value = keyword ?? ''
}

function onDropdownVisibleChange(open) {
  dropdownOpen.value = open
  if (!props.multiple) {
    if (!open) searchKeyword.value = ''
    return
  }
  if (open) {
    draftKeys.value = []
    searchKeyword.value = ''
    return
  }
  if (draftKeys.value.length) commitDraft()
  searchKeyword.value = ''
}

function onSelectChange(keys) {
  if (!props.multiple) {
    if (!keys) {
      emit('clear')
      emit('rename', '')
      return
    }
    const code = Array.isArray(keys) ? keys[0] : keys
    const items = resolveMaterials(code ? [code] : [])
    if (items.length) emitMany(items)
    return
  }
  if (!dropdownOpen.value) {
    if (!keys || !keys.length) {
      emit('clear')
      emit('rename', '')
    }
    return
  }
  draftKeys.value = Array.isArray(keys) ? keys.filter(Boolean) : []
}

function commitDraft() {
  const items = resolveMaterials(draftKeys.value)
  draftKeys.value = []
  dropdownOpen.value = false
  emitMany(items)
}

function openPicker() {
  pickerOpen.value = true
}

function onPicked(items) {
  const raw = Array.isArray(items) ? items : items ? [items] : []
  if (!props.multiple) {
    emitMany(raw.slice(0, 1))
    return
  }
  emitMany(raw)
}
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
