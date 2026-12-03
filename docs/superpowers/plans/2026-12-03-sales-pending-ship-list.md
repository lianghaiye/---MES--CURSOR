# 待发货列表 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 销售模块新增「待发货列表」：四统计卡 + 一张类型区分表（订单待发 / 发货待出）。

**Architecture:** `salesPendingShip.js` 从销售订单 + 出库单聚合行；`PendingShipListView.vue` 只读列表；菜单挂在销售明细与发货管理之间。

**Tech Stack:** Vue 3 + Ant Design Vue；复用 `calcSalesLineAvailableQty`、`PENDING_OUTBOUND_STATUSES`、`useListFilterSettings`、`useTableColumnSettings`。

**Spec:** `docs/superpowers/specs/2026-12-03-sales-pending-ship-list-design.md`

---

### Task 1: utils + 页面 + 路由菜单 + 知识库

**Files:**
- Create `src/utils/salesPendingShip.js`
- Create `src/views/sales/PendingShipListView.vue`
- Modify `src/config/menus.js`, `src/router/index.js`
- Create `docs/待发货列表.md`；更新 `项目资料.md`、设计稿状态

**Steps:** 实现展平/筛选/统计 → 页面 → 菜单路由 → 知识库。本地打开 `/sales/pending-ship` 验收四卡与两类行。
