# 采购变更管理（管理壳对齐销售订单变更）

日期：2026-03-02  
范围：前端 Mock；变更内容仍用现有采购价格变更规则，不扩销售级抬头/数量变更。

## 背景与目标

销售侧有独立「订单变更管理」列表（发起 / 审核页）。采购侧已有嵌入采购订单的 `PurchasePriceChangeModal` + `purchasePriceChangeStore`（调价、取消行、待审阻断），缺独立管理菜单与列表壳。

目标：**管理壳对齐销售**；业务规则保持采购现有范围。

## 方案

对标销售：菜单 + 三路由 + 列表页 + 发起/审核薄壳；Modal 增加 `pageMode`；Store 补全量查询。

## 功能设计

### 1. 菜单

- 模块：`procurement`
- 位置：`采购订单` 之后
- key：`purchase-order-changes`
- label：`采购变更管理`
- path：`/procurement/order-changes`
- `routeTitles` / 动态标题同步

### 2. 路由

| path | name | 组件 |
|---|---|---|
| `procurement/order-changes` | `procurement-order-changes` | `PurchaseOrderChangeView.vue` |
| `procurement/order-changes/new` | `procurement-order-changes-new` | `PurchaseOrderChangeCreateView.vue` |
| `procurement/order-changes/:id/approve` | `procurement-order-change-approve` | `PurchaseOrderChangeApproveView.vue` |

`meta.listPath = '/procurement/order-changes'`（发起/审核回列表）。

### 3. 列表页（对标 `SalesOrderChangeView`）

筛选：状态、变更单号、供应商、采购单号、发起人、发起时间。  
工具栏：发起变更、审核（待审可审）。  
列：状态 Tag、变更单号、采购单号（蓝链进 PO 详情）、供应商、变更原因、发起人/时间、审核人/时间、操作（审核 / 查看类）。

### 4. 发起 / 审核薄壳

- Create：打开 `PurchasePriceChangeModal` `page-mode`，可选采购订单后填变更。
- Approve：按 id 加载变更单 + 关联 PO，Modal 审核态。
- 成功后关 Tab / 回列表（对齐销售薄壳行为）。

### 5. Modal 扩展

`PurchasePriceChangeModal` 增加与销售类似的：

- `pageMode` / `listPath`
- 列表发起时可选择采购订单（可申请状态：进行中 / 已完成；无其它待审变更）

变更字段范围**不变**：行单价、取消行。

### 6. Store / Utils

- `listAllPurchasePriceChanges()`
- `getPurchasePriceChangeById(id)`
- 状态筛选项（对标 `priceChangeStatusOptions`）
- 提交时写入 / 回填 `supplierName`（便于列表筛供应商；可从 PO 反查兜底）

### 7. 非目标

- 不改采购变更业务口径（不加销售级抬头/数量/折扣变更）
- 不移除采购订单列表/详情上的原变更入口
- 无新后端接口（Mock）

## 主要文件

| 文件 | 改动 |
|---|---|
| `src/config/menus.js` | 菜单 + 标题 |
| `src/router/index.js` | 三路由 |
| `src/views/procurement/PurchaseOrderChangeView.vue` | 新建列表 |
| `PurchaseOrderChangeCreateView.vue` / `ApproveView.vue` | 新建薄壳 |
| `PurchasePriceChangeModal.vue` | pageMode |
| `purchasePriceChangeStore.js` / `purchasePriceChange.js` | 全量查询等 |
| `docs/采购订单变更.md` | 知识库 |
| `项目资料.md` | 变更记录 |

## 验收要点

1. 侧栏可见「采购变更管理」，进列表。
2. 可发起变更、选采购单、提交后出现待审行。
3. 可从列表进审核页通过/驳回；订单侧变更状态同步。
4. 采购订单原有行内/工具栏变更入口仍可用。
5. 待审仍阻断收货/入库/结算。

## 修订记录

| 日期 | 变更 |
|---|---|
| 2026-03-02 | 初稿：管理壳对齐销售，变更内容仍为调价+取消行 |
