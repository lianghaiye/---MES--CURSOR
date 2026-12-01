/**
 * 生产计划标签颜色映射（主从视图卡片 + 列表视图表格共用）
 * 按标签文字中的关键词决定 a-tag 颜色，避免两处各写一份判断逻辑。
 *
 * @param {string} tag 标签文字，如「逾期」「已完成」「部分下达」「库存补货」
 * @returns {string} antd Tag 颜色：error / success / warning / default
 */
export function planTagColor(tag) {
  // 逾期优先级最高：即使同时带「完成」字样也按逾期红色提示
  if (tag.includes('逾期')) return 'error'
  if (tag.includes('完成')) return 'success'
  // 部分下达、生产中类标签需要关注，用橙色
  if (tag.includes('部分') || tag.includes('生产')) return 'warning'
  return 'default'
}

/**
 * 生产计划工作项（对应销售明细行）状态颜色，与详情「工作项」表的状态标签一致：
 * 进行中=蓝、设计中=橙、其余（待下达/已终止等）=默认灰
 *
 * @param {string} status 工作项状态
 * @returns {string} antd Tag 颜色
 */
export function planWorkItemStatusColor(status) {
  if (status === '进行中') return 'processing'
  if (status === '设计中') return 'orange'
  return 'default'
}
