<template>
  <a-layout-sider
    class="app-sidebar"
    :width="sidebarWidth"
    :collapsed-width="0"
    breakpoint="lg"
    collapsible
    v-model:collapsed="collapsed"
  >
    <a-menu
      v-model:selectedKeys="selectedKeys"
      v-model:openKeys="openKeys"
      mode="inline"
      :items="menuItems"
      @click="onMenuClick"
    />
  </a-layout-sider>
</template>

<script setup>
import { computed, h, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Badge } from 'ant-design-vue'
import { sideMenus, resolveModuleKey, findSideMenuItemByPath } from '@/config/menus'
import { useTabs } from '@/composables/useTabs'
import { useTableDensity } from '@/composables/useTableDensity'
import { useWorkOrderMenuBadges } from '@/composables/useWorkOrderMenuBadges'
import { functionParamState, isPendingPurchaseListEnabled } from '@/store/functionParamStore'

const route = useRoute()
const router = useRouter()
const { openTab, getTabNavigateTo } = useTabs()
const collapsed = ref(false)
const { badges } = useWorkOrderMenuBadges()
const { density } = useTableDensity()
const openKeys = ref([])

/** 侧栏宽度随系统字号加宽，与 --sidebar-width 对齐 */
const SIDEBAR_WIDTH_BY_DENSITY = { small: 160, medium: 172, large: 188 }
const sidebarWidth = computed(
  () => SIDEBAR_WIDTH_BY_DENSITY[density.value] ?? SIDEBAR_WIDTH_BY_DENSITY.small,
)

const moduleKey = computed(() => resolveModuleKey(route.path))

/** 文案可省略，角标不压缩，避免大号时红点被侧栏裁切 */
function renderLabel(item) {
  const count = badges.value[item.path] || 0
  if (count > 0) {
    return h('span', { class: 'menu-label-with-badge' }, [
      h('span', { class: 'menu-label-text' }, item.label),
      h(Badge, {
        count,
        size: 'small',
        overflowCount: 99,
        class: 'menu-badge',
      }),
    ])
  }
  return item.label
}

function mapMenuItem(item) {
  if (item.children?.length) {
    return {
      key: item.key,
      label: item.label,
      children: item.children.map(mapMenuItem),
    }
  }
  return {
    key: item.path,
    label: renderLabel(item),
  }
}

function visibleSideMenus() {
  void functionParamState.params.pendingPurchaseListEnabled
  const menus = sideMenus[moduleKey.value] || []
  return menus.filter((item) => {
    if (item.path === '/procurement/pending-purchase') {
      return isPendingPurchaseListEnabled()
    }
    return true
  })
}

const menuItems = computed(() => visibleSideMenus().map(mapMenuItem))

function flattenMenuPaths(menus) {
  const paths = []
  for (const m of menus) {
    if (m.path) paths.push(m.path)
    if (m.children?.length) paths.push(...flattenMenuPaths(m.children))
  }
  return paths
}

function resolveParentOpenKey(path) {
  const menus = sideMenus[moduleKey.value] || []
  for (const m of menus) {
    if (m.children?.some((c) => path === c.path || path.startsWith(`${c.path}/`))) {
      return m.key
    }
  }
  return null
}

function resolveActiveMenuPath(path) {
  const menus = sideMenus[moduleKey.value] || []
  const allPaths = flattenMenuPaths(menus)
  if (allPaths.includes(path)) return path
  const matched = allPaths.find((p) => path.startsWith(`${p}/`))
  return matched || path
}

const selectedKeys = computed({
  get: () => [resolveActiveMenuPath(route.path)],
  set: () => {},
})

watch(
  () => route.path,
  (path) => {
    const parentKey = resolveParentOpenKey(path)
    if (parentKey && !openKeys.value.includes(parentKey)) {
      openKeys.value = [...openKeys.value, parentKey]
    }
  },
  { immediate: true },
)

function onMenuClick({ key }) {
  if (!key.startsWith('/')) return
  const menuItem = findSideMenuItemByPath(key)
  if (menuItem?.openInBrowserTab) {
    const tabPath = menuItem.browserTabPath || menuItem.path
    window.open(router.resolve(tabPath).href, '_blank')
    return
  }
  openTab(key)
  // 若该 path 曾以带 query 的新建页打开过，切回时走 fullPath
  router.push(getTabNavigateTo(key))
}
</script>

<style lang="less" scoped>
.app-sidebar {
  background: #fff;
  border-right: 1px solid #f0f0f0;
  overflow: auto;

  :deep(.ant-layout-sider-children) {
    display: flex;
    flex-direction: column;
  }

  :deep(.ant-menu) {
    border-inline-end: none;
    flex: 1;
    /* 侧栏与顶栏一级菜单同级：--fs-nav */
    font-size: var(--fs-nav, 16px);
  }

  :deep(.ant-menu-item),
  :deep(.ant-menu-submenu-title) {
    font-size: var(--fs-nav, 16px) !important;
    line-height: var(--lh-nav, 24px) !important;
    /* 行高随 nav，避免大号字塞进 ant 默认 40px 显得挤 */
    height: calc(var(--lh-nav, 24px) + 16px) !important;
    /* 给右侧角标留出内边距，避免贴边被 overflow 裁切 */
    padding-inline-end: 12px !important;
  }

  /* ant 默认 title-content 会 hidden，角标容易被切半边 */
  :deep(.ant-menu-title-content) {
    overflow: visible;
    width: 100%;
  }

  :deep(.menu-label-with-badge) {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    min-width: 0;
  }

  :deep(.menu-label-text) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :deep(.menu-badge) {
    flex-shrink: 0;

    .ant-badge-count {
      min-width: 16px;
      height: var(--lh-tag, 18px);
      line-height: var(--lh-tag, 18px);
      /* 角标略小于菜单，不抢视线 */
      font-size: var(--fs-tag, 12px) !important;
      padding: 0 4px;
      box-shadow: none;
    }
  }
}
</style>
