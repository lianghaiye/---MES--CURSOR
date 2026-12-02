<template>
  <div class="outsourcing-receipt-page">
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
            <template #receiptNo>
              <a-form-item label="收货单号">
                <a-input
                  v-model:value="filters.receiptNo"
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
            <template #qcStatus>
              <a-form-item label="质检状态">
                <a-select
                  v-model:value="filters.qcStatus"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="qcStatusOpts"
                />
              </a-form-item>
            </template>
            <template #inboundStatus>
              <a-form-item label="入库状态">
                <a-select
                  v-model:value="filters.inboundStatus"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="inboundStatusOpts"
                />
              </a-form-item>
            </template>
            <template #receiptStatus>
              <a-form-item label="单据状态">
                <a-select
                  v-model:value="filters.receiptStatus"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  :options="docStatusOpts"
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
              <a-form-item label="产品编码">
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
            <template #receivingWarehouse>
              <a-form-item label="入库仓库">
                <a-select
                  v-model:value="filters.receivingWarehouse"
                  allow-clear
                  size="small"
                  placeholder="请选择"
                  show-search
                  :options="warehouseOpts"
                />
              </a-form-item>
            </template>
          </ListFilterFields>
        </ListFilterBar>
      </a-form>
      <!-- 单据/明细双视图共用搜索条件显隐 -->
      <ListFilterSettingModal
        v-model:open="filterSettingOpen"
        :settings="filterSettings"
        :default-settings="defaultFilterSettings"
        @apply="applyFilterSettings"
      />
    </div>

    <div class="toolbar-row">
      <a-space wrap :size="8">
        <a-button size="small" @click="openGenerateQcModal">生成质检单</a-button>
        <a-button size="small" @click="openInboundModal">生成入库单</a-button>
        <a-button size="small" type="primary" @click="handleComplete">完成</a-button>
        <a-button size="small" @click="handleTerminate">终结</a-button>
        <a-button size="small" danger @click="handleBatchVoid">作废</a-button>
        <a-dropdown>
          <a-button size="small">
            批量打印
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onPrintMenuClick">
              <a-menu-item key="打印收货明细">打印收货明细</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <LayoutModeSwitch
          :model-value="layoutMode"
          :storage-key="LAYOUT_STORAGE_KEY"
          :options="LAYOUT_OPTIONS"
          default-fallback="table"
          @update:model-value="setLayoutMode"
        />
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
          当前表格已选择
          <strong>{{ isDetailView ? selectedDetailKeys.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>共计 {{ filteredList.length }} 条数据。</template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 明细视图：一行一物料，收货单级字段合并（对齐采购收货） -->
      <a-table
        v-if="isDetailView"
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: detailTableScrollX }"
        :row-selection="detailRowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'receiptNo'">
            <a class="link-code" @click.prevent="openDetail(record.receipt)">
              {{ record.receiptNo }}
            </a>
          </template>
          <template v-else-if="column.key === 'outsourcingOrderNo'">
            <a
              v-if="record.outsourcingOrderId"
              class="link-code"
              @click.prevent="openOutsourcingOrder(record.receipt)"
            >
              {{ record.outsourcingOrderNo || '—' }}
            </a>
            <span v-else>{{ record.outsourcingOrderNo || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'qcStatus'">
            <a-tag :color="qcStatusColor(record.qcStatus)">{{ record.qcStatus || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'lineInboundStatus'">
            <a-tag :color="inboundStatusColor(record.lineInboundStatus)">
              {{ record.lineInboundStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'receiptStatus'">
            <a-tag :color="docStatusColor(record.receiptStatus)">
              {{ record.receiptStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'receivingWarehouse'">
            {{ record.receivingWarehouse || '—' }}
          </template>
          <template v-else-if="column.key === 'lineReceiptQty'">
            {{ formatQtyWithUnit(record.lineReceiptQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'inboundAt'">
            {{ formatDateTimeMinute(record.inboundAt) || '—' }}
          </template>
          <template v-else-if="column.key === 'inspectedAt'">
            {{ formatDateTimeMinute(record.inspectedAt) || '—' }}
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
                v-if="canShowReceiptQcAction(record.receipt)"
                type="link"
                size="small"
                @click="handleQc(record.receipt)"
              >
                质检
              </a-button>
              <a-button
                v-if="canShowReceiptInboundAction(record.receipt)"
                type="link"
                size="small"
                @click="openInboundForRow(record.receipt)"
              >
                入库
              </a-button>
              <a-button
                v-if="canEditOutsourcingReceipt(record.receipt)"
                type="link"
                size="small"
                @click="handleEdit(record.receipt)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canVoidOutsourcingReceipt(record.receipt)"
                type="link"
                size="small"
                danger
                @click="handleVoid(record.receipt)"
              >
                作废
              </a-button>
              <span v-if="!hasRowActions(record.receipt)" class="action-disabled">-</span>
            </a-space>
          </template>
        </template>
      </a-table>

      <!-- 单据视图 -->
      <a-table
        v-else
        :columns="displayColumns"
        :data-source="pagedList"
        row-key="id"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: tableScrollX }"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'receiptNo'">
            <a class="link-code" @click.prevent="openDetail(record)">
              {{ record.receiptNo }}
            </a>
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
          <template v-else-if="column.key === 'qcStatus'">
            <a-tag :color="qcStatusColor(record.qcStatus)">{{ record.qcStatus || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'inboundStatus'">
            <a-tag :color="inboundStatusColor(record.inboundStatus)">
              {{ record.inboundStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'receiptStatus'">
            <a-tag :color="docStatusColor(record.receiptStatus)">
              {{ record.receiptStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'qtySummary'">
            {{ formatReceiptQtySummary(record) }}
          </template>
          <template v-else-if="column.key === 'inboundAt'">
            {{ formatDateTimeMinute(record.inboundAt) || '—' }}
          </template>
          <template v-else-if="column.key === 'inspectedAt'">
            {{ formatDateTimeMinute(record.inspectedAt) || '—' }}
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
                v-if="canShowReceiptQcAction(record)"
                type="link"
                size="small"
                @click="handleQc(record)"
              >
                质检
              </a-button>
              <a-button
                v-if="canShowReceiptInboundAction(record)"
                type="link"
                size="small"
                @click="openInboundForRow(record)"
              >
                入库
              </a-button>
              <a-button
                v-if="canEditOutsourcingReceipt(record)"
                type="link"
                size="small"
                @click="handleEdit(record)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canVoidOutsourcingReceipt(record)"
                type="link"
                size="small"
                danger
                @click="handleVoid(record)"
              >
                作废
              </a-button>
              <span v-if="!hasRowActions(record)" class="action-disabled">-</span>
            </a-space>
          </template>
        </template>
      </a-table>

      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="isDetailView ? detailRows.length : filteredList.length"
          size="small"
          show-size-changer
          :page-size-options="['10', '20', '50', '100']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>

    <OutsourcingReceiptPrintModal v-model:open="printModalOpen" :receipts="printReceipts" />

    <OutsourcingGenerateInboundModal
      v-model:open="inboundModalOpen"
      :outsourcing-order="inboundOrder"
      :outsourcing-receipt="inboundReceipt"
      :qc-qty-hints="inboundQcQtyHints"
      :qc-enforce-qty-cap="inboundQcEnforceCap"
      @saved="onInboundSaved"
    />

    <GenerateIncomingQcModal
      v-model:open="qcModalOpen"
      :receipt="qcReceipt"
      biz-scope="外协回货检"
      @saved="onQcSaved"
    />

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="activeColumnSettings"
      :default-settings="activeDefaultColumnSettings"
    />
  </div>
</template>

<script>
export default { name: 'OutsourcingReceiptView' }
</script>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import { SearchOutlined, ReloadOutlined, DownOutlined } from '@ant-design/icons-vue'
import {
  filterOutsourcingReceipts,
  formatReceiptQtySummary,
  receiptQcStatusOptions,
  receiptInboundStatusOptions,
  receiptDocStatusOptions,
  resolveOutsourcingReceiptLineInboundStatus,
} from '@/mock/outsourcingReceipts'
import {
  outsourcingReceiptState,
  canEditOutsourcingReceipt,
  canVoidOutsourcingReceipt,
  canCompleteOutsourcingReceipt,
  canTerminateOutsourcingReceipt,
  voidOutsourcingReceipt,
  completeOutsourcingReceipt,
  terminateOutsourcingReceipt,
  attachReceiptInboundOrder,
  hasReceiptQcSheet,
} from '@/store/outsourcingReceiptStore'
import {
  getOutsourcingOrderById,
  canGenerateOutsourcingInbound,
} from '@/store/outsourcingOrderStore'
import { supplierOptions, warehouseOptions } from '@/mock/purchaseOrderOptions'
import OutsourcingReceiptPrintModal from './components/OutsourcingReceiptPrintModal.vue'
import OutsourcingGenerateInboundModal from './components/OutsourcingGenerateInboundModal.vue'
import GenerateIncomingQcModal from './components/GenerateIncomingQcModal.vue'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import { useTabs } from '@/composables/useTabs'
import { formatDateTimeMinute } from '@/utils/dateTimeDisplay'
import { formatQtyWithUnit } from '@/utils/numberFormat'
import { evaluateReceiptInboundByQc, canStartReceiptQc } from '@/utils/qcInboundFromReceipt'
import { attachQcTaskInboundOrder } from '@/store/qcTaskStore'

const router = useRouter()
const { openTab } = useTabs()

// 单据视图 / 明细视图（对齐采购收货）
const LAYOUT_STORAGE_KEY = 'i_doms_outsourcing_receipt_layout'
const LAYOUT_OPTIONS = [
  { value: 'table', label: '单据视图' },
  { value: 'detail', label: '明细视图' },
]
const layoutMode = ref(
  getDefaultLayoutMode(
    LAYOUT_STORAGE_KEY,
    LAYOUT_OPTIONS.map((o) => o.value),
    'table',
  ),
)
const isDetailView = computed(() => layoutMode.value === 'detail')

const filters = reactive({
  receiptNo: '',
  outsourcingOrderNo: '',
  supplier: undefined,
  qcStatus: undefined,
  inboundStatus: undefined,
  receiptStatus: undefined,
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  receivingWarehouse: undefined,
})

/** 搜索条件元数据：对齐采购收货字段与 clearTo 约定 */
const filterFieldDefs = [
  { key: 'receiptNo', label: '收货单号', defaultVisible: true, clearTo: '' },
  { key: 'outsourcingOrderNo', label: '外协单号', defaultVisible: true, clearTo: '' },
  { key: 'supplier', label: '供应商', defaultVisible: true, clearTo: undefined },
  { key: 'qcStatus', label: '质检状态', defaultVisible: true, clearTo: undefined },
  { key: 'inboundStatus', label: '入库状态', defaultVisible: true, clearTo: undefined },
  { key: 'receiptStatus', label: '单据状态', defaultVisible: true, clearTo: undefined },
  { key: 'productName', label: '产品名称', defaultVisible: true, clearTo: '' },
  { key: 'productCode', label: '产品编码', defaultVisible: true, clearTo: '' },
  { key: 'specModel', label: '规格型号', defaultVisible: true, clearTo: '' },
  { key: 'material', label: '材质', defaultVisible: true, clearTo: '' },
  { key: 'receivingWarehouse', label: '入库仓库', defaultVisible: true, clearTo: undefined },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('outsourcing-receipt-filter-v1', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const selectedRowKeys = ref([])
/** 明细视图勾选的明细行 key */
const selectedDetailKeys = ref([])
const printModalOpen = ref(false)
const printReceipts = ref([])
const inboundModalOpen = ref(false)
const inboundOrder = ref(null)
const inboundReceipt = ref(null)
const inboundQcQtyHints = ref(null)
const inboundQcEnforceCap = ref(false)
const inboundFromQcId = ref('')
const qcModalOpen = ref(false)
const qcReceipt = ref(null)
const pagination = reactive({ current: 1, pageSize: 10 })

const supplierOpts = supplierOptions
const warehouseOpts = warehouseOptions
const qcStatusOpts = receiptQcStatusOptions.map((v) => ({ label: v, value: v }))
const inboundStatusOpts = receiptInboundStatusOptions.map((v) => ({ label: v, value: v }))
const docStatusOpts = receiptDocStatusOptions.map((v) => ({ label: v, value: v }))

const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '单据状态', key: 'receiptStatus', width: 90, fixed: 'left' },
  { title: '收货单号', key: 'receiptNo', dataIndex: 'receiptNo', width: 150, fixed: 'left' },
  { title: '外协单号', key: 'outsourcingOrderNo', dataIndex: 'outsourcingOrderNo', width: 140 },
  { title: '供应商', dataIndex: 'supplier', width: 160, ellipsis: true },
  { title: '质检状态', key: 'qcStatus', width: 100 },
  { title: '入库状态', key: 'inboundStatus', width: 100 },
  { title: '数量', key: 'qtySummary', width: 120 },
  { title: '入库时间', key: 'inboundAt', dataIndex: 'inboundAt', width: 150 },
  { title: '质检完成时间', key: 'inspectedAt', dataIndex: 'inspectedAt', width: 150 },
  { title: '创建人', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '更新人', dataIndex: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 150 },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

/**
 * 明细视图列：单据级合并 + 行级拆分（入库仓库/入库状态按行）；数量与单位合并。
 */
const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '单据状态', key: 'receiptStatus', width: 90, fixed: 'left' },
  { title: '收货单号', key: 'receiptNo', width: 150, fixed: 'left' },
  { title: '外协单号', key: 'outsourcingOrderNo', width: 140 },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 160, ellipsis: true },
  { title: '质检状态', key: 'qcStatus', width: 100 },
  { title: '入库状态', key: 'lineInboundStatus', width: 100 },
  { title: '产品名称', key: 'itemName', dataIndex: 'itemName', width: 150, ellipsis: true },
  { title: '产品编号', key: 'itemCode', dataIndex: 'itemCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '收货数量', key: 'lineReceiptQty', width: 120, align: 'right' },
  {
    title: '入库仓库',
    key: 'receivingWarehouse',
    dataIndex: 'receivingWarehouse',
    width: 120,
    ellipsis: true,
  },
  { title: '入库时间', key: 'inboundAt', dataIndex: 'inboundAt', width: 150 },
  { title: '质检完成时间', key: 'inspectedAt', dataIndex: 'inspectedAt', width: 150 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '更新人', key: 'updater', dataIndex: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 150 },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

const { columnSettings, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('outsourcing-receipt-list-v6', baseColumns)

const {
  columnSettings: detailColumnSettings,
  displayColumns: detailDisplayColumns,
  tableScrollX: detailTableScrollX,
  defaultColumnSettings: detailDefaultColumnSettings,
} = useTableColumnSettings('outsourcing-receipt-detail-v1', detailBaseColumns)

const columnDrawerOpen = ref(false)
const activeColumnSettings = computed({
  get: () => (isDetailView.value ? detailColumnSettings.value : columnSettings.value),
  set: (value) => {
    if (isDetailView.value) detailColumnSettings.value = value
    else columnSettings.value = value
  },
})
const activeDefaultColumnSettings = computed(() =>
  isDetailView.value ? detailDefaultColumnSettings : defaultColumnSettings,
)

const filteredList = computed(() =>
  filterOutsourcingReceipts(outsourcingReceiptState.receipts, appliedFilters.value),
)

/** 明细视图：按 lineItems 拆行；无明细仍占一行 */
const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((r) => {
    const lines = Array.isArray(r.lineItems) ? r.lineItems : []
    const base = {
      receipt: r,
      receiptId: r.id,
      receiptNo: r.receiptNo,
      receiptStatus: r.receiptStatus,
      outsourcingOrderNo: r.outsourcingOrderNo || '—',
      outsourcingOrderId: r.outsourcingOrderId || '',
      supplier: r.supplier || '—',
      qcStatus: r.qcStatus || '—',
      inboundAt: r.inboundAt || '',
      inspectedAt: r.inspectedAt || '',
      creator: r.creator || '—',
      createdAt: r.createdAt || '',
      updater: r.updater || '—',
      updatedAt: r.updatedAt || '',
    }
    if (!lines.length) {
      rows.push({
        ...base,
        rowKey: `${r.id}-0`,
        itemName: '—',
        itemCode: '—',
        specModel: '—',
        material: '—',
        lineReceiptQty: null,
        unit: '—',
        receivingWarehouse: '—',
        lineInboundStatus: r.inboundStatus || '待入库',
      })
      return
    }
    lines.forEach((line, idx) => {
      rows.push({
        ...base,
        rowKey: `${r.id}-${line.id || idx}`,
        itemName: line.itemName || line.productName || '—',
        itemCode: line.itemCode || line.productCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        lineReceiptQty: line.receiptQty,
        unit: line.unit || '—',
        receivingWarehouse: line.receivingWarehouse || '—',
        lineInboundStatus: resolveOutsourcingReceiptLineInboundStatus(r, line),
      })
    })
  })
  return rows
})

const pagedList = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredList.value.slice(start, start + pagination.pageSize)
})

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 批量操作取收货单 id：明细视图由勾选明细反推去重 */
const selectedReceiptIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(
      detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.receiptId),
    ),
  ]
})

const rowSelection = computed(() => ({
  fixed: true,
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

const detailRowSelection = computed(() => ({
  fixed: true,
  selectedRowKeys: selectedDetailKeys.value,
  onChange: (keys) => {
    selectedDetailKeys.value = keys
  },
}))

/** 当前页同收货单连续行合并（入库仓库、入库状态按行不合并） */
const DETAIL_MERGE_KEYS = new Set([
  'receiptStatus',
  'receiptNo',
  'outsourcingOrderNo',
  'supplier',
  'qcStatus',
  'inboundAt',
  'inspectedAt',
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
    while (j < list.length && list[j].receiptId === list[i].receiptId) j += 1
    spans[i] = j - i
    for (let k = i + 1; k < j; k += 1) spans[k] = 0
    i = j
  }
  return spans
})

const mergedDetailColumns = computed(() =>
  detailDisplayColumns.value.map((col) => {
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
  selectedRowKeys.value = []
  selectedDetailKeys.value = []
}

function setLayoutMode(mode) {
  layoutMode.value = mode
  pagination.current = 1
  clearSelection()
}

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function qcStatusColor(status) {
  const map = {
    未质检: 'default',
    质检中: 'processing',
    质检通过: 'success',
    部分通过: 'warning',
    质检不通过: 'error',
    已终止: 'default',
  }
  return map[status] || 'default'
}

function inboundStatusColor(status) {
  const map = {
    待入库: 'default',
    入库中: 'processing',
    部分入库: 'warning',
    已入库: 'success',
  }
  return map[status] || 'default'
}

function docStatusColor(status) {
  const map = {
    新建: 'default',
    进行中: 'processing',
    已完成: 'success',
    已终结: 'warning',
    作废: 'default',
  }
  return map[status] || 'default'
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.receiptNo = ''
  filters.outsourcingOrderNo = ''
  filters.supplier = undefined
  filters.qcStatus = undefined
  filters.inboundStatus = undefined
  filters.receiptStatus = undefined
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.receivingWarehouse = undefined
  appliedFilters.value = { ...filters }
  pagination.current = 1
  clearSelection()
}

function openDetail(record) {
  if (!record?.id) return
  const path = `/procurement/outsourcing-receipts/${record.id}`
  openTab(path, `外协收货 ${record.receiptNo || ''}`)
  router.push({ name: 'procurement-outsourcing-receipts-detail', params: { id: record.id } })
}

function openOutsourcingOrder(record) {
  if (!record?.outsourcingOrderId) return
  const path = `/procurement/outsourcing-orders/${record.outsourcingOrderId}`
  openTab(path, `外协订单 ${record.outsourcingOrderNo || ''}`)
  router.push({
    name: 'procurement-outsourcing-orders-detail',
    params: { id: record.outsourcingOrderId },
  })
}

/** 新建/进行中：未质检可发起；质检不通过可再次发起 */
function canShowReceiptQcAction(record) {
  return canStartReceiptQc(record)
}

/** 新建/进行中且入库未完成、关联外协单仍可入库；有关联质检时须通过门控 */
function canShowReceiptInboundAction(record) {
  if (record?.receiptStatus !== '进行中' && record?.receiptStatus !== '新建') return false
  if (record.inboundStatus === '已入库') return false
  const order = getOutsourcingOrderById(record.outsourcingOrderId)
  if (!(order && canGenerateOutsourcingInbound(order))) return false
  if (hasReceiptQcSheet(record)) {
    return evaluateReceiptInboundByQc(record.id, {
      bizScope: '外协回货检',
      receiptNo: record.receiptNo,
    }).ok
  }
  return true
}

function hasRowActions(record) {
  return (
    canEditOutsourcingReceipt(record) ||
    canVoidOutsourcingReceipt(record) ||
    canShowReceiptQcAction(record) ||
    canShowReceiptInboundAction(record)
  )
}

function handleQc(record) {
  openQcForReceipt(record)
}

function openQcForReceipt(receipt) {
  if (!receipt) {
    message.warning('未找到收货单')
    return
  }
  if (!canShowReceiptQcAction(receipt)) {
    if (
      hasReceiptQcSheet(receipt) &&
      (receipt.qcStatus === '质检中' || receipt.qcStatus === '待质检')
    ) {
      message.warning('该收货单已有进行中的质检单')
    } else if (hasReceiptQcSheet(receipt) && receipt.qcStatus !== '质检不通过') {
      message.warning('当前收货单不可再次生成质检单')
    } else {
      message.warning('当前收货单不可生成质检单')
    }
    return
  }
  if (!(receipt.lineItems || []).some((l) => (Number(l.receiptQty) || 0) > 0)) {
    message.warning('收货明细为空，无法生成质检单')
    return
  }
  qcReceipt.value = receipt
  qcModalOpen.value = true
}

function openGenerateQcModal() {
  if (selectedReceiptIds.value.length !== 1) {
    message.warning('请勾选一条收货单后再生成质检单')
    return
  }
  const receipt = outsourcingReceiptState.receipts.find((r) => r.id === selectedReceiptIds.value[0])
  openQcForReceipt(receipt)
}

function onQcSaved() {
  qcReceipt.value = null
  clearSelection()
}

function openInboundForRow(receipt) {
  if (!receipt) {
    message.warning('未找到所选收货单')
    return
  }
  if (
    receipt.receiptStatus === '作废' ||
    receipt.receiptStatus === '已完成' ||
    receipt.receiptStatus === '已终结'
  ) {
    message.warning('已完成、已终结或作废的收货单不可生成入库单')
    return
  }
  if (receipt.inboundStatus === '已入库') {
    message.warning('该收货单已入库完成')
    return
  }
  const gate = evaluateReceiptInboundByQc(receipt.id, {
    bizScope: '外协回货检',
    receiptNo: receipt.receiptNo,
  })
  if (!gate.ok) {
    message.warning(gate.message || '当前收货单不可生成入库单')
    return
  }
  const order = getOutsourcingOrderById(receipt.outsourcingOrderId)
  if (!order || !canGenerateOutsourcingInbound(order)) {
    message.warning('关联外协订单不可生成入库单（需进行中且仍有可回货数量）')
    return
  }
  inboundReceipt.value = receipt
  inboundOrder.value = order
  inboundQcQtyHints.value = gate.qtyHints || null
  inboundQcEnforceCap.value = Boolean(gate.enforceQtyCap && gate.qtyHints)
  inboundFromQcId.value = gate.task?.id || ''
  inboundModalOpen.value = true
}

function openInboundModal() {
  if (selectedReceiptIds.value.length !== 1) {
    message.warning('请勾选一条收货单后再生成入库单')
    return
  }
  const receipt = outsourcingReceiptState.receipts.find((r) => r.id === selectedReceiptIds.value[0])
  openInboundForRow(receipt)
}

function onInboundSaved() {
  if (inboundReceipt.value?.id) {
    attachReceiptInboundOrder(inboundReceipt.value.id, { inboundStatus: '入库中' })
  }
  if (inboundFromQcId.value) {
    attachQcTaskInboundOrder(inboundFromQcId.value, {})
  }
  inboundReceipt.value = null
  inboundOrder.value = null
  inboundQcQtyHints.value = null
  inboundQcEnforceCap.value = false
  inboundFromQcId.value = ''
  clearSelection()
}

function handleEdit(record) {
  if (!canEditOutsourcingReceipt(record)) {
    message.warning('仅「新建」状态的收货单可编辑')
    return
  }
  message.info(`编辑收货单「${record.receiptNo}」功能开发中`)
}

function handleVoid(record) {
  if (!canVoidOutsourcingReceipt(record)) {
    message.warning('已生成质检单或入库单的收货单不可作废')
    return
  }
  Modal.confirm({
    title: '确认作废',
    content: `确定作废收货单「${record.receiptNo}」吗？`,
    okType: 'danger',
    onOk: () => {
      const result = voidOutsourcingReceipt(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleBatchVoid() {
  if (!selectedReceiptIds.value.length) {
    message.warning('请先选择要作废的收货单')
    return
  }
  const targets = selectedReceiptIds.value
    .map((id) => outsourcingReceiptState.receipts.find((r) => r.id === id))
    .filter(Boolean)
  const voidable = targets.filter(canVoidOutsourcingReceipt)
  if (!voidable.length) {
    message.warning('所选收货单均不可作废（仅新建且未生成质检单/入库单可作废）')
    return
  }
  Modal.confirm({
    title: '确认作废',
    content: `确定作废选中的 ${voidable.length} 条收货单吗？`,
    okType: 'danger',
    onOk: () => {
      let okCount = 0
      voidable.forEach((row) => {
        const result = voidOutsourcingReceipt(row.id)
        if (result.ok) okCount += 1
      })
      message.success(`已作废 ${okCount} 条收货单`)
      clearSelection()
    },
  })
}

function handleComplete() {
  if (!selectedReceiptIds.value.length) {
    message.warning('请先选择收货单')
    return
  }
  const targets = selectedReceiptIds.value
    .map((id) => outsourcingReceiptState.receipts.find((r) => r.id === id))
    .filter(Boolean)
  const completable = targets.filter(canCompleteOutsourcingReceipt)
  if (!completable.length) {
    message.warning('所选收货单均不可完成（需无未完成的外协回货检、外协入库单）')
    return
  }
  Modal.confirm({
    title: '确认完成',
    content: `确定完成选中的 ${completable.length} 条收货单吗？`,
    onOk: () => {
      let okCount = 0
      completable.forEach((row) => {
        const result = completeOutsourcingReceipt(row.id)
        if (result.ok) okCount += 1
      })
      message.success(`已完成 ${okCount} 条收货单`)
      clearSelection()
    },
  })
}

function handleTerminate() {
  if (!selectedReceiptIds.value.length) {
    message.warning('请先选择收货单')
    return
  }
  const targets = selectedReceiptIds.value
    .map((id) => outsourcingReceiptState.receipts.find((r) => r.id === id))
    .filter(Boolean)
  const terminable = targets.filter(canTerminateOutsourcingReceipt)
  if (!terminable.length) {
    message.warning('所选收货单均不可终结（需无未完成的外协回货检、外协入库单）')
    return
  }
  Modal.confirm({
    title: '确认终结',
    content: `确定终结选中的 ${terminable.length} 条收货单吗？未入库占用将释放，外协订单可重新生成收货单。`,
    onOk: () => {
      let okCount = 0
      terminable.forEach((row) => {
        const result = terminateOutsourcingReceipt(row.id)
        if (result.ok) okCount += 1
      })
      message.success(`已终结 ${okCount} 条收货单`)
      clearSelection()
    },
  })
}

function onPrintMenuClick({ key }) {
  if (key === '打印收货明细') {
    openBatchPrint()
  }
}

function openBatchPrint() {
  if (!selectedReceiptIds.value.length) {
    message.warning('请先勾选要打印的收货单')
    return
  }
  printReceipts.value = selectedReceiptIds.value
    .map((id) => outsourcingReceiptState.receipts.find((r) => r.id === id))
    .filter(Boolean)
  if (!printReceipts.value.length) {
    message.warning('未找到可打印的收货单')
    return
  }
  printModalOpen.value = true
}
</script>

<style lang="less" scoped>
.outsourcing-receipt-page {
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

.action-disabled {
  color: rgba(0, 0, 0, 0.25);
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
