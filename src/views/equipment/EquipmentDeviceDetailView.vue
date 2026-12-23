<template>
  <div class="eq-device-detail-page">
    <a-spin :spinning="loading">
      <a-empty v-if="!loading && !record" description="设备不存在或已删除" />
      <template v-else-if="record">
        <div class="detail-sticky-bar">
          <div class="page-header">
            <div class="header-left">
              <a-button type="text" size="small" @click="handleBack">
                <ArrowLeftOutlined />
              </a-button>
              <span class="order-no">{{ record.code || '—' }}</span>
              <span v-if="record.name" class="device-name">{{ record.name }}</span>
              <a-tag :color="deviceStatusColor(record.status)">{{ record.status || '—' }}</a-tag>
              <a-tag v-if="record.category">{{ record.category }}</a-tag>
            </div>
            <a-space :size="8">
              <a-button size="small" @click="openQr">二维码</a-button>
              <a-button type="primary" size="small" @click="openEdit">编辑</a-button>
              <a-button size="small" @click="handleBack">返回列表</a-button>
            </a-space>
          </div>
          <div class="detail-tabs-wrap">
            <a-tabs
              v-model:active-key="activeTab"
              class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
            >
              <a-tab-pane key="basic" tab="基本信息" />
              <a-tab-pane key="aux" :tab="`辅助设备 (${auxRows.length})`" />
              <a-tab-pane key="maintain" :tab="`保养记录 (${maintainRows.length})`" />
              <a-tab-pane key="repair" :tab="`维修记录 (${repairRows.length})`" />
              <a-tab-pane key="operationLog" :tab="`操作日志 (${operationLogCount})`" />
            </a-tabs>
          </div>
        </div>

        <div class="tab-body">
          <template v-if="activeTab === 'basic'">
            <DetailSectionCard title="基本信息">
              <DetailInfoGrid :meta-items="metaItems" :fields="basicFields" flush />
            </DetailSectionCard>
            <DetailSectionCard v-if="parentRows.length" title="所属主设备">
              <a-table
                :columns="relatedDeviceColumns"
                :data-source="parentRows"
                row-key="id"
                size="small"
                bordered
                :pagination="false"
                :locale="{ emptyText: '暂无所属主设备' }"
              >
                <template #bodyCell="{ column, record: row, index }">
                  <template v-if="column.key === 'index'">{{ index + 1 }}</template>
                  <template v-else-if="column.key === 'code'">
                    <a class="doc-link" @click.prevent="goDeviceDetail(row)">{{ row.code || '—' }}</a>
                  </template>
                  <template v-else-if="column.key === 'status'">
                    <a-tag :color="deviceStatusColor(row.status)">{{ row.status || '—' }}</a-tag>
                  </template>
                  <template v-else>
                    {{ display(row[column.dataIndex]) }}
                  </template>
                </template>
              </a-table>
            </DetailSectionCard>
          </template>

          <template v-else-if="activeTab === 'aux'">
            <DetailSectionCard title="辅助设备">
              <a-table
                :columns="relatedDeviceColumns"
                :data-source="auxRows"
                row-key="id"
                size="small"
                bordered
                :pagination="false"
                :locale="{ emptyText: '暂无辅助设备' }"
              >
                <template #bodyCell="{ column, record: row, index }">
                  <template v-if="column.key === 'index'">{{ index + 1 }}</template>
                  <template v-else-if="column.key === 'code'">
                    <a class="doc-link" @click.prevent="goDeviceDetail(row)">{{ row.code || '—' }}</a>
                  </template>
                  <template v-else-if="column.key === 'status'">
                    <a-tag :color="deviceStatusColor(row.status)">{{ row.status || '—' }}</a-tag>
                  </template>
                  <template v-else>
                    {{ display(row[column.dataIndex]) }}
                  </template>
                </template>
              </a-table>
            </DetailSectionCard>
          </template>

          <template v-else-if="activeTab === 'maintain'">
            <DetailSectionCard title="保养记录">
              <a-table
                :columns="maintainColumns"
                :data-source="maintainRows"
                row-key="id"
                size="small"
                bordered
                :pagination="tablePagination"
                :locale="{ emptyText: '暂无保养记录' }"
              >
                <template #bodyCell="{ column, record: row, index }">
                  <template v-if="column.key === 'index'">
                    {{ index + 1 }}
                  </template>
                  <template v-else-if="column.key === 'orderNo'">
                    <a
                      v-if="row.orderId"
                      class="doc-link"
                      @click.prevent="goMaintainDetail(row)"
                    >
                      {{ row.orderNo || '—' }}
                    </a>
                    <span v-else>{{ row.orderNo || '—' }}</span>
                  </template>
                  <template v-else-if="column.key === 'lineStatus'">
                    <a-tag :color="maintainLineStatusColor(row.lineStatus)">
                      {{ displayMaintainLineExecStatus(row.lineStatus) }}
                    </a-tag>
                  </template>
                  <template v-else-if="column.key === 'conclusion'">
                    <template v-if="maintainConclusion(row) === '—'">—</template>
                    <a-tag v-else :color="maintainConclusionColor(row)">
                      {{ maintainConclusion(row) }}
                    </a-tag>
                  </template>
                  <template v-else>
                    {{ display(row[column.dataIndex]) }}
                  </template>
                </template>
              </a-table>
            </DetailSectionCard>
          </template>

          <template v-else-if="activeTab === 'repair'">
            <DetailSectionCard title="维修记录">
              <a-table
                :columns="repairColumns"
                :data-source="repairRows"
                row-key="id"
                size="small"
                bordered
                :pagination="tablePagination"
                :locale="{ emptyText: '暂无维修记录' }"
              >
                <template #bodyCell="{ column, record: row, index }">
                  <template v-if="column.key === 'index'">
                    {{ index + 1 }}
                  </template>
                  <template v-else-if="column.key === 'orderNo'">
                    <a v-if="row.id" class="doc-link" @click.prevent="goRepairDetail(row)">
                      {{ row.orderNo || '—' }}
                    </a>
                    <span v-else>{{ row.orderNo || '—' }}</span>
                  </template>
                  <template v-else-if="column.key === 'status'">
                    <a-tag :color="repairStatusColor(row.status)">{{ row.status || '—' }}</a-tag>
                  </template>
                  <template v-else-if="column.key === 'faultDesc'">
                    <span :title="row.faultDesc">{{ display(row.faultDesc) }}</span>
                  </template>
                  <template v-else-if="column.key === 'result'">
                    <span :title="row.result">{{ display(row.result) }}</span>
                  </template>
                  <template v-else>
                    {{ display(row[column.dataIndex]) }}
                  </template>
                </template>
              </a-table>
            </DetailSectionCard>
          </template>

          <DetailOperationLogTab
            v-else-if="activeTab === 'operationLog'"
            :record="record"
            doc-label="设备台账"
          />
        </div>
      </template>
    </a-spin>

    <DeviceFormModal v-model:open="editOpen" :record="record" @saved="onSaved" />
    <DeviceQrModal v-model:open="qrOpen" :device="record" />
  </div>
