<template>
  <!--
    生产计划列表视图：与销售明细列表同款——按「工作项（销售明细行）」拆成多行，
    计划级字段（计划单号、客户、订单日期等）在同一计划内纵向合并单元格。
    详情通过 open-detail 事件交给父页在新标签页打开。
  -->
  <div class="production-plan-table-layout">
    <a-table
      :columns="mergedColumns"
      :data-source="pagedRows"
      row-key="rowKey"
      size="small"
      bordered
      :scroll="{ x: tableScrollX }"
      :pagination="false"
      class="production-plan-table"
    >
      <template #bodyCell="{ column, record, index }">
        <!-- 序号：分页后需加上当前页之前的条数，否则每页都从 1 开始 -->
        <template v-if="column.key === 'index'">
          {{ (page.current - 1) * page.pageSize + index + 1 }}
        </template>
        <template v-else-if="column.key === 'status'">
          <!-- 状态按工作项（销售明细）拆分，计划无工作项时显示占位 -->
          <a-tag v-if="record.status" :color="planWorkItemStatusColor(record.status)">
            {{ record.status }}
          </a-tag>
          <span v-else>—</span>
        </template>
        <template v-else-if="column.key === 'code'">
          <!-- 计划单号可点击，在新标签页打开该计划详情 -->
          <a class="link-code" @click.prevent="emit('open-detail', record.plan)">
            {{ record.code }}
          </a>
        </template>
        <template v-else-if="column.key === 'action'">
          <!-- 去排产：打开该计划详情（新标签页），在详情里生成工单/采购申请 -->
          <a-button type="link" size="small" @click.stop="emit('open-detail', record.plan)">
            去排产
          </a-button>
        </template>
        <template v-else-if="column.key === 'orderQty'">{{ record.orderQtyText }}</template>
        <template v-else-if="column.key === 'stockQty'">{{ record.stockQtyText }}</template>
        <template v-else>{{ record[column.dataIndex] || '—' }}</template>
      </template>
    </a-table>

    <div class="table-pagination">
      <a-pagination
        v-model:current="page.current"
        v-model:page-size="page.pageSize"
        :total="lineRows.length"
        size="small"
        show-size-changer
        :page-size-options="['10', '20', '50', '100']"
        :show-total="(t) => `共 ${t} 条`"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { formatQtyWithUnit } from '@/utils/numberFormat'
import { PLAN_SOURCE, planSourceLabel } from '@/utils/planSource'
import { planWorkItemStatusColor } from '@/utils/productionPlanTag'

/** 系统自动生成的计划（销售订单转入）在「创建人」列的显示名；需改名只改这里 */
const PLAN_SYSTEM_CREATOR = '系统'

/**
 * 列表视图的数据与事件：
 * - dataSource：已筛选的生产计划数组（由父页 filteredOrders 传入）
 * - open-detail：点击计划单号或「去排产」时抛出整条计划，由父页决定在新标签页打开
 */
const props = defineProps({
  dataSource: { type: Array, default: () => [] },
})

const emit = defineEmits(['open-detail'])

/** 分页状态：按「明细行」分页（与销售明细列表一致），同一计划可能跨页 */
const page = reactive({ current: 1, pageSize: 10 })

/** 空值统一显示 —，避免出现空白格 */
function textOrDash(val) {
  return val == null || val === '' ? '—' : String(val)
}

/** 数量拼单位：如「12 台」；数量为空显示 —（复用全站统一的数量格式化） */
function qtyWithUnit(qty, unit) {
  if (qty == null || qty === '') return '—'
  return formatQtyWithUnit(qty, unit)
}

/** 是否库存补货计划：缺省 planSource 时按有无销售订单号推断（与父页 isStockReplenishPlan 一致） */
function isStockReplenish(plan) {
  const source = plan.planSource || (plan.salesOrderNo ? PLAN_SOURCE.SALES_ORDER : '')
  return source === PLAN_SOURCE.STOCK_REPLENISH
}

/**
 * 创建人展示规则：
 * - 库存补货计划：显示操作人（生成补货计划的人）
 * - 销售订单计划：销售订单审核通过后由系统自动生成，显示「系统」
 *   （与调拨单/盘点单中业务触发单据的创建人「系统」保持一致）
 * - 手工计划：显示实际创建人，缺失时 —
 */
function resolvePlanCreator(plan) {
  const source = plan.planSource || (plan.salesOrderNo ? PLAN_SOURCE.SALES_ORDER : '')
  if (source === PLAN_SOURCE.STOCK_REPLENISH) return textOrDash(plan.operator || plan.creator)
  if (source === PLAN_SOURCE.SALES_ORDER) return PLAN_SYSTEM_CREATOR
  return textOrDash(plan.creator || plan.operator)
}

/**
 * 把一条计划的一个工作项（或无工作项时的空行）拼成表格行：
 * 计划级字段取自 plan，产品明细字段取自工作项 wi。
 */
