<template>
  <div class="repair-detail-page">
    <a-spin :spinning="loading">
      <a-result v-if="!loading && !order" status="warning" title="维修单不存在或已删除">
        <template #extra>
          <a-button type="primary" @click="handleBack">返回列表</a-button>
        </template>
      </a-result>
      <template v-else-if="order">
        <div class="detail-sticky-bar">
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
          <div class="detail-tabs-wrap">
            <a-tabs
              v-model:active-key="activeTab"
              class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
            >
              <a-tab-pane key="basic" tab="基本信息" />
              <a-tab-pane key="operationLog" :tab="`操作日志 (${operationLogCount})`" />
            </a-tabs>
          </div>
        </div>

        <div class="tab-body">
          <template v-if="activeTab === 'basic'">
            <DetailSectionCard title="基本信息">
              <div class="basic-section">
                <div class="meta-bar">
                  <div class="meta-item">
                    <span class="field-label">状态</span>
                    <span class="field-value">
                      <a-tag :color="statusColor(order.status)">{{ order.status || '—' }}</a-tag>
                    </span>
                  </div>
                  <div class="meta-item">
                    <span class="field-label">报修人</span>
                    <span class="field-value">{{ order.reporter || '—' }}</span>
                  </div>
                  <div class="meta-item">
                    <span class="field-label">报修时间</span>
                    <span class="field-value">{{ order.reportedAt || '—' }}</span>
                  </div>
                  <div class="meta-item">
                    <span class="field-label">维修人</span>
                    <span class="field-value">{{ order.handler || '—' }}</span>
                  </div>
                  <div class="meta-item">
                    <span class="field-label">完成时间</span>
                    <span class="field-value">{{ order.closedAt || order.finishedAt || '—' }}</span>
                  </div>
                </div>
                <div class="info-grid">
                  <div class="info-item">
                    <span class="field-label">维修单号</span>
                    <span class="field-value">{{ order.orderNo || '—' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="field-label">来源类型</span>
                    <span class="field-value">{{ order.source || '—' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="field-label">来源单号</span>
                    <span class="field-value">{{ order.sourceOrderNo || '—' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="field-label">设备编码</span>
                    <span class="field-value">{{ order.deviceCode || '—' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="field-label">设备名称</span>
                    <span class="field-value">{{ order.deviceName || '—' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="field-label">规格型号</span>
                    <span class="field-value">{{ order.deviceModel || '—' }}</span>
                  </div>
                  <div class="info-item info-item-full">
                    <span class="field-label">故障描述</span>
                    <span class="field-value">{{ order.faultDesc || '—' }}</span>
                  </div>
                </div>
              </div>
            </DetailSectionCard>

            <DetailSectionCard title="维修结果">
              <div class="basic-section">
                <div class="info-grid">
                  <div class="info-item info-item-full">
                    <span class="field-label">处理结果项</span>
                    <div class="field-value result-value">
                      <div v-if="selectedResultPresets.length" class="result-presets">
                        <span
                          v-for="item in selectedResultPresets"
                          :key="item"
                          class="result-preset on"
                        >
                          {{ item }}
                        </span>
                      </div>
                      <span v-else>—</span>
                    </div>
                  </div>
                  <div class="info-item info-item-full">
                    <span class="field-label">处理结果</span>
                    <span class="field-value result-text">{{ displayResultText || '—' }}</span>
                  </div>
                  <div class="info-item info-item-full">
                    <span class="field-label">备注</span>
                    <span class="field-value result-text">{{ order.remark || '—' }}</span>
                  </div>
                </div>
              </div>
            </DetailSectionCard>

            <DetailSectionCard title="备件消耗记录">
              <a-table
                v-if="spareUsageRows.length"
                :columns="spareColumns"
                :data-source="spareUsageRows"
                row-key="id"
                size="small"
                bordered
                :pagination="false"
              >
                <template #bodyCell="{ column, record: row, index }">
                  <template v-if="column.key === 'index'">{{ index + 1 }}</template>
                  <template v-else-if="column.key === 'qty'">
                    {{ row.qty == null ? '—' : row.qty }}
                  </template>
                  <template v-else>
                    {{ row[column.dataIndex] != null && String(row[column.dataIndex]).trim() !== ''
                      ? row[column.dataIndex]
                      : '—' }}
                  </template>
                </template>
              </a-table>
              <div v-else class="spare-empty">
                {{ spareDisplay ? `文本登记：${spareDisplay}` : '暂无备件消耗记录' }}
              </div>
            </DetailSectionCard>
          </template>
          <DetailOperationLogTab
            v-else-if="activeTab === 'operationLog'"
            :record="order"
            doc-label="维修工单"
          />
        </div>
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
import DetailOperationLogTab from '@/components/DetailOperationLogTab.vue'
import { ensureDocumentOperationLogs } from '@/utils/documentOperationLog'
import { useTabs } from '@/composables/useTabs'
import { REPAIR_RESULT_PRESETS } from '@/constants/equipmentRepairPresets'
import { REPAIR_STATUS } from '@/mock/equipmentSeed'
import { equipmentState, getRepairOrderById, getRepairOrderByNo } from '@/store/equipmentStore'
import { getEquipmentSparePartById } from '@/store/equipmentSparePartStore'
import RepairHandleModal from './components/RepairHandleModal.vue'

const LIST_PATH = '/equipment/repair-orders'
const route = useRoute()
const router = useRouter()
const { closeTab } = useTabs()

const loading = ref(true)
const order = ref(null)
const handleOpen = ref(false)
const handleMode = ref('dispatch')

const spareColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '备件编码', dataIndex: 'code', width: 120 },
  { title: '备件名称', dataIndex: 'name', width: 140 },
  { title: '规格型号', dataIndex: 'spec', width: 120, ellipsis: true },
  { title: '材质', dataIndex: 'material', width: 100, ellipsis: true },
  { title: '用量', key: 'qty', width: 100, align: 'right' },
  { title: '单位', dataIndex: 'unit', width: 80 },
  { title: '维修人', dataIndex: 'handler', width: 100 },
]

const spareUsageRows = computed(() => {
  const o = order.value
  if (!o) return []
  const usages = Array.isArray(o.spareUsages) ? o.spareUsages : []
  if (!usages.length) return []
  return usages.map((u, idx) => {
    const part = u.sparePartId ? getEquipmentSparePartById(u.sparePartId) : null
    return {
      id: `${o.id}-sp-${idx}`,
      code: u.code || part?.code || '',
      name: u.name || part?.name || u.sparePartId || '—',
      spec: u.spec || part?.spec || '',
      material: u.material || part?.material || '',
      qty: u.qty,
      unit: u.unit || part?.unit || '',
      handler: o.handler || '',
    }
  })
})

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

const presetSet = new Set(REPAIR_RESULT_PRESETS)

function splitResultParts(text) {
  return String(text || '')
    .split(/[；;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 完工时点选的蓝色标签；兼容旧数据从 result 文本反解 */
const selectedResultPresets = computed(() => {
  const o = order.value
  if (!o) return []
  const saved = Array.isArray(o.resultPresets)
    ? o.resultPresets.map((s) => String(s || '').trim()).filter((s) => presetSet.has(s))
    : []
  if (saved.length) return saved
  return splitResultParts(o.result).filter((p) => presetSet.has(p))
})

/** 自由填写的处理结果（不含已点选的快捷项文案） */
const displayResultText = computed(() => {
  const o = order.value
  if (!o) return ''
  const raw = String(o.result || '').trim()
  if (!raw) return ''
  if (Array.isArray(o.resultPresets) && o.resultPresets.length) return raw
  const presets = selectedResultPresets.value
  if (!presets.length) return raw
  const hit = new Set(presets)
  return splitResultParts(raw)
    .filter((p) => !hit.has(p))
    .join('；')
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

const activeTab = ref('basic')
const operationLogCount = computed(
  () => ensureDocumentOperationLogs(order.value, { docLabel: '维修工单' }).length,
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
.spare-empty {
  padding: 12px 4px;
  font-size: 14px;
  color: #4e5969;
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
.basic-section {
  padding: 10px 12px;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}
.field-label {
  flex: 0 0 96px;
  width: 96px;
  padding-right: 8px;
  text-align: right;
  font-size: 13px;
  line-height: 22px;
  color: rgba(0, 0, 0, 0.45);
  white-space: nowrap;
}
.field-value {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 22px;
  color: rgba(0, 0, 0, 0.88);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.field-value.result-value {
  overflow: visible;
  text-overflow: unset;
  white-space: normal;
}
.field-value.result-text {
  overflow: visible;
  text-overflow: unset;
  white-space: pre-wrap;
  word-break: break-word;
}
.result-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.result-preset.on {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  line-height: 22px;
  color: #fff;
  background: #1677ff;
  border: 1px solid #1677ff;
  border-radius: 4px;
  font-weight: 500;
}
.meta-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px dashed #e8e8e8;
}
.meta-item {
  display: flex;
  align-items: center;
  min-width: 0;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 20px;
  row-gap: 10px;
}
.info-item {
  display: flex;
  align-items: flex-start;
  min-width: 0;
}
.info-item-full {
  grid-column: 1 / -1;
  .field-value {
    white-space: pre-wrap;
    word-break: break-word;
  }
}
@media (max-width: 1200px) {
  .info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 操作日志 Tab：sticky 页头 + 胶囊 Tab */
.detail-sticky-bar {
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 30;
  margin-bottom: 8px;
  background: var(--page-bg, #f0f2f5);
}

.detail-sticky-bar .page-header {
  margin-bottom: 0;
  border-bottom: 1px solid #f0f0f0;
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

.detail-sticky-bar .detail-tabs-wrap {
  border: 1px solid #e5e6eb;
  border-top: none;
  border-radius: 0 0 8px 8px;
}
</style>
