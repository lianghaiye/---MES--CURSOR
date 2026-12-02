<template>
  <!-- 多根片段：按可见 key 顺序吐出各具名插槽，作为 ListFilterBar 网格的直接子节点 -->
  <template v-for="key in keys" :key="key">
    <slot :name="key" />
  </template>
</template>

<script>
export default { name: 'ListFilterFields' }
</script>

<script setup>
/**
 * 按 visibleFilterKeys 顺序渲染各条件插槽。
 * 用法：每个条件一个 #key 插槽，内放单个 a-form-item。
 */
defineProps({
  /** 当前可见且已排序的字段 key 列表 */
  keys: { type: Array, default: () => [] },
})
</script>
