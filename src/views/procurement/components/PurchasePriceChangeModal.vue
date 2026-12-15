<template>
  <!-- 弹窗 / 整页双模式：pageMode 时用于采购变更管理发起与审核 -->
  <FormCreateShell
    :page-mode="pageMode"
    :content-only="pageMode && readOnly"
    :open="open"
    :title="shellTitle"
    width="96%"
    :mask-closable="false"
    destroy-on-close
    class="price-change-form-shell"
    @cancel="handleCancel"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="price-change-body">
      <div v-if="needPickOrder" class="pick-order-block">
        <div class="section-title">选择采购订单</div>
        <a-form layout="inline" class="horizontal-form">
          <a-form-item label="采购订单" required>
            <a-select
              v-model:value="pickedOrderId"
              show-search
              allow-clear
              placeholder="请选择采购订单"
              :options="orderSelectOptions"
              option-filter-prop="label"
              style="min-width: 420px"
              size="small"
              @change="onPickOrder"
            />
          </a-form-item>
        </a-form>
        <div class="field-tip">
          仅可对「进行中 / 已完成」且无待审变更单的采购订单发起变更。
        </div>
      </div>

      <template v-if="activeOrder">
        <a-alert
          v-if="isReview"
          type="warning"
          show-icon
          class="pending-alert"
          message="待审核：通过后将回写基本信息与采购明细（数量、交期、单价、取消行、供应商等）。已入库数量仍按当时入库单价，未入库部分按新单价执行。通过前不可收货/入库/结算。"
        />

        <div class="section-block reason-block">
          <div class="section-title-row">
            <span class="section-title">变更原因</span>
          </div>
          <div v-if="isLocked" class="meta-display reason-meta">
            <div class="header-display-item">
              <span class="field-name">变更原因：</span>
              <span class="field-value">{{ form.reasonType || '—' }}</span>
            </div>
            <div class="header-display-item is-wide">
              <span class="field-name">变更说明：</span>
              <span class="field-value">{{ form.reason || '—' }}</span>
            </div>
          </div>
          <a-form v-else layout="inline" class="header-form reason-form horizontal-form">
            <a-row :gutter="[12, 8]" style="width: 100%">
              <a-col :span="8">
                <a-form-item label="变更原因" required>
                  <a-select
                    v-model:value="form.reasonType"
                    :options="PURCHASE_PRICE_CHANGE_REASON_OPTIONS"
                    placeholder="请选择变更原因"
                    size="small"
                    style="width: 100%"
                  />
                </a-form-item>
              </a-col>
              <a-col :span="16">
                <a-form-item label="变更说明">
                  <a-input
                    v-model:value="form.reason"
                    size="small"
                    placeholder="如：供应商调价 / 交期调整（选填）"
                  />
                </a-form-item>
              </a-col>
            </a-row>
          </a-form>
        </div>

        <div class="section-block modal-basic-card" :class="{ 'is-collapsed': basicInfoCollapsed }">
          <div class="section-title-row">
            <span class="section-title">基本信息</span>
            <a-button type="link" size="small" class="collapse-btn" @click="toggleBasicInfo">
              {{ basicInfoCollapsed ? '展开' : '收起' }}
            </a-button>
          </div>
          <div v-show="!basicInfoCollapsed && isLocked" class="header-display">
            <div
              v-for="field in headerDisplayFields"
              :key="field.key"
              class="header-display-item"
              :class="{ 'is-changed': field.changed, 'is-full': field.fullRow }"
            >
              <div class="header-display-line">
                <span class="field-name">{{ field.label }}：</span>
                <span class="field-value">{{ field.value }}</span>
              </div>
              <div v-if="field.diff" class="field-change-hint">
                原{{ field.diff.label }}：{{ field.diff.oldValue }}
              </div>
            </div>
          </div>
          <a-form v-show="!basicInfoCollapsed && !isLocked" layout="inline" class="header-form horizontal-form">
            <a-row :gutter="[12, 8]" style="width: 100%">
              <a-col :span="6">
                <div class="readonly-kv">
                  <span class="field-name">采购单号：</span>
                  <span class="field-value">{{ activeOrder.orderNo || '—' }}</span>
                </div>
              </a-col>
              <a-col :span="6">
                <a-form-item label="采购类型" :class="{ 'is-changed': !!headerDiffs.applyType }">
                  <a-select v-model:value="form.header.applyType" size="small" :options="applyTypeOpts" />
                  <FieldChangeHint :diff="headerDiffs.applyType" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="紧急度" :class="{ 'is-changed': !!headerDiffs.urgency }">
                  <a-select v-model:value="form.header.urgency" size="small" :options="urgencyOpts" />
                  <FieldChangeHint :diff="headerDiffs.urgency" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="销售订单" :class="{ 'is-changed': !!headerDiffs.salesOrderNo }">
                  <SalesOrderSearchSelect
                    :value="form.header.salesOrderNo"
                    @update:value="(v) => (form.header.salesOrderNo = v || '')"
                  />
                  <FieldChangeHint :diff="headerDiffs.salesOrderNo" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="生产工单" :class="{ 'is-changed': !!headerDiffs.workOrderNo }">
                  <WorkOrderSearchSelect v-model:value="form.header.workOrderNo" />
                  <FieldChangeHint :diff="headerDiffs.workOrderNo" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="合同编号" :class="{ 'is-changed': !!headerDiffs.contractNo }">
                  <ContractSelect
                    v-model="form.header.contractNo"
                    size="small"
                    cash-direction="支出"
                    contract-category="采购"
                    :preferred-supplier-name="form.header.supplier || ''"
                    placeholder="搜索选择支出合同，也可直接输入编号"
                  />
                  <FieldChangeHint :diff="headerDiffs.contractNo" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="采购员" :class="{ 'is-changed': !!headerDiffs.purchaser }">
                  <a-select
                    v-model:value="form.header.purchaser"
                    size="small"
                    show-search
                    :options="purchaserOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.purchaser" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="供应商"
                  required
                  :class="{ 'is-changed': !!headerDiffs.supplier }"
                >
                  <PlanSupplierSelect
                    v-model:value="form.header.supplier"
                    placeholder="请搜索或选择供应商"
                    :disabled="supplierChangeBlocked"
                    @change="onSupplierChange"
                  />
                  <FieldChangeHint :diff="headerDiffs.supplier" />
                  <div v-if="supplierChangeBlocked" class="field-tip warn">
                    已有收货/入库，不可更换供应商
                  </div>
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="联系人" :class="{ 'is-changed': !!headerDiffs.contactPerson }">
                  <a-select
                    v-model:value="form.header.contactPerson"
                    size="small"
                    allow-clear
                    :options="contactOpts"
                    @change="onContactChange"
                  />
                  <FieldChangeHint :diff="headerDiffs.contactPerson" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="联系方式" :class="{ 'is-changed': !!headerDiffs.contactPhone }">
                  <a-input
                    v-model:value="form.header.contactPhone"
                    size="small"
                    placeholder="请输入联系方式"
                  />
                  <FieldChangeHint :diff="headerDiffs.contactPhone" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="结算类型" :class="{ 'is-changed': !!headerDiffs.settlementType }">
                  <a-select
                    v-model:value="form.header.settlementType"
                    size="small"
                    :options="settlementTypeOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.settlementType" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="结算方式"
                  :class="{ 'is-changed': !!headerDiffs.settlementMethod }"
                >
                  <a-select
                    v-model:value="form.header.settlementMethod"
                    size="small"
                    :options="settlementMethodOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.settlementMethod" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="结算周期"
                  :class="{ 'is-changed': !!headerDiffs.settlementCycle }"
                >
                  <a-select
                    v-model:value="form.header.settlementCycle"
                    size="small"
                    :options="settlementCycleOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.settlementCycle" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="交货方式"
                  :class="{ 'is-changed': !!headerDiffs.deliveryMethod }"
                >
                  <a-select
                    v-model:value="form.header.deliveryMethod"
                    size="small"
                    :options="deliveryMethodOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.deliveryMethod" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="供货期/天" :class="{ 'is-changed': !!headerDiffs.leadTimeDays }">
                  <a-input-number
                    v-model:value="form.header.leadTimeDays"
                    size="small"
                    :min="0"
                    style="width: 100%"
                  />
                  <FieldChangeHint :diff="headerDiffs.leadTimeDays" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="交货日期" :class="{ 'is-changed': !!headerDiffs.deliveryDate }">
                  <a-date-picker
                    v-model:value="form.header.deliveryDate"
                    size="small"
                    style="width: 100%"
                    placeholder="请选择交货日期"
                  />
                  <FieldChangeHint :diff="headerDiffs.deliveryDate" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="收货仓库"
                  :class="{ 'is-changed': !!headerDiffs.receivingWarehouse }"
                >
                  <a-select
                    v-model:value="form.header.receivingWarehouse"
                    size="small"
                    allow-clear
                    placeholder="请选择收货仓库"
                    :options="warehouseOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.receivingWarehouse" />
                </a-form-item>
              </a-col>
              <a-col :span="12">
                <a-form-item
                  label="交货地址"
                  :class="{ 'is-changed': !!headerDiffs.shippingAddress }"
                >
                  <a-input
                    v-model:value="form.header.shippingAddress"
                    size="small"
                    placeholder="请输入交货地址"
                  />
                  <FieldChangeHint :diff="headerDiffs.shippingAddress" />
                </a-form-item>
              </a-col>
              <a-col :span="24">
                <a-form-item
                  label="备注"
                  class="remark-item"
                  :class="{ 'is-changed': !!headerDiffs.remark }"
                >
                  <a-textarea
                    v-model:value="form.header.remark"
                    :rows="2"
                    :maxlength="500"
                    show-count
                    placeholder="请输入备注"
                  />
                  <FieldChangeHint :diff="headerDiffs.remark" />
                </a-form-item>
              </a-col>
            </a-row>
          </a-form>
        </div>

        <div class="section-block lines-block">
          <div class="section-title-row">
            <span class="section-title">采购明细</span>
          </div>
          <div class="table-toolbar">
            <div class="toolbar-left">
              <a-button class="tax-toggle-btn" size="small" @click="toggleTaxMode">
                切换为：{{ taxModeExcluding ? '计算含税' : '计算不含税' }}
              </a-button>
              <span class="tax-hint">{{ taxModeHint }}</span>
            </div>
            <a-radio-group v-model:value="columnDisplayMode" button-style="solid" size="small">
              <a-radio-button value="all">展示全部</a-radio-button>
              <a-radio-button value="inTax">仅展示含税</a-radio-button>
              <a-radio-button value="exTax">仅展示不含税</a-radio-button>
            </a-radio-group>
          </div>

          <a-table
            size="small"
            bordered
            row-key="poLineId"
            class="price-change-table"
            :columns="visibleColumns"
            :data-source="form.lines"
            :pagination="false"
            :row-class-name="lineRowClassName"
            :scroll="{ x: tableScrollX, y: pageMode ? 'calc(100vh - 360px)' : 'calc(100vh - 420px)' }"
          >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'productName'">
              <span>{{ record.productName || '—' }}</span>
              <a-tag v-if="record.cancelled" color="default" class="cancelled-tag">已取消</a-tag>
            </template>
            <template v-else-if="isMoneyKey(column.key)">
              {{ formatPurchasePriceChangeAbsMoney(record[column.key]) }}
            </template>
            <template v-else-if="column.key === 'newUnitPriceExTax'">
              <a-input-number
                v-if="!isLocked && taxModeExcluding && !record.cancelled"
                v-model:value="record.newUnitPriceExTax"
                :min="0"
                :precision="4"
                :formatter="inputNumberFormatter"
                :parser="inputNumberParser"
                style="width: 100%"
                @change="() => onPriceChange(record)"
              />
              <span v-else>{{ formatPurchasePriceChangeAbsMoney(record.newUnitPriceExTax) }}</span>
            </template>
            <template v-else-if="column.key === 'newUnitPriceInTax'">
              <a-input-number
                v-if="!isLocked && !taxModeExcluding && !record.cancelled"
                v-model:value="record.newUnitPriceInTax"
                :min="0"
                :precision="4"
                :formatter="inputNumberFormatter"
                :parser="inputNumberParser"
                style="width: 100%"
                @change="() => onPriceChange(record)"
              />
              <span v-else>{{ formatPurchasePriceChangeAbsMoney(record.newUnitPriceInTax) }}</span>
            </template>
            <template v-else-if="column.key === 'deltaAmountExTax'">
              <span :class="deltaClass(record.deltaAmountExTax)">
                {{ formatPurchasePriceChangeMoney(record.deltaAmountExTax) }}
              </span>
            </template>
            <template v-else-if="column.key === 'deltaAmountInTax'">
              <span :class="deltaClass(record.deltaAmountInTax)">
                {{ formatPurchasePriceChangeMoney(record.deltaAmountInTax) }}
              </span>
            </template>
            <template v-else-if="column.key === 'taxRate'">
              {{
                record.taxRate != null && record.taxRate !== '' ? formatNumber(record.taxRate) : '—'
              }}
            </template>
            <template v-else-if="column.key === 'oldPurchaseQty'">
              {{
                formatQtyWithUnit(
                  record.oldPurchaseQty,
                  record.purchaseUnit || record.unit,
                )
              }}
            </template>
            <template v-else-if="column.key === 'newPurchaseQty'">
              <div v-if="!isLocked && !record.cancelled" class="qty-with-unit-edit">
                <a-input-number
                  v-model:value="record.newPurchaseQty"
                  :min="0"
                  :precision="4"
                  size="small"
                  style="flex: 1; min-width: 0"
                  @change="() => onPurchaseQtyChange(record)"
                />
                <span class="unit-suffix">{{
                  record.purchaseUnit || record.unit || ''
                }}</span>
              </div>
              <span v-else>{{
                formatQtyWithUnit(
                  record.newPurchaseQty,
                  record.purchaseUnit || record.unit,
                )
              }}</span>
            </template>
            <template v-else-if="column.key === 'oldQty'">
              {{
                formatQtyWithUnit(
                  record.oldQty,
                  linesHaveSettleUnit
                    ? record.settleUnit
                    : record.purchaseUnit || record.unit,
                )
              }}
            </template>
            <template v-else-if="column.key === 'newQty'">
              <a-tooltip
                v-if="!isLocked && !record.cancelled && isQtyLockedByFullReceipt(record)"
                :title="
                  linesHaveSettleUnit
                    ? '已收/已入已等于原结算数量，不可再改结算数量'
                    : '已收/已入已等于原数量，不可再改数量'
                "
              >
                <div class="qty-with-unit-edit">
                  <a-input-number
                    :value="record.newQty"
                    disabled
                    :precision="4"
                    size="small"
                    style="flex: 1; min-width: 0"
                  />
                  <span class="unit-suffix">{{ lineEditUnit(record) }}</span>
                </div>
              </a-tooltip>
              <div v-else-if="!isLocked && !record.cancelled" class="qty-with-unit-edit">
                <a-input-number
                  v-model:value="record.newQty"
                  :min="Number(record.receivedOrInboundQty) || 0"
                  :precision="4"
                  size="small"
                  :status="qtyInputStatus(record)"
                  style="flex: 1; min-width: 0"
                  @blur="() => onQtyBlur(record)"
                  @change="() => onQtyChange(record)"
                />
                <span class="unit-suffix">{{ lineEditUnit(record) }}</span>
              </div>
              <span v-else>{{
                formatQtyWithUnit(record.newQty, lineEditUnit(record))
              }}</span>
            </template>
            <template v-else-if="column.key === 'receivedOrInboundQty'">
              {{ formatNumber(record.receivedOrInboundQty) }}
            </template>
            <template v-else-if="column.key === 'oldDeliveryDate'">
              {{ record.oldDeliveryDate || '—' }}
            </template>
            <template v-else-if="column.key === 'newDeliveryDate'">
              <a-date-picker
                v-if="!isLocked && !record.cancelled"
                v-model:value="record.newDeliveryDate"
                value-format="YYYY-MM-DD"
                size="small"
                style="width: 100%"
              />
              <span v-else>{{ record.newDeliveryDate || '—' }}</span>
            </template>
            <template v-else-if="column.key === 'action'">
              <template v-if="isLocked">
                <a-tag v-if="record.cancelled" color="default">已取消</a-tag>
                <span v-else>—</span>
              </template>
              <a-button
                v-else-if="record.cancelled"
                type="link"
                size="small"
                @click="toggleCancelLine(record)"
              >
                恢复
              </a-button>
              <a-tooltip
                v-else-if="!canCancelPurchasePriceChangeLine(record)"
                title="该明细已生成收货单或入库单，无法取消行"
              >
                <a-button type="link" size="small" disabled>取消行</a-button>
              </a-tooltip>
              <a-button v-else type="link" size="small" danger @click="toggleCancelLine(record)">
                取消行
              </a-button>
            </template>
            <template v-else>
              {{ record[column.dataIndex] || '—' }}
            </template>
          </template>
        </a-table>

        <div class="summary-bar">
          <template v-if="showExTaxColumns">
            <span
              >原行金额（不含税）
              {{ formatPurchasePriceChangeAbsMoney(summary.oldAmountExTax) }}</span
            >
          </template>
          <template v-if="showInTaxColumns">
            <span
              >原行金额（含税） {{ formatPurchasePriceChangeAbsMoney(summary.oldAmountInTax) }}</span
            >
          </template>
          <template v-if="showExTaxColumns">
            <span
              >变更后（不含税） {{ formatPurchasePriceChangeAbsMoney(summary.newAmountExTax) }}</span
            >
          </template>
          <template v-if="showInTaxColumns">
            <span
              >变更后（含税） {{ formatPurchasePriceChangeAbsMoney(summary.newAmountInTax) }}</span
            >
          </template>
          <span v-if="showExTaxColumns" :class="deltaClass(summary.deltaAmountExTax)">
            差额（不含税） {{ formatPurchasePriceChangeMoney(summary.deltaAmountExTax) }}
          </span>
          <span v-if="showInTaxColumns" :class="deltaClass(summary.deltaAmountInTax)">
            差额（含税） {{ formatPurchasePriceChangeMoney(summary.deltaAmountInTax) }}
          </span>
          <span>已改 {{ summary.changedCount }} 行</span>
          <span v-if="supplierChangedPreview">已换供应商</span>
        </div>
          <p class="hint">
            {{
              linesHaveSettleUnit
                ? '有结算单位时采购数量与结算数量各自实填、互不按换算覆盖；结算数量须 ≥ 已收/已入。'
                : '新数量须 ≥ 已收/已入；已收/已入已等于原数量时新数量置灰不可改。'
            }}
            「取消行」保留履历；整单换供应商须无任何收货/入库。通过后头部交期 = 未取消行最晚交期。
          </p>
        </div>
      </template>
    </div>

    <template v-if="!(pageMode && readOnly)" #footer>
      <a-button @click="handleCancel">{{ readOnly ? '返回' : '取消' }}</a-button>
      <template v-if="isReview">
        <a-button danger @click="handleReject">驳回</a-button>
        <a-button type="primary" @click="handleApprove">通过</a-button>
      </template>
      <template v-else-if="!readOnly">
        <a-button :disabled="!activeOrder" @click="handleSaveDraft">
          {{ isEditableExisting ? '保存' : '暂存' }}
        </a-button>
        <a-button type="primary" :disabled="!activeOrder" @click="handleSubmit">
          {{ isRejectedExisting ? '再次提交' : '提交审核' }}
        </a-button>
      </template>
    </template>
  </FormCreateShell>
