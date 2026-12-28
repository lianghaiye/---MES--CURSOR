<template>
  <a-modal
    :open="open"
    title="请选择人员"
    width="1080px"
    :mask-closable="false"
    destroy-on-close
    class="select-person-modal"
    @cancel="handleCancel"
  >
    <a-form layout="inline" class="search-form">
      <a-form-item label="姓名">
        <a-input
          v-model:value="search.name"
          size="small"
          allow-clear
          placeholder="请输入 姓名"
          @press-enter="handleSearch"
        />
      </a-form-item>
      <a-form-item label="员工编号">
        <a-input
          v-model:value="search.employeeNo"
          size="small"
          allow-clear
          placeholder="请输入 员工编号"
          @press-enter="handleSearch"
        />
      </a-form-item>
      <a-form-item label="工作中心">
        <a-select
          v-model:value="search.workCenter"
          size="small"
          allow-clear
          show-search
          option-filter-prop="label"
          placeholder="请选择 工作中心"
          :options="workCenterOpts"
          style="width: 148px"
        />
      </a-form-item>
      <a-form-item label="岗位">
        <a-select
          v-model:value="search.position"
          size="small"
          allow-clear
          show-search
          option-filter-prop="label"
          placeholder="请选择 岗位"
          :options="positionOpts"
          style="width: 148px"
        />
      </a-form-item>
      <a-form-item class="search-actions">
        <a-button type="primary" size="small" @click="handleSearch">
          <SearchOutlined />
          搜索
        </a-button>
      </a-form-item>
    </a-form>

    <div class="picker-body">
      <div class="table-panel">
        <a-table
          :row-selection="rowSelection"
          :columns="columns"
          :data-source="filteredList"
          :custom-row="customRow"
          row-key="id"
          size="small"
          bordered
          :pagination="{ pageSize: 8, size: 'small' }"
          :scroll="{ x: 760, y: 360 }"
        />
      </div>

      <div class="selected-panel">
        <div class="selected-head">
          <span class="selected-title">已选 {{ selectedRows.length }} 项</span>
          <a-button
            v-if="selectedRows.length"
            type="link"
            size="small"
            class="clear-btn"
            @click="clearSelection"
          >
            清空
          </a-button>
        </div>
        <div v-if="selectedRows.length" class="selected-list">
          <div v-for="item in selectedRows" :key="item.id" class="selected-item">
            <div class="selected-item-main">
              <span class="selected-code">{{ item.employeeNo || '—' }}</span>
              <span class="selected-name" :title="item.name">{{ item.name }}</span>
            </div>
            <a-button type="text" size="small" class="remove-btn" @click="removeSelected(item.id)">
              <CloseOutlined />
            </a-button>
          </div>
        </div>
        <a-empty v-else :image="false" description="请从左侧选择" class="selected-empty" />
      </div>
    </div>

    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" @click="handleConfirm">确定</a-button>
    </template>
  </a-modal>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { SearchOutlined, CloseOutlined } from '@ant-design/icons-vue'
import { mockEmployees } from '@/mock/workOrderMaster'
import { resolveEmployeeProfile } from '@/utils/employeeProfileResolver'

const props = defineProps({
  open: { type: Boolean, default: false },
  selected: { type: Array, default: () => [] },
  multiple: { type: Boolean, default: true },
})

const emit = defineEmits(['update:open', 'confirm'])

const search = reactive({ name: '', employeeNo: '', workCenter: undefined, position: undefined })
const appliedSearch = reactive({ name: '', employeeNo: '', workCenter: '', position: '' })
const selectedRowKeys = ref([])
const selectedRows = ref([])

const columns = [
  { title: '姓名', dataIndex: 'name', width: 120 },
  {
    title: '员工编号',
    dataIndex: 'employeeNo',
    width: 120,
    customRender: ({ text }) => text || '—',
  },
  { title: '工作中心', dataIndex: 'workCenter', width: 140, ellipsis: true },
  { title: '岗位', dataIndex: 'position', ellipsis: true },
]

const employeeRows = computed(() =>
  mockEmployees.map((emp) => {
    const profile = resolveEmployeeProfile(emp.name)
    return {
      ...emp,
      workCenter: profile.workCenter || '—',
      position: profile.positions || '—',
    }
  }),
)

function splitProfileValues(text) {
  return String(text || '')
    .split('、')
    .map((s) => s.trim())
    .filter((s) => s && s !== '—')
}

function uniqueSelectOptions(rows, key) {
  const values = []
  rows.forEach((row) => {
    splitProfileValues(row[key]).forEach((val) => {
      if (!values.includes(val)) values.push(val)
    })
  })
  return values.map((val) => ({ label: val, value: val }))
}

const workCenterOpts = computed(() => uniqueSelectOptions(employeeRows.value, 'workCenter'))
const positionOpts = computed(() => uniqueSelectOptions(employeeRows.value, 'position'))

