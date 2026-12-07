<template>
  <div class="exec-tracking-page list-page">
    <div class="io-stat-row">
      <div class="io-stat-card" @click="applyScope('unfinished')">
        <div class="io-stat-label">未完结工单</div>
        <div class="io-stat-value">{{ summary.unfinished }}</div>
        <div class="io-stat-extra">不含已完成 / 终止</div>
      </div>
      <div class="io-stat-card" @click="applyScope('overdue')">
        <div class="io-stat-label">逾期工单</div>
        <div class="io-stat-value warn">{{ summary.overdue }}</div>
        <div class="io-stat-extra">计划结束日已过仍未完成</div>
      </div>
      <div class="io-stat-card" @click="applyScope('running')">
        <div class="io-stat-label">执行中</div>
        <div class="io-stat-value">{{ summary.running }}</div>
        <div class="io-stat-extra">车间在制</div>
      </div>
      <div class="io-stat-card" @click="applyScope('pendingDispatch')">
        <div class="io-stat-label">待下发</div>
        <div class="io-stat-value">{{ summary.pendingDispatch }}</div>
        <div class="io-stat-extra">尚未下发执行</div>
      </div>
      <div class="io-stat-card" @click="applyScope('assembly')">
        <div class="io-stat-label">总装未完</div>
        <div class="io-stat-value">{{ summary.assembly }}</div>
        <div class="io-stat-extra">总装工单未完成</div>
      </div>
      <div class="io-stat-card" @click="applyScope('scheduleIncomplete')">
        <div class="io-stat-label">未排完</div>
        <div class="io-stat-value">{{ summary.scheduleIncomplete }}</div>
        <div class="io-stat-extra">排产进度未闭环</div>
      </div>
    </div>

    <!-- 按当前工序汇总在制工单：点击写入「当前工序」筛选；右侧放刷新与列显隐 -->
    <div class="process-summary-bar">
      <div class="process-summary-chips">
        <template v-if="processSummary.length">
          <span class="process-summary-label">工序在制</span>
          <button
            v-for="item in processSummary"
            :key="item.processName"
            type="button"
            class="process-chip"
            :class="{ active: applied.currentProcessName === item.processName }"
            @click="filterByProcess(item.processName)"
          >
            <span class="process-chip-name">{{ item.processName }}</span>
            <span class="process-chip-count">{{ item.runningCount }}</span>
          </button>
          <button
            v-if="applied.currentProcessName"
            type="button"
            class="process-chip clear"
            @click="clearProcessFilter"
          >
            清除工序
          </button>
        </template>
      </div>
      <a-space class="process-summary-actions" :size="8">
        <a-button size="small" @click="handleRefresh">
          <ReloadOutlined />
          刷新
        </a-button>
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>

    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="visibleFilterCount"
          show-filter-setting
          search-text="搜索"
          reset-text="清空"
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="visibleFilterKeys">
            <template #salesOrderNo>
              <a-form-item label="销售单号">
                <a-input
                  v-model:value="filters.salesOrderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #workOrderCode>
              <a-form-item label="工单编号">
                <a-input
                  v-model:value="filters.workOrderCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #productName>
              <a-form-item label="主产品名称">
                <a-input
                  v-model:value="filters.productName"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #productCode>
              <a-form-item label="主产品编码">
                <a-input
                  v-model:value="filters.productCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #partName>
              <a-form-item label="工单制品">
                <a-input
                  v-model:value="filters.partName"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #partCode>
              <a-form-item label="制品编码">
                <a-input
                  v-model:value="filters.partCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #specModel>
              <a-form-item label="主产品规格">
                <a-input
                  v-model:value="filters.specModel"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #material>
              <a-form-item label="主产品材质">
                <a-input
                  v-model:value="filters.material"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #drawingNo>
              <a-form-item label="主产品图号">
                <a-input
                  v-model:value="filters.drawingNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #workCenter>
              <a-form-item label="工作中心">
                <a-select
                  v-model:value="filters.workCenter"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="workCenterOpts"
                />
              </a-form-item>
            </template>
            <template #owner>
              <a-form-item label="负责人">
                <a-select
                  v-model:value="filters.owner"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="ownerOpts"
                />
              </a-form-item>
            </template>
            <template #status>
              <a-form-item label="工单状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="statusOpts"
                />
              </a-form-item>
            </template>
            <template #currentProcessName>
              <a-form-item label="当前工序">
                <a-select
                  v-model:value="filters.currentProcessName"
                  allow-clear
                  show-search
                  placeholder="请选择"
                  size="small"
                  :options="processOpts"
                />
              </a-form-item>
            </template>
            <template #shopKind>
              <a-form-item label="工单类型">
                <a-select
                  v-model:value="filters.shopKind"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="shopKindOpts"
                />
              </a-form-item>
            </template>
            <template #planDateRange>
              <a-form-item label="计划结束">
                <a-range-picker
                  v-model:value="filters.planDateRange"
                  size="small"
                  value-format="YYYY-MM-DD"
                />
              </a-form-item>
            </template>
            <template #overdueOnly>
              <a-form-item label="仅逾期">
                <a-checkbox v-model:checked="filters.overdueOnly">只看逾期</a-checkbox>
              </a-form-item>
            </template>
          </ListFilterFields>
        </ListFilterBar>
      </a-form>
      <ListFilterSettingModal
        v-model:open="filterSettingOpen"
        :settings="filterSettings"
        :default-settings="defaultFilterSettings"
        @apply="applyFilterSettings"
      />
    </div>

    <div class="table-card">
      <a-table
        :columns="mergedColumns"
        :data-source="pagedRows"
        row-key="rowKey"
        size="small"
        bordered
        :scroll="{ x: tableScrollX }"
        :pagination="false"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'orderNo'">
            <a
              v-if="record.salesOrderId"
              class="link-code"
              @click.prevent="openSalesOrder(record)"
              >{{ record.orderNo }}</a
            >
            <span v-else>{{ displayCell(record.orderNo) }}</span>
          </template>
          <template v-else-if="column.key === 'workOrderCode'">
            <a class="link-code" @click.prevent="openWorkOrderList(record)">{{
              record.workOrderCode
            }}</a>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="workOrderStatusColor(record.status)">{{ record.status }}</a-tag>
            <a-tag v-if="record.scheduleIncomplete" color="processing" class="tag-gap"
              >未排完</a-tag
            >
          </template>
          <template v-else-if="column.key === 'overdue'">
            <a-tag :color="record.overdue ? 'error' : 'success'">{{
              record.overdueLabel
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'shopKind'">
            <a-tag>{{ record.shopKindLabel }}</a-tag>
          </template>
          <template v-else-if="column.key === 'planQty'">
            {{ record.planQty || '—' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button type="link" size="small" @click="openTimeline(record)"
              >生产执行进度</a-button
            >
          </template>
          <template v-else-if="column.dataIndex">
            {{ displayCell(record[column.dataIndex]) }}
          </template>
        </template>
      </a-table>

      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="filteredRows.length"
          :show-size-changer="true"
          :page-size-options="['10', '20', '50']"
          show-quick-jumper
          :show-total="(t) => `共 ${t} 条`"
        />
      </div>
    </div>

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="columnSettings"
      :default-settings="defaultColumnSettings"
    />

    <ProductionExecutionTimelineDrawer
      :open="timelineOpen"
      :work-order-rows="timelineRows"
      :initial-work-order-id="timelineWoId"
      @close="timelineOpen = false"
    />
  </div>
</template>

<script>
export default { name: 'ProductionExecutionTrackingView' }
</script>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ReloadOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { buildDetailRowSpans } from '@/composables/useMergedDetailSelection'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useTabs } from '@/composables/useTabs'
import { salesOrderState } from '@/store/salesOrderStore'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import { WORK_ORDER_STATUSES, workOrderStatusColor } from '@/utils/workOrderStatus'
import {
  filterProductionWorkOrderRows,
  findWorkOrderRowByCode,
  findWorkOrderRowsBySalesOrderKey,
  flattenProductionWorkOrderRows,
  summarizeProductionWorkOrderRows,
  summarizeRunningByCurrentProcess,
} from '@/utils/productionOrderExecutionTracking'
import ProductionExecutionTimelineDrawer from './components/ProductionExecutionTimelineDrawer.vue'

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()

const filters = reactive({
  salesOrderNo: '',
  workOrderCode: '',
  productName: '',
  productCode: '',
  partName: '',
  partCode: '',
  specModel: '',
  material: '',
  drawingNo: '',
  workCenter: undefined,
  owner: undefined,
  status: undefined,
  currentProcessName: undefined,
  shopKind: undefined,
  planDateRange: null,
  overdueOnly: false,
  scope: '',
})

const applied = ref({ ...filters })

const filterFieldDefs = [
  { key: 'salesOrderNo', label: '销售单号' },
  { key: 'workOrderCode', label: '工单编号' },
  { key: 'productName', label: '主产品名称' },
  { key: 'productCode', label: '主产品编码' },
  { key: 'partName', label: '工单制品' },
  { key: 'partCode', label: '制品编码' },
  { key: 'specModel', label: '主产品规格' },
  { key: 'material', label: '主产品材质' },
  { key: 'drawingNo', label: '主产品图号' },
  { key: 'workCenter', label: '工作中心' },
  { key: 'owner', label: '负责人' },
  { key: 'status', label: '工单状态' },
  { key: 'currentProcessName', label: '当前工序' },
  { key: 'shopKind', label: '工单类型' },
  { key: 'planDateRange', label: '计划结束' },
  { key: 'overdueOnly', label: '仅逾期' },
]

const {
  filterSettingOpen,
  filterSettings,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  openFilterSetting,
  applyFilterSettings,
} = useListFilterSettings('prod-wo-exec-tracking-filter-v4', filterFieldDefs, { filters })

const statusOpts = WORK_ORDER_STATUSES.map((s) => ({ label: s, value: s }))
const shopKindOpts = [
  { label: '生产工单', value: 'production' },
  { label: '总装工单', value: 'assembly' },
]

/**
 * 列序：销售订单 → 主产品五列 → 工单 → 工单制品五列 → 执行字段
 */
const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '销售单号', key: 'orderNo', width: 140 },
  { title: '客户名称', key: 'customerName', dataIndex: 'customerName', width: 130, ellipsis: true },
  { title: '主产品名称', key: 'mainProductName', dataIndex: 'mainProductName', width: 150, ellipsis: true },
  { title: '主产品编码', key: 'mainProductCode', dataIndex: 'mainProductCode', width: 120, ellipsis: true },
  { title: '主产品规格', key: 'mainSpecModel', dataIndex: 'mainSpecModel', width: 110, ellipsis: true },
  { title: '主产品材质', key: 'mainMaterial', dataIndex: 'mainMaterial', width: 90, ellipsis: true },
  { title: '主产品图号', key: 'mainDrawingNo', dataIndex: 'mainDrawingNo', width: 110, ellipsis: true },
  { title: '工单编号', key: 'workOrderCode', width: 160 },
  { title: '工单类型', key: 'shopKind', width: 96 },
  { title: '工单状态', key: 'status', width: 120 },
  { title: '工单制品', key: 'partName', dataIndex: 'partName', width: 130, ellipsis: true },
  { title: '制品编码', key: 'partCode', dataIndex: 'partCode', width: 110, ellipsis: true },
  { title: '制品规格', key: 'partSpecModel', dataIndex: 'partSpecModel', width: 100, ellipsis: true },
  { title: '制品材质', key: 'partMaterial', dataIndex: 'partMaterial', width: 90, ellipsis: true },
  { title: '制品图号', key: 'partDrawingNo', dataIndex: 'partDrawingNo', width: 100, ellipsis: true },
  { title: '工作中心', key: 'workCenter', dataIndex: 'workCenter', width: 110 },
  { title: '负责人', key: 'owner', dataIndex: 'owner', width: 90 },
  { title: '计划数量', key: 'planQty', width: 88, align: 'right' },
  { title: '排产进度', key: 'scheduleProgressText', dataIndex: 'scheduleProgressText', width: 96 },
  { title: '工艺进度', key: 'processProgressText', dataIndex: 'processProgressText', width: 88 },
  { title: '当前工序', key: 'currentProcessName', dataIndex: 'currentProcessName', width: 100 },
  { title: '计划开始', key: 'planStart', dataIndex: 'planStart', width: 110 },
  { title: '计划结束', key: 'planEnd', dataIndex: 'planEnd', width: 110 },
  { title: '逾期', key: 'overdue', width: 80 },
  { title: '阻塞提示', key: 'blockHint', dataIndex: 'blockHint', width: 140, ellipsis: true },
  { title: '操作', key: 'action', width: 120, fixed: 'right' },
]

const {
  columnSettings,
  columnDrawerOpen,
  displayColumns,
  tableScrollX,
  defaultColumnSettings,
} = useTableColumnSettings('prod-wo-exec-tracking-v3', baseColumns, { minScrollX: 3200 })

const pagination = reactive({ current: 1, pageSize: 20 })
const tick = ref(0)

const allRows = computed(() => {
  void tick.value
  void workOrderState.orders
  void assemblyWorkOrderState.orders
  void salesOrderState.orders
  return flattenProductionWorkOrderRows()
})

/** 工作中心 / 负责人选项随数据生成 */
const workCenterOpts = computed(() => {
  const set = new Set()
  allRows.value.forEach((r) => {
    if (r.workCenter && r.workCenter !== '—') set.add(r.workCenter)
  })
  return [...set].sort().map((v) => ({ label: v, value: v }))
})

const ownerOpts = computed(() => {
  const set = new Set()
  allRows.value.forEach((r) => {
    if (r.owner && r.owner !== '—') set.add(r.owner)
  })
  return [...set].sort().map((v) => ({ label: v, value: v }))
})

/** 当前工序下拉：含「无当前工序」 */
const processOpts = computed(() => {
  const set = new Set()
  let hasEmpty = false
  allRows.value.forEach((r) => {
    if (!r.currentProcessName || r.currentProcessName === '—') hasEmpty = true
    else set.add(r.currentProcessName)
  })
  const opts = [...set].sort().map((v) => ({ label: v, value: v }))
  if (hasEmpty) opts.push({ label: '（无当前工序）', value: '（无当前工序）' })
  return opts
})

/**
 * 工序在制汇总：在「其它条件」基础上统计执行中工单，不受当前工序筛选影响，避免点选后汇总条塌缩
 */
const processSummaryBaseRows = computed(() =>
  filterProductionWorkOrderRows(allRows.value, {
    ...applied.value,
    currentProcessName: undefined,
    planDateRange: applied.value.planDateRange?.length === 2 ? applied.value.planDateRange : null,
  }),
)

const processSummary = computed(() =>
  summarizeRunningByCurrentProcess(processSummaryBaseRows.value),
)

const filteredRows = computed(() =>
  filterProductionWorkOrderRows(allRows.value, {
    ...applied.value,
    planDateRange: applied.value.planDateRange?.length === 2 ? applied.value.planDateRange : null,
  }),
)

const summary = computed(() => summarizeProductionWorkOrderRows(filteredRows.value))

const pagedRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredRows.value.slice(start, start + pagination.pageSize)
})

