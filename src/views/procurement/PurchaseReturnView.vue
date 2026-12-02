<template>
  <div class="purchase-return-page">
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
            <template #status>
              <a-form-item label="状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="statusOpts"
                />
              </a-form-item>
            </template>
            <template #returnNo>
              <a-form-item label="退货单号">
                <a-input
                  v-model:value="filters.returnNo"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #purchaseOrderNo>
              <a-form-item label="采购单号">
                <a-input
                  v-model:value="filters.purchaseOrderNo"
                  allow-clear
                  size="small"
                  placeholder="请输入"
                />
              </a-form-item>
            </template>
            <template #supplier>
              <a-form-item label="供应商">
                <a-select
                  v-model:value="filters.supplier"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  show-search
                  :options="supplierOpts"
                />
              </a-form-item>
            </template>
            <template #shipWarehouse>
              <a-form-item label="出货仓库">
                <a-select
                  v-model:value="filters.shipWarehouse"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="warehouseOpts"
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
                  :options="outboundStatusOpts"
                />
              </a-form-item>
            </template>
            <template #createdAtRange>
              <a-form-item label="创建日期">
                <a-range-picker
                  v-model:value="filters.createdAtRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #operator>
              <a-form-item label="操作人">
                <a-select
                  v-model:value="filters.operator"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  show-search
                  :options="operatorOpts"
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
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增
        </a-button>
        <a-button size="small" @click="handleConfirmUninbound">确认退货</a-button>
        <a-button size="small" @click="handleGenerateOutbound">生成出库单</a-button>
        <!-- 直接打开打印弹窗，不再下拉展开 -->
        <a-button size="small" @click="openBatchPrint">打印</a-button>
        <a-button size="small" @click="openExportModal">导出</a-button>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <a-tooltip title="刷新">
          <a-button type="text" size="small" @click="handleSearch">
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
      <!-- 列表即明细视图：一行一物料，退货单级字段合并；无单据/明细双切换 -->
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
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColor(record.status)">{{ record.status || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'outboundStatus'">
            <a-tag :color="outboundStatusColor(record.outboundStatus)">
              {{ record.outboundStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'returnNo'">
            <a class="link-code" @click.prevent="openDetail(record.returnRecord)">
              {{ record.returnNo }}
            </a>
          </template>
          <template v-else-if="column.key === 'purchaseOrderNo'">
            <a
              v-if="record.purchaseOrderId"
              class="link-code"
              @click.prevent="openPurchaseOrder(record.returnRecord)"
            >
              {{ record.purchaseOrderNo || '—' }}
            </a>
            <span v-else>{{ record.purchaseOrderNo || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'returnType'">
            {{ record.lineReturnType || '—' }}
          </template>
          <template v-else-if="column.key === 'lineReturnQty'">
            {{ formatQtyWithUnit(record.lineReturnQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'shipWarehouse'">
            {{ record.shipWarehouse || '—' }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTimeMinute(record.updatedAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button
                v-if="canEditPurchaseReturn(record.returnRecord)"
                type="link"
                size="small"
                @click="handleEdit(record.returnRecord)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canConfirmUninboundPurchaseReturn(record.returnRecord)"
                type="link"
                size="small"
                @click="handleConfirmUninboundRow(record.returnRecord)"
              >
                确认
              </a-button>
              <a-button
                v-if="canGeneratePurchaseReturnOutbound(record.returnRecord)"
                type="link"
                size="small"
                @click="openGenerateOutbound(record.returnRecord)"
              >
                出库
              </a-button>
              <a-button
                v-if="canVoidPurchaseReturn(record.returnRecord)"
                type="link"
                size="small"
                danger
                @click="handleVoid(record.returnRecord)"
              >
                作废
              </a-button>
              <a-button type="link" size="small" @click="openRowPrint(record.returnRecord)">
                打印
              </a-button>
            </a-space>
          </template>
          <template v-else-if="column.dataIndex">
            {{ record[column.dataIndex] || '—' }}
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

    <PurchaseReturnPrintModal v-model:open="printModalOpen" :purchase-returns="printReturns" />

    <ReturnGenerateOutboundModal
      v-model:open="outboundModalOpen"
      return-type="purchase"
      :return-record="outboundReturn"
      @confirmed="onOutboundConfirmed"
    />

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="detailRows.length"
      :selected-count="selectedDetailKeys.length"
      @export="doExport"
    />

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="columnSettings"
      :default-settings="defaultColumnSettings"
    />
  </div>
</template>

<script>
export default { name: 'PurchaseReturnView' }
</script>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import { ReloadOutlined, PlusOutlined } from '@ant-design/icons-vue'
import {
  filterPurchaseReturns,
  purchaseReturnStatusOptions,
  purchaseReturnOutboundStatusOptions,
} from '@/mock/purchaseReturns'
import {
  purchaseReturnState,
  canEditPurchaseReturn,
  canVoidPurchaseReturn,
  canConfirmUninboundPurchaseReturn,
  canGeneratePurchaseReturnOutbound,
  confirmUninboundPurchaseReturn,
  voidPurchaseReturn,
  listReturnOperators,
} from '@/store/purchaseReturnStore'
import { supplierOptions, warehouseOptions } from '@/mock/purchaseOrderOptions'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useListExport } from '@/composables/useListExport'
import { purchaseReturnExportFields } from '@/utils/exportFields/purchaseReturnExport'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import PurchaseReturnPrintModal from './components/PurchaseReturnPrintModal.vue'
import ReturnGenerateOutboundModal from './components/ReturnGenerateOutboundModal.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useTabs } from '@/composables/useTabs'
import { openCreateTab } from '@/utils/openCreateTab'
import { findCreatePageByListPath } from '@/config/createPages'
import { formatDateTimeMinute } from '@/utils/dateTimeDisplay'
import { formatQtyWithUnit } from '@/utils/numberFormat'

const router = useRouter()
const { openTab } = useTabs()

const filters = reactive({
  status: undefined,
  returnNo: '',
  purchaseOrderNo: '',
  supplier: undefined,
  shipWarehouse: undefined,
  outboundStatus: undefined,
  createdAtRange: null,
  operator: undefined,
})

const filterFieldDefs = [
  { key: 'status', label: '状态', defaultVisible: true, clearTo: undefined },
  { key: 'returnNo', label: '退货单号', defaultVisible: true, clearTo: '' },
  { key: 'purchaseOrderNo', label: '采购单号', defaultVisible: true, clearTo: '' },
  { key: 'supplier', label: '供应商', defaultVisible: true, clearTo: undefined },
  { key: 'shipWarehouse', label: '出货仓库', defaultVisible: true, clearTo: undefined },
  { key: 'outboundStatus', label: '出库状态', defaultVisible: true, clearTo: undefined },
  { key: 'createdAtRange', label: '创建日期', defaultVisible: true, clearTo: null },
  { key: 'operator', label: '操作人', defaultVisible: true, clearTo: undefined },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('purchase-return-filter-v1', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
/** 明细行勾选 key；批量操作再反推去重退货单 id */
const selectedDetailKeys = ref([])
const printModalOpen = ref(false)
const printReturns = ref([])
const outboundModalOpen = ref(false)
const outboundReturn = ref(null)
const pagination = reactive({ current: 1, pageSize: 10 })

const statusOpts = purchaseReturnStatusOptions.map((v) => ({ label: v, value: v }))
const outboundStatusOpts = purchaseReturnOutboundStatusOptions.map((v) => ({
  label: v,
  value: v,
}))
const supplierOpts = supplierOptions
const warehouseOpts = warehouseOptions
const operatorOpts = computed(() => listReturnOperators())

/** 明细列表列：单据级合并 + 行级产品/数量/仓库/退货类型 */
const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', width: 90, fixed: 'left' },
  { title: '出库状态', key: 'outboundStatus', width: 100 },
  { title: '退货单号', key: 'returnNo', dataIndex: 'returnNo', width: 150 },
  { title: '采购单号', key: 'purchaseOrderNo', dataIndex: 'purchaseOrderNo', width: 140 },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 160, ellipsis: true },
  { title: '退货类型', key: 'returnType', width: 110 },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 140, ellipsis: true },
  { title: '产品编号', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '退货数量', key: 'lineReturnQty', width: 120, align: 'right' },
  { title: '出货仓库', key: 'shipWarehouse', dataIndex: 'shipWarehouse', width: 110 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '更新人', key: 'updater', dataIndex: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 150 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' },
]

const { columnSettings, columnDrawerOpen, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('purchase-return-detail-v2', baseColumns)

const filteredList = computed(() =>
  filterPurchaseReturns(purchaseReturnState.returns, appliedFilters.value),
)

/** 按 lineItems 拆行；无明细仍占一行 */
const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((r) => {
    const lines = Array.isArray(r.lineItems) ? r.lineItems : []
    const base = {
      returnRecord: r,
      returnId: r.id,
      status: r.status,
      outboundStatus: r.outboundStatus,
      returnNo: r.returnNo,
      purchaseOrderNo: r.purchaseOrderNo || '—',
      purchaseOrderId: r.purchaseOrderId || '',
      supplier: r.supplier || '—',
      creator: r.creator || '—',
      createdAt: r.createdAt || '',
      updater: r.updater || '—',
      updatedAt: r.updatedAt || '',
    }
    if (!lines.length) {
      rows.push({
        ...base,
        rowKey: `${r.id}-0`,
        lineReturnType: '—',
        productName: '—',
        productCode: '—',
        specModel: '—',
        material: '—',
        lineReturnQty: null,
        unit: '—',
        shipWarehouse: r.shipWarehouse || '—',
      })
      return
    }
    lines.forEach((line, idx) => {
      rows.push({
        ...base,
        rowKey: `${r.id}-${line.id || idx}`,
        lineReturnType: line.returnType || '—',
        productName: line.productName || line.itemName || '—',
        productCode: line.productCode || line.itemCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        lineReturnQty: line.returnQty,
        unit: line.unit || line.purchaseUnit || '—',
        shipWarehouse: line.shipWarehouse || r.shipWarehouse || '—',
      })
    })
  })
  return rows
})

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 导出：筛选后全部明细 / 勾选明细 */
const {
  exportModalOpen,
  exportFieldSettings,
  defaultExportFieldSettings,
  doExport,
  openExportModal,
} = useListExport({
  storageKey: 'purchase-return-list',
  fieldDefinitions: purchaseReturnExportFields,
  getFilteredRows: () => detailRows.value,
  getSelectedRows: () => {
    const keySet = new Set(selectedDetailKeys.value)
    return detailRows.value.filter((row) => keySet.has(row.rowKey))
  },
  fileNamePrefix: '采购退货',
})

/** 勾选明细反推去重退货单 id */
const selectedReturnIds = computed(() => {
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(
      detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.returnId),
    ),
  ]
})

const rowSelection = computed(() => ({
  fixed: true,
  selectedRowKeys: selectedDetailKeys.value,
  onChange: (keys) => {
    selectedDetailKeys.value = keys
  },
}))

/** 同退货单连续行合并单据级字段与操作列 */
const DETAIL_MERGE_KEYS = new Set([
  'status',
  'outboundStatus',
  'returnNo',
  'purchaseOrderNo',
  'supplier',
  'creator',
  'createdAt',
  'updater',
  'updatedAt',
  'action',
])

const detailRowSpans = computed(() => {
  const list = pagedDetailRows.value
  const spans = new Array(list.length).fill(1)
  let i = 0
  while (i < list.length) {
    let j = i + 1
    while (j < list.length && list[j].returnId === list[i].returnId) j += 1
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

function clearSelection() {
  selectedDetailKeys.value = []
}

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function statusColor(status) {
  const map = {
    新建: 'default',
    进行中: 'processing',
    已完成: 'success',
    作废: 'default',
  }
  return map[status] || 'default'
}

function outboundStatusColor(status) {
  const map = {
    待出库: 'default',
    出库中: 'processing',
    部分出库: 'warning',
    已出库: 'success',
    无需出库: 'cyan',
  }
  return map[status] || 'default'
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
  clearSelection()
}

function handleReset() {
  filters.status = undefined
  filters.returnNo = ''
  filters.purchaseOrderNo = ''
  filters.supplier = undefined
  filters.shipWarehouse = undefined
  filters.outboundStatus = undefined
  filters.createdAtRange = null
  filters.operator = undefined
  appliedFilters.value = { ...filters }
  pagination.current = 1
  clearSelection()
}

function openCreate() {
  const page = findCreatePageByListPath('/procurement/purchase-returns')
  if (!page) return
  openCreateTab(router, openTab, { path: page.newPath, title: page.title })
}

function openDetail(record) {
  if (!record?.id) return
  const path = `/procurement/purchase-returns/${record.id}`
  openTab(path, `采购退货 ${record.returnNo || ''}`)
  router.push({ name: 'procurement-purchase-returns-detail', params: { id: record.id } })
}

function openPurchaseOrder(record) {
  if (!record?.purchaseOrderId) return
  const path = `/procurement/purchase-orders/${record.purchaseOrderId}`
  openTab(path, `采购订单 ${record.purchaseOrderNo || ''}`)
  router.push({
    name: 'procurement-purchase-orders-detail',
    params: { id: record.purchaseOrderId },
  })
}

function handleEdit(record) {
  if (!canEditPurchaseReturn(record)) {
    message.warning('仅「新建」状态的退货单可编辑')
    return
  }
  const path = `/procurement/purchase-returns/${record.id}/edit`
  openTab(path, `编辑退货单 ${record.returnNo || ''}`)
  router.push({ name: 'procurement-purchase-returns-edit', params: { id: record.id } })
}

function handleVoid(record) {
  if (!canVoidPurchaseReturn(record)) {
    message.warning('仅「新建」状态的退货单可作废')
    return
  }
  Modal.confirm({
    title: '确认作废',
    content: `确定作废退货单「${record.returnNo}」吗？`,
    okType: 'danger',
    onOk: () => {
      const result = voidPurchaseReturn(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleConfirmUninboundRow(record) {
  if (!canConfirmUninboundPurchaseReturn(record)) {
    message.warning('仅「新建」且全部为未入库退货的单据可确认完成')
    return
  }
  Modal.confirm({
    title: '确认退货',
    content: `未入库退货确认后将完成单据「${record.returnNo}」，无需出库。确定继续吗？`,
    onOk: () => {
      const result = confirmUninboundPurchaseReturn(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleConfirmUninbound() {
  if (selectedReturnIds.value.length !== 1) {
    message.warning('请勾选一条全部为未入库退货的「新建」退货单后再确认')
    return
  }
  const record = purchaseReturnState.returns.find((r) => r.id === selectedReturnIds.value[0])
  if (!record) {
    message.warning('未找到退货单')
    return
  }
  handleConfirmUninboundRow(record)
}

function openGenerateOutbound(record) {
  if (!canGeneratePurchaseReturnOutbound(record)) {
    message.warning('仅「新建」且含已入库退货的退货单可生成出库单')
    return
  }
  outboundReturn.value = record
  outboundModalOpen.value = true
}

function handleGenerateOutbound() {
  if (selectedReturnIds.value.length !== 1) {
    message.warning('请勾选一条含已入库退货的「新建」退货单后再生成出库单')
    return
  }
  const record = purchaseReturnState.returns.find((r) => r.id === selectedReturnIds.value[0])
  if (!record) {
    message.warning('未找到退货单')
    return
  }
  openGenerateOutbound(record)
}

function onOutboundConfirmed() {
  clearSelection()
}

/** 工具栏批量打印：按勾选明细反推单据 */
function openBatchPrint() {
  if (!selectedReturnIds.value.length) {
    message.warning('请先勾选要打印的退货单')
    return
  }
  printReturns.value = selectedReturnIds.value
    .map((id) => purchaseReturnState.returns.find((r) => r.id === id))
    .filter(Boolean)
  if (!printReturns.value.length) {
    message.warning('未找到可打印的退货单')
    return
  }
  printModalOpen.value = true
}

/** 操作列单行打印 */
function openRowPrint(record) {
  if (!record) {
    message.warning('未找到可打印的退货单')
    return
  }
  printReturns.value = [record]
  printModalOpen.value = true
}
</script>

<style lang="less" scoped>
.purchase-return-page {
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
