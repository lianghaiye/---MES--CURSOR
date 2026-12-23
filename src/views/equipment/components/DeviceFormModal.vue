<template>
  <a-modal
    :open="open"
    :title="modalTitle"
    :confirm-loading="saving"
    destroy-on-close
    :width="hideAuxSection ? 720 : '90vw'"
    :style="hideAuxSection ? undefined : { maxWidth: '1200px' }"
    :mask-closable="false"
    @ok="handleSave"
    @cancel="emit('update:open', false)"
  >
    <div class="modal-basic-card">
      <div class="section-title">基本信息</div>
      <a-form
        ref="formRef"
        :model="form"
        :rules="rules"
        layout="inline"
        class="header-form horizontal-form"
      >
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="设备编码" name="code">
              <a-input
                v-model:value="form.code"
                allow-clear
                size="small"
                placeholder="空则自动生成"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="设备名称" name="name" required>
              <a-input
                v-model:value="form.name"
                allow-clear
                size="small"
                placeholder="请输入设备名称"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="设备类别" name="category" required>
              <a-select
                v-model:value="form.category"
                size="small"
                :options="categoryOptions"
                placeholder="请选择"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="设备序列号" name="serialNo">
              <a-input
                v-model:value="form.serialNo"
                allow-clear
                size="small"
                placeholder="选填，厂家序列号"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="规格型号" name="model">
              <a-input v-model:value="form.model" allow-clear size="small" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="所属工作中心" name="workshop">
              <a-select
                v-model:value="form.workshop"
                allow-clear
                show-search
                size="small"
                placeholder="请选择所属工作中心"
                :options="workCenterOpts"
                option-filter-prop="label"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="安装位置" name="location">
              <a-input
                v-model:value="form.location"
                allow-clear
                size="small"
                placeholder="如：A区-01"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="设备状态" name="status" required>
              <a-select
                v-model:value="form.status"
                size="small"
                :options="EQUIPMENT_STATUS_OPTIONS"
                placeholder="请选择"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="责任人" name="responsible">
              <a-input v-model:value="form.responsible" allow-clear size="small" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="生产厂家" name="manufacturer">
              <a-input
                v-model:value="form.manufacturer"
                allow-clear
                size="small"
                placeholder="选填"
              />
            </a-form-item>
          </a-col>
          <a-col :span="hideAuxSection ? 12 : 8">
            <a-form-item label="投用日期" name="installDate">
              <a-date-picker
                v-model:value="installDateValue"
                value-format="YYYY-MM-DD"
                size="small"
                style="width: 100%"
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" name="remark" class="remark-item">
              <a-textarea
                v-model:value="form.remark"
                :rows="2"
                size="small"
                allow-clear
                placeholder="选填"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </div>

    <div v-if="!hideAuxSection" class="aux-section">
      <div class="aux-head">
        <span class="section-title">辅助设备 ({{ auxRows.length }})</span>
        <a-space :size="8">
          <a-button size="small" @click="pickerOpen = true">添加辅助设备</a-button>
          <a-button type="primary" size="small" ghost @click="createAuxOpen = true">
            新增辅助设备
          </a-button>
        </a-space>
      </div>
      <a-table
        :columns="auxColumns"
        :data-source="auxRows"
        row-key="rowKey"
        size="small"
        bordered
        :pagination="false"
        :locale="{ emptyText: '暂无辅助设备' }"
        :scroll="{ x: 860 }"
      >
        <template #bodyCell="{ column, record: row, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.dataIndex === 'code'">
            {{ row.pending && !String(row.payload?.code || '').trim() ? '保存后生成' : cell(row, column) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="statusColor(row.status)">{{ row.status || '—' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'source'">
            <a-tag v-if="row.pending" color="processing">待随主设备保存</a-tag>
            <span v-else>台账已有</span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button type="link" size="small" @click="removeAux(row)">移除</a-button>
          </template>
          <template v-else>
            {{ cell(row, column) }}
          </template>
        </template>
      </a-table>
    </div>

    <SelectEquipmentDeviceModal
      v-model:open="pickerOpen"
      title="选择辅助设备"
      :selected-ids="selectedExistingAuxIds"
      :exclude-ids="pickerExcludeIds"
      @confirm="onPickAux"
    />
    <DeviceFormModal
      v-if="!hideAuxSection"
      v-model:open="createAuxOpen"
      hide-aux-section
      title-override="新增辅助设备"
      defer-save
      @draft="onAuxDraft"
    />
  </a-modal>
</template>

<script>
export default { name: 'DeviceFormModal' }
</script>

<script setup>
/**
 * 设备台账新增/编辑弹窗
 * 主设备可挂辅助设备：从台账选择，或当场新建（保存主设备时一并进台账）
 */
import { computed, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { EQUIPMENT_STATUS, EQUIPMENT_STATUS_OPTIONS } from '@/mock/equipmentSeed'
import {
  addDevice,
  getDeviceById,
  listCategorySelectOptions,
  updateDevice,
} from '@/store/equipmentStore'
import { getWorkCenterSelectOptions } from '@/store/workCenterStore'
import SelectEquipmentDeviceModal from './SelectEquipmentDeviceModal.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  record: { type: Object, default: null },
  hideAuxSection: { type: Boolean, default: false },
  titleOverride: { type: String, default: '' },
  /** 作为辅助设备草稿：不立刻写台账，回传表单内容 */
  deferSave: { type: Boolean, default: false },
})
const emit = defineEmits(['update:open', 'saved', 'draft'])

const formRef = ref(null)
const saving = ref(false)
const form = reactive(emptyForm())
const auxRows = ref([])
const pickerOpen = ref(false)
const createAuxOpen = ref(false)
let draftSeq = 1

const categoryOptions = computed(() => listCategorySelectOptions())
const workCenterOpts = computed(() => getWorkCenterSelectOptions())
const modalTitle = computed(() => {
  if (props.titleOverride) return props.titleOverride
  return props.record?.id ? '编辑设备' : '新增设备'
})

const installDateValue = computed({
  get: () => form.installDate || undefined,
  set: (v) => {
    form.installDate = v || ''
  },
})

const rules = {
  name: [{ required: true, message: '请输入设备名称', trigger: 'blur' }],
  category: [{ required: true, message: '请选择设备类别', trigger: 'change' }],
  status: [{ required: true, message: '请选择设备状态', trigger: 'change' }],
}

const auxColumns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '设备编码', dataIndex: 'code', width: 130 },
  { title: '设备名称', dataIndex: 'name', ellipsis: true },
  { title: '设备类别', dataIndex: 'category', width: 110 },
  { title: '规格型号', dataIndex: 'model', width: 110 },
  { title: '状态', key: 'status', width: 88 },
  { title: '来源', key: 'source', width: 130 },
  { title: '操作', key: 'action', width: 72, align: 'right' },
]

const selectedExistingAuxIds = computed(() =>
  auxRows.value.filter((r) => !r.pending && r.id).map((r) => r.id),
)

const pickerExcludeIds = computed(() => {
  const ids = [...selectedExistingAuxIds.value]
  if (props.record?.id) ids.push(props.record.id)
  return ids
})

function emptyForm() {
  return {
    code: '',
    name: '',
    category: '机加工设备',
    serialNo: '',
    model: '',
    workshop: '',
    location: '',
    status: EQUIPMENT_STATUS.IN_USE,
    responsible: '',
    manufacturer: '',
    installDate: '',
    remark: '',
  }
}

function toAuxRow(device, pending = false) {
  return {
    rowKey: pending ? device.draftId : device.id,
    id: pending ? '' : device.id,
    draftId: device.draftId || '',
    pending,
    code: device.code || '',
    name: device.name || '',
    category: device.category || '',
    model: device.model || '',
    status: device.status || '',
    payload: pending ? { ...device } : null,
  }
}

function loadAuxRows(record) {
  const ids = Array.isArray(record?.auxDeviceIds) ? record.auxDeviceIds : []
  auxRows.value = ids
    .map((id) => getDeviceById(id))
    .filter(Boolean)
    .map((d) => toAuxRow(d, false))
}

watch(
  () => [props.open, props.record],
  ([open]) => {
    if (!open) return
    const r = props.record
    Object.assign(form, emptyForm(), r ? { ...r } : {})
    auxRows.value = []
    if (!props.hideAuxSection) loadAuxRows(r)
  },
)

function cell(row, column) {
  const v = row[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

function statusColor(status) {
  if (status === EQUIPMENT_STATUS.IN_USE) return 'success'
  if (status === EQUIPMENT_STATUS.REPAIRING) return 'error'
  if (status === EQUIPMENT_STATUS.FAULT) return 'magenta'
  if (status === EQUIPMENT_STATUS.IDLE) return 'warning'
  return 'default'
}

function onPickAux(_ids, rows) {
  const picked = Array.isArray(rows) ? rows : []
  const keepPending = auxRows.value.filter((r) => r.pending)
  const existing = picked
    .filter((d) => d?.id && d.id !== props.record?.id)
    .map((d) => toAuxRow(d, false))
  auxRows.value = [...existing, ...keepPending]
}

function onAuxDraft(payload) {
  const code = String(payload.code || '').trim()
  if (code) {
    const dup = auxRows.value.some((r) => String(r.payload?.code || r.code || '').trim() === code)
    if (dup) {
      message.warning(`设备编码「${code}」已在辅助设备列表中`)
      return
    }
  }
  const draftId = `draft-aux-${draftSeq++}`
  auxRows.value = [...auxRows.value, toAuxRow({ ...payload, draftId }, true)]
}

function removeAux(row) {
  auxRows.value = auxRows.value.filter((r) => r.rowKey !== row.rowKey)
}

function collectAuxIdsAfterCreate() {
  const ids = []
  for (const row of auxRows.value) {
    if (!row.pending) {
      if (row.id) ids.push(row.id)
      continue
    }
    const payload = { ...(row.payload || {}), auxDeviceIds: [] }
    delete payload.draftId
    const res = addDevice(payload)
    if (!res.ok) return { ok: false, message: res.message || '辅助设备保存失败' }
    ids.push(res.device.id)
  }
  return { ok: true, ids }
}

async function handleSave() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  const payload = {
    ...form,
    serialNo: (form.serialNo || '').trim(),
    inspPlanId: '',
    mainPlanId: '',
  }
  if (props.deferSave) {
    emit('draft', payload)
    emit('update:open', false)
    return
  }
  saving.value = true
  try {
    let auxDeviceIds = []
    if (!props.hideAuxSection) {
      const created = collectAuxIdsAfterCreate()
      if (!created.ok) {
        message.warning(created.message)
        return
      }
      auxDeviceIds = created.ids
    }
    const res = props.record?.id
      ? updateDevice(props.record.id, { ...payload, auxDeviceIds })
      : addDevice({ ...payload, auxDeviceIds })
    if (!res.ok) {
      message.warning(res.message || '保存失败')
      return
    }
    message.success('保存成功')
    emit('update:open', false)
    emit('saved', res.device)
  } finally {
    saving.value = false
  }
}
</script>

<style lang="less" scoped>
.section-title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}

.aux-section {
  margin-top: 16px;
}

.aux-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  .section-title {
    margin-bottom: 0;
  }
}
</style>
