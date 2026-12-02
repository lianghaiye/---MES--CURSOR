<template>
  <div class="process-doc-page">
    <div class="filter-card">
      <a-form layout="inline" class="horizontal-form" :model="filters">
        <ListFilterBar
          :field-count="visibleFilterCount"
          show-filter-setting
          @search="handleSearch"
          @reset="handleReset"
          @open-filter-setting="openFilterSetting"
        >
          <ListFilterFields :keys="visibleFilterKeys">
            <template #name>
              <a-form-item label="名称">
                <a-input
                  v-model:value="filters.name"
                  allow-clear
                  size="small"
                  placeholder="请输入"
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
    <div class="table-toolbar">
      <a-space :size="4" class="toolbar-icons">
        <TableColumnSettingButton @click="columnDrawerOpen = true" />
      </a-space>
    </div>
    <div class="table-card">
      <a-table
        :columns="displayColumns"
        :data-source="filteredList"
        row-key="id"
        size="small"
        bordered
        :scroll="{ x: tableScrollX }"
        :pagination="{ pageSize: 15, size: 'small' }"
      />
    </div>

    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="columnSettings"
      :default-settings="defaultColumnSettings"
    />
  </div>
</template>

<script>
export default { name: 'ProcessDocView' }
</script>

<script setup>
import { computed, reactive } from 'vue'
import { processDocState, filterProcessDocs } from '@/store/processDocStore'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'

const filters = reactive({ name: '' })

const filterFieldDefs = [{ key: 'name', label: '名称', clearTo: '' }]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('process-doc-filter-v1', filterFieldDefs, { filters })

const applied = reactive({ name: '' })

const baseColumns = [
  { title: '文件编号', dataIndex: 'code', width: 120 },
  { title: '文件名称', dataIndex: 'name', width: 200 },
  { title: '版本', dataIndex: 'version', width: 80 },
  { title: '状态', dataIndex: 'status', width: 90 },
  { title: '上传人', dataIndex: 'uploader', width: 100 },
  { title: '上传时间', dataIndex: 'uploadedAt', width: 160 },
]

const { columnSettings, columnDrawerOpen, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('process-doc-list', baseColumns, { minScrollX: 800 })

const filteredList = computed(() => filterProcessDocs(processDocState.docs, applied))

function handleSearch() {
  applied.name = filters.name
}

function handleReset() {
  filters.name = ''
  applied.name = ''
}
</script>

<style scoped>
.process-doc-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.table-toolbar {
  display: flex;
  justify-content: flex-end;
}
</style>