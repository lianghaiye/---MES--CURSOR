<template>
  <div class="eq-page">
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
            <template #status>
              <a-form-item label="状态">
                <a-select
                  v-model:value="filters.status"
                  allow-clear
                  size="small"
                  placeholder="全部"
                  style="width: 100%"
                  :options="statusOpts"
                />
              </a-form-item>
            </template>
            <template #code>
              <a-form-item label="备件编码">
                <a-input
                  v-model:value="filters.code"
                  allow-clear
                  size="small"
                  placeholder="模糊"
                />
              </a-form-item>
            </template>
            <template #name>
              <a-form-item label="备件名称">
                <a-input
                  v-model:value="filters.name"
                  allow-clear
                  size="small"
                  placeholder="模糊"
                />
              </a-form-item>
            </template>
            <template #spec>
              <a-form-item label="规格型号">
                <a-input
                  v-model:value="filters.spec"
                  allow-clear
                  size="small"
                  placeholder="模糊"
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
      <a-space>
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增备件
        </a-button>
      </a-space>
      <TableColumnSettingButton @click="columnDrawerOpen = true" />
    </div>

    <div class="table-card">
      <a-table
        :columns="displayColumns"
        :data-source="list"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 20, size: 'small', showTotal: (t) => `共 ${t} 条` }"
        :scroll="{ x: tableScrollX }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="record.status === '启用' ? 'success' : 'default'">
              {{ record.status || '—' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'safeQty'">
            {{ record.safeQty != null && record.safeQty !== '' ? record.safeQty : '—' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="openEdit(record)">编辑</a-button>
              <a-button type="link" size="small" @click="handleToggle(record)">
                {{ record.status === '启用' ? '停用' : '启用' }}
              </a-button>
            </a-space>
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>
    </div>

    <EquipmentSparePartFormModal
      v-model:open="modalOpen"
      :record="editRecord"
      @saved="tick++"
    />
    <TableColumnSettingDrawer
      v-model:open="columnDrawerOpen"
      v-model:settings="columnSettings"
      :default-settings="defaultColumnSettings"
    />
  </div>
</template>

<script>
export default { name: 'EquipmentSparePartView' }
</script>

<script setup>
/**
 * 设备备件台账列表
 */
import { computed, reactive, ref } from 'vue'
import { Modal, message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import ListFilterBar from '@/components/ListFilterBar.vue'
import ListFilterFields from '@/components/ListFilterFields.vue'
import ListFilterSettingModal from '@/components/ListFilterSettingModal.vue'
import TableColumnSettingButton from '@/components/TableColumnSettingButton.vue'
import TableColumnSettingDrawer from '@/components/TableColumnSettingDrawer.vue'
import { useListFilterSettings } from '@/composables/useListFilterSettings'
import { useTableColumnSettings } from '@/composables/useTableColumnSettings'
import {
  equipmentSparePartState,
  listEquipmentSpareParts,
  setEquipmentSparePartStatus,
} from '@/store/equipmentSparePartStore'
import EquipmentSparePartFormModal from './components/EquipmentSparePartFormModal.vue'

const filters = reactive({ status: undefined, code: '', name: '', spec: '' })
const statusOpts = [
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' },
]

const filterFieldDefs = [
  { key: 'status', label: '状态', defaultVisible: true, clearTo: undefined },
  { key: 'code', label: '备件编码', defaultVisible: true, clearTo: '' },
  { key: 'name', label: '备件名称', defaultVisible: true, clearTo: '' },
  { key: 'spec', label: '规格型号', defaultVisible: true, clearTo: '' },
]

const {
  filterSettings,
  filterSettingOpen,
  defaultFilterSettings,
  visibleFilterKeys,
  visibleFilterCount,
  applyFilterSettings,
  openFilterSetting,
} = useListFilterSettings('equipment-spare-part-list-filter-v2', filterFieldDefs, { filters })

const applied = ref({ ...filters })
const tick = ref(0)
const modalOpen = ref(false)
const editRecord = ref(null)

const baseColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center', fixed: 'left' },
  { title: '状态', key: 'status', width: 80, fixed: 'left' },
  { title: '备件编码', dataIndex: 'code', width: 110 },
  { title: '备件名称', dataIndex: 'name', width: 140 },
  { title: '规格型号', dataIndex: 'spec', width: 120, ellipsis: true },
  { title: '单位', dataIndex: 'unit', width: 72 },
  { title: '安全库存', key: 'safeQty', width: 96, align: 'right' },
  { title: '备注', dataIndex: 'remark', ellipsis: true },
  { title: '操作', key: 'action', width: 120, fixed: 'right' },
]

const { columnSettings, columnDrawerOpen, displayColumns, tableScrollX, defaultColumnSettings } =
  useTableColumnSettings('equipment-spare-part-cols-v1', baseColumns, { minScrollX: 960 })

const list = computed(() => {
  void tick.value
  void equipmentSparePartState.parts.length
  return listEquipmentSpareParts(applied.value)
})

function cell(record, column) {
  const v = record[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

function handleSearch() {
  applied.value = { ...filters }
}

function handleReset() {
  filters.status = undefined
  filters.code = ''
  filters.name = ''
  filters.spec = ''
  handleSearch()
}

function openCreate() {
  editRecord.value = null
  modalOpen.value = true
}

function openEdit(record) {
  editRecord.value = { ...record }
  modalOpen.value = true
}

function handleToggle(record) {
  const next = record.status === '启用' ? '停用' : '启用'
  const isDisable = next === '停用'
  Modal.confirm({
    title: isDisable ? '确认停用该备件？' : '确认启用该备件？',
    content: `${record.code} ${record.name}`,
    okText: isDisable ? '停用' : '启用',
    okType: isDisable ? 'danger' : 'primary',
    onOk() {
      const res = setEquipmentSparePartStatus(record.id, next)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success(isDisable ? '已停用' : '已启用')
      tick.value += 1
    },
  })
}
</script>

<style lang="less" scoped>
@import '../equipment-page.less';
</style>
