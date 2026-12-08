<template>
  <div class="eq-plan-detail-page">
    <a-spin :spinning="loading">
      <a-empty v-if="!loading && !record" description="方案不存在或已删除" />
      <template v-else-if="record">
        <div class="detail-sticky-bar">
          <div class="page-header">
            <div class="header-left">
              <a-button type="text" size="small" @click="handleBack">
                <ArrowLeftOutlined />
              </a-button>
              <span class="order-no">{{ pageTitle }}</span>
              <a-tag
                :color="
                  record.bizScope === '保养' ? 'purple' : record.bizScope === '巡检' ? 'cyan' : 'blue'
                "
              >
                {{ record.bizScope || '—' }}
              </a-tag>
              <a-tag :color="record.status === '启用' ? 'success' : 'default'">
                {{ record.status || '—' }}
              </a-tag>
            </div>
            <a-space :size="8">
              <a-button type="primary" size="small" @click="handleEdit">编辑</a-button>
              <a-button size="small" @click="handleBack">返回列表</a-button>
            </a-space>
          </div>

          <div v-if="showFillTab" class="detail-tabs-wrap">
            <a-tabs
              v-model:active-key="activeTab"
              class="detail-tabs detail-tabs-pill detail-tabs-pill--nav-only"
            >
              <a-tab-pane key="detail" tab="方案详情" />
              <a-tab-pane key="fill" tab="填写预览" />
            </a-tabs>
          </div>
        </div>

        <div class="tab-body">
          <EquipmentPlanTemplateDetailPanel
            :record="record"
            :active-tab="activeTab"
            :table-scroll-y="560"
          />
        </div>
      </template>
    </a-spin>
  </div>
</template>

<script>
export default { name: 'EquipmentPlanTemplateDetailView' }
</script>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import { findCreatePageByListPath } from '@/config/createPages'
import { openCreateTab } from '@/utils/openCreateTab'
import { useTabs } from '@/composables/useTabs'
import {
  ensureEquipmentPlanTemplateSeed,
  getEquipmentPlanTemplateById,
} from '@/store/equipmentPlanTemplateStore'
import EquipmentPlanTemplateDetailPanel from './components/EquipmentPlanTemplateDetailPanel.vue'

const LIST_PATH = '/equipment/plan-templates'
const route = useRoute()
const router = useRouter()
const { openTab, closeTab } = useTabs()
const createPage = findCreatePageByListPath(LIST_PATH)

const loading = ref(false)
const record = ref(null)
const activeTab = ref('detail')

/** 保养方案无点巡检式「填写预览」 */
const showFillTab = computed(() => record.value?.bizScope !== '保养')

watch(showFillTab, (show) => {
  if (!show && activeTab.value === 'fill') activeTab.value = 'detail'
})

const pageTitle = computed(() => {
  const code = record.value?.code
  if (!code) return '维保方案详情'
  return `方案详情 ${code}`
})

function loadRecord() {
  loading.value = true
  try {
    ensureEquipmentPlanTemplateSeed()
    const id = String(route.params.id || '').trim()
    record.value = id ? getEquipmentPlanTemplateById(id) : null
    activeTab.value = 'detail'
  } finally {
    loading.value = false
  }
}

function handleBack() {
  closeTab?.(route.fullPath)
  router.push(LIST_PATH)
}

function handleEdit() {
  if (!createPage || !record.value?.id) return
  openCreateTab(router, openTab, {
    path: createPage.newPath,
    title: `编辑方案 ${record.value.code || record.value.name || ''}`.trim(),
    query: { id: record.value.id },
  })
}

onMounted(loadRecord)
watch(
  () => route.params.id,
  () => loadRecord(),
)
</script>

<style lang="less" scoped>
.eq-plan-detail-page {
  margin: -12px;
  padding: 12px;
  height: calc(var(--vh-z, 100vh) - 112px);
  max-height: calc(var(--vh-z, 100vh) - 112px);
  min-height: 0;
  background: var(--page-bg, #f0f2f5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;

  :deep(.ant-spin-nested-loading),
  :deep(.ant-spin-container) {
    flex: 1;
    min-height: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
}

.detail-sticky-bar {
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 30;
  background: var(--page-bg, #f0f2f5);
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

.detail-sticky-bar .detail-tabs-wrap {
  flex-shrink: 0;
}

.tab-body {
  flex: 1;
  min-height: 0;
  padding: 8px 12px 16px;
  overflow: auto;
}
</style>
