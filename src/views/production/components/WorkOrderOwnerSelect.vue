<template>
  <a-select
    v-model:value="innerValue"
    show-search
    allow-clear
    option-filter-prop="label"
    :mode="multiple ? 'multiple' : undefined"
    :max-tag-count="multiple ? 'responsive' : undefined"
    :placeholder="placeholder"
    :size="size"
    :disabled="disabled"
    :options="selectOptions"
    :dropdown-match-select-width="true"
    style="width: 100%"
  >
    <template #dropdownRender="{ menuNode: menu }">
      <div>
        <component :is="menu" />
        <a-divider style="margin: 4px 0" />
        <div class="more-row" @mousedown.prevent @click="openPicker">
          <SearchOutlined />
          {{ props.moreText }}
        </div>
      </div>
    </template>
  </a-select>

  <SelectPersonModal
    v-model:open="pickerOpen"
    :selected="presetNames"
    :multiple="multiple"
    @confirm="onPicked"
  />
</template>

<script setup>
import { computed, ref } from 'vue'
import { SearchOutlined } from '@ant-design/icons-vue'
import { mockEmployees } from '@/mock/workOrderMaster'
import SelectPersonModal from './SelectPersonModal.vue'

const props = defineProps({
  modelValue: { type: [String, Array], default: '' },
  multiple: { type: Boolean, default: false },
  placeholder: { type: String, default: '请选择创建人' },
  size: { type: String, default: 'small' },
  moreText: { type: String, default: '选择更多' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'select'])

const pickerOpen = ref(false)

function asNameList(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v || '').trim()).filter(Boolean)
  }
  return String(val || '')
    .split(/[,，、;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

const selectOptions = computed(() => {
  const opts = mockEmployees.map((emp) => ({
    label: emp.name,
    value: emp.name,
  }))
  const current = asNameList(props.modelValue)
  current.forEach((name) => {
    if (name && !opts.some((o) => o.value === name)) {
      opts.unshift({ label: name, value: name })
    }
  })
  return opts
})

const innerValue = computed({
  get() {
    if (props.multiple) {
      const list = asNameList(props.modelValue)
      return list.length ? list : undefined
    }
    const single = asNameList(props.modelValue)[0] || ''
    return single || undefined
  },
  set(value) {
    if (props.multiple) {
      const list = Array.isArray(value) ? value.filter(Boolean) : []
      emit('update:modelValue', list)
      emit('select', list)
      return
    }
    if (!value) {
      emit('update:modelValue', '')
      emit('select', null)
      return
    }
    emit('update:modelValue', value)
    emit('select', value)
  },
})

const presetNames = computed(() => asNameList(props.modelValue))

function openPicker() {
  pickerOpen.value = true
}

function onPicked(names) {
  const list = (names || []).map((n) => String(n || '').trim()).filter(Boolean)
  if (!list.length) return
  if (props.multiple) {
    emit('update:modelValue', list)
    emit('select', list)
    return
  }
  emit('update:modelValue', list[0])
  emit('select', list[0])
}
</script>

<script>
export default { name: 'WorkOrderOwnerSelect' }
</script>

<style lang="less" scoped>
.more-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  color: #1677ff;
  cursor: pointer;
  font-size: 13px;

  &:hover {
    background: #f5f5f5;
  }
}
</style>
