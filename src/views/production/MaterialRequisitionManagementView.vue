<template>
  <div class="material-req-page list-page">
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
                  :options="statusOptions"
                />
              </a-form-item>
            </template>
            <template #reqNo>
              <a-form-item label="申请单号">
                <a-input
                  v-model:value="filters.reqNo"
                  allow-clear
                  placeholder="搜索申请单号"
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
              <a-form-item label="产品编号">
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
                <a-input
                  v-model:value="filters.applicant"
                  allow-clear
                  placeholder="申请人"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #createdRange>
              <a-form-item label="申请时间">
                <a-range-picker
                  v-model:value="filters.createdRange"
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

    <div class="toolbar-row">
      <a-space wrap :size="8">
        <a-button type="primary" size="small" @click="goCreate">申请领料</a-button>
        <a-button size="small" @click="openPrintModal">
          <PrinterOutlined />
          打印领料单
        </a-button>
        <a-button size="small" @click="openExportModal">导出</a-button>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <!-- 视图切换（单据视图 / 明细视图）+ 默认视图设置 -->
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
          <strong>{{ isDetailView ? selectedReqIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>共计 {{ filteredList.length }} 条数据</template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 明细视图：一行一个产品（物料），申请单级字段按申请单合并单元格（与销售明细列表一致） -->
      <a-table
        v-if="isDetailView"
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: detailScrollX }"
        :row-selection="detailRowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'auditStatus'">
            <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'outboundStatus'">
            <a-badge :status="statusBadge(record.outboundStatus)" :text="record.outboundStatus" />
          </template>
          <template v-else-if="column.key === 'reqNo'">
            <a class="link-code" @click.prevent="goDetail(record.req)">{{ record.reqNo }}</a>
          </template>
          <template v-else-if="column.key === 'mode'">
            <a-tag :color="modeColor(record.mode)">{{ record.modeLabel }}</a-tag>
          </template>
          <template v-else-if="column.key === 'workOrderText'">
            <template v-if="workOrderLinksOf(record.req).length">
              <a
                v-for="(link, idx) in workOrderLinksOf(record.req)"
                :key="link.id || link.code"
                class="link-code"
                @click.prevent="goWorkOrder(link)"
              >
                {{ link.code
                }}<template v-if="idx < workOrderLinksOf(record.req).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <!-- 与出库单号一致：蓝色可点，多单顿号分隔 -->
            <template v-if="salesOrderLinksOf(record.req).length">
              <a
                v-for="(link, idx) in salesOrderLinksOf(record.req)"
                :key="link.orderNo"
                class="link-code"
                @click.prevent="goSalesOrder(link.orderNo)"
              >
                {{ link.orderNo
                }}<template v-if="idx < salesOrderLinksOf(record.req).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'outboundDocNo'">
            <template v-if="outboundLinksOf(record.req).length">
              <a
                v-for="(link, idx) in outboundLinksOf(record.req)"
                :key="link.id || link.docNo"
                class="link-code"
                @click.prevent="goOutbound(link)"
              >
                {{ link.docNo
                }}<template v-if="idx < outboundLinksOf(record.req).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="goDetail(record.req)">详情</a-button>
              <a-button type="link" size="small" @click="openPrintOne(record.req)">打印</a-button>
              <template v-if="record.auditStatus === MATERIAL_REQ_AUDIT.PENDING">
                <a-button type="link" size="small" @click="onApprove(record.req)">通过</a-button>
                <a-button type="link" size="small" danger @click="onReject(record.req)">
                  驳回
                </a-button>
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
        :scroll="{ x: 1200 }"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'auditStatus'">
            <a-tag :color="auditColor(record.auditStatus)">{{ record.auditStatus }}</a-tag>
          </template>
          <template v-else-if="column.key === 'outboundStatus'">
            <a-badge :status="statusBadge(record.outboundStatus)" :text="record.outboundStatus" />
          </template>
          <template v-else-if="column.key === 'reqNo'">
            <a class="link-code" @click="goDetail(record)">{{ record.reqNo }}</a>
          </template>
          <template v-else-if="column.key === 'mode'">
            <a-tag :color="modeColor(record.mode)">{{ record.modeLabel }}</a-tag>
          </template>
          <template v-else-if="column.key === 'workOrder'">
            <!-- 与出库单号一致：完整展示，多工单用顿号分隔并自然换行，不省略 -->
            <template v-if="workOrderLinksOf(record).length">
              <a
                v-for="(link, idx) in workOrderLinksOf(record)"
                :key="link.id || link.code"
                class="link-code"
                @click.prevent="goWorkOrder(link)"
              >
                {{ link.code
                }}<template v-if="idx < workOrderLinksOf(record).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'product'">
            <span :title="relatedProductText(record)">{{
              truncate(relatedProductText(record), 24)
            }}</span>
          </template>

          <template v-else-if="column.key === 'salesOrderNo'">
            <!-- 与出库单号一致：蓝色可点，多单顿号分隔 -->
            <template v-if="salesOrderLinksOf(record).length">
              <a
                v-for="(link, idx) in salesOrderLinksOf(record)"
                :key="link.orderNo"
                class="link-code"
                @click.prevent="goSalesOrder(link.orderNo)"
              >
                {{ link.orderNo
                }}<template v-if="idx < salesOrderLinksOf(record).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'outboundDocNo'">
            <template v-if="outboundLinksOf(record).length">
              <a
                v-for="(link, idx) in outboundLinksOf(record)"
                :key="link.id || link.docNo"
                class="link-code"
                @click="goOutbound(link)"
              >
                {{ link.docNo
                }}<template v-if="idx < outboundLinksOf(record).length - 1">、</template>
              </a>
            </template>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'qty'">
            {{ record.lineCount || 0 }} 行 / {{ record.totalQty || 0 }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="goDetail(record)">详情</a-button>
              <a-button type="link" size="small" @click="openPrintOne(record)">打印</a-button>
              <template v-if="record.auditStatus === MATERIAL_REQ_AUDIT.PENDING">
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

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="exportRowCount"
      :selected-count="selectedExportRowCount"
      @export="doExport"
    />

    <MaterialRequisitionPrintModal
      v-model:open="printModalOpen"
      :record="printRecord"
      :records="printRecords"
    />
  </div>
</template>

<script>
export default { name: 'MaterialRequisitionManagementView' }
</script>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import { PrinterOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { useTabs } from '@/composables/useTabs'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import {
  listMobileMaterialReqs,
  refreshMobileMaterialReqs,
  relatedWorkOrderText,
  relatedProductText,
  relatedSalesOrderText,
  approveMaterialRequisition,
  rejectMaterialRequisition,
  MATERIAL_REQ_MODES,
  MATERIAL_REQ_AUDIT,
  MATERIAL_REQ_AUDIT_OPTIONS,
  isMaterialOutboundSkipApproval,
} from '@/store/mobileMaterialReqStore'
import dayjs from 'dayjs'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'

import MaterialRequisitionPrintModal from '@/views/production/components/MaterialRequisitionPrintModal.vue'
import { useListExport } from '@/composables/useListExport'
import {
  flattenMaterialRequisitionRows,
  materialRequisitionExportFields,
} from '@/utils/exportFields/materialRequisitionExport'
import { openSalesOrderByNo } from '@/utils/openSourceOrderLink'

const router = useRouter()
const { openTab } = useTabs()

// 视图：table=单据视图（一行一张申请单）；detail=明细视图（一行一个产品）
const LAYOUT_STORAGE_KEY = 'i_doms_material_req_layout'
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
  auditStatus: undefined, // 状态（申请状态）
  outboundStatus: undefined,
  reqNo: '',
  productName: '',
  productCode: '',
  specModel: '',
  outboundDocNo: '',
  applicant: '',
  createdRange: null, // 申请时间范围 [dayjs, dayjs]
})

/** 领料列表搜索条件：单据/明细视图共用 material-req-filter-v1 */
const filterFieldDefs = [
  { key: 'auditStatus', label: '状态', defaultVisible: true, clearTo: undefined },
  { key: 'outboundStatus', label: '出库状态', defaultVisible: true, clearTo: undefined },
  { key: 'reqNo', label: '申请单号', defaultVisible: true, clearTo: '' },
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
} = useListFilterSettings('material-req-filter-v1', filterFieldDefs, { filters })

const applied = reactive({ ...filters })

const pagination = reactive({
  current: 1,
  pageSize: 10,
})

// 单据视图勾选的申请单 id
const selectedRowKeys = ref([])
// 明细视图勾选的明细行 key（`${申请单id}-${行序号}`）
const selectedDetailKeys = ref([])

const auditStatusOptions = MATERIAL_REQ_AUDIT_OPTIONS

const statusOptions = computed(() => {
  const base = [
    { label: '待出库', value: '待出库' },
    { label: '已出库', value: '已出库' },
    { label: '已拒绝', value: '已拒绝' },
    { label: '拒绝领料', value: '拒绝领料' },
  ]
  if (!isMaterialOutboundSkipApproval()) {
    base.unshift({ label: '待处理', value: '待处理' })
  }
  return base
})

const columns = [
  { title: '申请状态', key: 'auditStatus', width: 110, fixed: 'left' },
  // 出库状态紧跟申请状态
  { title: '出库状态', key: 'outboundStatus', width: 110 },
  { title: '申请单号', key: 'reqNo', width: 150, fixed: 'left' },
  { title: '领料方式', key: 'mode', width: 110 },
  // 关联工单与出库单号一样完整展示、可换行，不用 ellipsis
  { title: '关联工单', key: 'workOrder', width: 200 },
  { title: '产品/摘要', key: 'product', width: 160, ellipsis: true },

  { title: '领用车间', dataIndex: 'workshop', key: 'workshop', width: 110 },
  // 销售单号放在出库单号前；蓝链完整展示，多单可换行
  { title: '销售单号', key: 'salesOrderNo', width: 160 },
  { title: '出库单号', key: 'outboundDocNo', width: 200 },
  { title: '申请人', dataIndex: 'applicant', key: 'applicant', width: 90 },
  { title: '申请时间', dataIndex: 'createdAt', key: 'createdAt', width: 170 },
  { title: '数量', key: 'qty', width: 110 },
  { title: '操作', key: 'action', width: 200, fixed: 'right' },
]

const printModalOpen = ref(false)
const printRecord = ref(null)
const printRecords = ref([])

const allList = computed(() => listMobileMaterialReqs())

/** 产品类条件是否有填写：作用于申请单下的物料明细行 */
const hasProductFilter = computed(() =>
  Boolean(applied.productName.trim() || applied.productCode.trim() || applied.specModel.trim()),
)

/** 某物料明细行是否满足产品类条件（未填条件则恒为真） */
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

/** 申请单上满足产品类条件的明细行；未填条件时返回全部行 */
function matchedLines(record) {
  const lines = record.lines || []
  return hasProductFilter.value ? lines.filter(lineMatchesProduct) : lines
}

const filteredList = computed(() => {
  const reqNo = applied.reqNo.trim().toLowerCase()
  const outDocNo = applied.outboundDocNo.trim().toLowerCase()
  const applicant = applied.applicant.trim().toLowerCase()
  // 申请时间范围：按天闭区间比较
  const range = applied.createdRange
  const rangeStart = range?.[0] ? dayjs(range[0]).startOf('day') : null
  const rangeEnd = range?.[1] ? dayjs(range[1]).endOf('day') : null
  return allList.value.filter((r) => {
    if (
      reqNo &&
      !String(r.reqNo || '')
        .toLowerCase()
        .includes(reqNo)
    )
      return false
    if (applied.auditStatus && r.auditStatus !== applied.auditStatus) return false
    if (applied.outboundStatus && r.outboundStatus !== applied.outboundStatus) return false
    if (
      applicant &&
      !String(r.applicant || '')
        .toLowerCase()
        .includes(applicant)
    )
      return false
    // 出库单号：一张申请单可能关联多张出库单，任一命中即可
    if (outDocNo && !outboundLinksOf(r).some((o) => o.docNo.toLowerCase().includes(outDocNo)))
      return false
    if (rangeStart || rangeEnd) {
      const created = dayjs(r.createdAt)
      if (!created.isValid()) return false
      if (rangeStart && created.isBefore(rangeStart)) return false
      if (rangeEnd && created.isAfter(rangeEnd)) return false
    }
    // 产品类条件：至少有一条明细行命中
    if (hasProductFilter.value && !matchedLines(r).length) return false
    return true
  })
})

/**
 * 明细视图数据：申请单按物料明细拆成多行（一行一个产品）。
 * 申请单没有明细时仍保留一行占位，避免单据在明细视图里「消失」。
 */
const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((r) => {
    const lines = matchedLines(r)
    const base = {
      req: r,
      reqId: r.id,
      reqNo: r.reqNo,
      auditStatus: r.auditStatus,
      outboundStatus: r.outboundStatus,
      mode: r.mode,
      modeLabel: r.modeLabel,
      workOrderText: relatedWorkOrderText(r),
      workshop: r.workshop,
      // 销售单号：无关联时为 —
      salesOrderText: relatedSalesOrderText(r),
      applicant: r.applicant,
      createdAt: r.createdAt,
    }
    if (!lines.length) {
      rows.push({ ...base, rowKey: `${r.id}-0`, qtyText: '—' })
      return
    }
    lines.forEach((l, idx) => {
      const qty = l.shipQty
      rows.push({
        ...base,
        rowKey: `${r.id}-${idx}`,
        itemName: l.itemName,
        itemCode: l.itemCode,
        specModel: l.specModel,
        material: l.material,
        drawingNo: l.drawingNo,
        // 申领数量拼单位，如「10 件」
        qtyText: qty == null || qty === '' ? '—' : `${qty}${l.unit ? ` ${l.unit}` : ''}`,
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

/** 当前选中的申请单 id：单据视图直接取勾选；明细视图由勾选的明细行反推（去重） */
const selectedReqIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [...new Set(detailRows.value.filter((r) => keySet.has(r.rowKey)).map((r) => r.reqId))]
})

// ===== 明细视图列 =====
// 申请单级字段：同一申请单的多行合并单元格（仅当前页内合并）
const DETAIL_MERGE_KEYS = new Set([
  'auditStatus',
  'outboundStatus',
  'reqNo',
  'mode',
  'workOrderText',
  'workshop',
  'salesOrderNo',
  'outboundDocNo',
  'applicant',
  'createdAt',
  'action',
])

const detailColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'auditStatus', width: 90, fixed: 'left' },
  // 出库状态紧跟申请状态
  { title: '出库状态', key: 'outboundStatus', width: 100, fixed: 'left' },
  { title: '申请单号', key: 'reqNo', width: 150, fixed: 'left' },
  { title: '领料方式', key: 'mode', width: 110 },
  // 关联工单完整展示、可换行（单元格内自定义链接渲染）
  { title: '关联工单', key: 'workOrderText', width: 200 },
  { title: '产品名称', key: 'itemName', dataIndex: 'itemName', width: 150, ellipsis: true },
  { title: '产品编号', key: 'itemCode', dataIndex: 'itemCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  { title: '图号', key: 'drawingNo', dataIndex: 'drawingNo', width: 110, ellipsis: true },
  { title: '申领数量', key: 'qtyText', dataIndex: 'qtyText', width: 100, align: 'right' },
  { title: '领用车间', key: 'workshop', dataIndex: 'workshop', width: 110 },
  // 销售单号放在出库单号前；蓝链完整展示，多单可换行
  { title: '销售单号', key: 'salesOrderNo', width: 160 },
  { title: '出库单号', key: 'outboundDocNo', width: 200 },
  { title: '申请人', key: 'applicant', dataIndex: 'applicant', width: 90 },
  { title: '申请时间', key: 'createdAt', dataIndex: 'createdAt', width: 170 },
  // 操作列：与单据视图一致，按申请单合并，固定右侧
  { title: '操作', key: 'action', width: 200, fixed: 'right' },
]

const detailScrollX = detailColumns.reduce((sum, c) => sum + (Number(c.width) || 0), 0)

/** 明细勾选：同领料申请多行合并勾选框，勾选/取消整单联动 */
const { detailRowSpans, detailRowSelection } = useMergedDetailSelection({
  selectedKeysRef: selectedDetailKeys,
  pagedRows: pagedDetailRows,
  allRows: detailRows,
  getGroupId: (row) => row.reqId,
})

const mergedDetailColumns = computed(() =>
  detailColumns.map((col) => {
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

const exportFlatRows = computed(() =>
  flattenMaterialRequisitionRows(filteredList.value, {
    relatedWorkOrderText,
    relatedProductText,
  }),
)
const selectedExportFlatRows = computed(() =>
  flattenMaterialRequisitionRows(
    allList.value.filter((r) => selectedReqIds.value.includes(r.id)),
    { relatedWorkOrderText, relatedProductText },
  ),
)
const exportRowCount = computed(() => exportFlatRows.value.length)
const selectedExportRowCount = computed(() => selectedExportFlatRows.value.length)

const {
  exportModalOpen,
  openExportModal,
  exportFieldSettings,
  defaultExportFieldSettings,
  doExport,
} = useListExport({
  storageKey: 'production-material-requisition-list-v2',
  fieldDefinitions: materialRequisitionExportFields,
  getFilteredRows: () => exportFlatRows.value,
  getSelectedRows: () => selectedExportFlatRows.value,
  fileNamePrefix: '领料申请明细',
  sheetName: '领料物料明细',
})

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

watch(
  () => [
    applied.reqNo,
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

/** 切换视图：回到第一页并清空勾选（两种视图的行结构不同） */
function setLayoutMode(mode) {
  if (layoutMode.value === mode) return
  layoutMode.value = mode
  pagination.current = 1
  clearSelection()
}

/** 清空两种视图的勾选 */
function clearSelection() {
  selectedRowKeys.value = []
  selectedDetailKeys.value = []
}

onMounted(() => {
  refreshMobileMaterialReqs()
})

function handleSearch() {
  Object.assign(applied, { ...filters })
}

function handleReset() {
  filters.auditStatus = undefined
  filters.outboundStatus = undefined
  filters.reqNo = ''
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.outboundDocNo = ''
  filters.applicant = ''
  filters.createdRange = null
  Object.assign(applied, { ...filters })
}

function handleRefresh() {
  refreshMobileMaterialReqs()
  message.success('已刷新')
}

function goCreate() {
  router.push('/production/material-requisition/create')
}

function goDetail(record) {
  router.push(`/production/material-requisition/${record.id}`)
}

function openPrintOne(record) {
  if (!record) return
  printRecord.value = record
  printRecords.value = []
  printModalOpen.value = true
}

function openPrintModal() {
  if (!selectedReqIds.value.length) {
    message.warning('请先选择要打印的领料申请')
    return
  }
  const targets = filteredList.value.filter((r) => selectedReqIds.value.includes(r.id))
  if (!targets.length) {
    message.warning('未找到可打印的领料申请')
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

function goOutbound(linkOrRecord) {
  const link =
    linkOrRecord?.docNo && (linkOrRecord.id || linkOrRecord.docNo)
      ? linkOrRecord
      : outboundLinksOf(linkOrRecord)[0]
  if (!link?.id) {
    message.info('暂无关联出库单')
    return
  }
  router.push(`/inventory/outbound/${link.id}`)
}

/**
 * 领料单关联销售单号列表（MULTI 时从工单汇总去重，口径同 relatedSalesOrderText）。
 */
function salesOrderLinksOf(record) {
  if (!record) return []
  const so = String(record.salesOrderNo || '').trim()
  if (so && so !== 'MULTI') return [{ orderNo: so }]
  const fromWo = [
    ...(record.workOrders || []).map((w) => w.salesOrderNo || w.sourceOrderNo),
    record.sourceOrderNo,
  ]
    .map((v) => String(v || '').trim())
    .filter((v) => v && v !== 'MULTI')
  return [...new Set(fromWo)].map((orderNo) => ({ orderNo }))
}

/** 销售单号蓝链：打开销售订单详情 */
function goSalesOrder(orderNo) {
  openSalesOrderByNo({ orderNo, openTab, router })
}

function outboundLinksOf(record) {
  if (!record) return []
  const list = Array.isArray(record.outboundOrders) ? record.outboundOrders : []
  if (list.length) {
    return list.map((o) => ({ id: o.id || '', docNo: o.docNo || '' })).filter((o) => o.docNo)
  }
  if (record.outboundDocNo) {
    return [{ id: record.outboundId || '', docNo: record.outboundDocNo }]
  }
  return []
}

/** 领料单关联工单链接列表（多工单时逐个可点） */
function workOrderLinksOf(record) {
  if (!record) return []
  const list = Array.isArray(record.workOrders) ? record.workOrders : []
  if (list.length) {
    return list
      .map((w) => ({ id: w.id || w.workOrderId || '', code: w.code || w.workOrderCode || '' }))
      .filter((w) => w.code)
  }
  if (record.workOrderCode) {
    return [{ id: record.workOrderId || '', code: record.workOrderCode }]
  }
  return []
}

/**
 * 关联工单号蓝色可点：新标签打开生产/总装工单列表，并按工单号定位。
 */
function goWorkOrder(link) {
  const code = String(link?.code || '').trim()
  if (!code) return
  const inAssembly = assemblyWorkOrderState.orders.some(
    (o) => (link.id && o.id === link.id) || o.code === code,
  )
  const inProduction = workOrderState.orders.some(
    (o) => (link.id && o.id === link.id) || o.code === code,
  )
  if (!inAssembly && !inProduction) {
    message.info('未找到关联工单')
    return
  }
  const basePath = inAssembly ? '/production/assembly-work-orders' : '/production/work-orders'
  openTab(`${basePath}?code=${encodeURIComponent(code)}`, `工单 ${code}`)
  router.push({ path: basePath, query: { code } })
}

function onApprove(record) {
  Modal.confirm({
    title: '审核通过',
    content: `确认通过申请单 ${record.reqNo}？通过后将按仓库生成领料出库单。`,
    onOk() {
      const res = approveMaterialRequisition(record.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      const nos = res.record.outboundDocNo || ''
      message.success(nos ? `已通过，出库单 ${nos}` : '已通过')
    },
  })
}

function onReject(record) {
  Modal.confirm({
    title: '审核驳回',
    content: `确认驳回申请单 ${record.reqNo}？`,
    okType: 'danger',
    onOk() {
      const res = rejectMaterialRequisition(record.id, '')
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已驳回')
    },
  })
}

function modeColor(mode) {
  if (mode === MATERIAL_REQ_MODES.QUICK) return 'purple'
  if (mode === MATERIAL_REQ_MODES.SALES_ORDER) return 'geekblue'
  if (mode === MATERIAL_REQ_MODES.BATCH) return 'blue'
  return 'cyan'
}

function auditColor(status) {
  if (status === MATERIAL_REQ_AUDIT.APPROVED) return 'success'
  if (status === MATERIAL_REQ_AUDIT.REJECTED) return 'error'
  return 'warning'
}

function statusBadge(status) {
  const map = {
    待处理: 'warning',
    待出库: 'processing',
    已出库: 'success',
    已拒绝: 'error',
    拒绝领料: 'error',
  }
  return map[status] || 'default'
}

function truncate(text, max) {
  const s = String(text || '')
  if (s.length <= max) return s
  return `${s.slice(0, max)}…`
}
</script>

<style lang="less" scoped>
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
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;

  .toolbar-icons {
    color: rgba(0, 0, 0, 0.45);
  }
}

.summary-bar {
  margin-bottom: 8px;
  padding: 4px 12px;

  :deep(.ant-alert-message) {
    font-size: 13px;
  }
}

.muted {
  color: rgba(0, 0, 0, 0.25);
}
</style>
