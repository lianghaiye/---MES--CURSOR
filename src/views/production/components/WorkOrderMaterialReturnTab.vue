<template>
  <div class="wo-info-tab">
    <div class="tab-title">退料信息</div>
    <a-table
      size="small"
      bordered
      row-key="id"
      :columns="columns"
      :data-source="rows"
      :pagination="false"
      :scroll="{ x: 1100 }"
      :locale="{ emptyText: '暂无退料信息' }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'returnNo'">
          <a class="link" @click="openReturn(record)">{{ record.returnNo }}</a>
        </template>
        <template v-else-if="column.key === 'auditStatus'">
          <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus || '—' }}</a-tag>
        </template>
        <template v-else-if="column.key === 'outboundNo'">
          <a v-if="record.outboundId" class="link" @click="openOutbound(record)">{{
            record.outboundDocNo
          }}</a>
          <span v-else>{{ record.outboundDocNo || '—' }}</span>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTabs } from '@/composables/useTabs'
import { listMaterialReturnsByWorkOrder } from '@/store/materialReturnStore'

const props = defineProps({
  workOrder: { type: Object, required: true },
})

const router = useRouter()
const { openTab } = useTabs()

const rows = computed(() =>
  listMaterialReturnsByWorkOrder(props.workOrder).map((r, idx) => ({
    ...r,
    index: idx + 1,
  })),
)

const columns = [
  { title: '序号', dataIndex: 'index', width: 64 },
  { title: '状态', key: 'auditStatus', width: 100 },
  { title: '退料单号', key: 'returnNo', width: 150 },
  { title: '退料方式', dataIndex: 'modeLabel', width: 110 },
  { title: '数量', dataIndex: 'totalQty', width: 80, align: 'right' },
  { title: '出库单号', key: 'outboundNo', width: 160 },
  { title: '出库状态', dataIndex: 'outboundStatus', width: 90 },
  { title: '申请人', dataIndex: 'applicant', width: 90 },
  { title: '申请时间', dataIndex: 'createdAt', width: 160 },
]

function auditColor(status) {
  if (status === '审核通过') return 'success'
  if (status === '审核驳回') return 'error'
  return 'warning'
}

function openReturn(record) {
  const path = `/production/material-return/${record.id}`
  openTab({ path, title: '退料申请详情' })
  router.push(path)
}

function openOutbound(record) {
  if (!record.outboundId) return
  const path = `/inventory/outbound/${record.outboundId}`
  openTab({ path, title: '出库单详情' })
  router.push(path)
}
</script>

<style lang="less" scoped>
.wo-info-tab {
  .tab-title {
    font-weight: 600;
    margin-bottom: 10px;
  }
  .link {
    color: #1677ff;
    cursor: pointer;
  }
}
</style>
