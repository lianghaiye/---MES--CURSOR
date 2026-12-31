<template>
  <div class="material-return-detail-page">
    <div class="detail-sticky-bar">
      <div class="page-header">
        <div class="header-left">
          <template v-if="record">
            <a-button type="text" size="small" class="back-btn" @click="goBack">
              <ArrowLeftOutlined />
            </a-button>
            <span class="order-no">{{ record.returnNo }}</span>
            <a-tag>{{ record.modeLabel }}</a-tag>
            <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus }}</a-tag>
            <a-tag>{{ record.outboundStatus || '—' }}</a-tag>
          </template>
          <span v-else class="order-no">退料申请详情</span>
        </div>
        <a-space :size="8">
          <template v-if="record?.auditStatus === MATERIAL_RETURN_AUDIT.PENDING">
            <a-button type="primary" size="small" @click="onApprove">审核通过</a-button>
            <a-button danger size="small" @click="onReject">审核驳回</a-button>
          </template>
          <a-button size="small" @click="goBack">返回列表</a-button>
        </a-space>
      </div>
      <div v-if="record" class="detail-tabs-wrap">
        <a-tabs
          v-model:active-key="activeTab"
          class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
        >
          <a-tab-pane key="basic" tab="基本信息" />
          <a-tab-pane key="outbound" tab="出入库信息" />
          <a-tab-pane key="operationLog" tab="操作日志" />
        </a-tabs>
      </div>
    </div>

    <div v-if="!record" class="tab-body">
      <a-empty description="退料单不存在或已删除" />
    </div>
    <div v-else class="tab-body">
      <DetailOperationLogTab v-if="activeTab === 'operationLog'" :record="record" doc-label="退料单" />

      <template v-if="activeTab === 'basic'">
        <DetailSectionCard title="基本信息">
          <MaterialReturnBasicInfoSection :record="record" />
        </DetailSectionCard>
        <DetailSectionCard :title="`退料明细（${record.lineCount || 0} 项）`">
          <a-table
            :columns="lineColumns"
            :data-source="record.lines || []"
            row-key="id"
            size="small"
            bordered
            :pagination="false"
            :scroll="{ x: 1200 }"
            :locale="{ emptyText: '暂无退料明细' }"
          >
            <template #bodyCell="{ column, record: line, index }">
              <template v-if="column.key === 'seq'">{{ index + 1 }}</template>
              <template v-else-if="column.key === 'returnQty'">
                {{ line.returnQty }} {{ line.unit || '' }}
              </template>
            </template>
          </a-table>
        </DetailSectionCard>
      </template>

      <template v-if="activeTab === 'outbound'">
        <DetailSectionCard title="出库信息">
          <a-table
            :columns="outboundColumns"
            :data-source="outboundRows"
            row-key="id"
            size="small"
            bordered
            :pagination="false"
            :locale="{ emptyText: '暂无出库信息' }"
          >
            <template #bodyCell="{ column, record: row }">
              <template v-if="column.key === 'docNo'">
                <a class="link-code" @click.prevent="goOutbound(row)">{{ row.docNo }}</a>
              </template>
              <template v-else-if="column.key === 'status'">
                <a-tag>{{ row.status || '—' }}</a-tag>
              </template>
            </template>
          </a-table>
        </DetailSectionCard>
        <DetailSectionCard title="入库信息">
          <a-table
            :columns="inboundColumns"
            :data-source="inboundRows"
            row-key="id"
            size="small"
            bordered
            :pagination="false"
            :locale="{ emptyText: '暂无入库信息' }"
          >
            <template #bodyCell="{ column, record: row }">
              <template v-if="column.key === 'docNo'">
                <a class="link-code" @click.prevent="goInbound(row)">{{ row.docNo }}</a>
              </template>
              <template v-else-if="column.key === 'status'">
                <a-tag>{{ row.status || '—' }}</a-tag>
              </template>
            </template>
          </a-table>
        </DetailSectionCard>
      </template>
    </div>
  </div>
</template>

<script>
export default { name: 'MaterialReturnDetailView' }
</script>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import DetailOperationLogTab from '@/components/DetailOperationLogTab.vue'
import MaterialReturnBasicInfoSection from './components/MaterialReturnBasicInfoSection.vue'
import {
  getMaterialReturnById,
  approveMaterialReturn,
  rejectMaterialReturn,
  MATERIAL_RETURN_AUDIT,
} from '@/store/materialReturnStore'
import { getOutboundOrderById } from '@/store/outboundStore'
import { inboundOrderState } from '@/store/inboundOrderStore'

