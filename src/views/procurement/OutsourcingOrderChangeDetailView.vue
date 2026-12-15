<template>
  <div class="order-change-detail-page">
    <!-- 外协变更单独立详情（只读），对齐销售订单变更详情 -->
    <div class="detail-sticky-bar">
      <div class="page-header">
        <div class="header-left">
          <span class="order-no">{{ changeRecord?.changeNo || '变更单详情' }}</span>
          <a-tag
            v-if="changeRecord?.status"
            :color="outsourcingPriceChangeStatusColor(changeRecord.status)"
          >
            {{ changeRecord.status }}
          </a-tag>
        </div>
        <a-space :size="8">
          <a-button size="small" @click="goBack">返回</a-button>
        </a-space>
      </div>
      <div class="detail-tabs-wrap">
        <a-tabs
          v-model:active-key="activeTab"
          class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
        >
          <a-tab-pane key="basic" tab="基本信息" />
          <a-tab-pane key="diff" :tab="`变更对比 (${diffRows.length})`" />
          <a-tab-pane key="approval" tab="审批信息" />
          <a-tab-pane key="operationLog" :tab="`操作日志 (${operationLogCount})`" />
        </a-tabs>
      </div>
    </div>

    <div class="tab-body">
      <div v-show="activeTab === 'basic'">
        <OutsourcingPriceChangeModal
          page-mode
          read-only
          list-path="/procurement/outsourcing-order-changes"
          :outsourcing-order="outsourcingOrder"
          :pending-change="changeRecord"
        />
      </div>
      <DetailSectionCard v-if="activeTab === 'diff'" title="变更对比">
        <a-table
          :columns="diffColumns"
          :data-source="diffRows"
          row-key="field"
          size="small"
          bordered
          :pagination="false"
        />
        <a-empty
          v-if="!diffRows.length"
          :image="false"
          description="变更前后无差异"
          style="margin-top: 16px"
        />
      </DetailSectionCard>
      <SalesApprovalInfoPanel
        v-if="activeTab === 'approval'"
        :order="null"
        :change-groups="changeApprovalGroups"
        :show-order="false"
        intro="按时间查看本变更单「提交 → 审核」过程。通过、驳回都能直接对照意见。"
        change-title="订单变更审批"
        change-empty="还没有订单变更审批记录（提交审核后会出现提交和审核节点）"
      />
      <DetailOperationLogTab
        v-if="activeTab === 'operationLog'"
        :record="changeRecord"
        doc-label="外协订单变更"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import DetailOperationLogTab from '@/components/DetailOperationLogTab.vue'
import DetailSectionCard from '@/components/DetailSectionCard.vue'
import { useFormCreatePage } from '@/composables/useFormCreatePage'
import { ensureDocumentOperationLogs } from '@/utils/documentOperationLog'
import {
  buildOutsourcingPriceChangeApprovalGroups,
  listOutsourcingOrderChangeCompareRows,
  outsourcingPriceChangeStatusColor,
} from '@/utils/outsourcingPriceChange'
import SalesApprovalInfoPanel from '@/views/sales/components/SalesApprovalInfoPanel.vue'
import {
  getOutsourcingPriceChangeById,
  outsourcingPriceChangeState,
} from '@/store/outsourcingPriceChangeStore'
import { getOutsourcingOrderById } from '@/store/outsourcingOrderStore'
import OutsourcingPriceChangeModal from './components/OutsourcingPriceChangeModal.vue'

defineOptions({ name: 'OutsourcingOrderChangeDetailView' })

const route = useRoute()
const { goBack } = useFormCreatePage(() => '/procurement/outsourcing-order-changes')

const changeRecord = computed(() => {
  void outsourcingPriceChangeState.orders
  return getOutsourcingPriceChangeById(route.params.id)
})

const outsourcingOrder = computed(() =>
  getOutsourcingOrderById(changeRecord.value?.outsourcingOrderId),
)

const activeTab = ref('basic')

const diffColumns = [
  { title: '字段', dataIndex: 'label', width: 220 },
  { title: '变更前', dataIndex: 'beforeText' },
  { title: '变更后', dataIndex: 'afterText' },
]

const diffRows = computed(() => listOutsourcingOrderChangeCompareRows(changeRecord.value))

const changeApprovalGroups = computed(() =>
  changeRecord.value ? buildOutsourcingPriceChangeApprovalGroups([changeRecord.value]) : [],
)

const operationLogCount = computed(
  () => ensureDocumentOperationLogs(changeRecord.value, { docLabel: '外协订单变更' }).length,
)
</script>

<style lang="less" scoped>
.order-change-detail-page {
  margin: -12px;
  padding: 12px;
  box-sizing: border-box;
  background: var(--page-bg, #f0f2f5);
  min-height: calc(var(--vh-z, 100vh) - 112px);
}

.detail-sticky-bar {
  position: sticky;
  top: 0;
  z-index: 30;
  margin-bottom: 0;
  background: #fff;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  min-height: 48px;
  padding: 0 16px;
  box-sizing: border-box;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.order-no {
  font-size: 16px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.88);
}

.tab-body {
  min-width: 0;

  :deep(.price-change-body) {
    gap: 8px;
  }

  :deep(.price-change-body > .section-block) {
    margin-bottom: 0;
    background: #fff;
    border: 1px solid #e5e6eb;
    border-radius: 8px;
    padding: 12px 16px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  }

  :deep(.detail-section-card) {
    margin-bottom: 0;
  }
}
</style>
