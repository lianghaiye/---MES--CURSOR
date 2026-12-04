<template>
  <a-modal
    :open="open"
    :title="isEdit ? '编辑工作中心' : '新增工作中心'"
    :width="720"
    :mask-closable="false"
    destroy-on-close
    @cancel="handleCancel"
  >
    <div class="modal-basic-card">
      <div class="section-title">基本信息</div>
      <a-form ref="formRef" layout="inline" class="horizontal-form" :model="form" :rules="rules">
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="8">
            <a-form-item label="编码" name="code" required>
              <a-input v-model:value="form.code" size="small" placeholder="如 WC-ACID-01" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="名称" name="name" required>
              <a-input v-model:value="form.name" size="small" placeholder="如 酸浸一线" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="机构类型" name="orgType" required>
              <a-select
                v-model:value="form.orgType"
                size="small"
                placeholder="请选择"
                :options="orgTypeOpts"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="上级机构" name="parentId">
              <a-select
                v-model:value="form.parentId"
                allow-clear
                size="small"
                placeholder="不选则为顶级"
                :options="parentOpts"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="负责人" name="managerName">
              <a-input v-model:value="form.managerName" size="small" placeholder="选填" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="状态">
              <a-switch
                v-model:checked="form.enabled"
                checked-children="启用"
                un-checked-children="禁用"
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item" name="remark">
              <a-textarea v-model:value="form.remark" :rows="2" size="small" placeholder="选填" />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </div>
    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" :loading="saving" @click="handleOk">保存</a-button>
    </template>
  </a-modal>
</template>

<script setup>
/**
 * 工作中心新增 / 编辑弹窗（横向表单 + 基本信息白底卡）
 */
import { computed, reactive, ref, watch } from 'vue'
import { Modal, message } from 'ant-design-vue'
import {
  WORK_CENTER_ORG_TYPES,
  addWorkCenter,
  getWorkCenterParentOptions,
  updateWorkCenter,
} from '@/store/workCenterStore'

const props = defineProps({
  open: { type: Boolean, default: false },
  /** 编辑时传入记录；新增为 null */
  record: { type: Object, default: null },
})
const emit = defineEmits(['update:open', 'saved'])

const formRef = ref(null)
const saving = ref(false)
const snapshot = ref('')

const isEdit = computed(() => !!props.record?.id)
const orgTypeOpts = WORK_CENTER_ORG_TYPES

const form = reactive({
  code: '',
  name: '',
  orgType: '车间',
  parentId: undefined,
  managerName: '',
  enabled: true,
  remark: '',
})

const rules = {
  code: [{ required: true, message: '请输入编码' }],
  name: [{ required: true, message: '请输入名称' }],
  orgType: [{ required: true, message: '请选择机构类型' }],
}

/** 上级下拉：编辑时排除自身及子孙 */
const parentOpts = computed(() => getWorkCenterParentOptions(props.record?.id))

function resetForm() {
  const r = props.record
  form.code = r?.code || ''
  form.name = r?.name || ''
  form.orgType = r?.orgType || '车间'
  form.parentId = r?.parentId || undefined
  form.managerName = r?.managerName || ''
  form.enabled = r ? r.enabled !== false : true
  form.remark = r?.remark || ''
  snapshot.value = serialize()
}

function serialize() {
  return JSON.stringify({
    code: form.code,
    name: form.name,
    orgType: form.orgType,
    parentId: form.parentId || '',
    managerName: form.managerName,
    enabled: form.enabled,
    remark: form.remark,
  })
}

function isDirty() {
  return serialize() !== snapshot.value
}

function closeModal() {
  emit('update:open', false)
}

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

async function handleOk() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    const payload = {
      code: form.code,
      name: form.name,
      orgType: form.orgType,
      parentId: form.parentId || '',
      managerName: form.managerName,
      enabled: form.enabled,
      remark: form.remark,
    }
    const res = isEdit.value ? updateWorkCenter(props.record.id, payload) : addWorkCenter(payload)
    if (!res.ok) {
      message.error(res.message || '保存失败')
      return
    }
    message.success('保存成功')
    snapshot.value = serialize()
    emit('saved', res.record)
    closeModal()
  } finally {
    saving.value = false
  }
}

watch(
  () => props.open,
  (v) => {
    if (v) {
      resetForm()
      formRef.value?.clearValidate?.()
    }
  },
)
</script>

<style lang="less" scoped>
.section-title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}
</style>
