<template>
  <div class="eq-page">
    <div class="page-hint">
      <InfoCircleOutlined />
      <span>
        仓库现存量来自库存模块（备件申领确认出库后已扣减）；「已申领出库」为申领关联出库已确认量；「维修登记消耗」来自维修完工填写，
        <b>不扣库存</b>。
      </span>
    </div>

    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar :field-count="1" @search="handleSearch" @reset="handleReset">
          <ListFilterFields :keys="['keyword']">
            <template #keyword>
              <a-form-item label="关键字">
                <a-input
                  v-model:value="filters.keyword"
                  allow-clear
                  size="small"
                  placeholder="备件编码/名称/规格/维修单号"
                  style="width: 260px"
                />
              </a-form-item>
            </template>
          </ListFilterFields>
        </ListFilterBar>
      </a-form>
    </div>

    <a-tabs v-model:active-key="activeTab" size="small" class="list-status-tabs">
      <a-tab-pane key="summary" tab="备件库存与消耗汇总" />
      <a-tab-pane key="repair" tab="维修消耗明细" />
    </a-tabs>

    <div class="table-card">
      <a-table
        v-if="activeTab === 'summary'"
        :columns="summaryColumns"
        :data-source="summaryList"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 20, size: 'small', showTotal: (t) => `共 ${t} 条` }"
        :scroll="{ x: 1400 }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'code'">
            <a class="link-code" @click.prevent="openSpareDetail(record)">{{
              record.code || '—'
            }}</a>
          </template>
          <template v-else-if="column.key === 'warehouseStockQty'">
            <a
              class="link-code"
              @click.prevent="openStockDetail(record)"
              title="跳转库存明细"
            >
              {{ displayQty(record.warehouseStockQty) }}
            </a>
          </template>
          <template v-else-if="column.key === 'warehouseStockTotal'">
            {{ displayQty(record.warehouseStockTotal) }}
          </template>
          <template v-else-if="column.key === 'confirmedOutboundQty'">
            {{ displayQty(record.confirmedOutboundQty) }}
          </template>
          <template v-else-if="column.key === 'approvedPendingOutboundQty'">
            {{ displayQty(record.approvedPendingOutboundQty) }}
          </template>
          <template v-else-if="column.key === 'repairConsumedQty'">
            <a
              v-if="record.repairConsumedQty > 0"
              class="link-code"
              @click.prevent="filterRepairByPart(record)"
            >
              {{ displayQty(record.repairConsumedQty) }}
            </a>
            <template v-else>{{ displayQty(record.repairConsumedQty) }}</template>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="openSpareDetail(record)">备件详情</a-button>
              <a-button type="link" size="small" @click="openStockDetail(record)">库存明细</a-button>
            </a-space>
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>

      <a-table
        v-else
        :columns="repairColumns"
        :data-source="repairList"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 20, size: 'small', showTotal: (t) => `共 ${t} 条` }"
        :scroll="{ x: 1300 }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'repairNo'">
            <a class="link-code" @click.prevent="openRepairDetail(record)">{{
              record.repairNo || '—'
            }}</a>
          </template>
          <template v-else-if="column.key === 'itemCode'">
            <a
              v-if="record.sparePartId"
              class="link-code"
              @click.prevent="openSpareById(record.sparePartId)"
            >
              {{ record.itemCode || '—' }}
            </a>
            <template v-else>{{ record.itemCode || '—' }}</template>
          </template>
          <template v-else-if="column.key === 'qty'">
            {{ record.qty == null ? '—' : displayQty(record.qty) }}
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>
    </div>
  </div>
</template>