const filteredList = computed(() =>
  employeeRows.value.filter((emp) => {
    if (appliedSearch.name && !emp.name.includes(appliedSearch.name)) return false
    if (appliedSearch.employeeNo && !(emp.employeeNo || '').includes(appliedSearch.employeeNo)) {
      return false
    }
    if (
      appliedSearch.workCenter &&
      !splitProfileValues(emp.workCenter).includes(appliedSearch.workCenter)
    ) {
      return false
    }
    if (
      appliedSearch.position &&
      !splitProfileValues(emp.position).includes(appliedSearch.position)
    ) {
      return false
    }
    return true
  }),
)

function applySingle(record) {
  if (!record) {
    selectedRowKeys.value = []
    selectedRows.value = []
    return
  }
  selectedRowKeys.value = [record.id]
  selectedRows.value = [record]
}

const rowSelection = computed(() => ({
  type: props.multiple ? 'checkbox' : 'radio',
  selectedRowKeys: selectedRowKeys.value,
  preserveSelectedRowKeys: true,
  onChange: (keys, rows) => {
    if (!props.multiple) {
      const key = keys[keys.length - 1]
      const row = rows.find((r) => r.id === key) || employeeRows.value.find((r) => r.id === key)
      applySingle(row)
      return
    }
    selectedRowKeys.value = keys
    const map = new Map(selectedRows.value.map((r) => [r.id, r]))
    rows.forEach((r) => map.set(r.id, r))
    selectedRows.value = keys
      .map((key) => map.get(key) || employeeRows.value.find((r) => r.id === key))
      .filter(Boolean)
  },
}))

function toggleRow(record) {
  const key = record.id
  if (!props.multiple) {
    applySingle(selectedRowKeys.value[0] === key ? null : record)
    return
  }
  const idx = selectedRowKeys.value.indexOf(key)
  if (idx >= 0) {
    selectedRowKeys.value = selectedRowKeys.value.filter((k) => k !== key)
    selectedRows.value = selectedRows.value.filter((r) => r.id !== key)
  } else {
    selectedRowKeys.value = [...selectedRowKeys.value, key]
    selectedRows.value = [...selectedRows.value, record]
  }
}

function customRow(record) {
  return {
    style: { cursor: 'pointer' },
    onClick: (e) => {
      const target = e.target
      if (
        target?.closest?.('.ant-checkbox-wrapper') ||
        target?.closest?.('.ant-checkbox') ||
        target?.closest?.('.ant-radio-wrapper') ||
        target?.closest?.('.ant-radio') ||
        target?.closest?.('input')
      ) {
        return
      }
      toggleRow(record)
    },
  }
}

watch(
  () => props.open,
  (val) => {
    if (!val) return
    const names = props.selected || []
    const rows = employeeRows.value.filter((e) => names.includes(e.name))
    selectedRowKeys.value = rows.map((r) => r.id)
    selectedRows.value = rows
    search.name = ''
    search.employeeNo = ''
    search.workCenter = undefined
    search.position = undefined
    appliedSearch.name = ''
    appliedSearch.employeeNo = ''
    appliedSearch.workCenter = ''
    appliedSearch.position = ''
  },
)

function handleSearch() {
  appliedSearch.name = search.name
  appliedSearch.employeeNo = search.employeeNo
  appliedSearch.workCenter = search.workCenter || ''
  appliedSearch.position = search.position || ''
}

function removeSelected(id) {
  selectedRowKeys.value = selectedRowKeys.value.filter((k) => k !== id)
  selectedRows.value = selectedRows.value.filter((r) => r.id !== id)
}

function clearSelection() {
  selectedRowKeys.value = []
  selectedRows.value = []
}

function handleCancel() {
  emit('update:open', false)
}

function handleConfirm() {
  emit(
    'confirm',
    selectedRows.value.map((r) => r.name),
  )
  emit('update:open', false)
}
</script>

<style lang="less" scoped>
.search-form {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 12px;

  :deep(.ant-form-item) {
    margin-inline-end: 0;
    margin-bottom: 0;
    flex: 0 0 auto;
  }

  :deep(.ant-form-item-row) {
    flex-wrap: nowrap;
    align-items: center;
  }

  :deep(.ant-input),
  :deep(.ant-input-affix-wrapper) {
    width: 140px;
  }

}

.picker-body {
  display: flex;
  gap: 12px;
  height: 420px;
  max-height: calc(86vh - 220px);
  min-height: 360px;
}

.table-panel {
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.selected-panel {
  width: 240px;
  flex-shrink: 0;
  height: 100%;
  min-height: 0;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  background: #fafafa;
  overflow: hidden;
}

.selected-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
  flex-shrink: 0;
}

.selected-title {
  font-weight: 600;
  font-size: 13px;
  color: #333;
}

.clear-btn {
  padding: 0;
  height: auto;
}

.selected-list {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 8px;
}

.selected-item {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding: 6px 8px;
  margin-bottom: 6px;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
}

.selected-item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.selected-code {
  font-size: 12px;
  color: #1677ff;
  font-weight: 500;
}

.selected-name {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.65);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove-btn {
  flex-shrink: 0;
  color: rgba(0, 0, 0, 0.45);

  &:hover {
    color: #ff4d4f;
  }
}

.selected-empty {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
}
</style>
