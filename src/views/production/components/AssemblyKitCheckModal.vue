<template>
  <!-- 齐套检查结果（总装 / 生产工单共用）：展示检查结果；可勾选物料跳转领料申请 -->
  <a-modal
    :open="open"
    title="齐套检查结果"
    :width="'min(1440px, 96vw)'"
    wrap-class-name="kit-check-modal-wrap"
    destroy-on-close
    :mask-closable="false"
    @cancel="handleClose"
  >
    <template v-if="workOrder">
      <!-- 汇总：白底描边卡片 + 纯文本「字段名：值」；套数统一带「套」 -->
      <div class="modal-basic-card">
        <a-row :gutter="[24, 8]">
          <a-col :span="12">
            <span class="info-label">工单编号：</span>
            <span class="info-value">{{ workOrder.code || '—' }}</span>
          </a-col>
          <a-col :span="12">
            <span class="info-label">产品名称：</span>
            <span class="info-value">{{ workOrder.productName || '—' }}</span>
          </a-col>
          <a-col :span="8">
            <span class="info-label">计划套数：</span>
            <span class="info-value">{{ formatSets(result.planSets) }}</span>
          </a-col>
          <a-col :span="8">
            <span class="info-label">可齐套套数：</span>
            <span class="info-value">{{ formatSets(result.readySets) }}</span>
          </a-col>
          <a-col :span="8">
            <span class="info-label">已领套数：</span>
            <span class="info-value">{{ formatSets(result.issuedSets) }}</span>
          </a-col>
        </a-row>
      </div>

      <div class="section-title">
        物料清单
        <a-tag :color="result.shortageCount > 0 ? 'error' : 'success'" class="result-tag">
          {{ result.shortageCount > 0 ? `缺料 ${result.shortageCount} 项` : '已齐套' }}
        </a-tag>
        <span v-if="result.hasBom" class="list-count">共 {{ result.lines.length }} 项</span>
        <span v-if="result.hasBom && selectedRowKeys.length" class="selected-hint">
          已选 {{ selectedRowKeys.length }} 项
        </span>
      </div>
      <a-empty v-if="!result.hasBom" description="工单未关联 EBOM，无法检查齐套" />
      <a-table
        v-else
        size="small"
        bordered
        row-key="key"
        :columns="columns"
        :data-source="result.lines"
        :pagination="false"
        :scroll="{ x: 1280, y: 'calc(90vh - 280px)' }"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record }">
          <!-- 数量列统一「数值 + 单位」；缺口 > 0 标红 -->
          <template v-if="qtyKeys.has(column.key)">
            <span :class="{ 'gap-red': column.key === 'gapQty' && record.gapQty > 0 }">
              {{ formatQtyWithUnit(record[column.key], record.unit) }}
            </span>
          </template>
        </template>
      </a-table>
    </template>
    <template #footer>
      <!-- 关闭左侧「去领料」：须先勾选物料；无 BOM 明细时禁用 -->
      <a-button type="primary" :disabled="!canGoRequisition" @click="handleGoRequisition">
        去领料
      </a-button>
      <a-button @click="handleClose">关闭</a-button>
    </template>
  </a-modal>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { useTabs } from '@/composables/useTabs'
import { openCreateTab } from '@/utils/openCreateTab'
import { buildAssemblyKitCheckResult } from '@/utils/assemblyKitCheck'
import { saveKitCheckRequisitionPrefill } from '@/utils/kitCheckRequisitionPrefill'

const props = defineProps({
  open: { type: Boolean, default: false },
  /** 被检查的总装 / 生产工单 */
  workOrder: { type: Object, default: null },
  /** 工单类型：assembly 总装 / production 生产 */
  kitView: { type: String, default: 'assembly' },
})
const emit = defineEmits(['update:open'])

const router = useRouter()
const { openTab } = useTabs()

/** 当前勾选的行 key（与表格 row-key 一致） */
const selectedRowKeys = ref([])

// 弹窗打开时才计算，避免关闭状态下反复聚合看板数据
const result = computed(() =>
  props.open && props.workOrder
    ? buildAssemblyKitCheckResult(props.workOrder, props.kitView)
    : { planSets: 0, readySets: 0, issuedSets: 0, lines: [], shortageCount: 0, hasBom: false },
)

/** 有 BOM 且至少勾选一行才可去领料 */
const canGoRequisition = computed(
  () => result.value.hasBom && selectedRowKeys.value.length > 0 && Boolean(props.workOrder?.id),
)

/** 需要拼接单位的数量列 */
const qtyKeys = new Set(['perSetQty', 'stockQty', 'inTransitQty', 'availableQty', 'gapQty'])

