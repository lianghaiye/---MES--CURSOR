<template>
  <FormCreateShell
    :page-mode="pageMode"
    :open="open"
    :title="shellTitle"
    width="1400px"
    class="purchase-req-form-modal"
    @cancel="handleCancel"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="form-layout">
      <div class="section-block modal-basic-card" :class="{ 'is-collapsed': basicInfoCollapsed }">
        <div class="section-title-row">
          <span class="section-title">基本信息</span>
          <a-button type="link" size="small" class="collapse-btn" @click="toggleBasicInfo">
            {{ basicInfoCollapsed ? '展开' : '收起' }}
            <DownOutlined v-if="basicInfoCollapsed" />
            <UpOutlined v-else />
          </a-button>
        </div>
        <a-form
          v-show="!basicInfoCollapsed"
          :model="form"
          layout="inline"
          class="header-form horizontal-form"
        >
          <a-row :gutter="[12, 12]" style="width: 100%">
            <a-col :span="6">
              <a-form-item label="申请单号">
                <a-input
                  v-model:value="form.reqNo"
                  placeholder="不填则系统自动生成"
                  allow-clear
                  size="small"
                  :disabled="isEdit"
                />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label="采购类型">
                <a-select
                  v-model:value="form.requestType"
                  size="small"
                  :options="requestTypeOpts"
                  placeholder="请选择"
                />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label="紧急度">
                <a-select v-model:value="form.urgency" size="small" :options="urgencyOpts" />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label="关联销售订单">
                <SalesOrderSearchSelect
                  :value="form.salesOrderNo"
                  @update:value="onSalesOrderNoChange"
                />
              </a-form-item>
            </a-col>
            <a-col v-if="form.salesOrderNo" :span="24" class="so-info-col">
              <SalesOrderInfoBox :order-no="form.salesOrderNo" />
            </a-col>
            <a-col :span="6">
              <a-form-item label="期望到货日期" required>
                <a-date-picker
                  v-model:value="form.estimatedArrivalDate"
                  size="small"
                  style="width: 100%"
                  placeholder="请选择期望到货日期"
                />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label="收货仓库">
                <a-select
                  v-model:value="form.receivingWarehouse"
                  size="small"
                  allow-clear
                  placeholder="请选择收货仓库"
                  :options="warehouseOpts"
                  @change="onHeaderReceivingWarehouseChange"
                />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label="采购员">
                <a-select
                  v-model:value="form.salesperson"
                  size="small"
                  show-search
                  allow-clear
                  placeholder="请选择采购员"
                  :options="salespersonOpts"
                />
              </a-form-item>
            </a-col>
            <a-col :span="24">
              <a-form-item label="备注" class="remark-item">
                <a-textarea
                  v-model:value="form.remark"
                  :rows="2"
                  size="small"
                  :maxlength="500"
                  show-count
                  placeholder="请输入备注"
                />
              </a-form-item>
            </a-col>
          </a-row>
        </a-form>
      </div>

      <div class="section-block section-block--lines">
        <div class="section-title">采购清单</div>
        <div class="line-toolbar">
          <a-space>
            <a-button type="primary" size="small" :loading="addingItems" @click="openProductPicker">
              <PlusOutlined />
              添加物品
            </a-button>
            <TableColumnSettingButton @click="columnDrawerOpen = true" />
          </a-space>
        </div>

        <div
          ref="lineTablePanelRef"
          class="line-table-panel"
          :class="{ 'panel-scrolling': isLineTableScrolling }"
          :style="lineTablePanelStyle"
        >
          <div class="line-table-body" :class="{ 'is-scrolling': isLineTableScrolling }">
            <a-table
              :columns="displayColumns"
              :data-source="form.lineItems"
              row-key="id"
              size="small"
              bordered
              :pagination="false"
              :scroll="lineTableScroll"
            >
              <template #bodyCell="{ column, record, index }">
                <template v-if="column.key === 'index'">{{ index + 1 }}</template>
                <template v-else-if="column.key === 'productName'">
                  <span
                    v-if="lineItemCode(record)"
                    class="item-name-text"
                    :title="lineProductName(record)"
                  >
                    {{ lineProductName(record) || '—' }}
                  </span>
                  <span
                    v-else-if="isSpuLine(record)"
                    class="item-name-text"
                    :title="record.productName || record.spuName"
                  >
                    {{ record.productName || record.spuName || '—' }}
                  </span>
                  <InventoryLineItemSelect
                    v-else
                    :value="record.productCode || record.inventoryCode"
                    :fallback-name="lineProductName(record)"
                    placeholder="搜索名称"
                    enable-catalog-source-filter
                    :catalog-source="pickerCatalogSource"
                    @select-many="(items) => onLineItemSelectMany(record, items)"
                    @clear="onLineItemClear(record)"
                  />
                </template>
                <template v-else-if="column.key === 'productCode'">
                  <span v-if="lineItemCode(record)" :title="lineItemCode(record)">
                    {{ lineItemCode(record) }}
                  </span>
                  <InventoryLineItemSelect
                    v-else-if="!isSpuLine(record)"
                    :value="record.productCode || record.inventoryCode"
                    :fallback-name="lineProductName(record)"
                    placeholder="搜索编码"
                    enable-catalog-source-filter
                    :catalog-source="pickerCatalogSource"
                    @select-many="(items) => onLineItemSelectMany(record, items)"
                    @clear="onLineItemClear(record)"
                  />
                  <span v-else>—</span>
                </template>
                <template v-else-if="column.key === 'specModel'">
                  <a
                    v-if="isSpuLine(record)"
                    class="variant-field-link"
                    @click.prevent="openVariantConfig(record)"
                  >
                    {{ record.specModel || '点击配置' }}
                  </a>
                  <span v-else>{{ record.specModel || '—' }}</span>
                </template>
                <template v-else-if="column.key === 'material'">
                  <a
                    v-if="isSpuLine(record)"
                    class="variant-field-link"
                    @click.prevent="openVariantConfig(record)"
                  >
                    {{ record.material || '点击配置' }}
                  </a>
                  <span v-else>{{ record.material || '—' }}</span>
                </template>
                <template v-else-if="column.key === 'variantAttr'">
                  <a
                    v-if="isSpuLine(record)"
                    class="variant-field-link"
                    @click.prevent="openVariantConfig(record)"
                  >
                    {{ lineVariantDisplay(record) || '—' }}
                  </a>
                  <span v-else>{{ lineVariantDisplay(record) || '—' }}</span>
                </template>
                <template v-else-if="column.key === 'stockQty'">
                  {{ formatQty(record.stockQty) }}
                </template>
                <template v-else-if="column.key === 'demandQty'">
                  {{ formatQtyWithUnit(record.demandQty, lineInventoryUnit(record)) }}
                </template>
                <template v-else-if="column.key === 'convertHint'">
                  {{ formatConvertHint(record) }}
                </template>
                <template v-else-if="column.key === 'unit'">
                  <a-select
                    v-model:value="record.unit"
                    size="small"
                    show-search
                    allow-clear
                    :options="purchaseUnitOpts"
                    :filter-option="filterUnitOption"
                    placeholder="采购单位"
                    style="width: 100%"
                    @change="onUnitChange(record)"
                  />
                </template>
                <template v-else-if="column.key === 'orderSizeText'">
                  <span v-if="isOrderSizeReadonly(record)" title="来自生产计划的订货尺寸，不可修改">
                    {{ displayOrderSizeText(record) || '—' }}
                  </span>
                  <a v-else class="order-size-link" @click.prevent="openOrderSizeEdit(record)">
                    {{ displayOrderSizeText(record) || '填写订货尺寸' }}
                  </a>
                </template>
                <template v-else-if="column.key === 'planPurchaseQty'">
                  <div class="qty-with-unit-edit">
                    <a-input-number
                      v-model:value="record.planPurchaseQty"
                      size="small"
                      :min="0"
                      :precision="4"
                      :formatter="inputNumberFormatter"
                      :parser="inputNumberParser"
                      style="width: 100%"
                      @change="onQtyChange(record)"
                    />
                    <span v-if="record.unit || record.purchaseUnit" class="unit-suffix">{{
                      record.unit || record.purchaseUnit
                    }}</span>
                  </div>
                </template>
                <template v-else-if="column.key === 'settleQty'">
                  <div v-if="hasSettleUnit(record)" class="qty-with-unit-edit">
                    <a-input-number
                      v-model:value="record.settleQty"
                      size="small"
                      :min="0"
                      :precision="4"
                      :formatter="inputNumberFormatter"
                      :parser="inputNumberParser"
                      style="width: 100%"
                    />
                    <span class="unit-suffix">{{ record.settleUnit }}</span>
                  </div>
                  <span v-else>—</span>
                </template>
                <template v-else-if="column.key === 'designatedSupplier'">
                  <a-switch
                    v-model:checked="record.designatedSupplier"
                    size="small"
                    @change="(checked) => onDesignatedSupplierChange(record, checked)"
                  />
                </template>
                <template v-else-if="column.key === 'supplierName'">
                  <PlanSupplierSelect
                    v-if="record.designatedSupplier"
                    v-model:value="record.supplierName"
                    size="small"
                    placeholder="请选择供应商"
                  />
                  <span v-else>—</span>
                </template>
                <template v-else-if="column.key === 'receivingWarehouse'">
                  <a-select
                    v-model:value="record.receivingWarehouse"
                    size="small"
                    allow-clear
                    show-search
                    :options="warehouseOpts"
                    :filter-option="filterWarehouseOption"
                    placeholder="收货仓库"
                    style="width: 100%"
                  />
                </template>
                <template v-else-if="column.key === 'remark'">
                  <a-input
                    v-model:value="record.remark"
                    size="small"
                    allow-clear
                    placeholder="请输入备注"
                  />
                </template>
                <template v-else-if="column.key === 'actions'">
                  <a-space :size="4">
                    <a @click="openLineEdit(record)">编辑</a>
                    <a @click="cloneLine(record)">克隆</a>
                    <a class="danger-link" @click="removeLine(record.id)">删除</a>
                  </a-space>
                </template>
                <template v-else>
                  {{ record[column.dataIndex] ?? '—' }}
                </template>
              </template>
              <template #emptyText>
                <div class="line-empty-placeholder">暂无数据</div>
              </template>
            </a-table>
          </div>
          <InventoryLineTableFooter
            :columns="displayColumns"
            :scroll-x="lineScrollX"
            @add-line="addBlankLine"
          >
            <template #cell="{ column }">
              <template v-if="column.key === 'index'">合计</template>
              <template v-else-if="column.key === 'productCode'">
                项数 {{ lineSummary.lineCount }}
              </template>
              <template v-else-if="column.key === 'planPurchaseQty'">
                {{ formatQty(lineSummary.qtyTotal) }}
              </template>
            </template>
          </InventoryLineTableFooter>
        </div>
      </div>
    </div>

    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" :loading="saving" @click="handleSave">
        <CheckOutlined />
        保存
      </a-button>
    </template>
  </FormCreateShell>

  <SelectBomMaterialModal
    v-if="isActive"
    v-model:open="productPickerOpen"
    title="添加产品/物料"
    :include-spu-templates="!isSparePicker"
    enable-catalog-source-filter
    :default-catalog-source="pickerCatalogSource"
    @selected="onSalesProductsSelected"
  />

  <ConfigureSalesSpuVariantModal
    v-model:open="variantConfigOpen"
    :spu-id="variantConfigSpuId"
    :initial-variant-values="variantConfigInitialValues"
    confirm-text="确定"
    @confirm="onVariantConfigConfirm"
  />

  <TableColumnSettingDrawer
    v-model:open="columnDrawerOpen"
    v-model:settings="columnSettings"
    :default-settings="defaultColumnSettings"
    title="采购清单列设置"
  />

  <BomBlankSizeModal
    v-model:open="orderSizeOpen"
    purpose="order"
    :line="orderSizeModalLine"
    @confirm="onOrderSizeConfirm"
  />

  <PurchaseRequisitionLineEditModal
    v-model:open="lineEditOpen"
    :line="lineEditTarget"
    :warehouse-opts="warehouseOpts"
    @save="onLineEditSave"
  />
