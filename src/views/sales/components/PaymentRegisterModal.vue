<template>
  <a-modal
    :open="open"
    :title="modalTitle"
    :width="modalWidth"
    wrap-class-name="payment-register-modal-wrap"
    destroy-on-close
    :mask-closable="false"
    :confirm-loading="submitting"
    @cancel="handleCancel"
  >
    <a-form layout="inline" class="horizontal-form payment-register-form" :model="form">
      <div class="modal-basic-card">
        <div class="section-title">基本信息</div>
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col v-if="showTarget" :span="8">
            <a-form-item label="挂接对象" required>
              <a-radio-group
                v-model:value="form.linkType"
                :options="paymentLinkTypeOptions"
                :disabled="targetLocked"
                size="small"
                @change="onLinkTypeChange"
              />
            </a-form-item>
          </a-col>
          <a-col v-if="showTarget" :span="8">
            <a-form-item v-if="isContractLink" label="合同" required>
              <a-select
                v-model:value="form.contractNo"
                show-search
                :options="contractOpts"
                placeholder="选择合同"
                size="small"
                :disabled="targetLocked"
                @change="onContractChange"
              />
            </a-form-item>
            <a-form-item v-else label="销售订单" required>
              <a-select
                v-model:value="form.salesOrderNo"
                show-search
                :options="orderOpts"
                placeholder="选择销售订单"
                size="small"
                :disabled="targetLocked"
                @change="onOrderChange"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="回款节点" :required="isContractLink">
              <a-select
                v-model:value="form.nodeName"
                allow-clear
                :options="nodeOpts"
                :placeholder="isContractLink ? '请选择节点' : '选填，可不指定节点'"
                size="small"
                :disabled="nodeLocked"
                @change="onNodeChange"
              />
            </a-form-item>
          </a-col>
        </a-row>

        <div v-if="registerSummaryCards" class="node-summary">
          <div class="node-summary-item">
            <div class="node-summary-label">计划节点</div>
            <div class="node-summary-value">{{ registerSummaryCards.nodeLabel }}</div>
          </div>
          <div class="node-summary-item">
            <div class="node-summary-label">计划金额</div>
            <div class="node-summary-value">¥ {{ formatMoney(registerSummaryCards.planAmount) }}</div>
          </div>
          <div class="node-summary-item">
            <div class="node-summary-label">已回</div>
            <div class="node-summary-value">¥ {{ formatMoney(registerSummaryCards.paid) }}</div>
          </div>
          <div class="node-summary-item">
            <div class="node-summary-label">待收</div>
            <div class="node-summary-value">¥ {{ formatMoney(registerSummaryCards.unpaid) }}</div>
          </div>
          <div class="node-summary-item">
            <div class="node-summary-label">已开票</div>
            <div class="node-summary-value">¥ {{ formatMoney(registerSummaryCards.invoiceAmount) }}</div>
          </div>
          <div class="node-summary-item">
            <div class="node-summary-label">待开票</div>
            <div class="node-summary-value">¥ {{ formatMoney(registerSummaryCards.remainInvoice) }}</div>
          </div>
        </div>

        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="showHangMode ? 12 : 24">
            <a-form-item label="登记内容" required>
              <a-checkbox v-model:checked="form.registerPayment">登记回款</a-checkbox>
              <a-checkbox v-model:checked="form.registerInvoice">登记开票</a-checkbox>
            </a-form-item>
          </a-col>
          <a-col v-if="showHangMode" :span="12">
            <a-form-item label="回款挂接" required>
              <a-radio-group
                v-model:value="form.hangMode"
                :options="hangModeOptions"
                size="small"
                @change="onHangModeChange"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </div>

      <div v-if="showPaymentBox" class="modal-basic-card">
        <div class="section-title">回款</div>
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="8">
            <a-form-item label="回款金额" required>
              <a-input-number
                v-model:value="form.amount"
                :min="0.01"
                :precision="2"
                :controls="false"
                size="small"
                placeholder="请输入"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="回款方式">
              <a-select
                v-model:value="form.paymentMethod"
                allow-clear
                placeholder="请选择"
                :options="paymentMethodOptions"
                size="small"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="到账日期">
              <a-date-picker v-model:value="form.receivedAt" size="small" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item">
              <a-input v-model:value="form.remark" allow-clear placeholder="选填" size="small" />
            </a-form-item>
          </a-col>
        </a-row>
      </div>

      <div v-if="showOrderAlloc" class="modal-basic-card">
        <div class="section-title-row">
          <div class="section-title">关联销售订单</div>
          <a-button size="small" type="link" @click="openOrderPicker">添加销售订单</a-button>
        </div>
        <PaymentLinkedOrderAllocPanel
          ref="orderAllocPanelRef"
          v-model="form.orderAllocs"
          :contract-no="form.contractNo"
          :payment-amount="allocPaymentAmount"
          :preferred-customer-name="registerCustomerName"
          :auto-load-contract-orders="false"
          :show-remain-alloc="false"
          :show-alloc-amount="form.registerPayment && hangOrder"
          hide-title
          @added="onOrdersAdded"
          @removed="onOrderRemoved"
        />
        <div v-if="form.registerPayment && hangOrder" class="alloc-sum-tip">
          回款金额 = 各订单本次回款合计：¥ {{ formatMoney(orderAllocTotal) }}
        </div>
      </div>

      <div v-if="showDeliveryAlloc" class="modal-basic-card">
        <div class="section-title-row">
          <div class="section-title">关联发货申请</div>
          <a-button size="small" type="link" @click="openDeliveryPicker">添加发货单</a-button>
        </div>
        <PaymentOrderDeliveryPanel
          ref="deliveryPanelRef"
          v-model="form.deliveryAllocs"
          :sales-order-no="isContractLink ? '' : form.salesOrderNo"
          :sales-order-nos="deliveryPreferredOrderNos"
          :customer-name="registerCustomerName"
          :auto-fill="!isContractLink"
          :show-sales-order-no="isContractLink"
          hide-title
          @removed="onDeliveryRemoved"
          @picked="onDeliveriesPicked"
        />
        <div v-if="form.registerPayment" class="alloc-sum-tip">
          回款金额 = 发货单本次回款合计：¥ {{ formatMoney(deliveryAllocTotal) }}
        </div>
      </div>

      <template v-if="form.registerInvoice">
        <div v-for="(inv, index) in form.invoices" :key="inv.key" class="modal-basic-card">
          <div class="section-title-row">
            <div class="section-title">{{ form.invoices.length > 1 ? `开票 ${index + 1}` : '开票' }}</div>
            <a v-if="form.invoices.length > 1" @click="removeInvoice(index)">移除</a>
          </div>
          <a-row :gutter="[12, 8]" style="width: 100%">
            <a-col :span="8">
              <a-form-item label="开票金额">
                <a-input-number
                  v-model:value="inv.amount"
                  :min="0"
                  :precision="2"
                  :controls="false"
                  size="small"
                  placeholder="金额或发票号至少填一项"
                  @change="() => onInvoiceAmountOrRateChange(inv)"
                />
              </a-form-item>
            </a-col>
            <a-col :span="8">
              <a-form-item label="发票号码">
                <a-input
                  v-model:value="inv.invoiceNo"
                  allow-clear
                  placeholder="请输入发票号码"
                  size="small"
                />
              </a-form-item>
            </a-col>
            <a-col :span="8">
              <a-form-item label="开票日期">
                <a-date-picker v-model:value="inv.invoiceDate" size="small" />
              </a-form-item>
            </a-col>
            <a-col :span="8">
              <a-form-item label="税率">
                <div class="tax-rate-field">
                  <a-input-number
                    v-model:value="inv.taxRate"
                    :min="0"
                    :max="100"
                    :precision="2"
                    :controls="false"
                    size="small"
                    placeholder="选填"
                    @change="() => onInvoiceAmountOrRateChange(inv)"
                  />
                  <span class="tax-rate-suffix">%</span>
                </div>
              </a-form-item>
            </a-col>
            <a-col :span="8">
              <a-form-item label="税额">
                <a-input-number
                  v-model:value="inv.taxAmount"
                  :min="0"
                  :precision="2"
                  :controls="false"
                  size="small"
                  placeholder="选填"
                  @change="inv.taxEdited = true"
                />
              </a-form-item>
            </a-col>
            <a-col v-if="needCoverOrders" :span="8">
              <a-form-item label="覆盖订单" required>
                <a-select
                  v-model:value="inv.coverOrderNos"
                  mode="multiple"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="coverOrderOpts"
                  :max-tag-count="2"
                  :max-tag-placeholder="coverTagPlaceholder"
                />
              </a-form-item>
            </a-col>
            <a-col v-if="needCoverDeliveries" :span="8">
              <a-form-item label="覆盖发货单" required>
                <a-select
                  v-model:value="inv.coverDeliveryCodes"
                  mode="multiple"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="coverDeliveryOpts"
                  :max-tag-count="2"
                  :max-tag-placeholder="coverTagPlaceholder"
                />
              </a-form-item>
            </a-col>
            <a-col :span="24">
              <a-form-item label="备注" class="remark-item">
                <a-input v-model:value="inv.remark" allow-clear placeholder="选填" size="small" />
              </a-form-item>
            </a-col>
          </a-row>
        </div>
        <a class="add-invoice-link" @click="addInvoice">再加一张发票</a>
      </template>
    </a-form>

    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" :loading="submitting" @click="handleOk">登记</a-button>
    </template>
  </a-modal>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { Modal, message } from 'ant-design-vue'
