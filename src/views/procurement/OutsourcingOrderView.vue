<template>
  <div class="outsourcing-order-page">
    <OutsourcingOrderStatsPanel />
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
            <template #status>
              <a-form-item label="单据状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="statusOpts"
                />
              </a-form-item>
            </template>
            <template #orderNo>
              <a-form-item label="外协单号">
                <a-input
                  v-model:value="filters.orderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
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
            <template #salesOrderNo>
              <a-form-item label="销售单号">
                <a-input
                  v-model:value="filters.salesOrderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #source>
              <a-form-item label="来源">
                <a-select
                  v-model:value="filters.source"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="sourceOpts"
                />
              </a-form-item>
            </template>
            <template #outsourceMode>
              <a-form-item label="外协类型">
                <a-select
                  v-model:value="filters.outsourceMode"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="outsourceModeOpts"
                />
              </a-form-item>
            </template>
            <template #sourceOrderNo>
              <a-form-item label="来源单号">
                <a-input
                  v-model:value="filters.sourceOrderNo"
                  allow-clear
                  placeholder="请输入"
                  size="small"
                />
              </a-form-item>
            </template>
            <template #supplier>
              <a-form-item label="供应商">
                <a-select
                  v-model:value="filters.supplier"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  show-search
                  :options="supplierOpts"
                />
              </a-form-item>
            </template>
            <template #issueStatus>
              <a-form-item label="发料状态">
                <a-select
                  v-model:value="filters.issueStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="issueStatusOpts"
                />
              </a-form-item>
            </template>
            <template #returnStatus>
              <a-form-item label="回货状态">
                <a-select
                  v-model:value="filters.returnStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="returnStatusOpts"
                />
              </a-form-item>
            </template>
            <template #overdueStatus>
              <a-form-item label="逾期状态">
                <a-select
                  v-model:value="filters.overdueStatus"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  :options="overdueStatusOpts"
                />
              </a-form-item>
            </template>
            <template #createdAtRange>
              <a-form-item label="创建日期">
                <a-range-picker
                  v-model:value="filters.createdAtRange"
                  size="small"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #operator>
              <a-form-item label="操作人">
                <a-select
                  v-model:value="filters.operator"
                  allow-clear
                  placeholder="请选择"
                  size="small"
                  show-search
                  :options="operatorOpts"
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

    <div class="toolbar-row">
      <a-space wrap :size="8">
        <a-button type="primary" size="small" @click="openCreate">新增</a-button>
        <a-button size="small" @click="openToolbarApprove">审核</a-button>
        <a-button size="small" @click="handleBatchSubmit">批量提交</a-button>
        <a-button size="small" @click="openToolbarPriceChangeApprove">审核订单变更</a-button>
        <a-button size="small" @click="handleGenerateIssue">生成发料出库单</a-button>
        <a-button size="small" @click="openReceiptModal">生成收货单</a-button>
        <a-button size="small" @click="openInboundModal">生成入库单</a-button>
        <a-dropdown>
          <a-button size="small">
            更多操作
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu @click="onMoreMenuClick">
              <a-menu-item key="exception">异常处理</a-menu-item>
              <a-menu-item key="complete">完成</a-menu-item>
              <a-menu-item key="terminate" danger>终结</a-menu-item>
              <a-menu-divider />
              <a-menu-item key="print-dispatch">打印派单工</a-menu-item>
              <a-menu-item key="print-issue">打印发料出库单</a-menu-item>
              <a-menu-item key="export">批量导出</a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-space>
      <a-space :size="4" class="toolbar-icons">
        <!-- 单据视图 / 明细视图（对齐采购订单） -->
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

    <a-alert type="info" show-icon class="summary-bar" :banner="false">
      <template #message>
        <span>
          当前表格已选择
          <strong>{{ isDetailView ? selectedOrderIds.length : selectedRowKeys.length }}</strong>
          项
          <a-button type="link" size="small" @click="clearSelection">清空</a-button>
          <template v-if="isDetailView">共计 {{ detailRows.length }} 条明细</template>
          <template v-else>
            共计 {{ filteredList.length }} 条数据，总计外协数量：{{
              formatQty(summary.totalQty)
            }}，整单总价含税：￥{{ formatQty(summary.amountInTax) }}元。
          </template>
        </span>
      </template>
    </a-alert>

    <div class="table-card">
      <!-- 明细视图：一行一物料，外协单级字段合并 -->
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
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'orderNo'">
            <a class="link-code" @click.prevent="openDetail(record.order)">{{ record.orderNo }}</a>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColor(record.status)">{{ record.status }}</a-tag>
          </template>
          <template v-else-if="column.key === 'changeStatus'">
            <template v-if="record.changeStatusText === '-'">-</template>
            <a-tag v-else :color="changeStatusColor(record.changeStatusText)">
              {{ record.changeStatusText }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'outsourceMode'">
            <a-tag :color="record.outsourceMode === 'process' ? 'blue' : 'default'">
              {{ outsourceModeLabel(record.outsourceMode) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'sourceProcessName'">
            {{ record.sourceProcessName || '—' }}
          </template>
          <template v-else-if="column.key === 'issueStatus'">
            <a-tag :color="issueColor(record.issueStatus)">{{ record.issueStatus || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'returnStatus'">
            <a-tag :color="returnColor(record.returnStatus)">{{
              record.returnStatus || '—'
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag :color="record.overdueText === '已逾期' ? 'error' : 'default'">
              {{ record.overdueText || '未逾期' }}
            </a-tag>
          </template>
          <!-- 计划数量与单位合并：如 20 片 -->
          <template v-else-if="column.key === 'linePlanQty'">
            {{ formatQtyWithUnit(record.linePlanQty, record.unit) }}
          </template>
          <template v-else-if="column.key === 'lineUnitPrice'">
            {{ formatMoney(record.lineUnitPrice) }}
          </template>
          <template v-else-if="column.key === 'lineBillingMethod'">
            {{ record.lineBillingMethod || '—' }}
          </template>
          <template v-else-if="column.key === 'lineProcessAmount'">
            {{ formatMoney(record.lineProcessAmount) }}
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <a
              v-if="record.salesOrderNo && record.salesOrderNo !== '—'"
              class="link-code"
              @click.prevent="goSalesOrder(record.salesOrderNo)"
            >
              {{ record.salesOrderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'source'">
            {{ normalizeProcurementDocSource(record.source) }}
          </template>
          <template v-else-if="column.key === 'sourceOrderNo'">
            <span class="wrap-links">
              <template v-if="sourceNoList(record.sourceOrderNo).length">
                <a
                  v-for="(no, idx) in sourceNoList(record.sourceOrderNo)"
                  :key="no"
                  class="link-code"
                  @click.prevent="goSourceOrder(no)"
                >
                  {{ no
                  }}<template v-if="idx < sourceNoList(record.sourceOrderNo).length - 1"
                    >、</template
                  >
                </a>
              </template>
              <span v-else>—</span>
            </span>
          </template>
          <template v-else-if="column.key === 'planDate'">
            {{ record.planDateText || '—' }}
          </template>
          <template v-else-if="column.key === 'amountInTax'">
            {{ formatMoney(record.amountInTax) }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTimeMinute(record.updatedAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button
                v-if="canEditOutsourcingOrder(record.order)"
                type="link"
                size="small"
                @click="openEdit(record.order)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canSubmitOutsourcingOrder(record.order)"
                type="link"
                size="small"
                @click="handleSubmit(record.order)"
              >
                提交审核
              </a-button>
              <a-button
                v-if="canApproveOutsourcingOrder(record.order)"
                type="link"
                size="small"
                @click="openApproveForOrder(record.order)"
              >
                审核
              </a-button>
              <a-button
                v-if="canResubmitOutsourcingOrder(record.order)"
                type="link"
                size="small"
                @click="handleResubmit(record.order)"
              >
                重新提交
              </a-button>
              <a-button
                v-if="canWithdrawOutsourcingOrder(record.order)"
                type="link"
                size="small"
                @click="handleWithdraw(record.order)"
              >
                撤回
              </a-button>
              <a-button
                v-if="canVoidOutsourcingOrder(record.order)"
                type="link"
                size="small"
                danger
                @click="handleVoid(record.order)"
              >
                作废
              </a-button>
              <template v-if="record.order.status === '进行中'">
                <a-button
                  v-if="canGenerateOutsourcingIssue(record.order)"
                  type="link"
                  size="small"
                  @click="openIssueForRow(record.order)"
                >
                  发料
                </a-button>
                <a-button
                  v-if="canGenerateOutsourcingReceipt(record.order)"
                  type="link"
                  size="small"
                  @click="openReceiptForRow(record.order)"
                >
                  收货
                </a-button>
                <a-button
                  v-if="canGenerateOutsourcingInbound(record.order)"
                  type="link"
                  size="small"
                  @click="openInboundForRow(record.order)"
                >
                  入库
                </a-button>
              </template>
              <a-button
                v-if="canApplyOutsourcingPriceChange(record.order)"
                type="link"
                size="small"
                @click="openPriceChangeForOrder(record.order)"
              >
                {{ rowPriceChangeLabel(record.order) }}
              </a-button>
              <span v-if="!hasRowActions(record.order)" class="action-disabled">-</span>
            </a-space>
          </template>
        </template>
      </a-table>

      <!-- 单据视图：一行一张外协订单 -->
      <a-table
        v-else
        :columns="displayColumns"
        :data-source="pagedList"
        row-key="id"
        size="small"
        bordered
        :scroll="{ x: tableScrollX }"
        :pagination="false"
        :row-selection="rowSelection"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'orderNo'">
            <a class="link-code" @click.prevent="openDetail(record)">{{ record.orderNo }}</a>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColor(record.status)">{{ record.status }}</a-tag>
          </template>
          <template v-else-if="column.key === 'changeStatus'">
            <template v-if="resolveChangeStatus(record) === '-'">-</template>
            <a-tag v-else :color="changeStatusColor(resolveChangeStatus(record))">
              {{ resolveChangeStatus(record) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'outsourceMode'">
            <a-tag :color="record.outsourceMode === 'process' ? 'blue' : 'default'">
              {{ outsourceModeLabel(record.outsourceMode) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'sourceProcessName'">
            {{ record.sourceProcessName || '—' }}
          </template>
          <template v-else-if="column.key === 'issueStatus'">
            <a-tag :color="issueColor(record.issueStatus)">{{ record.issueStatus || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'returnStatus'">
            <a-tag :color="returnColor(record.returnStatus)">{{
              record.returnStatus || '—'
            }}</a-tag>
          </template>
          <template v-else-if="column.key === 'overdueStatus'">
            <a-tag :color="record.overdueStatus === '已逾期' ? 'error' : 'default'">
              {{ record.overdueStatus || '未逾期' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'qtySummary'">
            {{ formatOutsourcingQtySummary(record) }}
          </template>
          <template v-else-if="column.key === 'salesOrderNo'">
            <a
              v-if="record.salesOrderNo"
              class="link-code"
              @click.prevent="goSalesOrder(record.salesOrderNo)"
            >
              {{ record.salesOrderNo }}
            </a>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'source'">
            {{ normalizeProcurementDocSource(record.source) }}
          </template>
          <template v-else-if="column.key === 'sourceOrderNo'">
            <span class="wrap-links">
              <template v-if="sourceNoList(sourceOrderNoOf(record)).length">
                <a
                  v-for="(no, idx) in sourceNoList(sourceOrderNoOf(record))"
                  :key="no"
                  class="link-code"
                  @click.prevent="goSourceOrder(no)"
                >
                  {{ no
                  }}<template v-if="idx < sourceNoList(sourceOrderNoOf(record)).length - 1"
                    >、</template
                  >
                </a>
              </template>
              <span v-else>—</span>
            </span>
          </template>
          <template v-else-if="column.key === 'planDate'">
            {{ formatOutsourcingPlanDateDisplay(record) || '—' }}
          </template>
          <template v-else-if="column.key === 'amountInTax'">
            {{ formatMoney(record.amountInTax) }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatDateTimeMinute(record.createdAt) }}
          </template>
          <template v-else-if="column.key === 'updatedAt'">
            {{ formatDateTimeMinute(record.updatedAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button
                v-if="canEditOutsourcingOrder(record)"
                type="link"
                size="small"
                @click="openEdit(record)"
              >
                编辑
              </a-button>
              <a-button
                v-if="canSubmitOutsourcingOrder(record)"
                type="link"
                size="small"
                @click="handleSubmit(record)"
              >
                提交审核
              </a-button>
              <a-button
                v-if="canApproveOutsourcingOrder(record)"
                type="link"
                size="small"
                @click="openApproveForOrder(record)"
              >
                审核
              </a-button>
              <a-button
                v-if="canResubmitOutsourcingOrder(record)"
                type="link"
                size="small"
                @click="handleResubmit(record)"
              >
                重新提交
              </a-button>
              <a-button
                v-if="canWithdrawOutsourcingOrder(record)"
                type="link"
                size="small"
                @click="handleWithdraw(record)"
              >
                撤回
              </a-button>
              <a-button
                v-if="canVoidOutsourcingOrder(record)"
                type="link"
                size="small"
                danger
                @click="handleVoid(record)"
              >
                作废
              </a-button>
              <template v-if="record.status === '进行中'">
                <a-button
                  v-if="canGenerateOutsourcingIssue(record)"
                  type="link"
                  size="small"
                  @click="openIssueForRow(record)"
                >
                  发料
                </a-button>
                <a-button
                  v-if="canGenerateOutsourcingReceipt(record)"
                  type="link"
                  size="small"
                  @click="openReceiptForRow(record)"
                >
                  收货
                </a-button>
                <a-button
                  v-if="canGenerateOutsourcingInbound(record)"
                  type="link"
                  size="small"
                  @click="openInboundForRow(record)"
                >
                  入库
                </a-button>
              </template>
              <a-button
                v-if="canApplyOutsourcingPriceChange(record)"
                type="link"
                size="small"
                @click="openPriceChangeForOrder(record)"
              >
                {{ rowPriceChangeLabel(record) }}
              </a-button>
              <span v-if="!hasRowActions(record)" class="action-disabled">-</span>
            </a-space>
          </template>
        </template>
      </a-table>

      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="isDetailView ? detailRows.length : filteredList.length"
          size="small"
          show-size-changer
          :page-size-options="['10', '20', '50', '100']"
          :show-total="(t) => `共 ${t} 条`"
          show-quick-jumper
        />
      </div>
    </div>

    <OutsourcingGenerateReceiptModal
      v-model:open="receiptModalOpen"
      :outsourcing-orders="receiptOrders"
      @confirmed="onReceiptConfirmed"
    />

    <OutsourcingGenerateIssueModal
      v-model:open="issueModalOpen"
      :outsourcing-order="issueOrder"
      @confirmed="onIssueConfirmed"
    />

    <OutsourcingGenerateInboundModal
      v-model:open="inboundModalOpen"
      :outsourcing-orders="inboundOrders"
      @saved="onInboundSaved"
    />

    <OutsourcingOrderPrintModal
      v-model:open="printModalOpen"
      :template-type="printTemplateType"
      :outsourcing-orders="printOrders"
    />

    <OutsourcingPriceChangeModal
      v-model:open="priceChangeOpen"
      :outsourcing-order="priceChangeOrder"
      :pending-change="priceChangePending"
      @done="onPriceChangeDone"
    />

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="activeColumnSettings"
      :default-settings="activeDefaultColumnSettings"
    />

    <ExportExcelModal
      v-model:open="exportModalOpen"
      v-model:settings="exportFieldSettings"
      :default-settings="defaultExportFieldSettings"
      :filtered-count="filteredList.length"
      :selected-count="selectedOrderIds.length"
      @export="doExport"
    />
  </div>
</template>

<script>
export default { name: 'OutsourcingOrderView' }
</script>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { SearchOutlined, ReloadOutlined, DownOutlined } from '@ant-design/icons-vue'
import ExportExcelModal from '@/components/ExportExcelModal.vue'
import { useListExport } from '@/composables/useListExport'
import { outsourcingOrderExportFields } from '@/utils/exportFields/outsourcingOrderExport'
import {
  filterOutsourcingOrders,
  formatOutsourcingQtySummary,
  formatOutsourcingPlanDateDisplay,
  outsourcingStatusOptions,
  outsourcingIssueStatusOptions,
  outsourcingReturnStatusOptions,
  outsourcingOverdueStatusOptions,
  outsourcingModeFilterOptions,
} from '@/mock/outsourcingOrders'
import { outsourceModeLabel } from '@/utils/outsourcingMode'
import { supplierOptions } from '@/mock/purchaseOrderOptions'
import {
  outsourcingOrderState,
  listOutsourcingOperators,
  canEditOutsourcingOrder,
  canSubmitOutsourcingOrder,
  canWithdrawOutsourcingOrder,
  canResubmitOutsourcingOrder,
  canApproveOutsourcingOrder,
  canGenerateOutsourcingReceipt,
  canGenerateOutsourcingInbound,
  canGenerateOutsourcingIssue,
  canCompleteOutsourcingOrder,
  canTerminateOutsourcingOrder,
  evaluateOutsourcingOrderTerminate,
  canVoidOutsourcingOrder,
  submitOutsourcingOrderForApprove,
  withdrawOutsourcingOrder,
  resubmitOutsourcingOrder,
  voidOutsourcingOrder,
  completeOutsourcingOrder,
  terminateOutsourcingOrder,
  getOutsourcingOrdersByIds,
  batchSubmitOutsourcingOrders,
} from '@/store/outsourcingOrderStore'
import OutsourcingGenerateReceiptModal from './components/OutsourcingGenerateReceiptModal.vue'
import OutsourcingGenerateIssueModal from './components/OutsourcingGenerateIssueModal.vue'
import OutsourcingGenerateInboundModal from './components/OutsourcingGenerateInboundModal.vue'
import OutsourcingOrderPrintModal from './components/OutsourcingOrderPrintModal.vue'
import OutsourcingOrderStatsPanel from './components/OutsourcingOrderStatsPanel.vue'
import OutsourcingPriceChangeModal from './components/OutsourcingPriceChangeModal.vue'
import {
  canApplyOutsourcingPriceChange,
  getPendingOutsourcingPriceChange,
  getPendingOutsourcingPriceChangeBlock,
  outsourcingPriceChangeState,
  resolveOutsourcingOrderChangeStatus,
} from '@/store/outsourcingPriceChangeStore'
import { outsourcingOrderChangeStatusColor } from '@/utils/outsourcingPriceChange'
import { OUTSOURCING_PRINT_TEMPLATE } from '@/utils/outsourcingOrderPrintPreview'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useMergedDetailSelection } from '@/composables/useMergedDetailSelection'
import LayoutModeSwitch from '@/components/LayoutModeSwitch.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import { getDefaultLayoutMode } from '@/utils/layoutModePreference'
import {
  openSalesOrderByNo,
  openSourceOrderByNo,
  sourceOrderNoOf,
  splitDocNos,
} from '@/utils/openSourceOrderLink'
import { useTabs } from '@/composables/useTabs'
import { openCreateTab } from '@/utils/openCreateTab'
import { findCreatePageByListPath } from '@/config/createPages'
import { formatDateTimeMinute } from '@/utils/dateTimeDisplay'
import { formatQty, formatQtyWithUnit, roundNumber } from '@/utils/numberFormat'
import {
  PROCUREMENT_DOC_SOURCE_OPTIONS,
  normalizeProcurementDocSource,
} from '@/constants/procurementDocSource'

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()

// 单据视图 / 明细视图（对齐采购订单列表）
const LAYOUT_STORAGE_KEY = 'i_doms_outsourcing_order_layout'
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
  status: undefined,
  orderNo: '',
  productName: '',
  productCode: '',
  specModel: '',
  material: '',
  salesOrderNo: '',
  source: undefined,
  outsourceMode: undefined,
  sourceOrderNo: '',
  supplier: undefined,
  issueStatus: undefined,
  returnStatus: undefined,
  overdueStatus: undefined,
  createdAtRange: null,
  operator: undefined,
})

/** 搜索条件元数据：明细行模糊筛字段与采购订单对齐 */
const filterFieldDefs = [
  { key: 'status', label: '单据状态', defaultVisible: true, clearTo: undefined },
  { key: 'orderNo', label: '外协单号', defaultVisible: true, clearTo: '' },
  { key: 'productName', label: '产品名称', defaultVisible: true, clearTo: '' },
  { key: 'productCode', label: '产品编号', defaultVisible: true, clearTo: '' },
  { key: 'specModel', label: '规格型号', defaultVisible: true, clearTo: '' },
  { key: 'material', label: '材质', defaultVisible: true, clearTo: '' },
  { key: 'salesOrderNo', label: '销售单号', defaultVisible: true, clearTo: '' },
  { key: 'source', label: '来源', defaultVisible: true, clearTo: undefined },
  { key: 'outsourceMode', label: '外协类型', defaultVisible: true, clearTo: undefined },
  { key: 'sourceOrderNo', label: '来源单号', defaultVisible: true, clearTo: '' },
  { key: 'supplier', label: '供应商', defaultVisible: true, clearTo: undefined },
  { key: 'issueStatus', label: '发料状态', defaultVisible: true, clearTo: undefined },
  { key: 'returnStatus', label: '回货状态', defaultVisible: true, clearTo: undefined },
  { key: 'overdueStatus', label: '逾期状态', defaultVisible: true, clearTo: undefined },
  { key: 'createdAtRange', label: '创建日期', defaultVisible: true, clearTo: null },
  { key: 'operator', label: '操作人', defaultVisible: true, clearTo: undefined },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('outsourcing-order-filter-v1', filterFieldDefs, { filters })

const appliedFilters = ref({ ...filters })
const selectedRowKeys = ref([])
/** 明细视图勾选的明细行 key */
const selectedDetailKeys = ref([])
const receiptModalOpen = ref(false)
const issueModalOpen = ref(false)
const inboundModalOpen = ref(false)
const issueOrder = ref(null)
const priceChangeOpen = ref(false)
const priceChangeOrder = ref(null)
const priceChangePending = computed(() =>
  getPendingOutsourcingPriceChange(priceChangeOrder.value?.id),
)
const printModalOpen = ref(false)
const printTemplateType = ref(OUTSOURCING_PRINT_TEMPLATE.DISPATCH)
const printOrders = ref([])
const receiptOrders = ref([])
const inboundOrders = ref([])
const pagination = reactive({ current: 1, pageSize: 10 })

function applyFiltersFromRouteQuery() {
  const status = String(route.query.status || '').trim()
  if (!status) return
  filters.status = status
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

watch(
  () => route.query.status,
  () => applyFiltersFromRouteQuery(),
  { immediate: true },
)

const supplierOpts = supplierOptions
const statusOpts = outsourcingStatusOptions.map((v) => ({ label: v, value: v }))
const issueStatusOpts = outsourcingIssueStatusOptions.map((v) => ({ label: v, value: v }))
const returnStatusOpts = outsourcingReturnStatusOptions.map((v) => ({ label: v, value: v }))
const overdueStatusOpts = outsourcingOverdueStatusOptions.map((v) => ({ label: v, value: v }))
const operatorOpts = computed(() => listOutsourcingOperators())
const sourceOpts = PROCUREMENT_DOC_SOURCE_OPTIONS
const outsourceModeOpts = outsourcingModeFilterOptions

const baseColumns = [
  { title: '#', key: 'index', width: 48, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', width: 90, fixed: 'left' },
  { title: '外协单号', key: 'orderNo', dataIndex: 'orderNo', width: 140, fixed: 'left' },
  { title: '外协类型', key: 'outsourceMode', width: 96 },
  { title: '外协工序', key: 'sourceProcessName', width: 110, ellipsis: true },
  { title: '发料状态', key: 'issueStatus', width: 90 },
  { title: '回货状态', key: 'returnStatus', width: 90 },
  { title: '逾期状态', key: 'overdueStatus', width: 90 },
  // 变更状态放在逾期状态后（与原先紧跟单据状态的位置不同）
  { title: '变更状态', key: 'changeStatus', width: 100 },
  { title: '供应商', dataIndex: 'supplier', width: 130, ellipsis: true },
  { title: '外协数量', key: 'qtySummary', width: 110 },
  { title: '销售单号', key: 'salesOrderNo', dataIndex: 'salesOrderNo', width: 140, ellipsis: true },
  { title: '合同编号', dataIndex: 'contractNo', width: 140, ellipsis: true },
  { title: '计划日期', key: 'planDate', width: 180 },
  // 单据级含税合计，原「加工总价」更名为整单总价
  { title: '整单总价', key: 'amountInTax', width: 110, align: 'right' },
  { title: '结算类型', dataIndex: 'settlementType', width: 110 },
  { title: '结算周期', dataIndex: 'settlementCycle', width: 90 },
  { title: '结算方式', dataIndex: 'settlementMethod', width: 100 },
  { title: '来源', key: 'source', dataIndex: 'source', width: 110 },
  {
    title: '来源单号',
    key: 'sourceOrderNo',
    dataIndex: 'sourceOrderNo',
    width: 140,
  },
  { title: '创建人', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '更新人', dataIndex: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 150 },
  { title: '操作', key: 'action', width: 280, fixed: 'right' },
]

/**
 * 明细视图列：单据级字段 + 行级物料；来源/销售单号不省略。
 * 独立列显隐键 outsourcing-order-detail-v4。
 */
const detailBaseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', width: 90, fixed: 'left' },
  { title: '外协单号', key: 'orderNo', width: 140, fixed: 'left' },
  { title: '外协类型', key: 'outsourceMode', width: 96 },
  { title: '外协工序', key: 'sourceProcessName', width: 110, ellipsis: true },
  { title: '发料状态', key: 'issueStatus', width: 90 },
  { title: '回货状态', key: 'returnStatus', width: 90 },
  { title: '逾期状态', key: 'overdueStatus', width: 90 },
  { title: '变更状态', key: 'changeStatus', width: 100 },
  { title: '供应商', key: 'supplier', dataIndex: 'supplier', width: 130, ellipsis: true },
  { title: '产品名称', key: 'productName', dataIndex: 'productName', width: 150, ellipsis: true },
  { title: '产品编码', key: 'productCode', dataIndex: 'productCode', width: 130, ellipsis: true },
  { title: '规格型号', key: 'specModel', dataIndex: 'specModel', width: 120, ellipsis: true },
  { title: '材质', key: 'material', dataIndex: 'material', width: 90, ellipsis: true },
  // 计划数量与单位合并展示（对齐采购收货明细）
  { title: '计划数量', key: 'linePlanQty', width: 120, align: 'right' },
  // 行级价格：加工单价(含税)、计价方式、行加工总价
  { title: '加工单价', key: 'lineUnitPrice', width: 100, align: 'right' },
  { title: '计价方式', key: 'lineBillingMethod', width: 90 },
  { title: '加工总价', key: 'lineProcessAmount', width: 110, align: 'right' },
  { title: '销售单号', key: 'salesOrderNo', dataIndex: 'salesOrderNo', width: 140 },
  { title: '合同编号', key: 'contractNo', dataIndex: 'contractNo', width: 140, ellipsis: true },
  { title: '计划日期', key: 'planDate', width: 180 },
  { title: '整单总价', key: 'amountInTax', width: 110, align: 'right' },
  { title: '结算类型', key: 'settlementType', dataIndex: 'settlementType', width: 110 },
  { title: '结算周期', key: 'settlementCycle', dataIndex: 'settlementCycle', width: 90 },
  { title: '结算方式', key: 'settlementMethod', dataIndex: 'settlementMethod', width: 100 },
  { title: '来源', key: 'source', dataIndex: 'source', width: 110 },
  { title: '来源单号', key: 'sourceOrderNo', width: 140 },
  { title: '创建人', key: 'creator', dataIndex: 'creator', width: 90 },
  { title: '创建时间', key: 'createdAt', dataIndex: 'createdAt', width: 150 },
  { title: '更新人', key: 'updater', dataIndex: 'updater', width: 90 },
  { title: '更新时间', key: 'updatedAt', dataIndex: 'updatedAt', width: 150 },
  { title: '操作', key: 'action', width: 280, fixed: 'right' },
]

const { columnSettings, displayColumns, tableScrollX, defaultColumnSettings } =
  // v10：单据「加工总价」更名为整单总价
  useTableColumnSettings('outsourcing-order-list-v10', baseColumns)

const {
  columnSettings: detailColumnSettings,
  displayColumns: detailDisplayColumns,
  tableScrollX: detailTableScrollX,
  defaultColumnSettings: detailDefaultColumnSettings,
} = useTableColumnSettings('outsourcing-order-detail-v4', detailBaseColumns)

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

const filteredList = computed(() => {
  const f = { ...appliedFilters.value }
  if (f.createdAtRange?.length === 2) {
    f.createdAtRange = [
      f.createdAtRange[0].format('YYYY-MM-DD'),
      f.createdAtRange[1].format('YYYY-MM-DD'),
    ]
  } else {
    f.createdAtRange = null
  }
  const statusRank = {
    待提交: 0,
    已拒绝: 1,
    待审核: 2,
    进行中: 3,
    已完成: 4,
    已终结: 5,
    已作废: 6,
  }
  return filterOutsourcingOrders(outsourcingOrderState.orders, f).sort((a, b) => {
    const ra = statusRank[a.status] ?? 99
    const rb = statusRank[b.status] ?? 99
    if (ra !== rb) return ra - rb
    const ta = dayjs(a.createdAt).valueOf() || 0
    const tb = dayjs(b.createdAt).valueOf() || 0
    return tb - ta
  })
})

/**
 * 明细视图：按 lineItems 拆行；无明细仍占一行。
 */
const detailRows = computed(() => {
  const rows = []
  filteredList.value.forEach((o) => {
    const lines = Array.isArray(o.lineItems) ? o.lineItems : []
    const base = {
      order: o,
      orderId: o.id,
      orderNo: o.orderNo,
      status: o.status,
      changeStatusText: resolveChangeStatus(o),
      outsourceMode: o.outsourceMode,
      sourceProcessName: o.sourceProcessName || '—',
      issueStatus: o.issueStatus,
      returnStatus: o.returnStatus,
      overdueText: o.overdueStatus || '未逾期',
      supplier: o.supplier || '—',
      salesOrderNo: o.salesOrderNo || '—',
      contractNo: o.contractNo || '—',
      planDateText: formatOutsourcingPlanDateDisplay(o) || '—',
      amountInTax: o.amountInTax,
      settlementType: o.settlementType || '—',
      settlementCycle: o.settlementCycle || '—',
      settlementMethod: o.settlementMethod || '—',
      source: o.source,
      sourceOrderNo: sourceOrderNoOf(o),
      creator: o.creator || '—',
      createdAt: o.createdAt || '',
      updater: o.updater || '—',
      updatedAt: o.updatedAt || '',
    }
    if (!lines.length) {
      rows.push({
        ...base,
        rowKey: `${o.id}-0`,
        productName: '—',
        productCode: '—',
        specModel: '—',
        material: '—',
        linePlanQty: null,
        unit: '—',
        lineUnitPrice: null,
        lineBillingMethod: '—',
        lineProcessAmount: null,
      })
      return
    }
    lines.forEach((line, idx) => {
      // 行加工总价优先用含税行金额；缺省时用计划数量×含税单价
      const unitPrice = Number(line.unitPriceInTax ?? line.unitPriceExTax) || 0
      const lineAmount =
        line.totalPriceInTax != null
          ? Number(line.totalPriceInTax)
          : roundNumber((Number(line.planQty) || 0) * unitPrice, 4)
      rows.push({
        ...base,
        rowKey: `${o.id}-${line.id || idx}`,
        productName: line.productName || line.itemName || '—',
        productCode: line.productCode || line.itemCode || '—',
        specModel: line.specModel || '—',
        material: line.material || '—',
        linePlanQty: line.planQty,
        unit: line.unit || '—',
        lineUnitPrice: line.unitPriceInTax ?? line.unitPriceExTax ?? null,
        lineBillingMethod: line.billingMethod || '—',
        lineProcessAmount: lineAmount,
      })
    })
  })
  return rows
})

const pagedList = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredList.value.slice(start, start + pagination.pageSize)
})

const pagedDetailRows = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return detailRows.value.slice(start, start + pagination.pageSize)
})

/** 批量操作取外协单 id：明细视图由勾选明细反推去重 */
const selectedOrderIds = computed(() => {
  if (!isDetailView.value) return selectedRowKeys.value
  const keySet = new Set(selectedDetailKeys.value)
  return [
    ...new Set(detailRows.value.filter((row) => keySet.has(row.rowKey)).map((row) => row.orderId)),
  ]
})

/** 批量导出：筛选后全部单据 / 勾选单据（明细勾选反推） */
const { exportModalOpen, exportFieldSettings, defaultExportFieldSettings, doExport } =
  useListExport({
    storageKey: 'outsourcing-order-list',
    fieldDefinitions: outsourcingOrderExportFields,
    getFilteredRows: () => filteredList.value,
    getSelectedRows: () => getOutsourcingOrdersByIds(selectedOrderIds.value),
    fileNamePrefix: '外协订单',
  })

const summary = computed(() => ({
  totalQty: filteredList.value.reduce((s, o) => s + (Number(o.totalQty) || 0), 0),
  amountInTax: filteredList.value.reduce((s, o) => s + (Number(o.amountInTax) || 0), 0),
}))

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
}))

/** 明细视图中同单连续行合并的单据级列 */
const DETAIL_MERGE_KEYS = new Set([
  'status',
  'changeStatus',
  'orderNo',
  'outsourceMode',
  'sourceProcessName',
  'issueStatus',
  'returnStatus',
  'overdueStatus',
  'supplier',
  'salesOrderNo',
  'contractNo',
  'planDate',
  'amountInTax',
  'settlementType',
  'settlementCycle',
  'settlementMethod',
  'source',
  'sourceOrderNo',
  'creator',
  'createdAt',
  'updater',
  'updatedAt',
  'action',
])

/** 明细勾选：同外协单多行合并勾选框，勾选/取消整单联动 */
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

/** 来源单号拆成可点列表 */
function sourceNoList(value) {
  return splitDocNos(value)
}

/** 销售单号蓝链 → 销售订单详情 */
function goSalesOrder(orderNo) {
  openSalesOrderByNo({ orderNo, openTab, router })
}

/** 来源单号蓝链 → 销售详情或工单列表 */
function goSourceOrder(orderNo) {
  openSourceOrderByNo({ orderNo, openTab, router })
}

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function formatMoney(val) {
  return formatQty(val)
}

function statusColor(status) {
  const map = {
    待提交: 'default',
    待审核: 'default',
    进行中: 'processing',
    已拒绝: 'error',
    已完成: 'success',
    已终结: 'warning',
    已作废: 'default',
  }
  return map[status] || 'default'
}

function issueColor(status) {
  const map = { 待出库: 'default', 部分出库: 'warning', 已出库: 'success' }
  return map[status] || 'default'
}

function returnColor(status) {
  const map = { 待入库: 'default', 部分入库: 'warning', 已入库: 'success' }
  return map[status] || 'default'
}

function hasRowActions(record) {
  return (
    record.status === '进行中' ||
    canEditOutsourcingOrder(record) ||
    canSubmitOutsourcingOrder(record) ||
    canApproveOutsourcingOrder(record) ||
    canWithdrawOutsourcingOrder(record) ||
    canResubmitOutsourcingOrder(record) ||
    canVoidOutsourcingOrder(record) ||
    canGenerateOutsourcingIssue(record) ||
    canGenerateOutsourcingReceipt(record) ||
    canGenerateOutsourcingInbound(record) ||
    canApplyOutsourcingPriceChange(record)
  )
}

function openDetail(record) {
  const path = `/procurement/outsourcing-orders/${record.id}`
  openTab(path, `外协订单 ${record.orderNo}`)
  router.push({ name: 'procurement-outsourcing-orders-detail', params: { id: record.id } })
}

function handleSearch() {
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.status = undefined
  filters.orderNo = ''
  filters.productName = ''
  filters.productCode = ''
  filters.specModel = ''
  filters.material = ''
  filters.salesOrderNo = ''
  filters.source = undefined
  filters.outsourceMode = undefined
  filters.sourceOrderNo = ''
  filters.supplier = undefined
  filters.issueStatus = undefined
  filters.returnStatus = undefined
  filters.overdueStatus = undefined
  filters.createdAtRange = null
  filters.operator = undefined
  appliedFilters.value = { ...filters }
  pagination.current = 1
}

function openCreate() {
  const page = findCreatePageByListPath('/procurement/outsourcing-orders')
  if (!page) return
  openCreateTab(router, openTab, { path: page.newPath, title: page.title })
}

function openApproveForOrder(record) {
  if (!canApproveOutsourcingOrder(record)) {
    message.warning('仅「待审核」状态的外协订单可审核')
    return
  }
  const path = `/procurement/outsourcing-orders/${record.id}/approve`
  openTab(path, `审核外协订单 ${record.orderNo || ''}`.trim())
  router.push({ name: 'procurement-outsourcing-orders-approve', params: { id: record.id } })
}

function openToolbarApprove() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条待审核的外协订单后再审核')
    return
  }
  const order = outsourcingOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选外协订单')
    return
  }
  openApproveForOrder(order)
}

function openEdit(record) {
  if (!canEditOutsourcingOrder(record)) {
    message.warning('仅待提交 / 已拒绝的外协订单可编辑')
    return
  }
  openCreateTab(router, openTab, {
    path: `/procurement/outsourcing-orders/${record.id}/edit`,
    title: `编辑外协订单 ${record.orderNo || ''}`.trim(),
  })
}

function openReceiptModal() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先勾选外协订单后再生成收货单')
    return
  }
  const selected = getOutsourcingOrdersByIds(selectedOrderIds.value)
  const blocked = selected.find((o) => getPendingOutsourcingPriceChangeBlock(o.id, '生成收货单'))
  if (blocked) {
    message.warning(getPendingOutsourcingPriceChangeBlock(blocked.id, '生成收货单'))
    return
  }
  const targets = selected.filter(canGenerateOutsourcingReceipt)
  if (!targets.length) {
    message.warning('所选外协订单均不可生成收货单（需进行中且仍有可回货数量）')
    return
  }
  if (targets.length < selected.length) {
    message.info(`已过滤 ${selected.length - targets.length} 条不可收货的外协订单`)
  }
  receiptOrders.value = targets
  receiptModalOpen.value = true
}

function openInboundModal() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先勾选外协订单后再生成入库单')
    return
  }
  const selected = getOutsourcingOrdersByIds(selectedOrderIds.value)
  const blocked = selected.find((o) => getPendingOutsourcingPriceChangeBlock(o.id, '生成入库单'))
  if (blocked) {
    message.warning(getPendingOutsourcingPriceChangeBlock(blocked.id, '生成入库单'))
    return
  }
  const targets = selected.filter(canGenerateOutsourcingInbound)
  if (!targets.length) {
    message.warning('所选外协订单均不可生成入库单（需进行中且仍有可回货数量）')
    return
  }
  if (targets.length < selected.length) {
    message.info(`已过滤 ${selected.length - targets.length} 条不可入库的外协订单`)
  }
  inboundOrders.value = targets
  inboundModalOpen.value = true
}

function openReceiptForRow(record) {
  const block = getPendingOutsourcingPriceChangeBlock(record?.id, '生成收货单')
  if (block) {
    message.warning(block)
    return
  }
  if (!canGenerateOutsourcingReceipt(record)) {
    message.warning('仅进行中且仍有可回货数量的外协订单可生成收货单')
    return
  }
  receiptOrders.value = [record]
  receiptModalOpen.value = true
}

function openInboundForRow(record) {
  const block = getPendingOutsourcingPriceChangeBlock(record?.id, '生成入库单')
  if (block) {
    message.warning(block)
    return
  }
  if (!canGenerateOutsourcingInbound(record)) {
    message.warning('仅进行中且仍有可回货数量的外协订单可生成入库单')
    return
  }
  inboundOrders.value = [record]
  inboundModalOpen.value = true
}

function rowPriceChangeLabel(order) {
  return getPendingOutsourcingPriceChange(order?.id) ? '审核订单变更' : '订单变更'
}

function resolveChangeStatus(order) {
  void outsourcingPriceChangeState.orders
  return resolveOutsourcingOrderChangeStatus(order?.id)
}

function changeStatusColor(label) {
  return outsourcingOrderChangeStatusColor(label)
}

function openPriceChangeForOrder(order) {
  if (!canApplyOutsourcingPriceChange(order)) {
    message.warning('仅「进行中 / 已完成」的外协订单可申请订单变更')
    return
  }
  priceChangeOrder.value = order
  priceChangeOpen.value = true
}

function openToolbarPriceChangeApprove() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条待审核订单变更的外协订单')
    return
  }
  const order = outsourcingOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选外协订单')
    return
  }
  if (!getPendingOutsourcingPriceChange(order.id)) {
    message.warning('所选外协单没有待审核的订单变更')
    return
  }
  priceChangeOrder.value = order
  priceChangeOpen.value = true
}

function onPriceChangeDone() {
  priceChangeOrder.value = null
}

function openExceptionCreate(order) {
  if (!order?.orderNo) return
  openCreateTab(router, openTab, {
    path: '/procurement/outsourcing-returns/new',
    title: '新增外协异常处理单',
    query: { outsourcingOrderNo: order.orderNo },
  })
}

function openExceptionFromToolbar() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条进行中的外协订单后再异常处理')
    return
  }
  const order = outsourcingOrderState.orders.find((o) => o.id === selectedOrderIds.value[0])
  if (!order) {
    message.warning('未找到所选外协订单')
    return
  }
  if (order.status !== '进行中') {
    message.warning('仅进行中的外协订单可异常处理')
    return
  }
  openExceptionCreate(order)
}

function openIssueForRow(record) {
  if (!canGenerateOutsourcingIssue(record)) {
    message.warning(
      record?.status === '已终结'
        ? '已终结的外协订单不可再发料出库'
        : '仅进行中且仍有可发料数量的外协订单可发料出库',
    )
    return
  }
  issueOrder.value = record
  issueModalOpen.value = true
}

function handleGenerateIssue() {
  if (selectedOrderIds.value.length !== 1) {
    message.warning('请勾选一条进行中的外协订单后再生成发料出库单')
    return
  }
  const record = getOutsourcingOrdersByIds(selectedOrderIds.value)[0]
  openIssueForRow(record)
}

function onIssueConfirmed() {
  clearSelection()
}

function reportBatchResult({ ok, errors }, successLabel) {
  if (ok) message.success(`${successLabel} ${ok} 条`)
  if (errors?.length) {
    const preview = errors.slice(0, 3).join('；')
    message.warning(errors.length > 3 ? `${preview}…等 ${errors.length} 条失败` : preview)
  }
}

function handleBatchSubmit() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先选择要提交的外协订单')
    return
  }
  const targets = getOutsourcingOrdersByIds(selectedOrderIds.value).filter(
    (o) => canSubmitOutsourcingOrder(o) || canResubmitOutsourcingOrder(o),
  )
  if (!targets.length) {
    message.warning('所选外协订单均不可提交（仅待提交/已拒绝）')
    return
  }
  Modal.confirm({
    title: '批量提交',
    content: `确定提交选中的 ${targets.length} 条外协订单审核吗？`,
    onOk: () => {
      const result = batchSubmitOutsourcingOrders(targets.map((o) => o.id))
      reportBatchResult(result, '已提交审核')
      clearSelection()
    },
  })
}

