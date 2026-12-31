<template>
  <FormCreateShell page-mode title="申请退料" @cancel="goBack">
    <template #footer>
      <a-button @click="goBack">取消</a-button>
      <a-button type="primary" :loading="submitting" @click="onSubmit">提交</a-button>
    </template>

    <div class="section-card">
      <div class="section-title">退料方式</div>
      <a-radio-group v-model:value="mode" button-style="solid" @change="onModeChange">
        <a-radio-button :value="MATERIAL_RETURN_MODES.WORK_ORDER">工单退料</a-radio-button>
        <a-radio-button :value="MATERIAL_RETURN_MODES.REQUISITION">领料单退料</a-radio-button>
      </a-radio-group>
      <div class="mode-hint">
        <template v-if="mode === MATERIAL_RETURN_MODES.WORK_ORDER">
          选择工单自动带出该工单已领且仍可退的物料；可添加工单行合并退料，未领过的 EBOM 物料不会出现。
        </template>
        <template v-else>
          选择已出库的原领料申请（含快速领料）自动带出可退明细；可添加领料单行合并退料。
        </template>
      </div>
    </div>

    <div v-if="mode === MATERIAL_RETURN_MODES.WORK_ORDER" class="section-card">
      <div class="section-head">
        <div class="section-title">选择工单</div>
        <a-button
          type="link"
          size="small"
          :disabled="!selectedWorkOrders.length"
          @click="reloadReturnableLines"
        >
          按可退物料刷新明细
        </a-button>
      </div>

      <a-table
        :columns="woRowColumns"
        :data-source="workOrderRows"
        row-key="key"
        size="small"
        bordered
        :pagination="false"
        class="wo-pick-table"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'workOrder'">
            <WorkOrderSearchSelect
              :value="record.workOrderCode"
              size="small"
              placeholder="请搜索或选择工单"
              :orders="issuedWorkOrders"
              @update:value="(code) => onWorkOrderCodeChange(index, code)"
            />
          </template>
          <template v-else-if="column.key === 'product'">
            <div v-if="record.productName" class="wo-product-cell">
              <div class="wo-product-name">{{ record.productName }}</div>
              <div class="wo-product-meta">
                规格：{{ record.specModel || '—' }} 材质：{{ record.material || '—' }} 图号：{{
                  record.drawingNo || '—'
                }}
              </div>
            </div>
            <a-input v-else size="small" disabled placeholder="选择工单后自动带出" />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button
              type="link"
              size="small"
              danger
              :disabled="workOrderRows.length <= 1"
              @click="removeWorkOrderRow(index)"
            >
              删除
            </a-button>
          </template>
        </template>
      </a-table>

      <a-button type="dashed" block class="add-wo-btn" @click="addWorkOrderRow">
        + 添加工单
      </a-button>
      <div v-if="selectedWorkOrders.length" class="selected-tip">
        已选 {{ selectedWorkOrders.length }} 个工单
      </div>
    </div>

    <div v-if="mode === MATERIAL_RETURN_MODES.REQUISITION" class="section-card">
      <div class="section-head">
        <div class="section-title">选择领料单</div>
        <a-button
          type="link"
          size="small"
          :disabled="!selectedReqs.length"
          @click="reloadReturnableByReqs"
        >
          按可退物料刷新明细
        </a-button>
      </div>

      <a-table
        :columns="reqRowColumns"
        :data-source="reqRows"
        row-key="key"
        size="small"
        bordered
        :pagination="false"
        class="wo-pick-table"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'requisition'">
            <a-select
              :key="`${record.key}-${record.materialReqId || 'empty'}`"
              :value="record.materialReqId || undefined"
              size="small"
              show-search
              allow-clear
              option-filter-prop="label"
              placeholder="请搜索或选择领料单"
              style="width: 100%"
              :options="reqOptions"
              @change="(id) => onReqRowChange(index, id)"
            />
          </template>
          <template v-else-if="column.key === 'related'">
            <div v-if="record.reqNo" class="wo-product-cell">
              <div class="wo-product-name">{{ record.productText || '—' }}</div>
              <div class="wo-product-meta">
                车间：{{ record.workshop || '—' }} 工单：{{ record.workOrderText || '—' }} 方式：{{
                  record.modeLabel || '—'
                }}
              </div>
            </div>
            <a-input v-else size="small" disabled placeholder="选择领料单后自动带出" />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button
              type="link"
              size="small"
              danger
              :disabled="reqRows.length <= 1"
              @click="removeReqRow(index)"
            >
              删除
            </a-button>
          </template>
        </template>
      </a-table>

      <a-button type="dashed" block class="add-wo-btn" @click="addReqRow">+ 添加领料单</a-button>
      <div v-if="selectedReqs.length" class="selected-tip">
        已选 {{ selectedReqs.length }} 张领料单
      </div>
    </div>

    <div class="section-card">
      <div class="section-title">基本信息</div>
      <a-form layout="inline" class="horizontal-form">
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="8">
            <a-form-item label="退料车间">
              <a-input v-model:value="form.workshop" size="small" disabled />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="退料出库仓">
              <a-input v-model:value="form.fromWarehouse" size="small" disabled />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="退料原因">
              <a-input v-model:value="form.reason" size="small" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item">
              <a-textarea v-model:value="form.remark" :rows="2" size="small" />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </div>

    <div class="section-card">
      <div class="section-title">退料明细（{{ lines.length }} 项）</div>
      <a-table
        :columns="lineColumns"
        :data-source="lines"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: 1480 }"
        :locale="{ emptyText: lineEmptyText }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'returnQty'">
            <a-input-number
              v-model:value="record.returnQty"
              :min="0"
              :max="record.returnableQty"
              :precision="3"
              size="small"
              style="width: 100%"
            />
          </template>
          <template v-else-if="column.key === 'returnableQty'">
            {{ record.returnableQty }} {{ record.unit || '' }}
          </template>
          <template v-else-if="column.key === 'issuedQty'">
            {{ record.issuedQty }} {{ record.unit || '' }}
          </template>
          <template v-else-if="column.key === 'returnWarehouse'">
            <a-select
              v-model:value="record.returnWarehouse"
              size="small"
              show-search
              option-filter-prop="label"
              :options="warehouseOpts"
              placeholder="请选择"
              style="width: 100%"
            />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-popconfirm
              title="确认删除该退料明细？"
              ok-text="删除"
              cancel-text="取消"
              ok-type="danger"
              @confirm="removeLine(index)"
            >
              <a-button type="link" size="small" danger>删除</a-button>
            </a-popconfirm>
          </template>
        </template>
      </a-table>
    </div>
  </FormCreateShell>
