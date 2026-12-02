<template>
  <div class="outsourcing-issue-page">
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
            <template #issueOrderNo>
              <a-form-item label="发料单号">
                <a-input
                  v-model:value="filters.issueOrderNo"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #outboundOrderNo>
              <a-form-item label="出库单号">
                <a-input
                  v-model:value="filters.outboundOrderNo"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #outsourcingOrderNo>
              <a-form-item label="外协单号">
                <a-input
                  v-model:value="filters.outsourcingOrderNo"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #outboundStatus>
              <a-form-item label="出库状态">
                <a-select
                  v-model:value="filters.outboundStatus"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="statusOpts"
                />
              </a-form-item>
            </template>
            <template #supplier>
              <a-form-item label="供应商">
                <a-select
                  v-model:value="filters.supplier"
                  allow-clear
                  size="small"
                  show-search
                  option-filter-prop="label"
                  placeholder="请选择"
                  :options="supplierOpts"
                />
              </a-form-item>
            </template>
            <template #shipWarehouse>
              <a-form-item label="出库仓库">
                <a-select
                  v-model:value="filters.shipWarehouse"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="warehouseOpts"
                />
              </a-form-item>
            </template>
            <template #productName>
              <a-form-item label="产品名称">
                <a-input
                  v-model:value="filters.productName"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #productCode>
              <a-form-item label="产品编号">
                <a-input
                  v-model:value="filters.productCode"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #specModel>
              <a-form-item label="规格型号">
                <a-input
                  v-model:value="filters.specModel"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #material>
              <a-form-item label="材质">
                <a-input
                  v-model:value="filters.material"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #creator>
              <a-form-item label="申请人">
                <a-input
                  v-model:value="filters.creator"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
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

    <div class="toolbar-row">
      <a-space wrap :size="8">
        <!-- 导出交互对齐销售订单列表：打开字段选择弹窗 -->
        <a-button size="small" @click="exportModalOpen = true">导出</a-button>
        <!-- 批量打印发料单（交互对齐领料管理） -->
        <a-button size="small" @click="openPrintModal">
          <PrinterOutlined />
          打印发料单
        </a-button>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <a-tooltip title="刷新">
          <a-button type="text" size="small" @click="handleRefresh">
            <ReloadOutlined />
          </a-button>
        </a-tooltip>
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择 <strong>{{ selectedDetailKeys.length }}</strong> 项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          共计 {{ detailRows.length }} 条明细。
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 固定明细视图：一行一物料，发料单级字段合并；无单据/明细双切换 -->
      <a-table
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: tableScrollX }"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'outboundStatus'">
            <a-tag :color="outsourcingIssueOutboundStatusColor(record.outboundStatus)">
              {{ record.outboundStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'issueOrderNo'">
            <a class="link-code" @click.prevent="openDetail(record.issue)">
              {{ record.issueOrderNo || '—' }}
            </a>
          </template>
          <template v-else-if="column.key === 'outboundOrderNo'">
            {{ record.outboundOrderNo || '—' }}
          </template>
          <template v-else-if="column.key === 'outsourcingOrderNo'">
            <a
              v-if="record.outsourcingOrderId"
              class="link-code"
              @click.prevent="openOutsourcingOrder(record)"
            >
              {{ record.outsourcingOrderNo || '—' }}
            </a>
            <span v-else>{{ record.outsourcingOrderNo || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'lineApplyQty'">
            {{ formatQtyWithUnit(record.lineApplyQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'confirmedAt'">
            {{ formatDateTimeMinute(record.confirmedAt) || '—' }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) || '—' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="openDetail(record.issue)">详情</a-button>
              <a-button type="link" size="small" @click="openPrintOne(record.issue)">打印</a-button>
            </a-space>
          </template>
        </template>
      </a-table>

      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="detailRows.length"
          size="small"
          show-size-changer
          :page-size-options="['10', '20', '50', '100']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="columnSettings"
      :default-settings="defaultColumnSettings"
    />

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="detailRows.length"
      :selected-count="selectedDetailKeys.length"
      @export="doExport"
    />

    <OutsourcingIssuePrintModal
      v-model:open="printModalOpen"
      :record="printRecord"
      :records="printRecords"
    />
  </div>
</template>

<script>
export default { name: 'OutsourcingIssueManagementView' }
</script>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { ReloadOutlined, PrinterOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { outsourcingOrderState } from '@/store/outsourcingOrderStore'
import {
  OUTSOURCING_ISSUE_OUTBOUND_STATUS_OPTIONS,
  filterOutsourcingIssueApplications,
  listOutsourcingIssueApplications,
  listOutsourcingIssueSuppliers,
  listOutsourcingIssueWarehouses,
  outsourcingIssueOutboundStatusColor,
} from '@/utils/outsourcingIssueApplications'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import OutsourcingIssuePrintModal from './components/OutsourcingIssuePrintModal.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useListExport } from '@/composables/useListExport'
import { outsourcingIssueExportFields } from '@/utils/exportFields/outsourcingIssueExport'
import { useTabs } from '@/composables/useTabs'
import { formatDateTimeMinute } from '@/utils/dateTimeDisplay'
import { formatQtyWithUnit } from '@/utils/numberFormat'

const router = useRouter()
const { openTab } = useTabs()

const filters = reactive({
  issueOrderNo: '',
  outboundOrderNo: '',
  outsourcingOrderNo: '',
  outboundStatus: undefined,
  supplier: undefined,
  shipWarehouse: undefined,
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  creator: '',
})

/** 外协发料管理：搜索条件元数据 */
const filterFieldDefs = [
  { key: 'issueOrderNo', label: '发料单号', clearTo: '' },
  { key: 'outboundOrderNo', label: '出库单号', clearTo: '' },
  { key: 'outsourcingOrderNo', label: '外协单号', clearTo: '' },
  { key: 'outboundStatus', label: '出库状态', clearTo: undefined },
  { key: 'supplier', label: '供应商', clearTo: undefined },
  { key: 'shipWarehouse', label: '出库仓库', clearTo: undefined },
  { key: 'productName', label: '产品名称', clearTo: '' },
  { key: 'productCode', label: '产品编号', clearTo: '' },
  { key: 'specModel', label: '规格型号', clearTo: '' },
  { key: 'material', label: '材质', clearTo: '' },
  { key: 'creator', label: '申请人', clearTo: '' },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('outsourcing-issue-filter-v1', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const selectedDetailKeys = ref([])
const refreshTick = ref(0)
const pagination = reactive({ current: 1, pageSize: 10 })
const printModalOpen = ref(false)
const printRecord = ref(null)
const printRecords = ref([])

const statusOpts = OUTSOURCING_ISSUE_OUTBOUND_STATUS_OPTIONS.map((v) => ({ label: v, value: v }))
const supplierOpts = computed(() => {
  void outsourcingOrderState.orders.length
  void refreshTick.value
  return listOutsourcingIssueSuppliers()
})
const warehouseOpts = computed(() => {
  void outsourcingOrderState.orders.length
  void refreshTick.value
  return listOutsourcingIssueWarehouses()
})

/**
 * 明细列表列：发料单级合并 + 行级物料；含出库单号、出库时间。
 * 列显隐键 outsourcing-issue-detail-v1。
 */
const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '出库状态', key: 'outboundStatus', width: 100, fixed: 'left' },
  { title: '发料单号', key: 'issueOrderNo', width: 150, fixed: 'left' },
  { title: '出库单号', key: 'outboundOrderNo', width: 150 },
  { title: '外协单号', key: 'outsourcingOrderNo', width: 140 },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 140, ellipsis: true },
  { title: '出库仓库', key: 'shipWarehouse', dataIndex: 'shipWarehouse', width: 110 },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 150, ellipsis: true },
  { title: '产品编码', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  // 申请数量与单位合并展示
  { title: '申请数量', key: 'lineApplyQty', width: 120, align: 'right' },
  { title: '出库时间', key: 'confirmedAt', width: 150 },
  { title: '出货日期', key: 'shipDate', dataIndex: 'shipDate', width: 110 },
  { title: '申请人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '申请时间', key: 'createdAt', width: 150 },
  { title: '操作', key: 'action', width: 120, fixed: 'right' },
]

const { columnSettings, columnDrawerOpen, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('outsourcing-issue-detail-v1', detailBaseColumns)

/** 导出：筛选后全部明细 / 勾选明细（对齐销售订单 useListExport） */
const { exportModalOpen, exportFieldSettings, defaultExportFieldSettings, doExport } =
  useListExport({
    storageKey: 'outsourcing-issue-list',
    fieldDefinitions: outsourcingIssueExportFields,
    getFilteredRows: () => detailRows.value,
    getSelectedRows: () => {
      const keySet = new Set(selectedDetailKeys.value)
      return detailRows.value.filter((row) => keySet.has(row.rowKey))
    },
    fileNamePrefix: '发料管理',
  })

const filteredList = computed(() => {
  void outsourcingOrderState.orders.length
  void refreshTick.value
  return filterOutsourcingIssueApplications(
    listOutsourcingIssueApplications(),
    appliedFilters.value,
  )
})

/**
 * 按 lineItems 拆行；无明细仍占一行。
 */
const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((issue) => {
    const lines = Array.isArray(issue.lineItems) ? issue.lineItems : []
    const base = {
      issue,
      issueId: issue.id,
      outboundStatus: issue.outboundStatus,
      issueOrderNo: issue.issueOrderNo || '—',
      outboundOrderNo: issue.outboundOrderNo || '—',
      outsourcingOrderId: issue.outsourcingOrderId,
      outsourcingOrderNo: issue.outsourcingOrderNo || '—',
      supplier: issue.supplier || '—',
      shipWarehouse: issue.shipWarehouse || '—',
      shipDate: issue.shipDate || '—',
      confirmedAt: issue.confirmedAt || '',
      creator: issue.creator || '—',
      createdAt: issue.createdAt || '',
    }
    if (!lines.length) {
      rows.push({
        ...base,
        rowKey: `${issue.id}-0`,
        productName: '—',
        productCode: '—',
        specModel: '—',
        material: '—',
        lineApplyQty: null,
        unit: '—',
      })
      return
    }
    lines.forEach((line, idx) => {
      const applyQty = line.applyQty != null ? line.applyQty : line.issueQty ?? line.shipQty
      rows.push({
        ...base,
        rowKey: `${issue.id}-${line.id || idx}`,
        productName: line.productName || line.itemName || '—',
        productCode: line.productCode || line.itemCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        lineApplyQty: applyQty,
        unit: line.unit || '—',
      })
    })
  })
  return rows
})

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 发料单级字段：同单连续行合并（仅当前页） */
const DETAIL_MERGE_KEYS = new Set([
  'outboundStatus',
  'issueOrderNo',
  'outboundOrderNo',
  'outsourcingOrderNo',
  'supplier',
  'shipWarehouse',
  'shipDate',
  'confirmedAt',
  'creator',
  'createdAt',
  'action',
])

const detailRowSpans = computed(() => {
  const list = pagedDetailRows.value
  const spans = new Array(list.length).fill(1)
  let i = 0
  while (i < list.length) {
    let j = i + 1
    while (j < list.length && list[j].issueId === list[i].issueId) j += 1
    spans[i] = j - i
    for (let k = i + 1; k < j; k += 1) spans[k] = 0
    i = j
  }
  return spans
})

const mergedDetailColumns = computed(() =>
  displayColumns.value.map((col) => {
    if (!DETAIL_MERGE_KEYS.has(col.key)) return col
    return {
      ...col,
      customCell: (_record, index) => ({
        rowSpan: detailRowSpans.value[index] ?? 1,
        style: { verticalAlign: 'middle' },
      }),
    }
  }),
)

const rowSelection = computed(() => ({
  fixed: true,
  selectedRowKeys: selectedDetailKeys.value,
  onChange: (keys) => {
    selectedDetailKeys.value = keys
  },
}))

function clearSelection() {
  selectedDetailKeys.value = []
}

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
  clearSelection()
}

function handleReset() {
  filters.issueOrderNo = ''
  filters.outboundOrderNo = ''
  filters.outsourcingOrderNo = ''
  filters.outboundStatus = undefined
  filters.supplier = undefined
  filters.shipWarehouse = undefined
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.creator = ''
  appliedFilters.value = { ...filters }
  pagination.current = 1
  clearSelection()
}

function handleRefresh() {
  refreshTick.value += 1
  message.success('已刷新')
}

function openDetail(issue) {
  if (!issue?.id) return
  const path = `/procurement/outsourcing-issue/${issue.id}`
  openTab(path, `发料申请 ${issue.issueOrderNo || ''}`.trim())
  router.push({ name: 'procurement-outsourcing-issue-detail', params: { id: issue.id } })
}

function openOutsourcingOrder(record) {
  if (!record?.outsourcingOrderId) return
  const path = `/procurement/outsourcing-orders/${record.outsourcingOrderId}`
  openTab(path, `外协订单 ${record.outsourcingOrderNo || ''}`.trim())
  router.push({
    name: 'procurement-outsourcing-orders-detail',
    params: { id: record.outsourcingOrderId },
  })
}

/** 勾选明细反推去重发料单 id（对齐领料明细勾选） */
const selectedIssueIds = computed(() => {
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.issueId)),
  ]
})

/** 行内打印：打开单张发料单打印弹窗 */
function openPrintOne(issue) {
  if (!issue) return
  printRecord.value = issue
  printRecords.value = []
  printModalOpen.value = true
}

/** 工具栏批量打印发料单 */
function openPrintModal() {
  if (!selectedIssueIds.value.length) {
    message.warning('请先选择要打印的发料单')
    return
  }
  const idSet = new Set(selectedIssueIds.value)
  const targets = filteredList.value.filter((r) => idSet.has(r.id))
  if (!targets.length) {
    message.warning('未找到可打印的发料单')
    return
  }
  if (targets.length === 1) {
    openPrintOne(targets[0])
    return
  }
  printRecord.value = null
  printRecords.value = targets
  printModalOpen.value = true
}
</script>

<style lang="less" scoped>
.outsourcing-issue-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
}

.filter-card,
.table-card {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.filter-card {
  padding: 10px 12px 6px;
  margin-bottom: 8px;
}

.horizontal-form {
  width: 100%;

  :deep(.ant-form-item) {
    width: 100%;
    margin-bottom: 0;
  }

  :deep(.ant-form-item-row) {
    flex-wrap: nowrap;
    align-items: center;
  }

  :deep(.ant-form-item-label > label) {
    height: 24px;
    line-height: 24px;
    font-size: 13px;
  }

  .filter-actions-item {
    :deep(.ant-form-item-label) {
      display: none;
    }
  }
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  flex-wrap: wrap;
  gap: 8px;
}

.summary-bar {
  margin-bottom: 8px;
  padding: 4px 12px;

  :deep(.ant-alert-message) {
    font-size: 13px;
  }
}

.table-card {
  padding: 8px 12px 12px;

  :deep(.ant-table-thead > tr > th) {
    background: #fafafa;
    font-weight: 500;
    padding: 8px;
    font-size: 13px;
  }

  :deep(.ant-table-tbody > tr > td) {
    padding: 6px 8px;
    font-size: 13px;
  }
}

.link-code {
  color: #1677ff;
  cursor: pointer;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