function handleSubmit(record) {
  Modal.confirm({
    title: '确认提交审核',
    content: `确定提交外协订单「${record.orderNo}」审核吗？`,
    onOk: () => {
      const result = submitOutsourcingOrderForApprove(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleWithdraw(record) {
  Modal.confirm({
    title: '确认撤回',
    content: `确定撤回外协订单「${record.orderNo}」吗？撤回后可继续编辑。`,
    onOk: () => {
      const result = withdrawOutsourcingOrder(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleResubmit(record) {
  Modal.confirm({
    title: '确认重新提交',
    content: `确定重新提交外协订单「${record.orderNo}」审核吗？`,
    onOk: () => {
      const result = resubmitOutsourcingOrder(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleVoid(record) {
  Modal.confirm({
    title: '确认作废',
    content: `确定作废外协订单「${record.orderNo}」吗？`,
    okType: 'danger',
    onOk: () => {
      const result = voidOutsourcingOrder(record.id)
      result.ok ? message.success(result.message) : message.warning(result.message)
    },
  })
}

function handleComplete() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先选择要完成的外协订单')
    return
  }
  const targets = getOutsourcingOrdersByIds(selectedOrderIds.value).filter(
    canCompleteOutsourcingOrder,
  )
  if (!targets.length) {
    message.warning('仅进行中且回货已入库的外协订单可完成')
    return
  }
  targets.forEach((o) => completeOutsourcingOrder(o.id))
  message.success(`已完成 ${targets.length} 条外协订单`)
  clearSelection()
}

function handleTerminate() {
  if (!selectedOrderIds.value.length) {
    message.warning('请先选择要终结的外协订单')
    return
  }
  const selected = getOutsourcingOrdersByIds(selectedOrderIds.value)
  const targets = selected.filter(canTerminateOutsourcingOrder)
  if (!targets.length) {
    const first = selected.find((o) => o.status === '进行中') || selected[0]
    const gate = first ? evaluateOutsourcingOrderTerminate(first) : null
    if (gate?.code === 'HAS_UNFINISHED_RELATED') {
      Modal.warning({
        title: '无法终结外协订单',
        content: gate.message,
        okText: '知道了',
      })
      return
    }
    message.warning(
      gate?.message || '所选外协订单均不可终结（需进行中、回货未结清且无未结清关联单）',
    )
    return
  }

  Modal.confirm({
    title: '终结确认',
    content:
      `终结后订单不再继续，不可发料/收货/入库，回货入库数量锁定且不进入结算。确认终结以下 ${targets.length} 条外协订单吗？\n` +
      targets.map((o) => `· ${o.orderNo}`).join('\n'),
    okText: '确认终结',
    okType: 'danger',
    cancelText: '取消',
    onOk: () => {
      let okCount = 0
      const blocked = []
      targets.forEach((o) => {
        const result = terminateOutsourcingOrder(o.id, { confirmTerminate: true })
        if (result.ok) {
          okCount += 1
          return
        }
        blocked.push(`「${o.orderNo}」${result.message}`)
      })
      if (blocked.length) {
        Modal.warning({
          title: okCount ? `已终结 ${okCount} 条，其余无法终结` : '无法终结外协订单',
          content: blocked.join('\n'),
          okText: '知道了',
        })
      } else {
        message.success(`已终结 ${okCount} 条外协订单`)
      }
      clearSelection()
    },
  })
}

function openBatchPrint(templateType) {
  if (!selectedOrderIds.value.length) {
    message.warning('请先勾选要打印的外协订单')
    return
  }
  printOrders.value = selectedOrderIds.value
    .map((id) => outsourcingOrderState.orders.find((o) => o.id === id))
    .filter(Boolean)
  if (!printOrders.value.length) {
    message.warning('未找到可打印的外协订单')
    return
  }
  printTemplateType.value = templateType
  printModalOpen.value = true
}

function onMoreMenuClick({ key }) {
  if (key === 'exception') {
    openExceptionFromToolbar()
    return
  }
  if (key === 'complete') {
    handleComplete()
    return
  }
  if (key === 'terminate') {
    handleTerminate()
    return
  }
  if (key === 'print-dispatch') {
    openBatchPrint(OUTSOURCING_PRINT_TEMPLATE.DISPATCH)
    return
  }
  if (key === 'print-issue') {
    openBatchPrint(OUTSOURCING_PRINT_TEMPLATE.ISSUE)
    return
  }
  if (key === 'export') {
    exportModalOpen.value = true
  }
}

function onReceiptConfirmed() {
  clearSelection()
}

function onInboundSaved() {
  clearSelection()
}
</script>

<style lang="less" scoped>
.outsourcing-order-page {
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
  padding: 10px 12px 6px;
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

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  flex-wrap: wrap;
  gap: 8px;
}

.summary-bar {
  margin-bottom: 8px;
  padding: 4px 12px;

  :deep(.ant-alert-message) {
    font-size: 13px;
  }
}

.table-card {
  padding: 8px 12px 12px;

  :deep(.ant-table-thead > tr > th) {
    background: #fafafa;
    font-weight: 500;
    padding: 8px;
  }

  :deep(.ant-table-tbody > tr > td) {
    padding: 6px 8px;
  }
}

.link-code {
  color: #1677ff;
}

/* 来源单号多值：不省略，换行展示 */
.wrap-links {
  display: inline-block;
  white-space: normal;
  word-break: break-all;
  line-height: 1.4;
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