import {
  CONTRACT_CASH_DIRECTION,
  CONTRACT_PAYMENT_STATUS,
  CONTRACT_STATUS,
  CONTRACT_TYPE,
  PAYMENT_LINK_TYPE,
  paymentLinkTypeOptions,
  paymentMethodOptions,
} from '@/constants/salesContract'
import {
  buildContractPaymentSummary,
  buildSalesOrderPaymentSummary,
  registerSalesPaymentAndInvoices,
  salesPaymentState,
} from '@/store/salesPaymentStore'
import { getPresetPaymentNodes } from '@/store/contractPaymentNodePresetStore'
import { getOrderPresetPaymentNodes } from '@/store/salesOrderPaymentNodePresetStore'
import { getSalesContractByNo, salesContractState } from '@/store/salesContractStore'
import { findSalesOrderByOrderNo, salesOrderState } from '@/store/salesOrderStore'
import PaymentLinkedOrderAllocPanel from './PaymentLinkedOrderAllocPanel.vue'
import PaymentOrderDeliveryPanel from './PaymentOrderDeliveryPanel.vue'
import { buildPaymentOrderAllocRow, positiveAllocations, sumAllocAmounts } from '@/utils/paymentOrderAlloc'
import {
  buildDeliveryAllocRowsForSalesOrder,
  groupDeliveryAllocsBySalesOrder,
  sumDeliveryAllocAmounts,
  toPaymentDeliveryAllocs,
} from '@/utils/paymentDeliveryAlloc'
import {
  PAYMENT_HANG_MODE,
  contractHangModeOptions,
  isPlanCleared,
  orderHangModeOptions,
} from '@/utils/paymentRegister'