/** 销售订单列合并 */
const salesSpans = computed(() =>
  buildDetailRowSpans(pagedRows.value, (row) => String(row.salesOrderKey || '')),
)
/** 主产品列合并（同销售单同主产品） */
const productSpans = computed(() =>
  buildDetailRowSpans(pagedRows.value, (row) => String(row.mainProductKey || '')),
)

const SALES_MERGE_KEYS = new Set(['orderNo', 'customerName'])
const PRODUCT_MERGE_KEYS = new Set([
  'mainProductName',
  'mainProductCode',
  'mainSpecModel',
  'mainMaterial',
  'mainDrawingNo',
])

const mergedColumns = computed(() =>
  displayColumns.value.map((col) => {
    if (SALES_MERGE_KEYS.has(col.key)) {
      return {
        ...col,
        customCell: (_record, index) => ({
          rowSpan: salesSpans.value[index] ?? 1,
          style: { verticalAlign: 'middle' },
        }),
      }
    }
    if (PRODUCT_MERGE_KEYS.has(col.key)) {
      return {
        ...col,
        customCell: (_record, index) => ({
          rowSpan: productSpans.value[index] ?? 1,
          style: { verticalAlign: 'middle' },
        }),
      }
    }
    return col
  }),
)

const timelineOpen = ref(false)
const timelineRows = ref([])
const timelineWoId = ref('')