<script>
export default { name: 'EquipmentSpareConsumptionView' }
</script>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { InfoCircleOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import { useTabs } from '@/composables/useTabs'
import {
  listRepairSpareConsumptionLines,
  listSpareConsumptionSummary,
} from '@/store/equipmentSpareConsumption'
import { equipmentSparePartState } from '@/store/equipmentSparePartStore'
import { equipmentState } from '@/store/equipmentStore'
import { spareRequisitionState } from '@/store/spareRequisitionStore'
import { stockState } from '@/store/stockStore'

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()

const activeTab = ref('summary')
const filters = reactive({ keyword: '' })
const applied = ref({ keyword: '' })
const repairPartFilter = ref('')

watch(
  () => route.query.keyword,
  (kw) => {
    if (kw == null || kw === '') return
    filters.keyword = String(kw)
    applied.value = { keyword: String(kw) }
  },
  { immediate: true },
)

const summaryColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '备件编码', key: 'code', width: 120, fixed: 'left' },
  { title: '备件名称', dataIndex: 'name', width: 140 },
  { title: '规格型号', dataIndex: 'spec', width: 120, ellipsis: true },
  { title: '单位', dataIndex: 'unit', width: 64 },
  { title: '默认仓库', dataIndex: 'defaultWarehouseName', width: 110 },
  {
    title: '仓库现存量',
    key: 'warehouseStockQty',
    width: 110,
    align: 'right',
  },
  {
    title: '各仓合计',
    key: 'warehouseStockTotal',
    width: 100,
    align: 'right',
  },
  {
    title: '已申领出库',
    key: 'confirmedOutboundQty',
    width: 110,
    align: 'right',
  },
  {
    title: '申领待出库',
    key: 'approvedPendingOutboundQty',
    width: 110,
    align: 'right',
  },
  {
    title: '维修登记消耗',
    key: 'repairConsumedQty',
    width: 120,
    align: 'right',
  },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

const repairColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '维修单号', key: 'repairNo', width: 150, fixed: 'left' },
  { title: '设备编码', dataIndex: 'deviceCode', width: 120 },
  { title: '设备名称', dataIndex: 'deviceName', width: 140, ellipsis: true },
  { title: '工单状态', dataIndex: 'repairStatus', width: 100 },
  { title: '维修人', dataIndex: 'handler', width: 100 },
  { title: '备件编码', key: 'itemCode', width: 120 },
  { title: '备件名称', dataIndex: 'itemName', width: 160, ellipsis: true },
  { title: '消耗数量', key: 'qty', width: 100, align: 'right' },
  { title: '单位', dataIndex: 'unit', width: 64 },
  { title: '完工时间', dataIndex: 'finishedAt', width: 160 },
  { title: '来源', dataIndex: 'source', width: 120 },
]

const summaryList = computed(() => {
  void equipmentSparePartState.parts.length
  void stockState.records.length
  void spareRequisitionState.items?.length
  void equipmentState.repairOrders?.length
  return listSpareConsumptionSummary({ keyword: applied.value.keyword })
})

const repairList = computed(() => {
  void equipmentState.repairOrders?.length
  void equipmentSparePartState.parts.length
  return listRepairSpareConsumptionLines({
    keyword: applied.value.keyword,
    sparePartId: repairPartFilter.value || undefined,
  })
})

function displayQty(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '—'
  return String(v)
}

function cell(record, column) {
  const v = record[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

function handleSearch() {
  applied.value = { keyword: filters.keyword }
  repairPartFilter.value = ''
}

function handleReset() {
  filters.keyword = ''
  applied.value = { keyword: '' }
  repairPartFilter.value = ''
}

function openSpareDetail(record) {
  if (!record?.id) return
  const path = `/equipment/spare-parts/${record.id}`
  openTab(path, `备件 ${record.code || ''}`.trim())
  router.push(path)
}

function openSpareById(id) {
  if (!id) return
  const path = `/equipment/spare-parts/${id}`
  openTab(path, '备件详情')
  router.push(path)
}

function openStockDetail(record) {
  const code = record?.code || ''
  const path = code
    ? `/inventory/stock-detail?itemCode=${encodeURIComponent(code)}`
    : '/inventory/stock-detail'
  openTab(path, '库存明细')
  router.push(path)
}

function openRepairDetail(record) {
  if (!record?.repairId) return
  const path = `/equipment/repair-orders/${record.repairId}`
  openTab(path, `维修 ${record.repairNo || ''}`.trim())
  router.push(path)
}

function filterRepairByPart(record) {
  repairPartFilter.value = record.id || ''
  filters.keyword = record.code || record.name || ''
  applied.value = { keyword: '' }
  activeTab.value = 'repair'
}
</script>

<style lang="less" scoped>
.eq-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.page-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  background: #e6f4ff;
  border: 1px solid #91caff;
  border-radius: 8px;
  color: #1677ff;
  font-size: 13px;
  line-height: 1.5;

  .anticon {
    margin-top: 2px;
  }

  b {
    font-weight: 600;
  }
}

.filter-card,
.table-card {
  background: #fff;
  border-radius: 8px;
  padding: 8px 12px;
}

.filter-form {
  width: 100%;
}

.list-status-tabs {
  background: #fff;
  border-radius: 8px;
  padding: 0 12px;
}

.link-code {
  color: #1677ff;
  cursor: pointer;
}
</style>
