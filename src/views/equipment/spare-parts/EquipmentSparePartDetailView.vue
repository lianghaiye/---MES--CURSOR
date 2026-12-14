<template>
  <div class="eq-spare-detail-page">
    <a-spin :spinning="loading">
      <a-empty v-if="!loading && !record" description="备件不存在或已删除" />
      <template v-else-if="record">
        <div class="detail-sticky-bar">
          <div class="page-header">
            <div class="header-left">
              <a-button type="text" size="small" @click="handleBack">
                <ArrowLeftOutlined />
              </a-button>
              <span class="order-no">{{ record.code || '—' }}</span>
              <span v-if="record.name" class="spare-name">{{ record.name }}</span>
              <a-tag :color="record.status === '启用' ? 'success' : 'default'">
                {{ record.status || '—' }}
              </a-tag>
            </div>
            <a-space :size="8">
              <a-button size="small" @click="goStockDetail">查看库存明细</a-button>
              <a-button size="small" @click="goConsumption">备件消耗情况</a-button>
              <a-button type="primary" size="small" @click="handleEdit">编辑</a-button>
              <a-button size="small" @click="handleBack">返回列表</a-button>
            </a-space>
          </div>
          <div class="detail-tabs-wrap">
            <a-tabs
              v-model:active-key="activeTab"
              class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
            >
              <a-tab-pane key="basic" tab="基本信息" />
              <a-tab-pane key="operationLog" :tab="`操作日志 (${operationLogCount})`" />
            </a-tabs>
          </div>
        </div>

        <div class="tab-body">
          <div v-show="activeTab === 'basic'">
            <DetailSectionCard title="基本信息">
              <DetailInfoGrid :meta-items="metaItems" :fields="basicFields" flush />
            </DetailSectionCard>

            <DetailSectionCard title="采购">
              <DetailInfoGrid :fields="purchaseFields" flush />
              <a-table
                class="detail-sub-table"
                :columns="supplierColumns"
                :data-source="purchaseSuppliers"
                row-key="id"
                size="small"
                bordered
                :pagination="false"
                :locale="{ emptyText: '暂无供应商' }"
              >
                <template #bodyCell="{ column, record: row }">
                  <template v-if="column.key === 'unitPriceInclTax'">
                    {{ displayMoney(calcPurchasePriceInclTax(row.unitPriceExTax, record.inputTaxRate)) }}
                  </template>
                  <template v-else>
                    {{ display(row[column.dataIndex] ?? row[column.key]) }}
                  </template>
                </template>
              </a-table>
            </DetailSectionCard>

            <DetailSectionCard title="库存信息">
              <DetailInfoGrid :fields="stockFields" flush />
            </DetailSectionCard>

            <DetailSectionCard title="预警信息">
              <DetailInfoGrid :fields="alertFields" flush />
            </DetailSectionCard>
          </div>
          <DetailOperationLogTab
            v-if="activeTab === 'operationLog'"
            :record="record"
            doc-label="备件台账"
          />
        </div>
      </template>
    </a-spin>
  </div>
</template>

<script>
export default { name: 'EquipmentSparePartDetailView' }
</script>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import DetailOperationLogTab from '@/components/DetailOperationLogTab.vue'
import { ensureDocumentOperationLogs } from '@/utils/documentOperationLog'
import DetailInfoGrid from '@/views/product-process/components/DetailInfoGrid.vue'
import { openCreateTab } from '@/utils/openCreateTab'
import { useTabs } from '@/composables/useTabs'
import { getEquipmentSparePartById } from '@/store/equipmentSparePartStore'
import {
  getWarehouseStockQty,
  getWarehouseStockTotalByItemCode,
  listSpareConsumptionSummary,
} from '@/store/equipmentSpareConsumption'
import { SPARE_DEFAULT_WAREHOUSE } from '@/mock/spareRequisitionSeed'
import { stockState } from '@/store/stockStore'
import { calcPurchasePriceInclTax } from '@/utils/purchaseSuppliers'

const LIST_PATH = '/equipment/spare-parts'
const route = useRoute()
const router = useRouter()
const { openTab, closeTab } = useTabs()

const loading = ref(false)
const record = ref(null)
const activeTab = ref('basic')
const operationLogCount = computed(
  () => ensureDocumentOperationLogs(record.value, { docLabel: '备件台账' }).length,
)

const metaItems = computed(() => {
  const row = record.value
  if (!row) return []
  return [
    { key: 'creator', label: '创建人', value: display(row.creator) },
    { key: 'createdAt', label: '创建时间', value: display(row.createdAt) },
    { key: 'updater', label: '更新人', value: display(row.updater) },
    { key: 'updatedAt', label: '更新时间', value: display(row.updatedAt) },
  ]
})

const basicFields = computed(() => {
  const row = record.value
  if (!row) return []
  return [
    { key: 'code', label: '备件编码', value: display(row.code) },
    { key: 'name', label: '备件名称', value: display(row.name) },
    { key: 'category', label: '备件类型', value: display(row.category) },
    { key: 'spec', label: '规格型号', value: display(row.spec) },
    { key: 'material', label: '材质', value: display(row.material) },
    { key: 'unit', label: '单位', value: display(row.unit) },
    {
      key: 'defaultWarehouse',
      label: '默认仓库',
      value: display(row.defaultWarehouseName),
    },
    { key: 'remark', label: '备注', value: display(row.remark), fullRow: true },
  ]
})

