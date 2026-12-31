<template>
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
    <div class="price-change-body" :class="{ 'is-review': isLocked }">
      <div v-if="needPickOrder" class="section-block pick-order-block">
        <div class="section-title-row">
          <span class="section-title">选择销售订单</span>
        </div>
        <a-form layout="vertical">
          <a-form-item label="进行中订单" required>
            <a-select
              v-model:value="pickedOrderId"
              show-search
              allow-clear
              placeholder="请选择销售订单"
              :options="orderSelectOptions"
              option-filter-prop="label"
              style="width: 100%"
              @change="onPickOrder"
            />
          </a-form-item>
          <div class="field-tip">
            仅可对「进行中」且无待审变更单的销售订单发起变更。已有待审变更的订单不可选，选项中展示变更状态。
          </div>
        </a-form>
      </div>

      <!-- 详情页可仅有变更单；发起/编辑/审核需销售订单 -->
      <template v-if="activeOrder || (readOnly && activePending)">
        <a-alert
          v-if="isReview"
          type="warning"
          show-icon
          class="pending-alert"
          message="待审核：通过后将回写基本信息与销售明细（数量、交期、税率、单价、折扣、补充说明、取消行）。后续发货按变更后数量与单价计算。"
        />

        <div class="section-block reason-block">
          <div class="section-title-row">
            <span class="section-title">变更原因</span>
          </div>
          <div v-if="isLocked" class="meta-display reason-meta">
            <div class="header-display-item">
              <span class="field-name">变更原因：</span>
              <span class="field-value">{{ formatReasonTypes(form.reasonType) }}</span>
            </div>
            <div class="header-display-item is-wide">
              <span class="field-name">变更说明：</span>
              <span class="field-value">{{ form.reason || '—' }}</span>
            </div>
          </div>
          <a-form v-else layout="inline" class="header-form reason-form">
            <a-row :gutter="[12, 8]" style="width: 100%">
              <a-col :span="8">
                <a-form-item label="变更原因" required>
                  <a-select
                    v-model:value="form.reasonType"
                    mode="multiple"
                    size="small"
                    :options="PRICE_CHANGE_REASON_OPTIONS"
                    placeholder="请选择变更原因"
                    :max-tag-count="2"
                    style="width: 100%"
                  />
                </a-form-item>
              </a-col>
              <a-col :span="16">
                <a-form-item label="变更说明">
                  <a-input
                    v-model:value="form.reason"
                    size="small"
                    placeholder="如：客户取消某产品、交期调整、未发货部分按新单价执行（选填）"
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
              <!-- 变更过的字段下只展示原值（新值已在上方字段展示，避免重复） -->
              <div v-if="field.diff" class="field-change-hint">
                原{{ field.diff.label }}：{{ field.diff.oldValue }}
              </div>
            </div>
          </div>
          <a-form v-show="!basicInfoCollapsed && !isLocked" layout="inline" class="header-form">
            <a-row :gutter="[12, 8]" style="width: 100%">
              <a-col :span="6">
                <div class="readonly-kv">
                  <span class="field-name">销售单号：</span>
                  <span class="field-value">{{ form.orderNo || '—' }}</span>
                </div>
              </a-col>
              <a-col :span="6">
                <a-form-item label="紧急度" :class="{ 'is-changed': !!headerDiffs.urgency }">
                  <a-select
                    v-model:value="form.header.urgency"
                    size="small"
                    :options="urgencyOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.urgency" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="合同类型" :class="{ 'is-changed': !!headerDiffs.contractType }">
                  <a-select
                    v-model:value="form.header.contractType"
                    size="small"
                    :options="contractTypeOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.contractType" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="合同编号" :class="{ 'is-changed': !!headerDiffs.contractNo }">
                  <a-input
                    v-model:value="form.header.contractNo"
                    size="small"
                    placeholder="请输入 合同编号"
                  />
                  <FieldChangeHint :diff="headerDiffs.contractNo" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="结算币种"
                  :class="{ 'is-changed': !!headerDiffs.settlementCurrency }"
                >
                  <a-select
                    v-model:value="form.header.settlementCurrency"
                    size="small"
                    :options="currencyOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.settlementCurrency" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="订单类型" :class="{ 'is-changed': !!headerDiffs.orderType }">
                  <a-select
                    v-model:value="form.header.orderType"
                    size="small"
                    :options="orderTypeOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.orderType" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="客户名称"
                  required
                  :class="{ 'is-changed': !!headerDiffs.customerName }"
                >
                  <CustomerSelect
                    v-model="form.header.customerName"
                    size="small"
                    placeholder="请搜索或选择客户名称"
                    @change="onCustomerChange"
                  />
                  <FieldChangeHint :diff="headerDiffs.customerName" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="联系人" :class="{ 'is-changed': !!headerDiffs.contactPerson }">
                  <a-select
                    v-model:value="form.header.contactPerson"
                    size="small"
                    placeholder="请选择 联系人"
                    allow-clear
                    :options="contactOpts"
                    @change="onContactChange"
                  />
                  <FieldChangeHint :diff="headerDiffs.contactPerson" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="联系人电话"
                  :class="{ 'is-changed': !!headerDiffs.contactPhone }"
                >
                  <a-input
                    v-model:value="form.header.contactPhone"
                    size="small"
                    placeholder="请输入 联系人电话"
                  />
                  <FieldChangeHint :diff="headerDiffs.contactPhone" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="交货地址"
                  :class="{ 'is-changed': !!headerDiffs.deliveryAddress }"
                >
                  <a-input
                    v-model:value="form.header.deliveryAddress"
                    size="small"
                    placeholder="请输入 交货地址"
                  />
                  <FieldChangeHint :diff="headerDiffs.deliveryAddress" />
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
                <a-form-item
                  label="技术规范编码"
                  :class="{ 'is-changed': !!headerDiffs.techSpecCode }"
                >
                  <a-input
                    v-model:value="form.header.techSpecCode"
                    size="small"
                    placeholder="请输入 技术规范编码"
                  />
                  <FieldChangeHint :diff="headerDiffs.techSpecCode" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="交货日期" :class="{ 'is-changed': !!headerDiffs.reminderDate }">
                  <a-date-picker
                    v-model:value="form.header.reminderDate"
                    size="small"
                    style="width: 100%"
                    placeholder="请选择 交货日期"
                  />
                  <FieldChangeHint :diff="headerDiffs.reminderDate" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="业务员" :class="{ 'is-changed': !!headerDiffs.salesperson }">
                  <a-select
                    v-model:value="form.header.salesperson"
                    size="small"
                    :options="salespersonOpts"
                    show-search
                  />
                  <FieldChangeHint :diff="headerDiffs.salesperson" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="结算类型"
                  :class="{ 'is-changed': !!headerDiffs.settlementType }"
                >
                  <a-select
                    v-model:value="form.header.settlementType"
                    size="small"
                    allow-clear
                    placeholder="请选择 结算类型"
                    :options="settlementTypeOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.settlementType" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item label="付款比例" :class="{ 'is-changed': !!headerDiffs.paymentRatio }">
                  <a-select
                    v-model:value="form.header.paymentRatio"
                    size="small"
                    allow-clear
                    placeholder="请选择 付款比例"
                    :options="paymentRatioOpts"
                  />
                  <FieldChangeHint :diff="headerDiffs.paymentRatio" />
                </a-form-item>
              </a-col>
              <a-col :span="6">
                <a-form-item
                  label="首付/定金金额"
                  :class="{ 'is-changed': !!headerDiffs.downPaymentAmount }"
                >
                  <a-input-number
                    v-model:value="form.header.downPaymentAmount"
                    size="small"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                    placeholder="请输入 首付/定金金额"
                  />
                  <FieldChangeHint :diff="headerDiffs.downPaymentAmount" />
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
                    :maxlength="1000"
                    show-count
                    placeholder="请输入 备注"
                  />
                  <FieldChangeHint :diff="headerDiffs.remark" />
                </a-form-item>
              </a-col>
            </a-row>
          </a-form>
        </div>

        <div class="section-block lines-block">
          <div class="section-title-row">
            <span class="section-title">销售明细</span>
          </div>
          <div class="table-toolbar">
            <div class="toolbar-left">
              <a-button size="small" class="tax-toggle-btn" @click="toggleTaxMode">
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
            row-key="salesLineId"
            class="price-change-table"
            :columns="visibleColumns"
            :data-source="form.lines"
            :pagination="false"
            :row-class-name="lineRowClassName"
            :scroll="{ x: tableScrollX, y: 'calc(100vh - 520px)' }"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'productName'">
                <span>{{ record.productName || '—' }}</span>
                <a-tag v-if="record.cancelled" color="default" class="cancelled-tag">已取消</a-tag>
              </template>
              <template v-else-if="isMoneyKey(column.key)">
                {{ formatPriceChangeAbsMoney(record[column.key]) }}
              </template>
              <template v-else-if="column.key === 'oldLineDiscountRate'">
                {{ formatPriceChangeDiscount(record.oldLineDiscountRate) }}
              </template>
              <template v-else-if="column.key === 'newQty'">
                <a-input-number
                  v-if="!isLocked && !record.cancelled"
                  v-model:value="record.newQty"
                  :min="Number(record.appliedShipQty) || 0"
                  :precision="4"
                  :formatter="inputNumberFormatter"
                  :parser="inputNumberParser"
                  class="line-editor"
                  :class="{ 'cell-changed': qtyChanged(record) }"
                  style="width: 100%"
                  @change="() => onPriceChange(record, 'unitPrice')"
                />
                <span v-else :class="{ 'cell-changed': qtyChanged(record) }">{{
                  record.newQty ?? '—'
                }}</span>
              </template>
              <template v-else-if="column.key === 'newDeliveryDate'">
                <a-date-picker
                  v-if="!isLocked"
                  :value="record.newDeliveryDate ? dayjs(record.newDeliveryDate) : null"
                  size="small"
                  style="width: 100%"
                  :disabled="record.cancelled"
                  @change="(val) => onDeliveryDateChange(record, val)"
                />
                <span v-else>{{ record.newDeliveryDate || '—' }}</span>
              </template>
              <template v-else-if="column.key === 'newTaxRate'">
                <a-input-number
                  v-if="!isLocked"
                  v-model:value="record.newTaxRate"
                  :min="0"
                  :max="100"
                  :precision="2"
                  :disabled="record.cancelled"
                  class="line-editor"
                  :class="{ 'cell-changed': taxChanged(record) }"
                  style="width: 100%"
                  @change="() => onPriceChange(record, 'unitPrice')"
                />
                <span v-else :class="{ 'cell-changed': taxChanged(record) }">{{
                  record.newTaxRate ?? '—'
                }}</span>
              </template>
              <template v-else-if="column.key === 'newUnitPriceExTax'">
                <a-input-number
                  v-if="!isLocked && taxModeExcluding"
                  v-model:value="record.newUnitPriceExTax"
                  :min="0"
                  :precision="2"
                  :formatter="inputNumberFormatter"
                  :parser="inputNumberParser"
                  :disabled="record.cancelled"
                  class="line-editor"
                  :class="{ 'cell-changed': priceExChanged(record) }"
                  style="width: 100%"
                  @change="() => onPriceChange(record, 'unitPrice')"
                />
                <span v-else :class="{ 'cell-changed': priceExChanged(record) }">{{
                  formatPriceChangeAbsMoney(record.newUnitPriceExTax)
                }}</span>
              </template>
              <template v-else-if="column.key === 'newUnitPriceInTax'">
                <a-input-number
                  v-if="!isLocked && !taxModeExcluding"
                  v-model:value="record.newUnitPriceInTax"
                  :min="0"
                  :precision="2"
                  :formatter="inputNumberFormatter"
                  :parser="inputNumberParser"
                  :disabled="record.cancelled"
                  class="line-editor"
                  :class="{ 'cell-changed': priceInChanged(record) }"
                  style="width: 100%"
                  @change="() => onPriceChange(record, 'unitPrice')"
                />
                <span v-else :class="{ 'cell-changed': priceInChanged(record) }">{{
                  formatPriceChangeAbsMoney(record.newUnitPriceInTax)
                }}</span>
              </template>
              <template v-else-if="column.key === 'newLineDiscountRate'">
                <a-input-number
                  v-if="canEditDiscount && !record.cancelled"
                  v-model:value="record._newDiscountPercent"
                  :min="0"
                  :precision="2"
                  :formatter="inputNumberFormatter"
                  :parser="inputNumberParser"
                  style="width: 100%"
                  @change="() => onDiscountPercentChange(record)"
                />
                <span v-else>{{ formatPriceChangeDiscount(record.newLineDiscountRate) }}</span>
              </template>
              <template v-else-if="column.key === 'deltaAmountExTax'">
                <span :class="deltaClass(record.deltaAmountExTax)">
                  {{ formatPriceChangeMoney(record.deltaAmountExTax) }}
                </span>
              </template>
              <template v-else-if="column.key === 'deltaAmountInTax'">
                <span :class="deltaClass(record.deltaAmountInTax)">
                  {{ formatPriceChangeMoney(record.deltaAmountInTax) }}
                </span>
              </template>
              <template v-else-if="column.dataIndex === 'oldSupplementDesc'">
                {{ displayLineText(record.oldSupplementDesc) }}
              </template>
              <template v-else-if="column.key === 'newSupplementDesc'">
                <div
                  v-if="!isLocked && !record.cancelled"
                  :class="{ 'cell-changed': supplementChanged(record) }"
                >
                  <SalesLineLongTextCell
                    :value="record.newSupplementDesc"
                    @edit="openSupplementEdit(record)"
                  />
                </div>
                <span
                  v-else
                  :class="{ 'cell-changed': supplementChanged(record) }"
                  :title="displayLineText(record.newSupplementDesc)"
                >
                  {{ displayLineText(record.newSupplementDesc) }}
                </span>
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
                  v-else-if="!canCancelPriceChangeLine(record)"
                  title="该明细已全部占用发货，无法取消未发部分"
                >
                  <a-button type="link" size="small" disabled>取消行</a-button>
                </a-tooltip>
                <a-button v-else type="link" size="small" danger @click="toggleCancelLine(record)">
                  取消行
                </a-button>
              </template>
              <template v-else>
                {{ record[column.dataIndex] ?? '—' }}
              </template>
            </template>
          </a-table>

          <div class="summary-bar">
            <template v-if="showExTaxColumns">
              <span>原总额（不含税） {{ formatPriceChangeAbsMoney(summary.oldAmountExTax) }}</span>
            </template>
            <template v-if="showInTaxColumns">
              <span>原总额（含税） {{ formatPriceChangeAbsMoney(summary.oldAmountInTax) }}</span>
            </template>
            <template v-if="showExTaxColumns">
              <span
                >变更后总额（不含税） {{ formatPriceChangeAbsMoney(summary.newAmountExTax) }}</span
              >
            </template>
            <template v-if="showInTaxColumns">
              <span
                >变更后总额（含税） {{ formatPriceChangeAbsMoney(summary.newAmountInTax) }}</span
              >
            </template>
            <span v-if="showExTaxColumns" :class="deltaClass(summary.deltaAmountExTax)">
              差额（不含税） {{ formatPriceChangeMoney(summary.deltaAmountExTax) }}
            </span>
            <span v-if="showInTaxColumns" :class="deltaClass(summary.deltaAmountInTax)">
              差额（含税） {{ formatPriceChangeMoney(summary.deltaAmountInTax) }}
            </span>
            <span>已改 {{ summary.changedCount }} 行</span>
          </div>
          <p class="hint">
            「取消行」保留明细履历，未发部分不再交付；已占用发货的数量不能再往下调。改单价仅互算含税/不含税金额，不联动行折扣；改折扣会按标准价反算含税/不含税单价。
          </p>
        </div>
      </template>
    </div>

    <template v-if="!(pageMode && readOnly)" #footer>
      <a-button size="small" @click="handleCancel">{{ readOnly ? '返回' : '取消' }}</a-button>
      <template v-if="isReview">
        <a-button size="small" danger :disabled="!activeOrder" @click="handleReject">驳回</a-button>
        <a-button type="primary" size="small" :disabled="!activeOrder" @click="handleApprove">
          通过
        </a-button>
      </template>
      <template v-else-if="!readOnly">
        <!-- 新建：暂存草稿；编辑草稿/驳回：保存内容 -->
        <a-button size="small" :disabled="!activeOrder" @click="handleSaveDraft">
          {{ isEditableExisting ? '保存' : '暂存' }}
        </a-button>
        <a-button type="primary" size="small" :disabled="!activeOrder" @click="handleSubmit">
          {{ isRejectedExisting ? '再次提交' : '提交审核' }}
        </a-button>
      </template>
    </template>
  </FormCreateShell>

  <a-modal
    v-model:open="supplementEdit.open"
    title="编辑补充说明"
    :width="720"
    :mask-closable="false"
    destroy-on-close
    @cancel="supplementEdit.open = false"
  >
    <a-textarea
      v-model:value="supplementEdit.draft"
      :rows="8"
      placeholder="请输入补充说明"
      show-count
      :maxlength="5000"
    />
    <template #footer>
      <a-button @click="supplementEdit.open = false">取消</a-button>
      <a-button type="primary" @click="confirmSupplementEdit">确定</a-button>
    </template>
  </a-modal>
