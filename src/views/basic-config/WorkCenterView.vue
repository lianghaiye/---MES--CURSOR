<template>
  <div class="work-center-page list-page">
    <div class="filter-card">
      <a-form :model="filters" layout="inline" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="3"
          search-text="查询"
          reset-text="重置"
          @search="handleSearch"
          @reset="handleReset"
        >
          <a-form-item label="关键词">
            <a-input
              v-model:value="filters.keyword"
              allow-clear
              size="small"
              placeholder="编号/名称"
              @press-enter="handleSearch"
            />
          </a-form-item>
          <a-form-item label="机构类型">
            <a-select
              v-model:value="filters.orgType"
              allow-clear
              size="small"
              placeholder="全部"
              :options="orgTypeOpts"
              style="min-width: 120px"
            />
          </a-form-item>
          <a-form-item label="状态">
            <a-select
              v-model:value="filters.status"
              allow-clear
              size="small"
              placeholder="全部"
              :options="statusOpts"
              style="min-width: 100px"
            />
          </a-form-item>
        </ListFilterBar>
      </a-form>
    </div>

    <div class="toolbar-row">
      <a-space wrap :size="8">
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增工作中心
        </a-button>
      </a-space>
      <span class="toolbar-hint">支持公司→工厂→部门→车间等层级；班组挂靠到车间类节点</span>
    </div>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="pagedList"
        row-key="id"
        size="middle"
        :pagination="false"
        :scroll="{ x: 1100 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'code'">
            <a class="link-code" @click="openEdit(record)">{{ record.code }}</a>
          </template>
          <template v-else-if="column.key === 'parent'">
            {{ getWorkCenterParentName(record) }}
          </template>
          <template v-else-if="column.key === 'groupCount'">
            {{ countAttachedGroups(record.name, employeeGroupState.groups) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="record.enabled !== false ? 'success' : 'default'">
              {{ record.enabled !== false ? '启用' : '禁用' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'remark'">
            {{ record.remark || '—' }}
          </template>
          <template v-else-if="column.key === 'managerName'">
            {{ record.managerName || '—' }}
          </template>
          <template v-else-if="column.key === 'actions'">
            <a-space :size="8">
              <a @click="openEdit(record)">编辑</a>
              <a class="danger-link" @click="handleDelete(record)">删除</a>
            </a-space>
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
          :page-size-options="['10', '20', '50']"
          :show-total="(t) => `共 ${t} 条`"
        />
      </div>
    </div>

    <WorkCenterFormModal v-model:open="modalOpen" :record="editRecord" @saved="onSaved" />
  </div>
</template>

<script>
export default { name: 'WorkCenterView' }
</script>

<script setup>
/**
 * 基础配置 · 工作中心列表（组织机构层级）
 */
import { computed, reactive, ref } from 'vue'
import { Modal, message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import WorkCenterFormModal from './components/WorkCenterFormModal.vue'
import {
  WORK_CENTER_ORG_TYPES,
  workCenterState,
  getWorkCenterParentName,
  countAttachedGroups,
  removeWorkCenter,
} from '@/store/workCenterStore'
import { employeeGroupState } from '@/store/employeeGroupStore'

const filters = reactive({
  keyword: '',
  orgType: undefined,
  status: undefined,
})
const applied = reactive({
  keyword: '',
  orgType: undefined,
  status: undefined,
})

const orgTypeOpts = WORK_CENTER_ORG_TYPES
const statusOpts = [
  { label: '启用', value: 'enabled' },
  { label: '禁用', value: 'disabled' },
]

const pagination = reactive({ current: 1, pageSize: 20 })
const modalOpen = ref(false)
const editRecord = ref(null)

const columns = [
  { title: '编码', key: 'code', dataIndex: 'code', width: 130, ellipsis: true },
  { title: '名称', key: 'name', dataIndex: 'name', width: 140, ellipsis: true },
  { title: '机构类型', key: 'orgType', dataIndex: 'orgType', width: 100 },
  { title: '上级机构', key: 'parent', width: 140, ellipsis: true },
  { title: '负责人', key: 'managerName', width: 100, ellipsis: true },
  { title: '挂靠班组', key: 'groupCount', width: 90, align: 'right' },
  { title: '状态', key: 'status', width: 80 },
  { title: '备注', key: 'remark', width: 160, ellipsis: true },
  { title: '更新', key: 'updatedAt', dataIndex: 'updatedAt', width: 110 },
  { title: '操作', key: 'actions', width: 110, fixed: 'right' },
]

const filteredList = computed(() => {
  void workCenterState.list
  void employeeGroupState.groups
  const kw = String(applied.keyword || '')
    .trim()
    .toLowerCase()
  return workCenterState.list.filter((r) => {
    if (kw) {
      const hit =
        String(r.code || '')
          .toLowerCase()
          .includes(kw) ||
        String(r.name || '')
          .toLowerCase()
          .includes(kw)
      if (!hit) return false
    }
    if (applied.orgType && r.orgType !== applied.orgType) return false
    if (applied.status === 'enabled' && r.enabled === false) return false
    if (applied.status === 'disabled' && r.enabled !== false) return false
    return true
  })
})

const pagedList = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredList.value.slice(start, start + pagination.pageSize)
})

function handleSearch() {
  applied.keyword = filters.keyword
  applied.orgType = filters.orgType
  applied.status = filters.status
  pagination.current = 1
}

function handleReset() {
  filters.keyword = ''
  filters.orgType = undefined
  filters.status = undefined
  handleSearch()
}

function openCreate() {
  editRecord.value = null
  modalOpen.value = true
}

function openEdit(record) {
  editRecord.value = record
  modalOpen.value = true
}

function onSaved() {
  // 列表依赖 reactive store，无需手动刷新
}

function handleDelete(record) {
  const groups = countAttachedGroups(record.name, employeeGroupState.groups)
  if (groups > 0) {
    message.warning('已有挂靠班组，无法删除')
    return
  }
  Modal.confirm({
    title: '确认删除该工作中心？',
    content: `${record.code} ${record.name}`,
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk() {
      const res = removeWorkCenter(record.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已删除')
    },
  })
}
</script>

<style lang="less" scoped>
.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.toolbar-hint {
  font-size: 12px;
  color: #8c8c8c;
}

.link-code {
  color: #1677ff;
  cursor: pointer;
}

.danger-link {
  color: #ff4d4f;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 8px 0 0;
}
</style>