function displayCell(val) {
  if (val == null || val === '') return '—'
  return val
}

function handleSearch() {
  applied.value = {
    ...filters,
    planDateRange: filters.planDateRange ? [...filters.planDateRange] : null,
  }
  pagination.current = 1
}

function handleReset() {
  filters.salesOrderNo = ''
  filters.workOrderCode = ''
  filters.productName = ''
  filters.productCode = ''
  filters.partName = ''
  filters.partCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.drawingNo = ''
  filters.workCenter = undefined
  filters.owner = undefined
  filters.status = undefined
  filters.currentProcessName = undefined
  filters.shopKind = undefined
  filters.planDateRange = null
  filters.overdueOnly = false
  filters.scope = ''
  handleSearch()
}

function applyScope(scope) {
  filters.scope = scope
  filters.overdueOnly = scope === 'overdue'
  filters.status = undefined
  filters.shopKind = undefined
  handleSearch()
}

/** 点工序汇总条：写入当前工序，并收窄到执行中便于看在制 */
function filterByProcess(processName) {
  filters.currentProcessName = processName
  filters.scope = 'running'
  filters.status = undefined
  filters.overdueOnly = false
  handleSearch()
}

function clearProcessFilter() {
  filters.currentProcessName = undefined
  handleSearch()
}

