<template>
  <a-modal
    :open="open"
    :title="record?.id ? '编辑备件' : '新增备件'"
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
        <a-row :gutter="[12, 12]" style="width: 100%">
          <a-col :span="12">
            <a-form-item label="备件编码" name="code">
              <a-input
                v-model:value="form.code"
                size="small"
                allow-clear
                placeholder="空则自动生成"
                :disabled="!!record?.id"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="备件名称" name="name" required>
              <a-input
                v-model:value="form.name"
                size="small"
                allow-clear
                placeholder="请输入"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="规格型号" name="spec">
              <a-input
                v-model:value="form.spec"
                size="small"
                allow-clear
                placeholder="选填"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="单位" name="unit" required>
              <a-input
                v-model:value="form.unit"
                size="small"
                allow-clear
                placeholder="如：个"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="安全库存" name="safeQty">
              <a-input-number
                v-model:value="form.safeQty"
                size="small"
                :min="0"
                style="width: 100%"
                placeholder="仅展示"
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" class="remark-item" name="remark">
              <a-textarea
                v-model:value="form.remark"
                :rows="2"
                size="small"
                allow-clear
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

<script>
export default { name: 'EquipmentSparePartFormModal' }
</script>

<script setup>
/**
 * 备件新增/编辑弹窗（中档 520）
 */
import { reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  addEquipmentSparePart,
  updateEquipmentSparePart,
} from '@/store/equipmentSparePartStore'

const props = defineProps({
  open: { type: Boolean, default: false },
  record: { type: Object, default: null },
})
const emit = defineEmits(['update:open', 'saved'])

const formRef = ref(null)
const saving = ref(false)
const form = reactive({
  code: '',
  name: '',
  spec: '',
  unit: '个',
  safeQty: null,
  remark: '',
})

const rules = {
  name: [{ required: true, message: '请输入备件名称', trigger: 'blur' }],
  unit: [{ required: true, message: '请输入单位', trigger: 'blur' }],
}

watch(
  () => [props.open, props.record],
  ([open]) => {
    if (!open) return
    if (props.record?.id) {
      Object.assign(form, {
        code: props.record.code || '',
        name: props.record.name || '',
        spec: props.record.spec || '',
        unit: props.record.unit || '个',
        safeQty: props.record.safeQty != null ? Number(props.record.safeQty) : null,
        remark: props.record.remark || '',
      })
    } else {
      Object.assign(form, {
        code: '',
        name: '',
        spec: '',
        unit: '个',
        safeQty: null,
        remark: '',
      })
    }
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
    const payload = {
      code: form.code,
      name: form.name,
      spec: form.spec,
      unit: form.unit,
      safeQty: form.safeQty,
      remark: form.remark,
    }
    const res = props.record?.id
      ? updateEquipmentSparePart(props.record.id, payload)
      : addEquipmentSparePart(payload)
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
