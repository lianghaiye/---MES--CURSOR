<template>
  <div class="eq-page equipment-plan-template-page">
    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="visibleFilterCount"
          show-filter-setting
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="visibleFilterKeys">
            <template #bizScope>
              <a-form-item label="业务类型">
                <a-select
                  v-model:value="filters.bizScope"
                  allow-clear
                  size="small"
                  placeholder="全部"
                  :options="bizScopeOpts"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #status>
              <a-form-item label="状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  size="small"
                  placeholder="全部"
                  :options="statusOpts"
                  style="width: 100%"
                />
              </a-form-item>
            </template>
            <template #keyword>
              <a-form-item label="关键字">
                <a-input
                  v-model:value="filters.keyword"
                  allow-clear
                  size="small"
                  placeholder="编码/名称"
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
      <a-button type="primary" size="small" @click="handleCreate">
        <PlusOutlined />
        新建方案
      </a-button>
      <a-button type="text" size="small" @click="handleSearch">
        <ReloadOutlined />
      </a-button>
    </div>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="pagedList"
        row-key="id"
        size="small"
        bordered
        :pagination="false"
        :scroll="{ x: 1100 }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ rowIndex(index) }}</template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="record.status === '启用' ? 'success' : 'default'">
              {{ record.status }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'bizScope'">
            <a-tag :color="record.bizScope === '保养' ? 'purple' : 'blue'">
              {{ record.bizScope }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'fieldCount'">
            {{ (record.fields || []).length }}
          </template>
          <template v-else-if="column.key === 'scope'">
            {{ scopeText(record) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="handleToggle(record)">
                {{ record.status === '启用' ? '停用' : '启用' }}
              </a-button>
              <a-button type="link" size="small" @click="handleEdit(record)">编辑</a-button>
              <a-button type="link" size="small" danger @click="handleDelete(record)">删除</a-button>
            </a-space>
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>
      <div class="table-pagination">
        <a-pagination
          v-model:current="pagination.current"
          v-model:page-size="pagination.pageSize"
          :total="filteredList.length"
          size="small"
          show-size-changer
          :show-total="(t) => `共 ${t} 条`"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 设备维保模板列表（业务类型：点检 / 保养，对齐质检模板列表）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Modal, message } from 'ant-design-vue'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useTabs } from '@/composables/useTabs'
import { findCreatePageByListPath } from '@/config/createPages'
import { openCreateTab } from '@/utils/openCreateTab'
import {
  EQUIPMENT_PLAN_SCOPE_TYPE,
  equipmentPlanBizScopeOptions,
  equipmentPlanScopeTypeLabel,
  equipmentPlanTemplateStatusOptions,
} from '@/mock/equipmentPlanTemplate'
import {
  deleteEquipmentPlanTemplate,
  ensureEquipmentPlanTemplateSeed,
  equipmentPlanTemplateState,
  listEquipmentPlanTemplates,
  toggleEquipmentPlanTemplateStatus,
} from '@/store/equipmentPlanTemplateStore'

defineOptions({ name: 'EquipmentPlanTemplateView' })

const route = useRoute()
const router = useRouter()
const { openTab } = useTabs()
const createPage = findCreatePageByListPath('/equipment/plan-templates')

onMounted(() => {
  ensureEquipmentPlanTemplateSeed()
  // 支持从旧菜单带 query.bizScope 进入
  const q = String(route.query.bizScope || '').trim()
  if (q && equipmentPlanBizScopeOptions.includes(q)) {
    filters.bizScope = q
    applied.value = { ...filters }
  }
})

const filters = reactive({
  bizScope: undefined,
  status: undefined,
  keyword: '',
})

const filterFieldDefs = [
  { key: 'bizScope', label: '业务类型', clearTo: undefined },
  { key: 'status', label: '状态', clearTo: undefined },
  { key: 'keyword', label: '关键字', clearTo: '' },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('equipment-plan-template-filter-v1', filterFieldDefs, { filters })

const applied = ref({ ...filters })
const pagination = reactive({ current: 1, pageSize: 10 })

const bizScopeOpts = equipmentPlanBizScopeOptions.map((v) => ({ label: v, value: v }))
const statusOpts = equipmentPlanTemplateStatusOptions.map((v) => ({ label: v, value: v }))

const columns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', width: 80 },
  { title: '业务类型', key: 'bizScope', width: 90 },
  { title: '方案编码', dataIndex: 'code', width: 120 },
  { title: '方案名称', dataIndex: 'name', width: 160, ellipsis: true },
  { title: '适用范围', key: 'scope', width: 200, ellipsis: true },
  { title: '指标数', key: 'fieldCount', width: 80, align: 'center' },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

const filteredList = computed(() => {
  void equipmentPlanTemplateState.templates.length
  return listEquipmentPlanTemplates(applied.value)
})

const pagedList = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredList.value.slice(start, start + pagination.pageSize)
})

function rowIndex(index) {
  return (pagination.current - 1) * pagination.pageSize + index + 1
}

function cell(record, column) {
  const v = record[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

/** 列表展示适用范围 + 适用对象摘要 */
function scopeText(record) {
  const typeLabel = equipmentPlanScopeTypeLabel(record.scopeType)
  if (record.scopeType === EQUIPMENT_PLAN_SCOPE_TYPE.GLOBAL) return typeLabel
  const objs = Array.isArray(record.objects) ? record.objects : []
  const labels = objs.map((o) => o.label || o.value).filter(Boolean)
  if (labels.length) {
    const shown = labels.slice(0, 2).join('、')
    const more = labels.length > 2 ? ` 等${labels.length}项` : ''
    return `${typeLabel}：${shown}${more}`
  }
  if (record.category) return `${typeLabel}：${record.category}`
  return typeLabel
}

function handleSearch() {
  applied.value = { ...filters }
  pagination.current = 1
}

function handleReset() {
  filters.bizScope = undefined
  filters.status = undefined
  filters.keyword = ''
  handleSearch()
}

function handleCreate() {
  if (!createPage) {
    message.warning('未配置新增页')
    return
  }
  const query = {}
  if (filters.bizScope) query.bizScope = filters.bizScope
  openCreateTab(router, openTab, {
    path: createPage.newPath,
    title: createPage.title,
    query,
  })
}

function handleEdit(record) {
  if (!createPage || !record?.id) return
  openCreateTab(router, openTab, {
    path: createPage.newPath,
    title: `编辑方案 ${record.code || record.name || ''}`.trim(),
    query: { id: record.id },
  })
}

function handleToggle(record) {
  const next = record.status === '启用' ? '停用' : '启用'
  Modal.confirm({
    title: '操作确认',
    content: `确定要${next}方案「${record.name}」吗？`,
    onOk: () => {
      const res = toggleEquipmentPlanTemplateStatus(record.id)
      if (!res.ok) {
        message.warning(res.message || '操作失败')
        return
      }
      message.success(`已${next}`)
    },
  })
}

function handleDelete(record) {
  Modal.confirm({
    title: '删除确认',
    content: `确定删除方案「${record.name}」吗？`,
    okType: 'danger',
    onOk: () => {
      const res = deleteEquipmentPlanTemplate(record.id)
      if (!res.ok) {
        message.warning(res.message || '删除失败')
        return
      }
      message.success('已删除')
    },
  })
}
</script>

<style lang="less" scoped>
@import '../equipment-page.less';

.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