function handleRefresh() {
  tick.value += 1
}

function openTimeline(record) {
  timelineRows.value = findWorkOrderRowsBySalesOrderKey(allRows.value, record.salesOrderKey)
  if (!timelineRows.value.length) timelineRows.value = [record]
  timelineWoId.value = record.workOrderId
  timelineOpen.value = true
}

function openSalesOrder(record) {
  if (!record.salesOrderId) return
  const path = `/sales/orders/${record.salesOrderId}`
  openTab(path, `销售订单 ${record.orderNo}`)
  router.push(path)
}

function openWorkOrderList(record) {
  const path =
    record.shopKind === 'assembly'
      ? '/production/assembly-work-orders'
      : '/production/work-orders'
  openTab(path, record.shopKind === 'assembly' ? '总装工单' : '生产工单')
  router.push({ path, query: { code: record.workOrderCode } })
}

function applyRouteQuery() {
  const q = route.query || {}
  if (q.salesOrderNo) filters.salesOrderNo = String(q.salesOrderNo)
  if (q.workOrderCode) filters.workOrderCode = String(q.workOrderCode)
  if (q.code && !q.workOrderCode) filters.workOrderCode = String(q.code)
  handleSearch()
  const code = filters.workOrderCode || String(q.workOrderCode || q.code || '')
  if (code) {
    const hit = findWorkOrderRowByCode(filteredRows.value, code)
    if (hit) openTimeline(hit)
  } else if (filters.salesOrderNo) {
    const pack = filteredRows.value.filter((r) =>
      String(r.orderNo).includes(String(filters.salesOrderNo)),
    )
    if (pack.length) openTimeline(pack[0])
  }
}

