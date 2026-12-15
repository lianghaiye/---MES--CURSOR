<template>
  <div v-if="order" class="sales-order-info-box">
    <div class="info-grid-row">
      <div v-for="item in items" :key="item.key" class="info-grid-cell">
        <span class="info-label">{{ item.label }}</span>
        <span class="info-value">{{ item.value }}</span>
      </div>
    </div>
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
  width: 100%;
  margin-top: 4px;
  padding: 10px 12px;
  background: #e6f4ff;
  border: 1px solid #91caff;
  border-radius: 6px;
  box-sizing: border-box;

  .info-grid-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px 12px;
  }

  .info-grid-cell {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    line-height: 22px;
    font-size: 13px;
  }

  .info-label {
    flex: 0 0 auto;
    color: rgba(0, 0, 0, 0.45);
    white-space: nowrap;
  }

  .info-value {
    flex: 1;
    min-width: 0;
    color: rgba(0, 0, 0, 0.88);
    word-break: break-all;
  }
}
</style>