function buildLineRow(plan, wi, idx) {
  return {
    rowKey: `${plan.id}::${wi?.id || `empty-${idx}`}`,
    planId: plan.id,
    plan,
    status: wi?.status || '',
    // 补货计划编号是补货单号，其余取销售订单号
    code: textOrDash(plan.salesOrderNo || plan.orderNo),
    // 补货计划没有客户
    customerName: isStockReplenish(plan) ? '—' : textOrDash(plan.customerName),
    productName: textOrDash(wi?.productName),
    productCode: textOrDash(wi?.productCode),
    specModel: textOrDash(wi?.specModel),
    material: textOrDash(wi?.material),
    drawingNo: textOrDash(wi?.drawingNo),
    orderQtyText: qtyWithUnit(wi?.orderQty, wi?.unit),
    stockQtyText: qtyWithUnit(wi?.stockQty, wi?.unit),
    deliveryDate: textOrDash(wi?.deliveryDate || plan.deliveryDate),
    orderDate: textOrDash(plan.orderDate),
    deliveryMethod: textOrDash(plan.deliveryMethod),
    supplementDesc: textOrDash(wi?.supplementDesc),
    // 业务员只对销售订单计划有意义；补货计划没有业务员，显示 —
    salesperson: isStockReplenish(plan) ? '—' : textOrDash(plan.salesperson),
    planSourceText: planSourceLabel(plan.planSource),
    creatorText: resolvePlanCreator(plan),
    createdAt: textOrDash(plan.createdAt),
    updatedBy: textOrDash(plan.updatedBy),
    updatedAt: textOrDash(plan.updatedAt),
  }
}

/** 全量明细行：每个计划按工作项展开，无工作项的计划保留一行 */
const lineRows = computed(() => {
  const rows = []
  props.dataSource.forEach((plan) => {
    const items = plan.workItems?.length ? plan.workItems : [null]
    items.forEach((wi, idx) => rows.push(buildLineRow(plan, wi, idx)))
  })
  return rows
})

/** 当前页明细行 */
const pagedRows = computed(() => {
  const start = (page.current - 1) * page.pageSize
  return lineRows.value.slice(start, start + page.pageSize)
})

/**
 * 当前页内按计划计算 rowspan：同一计划连续行的首行 = 连续行数，其余行 = 0（被合并）。
 * 只在当前页内合并，计划跨页时各页各自合并。
 */
const pageRowSpans = computed(() => {
  const rows = pagedRows.value
  const spans = new Array(rows.length).fill(1)
  let i = 0
  while (i < rows.length) {
    let j = i + 1
    while (j < rows.length && rows[j].planId === rows[i].planId) j += 1
    spans[i] = j - i
    for (let k = i + 1; k < j; k += 1) spans[k] = 0
    i = j
  }
  return spans
})

/** 数据集变化（如筛选后行数变少）时回到第一页，避免当前页越界导致空表 */
watch(
  () => lineRows.value.length,
  () => {
    page.current = 1
  },
)

/** 列配置：计划级列（merge: true）在同计划内纵向合并，其余为工作项级列 */
const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', dataIndex: 'status', width: 90, fixed: 'left' },
  { title: '计划单号', key: 'code', dataIndex: 'code', width: 150, fixed: 'left', merge: true },
  {
    title: '客户名称',
    key: 'customerName',
    dataIndex: 'customerName',
    width: 150,
    ellipsis: true,
    fixed: 'left',
    merge: true,
  },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 140, ellipsis: true },
  { title: '产品编号', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 110, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 80, ellipsis: true },
  { title: '图号', key: 'drawingNo', dataIndex: 'drawingNo', width: 100, ellipsis: true },
  { title: '订单数量', key: 'orderQty', width: 100, align: 'right' },
  { title: '库存数量', key: 'stockQty', width: 100, align: 'right' },
  { title: '交付日期', key: 'deliveryDate', dataIndex: 'deliveryDate', width: 110 },
  {
    title: '订单日期',
    key: 'orderDate',
    dataIndex: 'orderDate',
    width: 110,
    merge: true,
  },
  {
    title: '交货方式',
    key: 'deliveryMethod',
    dataIndex: 'deliveryMethod',
    width: 100,
    merge: true,
  },
  {
    title: '补充说明',
    key: 'supplementDesc',
    dataIndex: 'supplementDesc',
    width: 140,
    ellipsis: true,
  },
  {
    title: '业务员',
    key: 'salesperson',
    dataIndex: 'salesperson',
    width: 90,
    merge: true,
  },
  { title: '计划来源', key: 'planSource', dataIndex: 'planSourceText', width: 100, merge: true },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 140, merge: true },
  { title: '创建人', key: 'creator', dataIndex: 'creatorText', width: 90, merge: true },
  { title: '更新人', key: 'updatedBy', dataIndex: 'updatedBy', width: 90, merge: true },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 140, merge: true },
  // 操作列为计划级按钮，同一计划只显示一次（合并单元格），固定在右侧
  { title: '操作', key: 'action', width: 90, fixed: 'right', merge: true },
]

/** 给计划级列挂上 rowSpan（customCell），并垂直居中，效果同销售明细列表 */
const mergedColumns = computed(() =>
  baseColumns.map((col) => {
    if (!col.merge) return col
    return {
      ...col,
      customCell: (_record, index) => ({
        rowSpan: pageRowSpans.value[index] ?? 1,
        style: { verticalAlign: 'middle' },
      }),
    }
  }),
)

/** 横向滚动宽度：所有列宽之和，保证固定列与滚动区不挤压 */
const tableScrollX = baseColumns.reduce((sum, col) => sum + (Number(col.width) || 0), 0)
</script>

<style lang="less" scoped>
.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

/* 计划单号链接样式：与销售明细列表一致 */
.link-code {
  color: #1677ff;
  cursor: pointer;

  &:hover {
    color: #4096ff;
  }
}
</style>
