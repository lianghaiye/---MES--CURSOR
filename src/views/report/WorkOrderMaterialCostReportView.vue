<template>
  <div class="report-query list-page">
    <div class="filter-card">
      <div class="report-head">
        <div>
          <div class="report-title">工单用料核对表</div>
          <div class="report-sub">
            按工单核对 EBOM
            计划用料与已确认实耗。计划金额优先取批次金额。系统核对中表示还有未完成事项。点「用料明细」可下钻查看该工单
            EBOM 展开清单。
            <span class="time-tag">时间口径：计划日期</span>
          </div>
        </div>
        <a-button type="link" @click="goCenter">返回目录</a-button>
      </div>
      <a-form layout="inline" class="filter-form horizontal-form" :model="filters">
        <ListFilterBar :field-count="3" search-text="查询" @search="runQuery" @reset="handleReset">
          <a-form-item label="计划日期">
            <a-range-picker
              v-model:value="filters.dateRange"
              size="small"
              style="width: 100%"
              :placeholder="['开始日期', '结束日期']"
            />
          </a-form-item>
          <a-form-item label="关键词">
            <a-input
              v-model:value="filters.keyword"
              allow-clear
              size="small"
              placeholder="工单号 / 产品"
            />
          </a-form-item>
          <a-form-item label="系统核对">
            <a-select
              v-model:value="filters.reconcileStatus"
              allow-clear
              size="small"
              placeholder="全部"
              :options="statusOptions"
            />
          </a-form-item>
          <template #toolbar>
            <a-button size="small" @click="handleExportSummary">
              <DownloadOutlined />
              导出汇总
            </a-button>
            <a-button size="small" @click="handleExportDetail">
              <DownloadOutlined />
              导出用料明细
            </a-button>
          </template>
        </ListFilterBar>
      </a-form>
    </div>

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          共 <strong>{{ rows.length }}</strong> 行
          <span class="sum-item">· 计划材料金额 {{ summaryText(summary.planAmount) }}</span>
          <span class="sum-item">· 实际材料金额 {{ summaryText(summary.actualAmount) }}</span>
          <span class="sum-item">· 余料金额 {{ summaryText(summary.unsettledAmount) }}</span>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="pagedRows"
        row-key="__rowKey"
        size="small"
        bordered
        :scroll="{ x: tableScrollX }"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'reconcileStatus'">
            <a-tag
              :color="record.reconcileStatus === RECONCILE_STATUS.DONE ? 'success' : 'warning'"
            >
              {{ record.reconcileStatus }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'index'">
            {{ record.__seq }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button type="link" size="small" @click="openDetail(record)">用料明细</a-button>
          </template>
          <template v-else-if="isAmountKey(column.key)">
            {{ moneyText(record[column.key]) }}
          </template>
          <template v-else-if="isQtyKey(column.key)">
            {{ qtyText(record[column.key]) }}
          </template>
          <template v-else>
            {{ display(record[column.key]) }}
          </template>
        </template>
      </a-table>
      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          size="small"
          show-size-changer
          :total="rows.length"
          :show-total="(t) => `共 ${t} 条`"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onActivated, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { DownloadOutlined } from '@ant-design/icons-vue'
import { useTabs } from '@/composables/useTabs'
import ListFilterBar from '@/components/ListFilterBar.vue'
import { buildExportFileName, exportRowsToExcel } from '@/utils/excelExport'
import {
  RECONCILE_STATUS,
  buildWorkOrderMaterialCostRows,
  buildWorkOrderMaterialCostTreeLines,
} from '@/utils/workOrderMaterialCostReport'
import { workOrderMaterialCostAdjustState } from '@/store/workOrderMaterialCostAdjustStore'

defineOptions({ name: 'WorkOrderMaterialCostReportView' })

const route = useRoute()
const router = useRouter()
const { openTab, closeTab } = useTabs()

const filters = reactive({
  dateRange: [dayjs().startOf('year'), dayjs()],
  keyword: '',
  reconcileStatus: undefined,
})
const applied = ref({ ...filters, dateRange: [...filters.dateRange] })
const rows = ref([])
const pagination = reactive({ current: 1, pageSize: 20 })

const statusOptions = [
  { label: RECONCILE_STATUS.OPEN, value: RECONCILE_STATUS.OPEN },
  { label: RECONCILE_STATUS.DONE, value: RECONCILE_STATUS.DONE },
]

const columns = [
  { title: '序号', key: 'index', width: 64, align: 'center' },
  { title: '工单号', key: 'workOrderNo', dataIndex: 'workOrderNo', width: 160 },
  { title: '工单类型', key: 'orderCategory', dataIndex: 'orderCategory', width: 110 },
  { title: '产品', key: 'productName', dataIndex: 'productName', width: 160 },
  { title: '状态', key: 'status', dataIndex: 'status', width: 90 },
  { title: '计划日期', key: 'planDate', dataIndex: 'planDate', width: 200 },
  { title: '完工数', key: 'doneQty', dataIndex: 'doneQty', width: 90, align: 'right' },
  {
    title: '物料种数',
    key: 'materialSkuCount',
    dataIndex: 'materialSkuCount',
    width: 90,
    align: 'right',
  },
  { title: '计划材料金额', key: 'planAmount', dataIndex: 'planAmount', width: 120, align: 'right' },
  {
    title: '实际材料金额',
    key: 'actualAmount',
    dataIndex: 'actualAmount',
    width: 120,
    align: 'right',
  },
  { title: '差异', key: 'diffAmount', dataIndex: 'diffAmount', width: 110, align: 'right' },
  {
    title: '余料金额',
    key: 'unsettledAmount',
    dataIndex: 'unsettledAmount',
    width: 130,
    align: 'right',
  },
  { title: '系统核对', key: 'reconcileStatus', dataIndex: 'reconcileStatus', width: 130 },
  { title: '操作', key: 'action', width: 100, fixed: 'right' },
]

const tableScrollX = computed(() => columns.reduce((s, c) => s + (c.width || 120), 0))

const pagedRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return rows.value.slice(start, start + pagination.pageSize).map((r, i) => ({
    ...r,
    __seq: start + i + 1,
    __rowKey: `summary-${start + i}`,
  }))
})

