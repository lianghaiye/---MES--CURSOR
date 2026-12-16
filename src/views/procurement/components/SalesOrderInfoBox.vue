<template>
  <div v-if="order" class="sales-order-info-box">
    <span v-for="(item, idx) in items" :key="item.key" class="info-piece">
      <template v-if="idx > 0"><span class="info-sep">/</span></template>
      <span class="info-label">{{ item.label }}</span>
      <span class="info-value">{{ item.value }}</span>
    </span>
  </div>
</template>

<script>
export default { name: 'SalesOrderInfoBox' }
</script>

<script setup>
import { computed } from 'vue'
import { findSalesOrderByOrderNo, salesOrderState } from '@/store/salesOrderStore'

const props = defineProps({
  orderNo: { type: String, default: '' },
})

const order = computed(() => {
  void salesOrderState.orders
  return findSalesOrderByOrderNo(props.orderNo)
})

function resolveDeliveryDate(so) {
  if (!so) return '—'
  const header = String(so.deliveryDate || '').trim()
  if (header) return header
  const dates = (so.lineItems || [])
    .map((l) => String(l.deliveryDate || '').trim())
    .filter(Boolean)
    .sort()
  return dates[0] || '—'
}

function display(val) {
  const s = String(val ?? '').trim()
  return s || '—'
}

const items = computed(() => {
  const so = order.value
  if (!so) return []
  return [
    { key: 'orderNo', label: '订单号', value: display(so.orderNo) },
    { key: 'customerName', label: '客户名称', value: display(so.customerName) },
    { key: 'deliveryDate', label: '交期', value: resolveDeliveryDate(so) },
    { key: 'salesperson', label: '业务员', value: display(so.salesperson) },
  ]
})
</script>

<style lang="less" scoped>
.sales-order-info-box {
  width: fit-content;
  max-width: 100%;
  margin-top: 0;
  margin-bottom: 0;
  margin-left: auto;
  padding: 1px 8px;
  background: #e6f4ff;
  border: 1px solid #91caff;
  border-radius: 4px;
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 0 2px;
  line-height: 20px;
  font-size: 12px;
  min-height: 24px;
}

.info-piece {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  white-space: nowrap;
}

.info-sep {
  margin: 0 6px 0 4px;
  color: rgba(0, 0, 0, 0.25);
}

.info-label {
  color: rgba(0, 0, 0, 0.45);
}

.info-value {
  color: rgba(0, 0, 0, 0.88);
}
</style>
