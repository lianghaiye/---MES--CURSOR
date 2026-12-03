<template>
  <a-drawer
    :open="open"
    title="生产执行进度"
    placement="right"
    :width="drawerWidth"
    destroy-on-close
    :mask-style="{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }"
    @close="emit('close')"
  >
    <template v-if="currentRow">
      <div class="drawer-body-density">
        <div class="meta-bar">
          <div class="meta-item">
            <span class="info-label">销售订单</span>
            <a
              v-if="currentRow.salesOrderId"
              class="link-code"
              @click.prevent="openSalesOrder"
              >{{ currentRow.orderNo }}</a
            >
            <span v-else class="info-value">{{ currentRow.orderNo || '—' }}</span>
          </div>
          <div class="meta-item">
            <span class="info-label">客户名称</span>
            <span class="info-value">{{ currentRow.customerName || '—' }}</span>
          </div>
          <div class="meta-item meta-item-order">
            <span class="info-label">工单</span>
            <a-select
              v-if="woOptions.length > 1"
              v-model:value="innerWoId"
              size="small"
              class="order-select"
              :options="woOptions"
              @change="onWoChange"
            />
            <a v-else class="link-code" @click.prevent="openWorkOrder">{{
              currentRow.workOrderCode
            }}</a>
          </div>
        </div>

        <div class="line-chip-row">
          <span class="line-chip">{{ currentRow.shopKindLabel }}</span>
          <span class="line-chip">主产品 {{ currentRow.mainProductName || '—' }}</span>
          <span class="line-chip muted">制品 {{ currentRow.partName || '—' }}</span>
          <span class="line-chip muted">{{ currentRow.partCode || '—' }}</span>
          <span class="line-chip muted">{{ currentRow.workCenter || '—' }}</span>
          <span class="line-chip muted">负责人 {{ currentRow.owner || '—' }}</span>
          <a-tag size="small" :color="workOrderStatusColor(currentRow.status)">{{
            currentRow.status
          }}</a-tag>
          <span class="line-hint">列表不到工序行；在此查看工艺工序二次展开</span>
        </div>

        <!-- 工艺工序轴 -->
        <div class="stage-panel">
          <a-steps
            v-if="displayNodes.length"
            type="navigation"
            size="small"
            :current="currentStepIndex"
            class="stage-steps"
            @change="onStepChange"
          >
            <a-step
              v-for="node in displayNodes"
              :key="node.key"
              :title="node.label"
              :status="stepStatus(node)"
              :description="node.status"
            />
          </a-steps>
          <a-empty v-else description="暂无工序" />
        </div>

        <div class="node-panel">
          <template v-if="selectedNode">
            <div class="panel-head">
              <span class="section-title">{{ selectedNode.label }}</span>
              <a-tag size="small" :color="execNodeStatusColor(selectedNode.status)">{{
                selectedNode.status
              }}</a-tag>
            </div>

            <div class="kv-grid">
              <div class="kv-cell">
                <span class="info-label">负责人</span>
                <span class="info-value">{{ selectedNode.owner || '—' }}</span>
              </div>
              <div class="kv-cell">
                <span class="info-label">工作中心</span>
                <span class="info-value">{{ selectedNode.workCenter || '—' }}</span>
              </div>
              <div class="kv-cell">
                <span class="info-label">计划日期</span>
                <span class="info-value">{{ selectedNode.planDate || '—' }}</span>
              </div>
              <div class="kv-cell">
                <span class="info-label">实际日期</span>
                <span class="info-value">{{ selectedNode.actualDate || '—' }}</span>
              </div>
            </div>
          </template>

          <!-- 工艺二次展开：始终展示本工单全部工序表 -->
          <template v-if="processTableRows.length">
            <div class="section-title sub">工艺工序（二次展开）</div>
            <a-table
              size="small"
              bordered
              class="density-table"
              :pagination="false"
              row-key="id"
              :columns="processColumns"
              :data-source="processTableRows"
              :row-class-name="processRowClassName"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'status'">
                  <a-tag size="small" :color="execNodeStatusColor(record.status)">{{
                    record.status
                  }}</a-tag>
                </template>
              </template>
            </a-table>
          </template>
          <a-empty v-else description="本工单暂无工艺路线工序" />
        </div>
      </div>
    </template>
    <a-empty v-else description="暂无跟踪数据" />
  </a-drawer>
