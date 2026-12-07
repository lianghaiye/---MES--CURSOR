import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

/**
 * 左右分栏拖拽调宽（宽度可持久化到 localStorage）
 * @param {{
 *   storageKey?: string
 *   defaultWidth?: number
 *   minWidth?: number
 *   maxWidth?: number
 * }} [options]
 */
export function usePanelResize(options = {}) {
  const storageKey = options.storageKey || ''
  const minWidth = options.minWidth ?? 180
  const maxWidth = options.maxWidth ?? 420
  const defaultWidth = options.defaultWidth ?? 240

  function clamp(n) {
    return Math.min(maxWidth, Math.max(minWidth, n))
  }

  function readWidth() {
    if (!storageKey) return defaultWidth
    try {
      const raw = Number(localStorage.getItem(storageKey))
      if (Number.isFinite(raw)) return clamp(raw)
    } catch {
      /* ignore */
    }
    return defaultWidth
  }

  const panelWidth = ref(readWidth())
  const panelStyle = computed(() => ({
    width: `${panelWidth.value}px`,
    flexBasis: `${panelWidth.value}px`,
  }))

  let resizing = false
  let resizeStartX = 0
  let resizeStartWidth = 0

  function onResizeMouseDown(e) {
    resizing = true
    resizeStartX = e.clientX
    resizeStartWidth = panelWidth.value
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  function onResizeMouseMove(e) {
    if (!resizing) return
    panelWidth.value = clamp(resizeStartWidth + (e.clientX - resizeStartX))
  }

  function onResizeMouseUp() {
    if (!resizing) return
    resizing = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }

  if (storageKey) {
    watch(panelWidth, (value) => {
      try {
        localStorage.setItem(storageKey, String(value))
      } catch {
        /* ignore */
      }
    })
  }

  onMounted(() => {
    document.addEventListener('mousemove', onResizeMouseMove)
    document.addEventListener('mouseup', onResizeMouseUp)
  })

  onUnmounted(() => {
    document.removeEventListener('mousemove', onResizeMouseMove)
    document.removeEventListener('mouseup', onResizeMouseUp)
  })

  return {
    panelWidth,
    panelStyle,
    onResizeMouseDown,
    minWidth,
    maxWidth,
  }
}
