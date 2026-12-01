<template>
  <!-- 齐套检查结果（总装 / 生产工单共用）：只读弹窗，仅展示检查结果，不含锁定 / 占用操作 -->
  <a-modal
    :open="open"
    title="齐套检查结果"
    :width="'min(1200px, 90vw)'"
    destroy-on-close
    @cancel="emit('update:open', false)"
  >
    <template v-if="workOrder">
      <!-- 汇总：白底描边卡片 + 纯文本「字段名：值」 -->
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
            <span class="info-value">{{ result.planSets }}</span>
          </a-col>
          <a-col :span="8">
            <span class="info-label">可齐套套数：</span>
            <span class="info-value">{{ result.readySets }}</span>
          </a-col>
          <a-col :span="8">
            <span class="info-label">已领套数：</span>
            <span class="info-value">{{ result.issuedSets }}</span>
          </a-col>
        </a-row>
      </div>

      <div class="section-title">
        缺料明细
        <a-tag :color="result.shortageCount > 0 ? 'error' : 'success'" class="result-tag">
          {{ result.shortageCount > 0 ? `缺料 ${result.shortageCount} 项` : '已齐套' }}
        </a-tag>
      </div>
      <a-empty v-if="!result.hasBom" description="未关联到生产计划 BOM，无法检查齐套" />
      <a-table
        v-else
        size="small"
        bordered
        row-key="key"
        :columns="columns"
        :data-source="result.lines"
        :pagination="false"
        :scroll="{ y: 'calc(90vh - 420px)' }"
      >
        <template #bodyCell="{ column, record }">
          <!-- 缺口数大于 0 时标红，便于一眼看出缺料项 -->
          <span v-if="column.key === 'gapQty'" :class="{ 'gap-red': record.gapQty > 0 }">
            {{ record.gapQty }}
          </span>
        </template>
      </a-table>
    </template>
    <template #footer>
      <a-button @click="emit('update:open', false)">关闭</a-button>
    </template>
  </a-modal>
</template>

<script setup>
import { computed } from 'vue'
import { buildAssemblyKitCheckResult } from '@/utils/assemblyKitCheck'

const props = defineProps({
  open: { type: Boolean, default: false },
  /** 被检查的总装工单 */
  workOrder: { type: Object, default: null },
  /** 工单类型：assembly 总装 / production 生产 */
  kitView: { type: String, default: 'assembly' },
})
const emit = defineEmits(['update:open'])

// 弹窗打开时才计算，避免关闭状态下反复聚合看板数据
const result = computed(() =>
  props.open && props.workOrder
    ? buildAssemblyKitCheckResult(props.workOrder, props.kitView)
    : { planSets: 0, readySets: 0, issuedSets: 0, lines: [], shortageCount: 0, hasBom: false },
)

// 数值列右对齐；空值已在构建结果时转为「—」
const columns = [
  { title: '物料名称', dataIndex: 'itemName', key: 'itemName', width: 130 },
  { title: '物料编码', dataIndex: 'itemCode', key: 'itemCode', width: 130 },
  { title: '型号规格', dataIndex: 'specModel', key: 'specModel', width: 130 },
  { title: '材质', dataIndex: 'material', key: 'material', width: 90 },
  { title: '单套用量', dataIndex: 'perSetQty', key: 'perSetQty', width: 80, align: 'right' },
  { title: '库存数量', dataIndex: 'stockQty', key: 'stockQty', width: 80, align: 'right' },
  { title: '在途数', dataIndex: 'inTransitQty', key: 'inTransitQty', width: 70, align: 'right' },
  { title: '可用数量', dataIndex: 'availableQty', key: 'availableQty', width: 80, align: 'right' },
  { title: '缺口数', dataIndex: 'gapQty', key: 'gapQty', width: 70, align: 'right' },
]
</script>

<style lang="less" scoped>
.section-title {
  margin: 12px 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}

.result-tag {
  margin-left: 8px;
}

.info-label {
  color: #4e5969;
}

.info-value {
  color: #1f2329;
}

.gap-red {
  color: #f5222d;
}
</style>