// 数值列右对齐、加宽以容纳「数值+单位」
const columns = [
  { title: '物料名称', dataIndex: 'itemName', key: 'itemName', width: 150, ellipsis: true },
  { title: '物料编码', dataIndex: 'itemCode', key: 'itemCode', width: 130, ellipsis: true },
  { title: '型号规格', dataIndex: 'specModel', key: 'specModel', width: 130, ellipsis: true },
  { title: '材质', dataIndex: 'material', key: 'material', width: 90, ellipsis: true },
  { title: '单套用量', dataIndex: 'perSetQty', key: 'perSetQty', width: 110, align: 'right' },
  { title: '库存数量', dataIndex: 'stockQty', key: 'stockQty', width: 110, align: 'right' },
  { title: '在途数', dataIndex: 'inTransitQty', key: 'inTransitQty', width: 100, align: 'right' },
  { title: '可用数量', dataIndex: 'availableQty', key: 'availableQty', width: 110, align: 'right' },
  { title: '缺口数', dataIndex: 'gapQty', key: 'gapQty', width: 100, align: 'right' },
]

/** 套数展示：统一带「套」 */
function formatSets(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return '— 套'
  return `${n} 套`
}

/** 物料数量 + 单位；无单位时默认「件」 */
function formatQtyWithUnit(val, unit) {
  const n = Number(val)
  const u = String(unit || '').trim() || '件'
  if (!Number.isFinite(n)) return `— ${u}`
  return `${n} ${u}`
}

/** 表格左侧勾选：支持全选 / 半选 */
const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

// 打开或切换工单时清空勾选，避免上一单残留
watch(
  () => [props.open, props.workOrder?.id],
  () => {
    selectedRowKeys.value = []
  },
)

function handleClose() {
  selectedRowKeys.value = []
  emit('update:open', false)
}

/**
 * 带勾选物料跳转「申请领料」：
 * - query 带工单 id/编号，创建页自动选工单并拉 EBOM
 * - sessionStorage 预填勾选物料编码，创建页过滤明细只保留勾选项
 */
function handleGoRequisition() {
  if (!canGoRequisition.value) {
    message.warning('请先勾选要领料的物料')
    return
  }
  const wo = props.workOrder
  const keySet = new Set(selectedRowKeys.value)
  const parts = (result.value.lines || [])
    .filter((line) => keySet.has(line.key))
    .map((line) => ({
      itemCode: String(line.itemCode || '').trim(),
      itemName: line.itemName === '—' ? '' : line.itemName || '',
      specModel: line.specModel === '—' ? '' : line.specModel || '',
      material: line.material === '—' ? '' : line.material || '',
      perSetQty: Number(line.perSetQty) || 0,
      gapQty: Number(line.gapQty) || 0,
      availableQty: Number(line.availableQty) || 0,
    }))
    .filter((p) => p.itemCode && p.itemCode !== '—')

  if (!parts.length) {
    message.warning('勾选行缺少有效物料编码，无法去领料')
    return
  }

  saveKitCheckRequisitionPrefill(parts)
  handleClose()
  openCreateTab(router, openTab, {
    path: '/production/material-requisition/create',
    title: '申请领料',
    query: {
      workOrderId: wo.id,
      workOrderCode: wo.code || '',
      fromKitCheck: '1',
    },
  })
}
</script>

<style lang="less" scoped>
/* 字号与列表页 table-card 一致：正文 13px */
.section-title {
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2329;
}

.result-tag {
  margin-left: 8px;
}

.list-count {
  margin-left: 12px;
  font-size: 13px;
  font-weight: 400;
  color: #4e5969;
}

.selected-hint {
  margin-left: 12px;
  font-size: 13px;
  font-weight: 400;
  color: #1677ff;
}

.info-label {
  font-size: 13px;
  color: #4e5969;
}

.info-value {
  font-size: 13px;
  color: #1f2329;
}

.gap-red {
  color: #f5222d;
}
</style>

<style lang="less">
/* 特大弹窗：内容区拉高；表格字号对齐列表页 13px */
.kit-check-modal-wrap {
  .ant-modal {
    top: 24px;
    padding-bottom: 24px;
    max-width: 96vw;
  }

  .ant-modal-title {
    font-size: 16px;
    font-weight: 600;
  }

  .ant-modal-body {
    max-height: calc(90vh - 120px);
    overflow: auto;
    font-size: 13px;
  }

  .ant-table {
    font-size: 13px;
  }

  .ant-table-thead > tr > th {
    font-size: 13px;
  }

  .ant-table-tbody > tr > td {
    font-size: 13px;
  }

  .ant-btn {
    font-size: 13px;
  }

  .ant-tag {
    font-size: 12px;
  }
}
</style>
