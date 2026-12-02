# 外协/采购订单变更扩展 Implementation Plan

> **For agentic workers:** 按任务顺序改；每任务自测后再进下一任务。设计真源：`docs/superpowers/specs/2026-12-02-outsourcing-purchase-order-change-design.md`

**Goal:** 外协变更管理菜单闭环；采购/外协变更支持混改（数量、行交期、整单供应商；外协另含工序）。

**Architecture:** 方案 A — 扩 `purchasePriceChange*` / `outsourcingPriceChange*`，复制采购变更四页为外协变更四页。

**Tech Stack:** Vue3 + Ant Design Vue + localStorage Mock

## Tasks

1. 扩展 `purchasePriceChange.js` + `purchasePriceChangeStore.js`（供应商/数量/交期校验与回写）
2. 扩展 `PurchasePriceChangeModal.vue` 与采购变更 Create/Edit/Approve 展示
3. 扩展 `outsourcingPriceChange.js` + store（草稿态 + 工序/数量/交期/供应商）
4. 扩展 `OutsourcingPriceChangeModal.vue`
5. 新建外协变更四页 + menus/router
6. 订单列表/详情对齐；知识库与项目资料
