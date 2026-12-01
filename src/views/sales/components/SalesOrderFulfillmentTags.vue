<template>
  <a-space :size="4" wrap class="fulfillment-tags">
    <a-tag v-for="part in parts" :key="part" :color="salesFulfillmentPartColor(part)">
      {{ part }}
    </a-tag>
  </a-space>
</template>

<script setup>
import { computed } from 'vue'
import {
  resolveSalesOrderFulfillmentParts,
  salesFulfillmentPartColor,
} from '@/utils/salesOrderFulfillmentStatus'

const props = defineProps({
  order: { type: Object, default: null },
})

/** 未发货 / 已签收一个标签；部分发货、已发货再跟上当前出库状态 */
const parts = computed(() => resolveSalesOrderFulfillmentParts(props.order))
</script>

<style scoped>
.fulfillment-tags {
  row-gap: 4px;
}
</style>
