<template>
  <div class="wo-material-cost-detail-page">
    <div v-if="!detail" class="detail-empty">
      <a-empty description="工单不存在或已删除" />
      <a-button size="small" @click="goBack">返回列表</a-button>
    </div>
    <div v-else-if="detail.excludedFromReconcile || detail.pendingDispatch" class="detail-empty">
      <a-empty :description="detail.excludeReason || '该工单尚未进入用料核对'" />
      <a-button size="small" @click="goBack">返回列表</a-button>
    </div>
    <template v-else>
      <div class="detail-sticky-bar">
        <div class="page-header">
          <div class="header-left">
            <a-button type="text" size="small" class="back-btn" @click="goBack">
              <ArrowLeftOutlined />
            </a-button>
            <span class="order-no">{{ detail.workOrderNo }}</span>
            <a-tag>{{ detail.orderCategory }}</a-tag>
            <a-tag
              :color="detail.reconcileStatus === RECONCILE_STATUS.DONE ? 'success' : 'warning'"
            >
              {{ detail.reconcileStatus }}
            </a-tag>
          </div>
          <a-space :size="8">
            <a-button size="small" @click="handleExport">
              <DownloadOutlined />
              导出
            </a-button>
            <a-button size="small" @click="goBack">返回列表</a-button>
          </a-space>
        </div>
      </div>

      <DetailSectionCard title="基本信息">
        <div class="basic-info-grid">
          <div class="info-item">
            <span class="info-label">工单号：</span>
            <span class="info-value">{{ display(detail.workOrderNo) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">产品：</span>
            <span class="info-value">{{ display(detail.productName) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">工单状态：</span>
            <span class="info-value">
              <a-tag>{{ display(detail.status) }}</a-tag>
            </span>
          </div>
          <div class="info-item">
            <span class="info-label">计划日期：</span>
            <span class="info-value">{{ display(detail.planDate) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">完工数：</span>
            <span class="info-value">{{ qtyText(detail.doneQty) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">物料种数：</span>
            <span class="info-value">{{ display(detail.materialSkuCount) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">计划材料金额：</span>
            <span class="info-value">{{ moneyText(detail.planAmount) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">实际材料金额：</span>
            <span class="info-value">{{ moneyText(detail.actualAmount) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">差异：</span>
            <span class="info-value">{{ moneyText(detail.diffAmount) }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">余料金额：</span>
            <span class="info-value">{{ moneyText(detail.unsettledAmount) }}</span>
          </div>
        </div>
      </DetailSectionCard>

      <DetailSectionCard :title="`用料明细（${detail.lines.length} 行）`">
        <template #actions>
          <span class="adjust-hint">
            结构件按自制完工口径展示，金额为下级零件合计，不重复计入工单合计。计划金额优先取批次金额。点击实际耗用、批次金额或实际金额后可调整，仅作用于本报表
          </span>
        </template>
        <a-table
          :columns="columns"
          :data-source="tableLines"
          row-key="__treeKey"
          size="small"
          bordered
          :pagination="false"
          :scroll="{ x: tableScrollX }"
        >
          <template #bodyCell="{ column, record, index }">
            <template v-if="column.key === 'index'">
              {{ record.__seq || index + 1 }}
            </template>
            <template v-else-if="column.key === 'itemName'">
              <span class="tree-name" :style="{ paddingLeft: `${(record.level - 1) * 16}px` }">
                <span v-if="record.level > 1" class="tree-branch">└</span>
                {{ display(record.itemName) }}
                <a-tag v-if="record.isGroup" class="kind-tag">结构件</a-tag>
                <a-tag v-if="record.amountRolledUp" class="kind-tag">下级合计</a-tag>
                <a-tag v-else-if="record.rowKind === 'extra'" class="kind-tag">BOM外</a-tag>
                <a-tag v-if="record.adjusted" color="processing">已调整</a-tag>
              </span>
            </template>
            <template v-else-if="column.key === 'consumedQty'">
              <a-input-number
                v-if="isEditing(record, 'consumedQty')"
                :ref="(el) => setEditInput(el)"
                :value="consumedValue(record)"
                size="small"
                :min="0"
                :step="0.001"
                style="width: 100%"
                @change="(val) => setConsumedDraft(record, val)"
                @blur="(e) => commitConsumed(record, e)"
                @pressEnter="(e) => commitConsumed(record, e)"
              />
              <span
                v-else-if="record.editable"
                class="editable-cell"
                @click="startEdit(record, 'consumedQty')"
              >
                {{ qtyText(record.consumedQty) }}
              </span>
              <span v-else>{{ qtyText(record.consumedQty) }}</span>
            </template>
            <template v-else-if="column.key === 'actualAmount'">
              <a-input-number
                v-if="isEditing(record, 'actualAmount')"
                :ref="(el) => setEditInput(el)"
                :value="amountValue(record)"
                size="small"
                :min="0"
                :step="0.01"
                style="width: 100%"
                @change="(val) => setAmountDraft(record, val)"
                @blur="(e) => commitAmount(record, e)"
                @pressEnter="(e) => commitAmount(record, e)"
              />
              <span
                v-else-if="record.editable"
                class="editable-cell"
                @click="startEdit(record, 'actualAmount')"
              >
                {{ moneyText(record.actualAmount) }}
              </span>
              <span v-else>{{ moneyText(record.actualAmount) }}</span>
            </template>
            <template v-else-if="column.key === 'batchAmount'">
              <a-input-number
                v-if="isEditing(record, 'batchAmount')"
                :ref="(el) => setEditInput(el)"
                :value="batchAmountValue(record)"
                size="small"
                :min="0"
                :step="0.01"
                style="width: 100%"
                @change="(val) => setBatchAmountDraft(record, val)"
                @blur="(e) => commitBatchAmount(record, e)"
                @pressEnter="(e) => commitBatchAmount(record, e)"
              />
              <span
                v-else-if="record.editable"
                class="editable-cell"
                @click="startEdit(record, 'batchAmount')"
              >
                {{ moneyText(record.batchAmount) }}
              </span>
              <span v-else>{{ moneyText(record.batchAmount) }}</span>
            </template>
            <template v-else-if="column.key === 'batchText'">
              {{ display(record.batchText) }}
            </template>
            <template v-else-if="column.key === 'lineStatus'">
              <a-tag
                v-if="record.lineStatus && record.lineStatus !== '—'"
                :color="lineStatusColor(record.lineStatus)"
              >
                {{ record.lineStatus }}
              </a-tag>
              <span v-else>—</span>
            </template>
            <template v-else-if="column.key === 'action'">
              <a-button v-if="record.adjusted" type="link" size="small" @click="restoreRow(record)">
                恢复系统值
              </a-button>
              <span v-else>—</span>
            </template>
            <template v-else-if="isAmountKey(column.key)">
              {{ moneyText(record[column.key]) }}
            </template>
            <template v-else-if="isQtyKey(column.key)">
              {{ qtyText(record[column.key]) }}
            </template>
            <template v-else>
              {{ display(record[column.key]) }}
            </template>
          </template>
        </a-table>
      </DetailSectionCard>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { ArrowLeftOutlined, DownloadOutlined } from '@ant-design/icons-vue'
import { useTabs } from '@/composables/useTabs'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import { buildExportFileName, exportRowsToExcel } from '@/utils/excelExport'
import {
  RECONCILE_STATUS,
  buildWorkOrderMaterialCostDetail,
} from '@/utils/workOrderMaterialCostReport'
import {
  workOrderMaterialCostAdjustState,
  saveMaterialCostAdjust,
  clearMaterialCostAdjust,
} from '@/store/workOrderMaterialCostAdjustStore'

defineOptions({ name: 'WorkOrderMaterialCostDetailView' })

const route = useRoute()
const router = useRouter()
const { openTab, closeTab } = useTabs()

const workOrderNo = computed(() => decodeURIComponent(String(route.params.workOrderNo || '')))

const consumedDraft = reactive({})
const amountDraft = reactive({})
const batchAmountDraft = reactive({})
const editingKey = ref('')
const editInputRef = ref(null)

const detail = computed(() => {
  void workOrderMaterialCostAdjustState.items
  return buildWorkOrderMaterialCostDetail(workOrderNo.value)
})

const tableLines = computed(() =>
  (detail.value?.lines || []).map((row, index) => ({
    ...row,
    __seq: index + 1,
  })),
)

watch(workOrderNo, () => {
  Object.keys(consumedDraft).forEach((k) => delete consumedDraft[k])
  Object.keys(amountDraft).forEach((k) => delete amountDraft[k])
  Object.keys(batchAmountDraft).forEach((k) => delete batchAmountDraft[k])
  editingKey.value = ''
})

const columns = [
  { title: '序号', key: 'index', width: 64, align: 'center' },
  { title: '层级', key: 'level', dataIndex: 'level', width: 70, align: 'right' },
  { title: '物料编码', key: 'itemCode', dataIndex: 'itemCode', width: 130 },
  { title: '物料名称', key: 'itemName', dataIndex: 'itemName', width: 220 },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120 },
  { title: '计划用量', key: 'planQty', dataIndex: 'planQty', width: 90, align: 'right' },
  { title: '已领', key: 'issuedQty', dataIndex: 'issuedQty', width: 80, align: 'right' },
  { title: '已退', key: 'returnedQty', dataIndex: 'returnedQty', width: 80, align: 'right' },
  { title: '实际耗用', key: 'consumedQty', dataIndex: 'consumedQty', width: 110, align: 'right' },
  { title: '余料', key: 'unsettledQty', dataIndex: 'unsettledQty', width: 90, align: 'right' },
  { title: '出库批次', key: 'batchText', dataIndex: 'batchText', width: 220, ellipsis: true },
  { title: '批次金额', key: 'batchAmount', dataIndex: 'batchAmount', width: 110, align: 'right' },
  { title: '计划金额', key: 'planAmount', dataIndex: 'planAmount', width: 110, align: 'right' },
  { title: '实际金额', key: 'actualAmount', dataIndex: 'actualAmount', width: 120, align: 'right' },
  { title: '行状态', key: 'lineStatus', dataIndex: 'lineStatus', width: 110 },
  { title: '操作', key: 'action', width: 110, fixed: 'right' },
]

const tableScrollX = columns.reduce((s, c) => s + (c.width || 120), 0)

function isAmountKey(key) {
  return ['planAmount', 'actualAmount', 'unsettledAmount', 'batchAmount'].includes(key)
}

function editId(record, field) {
  return `${record.__treeKey}:${field}`
}

function isEditing(record, field) {
  return record.editable && editingKey.value === editId(record, field)
}

function setEditInput(el) {
  editInputRef.value = el
}

function startEdit(record, field) {
  if (!record?.editable) return
  editingKey.value = editId(record, field)
  nextTick(() => {
    const input = editInputRef.value?.$el?.querySelector?.('input') || editInputRef.value?.focus
    if (typeof editInputRef.value?.focus === 'function') editInputRef.value.focus()
    else input?.focus?.()
  })
}

function isQtyKey(key) {
  return ['planQty', 'issuedQty', 'returnedQty', 'consumedQty', 'unsettledQty', 'level'].includes(
    key,
  )
}

function display(val) {
  return val !== undefined && val !== null && String(val).trim() !== '' ? val : '—'
}

function moneyText(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `¥${n.toFixed(2)}`
}

function qtyText(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return String(Math.round(n * 1000) / 1000)
}

function lineStatusColor(status) {
  if (status === '余料') return 'warning'
  if (status === '超耗') return 'error'
  if (status === '未用' || status === '同料已计入') return 'default'
  if (status === '按计划' || status === '自制耗用') return 'success'
  return 'default'
}

function consumedValue(record) {
  const key = record.__treeKey
  return Object.prototype.hasOwnProperty.call(consumedDraft, key)
    ? consumedDraft[key]
    : record.consumedQty
}

function amountValue(record) {
  const key = record.__treeKey
  return Object.prototype.hasOwnProperty.call(amountDraft, key)
    ? amountDraft[key]
    : record.actualAmount
}

function batchAmountValue(record) {
  const key = record.__treeKey
  return Object.prototype.hasOwnProperty.call(batchAmountDraft, key)
    ? batchAmountDraft[key]
    : record.batchAmount
}

function setConsumedDraft(record, val) {
  consumedDraft[record.__treeKey] = val
}

function setAmountDraft(record, val) {
  amountDraft[record.__treeKey] = val
}

function setBatchAmountDraft(record, val) {
  batchAmountDraft[record.__treeKey] = val
}

function readCommitValue(record, draftMap, event) {
  const key = record.__treeKey
  if (Object.prototype.hasOwnProperty.call(draftMap, key)) {
    const val = draftMap[key]
    delete draftMap[key]
    return val
  }
  const raw = event?.target?.value
  if (raw == null || raw === '') return undefined
  return raw
}

function commitConsumed(record, event) {
  if (!record?.editable) return
  const val = readCommitValue(record, consumedDraft, event)
  if (val === undefined) {
    editingKey.value = ''
    return
  }
  const next = val == null || val === '' ? 0 : Number(val)
  if (!Number.isFinite(next) || next < 0) {
    message.warning('实际耗用须为不小于 0 的数字')
    return
  }
  if (Math.abs(next - Number(record.consumedQty || 0)) < 0.0000001) {
    editingKey.value = ''
    return
  }
  saveMaterialCostAdjust(record.workOrderNo, record.itemCode, {
    consumedQty: next,
  })
  editingKey.value = ''
  message.success('已保存报表调整')
}

function commitAmount(record, event) {
  if (!record?.editable) return
  const val = readCommitValue(record, amountDraft, event)
  if (val === undefined) {
    editingKey.value = ''
    return
  }
  if (val == null || val === '') {
    if (record.actualAmount == null) {
      editingKey.value = ''
      return
    }
    saveMaterialCostAdjust(record.workOrderNo, record.itemCode, { actualAmount: null })
    editingKey.value = ''
    message.success('已保存报表调整')
    return
  }
  const next = Number(val)
  if (!Number.isFinite(next) || next < 0) {
    message.warning('实际金额须为不小于 0 的数字')
    return
  }
  const current = record.actualAmount == null ? null : Number(record.actualAmount)
  if (current != null && Math.abs(next - current) < 0.0000001) {
    editingKey.value = ''
    return
  }
  saveMaterialCostAdjust(record.workOrderNo, record.itemCode, { actualAmount: next })
  editingKey.value = ''
  message.success('已保存报表调整')
}

function commitBatchAmount(record, event) {
  if (!record?.editable) return
  const val = readCommitValue(record, batchAmountDraft, event)
  if (val === undefined) {
    editingKey.value = ''
    return
  }
  if (val == null || val === '') {
    if (record.batchAmount == null) {
      editingKey.value = ''
      return
    }
    saveMaterialCostAdjust(record.workOrderNo, record.itemCode, { batchAmount: null })
    editingKey.value = ''
    message.success('已保存报表调整')
    return
  }
  const next = Number(val)
  if (!Number.isFinite(next) || next < 0) {
    message.warning('批次金额须为不小于 0 的数字')
    return
  }
  const current = record.batchAmount == null ? null : Number(record.batchAmount)
  if (current != null && Math.abs(next - current) < 0.0000001) {
    editingKey.value = ''
    return
  }
  saveMaterialCostAdjust(record.workOrderNo, record.itemCode, { batchAmount: next })
  editingKey.value = ''
  message.success('已保存报表调整')
}

function restoreRow(record) {
  delete consumedDraft[record.__treeKey]
  delete amountDraft[record.__treeKey]
  delete batchAmountDraft[record.__treeKey]
  clearMaterialCostAdjust(record.workOrderNo, record.itemCode)
  message.success('已恢复系统值')
}

function handleExport() {
  const rows = tableLines.value || []
  if (!rows.length) {
    message.warning('暂无数据可导出')
    return
  }
  exportRowsToExcel({
    rows,
    fields: [
      { title: '序号', getValue: (r) => r.__seq },
      { title: '工单号', getValue: (r) => r.workOrderNo },
      { title: '产品', getValue: (r) => r.productName },
      { title: '层级', getValue: (r) => r.level },
      { title: '上级物料', getValue: (r) => r.parentCode || '' },
      { title: '物料编码', getValue: (r) => r.itemCode },
      { title: '物料名称', getValue: (r) => r.itemName },
      { title: '规格型号', getValue: (r) => r.specModel },
      { title: '计划用量', getValue: (r) => (r.planQty == null ? '' : r.planQty) },
      { title: '已领', getValue: (r) => (r.issuedQty == null ? '' : r.issuedQty) },
      { title: '已退', getValue: (r) => (r.returnedQty == null ? '' : r.returnedQty) },
      { title: '实际耗用', getValue: (r) => (r.consumedQty == null ? '' : r.consumedQty) },
      { title: '余料', getValue: (r) => (r.unsettledQty == null ? '' : r.unsettledQty) },
      { title: '出库批次', getValue: (r) => r.batchText || '' },
      {
        title: '批次金额',
        getValue: (r) => (r.batchAmount == null ? '' : Number(r.batchAmount).toFixed(2)),
      },
      {
        title: '计划金额',
        getValue: (r) => (r.planAmount == null ? '' : Number(r.planAmount).toFixed(2)),
      },
      {
        title: '实际金额',
        getValue: (r) => (r.actualAmount == null ? '' : Number(r.actualAmount).toFixed(2)),
      },
      { title: '行状态', getValue: (r) => r.lineStatus || '' },
      { title: '报表调整', getValue: (r) => (r.adjusted ? '是' : '否') },
    ],
    fileName: buildExportFileName(`工单用料明细_${detail.value.workOrderNo}`),
    sheetName: '用料明细',
  })
  message.success('已导出')
}

function goBack() {
  const path = '/report/work-order-material-cost'
  openTab(path, '工单用料核对表')
  closeTab(route.fullPath || route.path)
  router.push(path)
}
</script>

<style lang="less" scoped>
.wo-material-cost-detail-page {
  margin: -12px;
  padding: 12px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.order-no {
  font-size: 20px;
  font-weight: 600;
}

.basic-info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px 24px;
}

.info-item {
  min-width: 0;
  line-height: 22px;
  font-size: 14px;
}

.info-label {
  color: #4e5969;
}

.info-value {
  color: #1f2329;
}

.adjust-hint {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}

.tree-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tree-branch {
  color: rgba(0, 0, 0, 0.25);
}

.kind-tag {
  margin-inline-end: 0;
}

.editable-cell {
  display: inline-block;
  min-width: 48px;
  padding: 0 4px;
  color: #1677ff;
  cursor: pointer;
  border-bottom: 1px dashed #91caff;
}

.detail-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 0;
}

@media (max-width: 1280px) {
  .basic-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