</template>

<script>
export default { name: 'EquipmentDeviceDetailView' }
</script>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import DetailOperationLogTab from '@/components/DetailOperationLogTab.vue'
import { ensureDocumentOperationLogs } from '@/utils/documentOperationLog'
import DetailInfoGrid from '@/views/product-process/components/DetailInfoGrid.vue'
import { useTabs } from '@/composables/useTabs'
import {
  CHECK_LINE_EXEC_STATUS,
  EQUIPMENT_STATUS,
  MAINTAIN_CONCLUSION,
  MAINTAIN_ORDER_STATUS,
  REPAIR_STATUS,
  displayMaintainLineExecStatus,
} from '@/mock/equipmentSeed'
import {
  equipmentState,
  filterMaintainOrderLines,
  getDeviceById,
  listAuxDevicesOf,
  listParentDevicesOf,
  listRepairOrders,
  resolveMaintainLineConclusion,
} from '@/store/equipmentStore'
import DeviceFormModal from './components/DeviceFormModal.vue'
import DeviceQrModal from './components/DeviceQrModal.vue'

const LIST_PATH = '/equipment/devices'
const route = useRoute()
const router = useRouter()
const { openTab, closeTab } = useTabs()

const loading = ref(false)
const record = ref(null)
const editOpen = ref(false)
const qrOpen = ref(false)
const activeTab = ref('basic')
const operationLogCount = computed(
  () => ensureDocumentOperationLogs(record.value, { docLabel: '设备台账' }).length,
)
const tablePagination = {
  pageSize: 10,
  showSizeChanger: true,
  pageSizeOptions: ['10', '20', '50'],
  showTotal: (t) => `共 ${t} 条`,
}