watch(
  () => [route.query.salesOrderNo, route.query.workOrderCode, route.query.code],
  () => applyRouteQuery(),
)

onMounted(() => {
  applyRouteQuery()
})
</script>

<style lang="less" scoped>
.exec-tracking-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
}

.io-stat-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.io-stat-card {
  flex: 1 1 140px;
  min-width: 120px;
  padding: 16px 20px;
  background: linear-gradient(180deg, #e8f3ff 0%, #ffffff 70%);
  border: 1px solid #d6e4ff;
  border-radius: 8px;
  cursor: pointer;
  transition: box-shadow 0.2s, transform 0.2s;

  &:nth-child(2) {
    background: linear-gradient(180deg, #fff1f0 0%, #ffffff 70%);
    border-color: #ffd8d4;
  }

  &:nth-child(3) {
    background: linear-gradient(180deg, #e6fffb 0%, #ffffff 70%);
    border-color: #b5f5ec;
  }

  &:nth-child(4) {
    background: linear-gradient(180deg, #fff7e8 0%, #ffffff 70%);
    border-color: #ffe4ba;
  }

  &:nth-child(5) {
    background: linear-gradient(180deg, #e8fff3 0%, #ffffff 70%);
    border-color: #c8f0dc;
  }

  &:nth-child(6) {
    background: linear-gradient(180deg, #f3eeff 0%, #ffffff 70%);
    border-color: #e4d9ff;
  }

  &:hover {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    transform: translateY(-1px);
  }
}

.io-stat-label {
  /* 跟系统表体字号三档，禁止写死 12px */
  font-size: var(--fs-body, 12px);
  line-height: var(--lh-body, 18px);
  color: var(--text-3, #86909c);
}

.io-stat-value {
  margin-top: 4px;
  /* 大数字同样跟表体档，靠字重区分层级 */
  font-size: var(--fs-body, 12px);
  line-height: var(--lh-body, 18px);
  font-weight: 600;
  color: var(--text-1, #1f2329);

  &.warn {
    color: #f5222d;
  }
}

.io-stat-extra {
  margin-top: 4px;
  font-size: var(--fs-body, 12px);
  line-height: var(--lh-body, 18px);
  color: var(--text-3, #86909c);
}

.process-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  padding: 10px 12px;
  background: #fff;
  border-radius: 8px;
}

.process-summary-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.process-summary-actions {
  flex-shrink: 0;
  margin-left: auto;
}

.process-summary-label {
  font-size: var(--fs-body, 12px);
  line-height: var(--lh-body, 18px);
  font-weight: 600;
  color: var(--text-2, #4e5969);
  margin-right: 4px;
}

.process-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid #e5e6eb;
  border-radius: 16px;
  background: #f7f8fa;
  cursor: pointer;
  font-size: var(--fs-body, 12px);
  line-height: var(--lh-body, 18px);
  color: var(--text-1, #1f2329);

  &:hover {
    border-color: #91caff;
    background: #e6f4ff;
  }

  &.active {
    border-color: #1677ff;
    background: #e6f4ff;
    color: #1677ff;
  }

  &.clear {
    border-style: dashed;
    color: var(--text-3, #86909c);
  }
}

.process-chip-count {
  min-width: 18px;
  padding: 0 6px;
  border-radius: 10px;
  background: #1677ff;
  color: #fff;
  font-weight: 600;
  text-align: center;

  .process-chip.active & {
    background: #1677ff;
  }
}

.filter-card {
  margin-bottom: 8px;
  padding: 12px;
  background: #fff;
  border-radius: 8px;
}

.table-card {
  padding: 8px 12px 12px;
  background: #fff;
  border-radius: 8px;
}

.link-code {
  color: #1677ff;
  cursor: pointer;
  &:hover {
    color: #4096ff;
  }
}

.tag-gap {
  margin-left: 4px;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