const route = useRoute()
const router = useRouter()
const activeTab = ref('basic')
const record = computed(() => getMaterialReturnById(String(route.params.id || '')))

const lineColumns = [
  { title: '序号', key: 'seq', width: 64 },
  { title: '物料编码', dataIndex: 'itemCode', width: 120 },
  { title: '物料名称', dataIndex: 'itemName', width: 140 },
  { title: '规格型号', dataIndex: 'specModel', width: 120 },
  { title: '已领数量', dataIndex: 'issuedQty', width: 90, align: 'right' },
  { title: '可退数量', dataIndex: 'returnableQty', width: 90, align: 'right' },
  { title: '退料数量', key: 'returnQty', width: 100, align: 'right' },
  { title: '出库仓', dataIndex: 'fromWarehouse', width: 120 },
  { title: '退回仓', dataIndex: 'returnWarehouse', width: 120 },
]

const outboundColumns = [
  { title: '出库单号', key: 'docNo', width: 160 },
  { title: '状态', key: 'status', width: 100 },
  { title: '出库仓库', dataIndex: 'warehouse', width: 120 },
  { title: '退回仓库', dataIndex: 'returnWarehouse', width: 120 },
]

const inboundColumns = [
  { title: '入库单号', key: 'docNo', width: 160 },
  { title: '状态', key: 'status', width: 100 },
  { title: '入库仓库', dataIndex: 'warehouse', width: 120 },
  { title: '入库类型', dataIndex: 'inboundType', width: 120 },
]

const outboundRows = computed(() => {
  const r = record.value
  if (!r) return []
  const refs = r.outboundOrders?.length
    ? r.outboundOrders
    : r.outboundId
      ? [{ id: r.outboundId, docNo: r.outboundDocNo, status: r.outboundStatus }]
      : []
  return refs.map((ref) => getOutboundOrderById(ref.id) || ref)
})

const inboundRows = computed(() => {
  const r = record.value
  if (!r) return []
  const list = inboundOrderState.orders.filter(
    (o) =>
      o.materialReturnId === r.id ||
      o.materialReturnNo === r.returnNo ||
      (r.inboundId && o.id === r.inboundId),
  )
  if (list.length) return list
  if (r.inboundId) {
    return [{ id: r.inboundId, docNo: r.inboundDocNo, status: r.inboundStatus, inboundType: '退料入库' }]
  }
  return []
})

function goBack() {
  router.push('/production/material-return')
}

function goOutbound(row) {
  if (!row?.id) return
  router.push(`/inventory/outbound/${row.id}`)
}

function goInbound(row) {
  if (!row?.id) return
  router.push(`/inventory/inbound/${row.id}`)
}

function onApprove() {
  Modal.confirm({
    title: '审核通过',
    content: `确认通过退料单 ${record.value.returnNo}？通过后将生成退料出库单和退料入库单。`,
    onOk() {
      const res = approveMaterialReturn(record.value.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      const outboundNo = res.record.outboundDocNo
      const inboundNo = res.record.inboundDocNo
      message.success(
        outboundNo || inboundNo
          ? `已通过，出库单 ${outboundNo || '—'}，入库单 ${inboundNo || '—'}`
          : '已通过',
      )
    },
  })
}

function onReject() {
  Modal.confirm({
    title: '审核驳回',
    content: `确认驳回退料单 ${record.value.returnNo}？`,
    okType: 'danger',
    onOk() {
      const res = rejectMaterialReturn(record.value.id, '')
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已驳回')
    },
  })
}

function auditColor(status) {
  if (status === MATERIAL_RETURN_AUDIT.APPROVED) return 'success'
  if (status === MATERIAL_RETURN_AUDIT.REJECTED) return 'error'
  return 'warning'
}
</script>

<style lang="less" scoped>
.material-return-detail-page {
  margin: -12px;
  padding: 12px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.order-no {
  font-size: 20px;
  font-weight: 600;
}
.link-code {
  color: #1677ff;
}
.tab-body {
  margin-top: 8px;
}
</style>