defineOptions({ name: 'PaymentRegisterModal' })

const props = defineProps({
  open: { type: Boolean, default: false },
  summary: { type: Object, default: null },
  node: { type: Object, default: null },
  preferOrderTab: { type: Boolean, default: false },
  lockTarget: { type: Boolean, default: false },
  /** 合同回款详情打开时，默认同时勾选登记回款与登记开票 */
  defaultBoth: { type: Boolean, default: false },
})

const emit = defineEmits(['update:open', 'saved'])

const DEFAULT_TAX_RATE = 13
const modalWidth = '90vw'

const form = reactive({
  linkType: PAYMENT_LINK_TYPE.CONTRACT,
  contractNo: undefined,
  salesOrderNo: undefined,
  nodeName: undefined,
  registerPayment: true,
  registerInvoice: true,
  hangMode: PAYMENT_HANG_MODE.CONTRACT,
  amount: null,
  paymentMethod: undefined,
  receivedAt: dayjs(),
  remark: '',
  orderAllocs: [],
  deliveryAllocs: [],
  invoices: [],
})

const submitting = ref(false)
const snapshot = ref('')
const dismissedDeliveryIds = ref(new Set())
const orderAllocPanelRef = ref(null)
const deliveryPanelRef = ref(null)
let invoiceSeq = 1

