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
    :dropdown-match-select-width="true"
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

  <SelectPersonModal
    v-model:open="pickerOpen"
    :selected="presetNames"
    :multiple="false"
    @confirm="onPicked"
  />
</template>

<script setup>
import { computed, ref } from 'vue'
import { mockEmployees } from '@/mock/workOrderMaster'
import { salespersonOptions } from '@/mock/salesOrderOptions'
import SelectPersonModal from '@/views/production/components/SelectPersonModal.vue'

const QUICK_LIMIT = 8

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请选择业务员' },
  size: { type: String, default: 'small' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'change'])

const pickerOpen = ref(false)
const searchKeyword = ref('')

const allOptions = computed(() => {
  const names = []
  const push = (name) => {
    const n = String(name || '').trim()
    if (n && !names.includes(n)) names.push(n)
  }
  salespersonOptions.forEach(push)
  mockEmployees.forEach((emp) => push(emp.name))
  push(props.modelValue)
  return names.map((name) => ({ label: name, value: name }))
})

const displayOptions = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  const selected = props.modelValue
  let list = allOptions.value
  if (kw) {
    list = list.filter((opt) =>
      String(opt.label || '')
        .toLowerCase()
        .includes(kw),
    )
  }
  const sliced = kw ? list.slice(0, 50) : list.slice(0, QUICK_LIMIT)
  if (selected && !sliced.some((opt) => opt.value === selected)) {
    const hit = allOptions.value.find((opt) => opt.value === selected)
    if (hit) return [hit, ...sliced]
  }
  return sliced
})

function onSearch(keyword) {
  searchKeyword.value = keyword
}

function onDropdownVisibleChange(visible) {
  if (!visible) searchKeyword.value = ''
}

const presetNames = computed(() => {
  const name = String(props.modelValue || '').trim()
  return name ? [name] : []
})

function emitValue(next) {
  const val = next || ''
  emit('update:modelValue', val)
  emit('change', val)
}

function onSelectChange(nextValue) {
  emitValue(nextValue)
}

function openPicker() {
  if (props.disabled) return
  pickerOpen.value = true
}

function onPicked(names) {
  const name = String((names || [])[0] || '').trim()
  if (!name) return
  emitValue(name)
}
</script>

<script>
export default { name: 'SalespersonSelect' }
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
