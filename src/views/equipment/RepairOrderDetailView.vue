<template>
  <div class="repair-detail-page">
    <a-spin :spinning="loading">
      <a-result v-if="!loading && !order" status="warning" title="维修单不存在或已删除">
        <template #extra>
          <a-button type="primary" @click="handleBack">返回列表</a-button>
        </template>
      </a-result>
      <template v-else-if="order">
        <div class="page-header">
          <div class="header-left">
            <a-button type="text" size="small" class="back-btn" @click="handleBack">
              <ArrowLeftOutlined />
            </a-button>
            <span class="page-title">{{ order.orderNo }}</span>
            <a-tag :color="statusColor(order.status)">{{ order.status }}</a-tag>
            <a-tag v-if="order.source">{{ order.source }}</a-tag>
          </div>
          <a-space :size="8">
            <a-button
              v-if="order.status === REPAIR_STATUS.PENDING"
              type="primary"
              size="small"
              @click="openHandle('dispatch')"
            >
              派工
            </a-button>
            <a-button
              v-if="order.status === REPAIR_STATUS.DOING"
              type="primary"
              size="small"
              @click="openHandle('finish')"
            >
              完工
            </a-button>
            <a-button
              v-if="order.status === REPAIR_STATUS.ACCEPT"
              type="primary"
              size="small"
              @click="openHandle('accept')"
            >
              验收
            </a-button>
            <a-button size="small" @click="handleBack">返回列表</a-button>
          </a-space>
        </div>

        <DetailSectionCard title="基本信息">
          <div class="basic-panel">
            <a-row :gutter="[24, 8]" class="basic-info">
              <a-col :span="8">
                <span class="info-label">维修单号：</span>
                <span class="info-value">{{ order.orderNo || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">状态：</span>
                <a-tag :color="statusColor(order.status)">{{ order.status || '—' }}</a-tag>
              </a-col>
              <a-col :span="8">
                <span class="info-label">来源类型：</span>
                <span class="info-value">{{ order.source || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">来源单号：</span>
                <span class="info-value">{{ order.sourceOrderNo || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">设备名称：</span>
                <span class="info-value">{{ order.deviceName || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">设备编码：</span>
                <span class="info-value">{{ order.deviceCode || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">规格型号：</span>
                <span class="info-value">{{ order.deviceModel || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">报修人：</span>
                <span class="info-value">{{ order.reporter || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">报修时间：</span>
                <span class="info-value">{{ order.reportedAt || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">维修人：</span>
                <span class="info-value">{{ order.handler || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">维修时间：</span>
                <span class="info-value">{{ order.finishedAt || '—' }}</span>
              </a-col>
              <a-col :span="8">
                <span class="info-label">完成时间：</span>
                <span class="info-value">{{ order.closedAt || '—' }}</span>
              </a-col>
              <a-col :span="24">
                <span class="info-label">故障描述：</span>
                <span class="info-value">{{ order.faultDesc || '—' }}</span>
              </a-col>
            </a-row>
          </div>
        </DetailSectionCard>

        <DetailSectionCard title="维修结果">
          <div class="basic-panel">
            <a-row :gutter="[24, 8]" class="basic-info">
              <a-col :span="24">
                <span class="info-label">处理结果：</span>
                <span class="info-value">{{ order.result || '—' }}</span>
              </a-col>
              <a-col :span="24">
                <span class="info-label">备件消耗：</span>
                <span class="info-value">{{ spareDisplay || '—' }}</span>
              </a-col>
              <a-col :span="24">
                <span class="info-label">备注：</span>
                <span class="info-value">{{ order.remark || '—' }}</span>
              </a-col>
            </a-row>
          </div>
        </DetailSectionCard>
      </template>
    </a-spin>

    <RepairHandleModal
      v-model:open="handleOpen"
      :order="order"
      :mode="handleMode"
      @saved="onSaved"
    />
  </div>
</template>

<script>
export default { name: 'RepairOrderDetailView' }
</script>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import { useTabs } from '@/composables/useTabs'
import { REPAIR_STATUS } from '@/mock/equipmentSeed'
import { equipmentState, getRepairOrderById, getRepairOrderByNo } from '@/store/equipmentStore'
import RepairHandleModal from './components/RepairHandleModal.vue'

const LIST_PATH = '/equipment/repair-orders'
const route = useRoute()
const router = useRouter()
const { closeTab } = useTabs()

const loading = ref(true)
const order = ref(null)
const handleOpen = ref(false)
const handleMode = ref('dispatch')

const spareDisplay = computed(() => {
  const o = order.value
  if (!o) return ''
  if (Array.isArray(o.spareUsages) && o.spareUsages.length) {
    return o.spareUsages
      .map((u) => {
        const name = u.name || u.sparePartId || '备件'
        return u.qty != null ? `${name}×${u.qty}` : name
      })
      .join('；')
  }
  return o.spareParts || ''
})

function statusColor(status) {
  if (status === REPAIR_STATUS.CLOSED) return 'success'
  if (status === REPAIR_STATUS.PENDING) return 'warning'
  if (status === REPAIR_STATUS.DOING) return 'processing'
  if (status === REPAIR_STATUS.ACCEPT) return 'blue'
  return 'default'
}

function loadOrder() {
  loading.value = true
  try {
    void equipmentState.repairOrders.length
    const id = String(route.params.id || '').trim()
    const byId = id ? getRepairOrderById(id) : null
    if (byId) {
      order.value = byId
      return
    }
    const no = String(route.query.orderNo || route.params.orderNo || '').trim()
    order.value = no ? getRepairOrderByNo(no) : null
  } finally {
    loading.value = false
  }
}

function handleBack() {
  closeTab(route.fullPath)
  router.push(LIST_PATH)
}

function openHandle(mode) {
  handleMode.value = mode
  handleOpen.value = true
}

function onSaved() {
  loadOrder()
}

watch(
  () => [route.params.id, route.query.orderNo, equipmentState.repairOrders.length],
  () => loadOrder(),
  { immediate: true },
)
</script>

<style lang="less" scoped>
.repair-detail-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
  box-sizing: border-box;
}
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 48px;
  padding: 0 16px;
  margin-bottom: 8px;
  background: #fff;
  border: 1px solid #e8eef8;
  border-radius: 8px;
  box-sizing: border-box;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.back-btn {
  padding: 0 4px;
}
.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #1f2329;
  line-height: 28px;
}
.basic-panel {
  padding: 4px 0;
}
.basic-info {
  .info-label {
    color: #4e5969;
  }
  .info-value {
    color: #1f2329;
    word-break: break-word;
  }
}
</style>