const metaItems = computed(() => {
  const row = record.value
  if (!row) return []
  return [
    { key: 'creator', label: '创建人', value: display(row.creator) },
    { key: 'createdAt', label: '创建时间', value: display(row.createdAt) },
    { key: 'updater', label: '更新人', value: display(row.updater) },
    { key: 'updatedAt', label: '更新时间', value: display(row.updatedAt) },
  ]
})

const basicFields = computed(() => {
  const row = record.value
  if (!row) return []
  return [
    { key: 'code', label: '设备编码', value: display(row.code) },
    { key: 'name', label: '设备名称', value: display(row.name) },
    { key: 'category', label: '设备类别', value: display(row.category) },
    { key: 'serialNo', label: '设备序列号', value: display(row.serialNo) },
    { key: 'model', label: '规格型号', value: display(row.model) },
    { key: 'workshop', label: '所属工作中心', value: display(row.workshop) },
    { key: 'location', label: '安装位置', value: display(row.location) },
    { key: 'status', label: '设备状态', value: display(row.status) },
    { key: 'responsible', label: '责任人', value: display(row.responsible) },
    { key: 'manufacturer', label: '生产厂家', value: display(row.manufacturer) },
    { key: 'installDate', label: '投用日期', value: display(row.installDate) },
    { key: 'remark', label: '备注', value: display(row.remark), fullRow: true },
  ]
})

const maintainColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '保养单号', key: 'orderNo', width: 140 },
  { title: '计划日期', dataIndex: 'planDate', width: 110 },
  { title: '保养类型', dataIndex: 'maintainType', width: 100 },
  { title: '方案', dataIndex: 'planName', width: 140, ellipsis: true },
  { title: '执行状态', key: 'lineStatus', width: 96 },
  { title: '保养结论', key: 'conclusion', width: 130 },
  { title: '执行人', dataIndex: 'executor', width: 100 },
  { title: '执行时间', dataIndex: 'executedAt', width: 160 },
  { title: '派工', dataIndex: 'assignText', width: 110, ellipsis: true },
]

const relatedDeviceColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '设备编码', key: 'code', width: 140 },
  { title: '设备名称', dataIndex: 'name', ellipsis: true },
  { title: '设备类别', dataIndex: 'category', width: 120 },
  { title: '规格型号', dataIndex: 'model', width: 120 },
  { title: '工作中心', dataIndex: 'workshop', width: 120 },
  { title: '状态', key: 'status', width: 90 },
]

const repairColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '维修单号', key: 'orderNo', width: 140 },
  { title: '状态', key: 'status', width: 90 },
  { title: '来源', dataIndex: 'source', width: 100 },
  { title: '故障描述', key: 'faultDesc', ellipsis: true },
  { title: '维修人', dataIndex: 'handler', width: 100 },
  { title: '处理结果', key: 'result', width: 160, ellipsis: true },
  { title: '报修时间', dataIndex: 'reportedAt', width: 160 },
  { title: '维修时间', dataIndex: 'finishedAt', width: 160 },
]

const auxRows = computed(() => {
  void equipmentState.devices.length
  const id = record.value?.id
  return id ? listAuxDevicesOf(id) : []
})

const parentRows = computed(() => {
  void equipmentState.devices.length
  const id = record.value?.id
  return id ? listParentDevicesOf(id) : []
})

const maintainRows = computed(() => {
  void equipmentState.maintainOrders.length
  const deviceId = record.value?.id
  if (!deviceId) return []
  return filterMaintainOrderLines({ deviceId }).sort((a, b) => {
    const ca = String(a.executedAt || a.createdAt || a.planDate || '')
    const cb = String(b.executedAt || b.createdAt || b.planDate || '')
    if (ca !== cb) return cb.localeCompare(ca)
    return String(b.orderNo || '').localeCompare(String(a.orderNo || ''))
  })
})

const repairRows = computed(() => {
  void equipmentState.repairOrders.length
  const deviceId = record.value?.id
  if (!deviceId) return []
  return listRepairOrders({ deviceId })
})

function display(v) {
  return v != null && String(v).trim() !== '' ? String(v) : '—'
}

function deviceStatusColor(status) {
  if (status === EQUIPMENT_STATUS.IN_USE) return 'success'
  if (status === EQUIPMENT_STATUS.REPAIRING) return 'error'
  if (status === EQUIPMENT_STATUS.FAULT) return 'magenta'
  if (status === EQUIPMENT_STATUS.IDLE) return 'warning'
  return 'default'
}