const showTarget = computed(() => !props.node)
const targetLocked = computed(() => Boolean(props.lockTarget && props.summary) || Boolean(props.node))
const nodeLocked = computed(() => Boolean(props.node?.name))
const isContractLink = computed(() => form.linkType === PAYMENT_LINK_TYPE.CONTRACT)
const showHangMode = computed(() =>
  isContractLink.value ? Boolean(form.contractNo) : Boolean(form.salesOrderNo),
)
const hangModeOptions = computed(() =>
  isContractLink.value ? contractHangModeOptions : orderHangModeOptions,
)
const hangContract = computed(
  () => isContractLink.value && form.hangMode === PAYMENT_HANG_MODE.CONTRACT,
)
const hangOrder = computed(() => form.hangMode === PAYMENT_HANG_MODE.SALES_ORDER)
const hangDelivery = computed(() => form.hangMode === PAYMENT_HANG_MODE.DELIVERY)
const showPaymentBox = computed(
  () => form.registerPayment && (hangContract.value || (!isContractLink.value && hangOrder.value)),
)
const showOrderAlloc = computed(
  () => isContractLink.value && (hangOrder.value || hangDelivery.value) && Boolean(form.contractNo),
)
const showDeliveryAlloc = computed(() => {
  if (hangDelivery.value && isContractLink.value) return Boolean(form.contractNo)
  if (hangDelivery.value && !isContractLink.value) return Boolean(form.salesOrderNo)
  return false
})
const needCoverOrders = computed(() => isContractLink.value && (hangOrder.value || hangDelivery.value))
const needCoverDeliveries = computed(() => hangDelivery.value)
const orderAllocTotal = computed(() => sumAllocAmounts(form.orderAllocs))
const deliveryAllocTotal = computed(() => sumDeliveryAllocAmounts(form.deliveryAllocs))
const allocPaymentAmount = computed(() =>
  hangOrder.value ? orderAllocTotal.value : hangDelivery.value ? deliveryAllocTotal.value : form.amount,
)
const deliveryPreferredOrderNos = computed(() => {
  if (isContractLink.value) return (form.orderAllocs || []).map((r) => r.orderNo).filter(Boolean)
  return form.salesOrderNo ? [form.salesOrderNo] : []
})
const coverOrderOpts = computed(() =>
  (form.orderAllocs || []).map((r) => ({ label: r.orderNo, value: r.orderNo })),
)
const coverDeliveryOpts = computed(() =>
  (form.deliveryAllocs || [])
    .filter((r) => r.deliveryCode && r.deliveryCode !== '—')
    .map((r) => ({ label: r.deliveryCode, value: r.deliveryCode })),
)

const modalTitle = computed(() => {
  if (form.registerPayment && form.registerInvoice) return '登记回款与开票'
  if (form.registerPayment) return '登记回款'
  if (form.registerInvoice) return '登记开票'
  return '登记'
})

const contractOpts = computed(() =>
  salesContractState.contracts
    .filter((c) => c.status === CONTRACT_STATUS.ACTIVE || c.status === CONTRACT_STATUS.COMPLETED)
    .filter((c) => c.cashDirection !== CONTRACT_CASH_DIRECTION.EXPENSE)
    .map((c) => ({
      label: `${c.contractNo} · ${c.customerName || ''}`,
      value: c.contractNo,
    })),
)

const orderOpts = computed(() =>
  salesOrderState.orders.map((o) => ({
    label: `${o.orderNo} · ${o.customerName || ''}`,
    value: o.orderNo,
  })),
)

const registerCustomerName = computed(() => {
  if (isContractLink.value && form.contractNo) {
    return getSalesContractByNo(form.contractNo)?.customerName || props.summary?.customerName || ''
  }
  if (form.salesOrderNo) {
    return findSalesOrderByOrderNo(form.salesOrderNo)?.customerName || props.summary?.customerName || ''
  }
  return props.summary?.customerName || ''
})

const registerPlanSummary = computed(() => {
  void salesPaymentState.payments
  void salesPaymentState.plans
  void salesPaymentState.invoices
  if (isContractLink.value && form.contractNo) {
    const c = getSalesContractByNo(form.contractNo)
    return c ? buildContractPaymentSummary(c) : props.summary
  }
  if (!isContractLink.value && form.salesOrderNo) {
    const o = findSalesOrderByOrderNo(form.salesOrderNo)
    return o ? buildSalesOrderPaymentSummary(o) : props.summary
  }
  return props.summary
})

const currentPlanRows = computed(() => {
  if (props.summary?.planRows?.length) return props.summary.planRows
  return registerPlanSummary.value?.planRows || []
})

const activeNode = computed(() => {
  if (props.node) return props.node
  return currentPlanRows.value.find((n) => n.name === form.nodeName) || null
})

const registerSummaryCards = computed(() => {
  const summary = registerPlanSummary.value
  if (!summary && !activeNode.value) return null
  const node = activeNode.value
  if (node) {
    return {
      nodeLabel: node.name || '—',
      planAmount: node.planAmount,
      paid: node.paid,
      unpaid: node.unpaid,
      invoiceAmount: node.invoiceAmount,
      remainInvoice: remainingInvoiceAmount(node) || 0,
    }
  }
  if (!summary) return null
  const nodeTotal = Number(summary.nodeTotal) || (summary.planRows || []).length || 0
  const planAmount = summary.planTotal
  const invoiceAmount = summary.invoiceTotal
  return {
    nodeLabel: nodeTotal > 0 ? `全部（${summary.nodeProgress || `${nodeTotal} 节点`}）` : '全部',
    planAmount,
    paid: summary.paidTotal,
    unpaid: summary.unpaidTotal,
    invoiceAmount,
    remainInvoice: Math.max(0, round2((Number(planAmount) || 0) - (Number(invoiceAmount) || 0))),
  }
})