</template>

<script>
export default { name: 'MaterialReturnCreateView' }
</script>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import FormCreateShell from '@/components/FormCreateShell.vue'
import { useFormCreatePage } from '@/composables/useFormCreatePage'
import WorkOrderSearchSelect from '@/views/procurement/components/WorkOrderSearchSelect.vue'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import { outboundState } from '@/store/outboundStore'
import {
  listMobileMaterialReqs,
  getMobileMaterialReqById,
  relatedProductText,
  relatedWorkOrderText,
} from '@/store/mobileMaterialReqStore'
import { materialReqModeLabel } from '@/mock/mobileMaterialReqSeed'
import { getWarehouseSelectOptions } from '@/store/warehouseStore'
import { listReturnableMaterialLines } from '@/utils/materialReturnQty'
import {
  submitMaterialReturn,
  listMaterialReturns,
  MATERIAL_RETURN_MODES,
} from '@/store/materialReturnStore'

let rowSeq = 1
function createEmptyWoRow() {
  return {
    key: `wo-row-${rowSeq++}`,
    workOrderCode: '',
    workOrderId: '',
    productName: '',
    specModel: '',
    material: '',
    drawingNo: '',
  }
}

let reqRowSeq = 1
function createEmptyReqRow() {
  return {
    key: `req-row-${reqRowSeq++}`,
    materialReqId: '',
    reqNo: '',
    productText: '',
    workshop: '',
    workOrderText: '',
    modeLabel: '',
  }
}

const router = useRouter()
const { goBack } = useFormCreatePage('/production/material-return')

const mode = ref(MATERIAL_RETURN_MODES.WORK_ORDER)
const submitting = ref(false)
const workOrderRows = ref([createEmptyWoRow()])
const reqRows = ref([createEmptyReqRow()])
const lines = ref([])

const woRowColumns = [
  { title: '工单编号', key: 'workOrder', width: 320 },
  { title: '关联产品', key: 'product' },
  { title: '操作', key: 'action', width: 80, align: 'center' },
]

const reqRowColumns = [
  { title: '领料单编号', key: 'requisition', width: 320 },
  { title: '关联信息', key: 'related' },
  { title: '操作', key: 'action', width: 80, align: 'center' },
]

