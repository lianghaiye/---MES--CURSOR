<template>
  <!-- 采购变更单独立详情（只读），不跳转采购订单详情 -->
  <PurchasePriceChangeModal
    page-mode
    read-only
    list-path="/procurement/order-changes"
    :purchase-order="purchaseOrder"
    :pending-change="changeRecord"
  />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  getPurchasePriceChangeById,
  purchasePriceChangeState,
} from '@/store/purchasePriceChangeStore'
import { getPurchaseOrderById } from '@/store/purchaseOrderStore'
import PurchasePriceChangeModal from './components/PurchasePriceChangeModal.vue'

defineOptions({ name: 'PurchaseOrderChangeDetailView' })

const route = useRoute()

const changeRecord = computed(() => {
  void purchasePriceChangeState.orders
  return getPurchasePriceChangeById(route.params.id)
})

const purchaseOrder = computed(() => getPurchaseOrderById(changeRecord.value?.purchaseOrderId))
</script>
