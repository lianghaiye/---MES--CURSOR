<template>
  <!-- 备件选择：默认多选；modeSingle 时单选（完工逐行用量） -->
  <a-select
    :value="selectValue"
    :mode="modeSingle ? undefined : 'multiple'"
    allow-clear
    show-search
    option-filter-prop="label"
    :options="options"
    :placeholder="placeholder"
    :size="size"
    style="width: 100%"
    @update:value="onUpdate"
  />
</template>

<script>
export default { name: 'SparePartSelect' }
</script>

<script setup>
import { computed } from 'vue'
import {
  equipmentSparePartState,
  listEnabledSparePartOptions,
} from '@/store/equipmentSparePartStore'

const props = defineProps({
  /** 多选：id[]；单选：仍建议传 id[]（0~1 项），便于父组件统一 */
  modelValue: { type: [Array, String], default: () => [] },
  placeholder: { type: String, default: '请选择备件' },
  size: { type: String, default: 'small' },
  /** true = 单选 */
  modeSingle: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const extraIds = computed(() => {
  if (Array.isArray(props.modelValue)) return props.modelValue
  return props.modelValue ? [props.modelValue] : []
})

const selectValue = computed(() => {
  if (props.modeSingle) {
    const ids = extraIds.value
    return ids[0] || undefined
  }
  return Array.isArray(props.modelValue) ? props.modelValue : []
})

const options = computed(() => {
  void equipmentSparePartState.parts.length
  return listEnabledSparePartOptions(extraIds.value)
})

function onUpdate(v) {
  if (props.modeSingle) {
    emit('update:modelValue', v ? [v] : [])
    return
  }
  emit('update:modelValue', v || [])
}
</script>
