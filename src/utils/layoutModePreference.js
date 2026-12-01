/**
 * 列表/主从等双视图页面的「默认视图」持久化工具。
 *
 * 约定：
 * - 用户点击视图切换按钮时只切换当前页面视图，不改默认设置；
 * - 用户点击设置图标并选择「默认视图」时写入 `${storageKey}:default`；
 * - 页面初始化时优先读显式设置的默认视图，其次兼容旧版直接写在 `storageKey` 的值，最后回落 fallback。
 */

/** 生成默认视图在 localStorage 中的存储键 */
export function getDefaultLayoutStorageKey(storageKey) {
  return `${storageKey}:default`
}

/**
 * 读取某页面配置的默认视图（用于页面初始化及设置弹窗回显）。
 *
 * @param {string} storageKey 页面视图存储键，如 'i_doms_plan_layout'
 * @param {string[]} [validValues=['split', 'table']] 允许的视图值列表
 * @param {string} [fallback='split'] 未设置或值非法时的兜底视图
 * @returns {string} 默认视图值
 */
export function getDefaultLayoutMode(
  storageKey,
  validValues = ['split', 'table'],
  fallback = 'split',
) {
  if (!storageKey || typeof localStorage === 'undefined') return fallback
  // 1. 优先读显式设置的默认视图
  const explicit = localStorage.getItem(getDefaultLayoutStorageKey(storageKey))
  if (explicit && validValues.includes(explicit)) return explicit
  // 2. 兼容旧版本直接存在 storageKey 下的值
  const legacy = localStorage.getItem(storageKey)
  if (legacy && validValues.includes(legacy)) return legacy
  return fallback
}

/**
 * 保存某页面的默认视图偏好。
 *
 * @param {string} storageKey 页面视图存储键
 * @param {string} mode 设为默认的视图值
 */
export function setDefaultLayoutMode(storageKey, mode) {
  if (!storageKey || typeof localStorage === 'undefined') return
  localStorage.setItem(getDefaultLayoutStorageKey(storageKey), mode)
}
