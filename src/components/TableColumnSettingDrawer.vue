<template>
  <a-drawer
    :open="open"
    :title="title"
    width="520"
    destroy-on-close
    @close="emit('update:open', false)"
  >
    <a-alert v-if="hint" type="info" :message="hint" show-icon class="setting-hint" />
    <a-table
      class="setting-drag-table"
      :columns="displaySettingColumns"
      :data-source="localSettings"
      :custom-row="customRow"
      row-key="key"
      size="small"
      bordered
      :pagination="false"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'hidden'">
          <a-checkbox
            :checked="isFieldShown(record)"
            @update:checked="(checked) => onVisibilityChange(record, checked)"
          />
        </template>
        <template v-else-if="column.key === 'frozen'">
          <a-checkbox v-model:checked="record.frozen" />
        </template>
        <template v-else-if="column.key === 'sort'">
          <span class="drag-handle" title="拖拽排序">
            <HolderOutlined />
          </span>
        </template>
      </template>
    </a-table>
    <template #footer>
      <a-space>
        <a-button @click="resetDefault">恢复默认</a-button>
        <a-button @click="emit('update:open', false)">取消</a-button>
        <a-button type="primary" @click="apply">确定</a-button>
      </a-space>
    </template>
  </a-drawer>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { HolderOutlined } from '@ant-design/icons-vue'
import { useTableRowDragSort } from '@/composables/useTableRowDragSort'

const props = defineProps({
  open: Boolean,
  settings: { type: Array, default: () => [] },
  defaultSettings: { type: Array, default: () => [] },
  title: { type: String, default: '列显隐' },
  hint: { type: String, default: '' },
  maxVisible: { type: Number, default: 0 },
  showFrozen: { type: Boolean, default: true },
  /** hide: 勾选表示隐藏；show: 勾选表示显示（BOM 树字段配置） */
  displayMode: { type: String, default: 'hide' },
})

const emit = defineEmits(['update:open', 'update:settings'])

const localSettings = ref([])
const { customRow } = useTableRowDragSort(localSettings)

const settingColumns = [
  { title: '拖拽', key: 'sort', width: 56, align: 'center' },
  { title: '列名', dataIndex: 'title', width: 140 },
  { title: '隐藏', key: 'hidden', width: 64, align: 'center' },
  { title: '冻结', key: 'frozen', width: 64, align: 'center' },
]

const displaySettingColumns = computed(() => {
  const cols = props.showFrozen ? settingColumns : settingColumns.filter((c) => c.key !== 'frozen')
  if (props.displayMode !== 'show') return cols
  return cols.map((col) => (col.key === 'hidden' ? { ...col, title: '显示' } : col))
})

function countVisible() {
  return localSettings.value.filter((item) => !item.hidden).length
}

function isFieldShown(record) {
  return props.displayMode === 'show' ? !record.hidden : record.hidden
}

function onVisibilityChange(record, checked) {
  const willShow = props.displayMode === 'show' ? checked : !checked
  if (willShow && props.maxVisible > 0 && countVisible() >= props.maxVisible) {
    message.warning(`最多支持显示${props.maxVisible}个字段`)
    return
  }
  record.hidden = !willShow
}

watch(
  () => props.open,
  (visible) => {
    if (visible) {
      localSettings.value = JSON.parse(JSON.stringify(props.settings)).sort(
        (a, b) => a.order - b.order,
      )
    }
  },
)

function resetDefault() {
  localSettings.value = JSON.parse(JSON.stringify(props.defaultSettings))
}

function apply() {
  if (props.maxVisible > 0 && countVisible() > props.maxVisible) {
    message.warning(`最多支持显示${props.maxVisible}个字段`)
    return
  }
  localSettings.value.forEach((c, i) => {
    c.order = i
  })
  emit('update:settings', JSON.parse(JSON.stringify(localSettings.value)))
  emit('update:open', false)
}
</script>

<style scoped>
.setting-hint {
  margin-bottom: 12px;
}

.drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(0, 0, 0, 0.45);
  cursor: grab;
  user-select: none;
}

.drag-handle:active {
  cursor: grabbing;
}

.setting-drag-table :deep(.setting-row-dragging) {
  opacity: 0.55;
}

.setting-drag-table :deep(.setting-row-drag-over) > td {
  background: #e6f4ff !important;
}

.setting-drag-table :deep(tr[draggable='true']) {
  cursor: grab;
}
</style>