const summary = computed(() => {
  const sum = (key) => {
    let total = 0
    let known = 0
    let missing = 0
    rows.value.forEach((row) => {
      if (row[key] == null) {
        missing += 1
        return
      }
      known += 1
      total += Number(row[key]) || 0
    })
    if (!rows.value.length) return { amount: 0, partial: false }
    if (!known) return { amount: null, partial: missing > 0 }
    return { amount: Math.round(total * 100) / 100, partial: missing > 0 }
  }
  return {
    planAmount: sum('planAmount'),
    actualAmount: sum('actualAmount'),
    unsettledAmount: sum('unsettledAmount'),
  }
})

function isAmountKey(key) {
  return ['planAmount', 'actualAmount', 'diffAmount', 'unsettledAmount'].includes(key)
}

function isQtyKey(key) {
  return ['doneQty'].includes(key)
}

function display(val) {
  return val !== undefined && val !== null && String(val).trim() !== '' ? val : '—'
}

function moneyText(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `¥${n.toFixed(2)}`
}

function summaryText(item) {
  if (!item || item.amount == null) return '—'
  const text = moneyText(item.amount)
  return item.partial ? `${text}（部分未计价）` : text
}

function qtyText(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return String(Math.round(n * 1000) / 1000)
}

function runQuery() {
  applied.value = {
    dateRange: filters.dateRange ? [...filters.dateRange] : null,
    keyword: filters.keyword,
    reconcileStatus: filters.reconcileStatus,
  }
  rows.value = buildWorkOrderMaterialCostRows(applied.value)
  pagination.current = 1
}

function handleReset() {
  filters.dateRange = [dayjs().startOf('year'), dayjs()]
  filters.keyword = ''
  filters.reconcileStatus = undefined
  runQuery()
}

