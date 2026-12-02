<template>
  <!-- 销售变更单独立详情（只读），不跳转销售订单详情 -->
  <SalesPriceChangeModal
    page-mode
    read-only
    list-path="/sales/order-changes"
    :sales-order="salesOrder"
    :pending-change="changeRecord"
  />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { getPriceChangeById, salesPriceChangeState } from '@/store/salesPriceChangeStore'
import { getSalesOrderById } from '@/store/salesOrderStore'
import SalesPriceChangeModal from './components/SalesPriceChangeModal.vue'

defineOptions({ name: 'SalesOrderChangeDetailView' })

const route = useRoute()

const changeRecord = computed(() => {
  void salesPriceChangeState.orders
  return getPriceChangeById(route.params.id)
})

const salesOrder = computed(() => getSalesOrderById(changeRecord.value?.salesOrderId))
</script>