const form = reactive({
  workOrderCode: '',
  materialReqId: undefined,
  workshop: '',
  fromWarehouse: '',
  reason: '',
  remark: '',
})

const warehouseOpts = computed(() => getWarehouseSelectOptions())

function addIssuedWorkOrder(map, code, wo) {
  const c = String(code || '').trim()
  if (!c || map.has(c)) return
  map.set(c, {
    label: `${c} ${wo?.productName || ''}`.trim(),
    value: c,
    workOrder: wo || { id: '', code: c },
  })
}

const issuedWorkOrderOpts = computed(() => {
  const map = new Map()
  ;(outboundState.orders || []).forEach((order) => {
    if (order.outboundType !== '领料出库') return
    if (!['已出库', '部分出库'].includes(order.status)) return
    addIssuedWorkOrder(map, order.workOrderNo, { id: order.workOrderId, code: order.workOrderNo })
    const sourceNo = String(order.sourceOrderNo || '').trim()
    if (sourceNo && findWorkOrderByCode(sourceNo)) {
      addIssuedWorkOrder(map, sourceNo, findWorkOrderByCode(sourceNo))
    }
    ;(order.workOrders || []).forEach((wo) => {
      addIssuedWorkOrder(map, wo.code || wo.workOrderCode, wo)
    })
    ;(order.lineItems || []).forEach((line) => {
      addIssuedWorkOrder(map, line.workOrderNo, {
        id: line.workOrderId,
        code: line.workOrderNo,
      })
      ;(line.sourceWorkOrders || []).forEach((wo) => {
        addIssuedWorkOrder(map, wo.workOrderCode || wo.code, wo)
      })
    })
  })
  return [...map.values()]
})

const issuedWorkOrders = computed(() =>
  issuedWorkOrderOpts.value.map((opt) => {
    const full = findWorkOrderByCode(opt.value) || opt.workOrder || {}
    return {
      ...full,
      id: full.id || full.workOrderId || opt.workOrder?.id || '',
      code: opt.value,
      productName: full.productName || full.name || opt.workOrder?.productName || '',
      specModel: full.specModel || '',
      material: full.material || '',
      drawingNo: full.drawingNo || '',
      workCenter: full.workCenter || full.workshop || '',
    }
  }),
)

const selectedWorkOrders = computed(() => {
  const codes = workOrderRows.value.map((row) => row.workOrderCode).filter(Boolean)
  const uniq = [...new Set(codes)]
  return uniq
    .map((code) => issuedWorkOrders.value.find((wo) => wo.code === code) || findWorkOrderByCode(code))
    .filter(Boolean)
})

const issuedReqs = computed(() =>
  listMobileMaterialReqs().filter(
    (r) => r.auditStatus === '审核通过' && ['已出库', '部分出库'].includes(r.outboundStatus),
  ),
)

const reqOptions = computed(() =>
  issuedReqs.value.map((r) => ({
    label: `${r.reqNo} / ${relatedProductText(r)}`,
    value: r.id,
  })),
)

const selectedReqs = computed(() => {
  const ids = reqRows.value.map((row) => row.materialReqId).filter(Boolean)
  const uniq = [...new Set(ids)]
  return uniq.map((id) => getMobileMaterialReqById(id)).filter(Boolean)
})

const lineEmptyText = computed(() =>
  selectedWorkOrders.value.length || selectedReqs.value.length
    ? '暂无退料明细'
    : '请先选择工单或领料单，系统将带出可退物料',
)

const lineColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '物料编码', dataIndex: 'itemCode', width: 120 },
  { title: '物料名称', dataIndex: 'itemName', width: 140 },
  { title: '规格型号', dataIndex: 'specModel', width: 120 },
  { title: '已领数量', key: 'issuedQty', width: 100, align: 'right' },
  { title: '已扣减', dataIndex: 'deductedQty', width: 80, align: 'right' },
  { title: '已退/占用', dataIndex: 'returnedQty', width: 90, align: 'right' },
  { title: '可退数量', key: 'returnableQty', width: 110, align: 'right' },
  { title: '退料数量', key: 'returnQty', width: 120 },
  { title: '出库仓', dataIndex: 'fromWarehouse', width: 120 },
  { title: '退回仓库', key: 'returnWarehouse', width: 160 },
  { title: '操作', key: 'action', width: 72, align: 'center', fixed: 'right' },
]

function removeLine(index) {
  if (index < 0 || index >= lines.value.length) return
  lines.value.splice(index, 1)
}

