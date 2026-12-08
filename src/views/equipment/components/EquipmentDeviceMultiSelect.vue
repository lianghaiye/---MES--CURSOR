<template>
  <a-select
    :value="modelValue"
    mode="multiple"
    show-search
    allow-clear
    :size="size"
    :placeholder="placeholder"
    :disabled="disabled"
    style="width: 100%"
    :filter-option="false"
    :options="displayOptions"
    :max-tag-count="maxTagCount"
    option-filter-prop="label"
    @search="onSearch"
    @dropdown-visible-change="onDropdownVisibleChange"
    @change="onSelectChange"
  >
    <template #dropdownRender="{ menuNode: menu }">
      <div>
        <component :is="menu" />
        <template v-if="!disabled">
          <a-divider style="margin: 4px 0" />
          <div class="search-more-row" @mousedown.prevent @click="openPicker">选择更多</div>
        </template>
      </div>
    </template>
  </a-select>

  <SelectEquipmentDeviceModal
    v-model:open="pickerOpen"
    :selected-ids="modelValue"
    :exclude-scrapped="excludeScrapped"
    @confirm="onPickedFromModal"
  />
</template>

<script>
export default { name: 'EquipmentDeviceMultiSelect' }
</script>

<script setup>
/**
 * 适用设备多选：下拉边搜边选 + 「选择更多」弹窗
 * 对齐 CustomerSelect / SalesOrderMultiSearchSelect
 */
import { computed, ref } from 'vue'
import { EQUIPMENT_STATUS } from '@/mock/equipmentSeed'
import { equipmentState } from '@/store/equipmentStore'
import SelectEquipmentDeviceModal from './SelectEquipmentDeviceModal.vue'

const QUICK_LIMIT = 8
const SEARCH_LIMIT = 50

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  placeholder: { type: String, default: '搜索编码/名称，可多选；空=全部设备匹配方案' },
  size: { type: String, default: 'small' },
  disabled: { type: Boolean, default: false },
  maxTagCount: { type: [Number, String], default: 3 },
  excludeScrapped: { type: Boolean, default: true },
})

const emit = defineEmits(['update:modelValue', 'change'])

const pickerOpen = ref(false)
const searchKeyword = ref('')

const allOptions = computed(() => {
  void equipmentState.devices.length
  const selected = new Set(props.modelValue || [])
  return (equipmentState.devices || [])
    .filter((d) => {
      if (!props.excludeScrapped) return true
      if (d.status !== EQUIPMENT_STATUS.SCRAPPED) return true
      return selected.has(d.id)
    })
    .map((d) => ({
      value: d.id,
      label: `${d.code || ''} ${d.name || ''}`.trim() || d.id,
      code: d.code || '',
      name: d.name || '',
      category: d.category || '',
      status: d.status || '',
    }))
})

const displayOptions = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  let list = allOptions.value
  if (kw) {
    list = list.filter((opt) => {
      const hay = `${opt.label} ${opt.code} ${opt.name} ${opt.category}`.toLowerCase()
      return hay.includes(kw)
    })
  }
  const sliced = kw ? list.slice(0, SEARCH_LIMIT) : list.slice(0, QUICK_LIMIT)
  const selected = props.modelValue || []
  const ensure = []
  selected.forEach((id) => {
    if (sliced.some((opt) => opt.value === id)) return
    const hit = allOptions.value.find((opt) => opt.value === id)
    if (hit) ensure.push(hit)
  })
  return [...ensure, ...sliced].map((opt) => ({ label: opt.label, value: opt.value }))
})

function onSearch(keyword) {
  searchKeyword.value = keyword
}

function onDropdownVisibleChange(visible) {
  if (!visible) searchKeyword.value = ''
}

function onSelectChange(nextValue) {
  const ids = Array.isArray(nextValue) ? nextValue.filter(Boolean) : []
  emit('update:modelValue', ids)
  emit('change', ids)
}

function openPicker() {
  if (props.disabled) return
  pickerOpen.value = true
}

function onPickedFromModal(ids) {
  const next = Array.isArray(ids) ? ids.filter(Boolean) : []
  emit('update:modelValue', next)
  emit('change', next)
}
</script>

<style lang="less" scoped>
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
