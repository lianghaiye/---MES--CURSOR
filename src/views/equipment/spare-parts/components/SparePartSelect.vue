<template>
  <!-- 备件多选：仅启用可选；已选停用项保留回显 -->
  <a-select
    :value="modelValue"
    mode="multiple"
    allow-clear
    show-search
    option-filter-prop="label"
    :options="options"
    :placeholder="placeholder"
    :size="size"
    style="width: 100%"
    @update:value="(v) => emit('update:modelValue', v || [])"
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
  modelValue: { type: Array, default: () => [] },
  placeholder: { type: String, default: '请选择备件' },
  size: { type: String, default: 'small' },
})
const emit = defineEmits(['update:modelValue'])

const options = computed(() => {
  void equipmentSparePartState.parts.length
  return listEnabledSparePartOptions(props.modelValue)
})
</script>
