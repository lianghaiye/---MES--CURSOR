<template>
  <a-modal
    :open="open"
    :title="record?.id ? '编辑保养方案' : '新建保养方案'"
    :confirm-loading="saving"
    destroy-on-close
    :width="720"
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
          <a-col :span="8">
            <a-form-item label="编码" name="code">
              <a-input v-model:value="form.code" size="small" allow-clear placeholder="空则自动" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="名称" name="name" required>
              <a-input v-model:value="form.name" size="small" allow-clear />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="适用分类" name="category" required>
              <a-select
                v-model:value="form.category"
                size="small"
                :options="categoryOptions"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="周期(天)" name="cycleDays" required>
              <a-input-number v-model:value="form.cycleDays" size="small" :min="1" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="提前天数" name="leadDays">
              <a-input-number v-model:value="form.leadDays" size="small" :min="0" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="执行角色" name="role">
              <a-input v-model:value="form.role" size="small" allow-clear />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="需停机" name="needStop">
              <a-switch v-model:checked="form.needStop" size="small" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="启用" name="enabled">
              <a-switch v-model:checked="form.enabled" size="small" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="保养项" name="itemIds" required>
              <a-select
                v-model:value="form.itemIds"
                mode="multiple"
                size="small"
                :options="itemOptions"
                placeholder="从保养项库选择"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item" name="remark">
              <a-textarea v-model:value="form.remark" :rows="2" size="small" allow-clear />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </div>
  </a-modal>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  addMaintainPlan,
  equipmentState,
  listCategorySelectOptions,
  updateMaintainPlan,
} from '@/store/equipmentStore'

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
  category: [{ required: true, message: '请选择分类', trigger: 'change' }],
  cycleDays: [{ required: true, message: '请填写周期', trigger: 'change' }],
  itemIds: [{ required: true, type: 'array', min: 1, message: '请选择保养项', trigger: 'change' }],
}

const categoryOptions = computed(() => listCategorySelectOptions())
const itemOptions = computed(() =>
  equipmentState.maintainItems.map((i) => ({
    label: `${i.code} ${i.name}`,
    value: i.id,
  })),
)

function emptyForm() {
  return {
    code: '',
    name: '',
    category: undefined,
    cycleDays: 30,
    leadDays: 3,
    needStop: true,
    role: '',
    itemIds: [],
    enabled: true,
    remark: '',
  }
}

watch(
  () => [props.open, props.record],
  ([open]) => {
    if (!open) return
    Object.assign(form, emptyForm(), props.record ? { ...props.record, itemIds: [...(props.record.itemIds || [])] } : {})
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
      ? updateMaintainPlan(props.record.id, { ...form })
      : addMaintainPlan({ ...form })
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
