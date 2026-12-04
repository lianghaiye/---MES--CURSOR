<template>
  <a-modal
    :open="open"
    title="工作中心默认扣减仓库"
    :width="520"
    :mask-closable="false"
    destroy-on-close
    @cancel="handleCancel"
  >
    <a-alert
      type="info"
      show-icon
      style="margin-bottom: 12px"
      message="仅列出机构类型为「车间」的工作中心。按工作中心带出新建扣减单默认仓库；未配置时回退领料单/仓库主数据等旧逻辑。功能参数决定扣线边或扣发料，本表不拆两列。"
    />
    <a-table
      :columns="columns"
      :data-source="draftRows"
      row-key="workCenter"
      size="small"
      :pagination="false"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'warehouse'">
          <a-select
            v-model:value="record.warehouseKey"
            allow-clear
            size="small"
            style="width: 100%"
            placeholder="请选择"
            :options="optionsForRow(record)"
          />
        </template>
      </template>
    </a-table>
    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" :loading="saving" @click="handleOk">保存</a-button>
    </template>
  </a-modal>
</template>

<script setup>
/**
 * 工作中心默认扣减仓库配置弹窗
 * - 一行一工作中心，一列默认扣减仓
 * - 脏关闭二次确认；停用仓须改选或清空后才能保存
 */
import { computed, ref, watch } from 'vue'
import { Modal, message } from 'ant-design-vue'
import {
  listDeductWarehouseRowsForEditor,
  saveWorkCenterDeductWarehouses,
} from '@/store/workCenterDeductWarehouseStore'
import { getWarehouseSelectOptions, warehouseState } from '@/store/warehouseStore'

const props = defineProps({
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['update:open'])

const columns = [
  { title: '工作中心', dataIndex: 'workCenter', key: 'workCenter', width: 140 },
  { title: '默认扣减仓库', key: 'warehouse', width: 280 },
]

const draftRows = ref([])
const snapshot = ref('')
const saving = ref(false)

/** 启用仓库下拉（name|code） */
const warehouseOpts = computed(() => {
  void warehouseState.warehouses
  const fromState = (warehouseState.warehouses || [])
    .filter((w) => w.enabled !== false)
    .map((w) => ({
      label: `${w.name}${w.code ? ` (${w.code})` : ''}`,
      value: `${w.name}|${w.code || ''}`,
    }))
  if (fromState.length) return fromState
  return getWarehouseSelectOptions().map((w) => ({
    label: w.label,
    value: `${w.value}|`,
  }))
})

/** 行级 options：草稿仓已停用时追加灰色「已停用」项便于回显 */
function optionsForRow(record) {
  const base = warehouseOpts.value
  const key = record?.warehouseKey
  if (!key) return base
  if (base.some((o) => o.value === key)) return base
  const name = String(key.split('|')[0] || '').trim()
  return [
    ...base,
    {
      label: `${name || key}（已停用）`,
      value: key,
    },
  ]
}

/** 打开时装载草稿并拍快照做脏检查 */
function loadDraft() {
  draftRows.value = listDeductWarehouseRowsForEditor().map((r) => ({
    workCenter: r.workCenter,
    warehouseKey:
      r.warehouseName || r.warehouseCode
        ? `${r.warehouseName || ''}|${r.warehouseCode || ''}`
        : undefined,
  }))
  snapshot.value = serializeDraft(draftRows.value)
}

function serializeDraft(rows) {
  return JSON.stringify(
    (rows || []).map((r) => ({
      workCenter: r.workCenter,
      warehouseKey: r.warehouseKey || '',
    })),
  )
}

function isDirty() {
  return serializeDraft(draftRows.value) !== snapshot.value
}

function closeModal() {
  emit('update:open', false)
}

/** 取消 / 遮罩关闭：有改动则二次确认 */
function handleCancel() {
  if (!isDirty()) {
    closeModal()
    return
  }
  Modal.confirm({
    title: '内容未保存，确认离开？',
    okText: '离开',
    cancelText: '继续编辑',
    onOk: () => closeModal(),
  })
}

/** 保存：拆 warehouseKey → name/code，交给 store 校验停用仓 */
async function handleOk() {
  saving.value = true
  try {
    const rows = draftRows.value.map((r) => {
      const key = String(r.warehouseKey || '')
      const [warehouseName = '', warehouseCode = ''] = key.split('|')
      return {
        workCenter: r.workCenter,
        warehouseName: warehouseName.trim(),
        warehouseCode: warehouseCode.trim(),
      }
    })
    const res = saveWorkCenterDeductWarehouses(rows)
    if (!res.ok) {
      message.error(res.message || '保存失败')
      return
    }
    message.success('保存成功')
    snapshot.value = serializeDraft(draftRows.value)
    closeModal()
  } finally {
    saving.value = false
  }
}

watch(
  () => props.open,
  (v) => {
    if (v) loadDraft()
  },
)
</script>
