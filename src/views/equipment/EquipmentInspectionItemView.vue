<template>
  <div class="eq-page">
    <div class="filter-card">
      <a-form layout="inline" class="filter-form horizontal-form">
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :xs="24" :sm="12" :md="8">
            <a-form-item label="关键字">
              <a-input
                v-model:value="filters.keyword"
                allow-clear
                size="small"
                placeholder="编码/名称/部位"
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-space>
              <a-button type="primary" size="small" @click="handleSearch">查询</a-button>
              <a-button size="small" @click="handleReset">清空</a-button>
            </a-space>
          </a-col>
        </a-row>
      </a-form>
    </div>

    <div class="toolbar-row">
      <a-space>
        <a-button type="primary" size="small" @click="openCreate">
          <PlusOutlined />
          新增点检项
        </a-button>
        <a-button size="small" @click="importOpen = true">导入</a-button>
      </a-space>
    </div>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="list"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 10, size: 'small', showTotal: (t) => `共 ${t} 条` }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'checkType'">
            <a-tag>{{ record.checkType }}</a-tag>
          </template>
          <template v-else-if="column.key === 'refCount'">
            {{ refCount(record.id) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="openEdit(record)">编辑</a-button>
              <a-button type="link" size="small" danger @click="handleDelete(record)">删除</a-button>
            </a-space>
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>
    </div>

    <InspectionItemFormModal v-model:open="modalOpen" :record="editRecord" @saved="tick++" />
    <EquipmentImportModal v-model:open="importOpen" kind="inspItems" @imported="tick++" />
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { Modal, message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import {
  deleteInspectionItem,
  equipmentState,
  listInspectionItems,
} from '@/store/equipmentStore'
import InspectionItemFormModal from './components/InspectionItemFormModal.vue'
import EquipmentImportModal from './components/EquipmentImportModal.vue'

const filters = reactive({ keyword: '' })
const applied = ref({ ...filters })
const tick = ref(0)
const modalOpen = ref(false)
const editRecord = ref(null)
const importOpen = ref(false)

const columns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '编码', dataIndex: 'code', width: 100 },
  { title: '点检项', dataIndex: 'name', width: 140 },
  { title: '部位', dataIndex: 'part', width: 100 },
  { title: '方法', dataIndex: 'method', width: 90 },
  { title: '录入方式', key: 'checkType', width: 90 },
  { title: '判定标准', dataIndex: 'standard', ellipsis: true },
  { title: '引用方案', key: 'refCount', width: 90, align: 'center' },
  { title: '操作', key: 'action', width: 120 },
]

const list = computed(() => {
  void tick.value
  void equipmentState.inspectionItems.length
  return listInspectionItems(applied.value)
})

function refCount(id) {
  return equipmentState.standards.filter((s) => (s.itemIds || []).includes(id)).length
}

function cell(record, column) {
  const v = record[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

function handleSearch() {
  applied.value = { ...filters }
}
function handleReset() {
  filters.keyword = ''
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
function handleDelete(record) {
  Modal.confirm({
    title: '确认删除该点检项？',
    content: `${record.code} ${record.name}`,
    okText: '删除',
    okType: 'danger',
    onOk() {
      const res = deleteInspectionItem(record.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已删除')
      tick.value += 1
    },
  })
}
</script>

<style lang="less" scoped>
@import './equipment-page.less';
</style>
