<template>
  <div class="purchase-req-page">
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
            <template #docStatus>
              <a-form-item label="单据状态">
                <a-select
                  v-model:value="filters.docStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="docStatusOpts"
                />
              </a-form-item>
            </template>
            <template #reqNo>
              <a-form-item label="申请单号">
                <a-input
                  v-model:value="filters.reqNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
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
            <template #sourceOrderNo>
              <a-form-item label="来源单号">
                <a-input
                  v-model:value="filters.sourceOrderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #source>
              <a-form-item label="来源">
                <a-select
                  v-model:value="filters.source"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="sourceOpts"
                />
              </a-form-item>
            </template>
            <template #overdueStatus>
              <a-form-item label="逾期状态">
                <a-select
                  v-model:value="filters.overdueStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="overdueOpts"
                />
              </a-form-item>
            </template>
            <template #creator>
              <a-form-item label="创建人">
                <a-input
                  v-model:value="filters.creator"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #createdDateRange>
              <a-form-item label="创建日期">
                <a-range-picker
                  v-model:value="filters.createdDateRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #estimatedArrivalDateRange>
              <a-form-item label="期望到货日期">
                <a-range-picker
                  v-model:value="filters.estimatedArrivalDateRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
          </ListFilterFields>
        </ListFilterBar>
      </a-form>
      <!-- 单据/明细双视图共用同一套搜索条件显隐配置 -->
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
        <a-button size="small" @click="handleComplete">
          <CheckOutlined />
          完成
        </a-button>
        <a-button size="small" @click="handleInvalidate">
          <StopOutlined />
          作废
        </a-button>
        <a-button size="small" @click="openGenerateModal()">
          <CheckCircleOutlined />
          批量生成采购单
        </a-button>
        <a-button size="small" @click="openPrintModal">
          <PrinterOutlined />
          打印采购申请明细
        </a-button>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <!-- 单据视图 / 明细视图切换（对齐领料管理） -->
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
        <!-- 列显隐：单据/明细各自一套配置，按当前视图打开对应抽屉 -->
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择
          <strong>{{ isDetailView ? selectedReqIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>
            共计 {{ filteredList.length }} 条数据，总计采购数量：{{ formatQty(summary.plannedQty) }}。
          </template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 明细视图：一行一物料，申请单级字段合并单元格 -->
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
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'docStatus'">
            <a-tag :color="docStatusColor(record.docStatus)">{{ record.docStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag v-if="record.overdueStatus" :color="overdueStatusColor(record.overdueStatus)">
              {{ record.overdueStatus }}
            </a-tag>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'urgency'">
            <a-tag :color="urgencyTagColor(record.urgency)">{{ urgencyLabel(record.urgency) }}</a-tag>
          </template>
          <template v-else-if="column.key === 'reqNo'">
            <template v-if="record.isGeneratePoDraft">
              <span class="draft-req-nos">{{ record.reqNo || '—' }}</span>
            </template>
            <template v-else>
              <a class="link-code" @click.prevent="openDetail(record.req)">{{ record.reqNo }}</a>
            </template>
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <a
              v-if="record.salesOrderNo && record.salesOrderNo !== '—'"
              class="link-code"
              @click.prevent="goSalesOrder(record.salesOrderNo)"
            >
              {{ record.salesOrderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'purchaseOrderNo'">
            <template v-if="record.isGeneratePoDraft || record.draftPoNo">
              <span class="draft-po-no">{{
                record.isGeneratePoDraft ? record.purchaseOrderNo : record.draftPoNo
              }}</span>
            </template>
            <template v-else>{{ record.purchaseOrderNo || '—' }}</template>
          </template>
          <template v-else-if="column.key === 'plannedQty'">
            {{ formatQty(record.plannedQty) }}
          </template>
          <template v-else-if="column.key === 'amountWan'">
            {{ formatQty(record.amountWan) }}
          </template>
          <template v-else-if="column.key === 'source'">
            {{ normalizeProcurementDocSource(record.source) }}
          </template>
          <template v-else-if="column.key === 'sourceOrderNo'">
            <a
              v-if="record.sourceOrderText"
              class="link-code"
              @click.prevent="goSourceOrder(record.sourceOrderText)"
            >
              {{ record.sourceOrderText }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'planPurchaseQty'">
            {{ formatQtyWithUnit(record.planPurchaseQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'settleQty'">
            {{
              record.settleUnit && record.settleUnit !== '—'
                ? formatQtyWithUnit(record.settleQty, record.settleUnit)
                : '—'
            }}
          </template>
          <template v-else-if="column.key === 'updater'">
            {{ record.updater || '—' }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTimeMinute(record.updatedAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space
              v-if="
                record.req.isGeneratePoDraft ||
                canCopyRequisition(record.req) ||
                canEditRequisition(record.req) ||
                canGeneratePO(record.req)
              "
              :size="0"
            >
              <template v-if="record.req.isGeneratePoDraft">
                <a-button type="link" size="small" @click="continuePoDraft(record.req)">
                  编辑
                </a-button>
                <a-button type="link" size="small" danger @click="handleDeleteDraft(record.req)">
                  删除
                </a-button>
              </template>
              <template v-else>
                <a-button
                  v-if="canEditRequisition(record.req)"
                  type="link"
                  size="small"
                  @click="openEdit(record.req)"
                >
                  编辑
                </a-button>
                <a-button type="link" size="small" @click="handleCopy(record.req)">复制</a-button>
                <a-button
                  v-if="canGeneratePO(record.req)"
                  type="link"
                  size="small"
                  @click="openGenerateModal(record.req)"
                >
                  <CheckCircleOutlined />
                  生成采购单
                </a-button>
              </template>
            </a-space>
            <span v-else class="action-done">-</span>
          </template>
        </template>
      </a-table>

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
          <template v-if="column.key === 'index'">
            {{ rowIndex(index) }}
          </template>
          <template v-else-if="column.key === 'docStatus'">
            <a-tag :color="docStatusColor(record.docStatus)">{{ record.docStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag v-if="record.overdueStatus" :color="overdueStatusColor(record.overdueStatus)">
              {{ record.overdueStatus }}
            </a-tag>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'urgency'">
            <a-tag :color="urgencyTagColor(record.urgency)">{{ urgencyLabel(record.urgency) }}</a-tag>
          </template>
          <template v-else-if="column.key === 'reqNo'">
            <template v-if="record.isGeneratePoDraft">
              <span class="draft-req-nos">{{ record.reqNo || '—' }}</span>
            </template>
            <template v-else>
              <a class="link-code" @click.prevent="openDetail(record)">{{ record.reqNo }}</a>
            </template>
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <a
              v-if="record.salesOrderNo"
              class="link-code"
              @click.prevent="goSalesOrder(record.salesOrderNo)"
            >
              {{ record.salesOrderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'purchaseOrderNo'">
            <template v-if="record.isGeneratePoDraft || draftOrderNo(record)">
              <span class="draft-po-no">{{
                record.isGeneratePoDraft ? record.purchaseOrderNo : draftOrderNo(record)
              }}</span>
            </template>
            <template v-else>{{ record.purchaseOrderNo || '—' }}</template>
          </template>
          <template v-else-if="column.key === 'plannedQty'">
            {{ formatQty(record.plannedQty) }}
          </template>
          <template v-else-if="column.key === 'amountWan'">
            {{ formatQty(record.amountWan) }}
          </template>
          <template v-else-if="column.key === 'source'">
            {{ normalizeProcurementDocSource(record.source) }}
          </template>
          <template v-else-if="column.key === 'sourceOrderNo'">
            <a
              v-if="sourceOrderNoOf(record)"
              class="link-code"
              @click.prevent="goSourceOrder(sourceOrderNoOf(record))"
            >
              {{ sourceOrderNoOf(record) }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'updater'">
            {{ record.updater || record.operator || '—' }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTimeMinute(record.updatedAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space
              v-if="
                record.isGeneratePoDraft ||
                canCopyRequisition(record) ||
                canEditRequisition(record) ||
                canGeneratePO(record)
              "
              :size="0"
            >
              <template v-if="record.isGeneratePoDraft">
                <a-button type="link" size="small" @click="continuePoDraft(record)">
                  编辑
                </a-button>
                <a-button type="link" size="small" danger @click="handleDeleteDraft(record)">
                  删除
                </a-button>
              </template>
              <template v-else>
                <a-button
                  v-if="canEditRequisition(record)"
                  type="link"
                  size="small"
                  @click="openEdit(record)"
                >
                  编辑
                </a-button>
                <a-button type="link" size="small" @click="handleCopy(record)">复制</a-button>
                <a-button
                  v-if="canGeneratePO(record)"
                  type="link"
                  size="small"
                  @click="openGenerateModal(record)"
                >
                  <CheckCircleOutlined />
                  生成采购单
                </a-button>
              </template>
            </a-space>
            <span v-else class="action-done">-</span>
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

    <PurchaseRequisitionPrintModal v-model:open="printModalOpen" :requisitions="printTargets" />
  </div>
</template>

<script>
import { formatQty, formatQtyWithUnit } from '@/utils/numberFormat'
export default { name: 'PurchaseRequisitionView' }
</script>

<script setup>
import { computed, reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import dayjs from 'dayjs'
import {
  PlusOutlined,
  ReloadOutlined,
  StopOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  PrinterOutlined,
} from '@ant-design/icons-vue'
import { filterPurchaseRequisitions } from '@/mock/purchaseRequisitions'
import {
  purchaseRequisitionState,
  invalidatePurchaseRequisition,
  completePurchaseRequisition,
  canCompletePurchaseRequisition,
  getRequisitionsByIds,
  canGeneratePO,
  isPurchaseRequisitionDraftLocked,
  ensureDemoPurchaseRequisitionCgsq2026060001,
  clonePurchaseRequisition,
} from '@/store/purchaseRequisitionStore'
import {
  getActiveDraftForRequisition,
  buildGenerateDraftListRows,
  discardGeneratePurchaseOrderDraft,
  reconcilePurchaseRequisitionDraftStatuses,
  purchaseOrderState,
} from '@/store/purchaseOrderStore'
import { docStatusOptions, overdueStatusOptions } from '@/mock/purchaseRequisitionOptions'
import { urgencyLabel, urgencyTagColor } from '@/constants/urgency'
import {
  PROCUREMENT_DOC_SOURCE_OPTIONS,
  normalizeProcurementDocSource,
} from '@/constants/procurementDocSource'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import PurchaseRequisitionPrintModal from './components/PurchaseRequisitionPrintModal.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import { useTabs } from '@/composables/useTabs'
import { openCreateTab } from '@/utils/openCreateTab'
import { findCreatePageByListPath } from '@/config/createPages'
import { formatDateTimeMinute } from '@/utils/dateTimeDisplay'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import {
  openSourceOrderByNo,
  openSalesOrderByNo,
  sourceOrderNoOf,
} from '@/utils/openSourceOrderLink'

const router = useRouter()
const { openTab } = useTabs()

onMounted(() => {
  ensureDemoPurchaseRequisitionCgsq2026060001()
  reconcilePurchaseRequisitionDraftStatuses()
})

// 视图：table=单据视图；detail=明细视图（一行一物料）
const LAYOUT_STORAGE_KEY = 'i_doms_purchase_req_layout'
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
  docStatus: undefined,
  reqNo: '',
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  salesOrderNo: '',
  sourceOrderNo: '',
  source: undefined,
  overdueStatus: undefined,
  creator: '',
  createdDateRange: null,
  estimatedArrivalDateRange: null,
})

/** 搜索条件元数据：升 v3 去掉交货日期，改为期望到货日期 */
const filterFieldDefs = [
  { key: 'docStatus', label: '单据状态', defaultVisible: true, clearTo: undefined },
  { key: 'reqNo', label: '申请单号', defaultVisible: true, clearTo: '' },
  { key: 'productName', label: '产品名称', defaultVisible: true, clearTo: '' },
  { key: 'productCode', label: '产品编码', defaultVisible: true, clearTo: '' },
  { key: 'specModel', label: '规格型号', defaultVisible: true, clearTo: '' },
  { key: 'material', label: '材质', defaultVisible: true, clearTo: '' },
  { key: 'salesOrderNo', label: '关联销售订单', defaultVisible: true, clearTo: '' },
  { key: 'sourceOrderNo', label: '来源单号', defaultVisible: true, clearTo: '' },
  { key: 'source', label: '来源', defaultVisible: true, clearTo: undefined },
  { key: 'overdueStatus', label: '逾期状态', defaultVisible: true, clearTo: undefined },
  { key: 'creator', label: '创建人', defaultVisible: true, clearTo: '' },
  { key: 'createdDateRange', label: '创建日期', defaultVisible: true, clearTo: null },
  { key: 'estimatedArrivalDateRange', label: '期望到货日期', defaultVisible: true, clearTo: null },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('purchase-req-filter-v3', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const selectedRowKeys = ref([])
/** 明细视图勾选的明细行 key */
const selectedDetailKeys = ref([])
const pagination = reactive({ current: 1, pageSize: 10 })
const printModalOpen = ref(false)
const printTargets = ref([])

const docStatusOpts = docStatusOptions.map((v) => ({ label: v, value: v }))
const overdueOpts = overdueStatusOptions.map((v) => ({ label: v, value: v }))
const sourceOpts = PROCUREMENT_DOC_SOURCE_OPTIONS

const baseColumns = [
  { title: '#', key: 'index', width: 48, align: 'center', fixed: 'left' },
  { title: '单据状态', key: 'docStatus', width: 90, fixed: 'left' },
  { title: '申请单号', key: 'reqNo', dataIndex: 'reqNo', width: 200, fixed: 'left' },
  { title: '逾期状态', key: 'overdueStatus', width: 90 },
  { title: '采购类型', dataIndex: 'requestType', width: 120 },
  { title: '紧急度', key: 'urgency', dataIndex: 'urgency', width: 80 },
  // key 与 dataIndex 对齐，便于 bodyCell 渲染销售单号蓝链
  {
    title: '关联销售订单',
    key: 'salesOrderNo',
    dataIndex: 'salesOrderNo',
    width: 140,
    ellipsis: true,
  },
  {
    title: '采购单号/草稿号',
    key: 'purchaseOrderNo',
    dataIndex: 'purchaseOrderNo',
    width: 160,
    ellipsis: true,
  },
  { title: '计划数量', key: 'plannedQty', width: 100, align: 'right' },
  { title: '万元', key: 'amountWan', width: 90, align: 'right' },
  { title: '期望到货日期', dataIndex: 'estimatedArrivalDate', width: 120 },
  { title: '采购员', dataIndex: 'salesperson', width: 100 },
  { title: '来源', key: 'source', dataIndex: 'source', width: 110 },
  {
    title: '来源单号',
    key: 'sourceOrderNo',
    dataIndex: 'sourceOrderNo',
    width: 140,
    ellipsis: true,
  },
  { title: '创建人', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 140 },
  { title: '更新人', key: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 140 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' },
]

/**
 * 明细视图列：单据级字段 + 行级产品字段。
 * 升 v3：产品列紧跟来源信息，标题改为「产品名称/编码」；避免旧列偏好把产品列藏到末尾。
 */
const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '单据状态', key: 'docStatus', width: 90, fixed: 'left' },
  { title: '申请单号', key: 'reqNo', width: 180, fixed: 'left' },
  { title: '逾期状态', key: 'overdueStatus', width: 90 },
  { title: '紧急度', key: 'urgency', dataIndex: 'urgency', width: 80 },
  {
    title: '关联销售订单',
    key: 'salesOrderNo',
    dataIndex: 'salesOrderNo',
    width: 140,
    ellipsis: true,
  },
  { title: '来源单号', key: 'sourceOrderNo', width: 140, ellipsis: true },
  { title: '来源', key: 'source', width: 110 },
  // —— 行级产品字段（明细视图相对单据视图多出的列）——
  { title: '产品名称', key: 'inventoryName', dataIndex: 'inventoryName', width: 150, ellipsis: true },
  { title: '产品编码', key: 'inventoryCode', dataIndex: 'inventoryCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  {
    title: '计划采购数量',
    key: 'planPurchaseQty',
    dataIndex: 'planPurchaseQty',
    width: 130,
    align: 'right',
  },
  {
    title: '预计结算数量',
    key: 'settleQty',
    dataIndex: 'settleQty',
    width: 130,
    align: 'right',
  },
  { title: '供应商', key: 'supplierName', dataIndex: 'supplierName', width: 140, ellipsis: true },
  {
    title: '采购单号/草稿号',
    key: 'purchaseOrderNo',
    dataIndex: 'purchaseOrderNo',
    width: 160,
    ellipsis: true,
  },
  { title: '计划数量', key: 'plannedQty', width: 100, align: 'right' },
  { title: '万元', key: 'amountWan', width: 90, align: 'right' },
  {
    title: '期望到货日期',
    key: 'estimatedArrivalDate',
    dataIndex: 'estimatedArrivalDate',
    width: 120,
  },
  { title: '采购员', key: 'salesperson', dataIndex: 'salesperson', width: 90 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 140 },
  { title: '更新人', key: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 140 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' },
]

const { columnSettings, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('purchase-req-list-v8', baseColumns)

const {
  columnSettings: detailColumnSettings,
  displayColumns: detailDisplayColumns,
  tableScrollX: detailTableScrollX,
  defaultColumnSettings: detailDefaultColumnSettings,
} = useTableColumnSettings('purchase-req-detail-v4', detailBaseColumns)

/** 列显隐抽屉：随当前视图切换绑定单据 / 明细配置 */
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

/** 把区间筛选项格式化为 YYYY-MM-DD，供 filter 使用 */
function normalizeAppliedFilters(raw) {
  const f = { ...raw }
  if (f.createdDateRange?.length === 2) {
    f.createdDateRange = [
      f.createdDateRange[0].format('YYYY-MM-DD'),
      f.createdDateRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.createdDateRange = null
  }
  if (f.estimatedArrivalDateRange?.length === 2) {
    f.estimatedArrivalDateRange = [
      f.estimatedArrivalDateRange[0].format('YYYY-MM-DD'),
      f.estimatedArrivalDateRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.estimatedArrivalDateRange = null
  }
  return f
}

const filteredList = computed(() => {
  void purchaseOrderState.orders

  const f = normalizeAppliedFilters(appliedFilters.value)

  const requisitions = filterPurchaseRequisitions(purchaseRequisitionState.requisitions, f)
  const draftRows = buildGenerateDraftListRows().filter((row) => {
    const reqNoQ = String(f.reqNo || '').trim()
    if (reqNoQ) {
      const hitSource = String(row.reqNo || '').includes(reqNoQ)
      const hitDraftNo = String(row.purchaseOrderNo || '').includes(reqNoQ)
      if (!hitSource && !hitDraftNo) return false
    }
    if (f.docStatus && row.docStatus !== f.docStatus) return false
    if (f.salesOrderNo && !String(row.salesOrderNo || '').includes(f.salesOrderNo)) return false
    if (f.creator && !String(row.creator || '').includes(String(f.creator).trim())) return false
    return true
  })

  const statusRank = { 草稿: 0, 待处理: 1, 处理中: 2, 处理完成: 3, 已作废: 4 }
  return [...draftRows, ...requisitions].sort((a, b) => {
    const ra = statusRank[a.docStatus] ?? 99
    const rb = statusRank[b.docStatus] ?? 99
    if (ra !== rb) return ra - rb
    const ta = dayjs(a.updatedAt || a.createdAt || a.orderDate).valueOf() || 0
    const tb = dayjs(b.updatedAt || b.createdAt || b.orderDate).valueOf() || 0
    return tb - ta
  })
})

/** 明细行是否命中当前产品类搜索条件（未填则恒为真） */
function lineMatchesProductFilter(line, f) {
  const nameQ = String(f.productName || '')
    .trim()
    .toLowerCase()
  const codeQ = String(f.productCode || '')
    .trim()
    .toLowerCase()
  const specQ = String(f.specModel || '')
    .trim()
    .toLowerCase()
  const materialQ = String(f.material || '')
    .trim()
    .toLowerCase()
  if (!nameQ && !codeQ && !specQ && !materialQ) return true
  const name = String(line.inventoryName || line.productName || '').toLowerCase()
  const code = String(line.inventoryCode || line.productCode || '').toLowerCase()
  const spec = String(line.specModel || '').toLowerCase()
  const material = String(line.material || '').toLowerCase()
  if (nameQ && !name.includes(nameQ)) return false
  if (codeQ && !code.includes(codeQ)) return false
  if (specQ && !spec.includes(specQ)) return false
  if (materialQ && !material.includes(materialQ)) return false
  return true
}

/**
 * 明细视图：按 lineItems 拆成一行一产品；有产品筛选时只保留命中行。
 */
const detailRows = computed(() => {
  const rows = []
  const f = appliedFilters.value
  filteredList.value.forEach((r) => {
    const allLines = Array.isArray(r.lineItems) ? r.lineItems : []
    // 明细视图只展示命中产品条件的行
    const lines = allLines.filter((line) => lineMatchesProductFilter(line, f))
    const sourceOrderText = sourceOrderNoOf(r)
    // 单据级字段带入每一明细行，供合并单元格展示
    const base = {
      req: r,
      reqId: r.id,
      reqNo: r.reqNo,
      docStatus: r.docStatus,
      overdueStatus: r.overdueStatus || '',
      requestType: r.requestType || '生产采购',
      urgency: r.urgency || '正常',
      salesOrderNo: r.salesOrderNo || '—',
      purchaseOrderNo: r.purchaseOrderNo || '',
      draftPoNo: r.isGeneratePoDraft ? '' : draftOrderNo(r),
      plannedQty: r.plannedQty,
      amountWan: r.amountWan,
      estimatedArrivalDate: r.estimatedArrivalDate || '—',
      salesperson: r.salesperson || '—',
      source: r.source,
      sourceOrderText,
      creator: r.creator || '—',
      createdAt: r.createdAt || '',
      updater: r.updater || r.operator || '—',
      updatedAt: r.updatedAt || '',
      isGeneratePoDraft: Boolean(r.isGeneratePoDraft),
    }
    if (!lines.length) {
      // 无明细或产品条件筛空：单据视图已过滤；此处仅无明细占位
      if (allLines.length) return
      rows.push({
        ...base,
        rowKey: `${r.id}-0`,
        inventoryName: '—',
        inventoryCode: '—',
        specModel: '—',
        material: '—',
        planPurchaseQty: null,
        unit: '—',
        settleQty: null,
        settleUnit: '—',
        supplierName: '—',
      })
      return
    }
    lines.forEach((line, idx) => {
      const settleUnit = String(line.settleUnit || '').trim()
      rows.push({
        ...base,
        rowKey: `${r.id}-${line.id || idx}`,
        inventoryName: line.inventoryName || line.productName || '—',
        inventoryCode: line.inventoryCode || line.productCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        planPurchaseQty: line.planPurchaseQty,
        unit: line.unit || line.purchaseUnit || '—',
        settleQty: settleUnit ? line.settleQty : null,
        settleUnit: settleUnit || '—',
        supplierName: line.supplierName || '—',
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

/** 批量操作取申请单 id：明细视图由勾选明细反推去重 */
const selectedReqIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [...new Set(detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.reqId))]
})

const summary = computed(() => ({
  plannedQty: filteredList.value.reduce((s, r) => s + (Number(r.plannedQty) || 0), 0),
}))

const rowSelection = computed(() => ({
  fixed: true,
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
  getCheckboxProps: (record) => ({
    disabled: Boolean(record.isGeneratePoDraft || isPurchaseRequisitionDraftLocked(record)),
  }),
}))

// 明细勾选：同申请单多行合并为一个勾选框，整组联动
const { detailRowSpans, detailRowSelection } = useMergedDetailSelection({
  selectedKeysRef: selectedDetailKeys,
  pagedRows: pagedDetailRows,
  allRows: detailRows,
  getGroupId: (row) => row.reqId,
  getCheckboxProps: (record) => ({
    disabled: Boolean(
      record.isGeneratePoDraft || isPurchaseRequisitionDraftLocked(record.req),
    ),
  }),
})

// 申请单级字段：同一申请单多行合并（仅当前页）；行级产品列不合并
const DETAIL_MERGE_KEYS = new Set([
  'docStatus',
  'reqNo',
  'overdueStatus',
  'urgency',
  'salesOrderNo',
  'purchaseOrderNo',
  'plannedQty',
  'amountWan',
  'estimatedArrivalDate',
  'salesperson',
  'source',
  'sourceOrderNo',
  'creator',
  'createdAt',
  'updater',
  'updatedAt',
  'action',
])

/** 明细列 = 列显隐结果 + 合并单元格 */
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

/** 切换视图：重置页码并清空勾选 */
function setLayoutMode(mode) {
  layoutMode.value = mode
  pagination.current = 1
  clearSelection()
}

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function docStatusColor(status) {
  const map = {
    草稿: 'purple',
    待处理: 'processing',
    处理中: 'warning',
    处理完成: 'success',
    已作废: 'default',
  }
  return map[status] || 'default'
}

/** 逾期状态 Tag 色：未逾期绿、逾期红（对齐单据状态 a-tag 样式） */
function overdueStatusColor(status) {
  if (status === '未逾期') return 'success'
  if (status === '已逾期' || status === '逾期') return 'error'
  return 'default'
}

/** 来源单号蓝链：识别销售订单 / 工单后跳转（权限钩子期内恒通过） */
function goSourceOrder(orderNo) {
  openSourceOrderByNo({ orderNo, openTab, router })
}

/** 销售单号蓝链：仅跳销售订单详情 */
function goSalesOrder(orderNo) {
  openSalesOrderByNo({ orderNo, openTab, router })
}

function openDetail(record) {
  if (record?.isGeneratePoDraft) {
    continuePoDraft(record)
    return
  }
  const path = `/procurement/purchase-req/${record.id}`
  openTab(path, `采购申请 ${record.reqNo}`)
  router.push({ name: 'procurement-purchase-req-detail', params: { id: record.id } })
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.docStatus = undefined
  filters.reqNo = ''
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.salesOrderNo = ''
  filters.sourceOrderNo = ''
  filters.source = undefined
  filters.overdueStatus = undefined
  filters.creator = ''
  filters.createdDateRange = null
  filters.estimatedArrivalDateRange = null
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function openCreate() {
  const page = findCreatePageByListPath('/procurement/purchase-req')
  if (!page) return
  openCreateTab(router, openTab, { path: page.newPath, title: page.title })
}

function draftOrderNo(record) {
  if (record?.isGeneratePoDraft) return record.purchaseOrderNo || ''
  const draft = getActiveDraftForRequisition(record)
  return draft?.orderNo || ''
}

function canCopyRequisition(record) {
  return Boolean(record?.id) && !record?.isGeneratePoDraft
}

function canEditRequisition(record) {
  return (
    record?.docStatus === '待处理' &&
    !record?.isGeneratePoDraft &&
    !isPurchaseRequisitionDraftLocked(record)
  )
}

function handleCopy(record) {
  if (!canCopyRequisition(record)) {
    message.warning('当前单据不可复制')
    return
  }
  const cloned = clonePurchaseRequisition(record.id)
  if (!cloned) {
    message.warning('复制失败')
    return
  }
  message.success(`已复制为 ${cloned.reqNo}`)
}

function openEdit(record) {
  if (!canEditRequisition(record)) {
    message.warning('仅待处理的申请单可编辑')
    return
  }
  openCreateTab(router, openTab, {
    path: `/procurement/purchase-req/${record.id}/edit`,
    title: `编辑采购申请 ${record.reqNo || ''}`.trim(),
  })
}

function continuePoDraft(record) {
  const draftId = record?.isGeneratePoDraft
    ? record.generateDraftId || record.id
    : getActiveDraftForRequisition(record)?.id
  if (!draftId) {
    message.warning('未找到关联草稿')
    return
  }
  const path = `/procurement/purchase-req/generate-po?draftId=${draftId}`
  openTab(path, '生成采购订单')
  router.push(path)
}

function handleDeleteDraft(record) {
  const draftId = record?.isGeneratePoDraft
    ? record.generateDraftId || record.id
    : getActiveDraftForRequisition(record)?.id
  if (!draftId) {
    message.warning('未找到关联草稿')
    return
  }
  const sourceLabel = record.isGeneratePoDraft
    ? record.reqNo || record.sourceReqNos || '所选来源申请'
    : record.reqNo
  Modal.confirm({
    title: '删除草稿',
    content: `确定删除生成草稿吗？删除后来源申请（${sourceLabel}）可重新编辑、生成采购单、作废或完成。`,
    okText: '删除',
    okType: 'danger',
    onOk: () => {
      discardGeneratePurchaseOrderDraft(draftId)
      message.success('草稿已删除')
    },
  })
}

function openGenerateModal(record) {
  const ids = record
    ? [record.id]
    : selectedReqIds.value.filter((id) => {
        const row = filteredList.value.find((r) => r.id === id)
        return row && !row.isGeneratePoDraft
      })
  if (!ids.length) {
    message.warning('请至少选择一条采购申请')
    return
  }
  const locked = getRequisitionsByIds(ids).filter(isPurchaseRequisitionDraftLocked)
  if (locked.length) {
    Modal.confirm({
      title: '来源申请已有生成草稿',
      content: `${locked.map((r) => r.reqNo).join('、')} 已关联生成草稿（状态：处理中）。请先编辑或删除对应草稿后再操作。`,
      okText: '打开草稿',
      onOk: () => {
        const draft = getActiveDraftForRequisition(locked[0])
        if (draft)
          continuePoDraft({ isGeneratePoDraft: true, id: draft.id, generateDraftId: draft.id })
      },
    })
    return
  }
  const targets = getRequisitionsByIds(ids).filter(canGeneratePO)
  if (!targets.length) {
    message.warning('所选申请单均已处理完成、已作废或不可生成采购单')
    return
  }
  if (targets.length < ids.length) {
    message.info(`已过滤 ${ids.length - targets.length} 条不可生成的申请单`)
  }

  const path = `/procurement/purchase-req/generate-po?ids=${targets.map((t) => t.id).join(',')}`
  openTab(path, '生成采购订单')
  router.push(path)
}

function handleComplete() {
  if (!selectedReqIds.value.length) {
    message.warning('请先选择要完成的申请单')
    return
  }
  const targets = getRequisitionsByIds(selectedReqIds.value).filter(canCompletePurchaseRequisition)
  if (!targets.length) {
    message.warning('仅待处理 / 处理中的申请单可完成')
    return
  }
  Modal.confirm({
    title: '确认完成',
    content: `确定将选中的 ${targets.length} 条采购申请标记为处理完成吗？`,
    onOk: () => {
      targets.forEach((r) => completePurchaseRequisition(r.id))
      clearSelection()
      message.success(`已完成 ${targets.length} 条申请单`)
    },
  })
}

function openPrintModal() {
  if (!selectedReqIds.value.length) {
    message.warning('请先选择要打印的采购申请')
    return
  }
  const targets = getRequisitionsByIds(selectedReqIds.value).filter((r) => !r.isGeneratePoDraft)
  if (!targets.length) {
    message.warning('未找到可打印的采购申请（草稿行不可打印）')
    return
  }
  printTargets.value = targets
  printModalOpen.value = true
}

function handleInvalidate() {
  if (!selectedReqIds.value.length) {
    message.warning('请先选择要作废的申请单')
    return
  }
  const targets = getRequisitionsByIds(selectedReqIds.value).filter(
    (r) => r.docStatus !== '已作废' && r.docStatus !== '处理完成',
  )
  if (!targets.length) {
    message.warning('所选申请单均不可作废')
    return
  }
  Modal.confirm({
    title: '确认作废',
    content: `确定作废选中的 ${targets.length} 条采购申请吗？`,
    onOk: () => {
      targets.forEach((r) => invalidatePurchaseRequisition(r.id))
      clearSelection()
      message.success(`已作废 ${targets.length} 条申请单`)
    },
  })
}

</script>

<style lang="less" scoped>
.purchase-req-page {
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
  }

  :deep(.ant-table-tbody > tr > td) {
    padding: 6px 8px;
  }
}

.link-code {
  color: #1677ff;
  cursor: pointer;

  &:hover {
    color: #4096ff;
  }
}

.muted-dash {
  color: rgba(0, 0, 0, 0.25);
}

.draft-req-nos {
  color: rgba(0, 0, 0, 0.88);
}

.draft-po-no {
  color: #722ed1;
  font-weight: 500;
}

.action-done {
  color: rgba(0, 0, 0, 0.25);
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