</template>

<script setup>
import {
  formatQty,
  formatQtyWithUnit,
  inputNumberFormatter,
  inputNumberParser,
  roundNumber,
} from '@/utils/numberFormat'
import { computed, reactive, ref, watch, nextTick } from 'vue'
import { Modal, message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { getWarehouseSelectOptions, warehouseState } from '@/store/warehouseStore'
import { resolveDefaultWarehouseByMaterialCode } from '@/utils/warehouseResolver'
import { PlusOutlined, CheckOutlined, UpOutlined, DownOutlined } from '@ant-design/icons-vue'
import { getUrgencyOptions } from '@/constants/urgency'
import {
  DEFAULT_REQUEST_TYPE,
  requestTypeOptions,
} from '@/mock/purchaseRequisitionOptions'
import { salespersonOptions } from '@/mock/salesOrderOptions'
import { mockInventory } from '@/mock/inventory'
import { createLineItem } from '@/mock/purchaseRequisitions'
import {
  addPurchaseRequisition,
  generateReqNo,
  updatePurchaseRequisition,
} from '@/store/purchaseRequisitionStore'
import SalesOrderSearchSelect from './SalesOrderSearchSelect.vue'
import SalesOrderInfoBox from './SalesOrderInfoBox.vue'
import { materialInfoState } from '@/store/materialInfoStore'
import {
  isSparePickerSource,
  resolveDefaultPickerSource,
  resolveSparePickerMaster,
} from '@/utils/purchasePickerSource'
import { getPurchaseUnitOptions, unitState } from '@/store/unitStore'
import {
  convertStockDemandToPurchase,
  purchaseQtyToStockQty,
  resolveInventoryUnit,
  resolveLinePurchaseConvertRate,
} from '@/utils/purchaseUomConvert'
import {
  applySettleFieldsFromMaterial,
  hasSettleUnit,
  resolveSettleEstimateRate,
} from '@/utils/settleUnit'
import SelectBomMaterialModal from '@/views/product-process/components/SelectBomMaterialModal.vue'
import BomBlankSizeModal from '@/views/product-process/components/BomBlankSizeModal.vue'
import ConfigureSalesSpuVariantModal from '@/views/sales/components/ConfigureSalesSpuVariantModal.vue'
import PlanSupplierSelect from '@/views/planning/components/PlanSupplierSelect.vue'
import InventoryLineTableFooter from '@/views/inventory/components/InventoryLineTableFooter.vue'
import InventoryLineItemSelect from '@/views/inventory/components/InventoryLineItemSelect.vue'
import { applyLineItemMultiPick } from '@/utils/lineItemMultiPick'
import PurchaseRequisitionLineEditModal from './PurchaseRequisitionLineEditModal.vue'
import FormCreateShell from '@/components/FormCreateShell.vue'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import { useFormCreateModal } from '@/composables/useFormCreateModal.js'
import { useSpuVariantConfig } from '@/composables/useSpuVariantConfig'
import {
  createSpuLineDraft,
  isSpuLine,
  lineVariantSummary,
  applyResolvedSkuToProcurementLine,
  validateLinesSkuResolved,
} from '@/utils/spuLineResolve'
import { useInventoryLineTableScroll } from '@/composables/useInventoryLineTableScroll'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { purchaseRequisitionFormLineColumns } from '@/utils/purchaseRequisitionLineColumns'
import {
  applyOrderSizeToLine,
  displayOrderSizeText,
  isOrderSizeReadonly,
  toOrderSizeModalLine,
} from '@/utils/orderSize'

const props = defineProps({
  open: { type: Boolean, default: false },
  pageMode: { type: Boolean, default: false },
  listPath: { type: String, default: '' },
  editRecord: { type: Object, default: null },
})

const emit = defineEmits(['update:open', 'saved'])

const isEdit = computed(() => Boolean(props.editRecord?.id))
const { isActive, shellTitle, handleCancel, closeAfterSave } = useFormCreateModal(props, emit, {
  listPath: '/procurement/purchase-req',
  getTitle: () => (isEdit.value ? '编辑采购申请单' : '新增采购申请单'),
})

const saving = ref(false)
const addingItems = ref(false)
const basicInfoCollapsed = ref(false)
const productPickerOpen = ref(false)
const orderSizeOpen = ref(false)
const orderSizeTargetLine = ref(null)
const orderSizeModalLine = computed(() => toOrderSizeModalLine(orderSizeTargetLine.value))
const {
  variantConfigOpen,
  variantConfigSpuId,
  variantConfigInitialValues,
  variantConfigTargetLine,
  openVariantConfig,
  lineVariantDisplay,
} = useSpuVariantConfig()

const urgencyOpts = getUrgencyOptions()
const requestTypeOpts = requestTypeOptions.map((v) => ({ label: v, value: v }))
const pickerCatalogSource = computed(() => resolveDefaultPickerSource(form.requestType))
const isSparePicker = computed(() => isSparePickerSource(pickerCatalogSource.value))
const salespersonOpts = salespersonOptions.map((v) => ({ label: v, value: v }))
const CURRENT_USER = 'admin1'

const { columnSettings, columnDrawerOpen, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('purchase-req-form-lines-v10', purchaseRequisitionFormLineColumns, {
    minScrollX: 1560,
    pinEdgeColumns: false,
    pinActionColumn: true,
  })

const lineScrollX = tableScrollX

const warehouseOpts = computed(() => {
  void warehouseState.warehouses
  return getWarehouseSelectOptions()
})

const form = reactive({
  reqNo: '',
  salesOrderNo: '',
  requestType: DEFAULT_REQUEST_TYPE,
  urgency: '正常',
  deliveryDate: null,
  estimatedArrivalDate: null,
  receivingWarehouse: undefined,
  salesperson: CURRENT_USER,
  remark: '',
  lineItems: [],
})

const prevHeaderReceivingWarehouse = ref(undefined)

const lineSummary = computed(() => {
  const lines = form.lineItems.filter((line) => lineItemCode(line))
  const qtyTotal = lines.reduce((sum, line) => sum + (Number(line.planPurchaseQty) || 0), 0)
  return {
    lineCount: lines.length,
    qtyTotal: Math.round(qtyTotal * 100) / 100,
  }
})

const {
  panelRef: lineTablePanelRef,
  panelStyle: lineTablePanelStyle,
  tableScroll: lineTableScroll,
  isScrolling: isLineTableScrolling,
  updateScrollY,
} = useInventoryLineTableScroll({
  scrollX: lineScrollX,
  getRowCount: () => form.lineItems.length,
})

watch(
  () => isActive.value,
  (visible) => {
    if (visible) nextTick(updateScrollY)
  },
)

watch(
  () => [isActive.value, props.editRecord?.id],
  ([visible]) => {
    if (!visible) return
    basicInfoCollapsed.value = false
    if (props.editRecord) loadEditForm(props.editRecord)
    else resetForm()
    nextTick(() => {
      updateScrollY()
      setTimeout(updateScrollY, 120)
    })
  },
  { immediate: true },
)

function toggleBasicInfo() {
  basicInfoCollapsed.value = !basicInfoCollapsed.value
  nextTick(() => {
    updateScrollY()
    setTimeout(updateScrollY, 120)
  })
}

function normalizeLineItems(items) {
  return items.map((line) => ({
    ...line,
    productName: line.productName || line.inventoryName || '',
    productCode: line.productCode || line.inventoryCode || '',
    inventoryName: line.inventoryName || line.productName || '',
    inventoryCode: line.inventoryCode || line.productCode || '',
    drawingNo: line.drawingNo || '',
    remark: line.remark || '',
  }))
}

function resetForm() {
  form.reqNo = ''
  form.salesOrderNo = ''
  form.requestType = DEFAULT_REQUEST_TYPE
  form.urgency = '正常'
  form.deliveryDate = null
  form.estimatedArrivalDate = null
  form.receivingWarehouse = undefined
  form.salesperson = CURRENT_USER
  form.remark = ''
  form.lineItems = []
  prevHeaderReceivingWarehouse.value = undefined
  addBlankLine()
}

function loadEditForm(record) {
  form.reqNo = record.reqNo
  form.salesOrderNo = record.salesOrderNo || ''
  form.requestType = record.requestType || DEFAULT_REQUEST_TYPE
  form.urgency = record.urgency
  form.deliveryDate = record.deliveryDate ? dayjs(record.deliveryDate) : null
  form.estimatedArrivalDate = record.estimatedArrivalDate
    ? dayjs(record.estimatedArrivalDate)
    : null
  form.receivingWarehouse = record.receivingWarehouse || undefined
  form.salesperson = record.salesperson || CURRENT_USER
  form.remark = record.remark || ''
  form.lineItems = normalizeLineItems(record.lineItems || [])
  prevHeaderReceivingWarehouse.value = form.receivingWarehouse
}

function filterWarehouseOption(input, option) {
  return (option?.label || '').toLowerCase().includes(String(input || '').toLowerCase())
}

function onSalesOrderNoChange(orderNo) {
  const prev = form.salesOrderNo
  const next = orderNo || ''
  form.salesOrderNo = next
  form.lineItems.forEach((line) => {
    if (!String(line.salesOrderNo || '').trim() || line.salesOrderNo === prev) {
      line.salesOrderNo = next
    }
  })
}

function syncLineReceivingWarehouses(warehouse) {
  form.lineItems.forEach((line) => {
    line.receivingWarehouse = warehouse || ''
  })
}

function onHeaderReceivingWarehouseChange(newVal) {
  const oldVal = prevHeaderReceivingWarehouse.value
  const changed = newVal !== oldVal
  prevHeaderReceivingWarehouse.value = newVal

  if (!changed || !form.lineItems.length) return

  if (!oldVal && newVal) {
    form.lineItems.forEach((line) => {
      if (!line.receivingWarehouse) line.receivingWarehouse = newVal
    })
    return
  }

  if (!newVal) return

  Modal.confirm({
    title: '收货仓库已修改，是否同步修改明细收货仓库？',
    okText: '是',
    cancelText: '否',
    onOk: () => syncLineReceivingWarehouses(newVal),
  })
}

function resolveLineWarehouse(code) {
  return form.receivingWarehouse || resolveDefaultWarehouseByMaterialCode(code) || ''
}

function resolveStockQty(code) {
  const inv = mockInventory.find((m) => m.code === code)
  return inv?.stockQty ?? 0
}

function lineItemCode(line) {
  return line.productCode || line.inventoryCode || ''
}

function lineProductName(line) {
  return line.productName || line.inventoryName || ''
}

function applyOnePurchaseReqPickerItem(record, item) {
  if (item?.pickType === 'spu' || item?.isSpuTemplate) {
    const spuId = item.spuId || item.id
    if (!spuId) return
    const draft = createSpuLineDraft(item)
    const preserved = {
      id: record.id,
      planPurchaseQty: record.planPurchaseQty ?? 1,
      receivingWarehouse: record.receivingWarehouse || form.receivingWarehouse || '',
      salesOrderNo: record.salesOrderNo || form.salesOrderNo || '',
      remark: record.remark || '',
    }
    Object.assign(
      record,
      createLineItem({
        ...draft,
        ...preserved,
        inventoryName: draft.productName,
        inventoryCode: '',
        demandQty: 1,
        stockQty: 0,
      }),
    )
    return
  }
  const code = item?.code || ''
  if (!code) return
  const mapped = mapPickerToLineItem(item)
  const preserved = {
    id: record.id,
    planPurchaseQty: record.planPurchaseQty ?? mapped.planPurchaseQty,
    receivingWarehouse: record.receivingWarehouse || mapped.receivingWarehouse,
    salesOrderNo: record.salesOrderNo || mapped.salesOrderNo,
    remark: record.remark ?? mapped.remark,
  }
  Object.assign(record, { ...mapped, ...preserved })
}

function createPurchaseReqLineFromPickerItem(item) {
  if (item?.pickType === 'spu' || item?.isSpuTemplate) {
    const draft = createSpuLineDraft(item)
    return createLineItem({
      ...draft,
      inventoryName: draft.productName,
      inventoryCode: '',
      planPurchaseQty: 1,
      demandQty: 1,
      stockQty: 0,
      receivingWarehouse: form.receivingWarehouse || '',
      salesOrderNo: form.salesOrderNo || '',
      remark: '',
    })
  }
  if (!item?.code) return null
  return mapPickerToLineItem(item)
}

function onLineItemSelectMany(record, items) {
  applyLineItemMultiPick({
    record,
    items,
    lines: form.lineItems,
    skipDuplicateByCode: false,
    getLineCode: lineItemCode,
    applyToRecord: applyOnePurchaseReqPickerItem,
    createLine: createPurchaseReqLineFromPickerItem,
  })
}

function onLineItemClear(record) {
  const preserved = {
    id: record.id,
    planPurchaseQty: record.planPurchaseQty,
    receivingWarehouse: record.receivingWarehouse,
    salesOrderNo: record.salesOrderNo,
    remark: record.remark,
  }
  Object.assign(record, createLineItem(preserved))
}

function openProductPicker() {
  productPickerOpen.value = true
}

function mapPickerToLineItem(payload) {
  const code = payload.code || ''
  const name = payload.name || ''
  const master =
    payload.itemType === '备件'
      ? resolveSparePickerMaster(payload)
      : materialInfoState.materials.find((m) => m.code === code) || payload
  const converted = convertStockDemandToPurchase(1, master)
  const line = createLineItem({
    productId: payload.itemId || payload.id || '',
    productName: name,
    productCode: code,
    inventoryName: name,
    inventoryCode: code,
    specModel: payload.specModel || '',
    material: payload.material || '',
    drawingNo: payload.drawingNo || '',
    itemType: payload.itemType || '',
    materialType: payload.materialType || '零部件',
    supplyType: payload.supplyForm || '',
    taxRate: Number(master?.inputTaxRate ?? payload.inputTaxRate ?? 13),
    unit: converted.purchaseUnit,
    inventoryUnit: converted.inventoryUnit,
    purchaseUnit: converted.purchaseUnit,
    packageContent: converted.purchaseConvertRate,
    purchaseConvertRate: converted.purchaseConvertRate,
    convertHint: converted.convertHint,
    stockQty: resolveStockQty(code),
    demandQty: converted.demandStockQty,
    planPurchaseQty: Math.max(converted.planPurchaseQty, 1),
    // 与生产计划一致：默认不指定供应商；打开「指定供应商」后再填
    supplierName: '',
    designatedSupplier: false,
    defaultSupplierHint: payload.defaultSupplier || '',
    receivingWarehouse: resolveLineWarehouse(code),
    salesOrderNo: form.salesOrderNo || '',
    remark: '',
    isSpuLine: false,
    spuId: payload.spuId || '',
    spuName: payload.spuName || '',
    variantValues: payload.variantValues ? { ...payload.variantValues } : {},
    variantSummary: payload.variantSummary || '',
  })
  applySettleFieldsFromMaterial(line, master)
  syncSettleQtyFromPlan(line)
  return line
}

function onSalesProductsSelected(rows) {
  const list = Array.isArray(rows) ? rows : [rows]
  const skuRows = list.filter((r) => r.pickType !== 'spu')
  const spuRows = list.filter((r) => r.pickType === 'spu')
  if (skuRows.length) onProductsSelected(skuRows)
  if (spuRows.length) onSpuDraftSelected(spuRows)
}

function onSpuDraftSelected(rows) {
  let added = 0
  rows.forEach((payload) => {
    const spuId = payload.spuId || payload.id
    if (!spuId) return
    const dup = form.lineItems.some(
      (line) => isSpuLine(line) && line.spuId === spuId && !line.productId,
    )
    if (dup) return
    const draft = createSpuLineDraft(payload)
    form.lineItems.push(
      createLineItem({
        ...draft,
        inventoryName: draft.productName,
        inventoryCode: '',
        planPurchaseQty: 1,
        demandQty: 1,
        stockQty: 0,
        receivingWarehouse: form.receivingWarehouse || '',
        salesOrderNo: form.salesOrderNo || '',
        remark: '',
      }),
    )
    added += 1
  })
  if (!added) {
    message.info('所选产品族已在明细中（待配置变体），未重复添加')
    return
  }
  message.success(`已添加 ${added} 个产品族，请点击规格型号 / 材质 / 变体属性完成配置`)
}

function onVariantConfigConfirm(payload) {
  const { resolved, variantValues } = payload || {}
  if (!resolved?.sku) {
    message.warning('未匹配到 SKU')
    return
  }
  const target = variantConfigTargetLine.value
  if (!target) {
    message.warning('未找到待配置的明细行')
    return
  }
  applyResolvedSkuToProcurementLine(target, resolved)
  target.variantValues = { ...(variantValues || resolved.variantValues || {}) }
  target.variantSummary = lineVariantSummary(target)
  target.stockQty = resolveStockQty(resolved.productCode)
  const master = resolveLineMaster(target)
  if (master) {
    applySettleFieldsFromMaterial(target, master)
    syncSettleQtyFromPlan(target)
  }
  message.success('变体已配置')
}

function onProductsSelected(rows) {
  const list = Array.isArray(rows) ? rows : [rows]
  if (!list.length) {
    message.warning('未选择物品')
    return
  }
  addingItems.value = true
  productPickerOpen.value = false
  nextTick(() => {
    try {
      const incoming = list
        .filter((payload) => payload?.code)
        .map((payload) => mapPickerToLineItem(payload))
        .filter(Boolean)
      if (!incoming.length) {
        message.warning('所选物品无效，请重新选择')
        return
      }
      form.lineItems.push(...incoming)
      message.success(`已添加 ${incoming.length} 条明细`)
    } finally {
      addingItems.value = false
    }
  })
}

function addBlankLine() {
  form.lineItems.push(
    createLineItem({
      productName: '',
      productCode: '',
      inventoryName: '',
      inventoryCode: '',
      planPurchaseQty: 1,
      designatedSupplier: false,
      supplierName: '',
      receivingWarehouse: form.receivingWarehouse || '',
      salesOrderNo: form.salesOrderNo || '',
    }),
  )
}

/** 与生产计划生成采购申请一致：开启指定后可预填主数据默认供应商；关闭则清空 */
function onDesignatedSupplierChange(record, checked) {
  if (!checked) {
    record.supplierName = ''
    return
  }
  if (String(record.supplierName || '').trim()) return
  const hint =
    String(record.defaultSupplierHint || '').trim() ||
    String(
      materialInfoState.materials.find(
        (m) => m.code === (record.inventoryCode || record.productCode),
      )?.production?.defaultSupplier || '',
    ).trim()
  if (hint) record.supplierName = hint
}

const purchaseUnitOpts = computed(() => {
  void unitState.units
  return getPurchaseUnitOptions()
})

function filterUnitOption(input, option) {
  return (option?.label || '').toLowerCase().includes(String(input || '').toLowerCase())
}

function formatConvertHint(record = {}) {
  const hint = String(record.convertHint || '').trim()
  if (hint) return hint
  const purchaseUnit = String(record.unit || record.purchaseUnit || '').trim()
  const inventoryUnit = String(record.inventoryUnit || record.stockUnit || '').trim()
  if (purchaseUnit && inventoryUnit && purchaseUnit === inventoryUnit) return '无需换算'
  if (purchaseUnit && inventoryUnit && purchaseUnit !== inventoryUnit) return '未配置换算率'
  return '—'
}

function resolveLineMaster(record) {
  const code = record?.productCode || record?.inventoryCode || record?.itemCode || ''
  if (!code) return null
  if (record?.itemType === '备件') {
    return resolveSparePickerMaster({
      id: record.productId,
      itemId: record.productId,
      code,
      itemType: '备件',
    })
  }
  return materialInfoState.materials.find((m) => m.code === code) || null
}

/** 库存需求展示用库存单位（行上优先，缺省回退主数据） */
function lineInventoryUnit(record) {
  const fromLine = String(record?.inventoryUnit || record?.stockUnit || '').trim()
  if (fromLine) return fromLine
  const master = resolveLineMaster(record)
  return master ? resolveInventoryUnit(master) : ''
}

function onUnitChange(record) {
  record.purchaseUnit = record.unit || record.purchaseUnit || ''
  const master = resolveLineMaster(record)
  if (master) {
    const converted = convertStockDemandToPurchase(Number(record.demandQty) || 1, master)
    record.packageContent = converted.purchaseConvertRate
    record.purchaseConvertRate = converted.purchaseConvertRate
    record.convertHint = converted.convertHint
    record.inventoryUnit = converted.inventoryUnit
  }
  if (record.unit && record.inventoryUnit && record.unit === record.inventoryUnit) {
    record.convertHint = ''
  }
  onQtyChange(record)
}

/** 按换算率重算预计结算数量（改计划采购数时用；手工改结算量不覆盖） */
function syncSettleQtyFromPlan(record) {
  if (!hasSettleUnit(record)) return
  const { rate } = resolveSettleEstimateRate(record)
  if (rate == null) return
  const qty = Number(record.planPurchaseQty)
  if (!Number.isFinite(qty) || qty <= 0) return
  record.settleQty = roundNumber(qty * rate, 4)
}

function onQtyChange(record) {
  const master = resolveLineMaster(record)
  const content = resolveLinePurchaseConvertRate(record, master) ?? 1
  record.packageContent = content
  record.purchaseConvertRate = content
  const purchaseUnit = record.unit || record.purchaseUnit
  if (purchaseUnit && record.inventoryUnit && purchaseUnit !== record.inventoryUnit) {
    record.demandQty = purchaseQtyToStockQty(record.planPurchaseQty, content)
  } else {
    record.demandQty = record.planPurchaseQty
  }
  syncSettleQtyFromPlan(record)
}

function removeLine(id) {
  form.lineItems = form.lineItems.filter((line) => line.id !== id)
}

const lineEditOpen = ref(false)
const lineEditSourceId = ref(null)
const lineEditTarget = ref(null)

function openLineEdit(record) {
  lineEditSourceId.value = record.id
  lineEditTarget.value = { ...record }
  lineEditOpen.value = true
}

function onLineEditSave(updated) {
  const idx = form.lineItems.findIndex((l) => l.id === lineEditSourceId.value)
  if (idx < 0) return
  Object.assign(form.lineItems[idx], updated)
  onUnitChange(form.lineItems[idx])
  onQtyChange(form.lineItems[idx])
}

function cloneLine(record) {
  const copy = createLineItem({
    ...record,
    id: undefined,
    poGenStatus: '未生成采购',
    orderedPurchaseQty: 0,
    purchaseOrderNos: '',
  })
  const idx = form.lineItems.findIndex((l) => l.id === record.id)
  if (idx >= 0) form.lineItems.splice(idx + 1, 0, copy)
  else form.lineItems.push(copy)
  message.success('已克隆一行明细')
}

function openOrderSizeEdit(record) {
  if (isOrderSizeReadonly(record)) {
    message.info('来自生产计划的订货尺寸不可修改')
    return
  }
  orderSizeTargetLine.value = record
  orderSizeOpen.value = true
}

function onOrderSizeConfirm(payload) {
  const line = orderSizeTargetLine.value
  if (!line || isOrderSizeReadonly(line)) return
  applyOrderSizeToLine(line, payload?.blankSize ?? payload, { mode: payload?.mode })
  line.orderSizeFromPlan = false
  line.orderSizeLocked = false
  message.success(line.orderSizeText ? '订货尺寸已更新' : '已清空订货尺寸')
}

function handleSave() {
  if (!form.estimatedArrivalDate) {
    message.warning('请选择期望到货日期')
    return
  }

  const skuCheck = validateLinesSkuResolved(form.lineItems)
  if (!skuCheck.ok) {
    message.warning(skuCheck.message)
    return
  }

  const validLines = form.lineItems.filter((line) => lineItemCode(line))
  if (!validLines.length) {
    message.warning('请至少添加一条有效明细')
    return
  }

  const missingQty = validLines.find(
    (line) => line.planPurchaseQty == null || Number(line.planPurchaseQty) <= 0,
  )
  if (missingQty) {
    message.warning(
      `请填写「${missingQty.productName || missingQty.inventoryName || '明细'}」的计划采购数`,
    )
    return
  }

  const missingSupplier = validLines.find(
    (line) => line.designatedSupplier && !String(line.supplierName || '').trim(),
  )
  if (missingSupplier) {
    message.warning(
      `「${missingSupplier.productName || missingSupplier.inventoryName || '明细'}」已指定供应商，请填写供应商`,
    )
    return
  }

  saving.value = true
  const reqNo = form.reqNo?.trim() || generateReqNo()
  const estimatedArrivalDate = form.estimatedArrivalDate.format('YYYY-MM-DD')
  // 表头已去掉交货日期；明细/下游交期回退为期望到货日期
  const deliveryDate = form.deliveryDate
    ? form.deliveryDate.format('YYYY-MM-DD')
    : estimatedArrivalDate

  const lineItems = validLines.map((line) => {
    const next = { ...line }
    const master = resolveLineMaster(next)
    const content = resolveLinePurchaseConvertRate(next, master) ?? 1
    next.packageContent = content
    next.purchaseConvertRate = content
    if (next.purchaseUnit && next.inventoryUnit && next.purchaseUnit !== next.inventoryUnit) {
      next.demandQty = purchaseQtyToStockQty(next.planPurchaseQty, content)
    } else if (next.demandQty == null) {
      next.demandQty = next.planPurchaseQty
    }
    next.deliveryDate = deliveryDate
    next.expectedArrivalDate = estimatedArrivalDate
    next.receivingWarehouse = next.receivingWarehouse || form.receivingWarehouse || ''
    next.productName = next.productName || next.inventoryName || ''
    next.productCode = next.productCode || next.inventoryCode || ''
    next.inventoryName = next.productName
    next.inventoryCode = next.productCode
    next.purchaseUnit = next.unit || next.purchaseUnit || ''
    next.designatedSupplier = Boolean(next.designatedSupplier)
    if (!next.designatedSupplier) next.supplierName = ''
    delete next.defaultSupplierHint
    return next
  })

  const payload = {
    reqNo,
    requestType: form.requestType || DEFAULT_REQUEST_TYPE,
    urgency: form.urgency,
    deliveryDate,
    estimatedArrivalDate,
    receivingWarehouse: form.receivingWarehouse || '',
    salesperson: form.salesperson || CURRENT_USER,
    remark: form.remark?.trim() || '',
    lineItems,
    orderDate: dayjs().format('YYYY-MM-DD'),
    source: '新增',
    sourceOrderNo: form.salesOrderNo || props.editRecord?.sourceOrderNo || '',
    docStatus: '待处理',
    overdueStatus: '未逾期',
    salesOrderNo: form.salesOrderNo || '',
    purchaseOrderNo: props.editRecord?.purchaseOrderNo || '',
    operator: '管理员',
    creator: props.editRecord?.creator || '管理员',
    createdAt: props.editRecord?.createdAt || dayjs().format('YYYY-MM-DD HH:mm'),
    updatedAt: dayjs().format('YYYY-MM-DD HH:mm'),
  }

  if (props.pageMode) {
    if (isEdit.value) {
      updatePurchaseRequisition(props.editRecord.id, payload)
    } else {
      addPurchaseRequisition({ ...payload, id: `pr-${Date.now()}` })
    }
  } else {
    emit('saved', { isEdit: isEdit.value, id: props.editRecord?.id, data: payload })
  }

  saving.value = false
  message.success(isEdit.value ? '采购申请已更新' : '采购申请已保存')
  closeAfterSave()
}
</script>

<style lang="less">
@import '@/views/inventory/components/inventoryLineTablePanel.less';
</style>

<style lang="less" scoped>
:deep(.form-create-page.purchase-req-form-modal) {
  height: auto;
  max-height: none;
  overflow: visible;

  .form-body {
    overflow: visible;
    display: flex;
    flex-direction: column;
    padding-bottom: 12px;
  }
}

.form-layout {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.section-block {
  background: #fff;
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  flex-shrink: 0;

  .section-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  .section-title {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 0;
    color: #1f1f1f;
  }

  .collapse-btn {
    padding-inline: 4px;
    height: auto;
    flex-shrink: 0;
  }

  &.is-collapsed {
    padding-top: 10px;
    padding-bottom: 10px;

    .section-title-row {
      margin-bottom: 0;
    }
  }

  &.section-block--lines {
    min-width: 0;
    display: flex;
    flex-direction: column;
    margin-bottom: 0;

    .section-title {
      margin-bottom: 12px;
    }
  }
}

/* 销售订单带出信息：压紧与上下字段的行间距 */
.so-info-col {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  margin-top: -6px;
  margin-bottom: -6px;
}

.header-form {
  flex-shrink: 0;

  :deep(.ant-form-item) {
    margin-bottom: 0;
    width: 100%;
  }

  /* 长标签（关联销售订单 / 期望到货日期）需宽于默认 88px，控件区相应变窄 */
  :deep(.ant-form-item-label) {
    flex: 0 0 110px !important;
    width: 110px !important;
    max-width: 110px !important;
  }

  :deep(.remark-item .ant-form-item-label) {
    flex: 0 0 110px !important;
    width: 110px !important;
    max-width: 110px !important;
    align-self: flex-start;
  }
}

.line-toolbar {
  flex-shrink: 0;
  margin-bottom: 8px;
}

:deep(.ant-table-tbody > tr > td) {
  padding: 4px 8px !important;
}

.variant-field-link {
  color: #1677ff;
  cursor: pointer;
  word-break: break-word;

  &:hover {
    color: #4096ff;
  }
}

.order-size-link {
  color: #1677ff;
  cursor: pointer;
  word-break: break-word;

  &:hover {
    color: #4096ff;
  }
}

.item-name-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.qty-with-unit-edit {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;

  .unit-suffix {
    flex-shrink: 0;
    color: rgba(0, 0, 0, 0.45);
    font-size: 12px;
  }
}
</style>
