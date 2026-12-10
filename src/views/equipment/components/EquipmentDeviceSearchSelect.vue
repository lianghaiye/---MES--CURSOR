<template>
  <a-select
    :value="modelValue || undefined"
    show-search
    allow-clear
    :size="size"
    :placeholder="placeholder"
    :disabled="disabled"
    style="width: 100%"
    :filter-option="false"
    :options="displayOptions"
    :dropdown-match-select-width="320"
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
    :title="pickerTitle"
    :multiple="false"
    :selected-ids="modelValue ? [modelValue] : []"
    :exclude-scrapped="excludeScrapped"
    @confirm="onPickedFromModal"
  />
</template>

<script>
export default { name: 'EquipmentDeviceSearchSelect' }
</script>

<script setup>
/**
 * 设备名称单选：下拉边搜边选 + 「选择更多」弹窗（列表筛选用）
 */
import { computed, ref } from 'vue'
import { EQUIPMENT_STATUS } from '@/mock/equipmentSeed'
import { equipmentState, getDeviceById } from '@/store/equipmentStore'
import SelectEquipmentDeviceModal from './SelectEquipmentDeviceModal.vue'

const QUICK_LIMIT = 8
const SEARCH_LIMIT = 50

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请选择设备名称' },
  size: { type: String, default: 'small' },
  disabled: { type: Boolean, default: false },
  excludeScrapped: { type: Boolean, default: false },
  pickerTitle: { type: String, default: '选择设备' },
})

const emit = defineEmits(['update:modelValue', 'change'])

const pickerOpen = ref(false)
const searchKeyword = ref('')

const allOptions = computed(() => {
  void equipmentState.devices.length
  return (equipmentState.devices || [])
    .filter((d) => {
      if (!props.excludeScrapped) return true
      return d.status !== EQUIPMENT_STATUS.SCRAPPED || d.id === props.modelValue
    })
    .map((d) => ({
      value: d.id,
      label: d.name || d.code || d.id,
      code: d.code || '',
      name: d.name || '',
    }))
})

const displayOptions = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  let list = allOptions.value
  if (kw) {
    list = list.filter((opt) => {
      const hay = `${opt.label} ${opt.code} ${opt.name}`.toLowerCase()
      return hay.includes(kw)
    })
  }
  const sliced = kw ? list.slice(0, SEARCH_LIMIT) : list.slice(0, QUICK_LIMIT)
  const selected = props.modelValue
  if (selected && !sliced.some((opt) => opt.value === selected)) {
    const hit = allOptions.value.find((opt) => opt.value === selected)
    if (hit) return [hit, ...sliced]
    const d = getDeviceById(selected)
    if (d) {
      return [
        { value: d.id, label: d.name || d.code || d.id, code: d.code || '', name: d.name || '' },
        ...sliced,
      ]
    }
  }
  return sliced
})

function emitValue(id) {
  const next = id ? String(id) : ''
  emit('update:modelValue', next)
  emit('change', next)
}

function onSearch(keyword) {
  searchKeyword.value = keyword
}

function onDropdownVisibleChange(visible) {
  if (!visible) searchKeyword.value = ''
}

function onSelectChange(nextValue) {
  emitValue(nextValue || '')
}

function openPicker() {
  if (props.disabled) return
  pickerOpen.value = true
}

function onPickedFromModal(ids) {
  const id = Array.isArray(ids) ? ids[0] : ids
  emitValue(id || '')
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
