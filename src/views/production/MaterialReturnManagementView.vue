<template>
  <div class="material-return-page list-page">
    <div class="filter-card">
      <a-form layout="inline" class="filter-form horizontal-form" :model="filters">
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
            <template #auditStatus>
              <a-form-item label="状态">
                <a-select
                  v-model:value="filters.auditStatus"
                  allow-clear
                  placeholder="全部"
                  size="small"
                  :options="auditStatusOptions"
                />
              </a-form-item>
            </template>
            <template #outboundStatus>
              <a-form-item label="出库状态">
                <a-select
                  v-model:value="filters.outboundStatus"
                  allow-clear
                  placeholder="全部"
                  size="small"
                  :options="outboundStatusOptions"
                />
              </a-form-item>
            </template>
            <template #returnNo>
              <a-form-item label="退料单号">
                <a-input
                  v-model:value="filters.returnNo"
                  allow-clear
                  placeholder="搜索退料单号"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #productName>
              <a-form-item label="产品名称">
                <a-input v-model:value="filters.productName" allow-clear placeholder="请输入" size="small" />
              </a-form-item>
            </template>
            <template #productCode>
              <a-form-item label="产品编号">
                <a-input v-model:value="filters.productCode" allow-clear placeholder="请输入" size="small" />
              </a-form-item>
            </template>
            <template #specModel>
              <a-form-item label="规格型号">
                <a-input v-model:value="filters.specModel" allow-clear placeholder="请输入" size="small" />
              </a-form-item>
            </template>
            <template #outboundDocNo>
              <a-form-item label="出库单号">
                <a-input
                  v-model:value="filters.outboundDocNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #applicant>
              <a-form-item label="申请人">
                <a-input v-model:value="filters.applicant" allow-clear placeholder="申请人" size="small" />
              </a-form-item>
            </template>
            <template #createdRange>
              <a-form-item label="申请时间">
                <a-range-picker v-model:value="filters.createdRange" size="small" style="width: 100%" />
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
        <a-button type="primary" size="small" @click="goCreate">申请退料</a-button>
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
          <a-button type="text" size="small" @click="handleRefresh">
            <ReloadOutlined />
          </a-button>
        </a-tooltip>
      </a-space>
    </div>

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择
          <strong>{{ isDetailView ? selectedReturnIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>共计 {{ filteredList.length }} 条数据</template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <a-table
        v-if="isDetailView"
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: 1600 }"
        :row-selection="detailRowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'auditStatus'">
            <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'returnNo'">
            <a class="link-code" @click.prevent="goDetail(record.row)">{{ record.returnNo }}</a>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="goDetail(record.row)">详情</a-button>
              <template v-if="record.auditStatus === MATERIAL_RETURN_AUDIT.PENDING">
                <a-button type="link" size="small" @click="onApprove(record.row)">通过</a-button>
                <a-button type="link" size="small" danger @click="onReject(record.row)">驳回</a-button>
              </template>
            </a-space>
          </template>
        </template>
      </a-table>

      <a-table
        v-else
        :columns="columns"
        :data-source="pagedList"
        row-key="id"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: 1400 }"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'auditStatus'">
            <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'returnNo'">
            <a class="link-code" @click="goDetail(record)">{{ record.returnNo }}</a>
          </template>
          <template v-else-if="column.key === 'workOrderCode'">
            {{ record.workOrderCode || '—' }}
          </template>
          <template v-else-if="column.key === 'materialReqNo'">
            {{ record.materialReqNo || '—' }}
          </template>
          <template v-else-if="column.key === 'qty'">
            {{ record.lineCount || 0 }} 行 / {{ record.totalQty || 0 }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="goDetail(record)">详情</a-button>
              <template v-if="record.auditStatus === MATERIAL_RETURN_AUDIT.PENDING">
                <a-button type="link" size="small" @click="onApprove(record)">通过</a-button>
                <a-button type="link" size="small" danger @click="onReject(record)">驳回</a-button>
              </template>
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
          :page-size-options="['10', '20', '50']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>
  </div>
</template>

<script>
export default { name: 'MaterialReturnManagementView' }
</script>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import { ReloadOutlined } from '@ant-design/icons-vue'
import dayjs from 'dayjs'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import {
  listMaterialReturns,
  refreshMaterialReturns,
  approveMaterialReturn,
  rejectMaterialReturn,
  MATERIAL_RETURN_AUDIT,
  MATERIAL_RETURN_AUDIT_OPTIONS,
} from '@/store/materialReturnStore'

const router = useRouter()
const LAYOUT_STORAGE_KEY = 'i_doms_material_return_layout'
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

function setLayoutMode(mode) {
  layoutMode.value = mode
}

const filters = reactive({
  auditStatus: undefined,
  outboundStatus: undefined,
  returnNo: '',
  productName: '',
  productCode: '',
  specModel: '',
  outboundDocNo: '',
  applicant: '',
  createdRange: null,
})

const filterFieldDefs = [
  { key: 'auditStatus', label: '状态', defaultVisible: true, clearTo: undefined },
  { key: 'outboundStatus', label: '出库状态', defaultVisible: true, clearTo: undefined },
  { key: 'returnNo', label: '退料单号', defaultVisible: true, clearTo: '' },
  { key: 'productName', label: '产品名称', defaultVisible: true, clearTo: '' },
  { key: 'productCode', label: '产品编号', defaultVisible: true, clearTo: '' },
  { key: 'specModel', label: '规格型号', defaultVisible: true, clearTo: '' },
  { key: 'outboundDocNo', label: '出库单号', defaultVisible: true, clearTo: '' },
  { key: 'applicant', label: '申请人', defaultVisible: true, clearTo: '' },
  { key: 'createdRange', label: '申请时间', defaultVisible: true, clearTo: null },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('material-return-filter-v1', filterFieldDefs, { filters })

const applied = reactive({ ...filters })
const pagination = reactive({ current: 1, pageSize: 10 })
const selectedRowKeys = ref([])
const selectedDetailKeys = ref([])
const auditStatusOptions = MATERIAL_RETURN_AUDIT_OPTIONS
const outboundStatusOptions = [
  { label: '待出库', value: '待出库' },
  { label: '已出库', value: '已出库' },
  { label: '已拒绝', value: '已拒绝' },
  { label: '无需出库', value: '无需出库' },
]

const columns = [
  { title: '申请状态', key: 'auditStatus', width: 110, fixed: 'left' },
  { title: '出库状态', dataIndex: 'outboundStatus', width: 110 },
  { title: '退料单号', key: 'returnNo', width: 150, fixed: 'left' },
  { title: '退料方式', dataIndex: 'modeLabel', width: 110 },
  { title: '关联工单', key: 'workOrderCode', width: 160 },
  { title: '原领料单', key: 'materialReqNo', width: 150 },
  { title: '退料车间', dataIndex: 'workshop', width: 110 },
  { title: '退回仓库', dataIndex: 'returnWarehouse', width: 110 },
  { title: '出库单号', dataIndex: 'outboundDocNo', width: 160 },
  { title: '申请人', dataIndex: 'applicant', width: 90 },
  { title: '申请时间', dataIndex: 'createdAt', width: 170 },
  { title: '数量', key: 'qty', width: 110 },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

const DETAIL_MERGE_KEYS = new Set([
  'auditStatus',
  'outboundStatus',
  'returnNo',
  'modeLabel',
  'workOrderCode',
  'materialReqNo',
  'workshop',
  'applicant',
  'createdAt',
  'action',
])

const detailColumns = [
  { title: '序号', key: 'index', width: 64 },
  { title: '申请状态', key: 'auditStatus', width: 110 },
  { title: '出库状态', dataIndex: 'outboundStatus', width: 100 },
  { title: '退料单号', key: 'returnNo', width: 150 },
  { title: '退料方式', dataIndex: 'modeLabel', width: 110 },
  { title: '关联工单', dataIndex: 'workOrderCode', width: 150 },
  { title: '物料名称', dataIndex: 'itemName', width: 140 },
  { title: '物料编码', dataIndex: 'itemCode', width: 120 },
  { title: '规格型号', dataIndex: 'specModel', width: 120 },
  { title: '退料数量', dataIndex: 'qtyText', width: 100, align: 'right' },
  { title: '原领料单', dataIndex: 'materialReqNo', width: 150 },
  { title: '申请人', dataIndex: 'applicant', width: 90 },
  { title: '申请时间', dataIndex: 'createdAt', width: 170 },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

const allList = computed(() => listMaterialReturns())

function lineMatchesProduct(line) {
  const name = applied.productName.trim().toLowerCase()
  const code = applied.productCode.trim().toLowerCase()
  const spec = applied.specModel.trim().toLowerCase()
  const has = (v, kw) =>
    String(v || '')
      .toLowerCase()
      .includes(kw)
  if (name && !has(line.itemName, name)) return false
  if (code && !has(line.itemCode, code)) return false
  if (spec && !has(line.specModel, spec)) return false
  return true
}

const hasProductFilter = computed(() =>
  Boolean(applied.productName.trim() || applied.productCode.trim() || applied.specModel.trim()),
)

function matchedLines(record) {
  const lines = record.lines || []
  return hasProductFilter.value ? lines.filter(lineMatchesProduct) : lines
}

const filteredList = computed(() => {
  const returnNo = applied.returnNo.trim().toLowerCase()
  const outDocNo = applied.outboundDocNo.trim().toLowerCase()
  const applicant = applied.applicant.trim().toLowerCase()
  const range = applied.createdRange
  const rangeStart = range?.[0] ? dayjs(range[0]).startOf('day') : null
  const rangeEnd = range?.[1] ? dayjs(range[1]).endOf('day') : null
  return allList.value.filter((r) => {
    if (returnNo && !String(r.returnNo || '').toLowerCase().includes(returnNo)) return false
    if (applied.auditStatus && r.auditStatus !== applied.auditStatus) return false
    if (applied.outboundStatus && r.outboundStatus !== applied.outboundStatus) return false
    if (applicant && !String(r.applicant || '').toLowerCase().includes(applicant)) return false
    if (outDocNo && !String(r.outboundDocNo || '').toLowerCase().includes(outDocNo)) return false
    if (rangeStart || rangeEnd) {
      const created = dayjs(r.createdAt)
      if (!created.isValid()) return false
      if (rangeStart && created.isBefore(rangeStart)) return false
      if (rangeEnd && created.isAfter(rangeEnd)) return false
    }
    if (hasProductFilter.value && !matchedLines(r).length) return false
    return true
  })
})

const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((r) => {
    const lines = matchedLines(r)
    const base = {
      row: r,
      returnId: r.id,
      returnNo: r.returnNo,
      auditStatus: r.auditStatus,
      outboundStatus: r.outboundStatus,
      modeLabel: r.modeLabel,
      workOrderCode: r.workOrderCode || '—',
      materialReqNo: r.materialReqNo || '—',
      workshop: r.workshop,
      applicant: r.applicant,
      createdAt: r.createdAt,
    }
    if (!lines.length) {
      rows.push({ ...base, rowKey: `${r.id}-0`, qtyText: '—' })
      return
    }
    lines.forEach((l, idx) => {
      rows.push({
        ...base,
        rowKey: `${r.id}-${idx}`,
        itemName: l.itemName,
        itemCode: l.itemCode,
        specModel: l.specModel,
        qtyText: l.returnQty == null ? '—' : `${l.returnQty}${l.unit ? ` ${l.unit}` : ''}`,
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

const selectedReturnIds = computed(() => {
  const ids = new Set()
  selectedDetailKeys.value.forEach((key) => {
    const id = String(key).split('-')[0]
    if (id) ids.add(id)
  })
  return [...ids]
})

const { detailRowSpans, detailRowSelection } = useMergedDetailSelection({
  selectedKeysRef: selectedDetailKeys,
  pagedRows: pagedDetailRows,
  allRows: detailRows,
  getGroupId: (row) => row.returnId,
})

const mergedDetailColumns = computed(() =>
  detailColumns.map((col) => {
    if (!DETAIL_MERGE_KEYS.has(col.key) && !DETAIL_MERGE_KEYS.has(col.dataIndex)) return col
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
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

watch(
  () => [
    applied.returnNo,
    applied.auditStatus,
    applied.outboundStatus,
    applied.productName,
    applied.productCode,
    applied.specModel,
    applied.outboundDocNo,
    applied.applicant,
    applied.createdRange,
  ],
  () => {
    pagination.current = 1
    clearSelection()
  },
)

function handleSearch() {
  Object.assign(applied, { ...filters })
}

function handleReset() {
  filters.auditStatus = undefined
  filters.outboundStatus = undefined
  filters.returnNo = ''
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.outboundDocNo = ''
  filters.applicant = ''
  filters.createdRange = null
  handleSearch()
}

function handleRefresh() {
  refreshMaterialReturns()
  message.success('已刷新')
}

function clearSelection() {
  selectedRowKeys.value = []
  selectedDetailKeys.value = []
}

function goCreate() {
  router.push('/production/material-return/create')
}

function goDetail(record) {
  router.push(`/production/material-return/${record.id}`)
}

function onApprove(record) {
  Modal.confirm({
    title: '审核通过',
    content: `确认通过退料单 ${record.returnNo}？通过后将生成退料出库单和退料入库单。`,
    onOk() {
      const res = approveMaterialReturn(record.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      const outboundNo = res.record.outboundDocNo
      const inboundNo = res.record.inboundDocNo
      message.success(
        outboundNo || inboundNo
          ? `已通过，出库单 ${outboundNo || '—'}，入库单 ${inboundNo || '—'}`
          : '已通过',
      )
    },
  })
}

function onReject(record) {
  Modal.confirm({
    title: '审核驳回',
    content: `确认驳回退料单 ${record.returnNo}？`,
    okType: 'danger',
    onOk() {
      const res = rejectMaterialReturn(record.id, '')
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已驳回')
    },
  })
}

function auditColor(status) {
  if (status === MATERIAL_RETURN_AUDIT.APPROVED) return 'success'
  if (status === MATERIAL_RETURN_AUDIT.REJECTED) return 'error'
  return 'warning'
}
</script>

<style lang="less" scoped>
.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.summary-bar {
  margin-bottom: 8px;
  padding: 4px 12px;
}
.link-code {
  color: #1677ff;
}
</style>
