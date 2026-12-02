<template>
  <div class="customer-type-page">
    <div class="filter-card">
      <a-form layout="inline" :model="filters" class="filter-form horizontal-form">
        <ListFilterBar
          :field-count="visibleFilterCount"
          show-filter-setting
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="visibleFilterKeys">
            <template #name>
              <a-form-item label="类型名称">
                <a-input v-model:value="filters.name" allow-clear size="small" placeholder="请输入" />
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
      <a-button type="primary" size="small" @click="openCreate">
        <PlusOutlined />
        新增客户类型
      </a-button>
    </div>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="filteredList"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 10, size: 'small', showSizeChanger: true }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'actions'">
            <a @click="openEdit(record)">编辑</a>
          </template>
        </template>
      </a-table>
    </div>

    <CustomerTypeFormModal v-model:open="modalOpen" :record="editRecord" @saved="handleSearch" />
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { customerTypeState } from '@/store/customerTypeStore'
import CustomerTypeFormModal from './components/CustomerTypeFormModal.vue'

const filters = reactive({ name: '' })

/** 客户类型列表搜索条件元数据 */
const filterFieldDefs = [
  { key: 'name', label: '类型名称', defaultVisible: true, clearTo: '' },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('customer-type-list-filter-v1', filterFieldDefs, { filters })

const applied = reactive({ name: '' })
const modalOpen = ref(false)
const editRecord = ref(null)

const columns = [
  { title: '编码', dataIndex: 'code', width: 120 },
  { title: '类型名称', dataIndex: 'name', width: 180 },
  { title: '创建人', dataIndex: 'creator', width: 100 },
  { title: '更新时间', dataIndex: 'updatedAt', width: 160 },
  { title: '操作', key: 'actions', width: 80 },
]

const filteredList = computed(() => {
  void customerTypeState.types
  const kw = applied.name.trim()
  return customerTypeState.types.filter((item) => !kw || item.name.includes(kw))
})

function handleSearch() {
  applied.name = filters.name.trim()
}

function handleReset() {
  filters.name = ''
  applied.name = ''
}

function openCreate() {
  editRecord.value = null
  modalOpen.value = true
}

function openEdit(record) {
  editRecord.value = record
  modalOpen.value = true
}
</script>

<style scoped>
.customer-type-page {
  .filter-card,
  .table-card {
    background: #fff;
    border-radius: 4px;
    padding: 12px;
    margin-bottom: 8px;
  }
  .toolbar-row {
    margin-bottom: 8px;
  }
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
</style>
