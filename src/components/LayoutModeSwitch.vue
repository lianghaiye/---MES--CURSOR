<template>
  <!-- 视图切换按钮组 + 默认视图设置图标（共用组件，所有双视图页面统一使用） -->
  <div class="layout-mode-switch-wrap">
    <a-radio-group
      :value="modelValue"
      button-style="solid"
      class="layout-mode-switch"
      @change="onModeChange"
    >
      <a-radio-button v-for="opt in options" :key="opt.value" :value="opt.value">
        {{ opt.label }}
      </a-radio-button>
    </a-radio-group>

    <a-popover
      v-model:open="popoverOpen"
      trigger="click"
      placement="bottomRight"
      overlay-class-name="layout-default-popover"
    >
      <template #title>
        <span class="popover-title">默认视图设置</span>
      </template>
      <template #content>
        <div class="default-setting-content">
          <div class="setting-desc">下次进入本页时默认展示：</div>
          <a-radio-group
            :value="defaultMode"
            class="default-radio-group"
            @change="onDefaultChange"
          >
            <a-radio v-for="opt in options" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </a-radio>
          </a-radio-group>
        </div>
      </template>
      <!-- 图钉图标：与「列显隐」齿轮区分，避免工具栏两枚 Setting 混淆 -->
      <a-tooltip title="设置默认视图">
        <a-button type="text" size="small" class="layout-setting-btn" aria-label="设置默认视图">
          <PushpinOutlined />
        </a-button>
      </a-tooltip>
    </a-popover>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { PushpinOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import { getDefaultLayoutMode, setDefaultLayoutMode } from '@/utils/layoutModePreference'

/**
 * Props：
 * - modelValue：当前展示的视图值（支持 v-model）
 * - storageKey：当前页面用于持久化默认视图的 localStorage 键名
 * - options：两种视图选项，默认「主从视图 / 列表视图」
 * - defaultFallback：未设置默认视图时的兜底值，默认取 options 第一项
 */
const props = defineProps({
  modelValue: {
    type: String,
    required: true,
  },
  storageKey: {
    type: String,
    required: true,
  },
  options: {
    type: Array,
    default: () => [
      { value: 'split', label: '主从视图' },
      { value: 'table', label: '列表视图' },
    ],
  },
  defaultFallback: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue', 'change'])

const popoverOpen = ref(false)
const validValues = computed(() => props.options.map((o) => o.value))
const fallbackValue = computed(() => props.defaultFallback || props.options[0]?.value || 'split')

/** 当前已保存的默认视图（打开弹窗时回显） */
const defaultMode = ref(
  getDefaultLayoutMode(props.storageKey, validValues.value, fallbackValue.value),
)

// 每次打开设置浮层时重新读取，确保多处实例（如主从/列表两套工具栏）状态同步
watch(popoverOpen, (open) => {
  if (open) {
    defaultMode.value = getDefaultLayoutMode(
      props.storageKey,
      validValues.value,
      fallbackValue.value,
    )
  }
})

/** 切换当前展示视图（临时切换，不覆盖用户设置的默认视图） */
function onModeChange(e) {
  const mode = e?.target?.value
  if (!mode || mode === props.modelValue) return
  emit('update:modelValue', mode)
  emit('change', mode)
}

/** 修改默认展示视图并持久化 */
function onDefaultChange(e) {
  const mode = e?.target?.value
  if (!mode) return
  defaultMode.value = mode
  setDefaultLayoutMode(props.storageKey, mode)
  const hit = props.options.find((o) => o.value === mode)
  message.success(`已将默认视图设为「${hit?.label || mode}」`)
  popoverOpen.value = false
}
</script>

<style lang="less" scoped>
.layout-mode-switch-wrap {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

/* 设置图标按钮：紧凑小号，视觉上弱于视图主按钮，避免抢焦点 */
.layout-setting-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  color: rgba(0, 0, 0, 0.55);

  &:hover {
    color: #1677ff;
  }
}

.popover-title {
  font-size: 13px;
  font-weight: 600;
}

.default-setting-content {
  min-width: 170px;
}

.setting-desc {
  margin-bottom: 8px;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.55);
}

.default-radio-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