function openDetail(record) {
  const no = String(record?.workOrderNo || '').trim()
  if (!no) return
  const path = `/report/work-order-material-cost/${encodeURIComponent(no)}`
  openTab(path, `用料明细 ${no}`)
  router.push(path)
}

function exportSummaryRows() {
  const fields = columns
    .filter((c) => c.key !== 'action')
    .map((c) => ({
      title: c.title,
      getValue: (row) => {
        if (c.key === 'index') return row.__seq
        const val = row[c.key]
        if (isAmountKey(c.key)) return val == null ? '' : Number(val).toFixed(2)
        return val ?? ''
      },
    }))
  exportRowsToExcel({
    rows: rows.value.map((r, i) => ({ ...r, __seq: i + 1 })),
    fields,
    fileName: buildExportFileName('工单用料核对表'),
    sheetName: '工单汇总',
  })
}

function handleExportSummary() {
  if (!rows.value.length) {
    message.warning('暂无数据可导出')
    return
  }
  exportSummaryRows()
  message.success('已导出')
}

function handleExportDetail() {
  const lines = buildWorkOrderMaterialCostTreeLines(applied.value)
  if (!lines.length) {
    message.warning('暂无数据可导出')
    return
  }
  exportRowsToExcel({
    rows: lines.map((r, i) => ({ ...r, __seq: i + 1 })),
    fields: [
      { title: '序号', getValue: (r) => r.__seq },
      { title: '工单号', getValue: (r) => r.workOrderNo },
      { title: '产品', getValue: (r) => r.productName },
      { title: '层级', getValue: (r) => r.level },
      { title: '上级物料', getValue: (r) => r.parentCode || '' },
      { title: '物料编码', getValue: (r) => r.itemCode },
      { title: '物料名称', getValue: (r) => r.itemName },
      { title: '规格型号', getValue: (r) => r.specModel },
      { title: '计划用量', getValue: (r) => (r.planQty == null ? '' : r.planQty) },
      { title: '已领', getValue: (r) => (r.issuedQty == null ? '' : r.issuedQty) },
      { title: '已退', getValue: (r) => (r.returnedQty == null ? '' : r.returnedQty) },
      { title: '实际耗用', getValue: (r) => (r.consumedQty == null ? '' : r.consumedQty) },
      { title: '余料', getValue: (r) => (r.unsettledQty == null ? '' : r.unsettledQty) },
      { title: '出库批次', getValue: (r) => r.batchText || '' },
      {
        title: '批次金额',
        getValue: (r) => (r.batchAmount == null ? '' : Number(r.batchAmount).toFixed(2)),
      },
      {
        title: '计划金额',
        getValue: (r) => (r.planAmount == null ? '' : Number(r.planAmount).toFixed(2)),
      },
      {
        title: '实际金额',
        getValue: (r) => (r.actualAmount == null ? '' : Number(r.actualAmount).toFixed(2)),
      },
      { title: '行状态', getValue: (r) => r.lineStatus || '' },
      { title: '报表调整', getValue: (r) => (r.adjusted ? '是' : '否') },
    ],
    fileName: buildExportFileName('工单用料核对明细'),
    sheetName: '用料明细',
  })
  message.success('已导出')
}

function goCenter() {
  const path = '/report/overview'
  openTab(path, '报表中心')
  closeTab(route.fullPath || route.path)
  router.push(path)
}

watch(
  () => workOrderMaterialCostAdjustState.items,
  () => {
    rows.value = buildWorkOrderMaterialCostRows(applied.value)
  },
  { deep: true },
)

onActivated(() => {
  rows.value = buildWorkOrderMaterialCostRows(applied.value)
})

runQuery()
</script>

<style lang="less" scoped>
.report-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.report-title {
  font-size: 16px;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.88);
}

.report-sub {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  line-height: 1.5;
}

.time-tag {
  margin-left: 8px;
  color: #1677ff;
}

.summary-bar {
  margin-bottom: 8px;
}

.sum-item {
  margin-left: 4px;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
