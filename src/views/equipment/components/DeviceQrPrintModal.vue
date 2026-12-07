<template>
  <a-modal
    :open="open"
    title="打印设备二维码"
    :width="480"
    destroy-on-close
    :mask-closable="false"
    @cancel="handleClose"
  >
    <a-form layout="vertical" class="qr-print-form">
      <a-form-item label="已选设备">
        <div class="selected-summary">共 {{ items.length }} 台</div>
        <div class="selected-list">
          <div v-for="item in items.slice(0, 8)" :key="item.id || item.code" class="selected-row">
            <span class="code">{{ item.code }}</span>
            <span class="name">{{ item.name || '—' }}</span>
          </div>
          <div v-if="items.length > 8" class="selected-more">… 还有 {{ items.length - 8 }} 台</div>
        </div>
      </a-form-item>
      <a-form-item label="每台打印份数">
        <a-input-number v-model:value="copies" :min="1" :max="99" style="width: 120px" />
      </a-form-item>
      <a-form-item label="一行标签数">
        <a-radio-group v-model:value="perRow" button-style="solid" size="small">
          <a-radio-button v-for="n in perRowOptions" :key="n" :value="n">{{ n }} 个</a-radio-button>
        </a-radio-group>
      </a-form-item>
      <div class="hint">二维码为设备深链接（一物一码），可贴标后用扫码演示/小程序识别。</div>
    </a-form>
    <template #footer>
      <a-button @click="handleClose">取消</a-button>
      <a-button type="primary" @click="handlePreview">预览并打印</a-button>
    </template>
  </a-modal>
</template>

<script setup>
/**
 * 设备二维码打印选项弹窗（对齐产品「打印标签」）
 */
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  DEFAULT_DEVICE_QR_PER_ROW,
  DEVICE_QR_PER_ROW_OPTIONS,
  openDeviceQrPrintPreview,
} from '@/utils/deviceQrPrintPreview'

const props = defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:open'])

const router = useRouter()
const copies = ref(1)
const perRow = ref(DEFAULT_DEVICE_QR_PER_ROW)
const perRowOptions = DEVICE_QR_PER_ROW_OPTIONS

watch(
  () => props.open,
  (v) => {
    if (v) {
      copies.value = 1
      perRow.value = DEFAULT_DEVICE_QR_PER_ROW
    }
  },
)

function handleClose() {
  emit('update:open', false)
}

function handlePreview() {
  const result = openDeviceQrPrintPreview(router, props.items, {
    copies: copies.value,
    perRow: perRow.value,
  })
  if (result?.ok) handleClose()
}
</script>

<style lang="less" scoped>
.qr-print-form {
  .selected-summary {
    margin-bottom: 8px;
    color: rgba(0, 0, 0, 0.65);
  }

  .selected-list {
    max-height: 180px;
    overflow: auto;
    padding: 8px 10px;
    background: #fafafa;
    border: 1px solid #f0f0f0;
    border-radius: 6px;
  }

  .selected-row {
    display: flex;
    gap: 8px;
    font-size: 13px;
    line-height: 22px;

    .code {
      flex-shrink: 0;
      font-weight: 600;
      color: rgba(0, 0, 0, 0.88);
    }

    .name {
      min-width: 0;
      color: rgba(0, 0, 0, 0.65);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .selected-more {
    margin-top: 4px;
    color: rgba(0, 0, 0, 0.45);
    font-size: 12px;
  }

  .hint {
    margin-top: 4px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }
}
</style>