const purchaseFields = computed(() => {
  const row = record.value
  if (!row) return []
  return [
    {
      key: 'inputTaxRate',
      label: '进项税',
      value:
        row.inputTaxRate != null && row.inputTaxRate !== ''
          ? `${row.inputTaxRate}%`
          : '—',
    },
  ]
})

const purchaseSuppliers = computed(() =>
  Array.isArray(record.value?.purchaseSuppliers) ? record.value.purchaseSuppliers : [],
)

const supplierColumns = [
  { title: '供应商', dataIndex: 'supplierName', key: 'supplierName', width: 180 },
  { title: '供应商类型', dataIndex: 'supplierType', key: 'supplierType', width: 140 },
  { title: '采购单价（不含税）', dataIndex: 'unitPriceExTax', key: 'unitPriceExTax', width: 140 },
  { title: '采购单价（含税）', key: 'unitPriceInclTax', width: 130, align: 'right' },
  { title: '币种', dataIndex: 'currency', key: 'currency', width: 100 },
  { title: '供货期(天)', dataIndex: 'leadTimeDays', key: 'leadTimeDays', width: 110 },
]

const stockFields = computed(() => {
  const row = record.value
  if (!row) return []
  void stockState.records.length
  const wh = row.defaultWarehouseName || SPARE_DEFAULT_WAREHOUSE
  const summary = listSpareConsumptionSummary({}).find((r) => r.id === row.id)
  return [
    { key: 'warehouse', label: '默认仓库', value: display(wh) },
    {
      key: 'warehouseStockQty',
      label: '仓库现存量',
      value: displayQty(getWarehouseStockQty(row.code, wh)),
    },
    {
      key: 'warehouseStockTotal',
      label: '各仓合计',
      value: displayQty(getWarehouseStockTotalByItemCode(row.code)),
    },
    {
      key: 'confirmedOutboundQty',
      label: '已申领出库',
      value: displayQty(summary?.confirmedOutboundQty ?? 0),
    },
    {
      key: 'approvedPendingOutboundQty',
      label: '申领待出库',
      value: displayQty(summary?.approvedPendingOutboundQty ?? 0),
    },
    {
      key: 'repairConsumedQty',
      label: '维修登记消耗',
      value: displayQty(summary?.repairConsumedQty ?? 0),
    },
  ]
})

const alertFields = computed(() => {
  const row = record.value
  if (!row) return []
  const enabled = !!row.stockAlertEnabled
  return [
    { key: 'stockAlertEnabled', label: '库存预警', value: enabled ? '开启' : '关闭' },
    {
      key: 'maxStockQty',
      label: '最高库存',
      value: enabled ? displayQty(row.maxStockQty) : '—',
    },
    {
      key: 'minStockQty',
      label: '最低库存',
      value: enabled
        ? displayQty(row.minStockQty != null ? row.minStockQty : row.safeQty)
        : '—',
    },
  ]
})

function goStockDetail() {
  const code = record.value?.code || ''
  const path = code
    ? `/inventory/stock-detail?itemCode=${encodeURIComponent(code)}`
    : '/inventory/stock-detail'
  openTab(path, '库存明细')
  router.push(path)
}

function goConsumption() {
  const code = record.value?.code || ''
  const path = code
    ? `/equipment/spare-consumption?keyword=${encodeURIComponent(code)}`
    : '/equipment/spare-consumption'
  openTab(path, '备件消耗情况')
  router.push(path)
}

function display(v) {
  return v != null && String(v).trim() !== '' ? String(v) : '—'
}

function displayQty(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '—'
  return String(v)
}

function displayMoney(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '—'
  return Number(v).toFixed(2)
}

function loadRecord() {
  if (route.name !== 'equipment-spare-parts-detail') return
  loading.value = true
  try {
    const id = String(route.params.id || '').trim()
    record.value = id ? getEquipmentSparePartById(id) : null
  } finally {
    loading.value = false
  }
}

function handleBack() {
  closeTab?.(route.fullPath)
  router.push(LIST_PATH)
}

function handleEdit() {
  if (!record.value?.id) return
  openCreateTab(router, openTab, {
    path: `/equipment/spare-parts/${record.value.id}/edit`,
    title: `编辑备件 ${record.value.code || record.value.name || ''}`.trim(),
  })
}

onMounted(loadRecord)
watch(
  () => [route.name, route.params.id],
  () => loadRecord(),
)
</script>

<style lang="less" scoped>
.eq-spare-detail-page {
  margin: -12px;
  padding: 12px;
  min-height: calc(var(--vh-z, 100vh) - 112px);
  background: var(--page-bg, #f0f2f5);
  box-sizing: border-box;
}

.detail-sticky-bar {
  position: sticky;
  top: 0;
  z-index: 30;
  margin-bottom: 8px;
  background: var(--page-bg, #f0f2f5);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 48px;
  padding: 8px 16px;
  box-sizing: border-box;
  background: #fff;
  border-radius: 8px;
  border-bottom: 1px solid var(--divider, #e5e6eb);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.order-no {
  font-size: 16px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.88);
}

.spare-name {
  font-size: 14px;
  color: rgba(0, 0, 0, 0.65);
}

.tab-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}

.detail-sub-table {
  margin-top: 12px;
}

.detail-sticky-bar .detail-tabs-wrap {
  border: 1px solid #e5e6eb;
  border-top: none;
  border-radius: 0 0 8px 8px;
}
</style>
