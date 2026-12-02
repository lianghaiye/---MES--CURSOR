<template>
  <!-- 外协变更单独立详情（只读），不跳转外协订单详情 -->
  <OutsourcingPriceChangeModal
    page-mode
    read-only
    list-path="/procurement/outsourcing-order-changes"
    :outsourcing-order="outsourcingOrder"
    :pending-change="changeRecord"
  />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  getOutsourcingPriceChangeById,
  outsourcingPriceChangeState,
} from '@/store/outsourcingPriceChangeStore'
import { getOutsourcingOrderById } from '@/store/outsourcingOrderStore'
import OutsourcingPriceChangeModal from './components/OutsourcingPriceChangeModal.vue'

defineOptions({ name: 'OutsourcingOrderChangeDetailView' })

const route = useRoute()

const changeRecord = computed(() => {
  void outsourcingPriceChangeState.orders
  return getOutsourcingPriceChangeById(route.params.id)
})

const outsourcingOrder = computed(() =>
  getOutsourcingOrderById(changeRecord.value?.outsourcingOrderId),
)
</script>