</template>

<script>
export default { name: 'PurchasePriceChangeModal' }
</script>

<script setup>
import { computed, defineComponent, h, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import dayjs from 'dayjs'
import {
  formatNumber,
  formatQtyWithUnit,
  inputNumberFormatter,
  inputNumberParser,
} from '@/utils/numberFormat'
import FormCreateShell from '@/components/FormCreateShell.vue'
import { useFormCreateModal } from '@/composables/useFormCreateModal'
import {
  PURCHASE_ORDER_CHANGE_HEADER_KEYS,
  PURCHASE_ORDER_CHANGE_HEADER_LABELS,
  PURCHASE_PRICE_CHANGE_REASON_OPTIONS,
  PURCHASE_PRICE_CHANGE_STATUS,
  buildPurchasePriceChangeDraftLines,
  canCancelPurchasePriceChangeLine,
  formatPurchaseOrderChangeHeaderValue,
  formatPurchasePriceChangeAbsMoney,
  formatPurchasePriceChangeMoney,
  listPurchaseOrderChangeHeaderDiffs,
  normalizePurchasePriceChangeLine,
  purchaseOrderHasAnyReceiptOrInbound,
  recalcPurchasePriceChangeLine,
  resolvePurchasePriceChangeSupplierFields,
  snapshotPurchaseOrderChangeHeader,
  summarizePurchasePriceChangeLines,
} from '@/utils/purchasePriceChange'
import { hasSettleUnit } from '@/utils/settleUnit'
import {
  approvePurchasePriceChange,
  canApplyPurchasePriceChange,
  getBlockingPurchasePriceChange,
  rejectPurchasePriceChange,
  resolvePurchaseOrderChangeStatus,
  submitExistingPurchasePriceChange,
  submitPurchasePriceChange,
  updatePurchasePriceChange,
} from '@/store/purchasePriceChangeStore'
import { getPurchaseOrderById, purchaseOrderState } from '@/store/purchaseOrderStore'
import {
  applyTypeOptions,
  contactOptions,
  deliveryMethodOptions,
  purchaserOptions,
  settlementCycleOptions,
  settlementMethodOptions,
  settlementTypeOptions,
  warehouseOptions,
} from '@/mock/purchaseOrderOptions'
import { getUrgencyOptions } from '@/constants/urgency'
import PlanSupplierSelect from '@/views/planning/components/PlanSupplierSelect.vue'
import ContractSelect from '@/views/sales/components/ContractSelect.vue'
import SalesOrderSearchSelect from './SalesOrderSearchSelect.vue'
import WorkOrderSearchSelect from './WorkOrderSearchSelect.vue'

const FieldChangeHint = defineComponent({
  name: 'FieldChangeHint',
  props: {
    diff: { type: Object, default: null },
  },
  setup(props) {
    return () => {
      if (!props.diff) return null
      return h('div', { class: 'field-change-hint' }, `原${props.diff.label}：${props.diff.oldValue}`)
    }
  },
})

const props = defineProps({
  open: { type: Boolean, default: false },
  pageMode: { type: Boolean, default: false },
  listPath: { type: String, default: '/procurement/order-changes' },
  purchaseOrder: { type: Object, default: null },
  pendingChange: { type: Object, default: null },
  /** 新建页预选采购订单 id */
  initialPurchaseOrderId: { type: String, default: '' },
  /** 变更单独立详情：只读，不跳采购订单 */
  readOnly: { type: Boolean, default: false },
})

const emit = defineEmits(['update:open', 'done'])

const applyTypeOpts = applyTypeOptions.map((v) => ({ label: v, value: v }))
const urgencyOpts = getUrgencyOptions()
const purchaserOpts = purchaserOptions.map((v) => ({ label: v, value: v }))
const contactOpts = contactOptions.map((c) => ({ label: c.label, value: c.value, phone: c.phone }))
const settlementTypeOpts = settlementTypeOptions.map((v) => ({ label: v, value: v }))
const settlementMethodOpts = settlementMethodOptions.map((v) => ({ label: v, value: v }))
const settlementCycleOpts = settlementCycleOptions.map((v) => ({ label: v, value: v }))
const deliveryMethodOpts = deliveryMethodOptions.map((v) => ({ label: v, value: v }))
const warehouseOpts = warehouseOptions

const pickedOrderId = ref(undefined)
const pickedOrder = ref(null)
const basicInfoCollapsed = ref(false)

const activeOrder = computed(() => props.purchaseOrder || pickedOrder.value)
const activePending = computed(() => props.pendingChange || null)
const isReview = computed(
  () =>
    !props.readOnly && activePending.value?.status === PURCHASE_PRICE_CHANGE_STATUS.PENDING,
)
/** 审核页或详情页：字段不可编辑 */
const isLocked = computed(() => props.readOnly || isReview.value)
const isEditableExisting = computed(
  () =>
    !props.readOnly &&
    (activePending.value?.status === PURCHASE_PRICE_CHANGE_STATUS.DRAFT ||
      activePending.value?.status === PURCHASE_PRICE_CHANGE_STATUS.REJECTED),
)
const isRejectedExisting = computed(
  () => activePending.value?.status === PURCHASE_PRICE_CHANGE_STATUS.REJECTED,
)
const needPickOrder = computed(
  () => props.pageMode && !props.pendingChange && !activeOrder.value && !props.readOnly,
)

const {
  shellTitle,
  handleCancel: shellCancel,
  closeAfterSave,
} = useFormCreateModal(props, emit, {
  listPath: props.listPath,
  getTitle: () => {
    if (props.readOnly && activePending.value?.changeNo) {
      return `变更单详情 · ${activePending.value.changeNo}`
    }
    if (isReview.value && activePending.value?.changeNo) {
      return `审核订单变更 · ${activePending.value.changeNo}`
    }
    if (isEditableExisting.value && activePending.value?.changeNo) {
      return `编辑订单变更 · ${activePending.value.changeNo}`
    }
    if (activeOrder.value?.orderNo) return `订单变更 · ${activeOrder.value.orderNo}`
    return '发起订单变更'
  },
})

/** 可选采购单：进行中/已完成；有草稿/待审则 disabled */
const orderSelectOptions = computed(() => {
  void purchaseOrderState.orders
  return (purchaseOrderState.orders || [])
    .filter((o) => canApplyPurchasePriceChange(o))
    .map((o) => {
      const changeStatus = resolvePurchaseOrderChangeStatus(o.id)
      const blocked = Boolean(getBlockingPurchasePriceChange(o.id))
      const statusText = changeStatus === '-' ? '无变更' : changeStatus
      return {
        label: `${o.orderNo || o.id} · ${o.supplier || '—'} · ${statusText}`,
        value: o.id,
        disabled: blocked,
      }
    })
})

const taxModeExcluding = ref(true)
const columnDisplayMode = ref('all')
const exTaxColumnKeys = new Set([
  'oldUnitPriceExTax',
  'oldAmountExTax',
  'newUnitPriceExTax',
  'newAmountExTax',
  'deltaAmountExTax',
])
const inTaxColumnKeys = new Set([
  'oldUnitPriceInTax',
  'oldAmountInTax',
  'newUnitPriceInTax',
  'newAmountInTax',
  'deltaAmountInTax',
])

const taxModeHint = computed(() =>
  taxModeExcluding.value
    ? '当前：按不含税单价录入，系统自动反算含税价'
    : '当前：按含税单价录入，系统自动反算不含税价',
)

function toHeaderDraft(source = {}) {
  const snap = snapshotPurchaseOrderChangeHeader(source)
  return {
    ...snap,
    deliveryDate: snap.deliveryDate ? dayjs(snap.deliveryDate) : null,
  }
}

function toggleBasicInfo() {
  basicInfoCollapsed.value = !basicInfoCollapsed.value
}

const form = reactive({
  reasonType: undefined,
  reason: '',
  headerOld: snapshotPurchaseOrderChangeHeader(),
  header: toHeaderDraft(),
  lines: [],
})

const supplierSnapshot = computed(() => {
  if (activePending.value) {
    return {
      oldSupplierId: activePending.value.oldSupplierId,
      oldSupplierName: activePending.value.oldSupplierName || activePending.value.supplierName,
    }
  }
  return resolvePurchasePriceChangeSupplierFields(activeOrder.value || {})
})

const supplierChangeBlocked = computed(() =>
  purchaseOrderHasAnyReceiptOrInbound(activeOrder.value || {}),
)

const headerDiffs = computed(() => {
  const map = {}
  listPurchaseOrderChangeHeaderDiffs(
    form.headerOld,
    snapshotPurchaseOrderChangeHeader(form.header),
  ).forEach((item) => {
    map[item.key] = item
  })
  return map
})

const headerDisplayFields = computed(() => {
  const snap = snapshotPurchaseOrderChangeHeader(form.header)
  return [
    {
      key: 'orderNo',
      label: '采购单号',
      value: activeOrder.value?.orderNo || '—',
      changed: false,
      diff: null,
      fullRow: false,
    },
    ...PURCHASE_ORDER_CHANGE_HEADER_KEYS.map((key) => ({
      key,
      label: PURCHASE_ORDER_CHANGE_HEADER_LABELS[key] || key,
      value: formatPurchaseOrderChangeHeaderValue(key, snap[key]),
      changed: Boolean(headerDiffs.value[key]),
      diff: headerDiffs.value[key] || null,
      fullRow: key === 'remark' || key === 'shippingAddress',
    })),
  ]
})

const supplierChangedPreview = computed(() => {
  const oldId = String(form.headerOld?.supplier || supplierSnapshot.value.oldSupplierId || '').trim()
  const newId = String(form.header?.supplier || '').trim()
  return Boolean(newId) && newId !== oldId
})

function onSupplierChange() {
  if (supplierChangeBlocked.value) {
    form.header.supplier = form.headerOld.supplier || ''
    message.warning('已有收货/入库，不可更换供应商')
  }
}

function onContactChange(val) {
  const contact = contactOpts.find((c) => c.value === val)
  if (contact?.phone) form.header.contactPhone = contact.phone
}

const moneyKeys = new Set([
  'oldUnitPriceExTax',
  'oldUnitPriceInTax',
  'oldAmountExTax',
  'oldAmountInTax',
  'newAmountExTax',
  'newAmountInTax',
])

function isMoneyKey(key) {
  return moneyKeys.has(key)
}

const materialColumns = [
  {
    title: '物料名称',
    key: 'productName',
    dataIndex: 'productName',
    width: 168,
    ellipsis: true,
    fixed: 'left',
  },
  { title: '物料编码', dataIndex: 'productCode', width: 120, ellipsis: true },
  { title: '规格型号', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', dataIndex: 'material', width: 88, ellipsis: true },
]

const dualQtyColumns = [
  { title: '原采购数量', key: 'oldPurchaseQty', width: 120, align: 'right' },
  { title: '新采购数量', key: 'newPurchaseQty', width: 140, align: 'right' },
  { title: '原结算数量', key: 'oldQty', width: 120, align: 'right' },
  { title: '新结算数量', key: 'newQty', width: 140, align: 'right' },
]

const singleQtyColumns = [
  { title: '原数量', key: 'oldQty', width: 110, align: 'right' },
  { title: '新数量', key: 'newQty', width: 130, align: 'right' },
]

const tailColumns = [
  { title: '已收/已入', key: 'receivedOrInboundQty', width: 88, align: 'right' },
  { title: '原交期', key: 'oldDeliveryDate', width: 104 },
  { title: '新交期', key: 'newDeliveryDate', width: 124 },
  { title: '税率(%)', key: 'taxRate', width: 72, align: 'right' },
  { title: '原单价（不含税）', key: 'oldUnitPriceExTax', width: 122, align: 'right' },
  { title: '原单价（含税）', key: 'oldUnitPriceInTax', width: 110, align: 'right' },
  { title: '原金额（不含税）', key: 'oldAmountExTax', width: 122, align: 'right' },
  { title: '原金额（含税）', key: 'oldAmountInTax', width: 110, align: 'right' },
  { title: '新单价（不含税）', key: 'newUnitPriceExTax', width: 130, align: 'right' },
  { title: '新单价（含税）', key: 'newUnitPriceInTax', width: 120, align: 'right' },
  { title: '新金额（不含税）', key: 'newAmountExTax', width: 122, align: 'right' },
  { title: '新金额（含税）', key: 'newAmountInTax', width: 110, align: 'right' },
  { title: '差额（不含税）', key: 'deltaAmountExTax', width: 118, align: 'right' },
  { title: '差额（含税）', key: 'deltaAmountInTax', width: 110, align: 'right' },
  { title: '操作', key: 'action', width: 88, align: 'center', fixed: 'right' },
]

const showExTaxColumns = computed(() => columnDisplayMode.value !== 'inTax')
const showInTaxColumns = computed(() => columnDisplayMode.value !== 'exTax')

const linesHaveSettleUnit = computed(() => (form.lines || []).some((row) => hasSettleUnit(row)))

const visibleColumns = computed(() => {
  const qtyCols = linesHaveSettleUnit.value ? dualQtyColumns : singleQtyColumns
  return [...materialColumns, ...qtyCols, ...tailColumns].filter((col) => {
    if (!showExTaxColumns.value && exTaxColumnKeys.has(col.key)) return false
    if (!showInTaxColumns.value && inTaxColumnKeys.has(col.key)) return false
    return true
  })
})

const tableScrollX = computed(() =>
  visibleColumns.value.reduce((sum, col) => sum + (Number(col.width) || 100), 0),
)

const summary = computed(() => summarizePurchasePriceChangeLines(form.lines))

function lineRowClassName(record) {
  return record.cancelled ? 'line-cancelled' : ''
}

function loadFromOrder(order) {
  form.reasonType = undefined
  form.reason = ''
  form.headerOld = snapshotPurchaseOrderChangeHeader(order)
  form.header = toHeaderDraft(order)
  taxModeExcluding.value = true
  form.lines = buildPurchasePriceChangeDraftLines(order)
}

function loadFromPending(pending) {
  const order = getPurchaseOrderById(pending.purchaseOrderId) || activeOrder.value || {}
  form.reasonType = pending.reasonType
  form.reason = pending.reason || ''
  form.headerOld = snapshotPurchaseOrderChangeHeader(
    pending.headerOld || {
      ...order,
      supplier: pending.oldSupplierName || pending.supplierName || order.supplier,
    },
  )
  if (pending.headerNew) {
    form.header = toHeaderDraft(pending.headerNew)
  } else {
    form.header = toHeaderDraft({
      ...form.headerOld,
      supplier:
        pending.newSupplierName ||
        pending.newSupplierId ||
        form.headerOld.supplier ||
        order.supplier,
    })
  }
  taxModeExcluding.value = pending.taxModeExcluding !== false
  form.lines = (pending.lines || []).map((row) =>
    normalizePurchasePriceChangeLine(row, taxModeExcluding.value),
  )
}

function onPickOrder(id) {
  const order = getPurchaseOrderById(id)
  pickedOrder.value = order
  if (order) loadFromOrder(order)
  else {
    form.lines = []
    form.reasonType = undefined
    form.reason = ''
    form.headerOld = snapshotPurchaseOrderChangeHeader()
    form.header = toHeaderDraft()
  }
}

watch(
  () => [
    props.open,
    props.pageMode,
    props.purchaseOrder?.id,
    props.pendingChange?.id,
    props.initialPurchaseOrderId,
  ],
  () => {
    if (!props.pageMode && !props.open) return
    columnDisplayMode.value = 'all'
    if (props.pendingChange) {
      pickedOrderId.value = props.pendingChange.purchaseOrderId
      pickedOrder.value = getPurchaseOrderById(props.pendingChange.purchaseOrderId)
      loadFromPending(props.pendingChange)
      return
    }
    if (!props.purchaseOrder && !props.pendingChange) {
      pickedOrder.value = null
      form.lines = []
      form.reasonType = undefined
      form.reason = ''
      form.headerOld = snapshotPurchaseOrderChangeHeader()
      form.header = toHeaderDraft()
      if (props.initialPurchaseOrderId) {
        pickedOrderId.value = props.initialPurchaseOrderId
        onPickOrder(props.initialPurchaseOrderId)
      } else {
        pickedOrderId.value = undefined
      }
      return
    }
    if (props.purchaseOrder) {
      pickedOrderId.value = props.purchaseOrder.id
      pickedOrder.value = props.purchaseOrder
      loadFromOrder(props.purchaseOrder)
    }
  },
  { immediate: true },
)

/** 新结算/新数量编辑后缀单位 */
function lineEditUnit(record) {
  if (linesHaveSettleUnit.value) return String(record?.settleUnit || '').trim()
  return String(record?.purchaseUnit || record?.unit || '').trim()
}

/** 已收/已入已达原采购数量时，新数量锁定不可改 */
function isQtyLockedByFullReceipt(record) {
  const received = Number(record?.receivedOrInboundQty) || 0
  const oldQty = Number(record?.oldQty) || 0
  if (oldQty <= 1e-9) return false
  return received + 1e-9 >= oldQty
}

function qtyInputStatus(record) {
  const min = Number(record.receivedOrInboundQty) || 0
  const val = Number(record.newQty)
  if (!Number.isFinite(val)) return ''
  return val + 1e-9 < min ? 'error' : ''
}

function onPriceChange(record) {
  recalcPurchasePriceChangeLine(record, {
    taxModeExcluding: taxModeExcluding.value,
  })
}

function onQtyChange(record) {
  // 无结算单位时计价量即采购量；有结算单位时只改结算量，不覆盖采购量
  if (!hasSettleUnit(record)) {
    record.newPurchaseQty = record.newQty
  }
  onPriceChange(record)
}

function onPurchaseQtyChange(record) {
  // 有结算单位：采购量独立；无结算单位不应走到此列
  onPriceChange(record)
}

function onQtyBlur(record) {
  const min = Number(record.receivedOrInboundQty) || 0
  const val = Number(record.newQty) || 0
  if (val + 1e-9 < min) {
    message.warning(
      `${linesHaveSettleUnit.value ? '新结算数量' : '新数量'}不能小于已收/已入数量 ${min}`,
    )
    record.newQty = min
    onQtyChange(record)
  }
}

function toggleCancelLine(record) {
  if (record.cancelled) {
    record.cancelled = false
    if (!record.oldCancelled) {
      record.newQty = record.oldQty
      record.newPurchaseQty = record.oldPurchaseQty
    }
    onPriceChange(record)
    return
  }
  if (!canCancelPurchasePriceChangeLine(record)) {
    message.warning('该明细已生成收货单或入库单，无法取消行')
    return
  }
  record.cancelled = true
  onPriceChange(record)
  message.info('已标记取消行：该物料不再采购，明细仍保留在订单履历，审核通过后生效。')
}

watch(columnDisplayMode, (mode) => {
  if (mode === 'inTax') taxModeExcluding.value = false
  if (mode === 'exTax') taxModeExcluding.value = true
})

function toggleTaxMode() {
  taxModeExcluding.value = !taxModeExcluding.value
}

function deltaClass(val) {
  const n = Number(val) || 0
  if (n > 0) return 'delta-up'
  if (n < 0) return 'delta-down'
  return ''
}

function handleCancel() {
  shellCancel()
}

function buildSubmitArgs() {
  const headerNew = snapshotPurchaseOrderChangeHeader(form.header)
  const oldSupplier = String(form.headerOld?.supplier || '').trim()
  const newSupplier = String(headerNew.supplier || '').trim()
  return {
    purchaseOrder: activeOrder.value,
    lines: form.lines,
    reasonType: form.reasonType,
    reason: form.reason,
    taxModeExcluding: taxModeExcluding.value,
    newSupplierId: newSupplier !== oldSupplier ? newSupplier : '',
    headerOld: form.headerOld,
    headerNew,
  }
}

/** 新建暂存草稿，或编辑态仅保存内容 */
function handleSaveDraft() {
  if (!activeOrder.value) {
    message.warning('请先选择采购订单')
    return
  }
  const args = buildSubmitArgs()
  let res
  if (isEditableExisting.value && activePending.value?.id) {
    res = updatePurchasePriceChange(activePending.value.id, args)
  } else {
    res = submitPurchasePriceChange({ ...args, asDraft: true })
  }
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success(res.message)
  emit('done')
  closeAfterSave()
}

function handleSubmit() {
  if (!activeOrder.value) {
    message.warning('请先选择采购订单')
    return
  }
  const args = buildSubmitArgs()
  let res
  if (isEditableExisting.value && activePending.value?.id) {
    const saved = updatePurchasePriceChange(activePending.value.id, args)
    if (!saved.ok) {
      message.warning(saved.message)
      return
    }
    res = submitExistingPurchasePriceChange(activePending.value.id)
  } else {
    res = submitPurchasePriceChange({ ...args, asDraft: false })
  }
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success(res.message)
  emit('done')
  closeAfterSave()
}

function handleApprove() {
  const pending = activePending.value
  if (!pending?.id) {
    message.warning('未找到待审变更单')
    return
  }
  const res = approvePurchasePriceChange(pending.id)
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success(res.message)
  emit('done')
  closeAfterSave()
}

function handleReject() {
  const pending = activePending.value
  if (!pending?.id) {
    message.warning('未找到待审变更单')
    return
  }
  const res = rejectPurchasePriceChange(pending.id)
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success(res.message)
  emit('done')
  closeAfterSave()
}
</script>

<style lang="less" scoped>
.price-change-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 120px;
}

.pick-order-block {
  margin-bottom: 0;
  padding: 12px 16px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
}

.section-block {
  margin-bottom: 0;
  padding: 8px 12px 12px;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  background: #fafafa;
}

.section-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.section-title {
  margin-bottom: 0;
  font-size: 14px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.88);
}

