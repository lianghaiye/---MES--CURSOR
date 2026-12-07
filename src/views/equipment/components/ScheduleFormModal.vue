<template>
  <a-modal
    :open="open"
    :title="record?.id ? '编辑调度规则' : '新建调度规则'"
    :confirm-loading="saving"
    destroy-on-close
    :width="520"
    :mask-closable="false"
    @ok="handleSave"
    @cancel="emit('update:open', false)"
  >
    <div class="modal-basic-card">
      <div class="section-title">基本信息</div>
      <a-form
        ref="formRef"
        layout="inline"
        class="header-form horizontal-form"
        :model="form"
        :rules="rules"
      >
        <a-row :gutter="[12, 8]" style="width: 100%">
          <a-col :span="24">
            <a-form-item label="规则名称" name="name" required>
              <a-input v-model:value="form.name" size="small" allow-clear />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="类型" name="kind" required>
              <a-select
                v-model:value="form.kind"
                size="small"
                :options="[
                  { label: '点检', value: '点检' },
                  { label: '保养', value: '保养' },
                ]"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="时间点" name="time" required>
              <a-input v-model:value="form.time" size="small" placeholder="如 07:30" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="启用" name="enabled">
              <a-switch v-model:checked="form.enabled" size="small" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item" name="remark">
              <a-textarea
                v-model:value="form.remark"
                :rows="3"
                placeholder="选填"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </div>
  </a-modal>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { addSchedule, updateSchedule } from '@/store/equipmentStore'

const props = defineProps({
  open: { type: Boolean, default: false },
  record: { type: Object, default: null },
})
const emit = defineEmits(['update:open', 'saved'])

const formRef = ref(null)
const saving = ref(false)
const form = reactive(emptyForm())
const rules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  kind: [{ required: true, message: '请选择类型', trigger: 'change' }],
  time: [{ required: true, message: '请填写时间点', trigger: 'blur' }],
}

function emptyForm() {
  return { name: '', kind: '点检', time: '07:30', enabled: true, remark: '' }
}

watch(
  () => [props.open, props.record],
  ([open]) => {
    if (!open) return
    Object.assign(form, emptyForm(), props.record ? { ...props.record } : {})
  },
)

async function handleSave() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    const res = props.record?.id
      ? updateSchedule(props.record.id, { ...form })
      : addSchedule({ ...form })
    if (!res.ok) {
      message.warning(res.message || '保存失败')
      return
    }
    message.success('保存成功')
    emit('update:open', false)
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>
