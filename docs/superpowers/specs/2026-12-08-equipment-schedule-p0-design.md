# 设备定时任务（点巡检 + 保养）· P0 设计

日期：2026-12-08  
状态：已实现  
范围：前端 Mock（`i-doms-web`）；统一调度中心；无新后端接口

## 1. 背景与目标

点巡检与保养都需要定时生成任务/工单。行业惯例：**方案定检什么、适用谁；调度定何时、可选再收窄设备**。

P0：统一调度页；规则选 **类型 + 完整频次 + 时刻 + 可选设备**；方案按类型自动匹配（`equipmentPlanMatchesDevice`）；同类型多方案启用冲突迁自质检。  
**不自动到点执行**（Mock 靠「立即执行」）。

## 2. 决策摘要

| 项 | 约定 |
|---|---|
| 入口 | 统一「定时任务」，不拆三套页 |
| 规则字段 | `kind` + `freq` + `time` + 频次附属字段 + 生效期 + `deviceIds[]`（可空）+ `enabled` |
| 频次 | `daily` / `weekly`（`weekdays[]`）/ `monthly`（`monthDays[]` 可多选）/ `interval`（`intervalDays`） |
| 生效期 | `startDate` / `endDate` 可空 |
| 方案 | **不**在调度上手选；该 `kind` 下全部**启用**方案参与匹配 |
| `deviceIds` 空 | 全部设备各自匹配该类型启用方案 |
| `deviceIds` 非空 | 仅在所选设备中匹配方案（求交收窄） |
| 生成分流 | 点检任务 / 巡检任务 / 保养工单 |
| 执行 | 手动「立即执行」；非计划日二次确认；无 setTimeout 自动跑 |
| 非生产日 | `calendarPolicy`：`skip` / `postpone`（默认顺延至下一生产日）；假日用日历标休息日 |
| 派工 | 必填：人员（`assigneeName`）或班组（`groupId`，默认执行人=班组长）；生成写入任务 `executor`/`groupName` |
| 多方案冲突 | 启用维保方案时检测，对齐质检（替换/跳过） |

## 3. 维保方案冲突（迁自质检）

复用 `findEnabledScopeConflicts` / `applyQcTemplateConflictResolution` / `QcTemplateConflictModal`：

- 比较范围：同 `bizScope`（点检/巡检/保养）+ 同 `scopeType`
- 全局：同类型仅允许一个启用全局方案
- 单设备 / 分类：同一对象不可被两个已启用方案占用
- 启用时冲突 → 弹窗逐行「自动替换 / 跳过冲突」

列表启停：`enableEquipmentPlanTemplate` / `disableEquipmentPlanTemplate`。

## 4. 调度规则模型

| 字段 | 含义 |
|---|---|
| `freq` / `time` / `weekdays` / `monthDay` / `intervalDays` | 完整执行计划 |
| `startDate` / `endDate` | 生效期 |
| `deviceIds` | 可选设备 id；空=全部设备匹配模板 |
| （废弃）`templateIds` | 已移除；归一化时忽略 |

## 5. 验收

1. 调度可选设备；空则按启用模板适用范围生成。  
2. 选设备后立即执行只生成这些设备上匹配到的任务/工单。  
3. 同类型两套模板对同一设备/分类启用时弹出冲突框。  
4. 点检/巡检/保养分流正确。  
5. 可配置每天/每周/每月/每N天 + 生效期；列表展示执行计划文案。

## 6. 修订记录

| 日期 | 变更 |
|---|---|
| 2026-12-08 | P0：先绑模板 |
| 2026-12-08 | 改为选设备 + 模板自动匹配；迁质检冲突校验 |
| 2026-12-08 | 补全频次与生效期；仍不自动到点执行 |
| 2026-12-08 | 非生产日 skip/postpone；假日=休息日 |
| 2026-12-08 | 调度必填派工人员/班组 |
