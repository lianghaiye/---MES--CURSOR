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
          选择工单后带出该工单已领且仍可退的物料；未领过的 EBOM 物料不会出现。
        </template>
        <template v-else>选择已出库的原领料申请（含快速领料），带出可退明细。</template>
      </div>
    </div>

    <div class="section-card">
      <div class="section-title">基本信息</div>
      <a-form layout="inline" class="horizontal-form">
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col v-if="mode === MATERIAL_RETURN_MODES.WORK_ORDER" :span="8">
            <a-form-item label="关联工单" required>
              <a-select
                v-model:value="form.workOrderCode"
                size="small"
                show-search
                option-filter-prop="label"
                placeholder="请选择已领料工单"
                :options="issuedWorkOrderOpts"
                @change="onWorkOrderCodeChange"
              />
            </a-form-item>
          </a-col>
          <a-col v-else :span="8">
            <a-form-item label="原领料单" required>
              <a-select
                v-model:value="form.materialReqId"
                size="small"
                show-search
                option-filter-prop="label"
                placeholder="请选择已出库领料单"
                :options="reqOptions"
                @change="onReqChange"
              />
            </a-form-item>
          </a-col>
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
            <a-form-item label="退回仓库" required>
              <a-select
                v-model:value="form.returnWarehouse"
                size="small"
                show-search
                :options="warehouseOpts"
                placeholder="请选择退回仓库"
              />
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
        :scroll="{ x: 1200 }"
        :locale="{ emptyText: '请先选择工单或领料单，系统将带出可退物料' }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'returnQty'">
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
        </template>
      </a-table>
    </div>
  </FormCreateShell>
</template>

<script>
export default { name: 'MaterialReturnCreateView' }
</script>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import FormCreateShell from '@/components/FormCreateShell.vue'
import { useFormCreatePage } from '@/composables/useFormCreatePage'
import { workOrderState } from '@/store/workOrderStore'
import { assemblyWorkOrderState } from '@/store/assemblyWorkOrderStore'
import { outboundState } from '@/store/outboundStore'
import { listMobileMaterialReqs, getMobileMaterialReqById } from '@/store/mobileMaterialReqStore'
import { getWarehouseSelectOptions } from '@/store/warehouseStore'
import { listReturnableMaterialLines } from '@/utils/materialReturnQty'
import {
  submitMaterialReturn,
  listMaterialReturns,
  MATERIAL_RETURN_MODES,
} from '@/store/materialReturnStore'

const router = useRouter()
const { goBack } = useFormCreatePage('/production/material-return')

const mode = ref(MATERIAL_RETURN_MODES.WORK_ORDER)
const submitting = ref(false)
const selectedReq = ref(null)
const selectedWorkOrder = ref(null)
const lines = ref([])

const form = reactive({
  workOrderCode: '',
  materialReqId: undefined,
  workshop: '',
  fromWarehouse: '',
  returnWarehouse: '',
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

const reqOptions = computed(() =>
  listMobileMaterialReqs()
    .filter((r) => r.auditStatus === '审核通过' && ['已出库', '部分出库'].includes(r.outboundStatus))
    .map((r) => ({
      label: `${r.reqNo} ${r.productName || r.workshop || ''}`.trim(),
      value: r.id,
    })),
)

const lineColumns = [
  { title: '物料编码', dataIndex: 'itemCode', width: 120 },
  { title: '物料名称', dataIndex: 'itemName', width: 140 },
  { title: '规格型号', dataIndex: 'specModel', width: 120 },
  { title: '已领数量', key: 'issuedQty', width: 100, align: 'right' },
  { title: '已扣减', dataIndex: 'deductedQty', width: 80, align: 'right' },
  { title: '已退/占用', dataIndex: 'returnedQty', width: 90, align: 'right' },
  { title: '可退数量', key: 'returnableQty', width: 110, align: 'right' },
  { title: '退料数量', key: 'returnQty', width: 120 },
  { title: '出库仓', dataIndex: 'fromWarehouse', width: 120 },
  { title: '退回仓', dataIndex: 'returnWarehouse', width: 120 },
]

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
  form.returnWarehouse = returnable[0]?.returnWarehouse || form.returnWarehouse
}

function loadByWorkOrder(wo) {
  selectedWorkOrder.value = wo
  selectedReq.value = null
  form.workOrderCode = wo?.code || ''
  form.workshop = wo?.workCenter || wo?.workshop || ''
  const returnable = listReturnableMaterialLines({
    workOrderId: wo?.id,
    workOrderCode: wo?.code,
    returns: listMaterialReturns(),
  })
  fillLines(returnable)
  if (!returnable.length) message.info('该工单暂无可退物料，请确认领料已出库')
}

function onWorkOrderCodeChange(code) {
  const wo =
    findWorkOrderByCode(code) ||
    issuedWorkOrderOpts.value.find((o) => o.value === code)?.workOrder ||
    (code ? { id: '', code } : null)
  if (!wo) {
    form.workOrderCode = ''
    lines.value = []
    return
  }
  loadByWorkOrder({
    ...wo,
    id: wo.id || wo.workOrderId || '',
    code: wo.code || wo.workOrderCode || code,
  })
}

function onReqChange(id) {
  const req = getMobileMaterialReqById(id)
  selectedReq.value = req
  selectedWorkOrder.value = null
  form.materialReqId = id
  form.workshop = req?.workshop || ''
  form.workOrderCode = req?.workOrderCode || ''
  const returnable = listReturnableMaterialLines({
    req,
    workOrderId: req?.workOrderId,
    workOrderCode: req?.workOrderCode,
    returns: listMaterialReturns(),
  })
  fillLines(returnable)
  if (!returnable.length) message.info('该领料单暂无可退物料')
}

function onModeChange() {
  selectedReq.value = null
  selectedWorkOrder.value = null
  lines.value = []
  form.workOrderCode = ''
  form.materialReqId = undefined
  form.workshop = ''
  form.fromWarehouse = ''
  form.returnWarehouse = ''
}

function onSubmit() {
  if (submitting.value) return
  if (mode.value === MATERIAL_RETURN_MODES.WORK_ORDER && !selectedWorkOrder.value) {
    message.warning('请选择工单')
    return
  }
  if (mode.value === MATERIAL_RETURN_MODES.REQUISITION && !selectedReq.value) {
    message.warning('请选择原领料单')
    return
  }
  const picked = lines.value.filter((l) => Number(l.returnQty) > 0)
  submitting.value = true
  const wo = selectedWorkOrder.value
  const req = selectedReq.value
  const result = submitMaterialReturn({
    mode: mode.value,
    workOrderId: wo?.id || req?.workOrderId || '',
    workOrderCode: wo?.code || req?.workOrderCode || '',
    workOrders: wo
      ? [{ id: wo.id, code: wo.code, productName: wo.productName }]
      : req?.workOrders || [],
    req,
    materialReqId: req?.id || '',
    materialReqNo: req?.reqNo || '',
    workshop: form.workshop,
    fromWarehouse: form.fromWarehouse,
    returnWarehouse: form.returnWarehouse,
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

.mode-hint {
  margin-top: 8px;
  color: #4e5969;
  font-size: 13px;
}
</style>