function nodeSelectOptions(nodes = []) {
  const seen = new Set()
  return (nodes || [])
    .map((n) => String(n?.name || n || '').trim())
    .filter((name) => {
      if (!name || seen.has(name)) return false
      seen.add(name)
      return true
    })
    .map((name) => ({ label: name, value: name }))
}

const nodeOpts = computed(() => {
  if (props.summary?.planRows?.length) return nodeSelectOptions(props.summary.planRows)
  if (isContractLink.value && form.contractNo) {
    const contract = getSalesContractByNo(form.contractNo)
    const fromContract = nodeSelectOptions(contract?.paymentNodes)
    if (fromContract.length) return fromContract
    return nodeSelectOptions(
      getPresetPaymentNodes(
        contract?.contractType || CONTRACT_TYPE.STANDARD,
        CONTRACT_CASH_DIRECTION.INCOME,
      ),
    )
  }
  const order = form.salesOrderNo ? findSalesOrderByOrderNo(form.salesOrderNo) : null
  const contract = order?.contractNo ? getSalesContractByNo(order.contractNo) : null
  if (contract) {
    const fromContract = nodeSelectOptions(contract?.paymentNodes)
    if (fromContract.length) return fromContract
    return nodeSelectOptions(
      getPresetPaymentNodes(
        contract?.contractType || CONTRACT_TYPE.STANDARD,
        CONTRACT_CASH_DIRECTION.INCOME,
      ),
    )
  }
  return nodeSelectOptions(getOrderPresetPaymentNodes())
})

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

