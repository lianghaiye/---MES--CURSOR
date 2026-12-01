<template>
  <!-- 成品 / 半成品入库「关联单据」Tab：只读展示入库单关联的工单 -->
  <a-table
    :columns="columns"
    :data-source="rows"
    row-key="key"
    size="small"
    bordered
    :pagination="false"
    :scroll="{ x: scrollX }"
    :locale="{ emptyText: '暂无关联工单' }"
  >
    <template #bodyCell="{ column, record: row, index }">
      <template v-if="column.key === 'index'">{{ index + 1 }}</template>
      <template v-else-if="column.key === 'code'">
        <a v-if="row.code" class="link-code" @click.prevent="goWorkOrder(row)">{{ row.code }}</a>
        <span v-else>—</span>
      </template>
      <template v-else-if="column.key === 'salesOrderNo'">
        {{ row.salesOrderNo || '—' }}
      </template>
      <template v-else-if="column.key === 'inboundQty'">
        {{ row.inboundQty == null ? '—' : formatQty(row.inboundQty) }}
      </template>
      <template v-else-if="column.key === 'batchNos'">
        {{ row.batchNos?.length ? row.batchNos.join('、') : '—' }}
      </template>
      <template v-else>
        {{ (column.dataIndex && row[column.dataIndex]) || '—' }}
      </template>
    </template>
  </a-table>
</template>

<script>
export default { name: 'InboundRelatedWorkOrderTable' }
</script>

<script setup>
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { useTabs } from '@/composables/useTabs'
import { formatQty } from '@/utils/numberFormat'
import { INBOUND_RELATED_WORK_ORDER_COLUMNS } from '@/utils/inboundWorkOrders'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'

// rows 由父组件经 listInboundRelatedWorkOrderRows 解析后传入，本组件只负责展示与跳转
defineProps({
  rows: { type: Array, default: () => [] },
})

const router = useRouter()
const { openTab } = useTabs()

// 列定义与横向滚动宽度（各列 width 之和，供表格横向滚动）
const columns = INBOUND_RELATED_WORK_ORDER_COLUMNS
const scrollX = columns.reduce((s, c) => s + (c.width || 100), 0)

/**
 * 跳转工单列表并定位到该工单。
 * 总装工单与生产工单分属两个列表页，需先判断工单在哪个库里。
 */
function goWorkOrder(row) {
  const code = String(row?.code || '')
  if (!code) return
  const inAssembly = assemblyWorkOrderState.orders.some((o) => o.id === row.id || o.code === code)
  const inProduction = workOrderState.orders.some((o) => o.id === row.id || o.code === code)
  // 两个库都找不到（例如工单已被删除）时不跳转，给出提示
  if (!inAssembly && !inProduction) {
    message.info('未找到关联工单')
    return
  }
  const basePath = inAssembly ? '/production/assembly-work-orders' : '/production/work-orders'
  openTab(`${basePath}?code=${encodeURIComponent(code)}`, `工单 ${code}`)
  router.push({ path: basePath, query: { code } })
}
</script>

<style lang="less" scoped>
.link-code {
  color: #1677ff;
  cursor: pointer;
}
</style>