function maintainLineStatusColor(status) {
  const exec = displayMaintainLineExecStatus(status)
  if (exec === CHECK_LINE_EXEC_STATUS.VOIDED) return 'default'
  if (exec === CHECK_LINE_EXEC_STATUS.DONE) return 'success'
  if (exec === MAINTAIN_ORDER_STATUS.OVERDUE) return 'warning'
  return 'processing'
}

function maintainConclusionColor(row) {
  const c = maintainConclusion(row)
  if (c === MAINTAIN_CONCLUSION.ABNORMAL_REPAIR) return 'error'
  if (c === MAINTAIN_CONCLUSION.ABNORMAL_HANDLED) return 'orange'
  if (c === MAINTAIN_CONCLUSION.ABNORMAL_WATCH) return 'gold'
  if (c === MAINTAIN_CONCLUSION.DONE) return 'success'
  return 'default'
}

function repairStatusColor(status) {
  if (status === REPAIR_STATUS.CLOSED) return 'success'
  if (status === REPAIR_STATUS.PENDING) return 'warning'
  if (status === REPAIR_STATUS.DOING) return 'processing'
  if (status === REPAIR_STATUS.ACCEPT) return 'blue'
  return 'default'
}

function maintainConclusion(row) {
  return resolveMaintainLineConclusion(row) || '—'
}

function loadRecord() {
  loading.value = true
  try {
    const id = String(route.params.id || '').trim()
    record.value = id ? getDeviceById(id) : null
    activeTab.value = 'basic'
  } finally {
    loading.value = false
  }
}

function handleBack() {
  closeTab?.(route.fullPath)
  router.push(LIST_PATH)
}

function openEdit() {
  if (!record.value?.id) return
  editOpen.value = true
}

function openQr() {
  if (!record.value?.id) return
  qrOpen.value = true
}

function onSaved() {
  loadRecord()
}

function goDeviceDetail(row) {
  if (!row?.id) return
  const path = `/equipment/devices/${row.id}`
  openTab(path, `设备 ${row.code || row.name || ''}`.trim())
  router.push({ name: 'equipment-devices-detail', params: { id: row.id } })
}

function goMaintainDetail(row) {
  if (!row?.orderId) return
  const path = `/equipment/maintain-orders/${row.orderId}`
  openTab(path, `保养详情 ${row.orderNo || ''}`.trim())
  router.push(path)
}

function goRepairDetail(row) {
  if (!row?.id) return
  const path = `/equipment/repair-orders/${row.id}`
  openTab(path, `维修详情 ${row.orderNo || ''}`.trim())
  router.push(path)
}

onMounted(loadRecord)
watch(
  () => route.params.id,
  () => loadRecord(),
)
</script>

<style lang="less" scoped>
.eq-device-detail-page {
  margin: -12px;
  padding: 12px;
  min-height: calc(var(--vh-z, 100vh) - 112px);
  background: var(--page-bg, #f0f2f5);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;

  :deep(.ant-spin-nested-loading),
  :deep(.ant-spin-container) {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
}

.detail-sticky-bar {
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 30;
  margin-bottom: 8px;
  background: var(--page-bg, #f0f2f5);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  min-height: 48px;
  padding: 0 16px;
  box-sizing: border-box;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.order-no {
  font-size: 16px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.88);
}

.device-name {
  font-size: 14px;
  color: rgba(0, 0, 0, 0.65);
}

/* 与出库详情一致：走全局 detail-tabs-pill（浅蓝描边胶囊轨 + 选中实心蓝） */
.detail-sticky-bar .detail-tabs-wrap {
  flex-shrink: 0;
}

/* 防止 Ant Tabs 把胶囊轨拉满整行（对齐图2紧凑分段样式） */
.detail-sticky-bar :deep(.ant-tabs.detail-tabs-pill > .ant-tabs-nav) {
  width: fit-content;
  max-width: 100%;
}

.detail-sticky-bar :deep(.ant-tabs.detail-tabs-pill > .ant-tabs-nav .ant-tabs-nav-list) {
  width: auto !important;
  display: inline-flex !important;
}

.tab-body {
  padding: 8px 12px 12px;
}

.doc-link {
  color: #1677ff;
  cursor: pointer;
}
</style>
