<template>
  <div class="sales-order-page">
    <!-- 筛选区 -->
    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="visibleFilterCount"
          show-filter-setting
          search-text="搜索"
          reset-text="清空"
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="visibleFilterKeys">
            <template #orderNo>
              <a-form-item label="销售单号">
                <a-input
                  v-model:value="filters.orderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #contractNo>
              <a-form-item label="合同编号">
                <a-input
                  v-model:value="filters.contractNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #customerName>
              <a-form-item label="客户名称">
                <a-select
                  v-model:value="filters.customerName"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="customerOpts"
                />
              </a-form-item>
            </template>
            <template #productName>
              <a-form-item label="产品名称">
                <a-input
                  v-model:value="filters.productName"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #productCode>
              <a-form-item label="产品编号">
                <a-input
                  v-model:value="filters.productCode"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #specModel>
              <a-form-item label="规格型号">
                <a-input
                  v-model:value="filters.specModel"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #material>
              <a-form-item label="材质">
                <a-input
                  v-model:value="filters.material"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #orderSource>
              <a-form-item label="订单来源">
                <a-select
                  v-model:value="filters.orderSource"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="orderSourceOpts"
                />
              </a-form-item>
            </template>
            <template #salesperson>
              <a-form-item label="业务员">
                <a-select
                  v-model:value="filters.salesperson"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  show-search
                  :options="salespersonOpts"
                />
              </a-form-item>
            </template>
            <template #progressStatus>
              <a-form-item label="状态">
                <a-select
                  v-model:value="filters.progressStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="progressStatusOpts"
                />
              </a-form-item>
            </template>
            <template #deliveryStatus>
              <a-form-item label="发货状态">
                <a-select
                  v-model:value="filters.deliveryStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="deliveryStatusOpts"
                />
              </a-form-item>
            </template>
            <template #documentDateRange>
              <a-form-item label="单据日期">
                <a-range-picker
                  v-model:value="filters.documentDateRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #deliveryDateRange>
              <a-form-item label="交货日期">
                <a-range-picker
                  v-model:value="filters.deliveryDateRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
          </ListFilterFields>
        </ListFilterBar>
      </a-form>
      <ListFilterSettingModal
        v-model:open="filterSettingOpen"
        :settings="filterSettings"
        :default-settings="defaultFilterSettings"
        @apply="applyFilterSettings"
      />
    </div>

    <!-- 操作栏 -->
    <div class="toolbar-row">
      <a-space wrap :size="8">
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增
        </a-button>
        <a-button size="small" @click="openToolbarApprove">
          <CheckOutlined />
          审核
        </a-button>
        <a-button size="small" @click="handleRevokeApprove">
          <RollbackOutlined />
          反审
        </a-button>
        <a-button size="small" @click="openToolbarPriceChange">订单变更</a-button>
        <a-button size="small" @click="openToolbarPriceChangeApprove">审核订单变更</a-button>
        <a-button size="small" @click="openDeliveryModal">
          <FileTextOutlined />
          申请发货
        </a-button>
        <a-button size="small" @click="openChangeDeliveryModeModal">变更交付方式</a-button>
        <a-dropdown>
          <a-button size="small">
            批量打印
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onPrintMenuClick">
              <a-menu-item key="打印销售单">打印销售订单明细</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <a-dropdown>
          <a-button size="small">
            更多
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onMoreMenuClick">
              <a-menu-item key="完成">完成</a-menu-item>
              <a-menu-item key="终止">终止</a-menu-item>
              <a-menu-item key="需求计算">需求计算</a-menu-item>
              <a-menu-item key="预设订单回款节点">预设订单回款节点</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <LayoutModeSwitch
          :model-value="layoutMode"
          :storage-key="LAYOUT_STORAGE_KEY"
          :options="LAYOUT_OPTIONS"
          default-fallback="table"
          @update:model-value="setLayoutMode"
        />
        <a-tooltip title="刷新">
          <a-button type="text" size="small" @click="handleSearch">
            <ReloadOutlined />
          </a-button>
        </a-tooltip>
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>

    <!-- 汇总条：明细视图按去重后的销售单计数 -->
    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择
          <strong>{{ isDetailView ? selectedOrderIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>
            共计 {{ filteredOrders.length }} 条数据，总计销售数量：{{
              summary.totalQty
            }}，总计销售金额含税：￥{{ summary.amountInTax.toFixed(2) }}元，不含税：￥{{
              summary.amountExTax.toFixed(2)
            }}元。
          </template>
        </span>
      </template>
    </a-alert>

    <!-- 表格：单据视图 / 明细视图 -->
    <div class="table-card">
      <!-- 明细视图：一行一物料；同单多行合并勾选 -->
      <a-table
        v-if="isDetailView"
        :columns="mergedDetailColumns"
        :data-source="pagedDetailRows"
        row-key="rowKey"
        size="small"
        bordered
        :scroll="{ x: detailTableScrollX }"
        :pagination="false"
        :row-selection="detailRowSelection"
      >
        <template #headerCell="{ column }">
          <!-- 发货进度：已确认出库 / 未出库占用 / 订单数量 -->
          <template v-if="column.key === 'shipProgress'">
            <span class="th-nowrap">
              发货进度
              <a-tooltip :title="SHIP_PROGRESS_TOOLTIP">
                <QuestionCircleOutlined class="th-tip-icon" />
              </a-tooltip>
            </span>
          </template>
        </template>
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'orderNo'">
            <a class="link-code" @click.prevent="openDetail(record.order)">{{ record.orderNo }}</a>
          </template>
          <template v-else-if="column.key === 'progressStatus'">
            <a-tag :color="salesOrderStatusColor(displayProgressStatus(record.order))">{{
              displayProgressStatus(record.order)
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag :color="salesOrderOverdueStatusColor(record.overdueStatus)">{{
              record.overdueStatus
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'lineSalesQty'">
            {{ formatQtyWithUnit(record.lineSalesQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'shipProgress'">
            {{ record.shipProgressText }}
          </template>
          <template v-else-if="column.key === 'lineDeliveryStatus'">
            <!-- 行发货状态合并该行出库态（对齐整单发货列口径） -->
            <SalesOrderFulfillmentTags
              v-if="record.line"
              :order="record.order"
              :line="record.line"
            />
            <a-tag v-else :color="salesDeliveryStatusColor(record.lineDeliveryStatus)">{{
              record.lineDeliveryStatus || '未发货'
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'deliveryMode'">
            {{ record.deliveryMode || '—' }}
          </template>
          <template v-else-if="column.key === 'stockFulfillmentMode'">
            {{ record.stockFulfillmentModeLabel || '—' }}
          </template>
          <template v-else-if="column.key === 'preferStockTakeQty'">
            {{
              record.preferStockTakeQty == null || record.preferStockTakeQty === ''
                ? '—'
                : formatQty(record.preferStockTakeQty)
            }}
          </template>
          <template v-else-if="column.key === 'stockTakeQty'">
            {{ formatQty(record.stockTakeQty) }}
          </template>
          <template v-else-if="column.key === 'planProduceQty'">
            {{ formatQty(record.planProduceQty) }}
          </template>
          <template v-else-if="column.key === 'deliveryDate'">
            {{ record.deliveryDate || '—' }}
          </template>
          <template v-else-if="column.key === 'lineUnitPrice'">
            {{ formatMoney(record.lineUnitPrice) }}
          </template>
          <template v-else-if="column.key === 'lineSalesAmount'">
            {{ formatMoney(record.lineSalesAmount) }}
          </template>
          <template v-else-if="column.key === 'discountStrategy'">
            {{ formatDiscountStrategy(record.discountStrategy) }}
          </template>
          <template v-else-if="column.key === 'totalDiscountAmount'">
            <span v-if="Number(record.totalDiscountAmount) > 0" class="discount-amount">
              -￥{{ formatOrderMoney(record.totalDiscountAmount) }}
            </span>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'amountInTax'">
            ￥{{ formatOrderMoney(record.amountInTax) }}
          </template>
          <template v-else-if="column.key === 'amountExTax'">
            ￥{{ formatOrderMoney(record.amountExTax) }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTime(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'approvedAt'">
            {{ formatDateTime(record.approvedAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTime(record.updatedAt || record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updater'">
            {{ record.updater || record.creator || '—' }}
          </template>
          <template v-else-if="column.key === 'inventoryStatus'">
            <a-tag :color="inventoryStatusColor(record.inventoryStatusText)">
              {{ record.inventoryStatusText }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space v-if="hasRowActions(record.order)" :size="0" wrap>
              <template v-if="canSubmitSalesOrder(record.order)">
                <a-button type="link" size="small" @click="openEditModal(record.order)"
                  >编辑</a-button
                >
                <a-button type="link" size="small" @click="handleRowSubmit(record.order)"
                  >提交审核</a-button
                >
                <a-button type="link" size="small" danger @click="confirmDelete(record.order)"
                  >删除</a-button
                >
              </template>
              <template
                v-else-if="
                  canWithdrawSalesOrder(record.order) || canApproveSalesOrder(record.order)
                "
              >
                <a-button
                  v-if="canApproveSalesOrder(record.order)"
                  type="link"
                  size="small"
                  @click="openApproveForOrder(record.order)"
                >
                  审核
                </a-button>
                <a-button
                  v-if="canWithdrawSalesOrder(record.order)"
                  type="link"
                  size="small"
                  @click="handleRowWithdraw(record.order)"
                >
                  撤回
                </a-button>
              </template>
              <template v-else-if="canResubmitSalesOrder(record.order)">
                <a-button type="link" size="small" @click="openEditModal(record.order)"
                  >编辑</a-button
                >
                <a-button type="link" size="small" @click="handleRowResubmit(record.order)"
                  >再次提交</a-button
                >
              </template>
              <template v-else-if="isInProgressSalesOrder(record.order)">
                <a-button
                  v-if="!getPendingPriceChange(record.order.id)"
                  type="link"
                  size="small"
                  @click="openDeliveryForOrder(record.order)"
                >
                  发货
                </a-button>
                <a-button
                  type="link"
                  size="small"
                  @click="openPriceChangeForOrder(record.order)"
                  >{{ rowPriceChangeLabel(record.order) }}</a-button
                >
              </template>
            </a-space>
            <span v-else class="action-disabled">-</span>
          </template>
        </template>
      </a-table>

      <a-table
        v-else
        :columns="displayColumns"
        :data-source="pagedOrders"
        row-key="id"
        size="small"
        bordered
        :scroll="{ x: tableScrollX }"
        :pagination="false"
        :row-selection="rowSelection"
      >
        <template #headerCell="{ column }">
          <!-- 发货进度：表头问号说明三段口径 -->
          <template v-if="column.key === 'shipProgress'">
            <span class="th-nowrap">
              发货进度
              <a-tooltip :title="SHIP_PROGRESS_TOOLTIP">
                <QuestionCircleOutlined class="th-tip-icon" />
              </a-tooltip>
            </span>
          </template>
        </template>
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">
            {{ (pagination.current - 1) * pagination.pageSize + index + 1 }}
          </template>
          <template v-else-if="column.key === 'orderNo'">
            <a class="link-code" @click="openDetail(record)">{{ record.orderNo }}</a>
          </template>
          <template v-else-if="column.key === 'progressStatus'">
            <a-tag :color="salesOrderStatusColor(displayProgressStatus(record.order || record))">{{
              displayProgressStatus(record.order || record)
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag
              :color="salesOrderOverdueStatusColor(resolveSalesOrderOverdueStatus(record))"
            >
              {{ resolveSalesOrderOverdueStatus(record) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'deliveryStatus'">
            <SalesOrderFulfillmentTags :order="record" />
          </template>
          <template v-else-if="column.key === 'totalQty'">
            {{ formatQty(record.totalQty) }}
          </template>
          <template v-else-if="column.key === 'shipProgress'">
            {{ formatOrderShipProgress(record) }}
          </template>
          <template v-else-if="column.key === 'downPaymentAmount'">
            {{ formatMoney(record.downPaymentAmount) }}
          </template>
          <template v-else-if="column.key === 'lineAmountInTax'">
            ￥{{ formatOrderMoney(resolveOrderAmounts(record).lineAmountInTax) }}
          </template>
          <template v-else-if="column.key === 'lineAmountExTax'">
            ￥{{ formatOrderMoney(resolveOrderAmounts(record).lineAmountExTax) }}
          </template>
          <template v-else-if="column.key === 'discountStrategy'">
            {{ formatDiscountStrategy(record.discountStrategy) }}
          </template>
          <template v-else-if="column.key === 'totalDiscountAmount'">
            <span
              v-if="Number(resolveOrderAmounts(record).totalDiscountAmount) > 0"
              class="discount-amount"
            >
              -￥{{ formatOrderMoney(resolveOrderAmounts(record).totalDiscountAmount) }}
            </span>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'amountInTax'">
            ￥{{ formatOrderMoney(resolveOrderAmounts(record).amountInTax) }}
          </template>
          <template v-else-if="column.key === 'amountExTax'">
            ￥{{ formatOrderMoney(resolveOrderAmounts(record).amountExTax) }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTime(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'approvedAt'">
            {{ formatDateTime(record.approvedAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTime(record.updatedAt || record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updater'">
            {{ record.updater || record.creator || '—' }}
          </template>
          <template v-else-if="column.key === 'urgency'">
            {{ record.urgency }}
          </template>
          <template v-else-if="column.key === 'inventoryStatus'">
            <a-tag :color="inventoryStatusColor(resolveInventoryStatus(record))">
              {{ resolveInventoryStatus(record) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space v-if="hasRowActions(record)" :size="0" wrap>
              <template v-if="canSubmitSalesOrder(record)">
                <a-button type="link" size="small" @click="openEditModal(record)">编辑</a-button>
                <a-button type="link" size="small" @click="handleRowSubmit(record)"
                  >提交审核</a-button
                >
                <a-button type="link" size="small" danger @click="confirmDelete(record)"
                  >删除</a-button
                >
              </template>
              <template v-else-if="canWithdrawSalesOrder(record) || canApproveSalesOrder(record)">
                <a-button
                  v-if="canApproveSalesOrder(record)"
                  type="link"
                  size="small"
                  @click="openApproveForOrder(record)"
                >
                  审核
                </a-button>
                <a-button
                  v-if="canWithdrawSalesOrder(record)"
                  type="link"
                  size="small"
                  @click="handleRowWithdraw(record)"
                >
                  撤回
                </a-button>
              </template>
              <template v-else-if="canResubmitSalesOrder(record)">
                <a-button type="link" size="small" @click="openEditModal(record)">编辑</a-button>
                <a-button type="link" size="small" @click="handleRowResubmit(record)"
                  >再次提交</a-button
                >
              </template>
              <template v-else-if="isInProgressSalesOrder(record)">
                <a-button
                  v-if="!getPendingPriceChange(record.id)"
                  type="link"
                  size="small"
                  @click="openDeliveryForOrder(record)"
                >
                  发货
                </a-button>
                <a-button type="link" size="small" @click="openPriceChangeForOrder(record)">{{
                  rowPriceChangeLabel(record)
                }}</a-button>
              </template>
            </a-space>
            <span v-else class="action-disabled">-</span>
          </template>
        </template>
      </a-table>

      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="isDetailView ? detailRows.length : filteredOrders.length"
          size="small"
          show-size-changer
          :page-size-options="['10', '20', '50', '100']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>

    <ChangeDeliveryModeModal
      v-model:open="changeDeliveryModeOpen"
      :sales-order="changeDeliveryModeOrder"
      @saved="onChangeDeliveryModeSaved"
    />
    <SalesPriceChangeModal
      v-model:open="priceChangeOpen"
      :sales-order="priceChangeOrder"
      :pending-change="priceChangePending"
      @done="onPriceChangeDone"
    />

    <SalesOrderPrintModal v-model:open="printModalOpen" :sales-orders="printOrders" />
    <SalesOrderPaymentNodePresetModal v-model:open="orderPaymentPresetOpen" />

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="activeColumnSettings"
      :default-settings="activeDefaultColumnSettings"
    />

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="filteredOrders.length"
      :selected-count="selectedOrderIds.length"
      @export="doExport"
    />
  </div>
</template>

<script>
export default { name: 'SalesOrderView' }
</script>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { useTabs } from '@/composables/useTabs'
import {
  PlusOutlined,
  ReloadOutlined,
  DownOutlined,
  CheckOutlined,
  FileTextOutlined,
  RollbackOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons-vue'
import { filterSalesOrders } from '@/mock/salesOrders'
import { formatQty, formatQtyWithUnit } from '@/utils/numberFormat'
import {
  calcSalesLineAppliedShipQty,
  calcSalesLineShippedQty,
  calcSalesOrderShipProgressParts,
} from '@/utils/salesLineShipped'
import { formatShipProgress, SHIP_PROGRESS_TOOLTIP } from '@/utils/deliveryLine'
import {
  resolveSalesLineDeliveryStatus,
  resolveSalesOrderOverdueStatus,
  salesOrderOverdueStatusColor,
} from '@/utils/salesOrderLineList'
import { stockFulfillmentModeLabel } from '@/utils/salesStockFulfillment'
import { normalizeDeliveryMode } from '@/utils/salesDeliveryMode'
import {
  buildOrderInventoryStatus,
  salesStockAllocationState,
} from '@/store/salesStockAllocationStore'
import {
  salesOrderState,
  deleteSalesOrder,
  revokeSalesOrderApproval,
  canEditSalesOrder,
  canChangeDeliveryMode,
  canApproveSalesOrder,
  canRevokeSalesOrderApproval,
  canSubmitSalesOrder,
  canWithdrawSalesOrder,
  canResubmitSalesOrder,
  submitSalesOrderForApprove,
  withdrawSalesOrder,
  resubmitSalesOrder,
} from '@/store/salesOrderStore'
import {
  customerOptions,
  orderSourceOptions,
  deliveryStatusOptions,
  salespersonOptions,
  progressStatusOptions,
} from '@/mock/salesOrderOptions'
import ChangeDeliveryModeModal from './components/ChangeDeliveryModeModal.vue'
import SalesPriceChangeModal from './components/SalesPriceChangeModal.vue'
import SalesOrderPrintModal from './components/SalesOrderPrintModal.vue'
import SalesOrderPaymentNodePresetModal from './components/SalesOrderPaymentNodePresetModal.vue'
import { buildEligibleDeliveryModeLines } from '@/utils/changeDeliveryMode'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import { useListExport } from '@/composables/useListExport'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import { salesOrderExportFields } from '@/utils/exportFields/salesOrderExport'
import {
  DISCOUNT_STRATEGY_LABELS,
  calcOrderAmounts,
  filterColumnsBySalesOrderDiscount,
} from '@/utils/salesOrderPricing'
import { functionParamState, isSalesOrderDiscountEnabled } from '@/store/functionParamStore'
import { openCreateTab } from '@/utils/openCreateTab'
import { findCreatePageByListPath } from '@/config/createPages'
import {
  SALES_ORDER_REVOKE_BLOCKED_MESSAGE,
  hasSalesOrderRevokeBlockers,
} from '@/utils/salesOrderRevokeApproval'
import {
  canApplySalesPriceChange,
  getPendingPriceChange,
  getPendingPriceChangeDeliveryBlock,
  resolveSalesOrderDisplayProgressStatus,
} from '@/store/salesPriceChangeStore'
import {
  normalizeSalesOrderProgressStatus,
  salesDeliveryStatusColor,
  salesOrderStatusColor,
  SALES_ORDER_STATUS,
} from '@/utils/salesOrderStatus'
import SalesOrderFulfillmentTags from './components/SalesOrderFulfillmentTags.vue'
import { resolveSalesOrderFulfillmentParts } from '@/utils/salesOrderFulfillmentStatus'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()

// 单据视图 / 明细视图（对齐采购订单列表）
const LAYOUT_STORAGE_KEY = 'i_doms_sales_order_layout'
const LAYOUT_OPTIONS = [
  { value: 'table', label: '单据视图' },
  { value: 'detail', label: '明细视图' },
]
const layoutMode = ref(
  getDefaultLayoutMode(
    LAYOUT_STORAGE_KEY,
    LAYOUT_OPTIONS.map((o) => o.value),
    'table',
  ),
)
const isDetailView = computed(() => layoutMode.value === 'detail')

const filters = reactive({
  orderNo: '',
  contractNo: '',
  customerName: undefined,
  // 明细行条件：任一明细命中即可（放在客户名称后，对齐采购订单）
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  orderSource: undefined,
  salesperson: undefined,
  progressStatus: undefined,
  deliveryStatus: undefined,
  documentDateRange: null,
  // 按明细行交货日期区间筛整单（任一明细落在区间内即命中）
  deliveryDateRange: null,
})

/** 搜索条件元数据：供条件设置弹窗显隐/排序，隐藏项按 clearTo 清空 */
const filterFieldDefs = [
  { key: 'orderNo', label: '销售单号', clearTo: '' },
  { key: 'contractNo', label: '合同编号', clearTo: '' },
  { key: 'customerName', label: '客户名称', clearTo: undefined },
  { key: 'productName', label: '产品名称', clearTo: '' },
  { key: 'productCode', label: '产品编号', clearTo: '' },
  { key: 'specModel', label: '规格型号', clearTo: '' },
  { key: 'material', label: '材质', clearTo: '' },
  { key: 'orderSource', label: '订单来源', clearTo: undefined },
  { key: 'salesperson', label: '业务员', clearTo: undefined },
  { key: 'progressStatus', label: '状态', clearTo: undefined },
  { key: 'deliveryStatus', label: '发货状态', clearTo: undefined },
  { key: 'documentDateRange', label: '单据日期', clearTo: null },
  { key: 'deliveryDateRange', label: '交货日期', clearTo: null },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('sales-order-filter-v3', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const selectedRowKeys = ref([])
/** 明细视图勾选的明细行 key */
const selectedDetailKeys = ref([])
const printModalOpen = ref(false)
const orderPaymentPresetOpen = ref(false)
const printOrders = ref([])
const changeDeliveryModeOpen = ref(false)
const changeDeliveryModeOrder = ref(null)
const priceChangeOpen = ref(false)
const priceChangeOrder = ref(null)
const priceChangePending = computed(() => getPendingPriceChange(priceChangeOrder.value?.id))
const pagination = reactive({ current: 1, pageSize: 10 })

function applyFiltersFromRouteQuery() {
  const progressStatus = String(route.query.progressStatus || '').trim()
  if (!progressStatus) return
  filters.progressStatus = progressStatus
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

watch(
  () => route.query.progressStatus,
  () => applyFiltersFromRouteQuery(),
  { immediate: true },
)

const customerOpts = customerOptions.map((c) => ({ label: c.label, value: c.value }))
const orderSourceOpts = orderSourceOptions.map((v) => ({ label: v, value: v }))
const deliveryStatusOpts = deliveryStatusOptions.map((v) => ({ label: v, value: v }))
const progressStatusOpts = progressStatusOptions.map((v) => ({ label: v, value: v }))
const salespersonOpts = salespersonOptions.map((v) => ({ label: v, value: v }))

const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  // 状态列含变更覆盖展示（变更中 / 变更已拒绝），不再单独「变更状态」列
  { title: '状态', key: 'progressStatus', dataIndex: 'progressStatus', width: 100, fixed: 'left' },
  { title: '逾期状态', key: 'overdueStatus', width: 90, fixed: 'left' },
  { title: '销售单号', key: 'orderNo', dataIndex: 'orderNo', width: 140, fixed: 'left' },
  { title: '客户名称', dataIndex: 'customerName', width: 140, ellipsis: true, fixed: 'left' },
  // 合并标签最多两个（如「部分发货」+「待出库」），约 150px 可放下；标签超宽时 a-space wrap 自动换行
  { title: '发货状态', key: 'deliveryStatus', dataIndex: 'deliveryStatus', width: 150 },
  {
    title: '销售数量',
    key: 'totalQty',
    dataIndex: 'totalQty',
    width: 90,
    align: 'right',
  },
  // 发货进度：已确认出库 / 未出库占用 / 订单数量（对齐发货单进度口径）
  {
    title: '发货进度',
    key: 'shipProgress',
    width: 150,
    align: 'right',
  },
  {
    title: '销售总额（含税）',
    key: 'lineAmountInTax',
    dataIndex: 'lineAmountInTax',
    width: 130,
    align: 'right',
  },
  {
    title: '销售总额（不含税）',
    key: 'lineAmountExTax',
    dataIndex: 'lineAmountExTax',
    width: 140,
    align: 'right',
  },
  { title: '合同编号', dataIndex: 'contractNo', width: 130, ellipsis: true },
  { title: '交货方式', dataIndex: 'deliveryMethod', width: 90 },
  {
    title: '优惠策略',
    key: 'discountStrategy',
    dataIndex: 'discountStrategy',
    width: 100,
  },
  {
    title: '优惠总额',
    key: 'totalDiscountAmount',
    dataIndex: 'totalDiscountAmount',
    width: 100,
    align: 'right',
  },
  {
    title: '最终成交额（含税）',
    key: 'amountInTax',
    dataIndex: 'amountInTax',
    width: 140,
    align: 'right',
  },
  {
    title: '最终成交额（不含税）',
    key: 'amountExTax',
    dataIndex: 'amountExTax',
    width: 140,
    align: 'right',
  },
  { title: '紧急度', key: 'urgency', dataIndex: 'urgency', width: 80 },
  { title: '业务员', dataIndex: 'salesperson', width: 90 },
  { title: '库存状态', key: 'inventoryStatus', dataIndex: 'inventoryStatus', width: 90 },
  { title: '结算类型', dataIndex: 'settlementType', width: 90 },
  { title: '付款比例', dataIndex: 'paymentRatio', width: 90 },
  {
    title: '首付金额',
    key: 'downPaymentAmount',
    dataIndex: 'downPaymentAmount',
    width: 110,
    align: 'right',
  },
  { title: '销售渠道', dataIndex: 'salesChannel', width: 90 },
  { title: '所属区域', dataIndex: 'region', width: 90 },
  { title: '订单来源', dataIndex: 'orderSource', width: 100 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 140 },
  { title: '创建人', dataIndex: 'creator', width: 90 },
  { title: '审核时间', key: 'approvedAt', dataIndex: 'approvedAt', width: 140 },
  { title: '审核人', dataIndex: 'approver', width: 90 },
  { title: '最近更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 140 },
  { title: '更新人', key: 'updater', dataIndex: 'updater', width: 90 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' },
]

/**
 * 明细视图列：单据级字段 + 行级物料 / 发货履约（对齐采购订单 + 销售明细列）
 * 独立列显隐键 sales-order-detail-v8（发货进度三段；行发货状态合并出库态）
 */

const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'progressStatus', width: 100, fixed: 'left' },
  { title: '逾期状态', key: 'overdueStatus', width: 90, fixed: 'left' },
  { title: '销售单号', key: 'orderNo', width: 140, fixed: 'left' },
  { title: '客户名称', key: 'customerName', dataIndex: 'customerName', width: 140, ellipsis: true },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 150, ellipsis: true },
  { title: '产品编码', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  // 销售数量与单位合并；后接行发货 / 履约字段，再接单价金额
  { title: '销售数量', key: 'lineSalesQty', width: 120, align: 'right' },
  // 发货进度：已确认出库 / 未出库占用 / 订单数量；表头有问号说明
  { title: '发货进度', key: 'shipProgress', width: 150, align: 'right' },
  // 仅保留行发货状态，并与该行出库状态合并展示（不再单独「发货状态」列）
  { title: '行发货状态', key: 'lineDeliveryStatus', width: 150 },
  { title: '交付方式', key: 'deliveryMode', dataIndex: 'deliveryMode', width: 100 },
  { title: '库存履约', key: 'stockFulfillmentMode', width: 140, ellipsis: true },
  { title: '占用现货数', key: 'preferStockTakeQty', width: 110, align: 'right' },
  { title: '现货占用', key: 'stockTakeQty', width: 88, align: 'right' },
  { title: '排产数量', key: 'planProduceQty', width: 88, align: 'right' },
  { title: '交货日期', key: 'deliveryDate', dataIndex: 'deliveryDate', width: 110 },
  { title: '销售单价', key: 'lineUnitPrice', width: 100, align: 'right' },
  { title: '销售总价', key: 'lineSalesAmount', width: 110, align: 'right' },
  // 单据级金额（与单据视图一致，合并单元格）
  { title: '优惠策略', key: 'discountStrategy', width: 100 },
  { title: '优惠总额', key: 'totalDiscountAmount', width: 100, align: 'right' },
  { title: '最终成交额（含税）', key: 'amountInTax', width: 140, align: 'right' },
  { title: '最终成交额（不含税）', key: 'amountExTax', width: 140, align: 'right' },
  { title: '合同编号', key: 'contractNo', dataIndex: 'contractNo', width: 130, ellipsis: true },
  { title: '交货方式', key: 'deliveryMethod', dataIndex: 'deliveryMethod', width: 90 },
  { title: '业务员', key: 'salesperson', dataIndex: 'salesperson', width: 90 },
  { title: '库存状态', key: 'inventoryStatus', width: 90 },
  { title: '订单来源', key: 'orderSource', dataIndex: 'orderSource', width: 100 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 140 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '审核时间', key: 'approvedAt', dataIndex: 'approvedAt', width: 140 },
  { title: '审核人', key: 'approver', dataIndex: 'approver', width: 90 },
  { title: '最近更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 140 },
  { title: '更新人', key: 'updater', dataIndex: 'updater', width: 90 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' },
]

const {
  columnSettings,
  displayColumns: rawDisplayColumns,
  tableScrollX: rawTableScrollX,
  defaultColumnSettings,
} = useTableColumnSettings('sales-order-list-v6', baseColumns, { minScrollX: 3400 })

const {
  columnSettings: detailColumnSettings,
  displayColumns: rawDetailDisplayColumns,
  tableScrollX: detailTableScrollX,
  defaultColumnSettings: detailDefaultColumnSettings,
} = useTableColumnSettings('sales-order-detail-v8', detailBaseColumns, { minScrollX: 4000 })

/** 单据视图发货进度文案 */
function formatOrderShipProgress(order) {
  const parts = calcSalesOrderShipProgressParts(order)
  return formatShipProgress(parts.confirmedOutboundQty, parts.appliedShipQty, parts.orderQty)
}

const columnDrawerOpen = ref(false)
const activeColumnSettings = computed({
  get: () => (isDetailView.value ? detailColumnSettings.value : columnSettings.value),
  set: (value) => {
    if (isDetailView.value) detailColumnSettings.value = value
    else columnSettings.value = value
  },
})
const activeDefaultColumnSettings = computed(() =>
  isDetailView.value ? detailDefaultColumnSettings : defaultColumnSettings,
)

const displayColumns = computed(() => {
  void functionParamState.params.enableSalesOrderDiscount
  return filterColumnsBySalesOrderDiscount(rawDisplayColumns.value, isSalesOrderDiscountEnabled())
})
const detailDisplayColumns = computed(() => {
  void functionParamState.params.enableSalesOrderDiscount
  return filterColumnsBySalesOrderDiscount(
    rawDetailDisplayColumns.value,
    isSalesOrderDiscountEnabled(),
  )
})
const tableScrollX = computed(() =>
  Math.max(
    rawTableScrollX.value || 0,
    displayColumns.value.reduce((sum, col) => sum + (Number(col.width) || 0), 0),
  ),
)

const { exportModalOpen, exportFieldSettings, defaultExportFieldSettings, doExport } =
  useListExport({
    storageKey: 'sales-order-list',
    fieldDefinitions: salesOrderExportFields,
    getFilteredRows: () => filteredOrders.value,
    // 明细视图勾选反推销售单后导出单据行
    getSelectedRows: () =>
      salesOrderState.orders.filter((o) => selectedOrderIds.value.includes(o.id)),
    fileNamePrefix: '销售订单',
  })

const filteredOrders = computed(() => {
  const f = { ...appliedFilters.value }
  if (f.documentDateRange?.length === 2) {
    f.documentDateRange = [
      f.documentDateRange[0].format('YYYY-MM-DD'),
      f.documentDateRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.documentDateRange = null
  }
  if (f.deliveryDateRange?.length === 2) {
    f.deliveryDateRange = [
      f.deliveryDateRange[0].format('YYYY-MM-DD'),
      f.deliveryDateRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.deliveryDateRange = null
  }
  const list = filterSalesOrders(salesOrderState.orders, { ...f, deliveryStatus: undefined }).filter(
    (order) => {
      // 筛选项仍是发货四档，按合并展示的第一段比对（有出库单的历史「未发货」会显示成部分发货）
      if (!f.deliveryStatus) return true
      return resolveSalesOrderFulfillmentParts(order)[0] === f.deliveryStatus
    },
  )
  return [...list].sort(compareSalesOrdersDefault)
})

/** 默认：单据日期/创建时间降序，同日按销售单号降序（新单在上） */
function compareSalesOrdersDefault(a, b) {
  const ta = dayjs(a.documentDate || a.createdAt).valueOf() || 0
  const tb = dayjs(b.documentDate || b.createdAt).valueOf() || 0
  if (tb !== ta) return tb - ta
  const ca = String(a.createdAt || '')
  const cb = String(b.createdAt || '')
  if (cb !== ca) return cb.localeCompare(ca)
  return String(b.orderNo || '').localeCompare(String(a.orderNo || ''), 'zh-CN')
}

const pagedOrders = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredOrders.value.slice(start, start + pagination.pageSize)
})

/**
 * 明细视图：按 lineItems 拆行；无明细仍占一行（对齐采购订单）
 */
const detailRows = computed(() => {
  const rows = []
  filteredOrders.value.forEach((o) => {
    const amounts = resolveOrderAmounts(o)
    const lines = Array.isArray(o.lineItems) ? o.lineItems : []
    const base = {
      order: o,
      orderId: o.id,
      orderNo: o.orderNo,
      progressStatus: resolveSalesOrderDisplayProgressStatus(o),
      overdueStatus: resolveSalesOrderOverdueStatus(o),
      customerName: o.customerName || '—',
      contractNo: o.contractNo || '—',
      deliveryMethod: o.deliveryMethod || '—',
      salesperson: o.salesperson || '—',
      inventoryStatusText: resolveInventoryStatus(o),
      orderSource: o.orderSource || '—',
      discountStrategy: o.discountStrategy,
      totalDiscountAmount: amounts.totalDiscountAmount,
      amountInTax: amounts.amountInTax,
      amountExTax: amounts.amountExTax,
      creator: o.creator || '—',
      createdAt: o.createdAt || '',
      approver: o.approver || '—',
      approvedAt: o.approvedAt || '',
      updater: o.updater || o.creator || '—',
      updatedAt: o.updatedAt || o.createdAt || '',
    }
    if (!lines.length) {
      rows.push({
        ...base,
        rowKey: `${o.id}-0`,
        line: null,
        productName: '—',
        productCode: '—',
        specModel: '—',
        material: '—',
        lineSalesQty: null,
        unit: '—',
        shippedQty: null,
        appliedShipQty: null,
        shipProgressText: '— / — / —',
        lineDeliveryStatus: '未发货',
        deliveryMode: '—',
        stockFulfillmentModeLabel: '—',
        preferStockTakeQty: null,
        stockTakeQty: null,
        planProduceQty: null,
        deliveryDate: '—',
        lineUnitPrice: null,
        lineSalesAmount: null,
      })
      return
    }
    lines.forEach((line, idx) => {
      const unit = line.unit || ''
      const salesQty = Number(line.salesQty ?? line.qty) || 0
      // 已确认出库 / 已占用（含待出库）；进度中段由 formatShipProgress 折成未出库占用
      const shippedQty = calcSalesLineShippedQty(o, line)
      const appliedShipQty = calcSalesLineAppliedShipQty(o, line)
      const unitPrice = Number(line.unitPriceInTax ?? line.unitPriceExTax) || 0
      const lineAmount =
        line.totalPriceInTax != null
          ? Number(line.totalPriceInTax)
          : Number((salesQty * unitPrice).toFixed(4))
      rows.push({
        ...base,
        rowKey: `${o.id}-${line.id || idx}`,
        line,
        productName: line.productName || line.itemName || '—',
        productCode: line.productCode || line.itemCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        lineSalesQty: salesQty,
        unit: unit || '—',
        shippedQty,
        appliedShipQty,
        shipProgressText: formatShipProgress(shippedQty, appliedShipQty, salesQty),
        lineDeliveryStatus: resolveSalesLineDeliveryStatus(o, line),
        deliveryMode: normalizeDeliveryMode(line, o),
        stockFulfillmentModeLabel: stockFulfillmentModeLabel(line.stockFulfillmentMode),
        preferStockTakeQty: line.preferStockTakeQty,
        stockTakeQty: line.stockTakeQty,
        planProduceQty: line.planProduceQty,
        deliveryDate: line.deliveryDate || '—',
        lineUnitPrice: line.unitPriceInTax ?? line.unitPriceExTax ?? null,
        lineSalesAmount: lineAmount,
      })
    })
  })
  return rows
})

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 批量操作取销售单 id：明细视图由勾选明细反推去重 */
const selectedOrderIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.orderId)),
  ]
})

const summary = computed(() => {
  const list = filteredOrders.value
  return {
    totalQty: list.reduce((s, o) => s + (Number(o.totalQty) || 0), 0),
    amountInTax: list.reduce((s, o) => s + (Number(o.amountInTax) || 0), 0),
    amountExTax: list.reduce((s, o) => s + (Number(o.amountExTax) || 0), 0),
  }
})

function resolveInventoryStatus(order) {
  void salesStockAllocationState.allocations
  return buildOrderInventoryStatus(order)
}

function inventoryStatusColor(status) {
  if (status === '缺货') return 'error'
  if (status === '部分缺货') return 'warning'
  return 'success'
}

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

/** 明细勾选时同销售单多行合并为一个勾选框 */
const DETAIL_MERGE_KEYS = new Set([
  'progressStatus',
  'overdueStatus',
  'orderNo',
  'customerName',
  'discountStrategy',
  'totalDiscountAmount',
  'amountInTax',
  'amountExTax',
  'contractNo',
  'deliveryMethod',
  'salesperson',
  'inventoryStatus',
  'orderSource',
  'creator',
  'createdAt',
  'approver',
  'approvedAt',
  'updater',
  'updatedAt',
  'action',
])

const { detailRowSpans, detailRowSelection } = useMergedDetailSelection({
  selectedKeysRef: selectedDetailKeys,
  pagedRows: pagedDetailRows,
  allRows: detailRows,
  getGroupId: (row) => row.orderId,
})

const mergedDetailColumns = computed(() =>
  detailDisplayColumns.value.map((col) => {
    if (!DETAIL_MERGE_KEYS.has(col.key)) return col
    return {
      ...col,
      customCell: (_record, index) => ({
        rowSpan: detailRowSpans.value[index] ?? 1,
        style: { verticalAlign: 'middle' },
      }),
    }
  }),
)

function clearSelection() {
  selectedRowKeys.value = []
  selectedDetailKeys.value = []
}

function setLayoutMode(mode) {
  layoutMode.value = mode
  pagination.current = 1
  clearSelection()
}

function formatMoney(val) {
  if (val == null || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(2)
}

function formatOrderMoney(val) {
  return formatMoney(val)
}

function resolveOrderAmounts(record) {
  if (!record) return calcOrderAmounts({})
  if (record.lineAmountExTax != null && record.amountExTax != null) {
    return {
      lineListAmountExTax:
        record.lineListAmountExTax ??
        Number(record.lineAmountExTax) + Number(record.lineDiscountTotal || 0),
      lineAmountInTax: record.lineAmountInTax ?? record.orderAmount ?? 0,
      lineAmountExTax: record.lineAmountExTax ?? 0,
      totalDiscountAmount: record.totalDiscountAmount ?? 0,
      amountInTax: record.amountInTax ?? record.orderAmount ?? 0,
      amountExTax: record.amountExTax ?? 0,
    }
  }
  return calcOrderAmounts(record)
}

function formatDiscountStrategy(strategy) {
  return DISCOUNT_STRATEGY_LABELS[strategy] || DISCOUNT_STRATEGY_LABELS.line || '—'
}

function formatDateTime(val) {
  if (!val) return '—'
  return String(val)
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.orderNo = ''
  filters.contractNo = ''
  filters.customerName = undefined
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.orderSource = undefined
  filters.salesperson = undefined
  filters.progressStatus = undefined
  filters.deliveryStatus = undefined
  filters.documentDateRange = null
  filters.deliveryDateRange = null
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function stubAction(name) {
  message.info(`${name}功能开发中`)
}

function onPrintMenuClick({ key }) {
  if (key === '打印销售单') {
    openBatchPrint()
  }
}

function openBatchPrint() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先勾选要打印的销售订单')
    return
  }
  printOrders.value = salesOrderState.orders.filter((o) => selectedOrderIds.value.includes(o.id))
  if (!printOrders.value.length) {
    message.warning('未找到可打印的销售订单')
    return
  }
  printModalOpen.value = true
}

function onMoreMenuClick({ key }) {
  if (key === '预设订单回款节点') {
    orderPaymentPresetOpen.value = true
    return
  }
  stubAction(key)
}

function openApproveForOrder(order) {
  if (!canApproveSalesOrder(order)) {
    message.warning('仅「待审核」状态的销售订单可审核')
    return
  }
  const path = `/sales/orders/${order.id}/approve`
  openTab(path, `审核销售订单 ${order.orderNo || ''}`.trim())
  router.push({ name: 'sales-orders-approve', params: { id: order.id } })
}

function openToolbarApprove() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条待审核的销售订单')
    return
  }
  const order = salesOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选订单')
    return
  }
  openApproveForOrder(order)
}

function handleRevokeApprove() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先选择要反审的销售订单')
    return
  }

  const targets = salesOrderState.orders.filter((o) => selectedOrderIds.value.includes(o.id))
  const approved = targets.filter((o) => canRevokeSalesOrderApproval(o))
  if (!approved.length) {
    message.warning('所选订单均不可反审（需为进行中）')
    return
  }

  const blockedOrders = approved.filter((o) => hasSalesOrderRevokeBlockers(o))
  const revokableOrders = approved.filter((o) => !hasSalesOrderRevokeBlockers(o))

  if (blockedOrders.length) {
    const orderNos = blockedOrders.map((o) => o.orderNo).join('、')
    Modal.warning({
      title: '无法反审',
      content: `${SALES_ORDER_REVOKE_BLOCKED_MESSAGE}${orderNos ? `\n\n涉及订单：${orderNos}` : ''}`,
      okText: '知道了',
    })
    if (!revokableOrders.length) return
  }

  if (!revokableOrders.length) return

  const count = revokableOrders.length
  Modal.confirm({
    title: count > 1 ? `已选择 ${count} 条可反审订单` : undefined,
    content: blockedOrders.length
      ? `部分订单因已下达关联单据无法反审。确认对其余 ${count} 条订单执行反审？`
      : '确认反审所选销售订单？反审后订单将恢复为待审核状态。',
    okText: '确认反审',
    cancelText: '取消',
    onOk: () => {
      revokableOrders.forEach((order) => {
        const result = revokeSalesOrderApproval(order.id)
        if (result.ok) {
          message.success(result.message)
        } else if (!result.blocked) {
          message.warning(result.message)
        }
      })
      clearSelection()
    },
  })
}

function isInProgressSalesOrder(order) {
  return normalizeSalesOrderProgressStatus(order?.progressStatus) === SALES_ORDER_STATUS.IN_PROGRESS
}

function hasRowActions(order) {
  return (
    canSubmitSalesOrder(order) ||
    canApproveSalesOrder(order) ||
    canWithdrawSalesOrder(order) ||
    canResubmitSalesOrder(order) ||
    isInProgressSalesOrder(order)
  )
}

function openCreate() {
  const page = findCreatePageByListPath('/sales/orders')
  if (!page) return
  openCreateTab(router, openTab, { path: page.newPath, title: page.title })
}

function openEditModal(record) {
  if (!canEditSalesOrder(record)) {
    message.warning('当前状态不可编辑')
    return
  }
  const path = `/sales/orders/${record.id}/edit`
  openCreateTab(router, openTab, {
    path,
    title: `编辑销售订单 ${record.orderNo || ''}`.trim(),
  })
}

function handleRowSubmit(record) {
  const res = submitSalesOrderForApprove(record.id)
  if (res.ok) message.success(res.message)
  else message.warning(res.message)
}

function handleRowWithdraw(record) {
  Modal.confirm({
    content: `确认撤回销售订单「${record.orderNo}」？撤回后将回到待提交。`,
    okText: '确认撤回',
    cancelText: '取消',
    onOk: () => {
      const res = withdrawSalesOrder(record.id)
      if (res.ok) message.success(res.message)
      else message.warning(res.message)
    },
  })
}

function handleRowResubmit(record) {
  const res = resubmitSalesOrder(record.id)
  if (res.ok) message.success(res.message)
  else message.warning(res.message)
}

function openDeliveryForOrder(order) {
  if (!isInProgressSalesOrder(order)) {
    message.warning('仅「进行中」的销售订单可申请发货')
    return
  }
  const block = getPendingPriceChangeDeliveryBlock(order.id)
  if (block) {
    message.warning(block)
    return
  }
  openCreateTab(router, openTab, {
    path: '/sales/delivery/new',
    title: `新增发货单 ${order.orderNo || ''}`.trim(),
    query: { salesOrderId: order.id },
  })
}

function rowPriceChangeLabel(order) {
  return getPendingPriceChange(order?.id) ? '审核订单变更' : '订单变更'
}

/** 列表/导出展示用单据状态（含变更覆盖态） */
function displayProgressStatus(order) {
  return resolveSalesOrderDisplayProgressStatus(order)
}

function openPriceChangeForOrder(order) {
  if (!canApplySalesPriceChange(order)) {
    message.warning('仅「进行中」的销售订单可申请订单变更')
    return
  }
  priceChangeOrder.value = order
  priceChangeOpen.value = true
}

function openToolbarPriceChange() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条销售订单后再申请订单变更')
    return
  }
  const order = salesOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选订单')
    return
  }
  openPriceChangeForOrder(order)
}

function openToolbarPriceChangeApprove() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条待审核订单变更的销售订单')
    return
  }
  const order = salesOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选订单')
    return
  }
  if (!getPendingPriceChange(order.id)) {
    message.warning('当前订单没有待审核的订单变更')
    return
  }
  priceChangeOrder.value = order
  priceChangeOpen.value = true
}

function onPriceChangeDone() {
  priceChangeOrder.value = null
}

function openChangeDeliveryModeForOrder(order) {
  if (!canChangeDeliveryMode(order)) {
    message.warning('仅「进行中」的自产销售订单可变更交付方式')
    return
  }
  if (!buildEligibleDeliveryModeLines(order).length) {
    message.warning('当前订单没有可变更的产品（均已发完或未发货数量为 0）')
    return
  }
  changeDeliveryModeOrder.value = order
  changeDeliveryModeOpen.value = true
}

function openDeliveryModal() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条销售订单后再申请发货')
    return
  }
  const order = salesOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选订单')
    return
  }
  openDeliveryForOrder(order)
}

function openChangeDeliveryModeModal() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条销售订单后再变更交付方式')
    return
  }
  const order = salesOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选订单')
    return
  }
  openChangeDeliveryModeForOrder(order)
}

function onChangeDeliveryModeSaved() {
  changeDeliveryModeOrder.value = null
}

function openDetail(record) {
  const path = `/sales/orders/${record.id}`
  openTab(path, `销售订单 ${record.orderNo}`)
  router.push({ name: 'sales-orders-detail', params: { id: record.id } })
}

function confirmDelete(record) {
  if (!canSubmitSalesOrder(record)) {
    message.warning('仅「待提交」状态可删除')
    return
  }
  Modal.confirm({
    title: '确认删除',
    content: `确定删除销售订单「${record.orderNo}」吗？`,
    okType: 'danger',
    onOk: () => {
      deleteSalesOrder(record.id)
      selectedRowKeys.value = selectedRowKeys.value.filter((k) => k !== record.id)
      // 明细视图：去掉该单下全部明细勾选
      selectedDetailKeys.value = selectedDetailKeys.value.filter(
        (k) => !String(k).startsWith(`${record.id}-`),
      )
      message.success('已删除')
    },
  })
}
</script>

<style lang="less" scoped>
.sales-order-page {
  margin: -12px;
  padding: 12px;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
}

.filter-card,
.table-card {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.filter-card {
  padding: 12px 16px;
  margin-bottom: 8px;
}

.horizontal-form {
  width: 100%;

  :deep(.ant-form-item) {
    width: 100%;
    margin-bottom: 0;
  }

  :deep(.ant-form-item-row) {
    flex-wrap: nowrap;
    align-items: center;
  }

  :deep(.ant-form-item-label > label) {
    height: 24px;
    line-height: 24px;
    font-size: 13px;
  }

  .filter-actions-item {
    :deep(.ant-form-item-label) {
      display: none;
    }
  }
}

.summary-bar {
  margin-bottom: 8px;
  padding: 4px 12px;

  :deep(.ant-alert-message) {
    font-size: 13px;
  }
}

.discount-amount {
  color: #cf1322;
}

.table-card {
  padding: 8px 12px 12px;

  :deep(.ant-table-thead > tr > th) {
    background: #fafafa;
    font-weight: 500;
    padding: 8px;
    font-size: 13px;
  }

  :deep(.ant-table-tbody > tr > td) {
    padding: 6px 8px;
    font-size: 13px;
  }
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  flex-wrap: wrap;
  gap: 8px;
}

.link-code {
  color: #1677ff;
  cursor: pointer;

  &:hover {
    color: #4096ff;
  }
}

.th-nowrap {
  white-space: nowrap;
}

.th-tip-icon {
  margin-left: 4px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  cursor: help;
}

.action-disabled {
  color: rgba(0, 0, 0, 0.25);
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
