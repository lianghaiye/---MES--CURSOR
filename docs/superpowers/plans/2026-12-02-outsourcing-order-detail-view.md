# 外协订单列表明细视图 Implementation Plan

> **For agentic workers:** 按任务顺序实现；本计划已由用户要求直接执行。

**Goal:** 外协订单列表对齐采购订单：单据/明细双视图、销售/来源单号蓝链、产品四条件筛选。

**Architecture:** 同页双视图改 `OutsourcingOrderView.vue`；筛选扩 `filterOutsourcingOrders`；蓝链复用 `openSourceOrderLink.js`。

**Tech Stack:** Vue 3 + Ant Design Vue + 前端 Mock

## Global Constraints

- 不改 `OutsourcingDetailView.vue`
- 存储键 `i_doms_outsourcing_order_layout`；明细列键 `outsourcing-order-detail-v1`
- 中文注释；表/字段业务名括号中文（回复时）

## Tasks

- [x] Task 1: `filterOutsourcingOrders` 增加产品四条件
- [x] Task 2: `OutsourcingOrderView.vue` 双视图 + 蓝链 + 筛选 UI + 勾选反推
- [x] Task 3: 知识库 `docs/外协订单.md` + `项目资料.md`