function formatMoney(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function calcTax(amount, rate) {
  const a = Number(amount) || 0
  const r = Number(rate)
  if (!(a > 0) || !Number.isFinite(r) || r < 0) return null
  return round2((a * r) / (100 + r))
}

function coverTagPlaceholder(omitted) {
  return `+${(omitted || []).length}`
}

function remainingInvoiceAmount(node) {
  if (!node) return null
  const remain = round2((Number(node.planAmount) || 0) - (Number(node.invoiceAmount) || 0))
  return remain > 0 ? remain : null
}

function createInvoiceDraft(node) {
  const amount = remainingInvoiceAmount(node)
  return {
    key: `inv-${invoiceSeq++}`,
    amount,
    invoiceNo: '',
    invoiceDate: dayjs(),
    taxRate: DEFAULT_TAX_RATE,
    taxAmount: calcTax(amount, DEFAULT_TAX_RATE),
    taxEdited: false,
    remark: '',
    coverOrderNos: [],
    coverDeliveryCodes: [],
  }
}

function defaultHangMode(linkType) {
  return linkType === PAYMENT_LINK_TYPE.SALES_ORDER
    ? PAYMENT_HANG_MODE.SALES_ORDER
    : PAYMENT_HANG_MODE.CONTRACT
}

function shouldDefaultInvoiceOnly(summary, node) {
  if (node && isPlanCleared(node)) return true
  if (summary?.paymentStatus === CONTRACT_PAYMENT_STATUS.CLEARED) return true
  return false
}

function serializeForm() {
  return JSON.stringify({
    ...form,
    receivedAt: form.receivedAt ? form.receivedAt.format('YYYY-MM-DD') : '',
    invoices: (form.invoices || []).map((inv) => ({
      ...inv,
      invoiceDate: inv.invoiceDate ? inv.invoiceDate.format('YYYY-MM-DD') : '',
    })),
  })
}

function isDirty() {
  return snapshot.value && serializeForm() !== snapshot.value
}

function resetAllocs() {
  form.orderAllocs = []
  form.deliveryAllocs = []
  dismissedDeliveryIds.value = new Set()
}

function applyOrderDeliveries(orderNo, { force = false } = {}) {
  const no = String(orderNo || '').trim()
  if (!no) return
  const exist = new Set((form.deliveryAllocs || []).map((r) => String(r.id)))
  const next = (form.deliveryAllocs || []).slice()
  buildDeliveryAllocRowsForSalesOrder(no).forEach((row) => {
    const id = String(row.id)
    if (!force && dismissedDeliveryIds.value.has(id)) return
    if (exist.has(id)) return
    next.push({ ...row, salesOrderNo: row.salesOrderNo || no, manual: false })
    exist.add(id)
  })
  form.deliveryAllocs = next
}

function ensureOrderRow(orderNo) {
  const no = String(orderNo || '').trim()
  if (!no) return
  if ((form.orderAllocs || []).some((r) => r.orderNo === no)) return
  form.orderAllocs = [...(form.orderAllocs || []), buildPaymentOrderAllocRow(no, null)]
}

function resetForm() {
  invoiceSeq = 1
  const summary = props.summary
  const node = props.node
  const isOrder =
    summary?.linkType === PAYMENT_LINK_TYPE.SALES_ORDER ||
    (!summary?.contractNo && Boolean(summary?.salesOrderNo)) ||
    props.preferOrderTab
  form.linkType = isOrder ? PAYMENT_LINK_TYPE.SALES_ORDER : PAYMENT_LINK_TYPE.CONTRACT
  form.contractNo = isOrder ? undefined : summary?.contractNo || undefined
  form.salesOrderNo = isOrder ? summary?.salesOrderNo || summary?.displayNo || undefined : undefined
  form.nodeName = node?.name || undefined
  const invoiceOnly = props.defaultBoth ? false : shouldDefaultInvoiceOnly(summary, node)
  form.registerPayment = !invoiceOnly
  form.registerInvoice = true
  if (!invoiceOnly) form.registerInvoice = true
  form.hangMode = defaultHangMode(form.linkType)
  form.paymentMethod = undefined
  form.receivedAt = dayjs()
  form.remark = ''
  resetAllocs()
  if (!node && summary?.planRows?.length) {
    const unpaid = summary.planRows.find((n) => (Number(n.unpaid) || 0) > 0)
    const remainInvoice = summary.planRows.find((n) => remainingInvoiceAmount(n) > 0)
    form.nodeName = (invoiceOnly ? remainInvoice?.name : unpaid?.name) || summary.planRows[0]?.name
  }
  const active = node || currentPlanRows.value.find((n) => n.name === form.nodeName) || null
  form.amount =
    form.registerPayment && (Number(active?.unpaid) || 0) > 0 ? Number(active.unpaid) : null
  form.invoices = [createInvoiceDraft(active)]
  if (!isContractLink.value && hangDelivery.value && form.salesOrderNo) {
    form.deliveryAllocs = buildDeliveryAllocRowsForSalesOrder(form.salesOrderNo)
  }
  snapshot.value = serializeForm()
}

watch(
  () => [props.open, props.summary, props.node],
  () => {
    if (props.open) resetForm()
  },
)

function onLinkTypeChange() {
  form.contractNo = undefined
  form.salesOrderNo = undefined
  form.nodeName = undefined
  form.amount = null
  form.hangMode = defaultHangMode(form.linkType)
  resetAllocs()
}

function onContractChange() {
  form.nodeName = undefined
  form.amount = null
  form.hangMode = PAYMENT_HANG_MODE.CONTRACT
  resetAllocs()
}

function onOrderChange() {
  form.nodeName = undefined
  form.amount = null
  form.hangMode = PAYMENT_HANG_MODE.SALES_ORDER
  resetAllocs()
}

function onHangModeChange() {
  resetAllocs()
  form.amount = showPaymentBox.value ? form.amount : null
  if (!isContractLink.value && hangDelivery.value && form.salesOrderNo) {
    form.deliveryAllocs = buildDeliveryAllocRowsForSalesOrder(form.salesOrderNo)
  }
  form.invoices.forEach((inv) => {
    inv.coverOrderNos = []
    inv.coverDeliveryCodes = []
  })
}

function onNodeChange() {
  const node = activeNode.value
  if (form.registerPayment && (Number(node?.unpaid) || 0) > 0 && showPaymentBox.value) {
    form.amount = Number(node.unpaid)
  }
  if (form.invoices.length === 1 && !form.invoices[0].invoiceNo) {
    const remain = remainingInvoiceAmount(node)
    form.invoices[0].amount = remain
    if (!form.invoices[0].taxEdited) {
      form.invoices[0].taxAmount = calcTax(remain, form.invoices[0].taxRate)
    }
  }
}

function onOrdersAdded(orderNos) {
  if (!hangDelivery.value) return
  ;(orderNos || []).forEach((no) => {
    const ids = buildDeliveryAllocRowsForSalesOrder(no).map((r) => String(r.id))
    ids.forEach((id) => dismissedDeliveryIds.value.delete(id))
    applyOrderDeliveries(no, { force: true })
  })
}

function onOrderRemoved(orderNo) {
  if (!hangDelivery.value) return
  form.deliveryAllocs = (form.deliveryAllocs || []).filter((r) => r.salesOrderNo !== orderNo)
}

function onDeliveryRemoved(row) {
  if (!row?.id) return
  dismissedDeliveryIds.value.add(String(row.id))
}

function onDeliveriesPicked(picked) {
  if (!isContractLink.value || !hangDelivery.value) return
  ;(picked || []).forEach((p) => {
    const id = String(p.id || p.deliveryCode || '')
    if (id) dismissedDeliveryIds.value.delete(id)
    if (p.salesOrderNo) ensureOrderRow(p.salesOrderNo)
  })
}

function onInvoiceAmountOrRateChange(inv) {
  if (inv.taxEdited) return
  inv.taxAmount = calcTax(inv.amount, inv.taxRate)
}

function openOrderPicker() {
  orderAllocPanelRef.value?.openAdd()
}

function openDeliveryPicker() {
  deliveryPanelRef.value?.openPicker()
}

function addInvoice() {
  form.invoices.push(createInvoiceDraft(null))
}

function removeInvoice(index) {
  form.invoices.splice(index, 1)
}

function closeModal() {
  emit('update:open', false)
}

function handleCancel() {
  if (!isDirty()) {
    closeModal()
    return
  }
  Modal.confirm({
    title: '内容未保存，确认离开？',
    okText: '离开',
    cancelText: '继续编辑',
    onOk: closeModal,
  })
}

function fail(text) {
  message.warning(text)
  return false
}

function validateAndBuild() {
  if (!form.registerPayment && !form.registerInvoice) {
    return fail('请至少勾选登记回款或登记开票')
  }
  if (isContractLink.value && !form.contractNo) return fail('请选择合同')
  if (!isContractLink.value && !form.salesOrderNo) return fail('请选择销售订单')
  if (isContractLink.value && !form.nodeName) return fail('请选择回款节点')

  const receivedAt = form.receivedAt ? form.receivedAt.format('YYYY-MM-DD') : ''
  const payments = []
  const invoices = []
  const nodeName = props.node?.name || form.nodeName || ''

  if (form.registerPayment) {
    if (hangContract.value) {
      if (!(Number(form.amount) > 0)) return fail('请填写回款金额')
      payments.push({
        linkType: PAYMENT_LINK_TYPE.CONTRACT,
        contractNo: form.contractNo,
        salesOrderNos: [],
        salesOrderNo: '',
        nodeName,
        amount: form.amount,
        paymentMethod: form.paymentMethod || '',
        receivedAt,
        remark: form.remark,
        deliveryAllocs: [],
      })
    } else if (isContractLink.value && hangOrder.value) {
      const splits = positiveAllocations(form.orderAllocs)
      const total = sumAllocAmounts(form.orderAllocs)
      if (!(total > 0) || !splits.length) return fail('各订单本次回款合计必须大于 0')
      splits.forEach((split) => {
        payments.push({
          linkType: PAYMENT_LINK_TYPE.CONTRACT,
          contractNo: form.contractNo,
          salesOrderNos: [split.salesOrderNo],
          salesOrderNo: split.salesOrderNo,
          nodeName,
          amount: split.amount,
          paymentMethod: form.paymentMethod || '',
          receivedAt,
          remark: form.remark
            ? `${form.remark}（订单 ${split.salesOrderNo}）`
            : `合同回款拆分 · ${split.salesOrderNo}`,
          deliveryAllocs: [],
        })
      })
    } else if (hangDelivery.value) {
      const total = sumDeliveryAllocAmounts(form.deliveryAllocs)
      if (!(total > 0)) return fail('发货单本次回款合计必须大于 0')
      if (isContractLink.value) {
        const groups = groupDeliveryAllocsBySalesOrder(form.deliveryAllocs)
        if (!groups.length) return fail('请为发货单填写本次回款，并确认已关联销售订单')
        groups.forEach((group) => {
          payments.push({
            linkType: PAYMENT_LINK_TYPE.CONTRACT,
            contractNo: form.contractNo,
            salesOrderNos: [group.salesOrderNo],
            salesOrderNo: group.salesOrderNo,
            nodeName,
            amount: group.amount,
            paymentMethod: form.paymentMethod || '',
            receivedAt,
            remark: form.remark
              ? `${form.remark}（订单 ${group.salesOrderNo}）`
              : `合同回款拆分 · ${group.salesOrderNo}`,
            deliveryAllocs: group.deliveryAllocs,
          })
        })
      } else {
        payments.push({
          linkType: PAYMENT_LINK_TYPE.SALES_ORDER,
          contractNo: '',
          salesOrderNos: [form.salesOrderNo],
          salesOrderNo: form.salesOrderNo,
          nodeName,
          amount: total,
          paymentMethod: form.paymentMethod || '',
          receivedAt,
          remark: form.remark,
          deliveryAllocs: toPaymentDeliveryAllocs(form.deliveryAllocs),
        })
      }
    } else {
      if (!(Number(form.amount) > 0)) return fail('请填写回款金额')
      payments.push({
        linkType: PAYMENT_LINK_TYPE.SALES_ORDER,
        contractNo: '',
        salesOrderNos: [form.salesOrderNo],
        salesOrderNo: form.salesOrderNo,
        nodeName,
        amount: form.amount,
        paymentMethod: form.paymentMethod || '',
        receivedAt,
        remark: form.remark,
        deliveryAllocs: [],
      })
    }
  }

  if (form.registerInvoice) {
    if (!form.invoices.length) return fail('请至少登记一张发票')
    for (let i = 0; i < form.invoices.length; i += 1) {
      const inv = form.invoices[i]
      const invoiceNo = String(inv.invoiceNo || '').trim()
      if (!(Number(inv.amount) > 0) && !invoiceNo) {
        return fail(`发票 ${i + 1}：请填写开票金额或发票号码`)
      }
      if (needCoverOrders.value && !(inv.coverOrderNos || []).length) {
        return fail(`发票 ${i + 1}：请选择覆盖订单`)
      }
      if (needCoverDeliveries.value && !(inv.coverDeliveryCodes || []).length) {
        return fail(`发票 ${i + 1}：请选择覆盖发货单`)
      }
      const coverOrderNos = isContractLink.value
        ? inv.coverOrderNos || []
        : form.salesOrderNo
          ? [form.salesOrderNo]
          : []
      invoices.push({
        planId: activeNode.value?.id || props.node?.id || '',
        node: activeNode.value || props.node,
        linkType: isContractLink.value ? PAYMENT_LINK_TYPE.CONTRACT : PAYMENT_LINK_TYPE.SALES_ORDER,
        contractNo: isContractLink.value ? form.contractNo : '',
        salesOrderNo: isContractLink.value ? coverOrderNos[0] || '' : form.salesOrderNo,
        salesOrderNos: coverOrderNos,
        deliveryCodes: inv.coverDeliveryCodes || [],
        customerName: registerCustomerName.value,
        nodeName,
        amount: inv.amount,
        taxRate: inv.taxRate,
        taxAmount: inv.taxAmount,
        invoiceNo,
        invoiceDate: inv.invoiceDate ? inv.invoiceDate.format('YYYY-MM-DD') : '',
        remark: inv.remark,
      })
    }
  }

  return { payments, invoices }
}

function handleOk() {
  const built = validateAndBuild()
  if (!built) return
  submitting.value = true
  try {
    const res = registerSalesPaymentAndInvoices(built)
    if (!res.ok) {
      message.warning(res.message || '登记失败，已撤回本次写入')
      return
    }
    const parts = []
    if (built.payments.length) parts.push('回款')
    if (built.invoices.length) parts.push('开票')
    message.success(`${parts.join('与')}已登记`)
    snapshot.value = serializeForm()
    emit('saved')
    closeModal()
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="less" scoped>
.payment-register-form {
  display: block;
  width: 100%;
  max-height: calc(90vh - 140px);
  overflow: auto;
}

.modal-basic-card {
  width: 100%;

  :deep(.ant-radio-group),
  :deep(.ant-checkbox-wrapper) {
    white-space: nowrap;
  }

  :deep(.ant-checkbox-wrapper + .ant-checkbox-wrapper) {
    margin-inline-start: 16px;
  }

  .section-title-row .section-title {
    margin: 0;
  }
}

.node-summary {
  display: flex;
  gap: 0;
  margin: 12px 0;
  padding: 12px 4px;
  background: #f7f8fa;
  border: 1px solid #ebedf0;
  border-radius: 6px;
}

.node-summary-item {
  flex: 1;
  min-width: 0;
  padding: 0 16px;
  border-right: 1px solid #e8e8e8;

  &:last-child {
    border-right: none;
  }
}

.node-summary-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  line-height: 1.4;
  margin-bottom: 4px;
}

.node-summary-value {
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.88);
  line-height: 1.4;
  word-break: break-all;
}

.tax-rate-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.ant-input-number) {
    flex: 1;
    min-width: 0;
  }
}

.tax-rate-suffix {
  flex: none;
  color: rgba(0, 0, 0, 0.65);
  line-height: 32px;
}

.alloc-sum-tip {
  margin-top: 8px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.65);
}

.add-invoice-link {
  display: inline-block;
  width: auto;
  margin: 0 0 8px;
  color: var(--primary, #1677ff);
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
}
</style>

<style lang="less">
.payment-register-modal-wrap {
  .ant-modal {
    max-width: calc(100vw - 32px);
    padding-bottom: 0;
  }

  .ant-modal-content {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 48px);
  }

  .ant-modal-header,
  .ant-modal-footer {
    flex: none;
  }

  .ant-modal-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
  }
}
</style>