</template>

<script>
export default { name: 'SalesPriceChangeModal' }
</script>

<script setup>
import { computed, defineComponent, h, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import dayjs from 'dayjs'
import {
  filterColumnsBySalesOrderDiscount,
  isLineDiscountDisabled,
  normalizeDiscountRate,
  round2,
} from '@/utils/salesOrderPricing'
import { functionParamState, isSalesOrderDiscountEnabled } from '@/store/functionParamStore'
import { inputNumberFormatter, inputNumberParser } from '@/utils/numberFormat'
import {
  ORDER_CHANGE_HEADER_KEYS,
  ORDER_CHANGE_HEADER_LABELS,
  PRICE_CHANGE_REASON_OPTIONS,
  PRICE_CHANGE_STATUS,
  buildPriceChangeDraftLines,
  canCancelPriceChangeLine,
  formatOrderChangeHeaderValue,
  formatPriceChangeAbsMoney,
  formatPriceChangeDiscount,
  formatPriceChangeMoney,
  formatReasonTypes,
  isCustomerChanged,
  listOrderChangeHeaderDiffs,
  normalizePriceChangeLine,
  normalizeReasonTypes,
  recalcPriceChangeLine,
  snapshotOrderChangeHeader,
  summarizePriceChangeLines,
} from '@/utils/salesPriceChange'
import SalesLineLongTextCell from './SalesLineLongTextCell.vue'
import {
  approveSalesPriceChange,
  canApplySalesPriceChange,
  getBlockingPriceChange,
  getPendingPriceChange,
  rejectSalesPriceChange,
  resolveSalesOrderChangeStatus,
  submitExistingSalesPriceChange,
  submitSalesPriceChange,
  updateSalesPriceChange,
} from '@/store/salesPriceChangeStore'
import { getSalesOrderById, salesOrderState } from '@/store/salesOrderStore'
import { getCustomerOptions } from '@/store/customerStore'
import {
  contractTypeOptions,
  settlementCurrencyOptions,
  orderTypeOptions,
  deliveryMethodOptions,
  settlementTypeOptions,
  paymentRatioOptions,
  salespersonOptions,
} from '@/mock/salesOrderOptions'
import { getUrgencyOptions } from '@/constants/urgency'
import FormCreateShell from '@/components/FormCreateShell.vue'
import { useFormCreateModal } from '@/composables/useFormCreateModal'
import CustomerSelect from './CustomerSelect.vue'

/** 变更字段下方橙色提示：仅展示原值（控件/只读行已是新值） */
const FieldChangeHint = defineComponent({
  name: 'FieldChangeHint',
  props: {
    diff: { type: Object, default: null },
  },
  setup(props) {
    return () => {
      if (!props.diff) return null
      return h(
        'div',
        { class: 'field-change-hint' },
        `原${props.diff.label}：${props.diff.oldValue}`,
      )
    }
  },
})

const props = defineProps({
  open: { type: Boolean, default: false },
  pageMode: { type: Boolean, default: false },
  listPath: { type: String, default: '/sales/order-changes' },
  salesOrder: { type: Object, default: null },
  pendingChange: { type: Object, default: null },
  /** 新建页预选销售订单 id */
  initialSalesOrderId: { type: String, default: '' },
  /** 变更单独立详情：只读，不跳销售订单 */
  readOnly: { type: Boolean, default: false },
})

const emit = defineEmits(['update:open', 'done'])

const pickedOrderId = ref(undefined)
const pickedOrder = ref(null)

const activeOrder = computed(() => props.salesOrder || pickedOrder.value)
const activePending = computed(() => props.pendingChange || null)
const isReview = computed(
  () => !props.readOnly && activePending.value?.status === PRICE_CHANGE_STATUS.PENDING,
)
/** 审核页或详情页：只读展示 */
const isLocked = computed(() => props.readOnly || isReview.value)
/** 草稿/已驳回进入编辑页：表单可改，页脚为保存 + 提交 */
const isEditableExisting = computed(
  () =>
    !props.readOnly &&
    (activePending.value?.status === PRICE_CHANGE_STATUS.DRAFT ||
      activePending.value?.status === PRICE_CHANGE_STATUS.REJECTED),
)
const isRejectedExisting = computed(
  () => activePending.value?.status === PRICE_CHANGE_STATUS.REJECTED,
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

const orderSelectOptions = computed(() => {
  void salesOrderState.orders
  return (salesOrderState.orders || [])
    .filter((o) => canApplySalesPriceChange(o))
    .map((o) => {
      const changeStatus = resolveSalesOrderChangeStatus(o.id)
      const blocked = Boolean(getBlockingPriceChange(o.id))
      const statusText = changeStatus === '-' ? '无变更' : changeStatus
      return {
        label: `${o.orderNo || o.id} · ${o.customerName || '—'} · ${statusText}`,
        value: o.id,
        disabled: blocked,
      }
    })
})

const taxModeExcluding = ref(true)
const columnDisplayMode = ref('all')
const basicInfoCollapsed = ref(false)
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

const urgencyOpts = getUrgencyOptions()
const contractTypeOpts = contractTypeOptions.map((v) => ({ label: v, value: v }))
const currencyOpts = settlementCurrencyOptions.map((v) => ({ label: v, value: v }))
const orderTypeOpts = orderTypeOptions.map((v) => ({ label: v, value: v }))
const deliveryMethodOpts = deliveryMethodOptions.map((v) => ({ label: v, value: v }))
const settlementTypeOpts = settlementTypeOptions.map((v) => ({ label: v, value: v }))
const paymentRatioOpts = paymentRatioOptions.map((v) => ({ label: v, value: v }))
const salespersonOpts = salespersonOptions.map((v) => ({ label: v, value: v }))

const taxModeHint = computed(() =>
  taxModeExcluding.value
    ? '当前：按不含税单价录入，系统自动反算含税价（不联动行折扣）'
    : '当前：按含税单价录入，系统自动反算不含税价（不联动行折扣）',
)

const canEditDiscount = computed(
  () =>
    isSalesOrderDiscountEnabled() &&
    !isLocked.value &&
    !isLineDiscountDisabled(activeOrder.value?.discountStrategy),
)

const form = reactive({
  reasonType: [],
  reason: '',
  orderNo: '',
  oldCustomerName: '',
  newCustomerName: '',
  headerOld: snapshotOrderChangeHeader(),
  header: toHeaderDraft(),
  lines: [],
})

const contactOpts = computed(() => {
  const customer = getCustomerOptions().find((c) => c.value === form.header.customerName)
  return (customer?.contacts || []).map((c) => ({ label: c.name, value: c.name, phone: c.phone }))
})

const headerDiffs = computed(() => {
  const map = {}
  listOrderChangeHeaderDiffs(form.headerOld, snapshotOrderChangeHeader(form.header)).forEach(
    (item) => {
      map[item.key] = item
    },
  )
  return map
})

const headerDisplayFields = computed(() => {
  const snap = snapshotOrderChangeHeader(form.header)
  return [
    {
      key: 'orderNo',
      label: '销售单号',
      value: form.orderNo || '—',
      changed: false,
      diff: null,
      fullRow: false,
    },
    ...ORDER_CHANGE_HEADER_KEYS.map((key) => ({
      key,
      label: ORDER_CHANGE_HEADER_LABELS[key] || key,
      value: formatOrderChangeHeaderValue(key, snap[key]),
      changed: Boolean(headerDiffs.value[key]),
      diff: headerDiffs.value[key] || null,
      fullRow: key === 'remark',
    })),
  ]
})

function numChanged(a, b) {
  return Math.abs((Number(a) || 0) - (Number(b) || 0)) > 1e-9
}

function qtyChanged(row) {
  return numChanged(row?.newQty, row?.oldQty)
}

function taxChanged(row) {
  return numChanged(row?.newTaxRate, row?.oldTaxRate)
}

function priceExChanged(row) {
  return numChanged(row?.newUnitPriceExTax, row?.oldUnitPriceExTax)
}

function priceInChanged(row) {
  return numChanged(row?.newUnitPriceInTax, row?.oldUnitPriceInTax)
}

function displayLineText(value) {
  const text = String(value || '').trim()
  return text || '—'
}

function supplementChanged(row) {
  return String(row?.newSupplementDesc || '').trim() !== String(row?.oldSupplementDesc || '').trim()
}

const supplementEdit = reactive({
  open: false,
  record: null,
  draft: '',
})

function openSupplementEdit(record) {
  supplementEdit.record = record
  supplementEdit.draft = record?.newSupplementDesc || ''
  supplementEdit.open = true
}

function confirmSupplementEdit() {
  if (supplementEdit.record) {
    supplementEdit.record.newSupplementDesc = supplementEdit.draft || ''
  }
  supplementEdit.open = false
}

function hydrateSupplementFromOrder(row, order) {
  const hasOld = row?.oldSupplementDesc != null
  const hasNew = row?.newSupplementDesc != null
  if (hasOld || hasNew) {
    return {
      ...row,
      oldSupplementDesc: hasOld
        ? String(row.oldSupplementDesc || '')
        : String(row.supplementDesc || ''),
      newSupplementDesc: hasNew
        ? String(row.newSupplementDesc || '')
        : hasOld
          ? String(row.oldSupplementDesc || '')
          : String(row.supplementDesc || ''),
    }
  }
  if (props.readOnly || !order) {
    return { ...row, oldSupplementDesc: '', newSupplementDesc: '' }
  }
  const line = (order.lineItems || []).find((item) => item.id === row.salesLineId)
  const fallback = String(line?.supplementDesc || '')
  return { ...row, oldSupplementDesc: fallback, newSupplementDesc: fallback }
}

const moneyKeys = new Set([
  'oldUnitPriceExTax',
  'oldUnitPriceInTax',
  'oldAmountExTax',
  'oldAmountInTax',
  'oldLineDiscountAmount',
  'newAmountExTax',
  'newAmountInTax',
  'newLineDiscountAmount',
])

function isMoneyKey(key) {
  return moneyKeys.has(key)
}

function toHeaderDraft(source = {}) {
  const snap = snapshotOrderChangeHeader(source)
  return {
    ...snap,
    reminderDate: snap.reminderDate ? dayjs(snap.reminderDate) : null,
  }
}

function toggleBasicInfo() {
  basicInfoCollapsed.value = !basicInfoCollapsed.value
}

const allColumns = [
  {
    title: '产品名称',
    key: 'productName',
    dataIndex: 'productName',
    width: 168,
    ellipsis: true,
    fixed: 'left',
  },
  { title: '产品编号', dataIndex: 'productCode', width: 120, ellipsis: true },
  { title: '规格型号', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', dataIndex: 'material', width: 88, ellipsis: true },
  { title: '原数量', dataIndex: 'oldQty', width: 72, align: 'right' },
  { title: '新数量', key: 'newQty', width: 100, align: 'right' },
  { title: '已占用发货', dataIndex: 'appliedShipQty', width: 96, align: 'right' },
  { title: '原交货日期', dataIndex: 'oldDeliveryDate', width: 110 },
  { title: '新交货日期', key: 'newDeliveryDate', width: 140 },
  { title: '原税率(%)', dataIndex: 'oldTaxRate', width: 88, align: 'right' },
  { title: '新税率(%)', key: 'newTaxRate', width: 100, align: 'right' },
  { title: '原单价（不含税）', key: 'oldUnitPriceExTax', width: 122, align: 'right' },
  { title: '原单价（含税）', key: 'oldUnitPriceInTax', width: 110, align: 'right' },
  { title: '原总额（不含税）', key: 'oldAmountExTax', width: 122, align: 'right' },
  { title: '原总额（含税）', key: 'oldAmountInTax', width: 110, align: 'right' },
  { title: '原行折扣(%)', key: 'oldLineDiscountRate', width: 100, align: 'right' },
  { title: '原行优惠', key: 'oldLineDiscountAmount', width: 100, align: 'right' },
  { title: '新单价（不含税）', key: 'newUnitPriceExTax', width: 130, align: 'right' },
  { title: '新单价（含税）', key: 'newUnitPriceInTax', width: 120, align: 'right' },
  { title: '新总额（不含税）', key: 'newAmountExTax', width: 122, align: 'right' },
  { title: '新总额（含税）', key: 'newAmountInTax', width: 110, align: 'right' },
  { title: '新行折扣(%)', key: 'newLineDiscountRate', width: 120, align: 'right' },
  { title: '新行优惠', key: 'newLineDiscountAmount', width: 100, align: 'right' },
  { title: '差额（不含税）', key: 'deltaAmountExTax', width: 118, align: 'right' },
  { title: '差额（含税）', key: 'deltaAmountInTax', width: 110, align: 'right' },
  { title: '原补充说明', dataIndex: 'oldSupplementDesc', width: 140, ellipsis: true },
  { title: '新补充说明', key: 'newSupplementDesc', width: 160 },
  { title: '操作', key: 'action', width: 88, align: 'center', fixed: 'right' },
]

const showExTaxColumns = computed(() => columnDisplayMode.value !== 'inTax')
const showInTaxColumns = computed(() => columnDisplayMode.value !== 'exTax')

const visibleColumns = computed(() => {
  void functionParamState.params.enableSalesOrderDiscount
  return filterColumnsBySalesOrderDiscount(
    allColumns.filter((col) => {
      if (!showExTaxColumns.value && exTaxColumnKeys.has(col.key)) return false
      if (!showInTaxColumns.value && inTaxColumnKeys.has(col.key)) return false
      return true
    }),
    isSalesOrderDiscountEnabled(),
  )
})

const tableScrollX = computed(() =>
  visibleColumns.value.reduce((sum, col) => sum + (Number(col.width) || 100), 0),
)

const summary = computed(() => summarizePriceChangeLines(form.lines))

function attachDiscountPercent(lines) {
  return (lines || []).map((row) => {
    const next = normalizePriceChangeLine(row, taxModeExcluding.value)
    next._newDiscountPercent = round2(normalizeDiscountRate(next.newLineDiscountRate, 1) * 100)
    return next
  })
}

function lineRowClassName(record) {
  return record.cancelled ? 'line-cancelled' : ''
}

function resetDraftFromOrder(order) {
  form.reasonType = []
  form.reason = ''
  form.orderNo = order?.orderNo || ''
  form.headerOld = snapshotOrderChangeHeader(order)
  form.header = toHeaderDraft(order)
  form.oldCustomerName = String(form.headerOld.customerName || '').trim()
  form.newCustomerName = form.oldCustomerName
  taxModeExcluding.value = true
  form.lines = attachDiscountPercent(buildPriceChangeDraftLines(order))
}

function loadFromPending(change, order) {
  form.reasonType = normalizeReasonTypes(change.reasonType)
  form.reason = change.reason || ''
  form.orderNo = change.salesOrderNo || order?.orderNo || ''
  // 优先用变更单落库的 headerOld / headerNew，保证详情能算出「原→新」
  form.headerOld = snapshotOrderChangeHeader(
    change.headerOld || {
      customerName: change.oldCustomerName || order?.customerName,
    },
  )
  if (change.headerNew) {
    form.header = toHeaderDraft(change.headerNew)
  } else if (!props.readOnly && order) {
    // 编辑草稿/待审且缺 headerNew：以当前订单为底稿
    form.header = toHeaderDraft({
      ...order,
      customerName: change.newCustomerName || form.headerOld.customerName || order.customerName,
    })
  } else {
    // 详情/审核只读且缺 headerNew：勿用整单现态当新值（会误标大量「变更」），在旧头上叠客户名
    form.header = toHeaderDraft({
      ...form.headerOld,
      customerName: change.newCustomerName || form.headerOld.customerName,
    })
  }
  form.oldCustomerName = String(form.headerOld.customerName || '').trim()
  form.newCustomerName = String(form.header.customerName || form.oldCustomerName).trim()
  taxModeExcluding.value = change.taxModeExcluding !== false
  form.lines = attachDiscountPercent(
    (change.lines || []).map((row) => hydrateSupplementFromOrder(row, order)),
  )
}

function hydrateForm() {
  columnDisplayMode.value = 'all'
  basicInfoCollapsed.value = false
  const order = activeOrder.value
  if (props.pendingChange) {
    loadFromPending(props.pendingChange, order)
    return
  }
  if (!order) {
    form.reasonType = []
    form.reason = ''
    form.orderNo = ''
    form.headerOld = snapshotOrderChangeHeader()
    form.header = toHeaderDraft()
    form.oldCustomerName = ''
    form.newCustomerName = ''
    form.lines = []
    return
  }
  resetDraftFromOrder(order)
}

function onPickOrder(orderId) {
  if (!orderId) {
    pickedOrder.value = null
    hydrateForm()
    return
  }
  if (getPendingPriceChange(orderId)) {
    message.warning('已有待审核的订单变更，请先完成审核')
    pickedOrderId.value = undefined
    pickedOrder.value = null
    return
  }
  const order = getSalesOrderById(orderId)
  if (!order) {
    message.warning('销售订单不存在')
    pickedOrderId.value = undefined
    return
  }
  if (!canApplySalesPriceChange(order)) {
    message.warning('仅「进行中」的销售订单可申请订单变更')
    pickedOrderId.value = undefined
    return
  }
  pickedOrder.value = order
  resetDraftFromOrder(order)
}

watch(
  () => [
    props.open,
    props.pageMode,
    props.salesOrder?.id,
    props.pendingChange?.id,
    props.initialSalesOrderId,
  ],
  () => {
    if (!props.pageMode && !props.open) return
    if (!props.salesOrder && !props.pendingChange) {
      pickedOrder.value = null
      pickedOrderId.value = undefined
      if (props.initialSalesOrderId) {
        pickedOrderId.value = props.initialSalesOrderId
        onPickOrder(props.initialSalesOrderId)
        return
      }
    }
    hydrateForm()
  },
  { immediate: true },
)

function onPriceChange(record, editMode = 'unitPrice') {
  recalcPriceChangeLine(record, {
    taxModeExcluding: taxModeExcluding.value,
    editMode,
  })
  record._newDiscountPercent = round2(normalizeDiscountRate(record.newLineDiscountRate, 1) * 100)
}

function onDiscountPercentChange(record) {
  record.newLineDiscountRate = normalizeDiscountRate(
    (Number(record._newDiscountPercent) || 100) / 100,
    1,
  )
  onPriceChange(record, 'discount')
}

function onDeliveryDateChange(record, val) {
  record.newDeliveryDate = val ? val.format('YYYY-MM-DD') : ''
}

function toggleCancelLine(record) {
  if (record.cancelled) {
    record.cancelled = false
    if (!record.oldCancelled) record.newQty = record.oldQty
    onPriceChange(record, 'unitPrice')
    return
  }
  if (!canCancelPriceChangeLine(record)) {
    message.warning('该明细已全部占用发货，无法取消未发部分')
    return
  }
  record.cancelled = true
  onPriceChange(record, 'unitPrice')
  message.info('已标记取消行：未发部分不再交付，明细仍保留在订单履历，审核通过后生效。')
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

function onCustomerChange(nextName) {
  form.header.customerName = nextName || ''
  form.header.contactPerson = undefined
  form.header.contactPhone = ''
  form.newCustomerName = form.header.customerName
  if (isCustomerChanged(form)) {
    message.info(`原客户：${form.oldCustomerName || '—'} → 新客户：${form.newCustomerName || '—'}`)
  }
}

function onContactChange(name) {
  const contact = contactOpts.value.find((c) => c.value === name)
  if (contact?.phone) form.header.contactPhone = contact.phone
}

/** 组装提交/暂存共用参数 */
function buildSubmitArgs() {
  form.newCustomerName = form.header.customerName
  return {
    salesOrder: activeOrder.value,
    lines: form.lines,
    reasonType: form.reasonType,
    reason: form.reason,
    taxModeExcluding: taxModeExcluding.value,
    oldCustomerName: form.oldCustomerName,
    newCustomerName: form.header.customerName,
    headerOld: form.headerOld,
    headerNew: snapshotOrderChangeHeader(form.header),
  }
}

/** 新建暂存草稿，或编辑态仅保存内容 */
function handleSaveDraft() {
  if (!activeOrder.value) {
    message.warning('请先选择销售订单')
    return
  }
  const args = buildSubmitArgs()
  let res
  if (isEditableExisting.value && activePending.value?.id) {
    res = updateSalesPriceChange(activePending.value.id, args)
  } else {
    res = submitSalesPriceChange({ ...args, asDraft: true })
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
    message.warning('请先选择销售订单')
    return
  }
  const args = buildSubmitArgs()
  let res
  // 编辑草稿/驳回：先落盘再提交审核
  if (isEditableExisting.value && activePending.value?.id) {
    const saved = updateSalesPriceChange(activePending.value.id, args)
    if (!saved.ok) {
      message.warning(saved.message)
      return
    }
    res = submitExistingSalesPriceChange(activePending.value.id)
  } else {
    res = submitSalesPriceChange({ ...args, asDraft: false })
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
  const res = approveSalesPriceChange(pending.id)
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
  const res = rejectSalesPriceChange(pending.id)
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
.pending-alert {
  margin-bottom: 0;
}

/* 盒子与盒子垂直间距 8px（对齐列表/详情白盒间距） */
.price-change-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reason-form {
  :deep(.ant-form-item-row) {
    align-items: center;
  }

  :deep(.ant-form-item-label) {
    padding-top: 0;
  }

  :deep(.ant-select-selector),
  :deep(.ant-input) {
    min-height: 24px;
  }
}

.reason-meta {
  margin-bottom: 0;
}

.field-tip {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  line-height: 1.5;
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
  font-weight: 600;
  font-size: 14px;
  color: rgba(0, 0, 0, 0.88);
}

.collapse-btn {
  padding: 0;
}

.meta-display {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-bottom: 12px;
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

/* 编辑表单 / 详情只读：变更字段下仅展示原值 */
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

.hint-arrow,
:deep(.hint-arrow) {
  margin: 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: #fa8c16;
}

.header-display-item.is-changed .field-change-hint {
  margin-top: 4px;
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

.delta-up {
  color: #cf1322;
}

.delta-down {
  color: #389e0d;
}

.cancelled-tag {
  margin-left: 6px;
}

.cell-changed {
  color: #cf1322 !important;
  font-weight: 600;
}

.price-change-table {
  :deep(.line-editor.cell-changed .ant-input-number-input) {
    color: #cf1322;
    font-weight: 600;
  }

  :deep(.cell-changed .preview) {
    color: #cf1322;
    font-weight: 600;
  }

  :deep(tr.line-cancelled > td) {
    background: #f5f5f5 !important;
  }
}
</style>