.collapse-btn {
  padding: 0;
}

.field-tip {
  margin-top: 6px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  line-height: 1.5;
}

.field-tip.warn {
  color: #d46b08;
}

.pending-alert {
  margin-bottom: 0;
}

.modal-basic-card,
.reason-block,
.lines-block {
  padding: 12px 16px;
  background: #fff;
  border: 1px solid var(--divider, #e5e6eb);
  border-radius: 8px;
}

.meta-display {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
}

.reason-meta {
  margin-bottom: 0;
}

.header-display {
  display: flex;
  flex-wrap: wrap;
}

.header-display-item {
  width: 25%;
  min-width: 180px;
  padding: 6px 10px;
  border-radius: 4px;
  box-sizing: border-box;

  &.is-wide {
    width: 75%;
    min-width: 240px;
  }

  &.is-full {
    width: 100%;
  }

  &.is-changed {
    background: #fff7e6;
  }
}

.header-display-line {
  display: flex;
  align-items: flex-start;
  min-width: 0;
}

.field-name {
  flex: 0 0 auto;
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
  line-height: 22px;
  white-space: nowrap;
}

.field-value {
  min-width: 0;
  color: rgba(0, 0, 0, 0.88);
  font-size: 13px;
  line-height: 22px;
  word-break: break-all;
}

.readonly-kv {
  display: flex;
  align-items: center;
  min-height: 32px;
  padding: 4px 0;
}

.header-form {
  width: 100%;

  :deep(.ant-form-item) {
    width: 100%;
    margin-bottom: 0;
    margin-inline-end: 0;
  }

  :deep(.ant-form-item-row) {
    flex-wrap: nowrap;
    align-items: flex-start;
  }

  :deep(.ant-form-item-label) {
    flex: 0 0 auto;
    padding-bottom: 0;
    padding-top: 4px;

    > label {
      height: 24px;
      line-height: 24px;
      font-size: 13px;
      white-space: nowrap;
    }
  }

  :deep(.ant-form-item-control) {
    flex: 1;
    min-width: 0;
  }

  :deep(.ant-form-item.is-changed .ant-select-selector),
  :deep(.ant-form-item.is-changed .ant-input),
  :deep(.ant-form-item.is-changed .ant-input-number),
  :deep(.ant-form-item.is-changed .ant-picker),
  :deep(.ant-form-item.is-changed textarea) {
    background: #fff7e6;
    border-color: #ffd591;
  }
}

.field-change-hint,
:deep(.field-change-hint) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: #d46b08;
}

.header-display-item.is-changed .field-change-hint {
  margin-top: 4px;
}

.horizontal-form {
  width: 100%;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tax-toggle-btn {
  color: #1677ff;
  border-color: #91caff;
  background: #e6f4ff;
}

.tax-hint {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}

.summary-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 12px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.85);
}

.hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}

.qty-with-unit-edit {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;

  .unit-suffix {
    flex-shrink: 0;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.65);
    white-space: nowrap;
  }
}

.delta-up {
  color: #cf1322;
}

.delta-down {
  color: #389e0d;
}

.cancelled-tag {
  margin-left: 6px;
}

.price-change-table {
  :deep(tr.line-cancelled > td) {
    color: rgba(0, 0, 0, 0.35);
    background: #fafafa;
  }
}
</style>