</template>

<script>
export default { name: 'ProductionExecutionTimelineDrawer' }
</script>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTabs } from '@/composables/useTabs'
import {
  resolveProcessStepNodes,
  workOrderStatusColor,
} from '@/utils/productionOrderExecutionTracking'
import { execNodeStatusColor } from '@/utils/salesOrderExecutionTracking'

const DRAWER_WIDTH_DESKTOP = 960
const DRAWER_NARROW_BP = 768

const props = defineProps({
  open: { type: Boolean, default: false },
  /** 同销售单下全部工单跟踪行 */
  workOrderRows: { type: Array, default: () => [] },
  /** 默认选中的工单 id */
  initialWorkOrderId: { type: String, default: '' },
})

const emit = defineEmits(['close'])

const router = useRouter()
const { openTab } = useTabs()

const drawerWidth = ref(DRAWER_WIDTH_DESKTOP)
const innerWoId = ref('')
const selectedKey = ref('')

function updateDrawerWidth() {
  if (typeof window === 'undefined') return
  drawerWidth.value =
    window.innerWidth <= DRAWER_NARROW_BP ? '100%' : DRAWER_WIDTH_DESKTOP
}

const woOptions = computed(() =>
  (props.workOrderRows || []).map((r) => ({
    label: `${r.workOrderCode}（${r.shopKindLabel}·${r.status}）`,
    value: r.workOrderId,
  })),
)

const currentRow = computed(
  () =>
    (props.workOrderRows || []).find((r) => r.workOrderId === innerWoId.value) ||
    props.workOrderRows?.[0] ||
    null,
)

const displayNodes = computed(() => resolveProcessStepNodes(currentRow.value))

const selectedNode = computed(() =>
  displayNodes.value.find((n) => n.key === selectedKey.value),
)

const currentStepIndex = computed(() => {
  const idx = displayNodes.value.findIndex((n) => n.key === selectedKey.value)
  return idx >= 0 ? idx : 0
})

const processTableRows = computed(() => currentRow.value?.processRows || [])

const processColumns = [
  { title: '序', dataIndex: 'index', width: 48, align: 'center' },
  { title: '工序', dataIndex: 'name', width: 100 },
  { title: '编码', dataIndex: 'code', width: 88 },
  { title: '状态', key: 'status', width: 96 },
  { title: '执行人', dataIndex: 'executorsText', width: 120, ellipsis: true },
  { title: '工作中心', dataIndex: 'workCenter', width: 100, ellipsis: true },
  { title: '计划完工', dataIndex: 'planEnd', width: 110 },
  { title: '实际完工', dataIndex: 'actualEnd', width: 110 },
]

function processRowClassName(record) {
  if (record.status === '进行中' || record.status === '阻塞/逾期') return 'process-row-active'
  return ''
}

function stepStatus(node) {
  if (node?.status === '已完成') return 'finish'
  if (node?.status === '进行中') return 'process'
  if (node?.status === '阻塞/逾期') return 'error'
  return 'wait'
}

function onStepChange(index) {
  const node = displayNodes.value[index]
  if (node) selectedKey.value = node.key
}

function onWoChange() {
  syncDefaultSelected()
}

function openSalesOrder() {
  if (!currentRow.value?.salesOrderId) return
  const path = `/sales/orders/${currentRow.value.salesOrderId}`
  openTab(path, `销售订单 ${currentRow.value.orderNo}`)
  router.push(path)
}

function openWorkOrder() {
  const row = currentRow.value
  if (!row) return
  const path =
    row.shopKind === 'assembly'
      ? '/production/assembly-work-orders'
      : '/production/work-orders'
  openTab(path, row.shopKind === 'assembly' ? '总装工单' : '生产工单')
  router.push({ path, query: { code: row.workOrderCode } })
}