function findWorkOrderByCode(code) {
  const c = String(code || '').trim()
  if (!c) return null
  return (
    workOrderState.orders.find((o) => o.code === c) ||
    assemblyWorkOrderState.orders.find((o) => o.code === c) ||
    null
  )
}

function fillLines(returnable) {
  lines.value = (returnable || []).map((row, idx) => ({
    ...row,
    rowKey: `${row.itemCode}-${idx}`,
    returnQty: row.returnableQty,
  }))
  form.fromWarehouse = returnable[0]?.fromWarehouse || ''
}

function clearWorkOrderProductFields(row) {
  row.productName = ''
  row.specModel = ''
  row.material = ''
  row.drawingNo = ''
}

function fillWorkOrderRow(row, wo) {
  row.workOrderCode = wo.code || wo.workOrderCode || ''
  row.workOrderId = wo.id || wo.workOrderId || ''
  row.productName = wo.productName || wo.name || ''
  row.specModel = wo.specModel || ''
  row.material = wo.material || ''
  row.drawingNo = wo.drawingNo || ''
}

function reloadReturnableLines({ silent } = {}) {
  const selected = selectedWorkOrders.value
  if (!selected.length) {
    form.workOrderCode = ''
    form.workshop = ''
    form.fromWarehouse = ''
    lines.value = []
    return
  }
  form.workOrderCode = selected.map((wo) => wo.code).join('、')
  const workshops = [
    ...new Set(selected.map((wo) => wo.workCenter || wo.workshop).filter(Boolean)),
  ]
  form.workshop = workshops.join('、')
  const returnable = listReturnableMaterialLines({
    workOrderId: selected[0].id,
    workOrderCode: selected[0].code,
    workOrders: selected.map((wo) => ({
      id: wo.id,
      code: wo.code,
      productName: wo.productName,
    })),
    returns: listMaterialReturns(),
  })
  fillLines(returnable)
  if (!silent && !returnable.length) {
    message.info('所选工单暂无可退物料，请确认领料已出库')
  }
}

function addWorkOrderRow() {
  workOrderRows.value.push(createEmptyWoRow())
}

function removeWorkOrderRow(index) {
  if (workOrderRows.value.length <= 1) return
  workOrderRows.value.splice(index, 1)
  reloadReturnableLines({ silent: true })
}

function onWorkOrderCodeChange(index, code) {
  const row = workOrderRows.value[index]
  if (!row) return
  if (!code) {
    row.workOrderCode = ''
    row.workOrderId = ''
    clearWorkOrderProductFields(row)
    reloadReturnableLines({ silent: true })
    return
  }
  const duplicated = workOrderRows.value.some(
    (item, i) => i !== index && item.workOrderCode && item.workOrderCode === code,
  )
  if (duplicated) {
    message.warning('该工单已添加，请勿重复选择')
    row.workOrderCode = ''
    row.workOrderId = ''
    clearWorkOrderProductFields(row)
    reloadReturnableLines({ silent: true })
    return
  }
  const wo =
    issuedWorkOrders.value.find((item) => item.code === code) || findWorkOrderByCode(code)
  if (!wo) {
    message.warning('未找到该已领料工单')
    row.workOrderCode = ''
    row.workOrderId = ''
    clearWorkOrderProductFields(row)
    reloadReturnableLines({ silent: true })
    return
  }
  fillWorkOrderRow(row, { ...wo, code: wo.code || code })
  reloadReturnableLines()
}

function clearReqRow(row) {
  row.materialReqId = ''
  row.reqNo = ''
  row.productText = ''
  row.workshop = ''
  row.workOrderText = ''
  row.modeLabel = ''
}

function fillReqRow(row, req) {
  row.materialReqId = req.id
  row.reqNo = req.reqNo || ''
  row.productText = relatedProductText(req)
  row.workshop = req.workshop || ''
  row.workOrderText = relatedWorkOrderText(req)
  row.modeLabel = req.modeLabel || materialReqModeLabel(req.mode)
}

function reloadReturnableByReqs({ silent } = {}) {
  const selected = selectedReqs.value
  if (!selected.length) {
    form.materialReqId = undefined
    form.workOrderCode = ''
    form.workshop = ''
    form.fromWarehouse = ''
    lines.value = []
    return
  }
  form.materialReqId = selected[0].id
  form.workOrderCode = [
    ...new Set(selected.map((req) => relatedWorkOrderText(req)).filter((text) => text && text !== '—')),
  ].join('、')
  form.workshop = [...new Set(selected.map((req) => req.workshop).filter(Boolean))].join('、')
  const returnable = listReturnableMaterialLines({
    req: selected[0],
    reqs: selected,
    returns: listMaterialReturns(),
  })
  fillLines(returnable)
  if (!silent && !returnable.length) {
    message.info('所选领料单暂无可退物料')
  }
}

