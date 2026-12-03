<template>
  <div class="delivery-management-page">
    <DeliveryStatsPanel />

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
            <template #deliveryCode>
              <a-form-item label="发货单号">
                <a-input
                  v-model:value="filters.deliveryCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #sourceOrderNo>
              <a-form-item label="源单号">
                <a-input
                  v-model:value="filters.sourceOrderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #customerName>
              <a-form-item label="客户名称">
                <a-select
                  v-model:value="filters.customerName"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="customerOpts"
                />
              </a-form-item>
            </template>
            <template #productName>
              <a-form-item label="产品名称">
                <a-input
                  v-model:value="filters.productName"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #productCode>
              <a-form-item label="产品编码">
                <a-input
                  v-model:value="filters.productCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #specModel>
              <a-form-item label="规格型号">
                <a-input
                  v-model:value="filters.specModel"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #material>
              <a-form-item label="材质">
                <a-input
                  v-model:value="filters.material"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #salesperson>
              <a-form-item label="业务员">
                <a-select
                  v-model:value="filters.salesperson"
                  allow-clear
                  show-search
                  placeholder="请选择"
                  size="small"
                  :options="salespersonOpts"
                />
              </a-form-item>
            </template>
            <template #deliveryStatus>
              <a-form-item label="发货状态">
                <a-select
                  v-model:value="filters.deliveryStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="deliveryStatusOpts"
                />
              </a-form-item>
            </template>
            <template #documentDateRange>
              <a-form-item label="单据日期">
                <a-range-picker
                  v-model:value="filters.documentDateRange"
                  size="small"
                  style="width: 100%"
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

    <div class="toolbar-row list-action-card">
      <a-space wrap>
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增
        </a-button>
        <a-dropdown>
          <a-button size="small">
            批量打印
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onPrintMenuClick">
              <a-menu-item key="打印发货单">打印发货单明细</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <a-button size="small" :disabled="!canGenerateOutbound" @click="handleGenerateOutbound">
          生成出库单
        </a-button>
        <a-dropdown>
          <a-button size="small">
            批量操作
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onBatchMenu">
              <a-menu-item key="export">导出 Excel</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <a-button size="small" @click="handleRefresh">
          <ReloadOutlined />
          刷新
        </a-button>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <LayoutModeSwitch
          :model-value="layoutMode"
          :storage-key="LAYOUT_STORAGE_KEY"
          :options="LAYOUT_OPTIONS"
          default-fallback="table"
          @update:model-value="setLayoutMode"
        />
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>

    <a-alert type="info" show-icon class="selection-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择
          <strong>{{ isDetailView ? selectedDeliveryIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>共计 {{ filteredList.length }} 条数据</template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 明细视图：一行一物料；同发货单多行合并勾选 -->
      <a-table
        v-if="isDetailView"
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :scroll="{ x: detailTableScrollX }"
        :pagination="false"
        :row-selection="detailRowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'deliveryStatus'">
            <a-tag :color="deliveryStatusColor(record.deliveryStatus)">
              {{ record.deliveryStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'deliveryCode'">
            <a class="link-code" @click="openDetail(record.delivery)">{{
              record.deliveryCode || '—'
            }}</a>
          </template>
          <template v-else-if="column.key === 'lineShipQty'">
            {{
              record.lineShipQty == null
                ? '—'
                : formatOutboundQtyInt(record.lineShipQty)
            }}
            <span v-if="record.lineKind === 'scatter' && record.lineShipQty != null" class="qty-hint"
              >套</span
            >
          </template>
          <template v-else-if="column.key === 'lineShipWeight'">
            {{ formatShipWeight(record.lineShipWeight) }}
          </template>
          <template v-else-if="column.key === 'lineAmountInTax'">
            {{ formatAmountExTax(record.lineAmountInTax) }}
          </template>
          <template v-else-if="column.key === 'lineAmountExTax'">
            {{ formatAmountExTax(record.lineAmountExTax) }}
          </template>
          <template v-else-if="column.key === 'applyShipQty'">
            {{ formatOutboundQtyInt(record.applyShipQty) }}
          </template>
          <template v-else-if="column.key === 'actualOutboundQty'">
            {{ formatOutboundQtyInt(record.actualOutboundQty) }}
          </template>
          <template v-else-if="column.key === 'totalAmountInTax'">
            {{ formatAmountExTax(record.totalAmountInTax) }}
          </template>
          <template v-else-if="column.key === 'totalAmountExTax'">
            {{ formatAmountExTax(record.totalAmountExTax) }}
          </template>
          <template v-else-if="column.key === 'freightAmount'">
            {{ formatAmountExTax(record.freightAmount) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button
                v-if="canGenerateOutboundForRow(record.delivery)"
                type="link"
                size="small"
                @click="handleGenerateOutboundForRow(record.delivery)"
              >
                生成出库单
              </a-button>
              <a-button
                v-if="canEditDeliveryOrder(record.delivery)"
                type="link"
                size="small"
                @click="openEdit(record.delivery)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canDeleteDeliveryOrder(record.delivery)"
                type="link"
                size="small"
                danger
                @click="confirmDelete(record.delivery)"
              >
                删除
              </a-button>
              <a-button
                v-if="canUploadReturnReceipt(record.delivery)"
                type="link"
                size="small"
                @click="openReturnReceipt(record.delivery)"
              >
                上传回货单
              </a-button>
              <span
                v-if="
                  !canGenerateOutboundForRow(record.delivery) &&
                  !canEditDeliveryOrder(record.delivery) &&
                  !canDeleteDeliveryOrder(record.delivery) &&
                  !canUploadReturnReceipt(record.delivery)
                "
                class="action-muted"
              >
                —
              </span>
            </a-space>
          </template>
          <template v-else>
            {{ displayCell(record, column) }}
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
        :scroll="{ x: tableScrollX }"
        :pagination="false"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'deliveryStatus'">
            <a-tag :color="deliveryStatusColor(record.deliveryStatus)">
              {{ record.deliveryStatus }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'deliveryCode'">
            <a class="link-code" @click="openDetail(record)">{{ record.deliveryCode }}</a>
          </template>
          <template v-else-if="column.key === 'applyShipQty'">
            {{ formatOutboundQtyInt(record.applyShipQty) }}
          </template>
          <template v-else-if="column.key === 'actualOutboundQty'">
            {{ formatOutboundQtyInt(record.actualOutboundQty) }}
          </template>
          <template v-else-if="column.key === 'shipWeight'">
            {{ formatShipWeight(record.shipWeight) }}
          </template>
          <template v-else-if="column.key === 'freightAmount'">
            {{ formatAmountExTax(record.freightAmount) }}
          </template>
          <template v-else-if="column.key === 'totalAmountInTax'">
            {{ formatAmountExTax(record.totalAmountInTax) }}
          </template>
          <template v-else-if="column.key === 'totalAmountExTax'">
            {{ formatAmountExTax(record.totalAmountExTax) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button
                v-if="canGenerateOutboundForRow(record)"
                type="link"
                size="small"
                @click="handleGenerateOutboundForRow(record)"
              >
                生成出库单
              </a-button>
              <a-button
                v-if="canEditDeliveryOrder(record)"
                type="link"
                size="small"
                @click="openEdit(record)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canDeleteDeliveryOrder(record)"
                type="link"
                size="small"
                danger
                @click="confirmDelete(record)"
              >
                删除
              </a-button>
              <a-button
                v-if="canUploadReturnReceipt(record)"
                type="link"
                size="small"
                @click="openReturnReceipt(record)"
              >
                上传回货单
              </a-button>
              <span
                v-if="
                  !canGenerateOutboundForRow(record) &&
                  !canEditDeliveryOrder(record) &&
                  !canDeleteDeliveryOrder(record) &&
                  !canUploadReturnReceipt(record)
                "
                class="action-muted"
              >
                —
              </span>
            </a-space>
          </template>
          <template v-else>
            {{ record[column.dataIndex] ?? '—' }}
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

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="activeColumnSettings"
      :default-settings="activeDefaultColumnSettings"
    />

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="filteredList.length"
      :selected-count="selectedDeliveryIds.length"
      @export="doExport"
    />

    <DeliveryOrderPrintModal v-model:open="printModalOpen" :delivery-orders="printOrders" />
    <DeliveryReturnReceiptModal v-model:open="returnReceiptOpen" :order="returnReceiptTarget" />
  </div>
</template>

<script>
export default { name: 'DeliveryManagementView' }
</script>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import { ReloadOutlined, PlusOutlined, DownOutlined } from '@ant-design/icons-vue'
import { useTabs } from '@/composables/useTabs'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import { customerOptions, salespersonOptions } from '@/mock/salesOrderOptions'
import {
  deliveryOrderState,
  syncFromSalesOrders,
  refreshOutboundQtyAll,
  deleteDeliveryOrder,
  generateOutboundForDelivery,
  canEditDeliveryOrder,
  canDeleteDeliveryOrder,
  canUploadReturnReceipt,
} from '@/store/deliveryOrderStore'
import { hasLinkedSalesOutbound } from '@/utils/deliveryOutbound'
import {
  filterDeliveryOrders,
  flattenDeliveryOrderDetailRows,
  deliveryStatusColor,
  formatOutboundQtyInt,
  formatShipWeight,
  formatAmountExTax,
  DELIVERY_STATUS_OPTIONS,
} from '@/utils/deliveryOrder'
import DeliveryStatsPanel from './components/DeliveryStatsPanel.vue'
import DeliveryOrderPrintModal from './components/DeliveryOrderPrintModal.vue'
import DeliveryReturnReceiptModal from './components/DeliveryReturnReceiptModal.vue'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useListExport } from '@/composables/useListExport'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import { deliveryExportFields } from '@/utils/exportFields/deliveryExport'
import { openCreateTab } from '@/utils/openCreateTab'
import { findCreatePageByListPath } from '@/config/createPages'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'

const router = useRouter()
const { openTab } = useTabs()

// 单据视图 / 明细视图（对齐销售订单列表）
const LAYOUT_STORAGE_KEY = 'i_doms_delivery_mgmt_layout'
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

const deliveryStatusOpts = DELIVERY_STATUS_OPTIONS.map((v) => ({ label: v, value: v }))

const filters = reactive({
  deliveryCode: '',
  sourceOrderNo: '',
  customerName: undefined,
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  salesperson: undefined,
  deliveryStatus: undefined,
  documentDateRange: null,
})

const filterFieldDefs = [
  { key: 'deliveryCode', label: '发货单号', clearTo: '' },
  { key: 'sourceOrderNo', label: '源单号', clearTo: '' },
  { key: 'customerName', label: '客户名称', clearTo: undefined },
  { key: 'productName', label: '产品名称', clearTo: '' },
  { key: 'productCode', label: '产品编码', clearTo: '' },
  { key: 'specModel', label: '规格型号', clearTo: '' },
  { key: 'material', label: '材质', clearTo: '' },
  { key: 'salesperson', label: '业务员', clearTo: undefined },
  { key: 'deliveryStatus', label: '发货状态', clearTo: undefined },
  { key: 'documentDateRange', label: '单据日期', clearTo: null },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('delivery-mgmt-filter-v2', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const pagination = reactive({ current: 1, pageSize: 10 })
const selectedRowKeys = ref([])
const selectedDetailKeys = ref([])
const printModalOpen = ref(false)
const printOrders = ref([])
const returnReceiptOpen = ref(false)
const returnReceiptTarget = ref(null)

const customerOpts = customerOptions.map((c) => ({ label: c.label, value: c.value }))
const salespersonOpts = salespersonOptions.map((v) => ({ label: v, value: v }))

const baseColumns = [
  { title: '序号', key: 'index', width: 56, fixed: 'left' },
  { title: '发货状态', key: 'deliveryStatus', width: 96, fixed: 'left' },
  { title: '发货单号', key: 'deliveryCode', dataIndex: 'deliveryCode', width: 140, fixed: 'left' },
  { title: '源单号', dataIndex: 'sourceOrderNo', width: 140, ellipsis: true },
  { title: '客户', dataIndex: 'customerName', width: 140, ellipsis: true },
  { title: '申请发货数量', key: 'applyShipQty', width: 110, align: 'right' },
  { title: '实际出库数量', key: 'actualOutboundQty', width: 110, align: 'right' },
  { title: '发货重量', key: 'shipWeight', width: 96, align: 'right' },
  { title: '发货总额（含税）', key: 'totalAmountInTax', width: 124, align: 'right' },
  { title: '发货总额（不含税）', key: 'totalAmountExTax', width: 140, align: 'right' },
  { title: '交货方式', dataIndex: 'shipmentMethod', width: 88 },
  { title: '物流单号', dataIndex: 'logisticsNo', width: 130, ellipsis: true },
  { title: '运费', key: 'freightAmount', width: 96, align: 'right' },
  { title: '客户联系人', dataIndex: 'contactPerson', width: 100 },
  { title: '联系方式', dataIndex: 'contactPhone', width: 120 },
  { title: '交货地址', dataIndex: 'deliveryAddress', width: 180, ellipsis: true },
  { title: '司机姓名', dataIndex: 'driverName', width: 90 },
  { title: '司机联系方式', dataIndex: 'driverPhone', width: 120 },
  { title: '车牌号', dataIndex: 'plateNo', width: 100 },
  { title: '创建人', dataIndex: 'creator', width: 90 },
  { title: '创建时间', dataIndex: 'createdAt', width: 150 },
  { title: '操作人', dataIndex: 'operator', width: 90 },
  { title: '操作时间', dataIndex: 'operatedAt', width: 150 },
  { title: '操作', key: 'action', width: 260, fixed: 'right' },
]

/** 明细视图：单据头字段 + 行物料（对齐销售订单明细结构） */
const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '发货状态', key: 'deliveryStatus', width: 96, fixed: 'left' },
  { title: '发货单号', key: 'deliveryCode', width: 140, fixed: 'left' },
  { title: '源单号', key: 'sourceOrderNo', dataIndex: 'sourceOrderNo', width: 140, ellipsis: true },
  { title: '客户', key: 'customerName', dataIndex: 'customerName', width: 140, ellipsis: true },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 150, ellipsis: true },
  { title: '产品编码', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '交付方式', key: 'deliveryMode', dataIndex: 'deliveryMode', width: 90 },
  { title: '出库仓库', key: 'shipWarehouse', dataIndex: 'shipWarehouse', width: 110 },
  { title: '本次发货数量', key: 'lineShipQty', width: 110, align: 'right' },
  { title: '发货重量', key: 'lineShipWeight', width: 96, align: 'right' },
  { title: '行发货金额（含税）', key: 'lineAmountInTax', width: 140, align: 'right' },
  { title: '行发货金额（不含税）', key: 'lineAmountExTax', width: 150, align: 'right' },
  { title: '申请发货数量', key: 'applyShipQty', width: 110, align: 'right' },
  { title: '实际出库数量', key: 'actualOutboundQty', width: 110, align: 'right' },
  { title: '整单总额（含税）', key: 'totalAmountInTax', width: 124, align: 'right' },
  { title: '整单总额（不含税）', key: 'totalAmountExTax', width: 140, align: 'right' },
  { title: '交货方式', key: 'shipmentMethod', dataIndex: 'shipmentMethod', width: 88 },
  { title: '物流单号', key: 'logisticsNo', dataIndex: 'logisticsNo', width: 130, ellipsis: true },
  { title: '运费', key: 'freightAmount', width: 96, align: 'right' },
  { title: '客户联系人', key: 'contactPerson', dataIndex: 'contactPerson', width: 100 },
  { title: '联系方式', key: 'contactPhone', dataIndex: 'contactPhone', width: 120 },
  { title: '交货地址', key: 'deliveryAddress', dataIndex: 'deliveryAddress', width: 180, ellipsis: true },
  { title: '司机姓名', key: 'driverName', dataIndex: 'driverName', width: 90 },
  { title: '司机联系方式', key: 'driverPhone', dataIndex: 'driverPhone', width: 120 },
  { title: '车牌号', key: 'plateNo', dataIndex: 'plateNo', width: 100 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '操作人', key: 'operator', dataIndex: 'operator', width: 90 },
  { title: '操作时间', key: 'operatedAt', dataIndex: 'operatedAt', width: 150 },
  { title: '操作', key: 'action', width: 260, fixed: 'right' },
]

const {
  columnSettings,
  columnDrawerOpen,
  displayColumns,
  tableScrollX,
  defaultColumnSettings,
} = useTableColumnSettings('delivery-list-v2', baseColumns, { minScrollX: 3200 })

const {
  columnSettings: detailColumnSettings,
  displayColumns: detailDisplayColumns,
  tableScrollX: detailTableScrollX,
  defaultColumnSettings: detailDefaultColumnSettings,
} = useTableColumnSettings('delivery-list-detail-v1', detailBaseColumns, { minScrollX: 4200 })

/** 列设置抽屉绑定当前视图的配置 */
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

const {
  exportModalOpen,
  openExportModal,
  exportFieldSettings,
  defaultExportFieldSettings,
  doExport,
} = useListExport({
  storageKey: 'delivery-list',
  fieldDefinitions: deliveryExportFields,
  getFilteredRows: () => filteredList.value,
  // 明细视图勾选反推发货单后导出单据行
  getSelectedRows: () =>
    deliveryOrderState.orders.filter((o) => selectedDeliveryIds.value.includes(o.id)),
  fileNamePrefix: '发货管理',
})

const filteredList = computed(() => {
  const f = { ...appliedFilters.value }
  if (f.documentDateRange?.length === 2) {
    f.documentDateRange = [
      f.documentDateRange[0].format('YYYY-MM-DD'),
      f.documentDateRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.documentDateRange = null
  }
  return filterDeliveryOrders(deliveryOrderState.orders, f)
})

const pagedList = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredList.value.slice(start, start + pagination.pageSize)
})

/** 明细行：整机 + 散件拆行；同发货单连续便于合并 */
const detailRows = computed(() => flattenDeliveryOrderDetailRows(filteredList.value))

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 批量操作取发货单 id：明细视图由勾选明细反推去重 */
const selectedDeliveryIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(
      detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.deliveryId),
    ),
  ]
})

const selectedRecords = computed(() =>
  deliveryOrderState.orders.filter((o) => selectedDeliveryIds.value.includes(o.id)),
)

const canGenerateOutbound = computed(() => {
  if (selectedDeliveryIds.value.length !== 1) return false
  const row = selectedRecords.value[0]
  return row?.deliveryStatus === '待发货' && !hasLinkedSalesOutbound(row)
})

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

/** 明细勾选时同发货单多行合并为一个勾选框 */
const DETAIL_MERGE_KEYS = new Set([
  'deliveryStatus',
  'deliveryCode',
  'sourceOrderNo',
  'customerName',
  'applyShipQty',
  'actualOutboundQty',
  'totalAmountInTax',
  'totalAmountExTax',
  'shipmentMethod',
  'logisticsNo',
  'freightAmount',
  'contactPerson',
  'contactPhone',
  'deliveryAddress',
  'driverName',
  'driverPhone',
  'plateNo',
  'creator',
  'createdAt',
  'operator',
  'operatedAt',
  'action',
])

const { detailRowSpans, detailRowSelection } = useMergedDetailSelection({
  selectedKeysRef: selectedDetailKeys,
  pagedRows: pagedDetailRows,
  allRows: detailRows,
  getGroupId: (row) => row.deliveryId,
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

onMounted(() => {
  syncFromSalesOrders()
})

function displayCell(record, column) {
  const key = column.dataIndex || column.key
  const val = record?.[key]
  if (val == null || val === '') return '—'
  return val
}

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

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.deliveryCode = ''
  filters.sourceOrderNo = ''
  filters.customerName = undefined
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.salesperson = undefined
  filters.deliveryStatus = undefined
  filters.documentDateRange = null
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleRefresh() {
  syncFromSalesOrders()
  refreshOutboundQtyAll()
  message.success('已刷新')
}

function openCreate() {
  const page = findCreatePageByListPath('/sales/delivery')
  if (!page) return
  openCreateTab(router, openTab, { path: page.newPath, title: page.title })
}

function openEdit(record) {
  if (!canEditDeliveryOrder(record)) {
    message.warning('当前状态不可编辑')
    return
  }
  if (!record?.id) return
  openCreateTab(router, openTab, {
    path: `/sales/delivery/${record.id}/edit`,
    title: `编辑发货单 ${record.deliveryCode || ''}`.trim(),
  })
}

function openReturnReceipt(record) {
  if (!canUploadReturnReceipt(record)) {
    message.warning('仅已发货或已收货的发货单可上传回货单')
    return
  }
  returnReceiptTarget.value = record
  returnReceiptOpen.value = true
}

function canGenerateOutboundForRow(row) {
  return row?.deliveryStatus === '待发货' && !hasLinkedSalesOutbound(row)
}

function handleGenerateOutboundForRow(record) {
  if (!canGenerateOutboundForRow(record)) {
    message.warning('仅待发货且未关联出库单时可生成出库单')
    return
  }
  const res = generateOutboundForDelivery(record.id)
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success('已生成销售出库单')
  refreshOutboundQtyAll()
}

function handleGenerateOutbound() {
  const id = selectedDeliveryIds.value[0]
  const res = generateOutboundForDelivery(id)
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success('已生成销售出库单')
  refreshOutboundQtyAll()
}

function confirmDelete(record) {
  if (!canDeleteDeliveryOrder(record)) {
    message.warning('仅待发货状态可删除')
    return
  }
  Modal.confirm({
    title: '确认删除',
    content: `确定删除发货单「${record.deliveryCode}」吗？`,
    okType: 'danger',
    onOk: () => {
      deleteDeliveryOrder(record.id)
      selectedRowKeys.value = selectedRowKeys.value.filter((k) => k !== record.id)
      selectedDetailKeys.value = selectedDetailKeys.value.filter((k) => {
        const row = detailRows.value.find((r) => r.rowKey === k)
        return row?.deliveryId !== record.id
      })
      message.success('已删除')
    },
  })
}

function openDetail(record) {
  if (!record?.id) return
  const path = `/sales/delivery/${record.id}`
  openTab(path, `发货单 ${record.deliveryCode}`)
  router.push({ name: 'sales-delivery-detail', params: { id: record.id } })
}

function onPrintMenuClick({ key }) {
  if (key === '打印发货单') {
    openBatchPrint()
  }
}

function openBatchPrint() {
  if (!selectedDeliveryIds.value.length) {
    message.warning('请先勾选要打印的发货单')
    return
  }
  printOrders.value = deliveryOrderState.orders.filter((o) =>
    selectedDeliveryIds.value.includes(o.id),
  )
  if (!printOrders.value.length) {
    message.warning('未找到可打印的发货单')
    return
  }
  printModalOpen.value = true
}

function onBatchMenu({ key }) {
  if (key === 'export') {
    openExportModal()
    return
  }
  message.info('批量操作功能开发中')
}
</script>

<style lang="less" scoped>
.delivery-management-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
  box-sizing: border-box;
}

.filter-card,
.table-card {
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.filter-card {
  padding: 12px 16px;
  margin-bottom: 8px;
}

.selection-bar {
  margin: 0 0 8px;
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  flex-wrap: wrap;
  gap: 8px;
}

.table-card {
  margin-top: 0;
  padding: 12px;
  border: 1px solid #e5e6eb;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 12px 4px 4px;
}

.link-code {
  color: #1677ff;
  cursor: pointer;
}

.action-muted {
  color: rgba(0, 0, 0, 0.25);
}

.qty-hint {
  margin-left: 2px;
  font-size: 12px;
  color: var(--text-3, #86909c);
}

.horizontal-form {
  width: 100%;
  :deep(.ant-form-item) {
    width: 100%;
    margin-bottom: 0;
  }
}
</style>