function syncDefaultSelected() {
  const nodes = displayNodes.value
  if (!nodes.length) {
    selectedKey.value = ''
    return
  }
  const current =
    nodes.find((n) => n.status === '进行中' || n.status === '阻塞/逾期') ||
    nodes.find((n) => n.status !== '已完成') ||
    nodes[nodes.length - 1]
  selectedKey.value = current.key
}

watch(
  () => [props.open, props.initialWorkOrderId, props.workOrderRows],
  () => {
    if (!props.open) return
    updateDrawerWidth()
    const prefer =
      props.initialWorkOrderId || props.workOrderRows?.[0]?.workOrderId || ''
    innerWoId.value = prefer
    syncDefaultSelected()
  },
  { immediate: true, deep: true },
)

watch(
  () => props.open,
  (open) => {
    if (typeof window === 'undefined') return
    if (open) {
      updateDrawerWidth()
      window.addEventListener('resize', updateDrawerWidth, { passive: true })
    } else {
      window.removeEventListener('resize', updateDrawerWidth)
    }
  },
)
</script>

<style lang="less" scoped>
.drawer-body-density {
  font-size: var(--td-body-size, 14px);
  line-height: var(--td-body-lh, 22px);
  color: var(--td-text-1, #1f2329);
}

.info-label {
  display: block;
  margin-bottom: 2px;
  font-size: 12px;
  line-height: 18px;
  color: var(--td-text-3, #86909c);
}

.info-value {
  font-size: inherit;
  line-height: inherit;
  color: var(--td-text-1, #1f2329);
  word-break: break-all;
}

.meta-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  margin-bottom: 12px;
  padding: 10px 14px;
  background: #f7f8fa;
  border-radius: 8px;
}

.meta-item {
  min-width: 140px;
}

.meta-item-order,
.meta-item-mode {
  flex: 1;
  min-width: 220px;
}

.order-select {
  width: 100%;
  max-width: 360px;
}

.line-chip-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: -4px 0 12px;
}

.line-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  background: #e6f4ff;
  border-radius: 4px;
  color: #1677ff;
  font-size: 12px;
  line-height: 18px;

  &.muted {
    background: #f5f5f5;
    color: var(--td-text-2, #4e5969);
  }
}

.line-hint {
  font-size: 12px;
  color: var(--td-text-3, #86909c);
}

.stage-panel {
  margin-bottom: 12px;
  padding: 8px 4px 4px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
  overflow-x: auto;
  min-height: 72px;
}

.stage-steps {
  :deep(.ant-steps-item) {
    cursor: pointer;
    padding-inline: 8px !important;
  }
  :deep(.ant-steps-item-title) {
    font-size: var(--td-body-size, 14px) !important;
    line-height: var(--td-body-lh, 22px) !important;
  }
  :deep(.ant-steps-item-description) {
    font-size: 12px !important;
    max-width: none !important;
  }
}

.node-panel {
  padding: 12px 14px 14px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
}

.panel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.section-title {
  font-size: inherit;
  font-weight: 600;
  line-height: inherit;
  color: var(--td-text-1, #1f2329);

  &.sub {
    margin: 14px 0 8px;
  }
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 16px;
  padding: 10px 12px;
  background: #fafbfc;
  border-radius: 6px;
}

.link-code {
  color: #1677ff;
  cursor: pointer;
  font-size: inherit;
  &:hover {
    color: #4096ff;
  }
}

.density-table {
  :deep(.ant-table-thead > tr > th) {
    font-size: var(--td-head-size, 13px);
    line-height: var(--td-body-lh, 22px);
    padding: 6px 8px;
    background: #f7f8fa !important;
  }
  :deep(.ant-table-tbody > tr > td) {
    font-size: var(--td-body-size, 14px);
    line-height: var(--td-body-lh, 22px);
    padding: 6px 8px;
  }
  :deep(.process-row-active) > td {
    background: #e6f4ff !important;
  }
}

@media (max-width: 900px) {
  .kv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