function addReqRow() {
  reqRows.value.push(createEmptyReqRow())
}

function removeReqRow(index) {
  if (reqRows.value.length <= 1) return
  reqRows.value.splice(index, 1)
  reloadReturnableByReqs({ silent: true })
}

function onReqRowChange(index, id) {
  const row = reqRows.value[index]
  if (!row) return
  if (!id) {
    clearReqRow(row)
    reloadReturnableByReqs({ silent: true })
    return
  }
  const duplicated = reqRows.value.some(
    (item, i) => i !== index && item.materialReqId && item.materialReqId === id,
  )
  if (duplicated) {
    message.warning('该领料单已添加，请勿重复选择')
    row.materialReqId = id
    nextTick(() => {
      clearReqRow(row)
      reloadReturnableByReqs({ silent: true })
    })
    return
  }
  const req = getMobileMaterialReqById(id)
  if (!req) {
    message.warning('未找到该已出库领料单')
    row.materialReqId = id
    nextTick(() => {
      clearReqRow(row)
      reloadReturnableByReqs({ silent: true })
    })
    return
  }
  fillReqRow(row, req)
  reloadReturnableByReqs()
}

function onModeChange() {
  workOrderRows.value = [createEmptyWoRow()]
  reqRows.value = [createEmptyReqRow()]
  lines.value = []
  form.workOrderCode = ''
  form.materialReqId = undefined
  form.workshop = ''
  form.fromWarehouse = ''
}

function onSubmit() {
  if (submitting.value) return
  if (mode.value === MATERIAL_RETURN_MODES.WORK_ORDER && !selectedWorkOrders.value.length) {
    message.warning('请选择工单')
    return
  }
  if (mode.value === MATERIAL_RETURN_MODES.REQUISITION && !selectedReqs.value.length) {
    message.warning('请选择领料单')
    return
  }
  const picked = lines.value.filter((l) => Number(l.returnQty) > 0)
  if (picked.some((line) => !String(line.returnWarehouse || '').trim())) {
    message.warning('请选择退回仓库')
    return
  }
  submitting.value = true
  const selected = selectedWorkOrders.value
  const reqs = selectedReqs.value
  const req = reqs[0] || null
  const reqWorkOrders = reqs.flatMap((item) => item.workOrders || [])
  const result = submitMaterialReturn({
    mode: mode.value,
    workOrderId: selected[0]?.id || req?.workOrderId || '',
    workOrderCode: selected.length
      ? selected.map((wo) => wo.code).join('、')
      : form.workOrderCode || req?.workOrderCode || '',
    workOrders: selected.length
      ? selected.map((wo) => ({ id: wo.id, code: wo.code, productName: wo.productName }))
      : reqWorkOrders,
    req,
    reqs,
    materialReqId: req?.id || '',
    materialReqNo: reqs.map((item) => item.reqNo).filter(Boolean).join('、'),
    workshop: form.workshop,
    fromWarehouse: form.fromWarehouse,
    reason: form.reason,
    remark: form.remark,
    lines: picked,
    applicant: '管理员',
  })
  submitting.value = false
  if (!result.ok) {
    message.warning(result.message || '提交失败')
    return
  }
  message.success(
    result.record.auditStatus === '审核通过'
      ? `已提交并自动通过 ${result.record.returnNo}`
      : `已提交 ${result.record.returnNo}，待审核`,
  )
  router.push(`/production/material-return/${result.record.id}`)
}
</script>

<style lang="less" scoped>
.section-card {
  margin-bottom: 8px;
  padding: 12px 16px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
}

.section-title {
  margin-bottom: 8px;
  font-size: 16px;
  font-weight: 600;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;

  .section-title {
    margin-bottom: 0;
  }
}

.mode-hint {
  margin-top: 8px;
  color: #4e5969;
  font-size: 13px;
}

.wo-pick-table {
  margin-bottom: 8px;
}

.add-wo-btn {
  margin-top: 4px;
}

.selected-tip {
  margin-top: 8px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.65);
}

.wo-product-cell {
  line-height: 1.4;
  padding: 2px 0;
}

.wo-product-name {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.88);
}

.wo-product-meta {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
</style>
