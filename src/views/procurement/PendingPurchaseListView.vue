<template>
  <div class="pending-purchase-page list-page">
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
            <template #materialCode>
              <a-form-item label="物料编码">
                <a-input
                  v-model:value="filters.materialCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #materialName>
              <a-form-item label="物料名称">
                <a-input
                  v-model:value="filters.materialName"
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
        <a-button
          type="primary"
          size="small"
          :disabled="!selectedRows.length"
          @click="handleGeneratePo()"
        >
          生成采购订单
        </a-button>
      </a-space>
      <a-space :size="4">
        <a-tooltip title="刷新">
          <a-button type="text" size="small" @click="refreshTick++">
            <ReloadOutlined />
          </a-button>
        </a-tooltip>
      </a-space>
    </div>

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          已选 <strong>{{ selectedRowKeys.length }}</strong> 行
          <a-button type="link" size="small" @click="selectedRowKeys = []">清空</a-button>
          ，共 {{ filteredList.length }} 条待采购物料（按编码+单位+订货尺寸汇总）。待采购数量 =
          计划 − 已下。残量不带供应商，生成采购订单时再选。
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="filteredList"
        row-key="id"
        size="small"
        bordered
        :pagination="pagination"
        :row-selection="rowSelection"
        :scroll="{ x: 1840 }"
        @change="onTableChange"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'supplierName'">
            {{ record.supplierName || '—' }}
          </template>
          <template v-else-if="column.key === 'orderSizeText'">
            {{ record.orderSizeText || '—' }}
          </template>
          <template v-else-if="column.key === 'stockQty'">
            {{
              formatQtyWithUnit(
                record.stockQty,
                record.inventoryUnit || record.unit,
              )
            }}
          </template>
          <template v-else-if="column.key === 'pendingQty'">
            {{ formatQtyWithUnit(record.pendingQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'urgency'">
            <a-tag :color="urgencyTagColor(record.urgency)">{{ record.urgency || '正常' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'reqNo'">
            <template v-if="record.sourceReqIds?.length === 1">
              <a @click.prevent="openReq(record.sourceReqIds[0], record.reqNos?.[0])">{{
                record.reqNo || '—'
              }}</a>
            </template>
            <span v-else>{{ record.reqNo || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button type="link" size="small" @click="handleGeneratePo([record])">
              生成采购订单
            </a-button>
          </template>
        </template>
      </a-table>
    </div>
  </div>
</template>

<script>
export default { name: 'PendingPurchaseListView' }
</script>

<script setup>
import { computed, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import { ReloadOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { purchaseRequisitionState } from '@/store/purchaseRequisitionStore'
import { listPendingPurchaseLines } from '@/utils/pendingPurchaseList'
import {
  buildPendingPurchasePoPrefill,
  savePendingPurchasePoPrefill,
} from '@/utils/pendingPurchasePoPrefill'
import { formatQtyWithUnit } from '@/utils/numberFormat'
import { urgencyTagColor } from '@/constants/urgency'
import { findCreatePageByListPath } from '@/config/createPages'
import { openCreateTab } from '@/utils/openCreateTab'
import { useTabs } from '@/composables/useTabs'
import { useRouter } from 'vue-router'

const router = useRouter()
const { openTab } = useTabs()
const refreshTick = ref(0)
const selectedRowKeys = ref([])
const filters = reactive({
  reqNo: '',
  materialCode: '',
  materialName: '',
  salesOrderNo: '',
})

/** 待转采购列表：搜索条件显隐与重置清空值（残量不带供应商，故无供应商筛选） */
const filterFieldDefs = [
  { key: 'reqNo', label: '申请单号', clearTo: '' },
  { key: 'materialCode', label: '物料编码', clearTo: '' },
  { key: 'materialName', label: '物料名称', clearTo: '' },
  { key: 'salesOrderNo', label: '销售单号', clearTo: '' },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('pending-purchase-filter-v3', filterFieldDefs, { filters })

const applied = ref({ ...filters })
const pagination = reactive({
  current: 1,
  pageSize: 20,
  showSizeChanger: true,
  showTotal: (t) => `共 ${t} 条`,
})

const allLines = computed(() => {
  void refreshTick.value
  void purchaseRequisitionState.requisitions
  return listPendingPurchaseLines()
})

const filteredList = computed(() => {
  const f = applied.value
  return allLines.value.filter((row) => {
    if (f.reqNo && !String(row.reqNo || '').includes(f.reqNo.trim())) return false
    if (f.materialCode && !String(row.materialCode || '').includes(f.materialCode.trim()))
      return false
    if (f.materialName && !String(row.materialName || '').includes(f.materialName.trim()))
      return false
    if (f.salesOrderNo && !String(row.salesOrderNo || '').includes(f.salesOrderNo.trim()))
      return false
    return true
  })
})

const selectedRows = computed(() =>
  filteredList.value.filter((r) => selectedRowKeys.value.includes(r.id)),
)

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

const columns = [
  { title: '#', key: 'index', width: 48, align: 'center', fixed: 'left' },
  { title: '物料编码', dataIndex: 'materialCode', width: 120, fixed: 'left' },
  { title: '物料名称', dataIndex: 'materialName', width: 140, ellipsis: true },
  { title: '规格型号', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '订货尺寸', key: 'orderSizeText', width: 160, ellipsis: true },
  { title: '库存数量', key: 'stockQty', width: 110, align: 'right' },
  { title: '待采购数量', key: 'pendingQty', width: 120, align: 'right' },
  { title: '供应商', key: 'supplierName', dataIndex: 'supplierName', width: 140 },
  { title: '申请单号', key: 'reqNo', dataIndex: 'reqNo', width: 160 },
  { title: '销售单号', dataIndex: 'salesOrderNo', width: 130, ellipsis: true },
  { title: '交货日期', dataIndex: 'deliveryDate', width: 120 },
  { title: '紧急度', key: 'urgency', width: 90 },
  { title: '来源', dataIndex: 'source', width: 100, ellipsis: true },
  { title: '操作', key: 'action', width: 120, fixed: 'right' },
]

function handleSearch() {
  applied.value = { ...filters }
  pagination.current = 1
  selectedRowKeys.value = []
}

function handleReset() {
  filters.reqNo = ''
  filters.materialCode = ''
  filters.materialName = ''
  filters.salesOrderNo = ''
  handleSearch()
}

function onTableChange(pag) {
  pagination.current = pag.current
  pagination.pageSize = pag.pageSize
}

function openReq(reqId, reqNo) {
  if (!reqId) return
  openTab(`/procurement/purchase-req/${reqId}`, reqNo || '采购申请详情')
}

/**
 * 打开「新增采购单」并带入所选待采购明细（残量）；供应商在表单中选择
 * @param {Array|undefined} rowsOverride 行内操作传单行；工具栏不传则用勾选行
 */
function handleGeneratePo(rowsOverride) {
  const rows = rowsOverride || selectedRows.value
  if (!rows.length) {
    message.warning('请先勾选待采购物料')
    return
  }
  const built = buildPendingPurchasePoPrefill(rows)
  if (!built.ok) {
    message.warning(built.message || '无法生成采购订单')
    return
  }
  savePendingPurchasePoPrefill(built.prefill)
  const page = findCreatePageByListPath('/procurement/purchase-orders')
  if (!page) {
    message.error('未找到新增采购单页面配置')
    return
  }
  openCreateTab(router, openTab, {
    path: page.newPath,
    title: page.title,
    // t 保证重复点「生成」时路由变化，新增页能再次读到预填
    query: { from: 'pending-purchase', t: String(Date.now()) },
  })
}
</script>

<style scoped>
/* 间距交给全局 .list-page / .toolbar-row（统一 margin-bottom: 8px），勿再加 flex gap */
.horizontal-form {
  width: 100%;
}
.horizontal-form :deep(.ant-form-item) {
  width: 100%;
  margin-bottom: 0;
}
.horizontal-form :deep(.ant-form-item-row) {
  flex-wrap: nowrap;
  align-items: center;
}
.horizontal-form :deep(.ant-form-item-label > label) {
  height: 24px;
  line-height: 24px;
  font-size: 13px;
}
.horizontal-form .filter-actions-item :deep(.ant-form-item-label) {
  display: none;
}

</style>
