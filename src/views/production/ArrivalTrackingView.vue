<template>
  <div class="arrival-tracking-page">
    <ListPeriodStatsPanel
      :title="statsPanelTitle"
      :tip="statsPanelTip"
      :show-period="false"
      :cards="statsCards"
      dense
      one-row
      storage-key="i_doms_arrival_tracking_stats_collapsed"
    />

    <!-- 胶囊 Tab；刷新放在 Tab 栏右侧，省掉单独工具条行 -->
    <div class="arrival-tabs-wrap">
      <a-tabs
        v-model:activeKey="activeTab"
        size="small"
        class="detail-tabs detail-tabs-pill arrival-track-tabs"
      >
        <template #rightExtra>
          <a-button size="small" @click="handleRefresh">
            <ReloadOutlined />
            刷新
          </a-button>
        </template>
        <a-tab-pane key="by-sales-order" :tab="bySalesOrderTabLabel" />
        <a-tab-pane key="arrived" :tab="`关键件已到货 (${summary.arrivedCount})`" />
        <a-tab-pane key="expected" :tab="`关键件预计到货 (${summary.expectedCount})`" />
      </a-tabs>
    </div>

    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="tabVisibleFilterCount"
          show-filter-setting
          search-text="搜索"
          reset-text="清空"
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="tabVisibleFilterKeys">
            <template #rangeDays>
              <a-form-item label="到货时段">
                <a-radio-group
                  v-model:value="filters.rangeDays"
                  size="small"
                  button-style="solid"
                  @change="onRangeDaysChange"
                >
                  <a-radio-button
                    v-for="opt in arrivedRangeOptions"
                    :key="opt.value"
                    :value="opt.value"
                  >
                    {{ opt.label }}
                  </a-radio-button>
                </a-radio-group>
              </a-form-item>
            </template>
            <template #salesOrderNo>
              <a-form-item label="销售订单号">
                <a-input
                  v-model:value="filters.salesOrderNo"
                  allow-clear
                  placeholder="空=未完成采购关联销售单全量；可填单号过滤"
                  size="small"
                  @keydown.enter="handleSearch"
                />
              </a-form-item>
            </template>
            <template #supplier>
              <a-form-item label="供应商">
                <a-input
                  v-model:value="filters.supplier"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #docNo>
              <a-form-item label="单号">
                <a-input
                  v-model:value="filters.docNo"
                  allow-clear
                  placeholder="采购/入库/质检单号"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #itemInfo>
              <a-form-item label="物料信息">
                <a-input
                  v-model:value="filters.itemInfo"
                  allow-clear
                  placeholder="名称或编码"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #warehouse>
              <a-form-item label="收货仓库">
                <a-input
                  v-model:value="filters.warehouse"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #inboundStatus>
              <a-form-item label="入库状态">
                <a-select
                  v-model:value="filters.inboundStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="inboundStatusOptions"
                />
              </a-form-item>
            </template>
            <template #qcStatus>
              <a-form-item label="质检状态">
                <a-select
                  v-model:value="filters.qcStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="qcStatusOptions"
                />
              </a-form-item>
            </template>
            <template #qcResult>
              <a-form-item label="质检结果">
                <a-select
                  v-model:value="filters.qcResult"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="qcResultOptions"
                  show-search
                  :filter-option="filterSelectOption"
                />
              </a-form-item>
            </template>
            <template #status>
              <a-form-item label="到货状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="expectedStatusOptions"
                />
              </a-form-item>
            </template>
            <template #overdueOnly>
              <a-form-item label="仅逾期">
                <a-checkbox v-model:checked="filters.overdueOnly">只看已逾期</a-checkbox>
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

    <a-alert type="info" show-icon class="selection-bar" :banner="false">
      <template #message>
        <span v-if="activeTab === 'arrived'">
          当前展示 <strong>{{ arrivedRangeLabel }}</strong> 关键件到货记录，共计
          <strong>{{ rows.length }}</strong> 条；超出时段后不再出现在本列表。
        </span>
        <span v-else-if="activeTab === 'by-sales-order'">
          <template v-if="!applied.salesOrderNo">
            未填销售订单号：展示<strong>未完成采购单</strong>上已关联销售订单的全部物料
            <strong>{{ rows.length }}</strong> 行（草稿/待提交/已拒绝/已作废/已完成/已取消不纳入）。
          </template>
          <template v-else>
            销售订单 <strong>{{ applied.salesOrderNo }}</strong> 关联采购物料
            <strong>{{ rows.length }}</strong> 行；草稿/已作废/已取消采购单不纳入。
            <template v-if="applied.salesOrderNo === demoSalesOrderNo">
              （当前为演示单号，含多供应商/多采购单，可看合并与进度图标）
            </template>
          </template>
        </span>
        <span v-else>
          共计 <strong>{{ rows.length }}</strong> 条关键件预计到货；待入数量为 0 或采购单关闭后不再展示。
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <a-table
        size="small"
        bordered
        row-key="id"
        :columns="columns"
        :data-source="pagedRows"
        :pagination="false"
        :scroll="{ x: tableScrollX }"
        :locale="{ emptyText: emptyText }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ rowIndex(index) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag v-if="activeTab === 'by-sales-order'" :color="poStatusColor(record.poStatus)">
              {{ record.poStatus || '—' }}
            </a-tag>
            <a-tag v-else :color="record.statusTone">{{ record.status }}</a-tag>
          </template>
          <template v-else-if="column.key === 'inboundStatus'">
            <a-tag :color="inboundStatusColor(record.inboundStatus)">
              {{ record.inboundStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'qcStatus'">
            <a-tag :color="qcStatusColor(record.qcStatus)">
              {{ record.qcStatus || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'item'">
            <div class="item-cell">
              <div class="item-name">
                {{ record.itemName || '—' }}
                <a-tag v-if="record.isKeyPart" color="blue" class="key-part-tag">关键件</a-tag>
              </div>
              <div class="item-meta">{{ record.itemCode || '—' }}</div>
              <div v-if="record.specModel" class="item-meta">{{ record.specModel }}</div>
            </div>
          </template>
          <template v-else-if="column.key === 'itemName'">
            {{ record.itemName || '—' }}
            <a-tag v-if="record.isKeyPart" color="blue" class="key-part-tag">关键件</a-tag>
          </template>
          <template v-else-if="column.key === 'qty'">
            {{ formatQty(record.qty) }}{{ record.unit ? ` ${record.unit}` : '' }}
          </template>
          <template v-else-if="column.key === 'stockQty'">
            {{ formatQty(record.stockQty) }}{{ record.unit ? ` ${record.unit}` : '' }}
          </template>
          <template v-else-if="column.key === 'progress'">
            {{ formatQty(record.receivedQty) }}/{{ formatQty(record.remainQty) }}/{{
              formatQty(record.purchaseQty)
            }}
          </template>
          <template v-else-if="column.key === 'doc'">
            <a v-if="record.docNo" class="link-code" @click.prevent="goDoc(record)">
              {{ record.docNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'orderNo'">
            <a v-if="record.orderNo" class="link-code" @click.prevent="goPurchaseOrder(record)">
              {{ record.orderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <a
              v-if="record.salesOrderNo"
              class="link-code"
              @click.prevent="goBySalesOrder(record.salesOrderNo)"
            >
              {{ record.salesOrderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'actions'">
            <a-button
              v-if="record.orderNo"
              type="link"
              size="small"
              @click="goRequisitionForPurchaseOrder(record)"
            >
              去领料
            </a-button>
            <span v-else>—</span>
          </template>
          <template v-else>
            {{ record[column.dataIndex] ?? '—' }}
          </template>
        </template>
      </a-table>
      <div class="table-pagination">
        <a-pagination
          v-model:current="pageState.current"
          v-model:page-size="pageState.pageSize"
          :total="rows.length"
          size="small"
          show-size-changer
          :page-size-options="['10', '20', '50', '100']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>
  </div>
</template>

<script>
export default { name: 'ArrivalTrackingView' }
</script>

<script setup>
import { computed, h, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message, Tooltip } from 'ant-design-vue'
import { QuestionCircleOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons-vue'
import { useTabs } from '@/composables/useTabs'
import ListPeriodStatsPanel from '@/components/ListPeriodStatsPanel.vue'
import { formatQty } from '@/utils/numberFormat'
import { saveArrivalRequisitionPrefill } from '@/utils/arrivalRequisitionPrefill'
import {
  ARRIVAL_SO_DEMO_NO,
  ARRIVED_RANGE_OPTIONS,
  DEFAULT_ARRIVED_RANGE_DAYS,
  buildNestedAdjacentRowSpans,
  getArrivalTrackingSummary,
  getSalesOrderArrivalSummary,
  listArrivedArrivalTrackingRows,
  listExpectedArrivalTrackingRows,
  listSalesOrderArrivalTrackingRows,
} from '@/utils/arrivalTracking'
import { keyPartArrivalState } from '@/store/keyPartArrivalStore'
import { purchaseOrderState } from '@/store/purchaseOrderStore'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()

const TAB_KEYS = new Set(['arrived', 'expected', 'by-sales-order'])
const initialTab = String(route.query.tab || '').trim()
const activeTab = ref(TAB_KEYS.has(initialTab) ? initialTab : 'arrived')
const refreshTick = ref(0)
const arrivedRangeOptions = ARRIVED_RANGE_OPTIONS
const demoSalesOrderNo = ARRIVAL_SO_DEMO_NO
const filters = reactive({
  supplier: '',
  docNo: '',
  itemInfo: '',
  warehouse: '',
  inboundStatus: undefined,
  qcStatus: undefined,
  qcResult: undefined,
  status: undefined,
  overdueOnly: false,
  rangeDays: DEFAULT_ARRIVED_RANGE_DAYS,
  // 默认空：未完成采购关联的销售订单全量；填单号再收窄
  salesOrderNo: '',
})

/** 三 Tab 共用一套配置；渲染时再按当前 Tab 过滤专属字段，避免空槽位撑高 field-count */
const filterFieldDefs = [
  { key: 'rangeDays', label: '到货时段', clearTo: DEFAULT_ARRIVED_RANGE_DAYS },
  { key: 'salesOrderNo', label: '销售订单号', clearTo: '' },
  { key: 'supplier', label: '供应商', clearTo: '' },
  { key: 'docNo', label: '单号', clearTo: '' },
  { key: 'itemInfo', label: '物料信息', clearTo: '' },
  { key: 'warehouse', label: '收货仓库', clearTo: '' },
  { key: 'inboundStatus', label: '入库状态', clearTo: undefined },
  { key: 'qcStatus', label: '质检状态', clearTo: undefined },
  { key: 'qcResult', label: '质检结果', clearTo: undefined },
  { key: 'status', label: '到货状态', clearTo: undefined },
  { key: 'overdueOnly', label: '仅逾期', clearTo: false },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('arrival-tracking-filter-v1', filterFieldDefs, { filters })

/** 当前 Tab 实际应渲染的条件 key（配置可见 ∩ Tab 可用） */
const tabVisibleFilterKeys = computed(() =>
  visibleFilterKeys.value.filter((key) => {
    if (key === 'rangeDays') return activeTab.value === 'arrived'
    if (key === 'salesOrderNo') return activeTab.value === 'by-sales-order'
    if (key === 'status' || key === 'overdueOnly') return activeTab.value === 'expected'
    return true
  }),
)
const tabVisibleFilterCount = computed(() => tabVisibleFilterKeys.value.length)

const applied = reactive({ ...filters })

const pageState = reactive({
  current: 1,
  pageSize: 10,
})

const expectedStatusOptions = [
  { label: '已逾期', value: '已逾期' },
  { label: '今日到期', value: '今日到期' },
  { label: '待到货', value: '待到货' },
]

const inboundStatusOptions = [
  { label: '待入库', value: '待入库' },
  { label: '部分入库', value: '部分入库' },
  { label: '已入库', value: '已入库' },
]

const qcStatusOptions = [
  { label: '未质检', value: '未质检' },
  { label: '质检中', value: '质检中' },
  { label: '已完成', value: '已完成' },
]

const qcResultOptions = [
  { label: '允收', value: '允收' },
  { label: '让步接收', value: '让步接收' },
  { label: '检验中', value: '检验中' },
  { label: '拒收', value: '拒收' },
]

function filterSelectOption(input, option) {
  return String(option?.label || '')
    .toLowerCase()
    .includes(String(input || '').toLowerCase())
}

const arrivedRangeLabel = computed(() => {
  const hit = ARRIVED_RANGE_OPTIONS.find((o) => o.value === applied.rangeDays)
  return hit?.label || `近${applied.rangeDays}天`
})

const summary = computed(() => {
  void refreshTick.value
  void keyPartArrivalState.messages
  void purchaseOrderState.orders
  return getArrivalTrackingSummary({ rangeDays: applied.rangeDays })
})

const bySalesOrderRows = computed(() => {
  void refreshTick.value
  void purchaseOrderState.orders
  return listSalesOrderArrivalTrackingRows(applied)
})

const salesOrderSummary = computed(() => getSalesOrderArrivalSummary(bySalesOrderRows.value))

const statsPanelTitle = computed(() =>
  activeTab.value === 'by-sales-order' ? '销售订单采购概览' : '到货概览',
)

const statsPanelTip = computed(() =>
  activeTab.value === 'by-sales-order'
    ? applied.salesOrderNo
      ? `销售订单 ${applied.salesOrderNo} 关联采购汇总（随列表筛选联动）`
      : '未完成采购单关联销售订单全量汇总（随列表筛选联动；可填销售订单号收窄）'
    : '仅关键件；已到货按近7/15/30天查看',
)

const statsCards = computed(() => {
  // 按销售订单：统计关联采购单/供应商/物料与到货进度
  if (activeTab.value === 'by-sales-order') {
    const s = salesOrderSummary.value
    return [
      {
        key: 'so-po',
        title: '采购订单',
        value: String(s.purchaseOrderCount),
        tip: '当前销售订单关联的采购订单张数（去重）。',
        iconClass: 'icon-shop',
      },
      {
        key: 'so-supplier',
        title: '供应商',
        value: String(s.supplierCount),
        tip: '关联采购单涉及的供应商家数（去重）。',
        iconClass: 'icon-shop',
      },
      {
        key: 'so-lines',
        title: '物料行',
        value: String(s.materialLineCount),
        tip: '关联采购明细行数（当前列表行数）。',
        iconClass: 'icon-screen',
      },
      {
        key: 'so-pending',
        title: '待入行',
        value: String(s.pendingInboundCount),
        tip: '仍有待入数量的物料行数。',
        iconClass: 'icon-screen',
      },
      {
        key: 'so-overdue',
        title: '已逾期',
        value: String(s.overdueCount),
        tip: '待入行中，预计到货日早于今天的行数。',
        iconClass: 'icon-screen',
      },
      {
        key: 'so-qc',
        title: '质检异常',
        value: String(s.abnormalQcCount),
        tip: '质检结果含让步接收 / 拒收 / 不通过的行数。',
        iconClass: 'icon-shop',
      },
    ]
  }

  const s = summary.value
  return [
    {
      key: 'arrived',
      title: `已到货（${arrivedRangeLabel.value}）`,
      value: String(s.arrivedCount),
      tip: `所选时段（${arrivedRangeLabel.value}）内，关键件入库确认的条数；随筛选区「到货时段」切换。`,
      iconClass: 'icon-shop',
    },
    {
      key: 'todayArrived',
      title: '今日到货',
      value: String(s.todayArrivedCount),
      tip: '今天已入库确认的关键件条数，不随「到货时段」切换变化。',
      iconClass: 'icon-shop',
    },
    {
      key: 'expected',
      title: '预计待到',
      value: String(s.expectedCount),
      tip: '未关闭采购单中，关键件且仍有待入数量的明细行数。',
      iconClass: 'icon-screen',
    },
    {
      key: 'overdue',
      title: '已逾期',
      value: String(s.overdueCount),
      tip: '预计待到中，约定交货日早于今天、仍未到齐的行数。',
      iconClass: 'icon-screen',
    },
    {
      key: 'dueToday',
      title: '今日到期',
      value: String(s.dueTodayCount),
      tip: '预计待到中，约定交货日为今天、仍未到齐的行数。',
      iconClass: 'icon-shop',
    },
  ]
})

const bySalesOrderTabLabel = computed(() => {
  return `按销售订单 (${bySalesOrderRows.value.length})`
})

const rows = computed(() => {
  void refreshTick.value
  void keyPartArrivalState.messages
  void purchaseOrderState.orders
  if (activeTab.value === 'arrived') {
    return listArrivedArrivalTrackingRows(applied)
  }
  if (activeTab.value === 'by-sales-order') {
    return bySalesOrderRows.value
  }
  return listExpectedArrivalTrackingRows(applied)
})

const pagedRows = computed(() => {
  const list = rows.value
  const start = (pageState.current - 1) * pageState.pageSize
  return list.slice(start, start + pageState.pageSize)
})

const emptyText = computed(() => {
  if (activeTab.value === 'arrived') return `近${applied.rangeDays}天暂无关键件到货记录`
  if (activeTab.value === 'by-sales-order') {
    if (!applied.salesOrderNo) {
      return '暂无未完成采购单关联的销售订单物料'
    }
    return `未找到与「${applied.salesOrderNo}」关联的采购物料`
  }
  return '暂无预计到货的关键件'
})

/**
 * 关键件已到货 / 预计到货共用列（销售单/供应商/采购单号相邻合并）
 * 预计到货：数量=待入，时间列展示约定交货日；入库单号多为空
 */
const keyPartTrackBaseColumns = [
  { title: '序号', key: 'index', width: 56, fixed: 'left' },
  { title: '状态', key: 'status', width: 100, fixed: 'left' },
  {
    title: '销售单号',
    key: 'salesOrderNo',
    dataIndex: 'salesOrderNo',
    width: 140,
    ellipsis: true,
  },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 140, ellipsis: true },
  { title: '采购单号', key: 'orderNo', dataIndex: 'orderNo', width: 150, ellipsis: true },
  { title: '关键件', key: 'item', width: 220 },
  { title: '到货数量', key: 'qty', width: 110, align: 'right' },
  { title: '到货时间', key: 'timeCol', dataIndex: 'timeCol', width: 170 },
  { title: '库存数量', key: 'stockQty', width: 110, align: 'right' },
  { title: '收货仓库', dataIndex: 'warehouse', width: 100, ellipsis: true },
  { title: '入库状态', key: 'inboundStatus', dataIndex: 'inboundStatus', width: 100 },
  { title: '入库单号', key: 'doc', width: 160 },
  { title: '质检状态', key: 'qcStatus', dataIndex: 'qcStatus', width: 100 },
  { title: '质检结果', key: 'qcResult', dataIndex: 'qcResult', width: 100, ellipsis: true },
  { title: '采购员', dataIndex: 'purchaser', width: 90 },
  { title: '采购日期', dataIndex: 'purchaseDate', width: 150 },
]

/** 按销售订单列表列（销售单/供应商/采购单号支持相邻合并） */
const bySalesOrderBaseColumns = [
  { title: '序号', key: 'index', width: 56, fixed: 'left' },
  { title: '状态', key: 'status', width: 100, fixed: 'left' },
  {
    title: '销售单号',
    key: 'salesOrderNo',
    dataIndex: 'salesOrderNo',
    width: 140,
    ellipsis: true,
  },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 140, ellipsis: true },
  { title: '采购单号', key: 'orderNo', dataIndex: 'orderNo', width: 150, ellipsis: true },
  { title: '物料名称', key: 'itemName', dataIndex: 'itemName', width: 160, ellipsis: true },
  { title: '物料编码', key: 'itemCode', dataIndex: 'itemCode', width: 130, ellipsis: true },
  {
    title: () =>
      h('span', { class: 'progress-th' }, [
        '进度',
        h(
          Tooltip,
          { title: '已入/待入/采购' },
          {
            default: () =>
              h(QuestionCircleOutlined, { class: 'progress-th-tip', style: { marginLeft: '4px' } }),
          },
        ),
      ]),
    key: 'progress',
    width: 140,
    align: 'right',
  },
  { title: '预计到货日期', dataIndex: 'expectedDate', width: 120 },
  { title: '入库状态', key: 'inboundStatus', dataIndex: 'inboundStatus', width: 100 },
  { title: '质检状态', key: 'qcStatus', dataIndex: 'qcStatus', width: 100 },
  { title: '质检结果', key: 'qcResult', dataIndex: 'qcResult', width: 100, ellipsis: true },
  { title: '收货仓库', dataIndex: 'warehouse', width: 100, ellipsis: true },
  { title: '库存数量', key: 'stockQty', width: 110, align: 'right' },
  { title: '采购员', dataIndex: 'purchaser', width: 90 },
  { title: '采购日期', dataIndex: 'purchaseDate', width: 150 },
]

/** 销售单 / 供应商 / 采购单号：已到货与按销售订单共用相邻合并 */
const SO_MERGE_KEYS = ['salesOrderNo', 'supplier', 'orderNo']

const soPageRowSpans = computed(() =>
  buildNestedAdjacentRowSpans(pagedRows.value, SO_MERGE_KEYS),
)

/** 给指定列集挂上合并单元格 */
function withMergeColumns(baseCols) {
  return baseCols.map((col) => {
    if (!SO_MERGE_KEYS.includes(col.key)) return col
    return {
      ...col,
      customCell: (_record, index) => ({
        rowSpan: soPageRowSpans.value[col.key]?.[index] ?? 1,
        style: { verticalAlign: 'middle' },
      }),
    }
  })
}

/** 已到货 / 预计到货：时间列表头随 Tab 区分；仅已到货加「去领料」（按采购单合并） */
const keyPartTrackColumns = computed(() => {
  let cols = withMergeColumns(keyPartTrackBaseColumns).map((col) => {
    if (col.key !== 'timeCol') return col
    return {
      ...col,
      title: activeTab.value === 'expected' ? '预计到货日' : '到货时间',
    }
  })
  if (activeTab.value === 'arrived') {
    cols = [
      ...cols,
      {
        title: '操作',
        key: 'actions',
        fixed: 'right',
        width: 100,
        // 与采购单号同跨度：一单一按钮
        customCell: (_record, index) => ({
          rowSpan: soPageRowSpans.value.orderNo?.[index] ?? 1,
          style: { verticalAlign: 'middle' },
        }),
      },
    ]
  }
  return cols
})

/** 按销售订单：末列「去领料」，与采购单号同跨度合并 */
const bySalesOrderColumns = computed(() => [
  ...withMergeColumns(bySalesOrderBaseColumns),
  {
    title: '操作',
    key: 'actions',
    fixed: 'right',
    width: 100,
    customCell: (_record, index) => ({
      rowSpan: soPageRowSpans.value.orderNo?.[index] ?? 1,
      style: { verticalAlign: 'middle' },
    }),
  },
])

const columns = computed(() => {
  if (activeTab.value === 'by-sales-order') return bySalesOrderColumns.value
  // 关键件已到货、预计到货同一套列（仅已到货带去领料）
  return keyPartTrackColumns.value
})

const tableScrollX = computed(() => columns.value.reduce((sum, col) => sum + (col.width || 100), 0))

/** 采购订单状态标签色 */
function poStatusColor(status) {
  const s = String(status || '')
  if (s === '进行中') return 'processing'
  if (s === '已完成') return 'success'
  if (s === '已拒绝' || s === '已作废') return 'error'
  if (s === '待审核' || s === '待提交') return 'warning'
  return 'default'
}

/** 入库状态标签色（对齐采购状态 Tag 风格） */
function inboundStatusColor(status) {
  const s = String(status || '')
  if (s === '已入库') return 'success'
  if (s === '部分入库') return 'processing'
  if (s === '待入库') return 'warning'
  return 'default'
}

/** 质检状态标签色 */
function qcStatusColor(status) {
  const s = String(status || '')
  if (s === '已完成' || s === '质检通过') return 'success'
  if (s === '质检中') return 'processing'
  if (s === '未质检') return 'warning'
  if (s === '质检不通过') return 'error'
  return 'default'
}

watch(activeTab, (tab) => {
  pageState.current = 1
  // 同步 URL，便于工作台/外链定位
  const nextQuery = { ...route.query, tab }
  if (tab === 'by-sales-order') {
    if (applied.salesOrderNo) nextQuery.salesOrderNo = applied.salesOrderNo
    else delete nextQuery.salesOrderNo
  }
  router.replace({ query: nextQuery }).catch(() => {})
})

function applyFiltersFromRouteQuery() {
  const tab = String(route.query.tab || '').trim()
  if (TAB_KEYS.has(tab)) activeTab.value = tab

  const docNo = String(route.query.docNo || '').trim()
  const itemInfo = String(route.query.itemInfo || route.query.itemCode || route.query.itemName || '').trim()
  const supplier = String(route.query.supplier || '').trim()
  const salesOrderNo = String(route.query.salesOrderNo || '').trim()
  if (!docNo && !itemInfo && !supplier && !salesOrderNo) return

  if (docNo) filters.docNo = docNo
  if (itemInfo) filters.itemInfo = itemInfo
  if (supplier) filters.supplier = supplier
  if (salesOrderNo) filters.salesOrderNo = salesOrderNo
  Object.assign(applied, { ...filters })
  pageState.current = 1
}

watch(
  () => [
    route.query.tab,
    route.query.docNo,
    route.query.itemInfo,
    route.query.itemCode,
    route.query.itemName,
    route.query.supplier,
    route.query.salesOrderNo,
  ],
  () => applyFiltersFromRouteQuery(),
  { immediate: true },
)

function rowIndex(index) {
  return (pageState.current - 1) * pageState.pageSize + index + 1
}

function handleSearch() {
  Object.assign(applied, { ...filters })
  pageState.current = 1
  // 按销售订单：有单号写入 URL，清空则去掉参数（全量未完成）
  if (activeTab.value === 'by-sales-order') {
    const so = String(applied.salesOrderNo || '').trim()
    const nextQuery = { ...route.query, tab: 'by-sales-order' }
    if (so) nextQuery.salesOrderNo = so
    else delete nextQuery.salesOrderNo
    router.replace({ query: nextQuery }).catch(() => {})
  }
}

function onRangeDaysChange() {
  applied.rangeDays = filters.rangeDays
  pageState.current = 1
}

function handleReset() {
  filters.supplier = ''
  filters.docNo = ''
  filters.itemInfo = ''
  filters.warehouse = ''
  filters.inboundStatus = undefined
  filters.qcStatus = undefined
  filters.qcResult = undefined
  filters.status = undefined
  filters.overdueOnly = false
  filters.rangeDays = DEFAULT_ARRIVED_RANGE_DAYS
  filters.salesOrderNo = ''
  // 清空不走校验，直接应用
  Object.assign(applied, { ...filters })
  pageState.current = 1
}

function handleRefresh() {
  refreshTick.value += 1
  message.success('已刷新')
}

function goInbound(record) {
  if (record?.inboundOrderId) {
    const path = `/inventory/inbound/${record.inboundOrderId}`
    openTab(path, `入库单 ${record.docNo || ''}`)
    router.push(path)
    return
  }
  if (record?.docNo) {
    openTab('/inventory/inbound', '入库管理')
    router.push({ path: '/inventory/inbound', query: { docNo: record.docNo } })
    return
  }
  message.warning('未找到入库单')
}

function goPurchaseOrder(record) {
  const orderNo =
    record?.trackType === 'arrived' ? record.orderNo : record.docNo || record.orderNo
  if (record?.orderId) {
    const path = `/procurement/purchase-orders/${record.orderId}`
    openTab(path, `采购订单 ${orderNo || ''}`)
    router.push(path)
    return
  }
  if (orderNo) {
    openTab('/procurement/purchase-orders', '采购订单')
    router.push({ path: '/procurement/purchase-orders', query: { orderNo } })
    return
  }
  message.warning('未找到采购单')
}

/** 已到货点入库单；预计到货 / 按销售订单点采购订单 */
function goDoc(record) {
  if (record?.trackType === 'arrived') {
    goInbound(record)
    return
  }
  goPurchaseOrder(record)
}

/** 从已到货行跳到「按销售订单」并带上单号 */
function goBySalesOrder(salesOrderNo) {
  const so = String(salesOrderNo || '').trim()
  if (!so) return
  activeTab.value = 'by-sales-order'
  filters.salesOrderNo = so
  Object.assign(applied, { ...filters, salesOrderNo: so })
  pageState.current = 1
  router
    .replace({
      query: {
        ...route.query,
        tab: 'by-sales-order',
        salesOrderNo: so,
      },
    })
    .catch(() => {})
}

/**
 * 按采购单去领料：带入「当前列表」中该采购单下全部展示行（同物料合并数量）
 * 已到货：qty=到货数量；按销售订单：qty 优先已入，否则待入/采购量（作到货侧可领量）
 * 领料数量规则在申请页按建议用量 vs 到货/库存计算
 */
function goRequisitionForPurchaseOrder(record) {
  const orderNo = String(record?.orderNo || '').trim()
  if (!orderNo) {
    message.warning('无采购单号，无法按单带入领料')
    return
  }
  const poRows = rows.value.filter((r) => String(r.orderNo || '').trim() === orderNo)
  const byCode = new Map()
  poRows.forEach((r) => {
    const code = String(r.itemCode || '').trim()
    if (!code) return
    // 按销售订单行：可领量取已入；无已入则用当前 qty（待入/采购展示量）
    const received = Number(r.receivedQty)
    const arrivalQty =
      r.trackType === 'by-sales-order'
        ? Number.isFinite(received) && received > 0
          ? received
          : Number(r.qty) || 0
        : Number(r.qty) || 0
    const stockQty = Number(r.stockQty) || 0
    const prev = byCode.get(code)
    if (prev) {
      prev.qty += arrivalQty
      // 库存为仓内现存量，取较大值避免重复累加失真
      prev.stockQty = Math.max(prev.stockQty, stockQty)
      if (!prev.warehouse && r.warehouse) prev.warehouse = r.warehouse
      return
    }
    byCode.set(code, {
      itemCode: code,
      itemName: r.itemName || '',
      specModel: r.specModel || '',
      unit: r.unit || '件',
      qty: arrivalQty,
      stockQty,
      warehouse: r.warehouse || '原料仓',
      purchaseOrderNo: orderNo,
    })
  })
  const parts = [...byCode.values()].filter((p) => Number(p.qty) > 0)
  if (!parts.length) {
    message.warning('该采购单下当前列表无可带入的物料数量')
    return
  }
  saveArrivalRequisitionPrefill(parts)
  const path = '/production/material-requisition/create'
  openTab(path, '申请领料')
  router.push({
    path,
    query: { fromArrival: '1', purchaseOrderNo: orderNo },
  })
}
</script>

<style scoped lang="less">
.arrival-tracking-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
  box-sizing: border-box;
}

.key-part-tag {
  margin-left: 6px;
  font-size: 11px;
  line-height: 18px;
  padding: 0 4px;
}

.arrival-tabs-wrap {
  margin-bottom: 8px;
  padding: 8px 12px;
  background: #fff;
  border: 1px solid var(--divider, #e5e6eb);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.arrival-track-tabs.detail-tabs.detail-tabs-pill {
  :deep(.ant-tabs-nav) {
    margin-bottom: 0;
  }

  :deep(.ant-tabs-nav .ant-tabs-nav-list) {
    padding: 5px;
    gap: 6px;
  }

  :deep(.ant-tabs-tab) {
    padding: 8px 16px !important;
    font-size: 14px;
    font-weight: 600;
  }

  :deep(.ant-tabs-tab-active) {
    box-shadow: 0 1px 4px rgba(22, 119, 255, 0.25);
  }

  /* 右侧刷新与胶囊 Tab 垂直居中 */
  :deep(.ant-tabs-extra-content) {
    display: flex;
    align-items: center;
  }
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

.horizontal-form {
  width: 100%;
  :deep(.ant-form-item) {
    width: 100%;
    margin-bottom: 0;
  }
}

.filter-actions-item {
  :deep(.ant-form-item-control) {
    display: flex;
    justify-content: flex-end;
  }
}

.item-cell {
  line-height: 1.35;
}
.item-name {
  font-weight: 500;
}
.item-meta {
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}

.progress-th {
  display: inline-flex;
  align-items: center;
}

.progress-th-tip {
  color: rgba(0, 0, 0, 0.45);
  cursor: help;
  font-size: 12px;
}
</style>
