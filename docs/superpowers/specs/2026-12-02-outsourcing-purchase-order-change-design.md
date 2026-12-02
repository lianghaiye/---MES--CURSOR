# 外协变更管理 + 采购/外协变更能力扩展

日期：2026-12-02  
范围：前端 Mock（`i-doms-web` / 本仓库）  
方案：**A** — 扩现有采购变更 + 平行建设外协变更（不抽通用框架）

## 1. 背景与目标

### 现状

| 能力 | 采购 | 外协 |
|---|---|---|
| 订单详情「订单变更」弹窗 | 有（调价 + 取消行） | 有（调价 + 取消行 + 计价方式） |
| 变更管理菜单 / 列表 / 发起页 / 编辑页 / 审核页 | 有（`PurchaseOrderChange*`） | **无** |
| 待审阻断收货/入库/结算 | 有 | 有（详情侧） |
| 自动审 | `PURCHASE_ORDER_PRICE_CHANGE` | `OUTSOURCING_ORDER_PRICE_CHANGE` |

### 目标

1. **外协管理**增加「外协变更管理」菜单，功能与采购变更管理对齐（列表、发起、草稿编辑、审核、操作列状态机）。
2. **采购与外协**变更内容同时扩展（见下表）；一张变更单允许混改。
3. 保持现有状态机、待审阻断、自动审入口；文案由「价格变更」逐步改为「订单变更」（自动审选项显示名可同步改，key 不变以免丢配置）。

## 2. 变更能力矩阵（已确认）

| 能力 | 采购 | 外协 | 粒度 | 约束 |
|---|---|---|---|---|
| 调价 | ✓ | ✓ | 行 | 采购改含税/未税单价；外协改加工单价（随税模式） |
| 取消行 | ✓ | ✓ | 行 | 该行**已有收货/入库（外协回货）则禁止取消** |
| 改数量 | ✓ | ✓ | 行 | **允许**；新数量 **≥ 已收/已入数量**（无收货则为 ≥0；取消行仍走取消逻辑） |
| 改交期 | ✓ | ✓ | **行** | 无收货限制（可改） |
| 改工序 | ✗ | ✓ | 行 | 可改 **外协工序 + 计价方式 + 加工单价**（同行可顺带调价） |
| 修改供应商 | ✓ | ✓ | **整单** | **只要订单任一明细已有收货/入库则禁止换供应商** |
| 混改 | ✓ | ✓ | 单 | 一张单可同时改供应商 + 多行多字段 |

采购不做「改工序」。

## 3. 菜单 / 路由 / 页面

### 3.1 菜单

`src/config/menus.js` → `outsourcing`：

| 顺序建议 | key | label | path |
|---|---|---|---|
| 外协订单后 | `outsourcing-order-changes` | 外协变更管理 | `/procurement/outsourcing-order-changes` |

（与采购：`采购订单` → `采购变更管理` 相对位置一致。）

### 3.2 路由（对齐采购）

| path | 页面 | 说明 |
|---|---|---|
| `/procurement/outsourcing-order-changes` | `OutsourcingOrderChangeView.vue` | 列表 |
| `/procurement/outsourcing-order-changes/new` | `OutsourcingOrderChangeCreateView.vue` | 发起 |
| `/procurement/outsourcing-order-changes/:id/edit` | `OutsourcingOrderChangeEditView.vue` | 草稿/已驳回编辑 |
| `/procurement/outsourcing-order-changes/:id/approve` | `OutsourcingOrderChangeApproveView.vue` | 审核 |

`resolveModuleKey`：`/procurement/outsourcing*` 已归「外协管理」，无需改。

采购侧路由保持 `/procurement/order-changes*`，**扩字段与校验**，不改路径。

### 3.3 列表与操作列（外协新建；采购校对）

对齐采购变更列表：

- 筛选：状态、变更单号、供应商、外协单号、发起人、发起时间（+ 列表搜索条件自定义）
- 工具栏：发起变更、审核
- 操作列：
  - 草稿 → 编辑 + 提交审核
  - 待审核 → 撤消审核 + 审核 + 驳回
  - 已驳回 → 编辑 + 再次提交
  - 已通过 / 已作废 → 无业务按钮（可保留查看若现有有）

## 4. 数据模型

### 4.1 变更单头（采购 / 外协结构对称）

在现有价格变更记录上扩展：

| 字段 | 含义 |
|---|---|
| `id` / `changeNo` | 单号；前缀仍用 `CGJGBG` / `WXJGBG`（历史兼容，不强制改前缀） |
| `purchaseOrderId` / `outsourcingOrderId` | 关联订单 |
| `purchaseOrderNo` / `outsourcingOrderNo` | 展示单号 |
| `supplierName` | 变更前供应商名（快照） |
| `oldSupplierId` / `oldSupplierName` | 原供应商 |
| `newSupplierId` / `newSupplierName` | 新供应商；未换则为空或与 old 相同 |
| `status` | 草稿 / 待审核 / 已通过 / 已驳回 / 已作废（外协若缺草稿态则**补齐**与采购一致） |
| `reasonType` / `reason` | 原因 |
| `taxModeExcluding` | 税模式 |
| `lines[]` | 行变更 |
| 审计字段 | creator / createdAt / submitter / submittedAt / approver / approvedAt / opinion |

**供应商是否变更**：`newSupplierId` 有值且 ≠ `oldSupplierId`。

### 4.2 变更行（在现有行上扩展）

| 字段 | 采购 | 外协 |
|---|---|---|
| 行定位 | `poLineId` | `ooLineId` |
| 产品快照 | code/name/spec/material/unit… | 同左 + 外协工序快照 |
| 数量 | `oldQty` / `newQty`（计价数量口径与现调价一致：采购 `resolvePricingQty`；外协 `planQty`） | 同左 |
| 已执行量（校验用） | `receivedOrInboundQty`（发起时快照） | 同左（已回货/已入） |
| 交期 | `oldDeliveryDate` / `newDeliveryDate`（行） | `oldPlanEndDate` / `newPlanEndDate`（行计划完成日，见 4.3） |
| 单价 | old/new 未税、含税 | 同左（加工单价） |
| 计价方式 | — | `oldBillingMethod` / `billingMethod`（已有） |
| 工序 | — | `oldSourceProcessId/Code/Name` + `newSourceProcess*` |
| 取消 | `cancelled` / `oldCancelled` / `hasReceiptOrInbound` | 同左 |

「行是否有改动」判定扩展为：取消、单价、数量、交期、（外协）计价方式/工序、任一项新旧不同即算 changed。  
校验「至少一处有效变更」：行 changed **或** 头供应商变更。

### 4.3 行交期落库约定（订单本体）

现状：采购交期多在**单据头** `deliveryDate`；外协计划日在头 `planStartDate` / `planEndDate` / `planDate`，行上未必有交期字段。

本期约定：

1. **变更编辑与回写以行为准**。
2. 采购订单行增加（或启用）`lineItems[].deliveryDate`；发起变更时：行无值则用头 `deliveryDate` 填入 old。
3. 外协订单行增加（或启用）`lineItems[].planEndDate`；发起时：行无值则用头 `planEndDate || planDate` 填入 old。
4. 审核通过回写后：同步头交期/计划完成日 = **未取消行**的最晚行交期（便于列表逾期等头字段逻辑继续可用）。

## 5. 交互设计

### 5.1 发起 / 编辑页结构

对齐现有 `PurchasePriceChangeModal` 整页模式 + 变更管理 Create/Edit：

1. **选单**（仅发起）：可选「进行中 / 已完成」且无草稿/待审占用单的订单。
2. **基本信息白底卡片**：订单号、原供应商；**新供应商**下拉（可清空=不换）；变更原因、说明。
   - 若订单已有任一收货/入库：新供应商控件 **禁用**，并提示「已有收货/入库，不可更换供应商」。
3. **明细表**（可编辑）：
   - 公共列：产品信息、原数量、新数量、原交期、新交期、原单价、新单价、取消行、差额等（采购对齐现表，插入数量/交期列）。
   - 外协追加：原/新工序、原/新计价方式；调价列即加工单价。
4. 取消行勾选：不可取消时禁用；勾选后数量视为 0 参与重算（与现逻辑一致）。
5. 数量失焦校验：`newQty >= receivedOrInboundQty`；否则红框 + 文案。
6. 底部：暂存草稿 / 提交审核（自动审开启则提交即通过并回写）。

### 5.2 审核页

只读展示头（含原/新供应商）、行新旧对比；通过 / 驳回；通过执行回写。

### 5.3 订单列表 / 详情入口

- 采购订单、外协订单：保留「订单变更 / 审核订单变更」；弹窗组件扩字段后与管理页同一套 store。
- 详情 Tab「订单变更」履历：展示扩展字段摘要（数量、交期、供应商、工序等）。
- 待审横幅文案保持：通过前不可收货 / 入库 / 结算（外协含发料若现有同等阻断则维持）。

### 5.4 外协列表示意

外协订单列表若尚无「变更状态」列 / 入口，对齐采购订单补齐（`resolveOutsourcingOrderChangeStatus`）。

## 6. 状态机与阻断（不变，补齐外协草稿）

| 状态 | 行为 |
|---|---|
| 草稿 | 可编辑、提交；占用订单不可再开新单 |
| 待审核 | 可撤消→草稿、审核、驳回；阻断收货/入库/结算 |
| 已驳回 | 可编辑、再次提交 |
| 已通过 | 已回写订单；只读 |
| 已作废 | 只读 |

同一订单同时仅允许 **一张** 草稿或待审（`getBlocking*`）。

自动审：沿用 `functionParamStore` 中采购/外协「价格变更」开关；开启时提交即 `APPROVED` 并回写。显示名建议改为「采购订单变更」「外协订单变更」，**枚举 key 不变**。

## 7. 回写规则

审核通过（或自动审）时：

1. **供应商**：若有变更 → 写订单头供应商 id/名称（及展示用 `supplier` 字段）。
2. **行**：按 `poLineId` / `ooLineId` 匹配：
   - 取消 → 标记行取消、数量 0、重算行金额（同现）。
   - 数量 → 写回采购计价数量口径 / 外协 `planQty`（及关联采购数量字段若现调价回写有一并处理则保持）。
   - 交期 → 写行交期；再按 4.3 刷新头。
   - 单价 / 税 → 同现价格变更回写 + 整单重算。
   - 外协工序 / 计价方式 → 写 `sourceProcess*`、`billingMethod`，并重算行加工总价 / 整单总价。
3. 整单汇总、变更状态列刷新。

## 8. 代码落点（方案 A）

### 采购（扩展）

| 项 | 路径 |
|---|---|
| 工具 | `src/utils/purchasePriceChange.js` |
| Store | `src/store/purchasePriceChangeStore.js` |
| 弹窗 | `src/views/procurement/components/PurchasePriceChangeModal.vue` |
| 管理页 | `PurchaseOrderChangeView/Create/Edit/ApproveView.vue` |
| 订单侧 | `PurchaseOrderView.vue`、`PurchaseOrderDetailView.vue` |
| 行交期 | `purchaseOrderStore` / mock 行结构 |

### 外协（扩展现价改 + 新建管理页）

| 项 | 路径 |
|---|---|
| 工具 | `src/utils/outsourcingPriceChange.js` |
| Store | `src/store/outsourcingPriceChangeStore.js`（补草稿态、供应商、数量/交期/工序回写） |
| 弹窗 / 履历 | `OutsourcingPriceChangeModal.vue`、`OutsourcingPriceChangeHistoryPanel.vue` |
| **新建** | `OutsourcingOrderChangeView/Create/Edit/ApproveView.vue`（可复制采购变更页改字段） |
| 菜单路由 | `menus.js`、`router/index.js` |
| 订单侧 | `OutsourcingOrderView.vue`、`OutsourcingOrderDetailView.vue` |
| 行交期 | `outsourcingOrderStore` / `mock/outsourcingOrders.js` |

不抽通用 OrderChange 框架；允许两套页面并行，状态机与操作列抄齐即可。

## 9. 非目标

- 不接真实后端 API（仍 localStorage Mock）。
- 不改销售订单变更、合同变更。
- 采购不增加「改工序」。
- 不做按行改供应商、不做整单交期-only 模式（交期以行为准）。
- 不在本期重构自动审 key 命名。

## 10. 验收标准

- [ ] 外协管理可见「外协变更管理」；列表/发起/编辑/审核闭环可用
- [ ] 采购变更管理可改：调价、取消行、数量、行交期、整单供应商；可混改
- [ ] 外协变更另可改：工序 + 计价方式 + 加工单价；可混改
- [ ] 数量：新数量 &lt; 已收/已入 → 无法提交；≥ 可提交并回写
- [ ] 取消行：有收货/入库 → 不可取消
- [ ] 换供应商：有任一收货/入库 → 不可换；全无则可换并回写头
- [ ] 待审阻断收货/入库/结算仍生效；草稿/待审互斥占用
- [ ] 自动审开启时提交即回写；履历/详情 Tab 能看出扩展字段变化
- [ ] 行交期回写后，头交期/计划完成日按未取消行最晚日同步

## 11. 知识库 / 云效 / 项目资料（实现时同步）

- 知识库：新建 `docs/外协变更管理.md`；更新 `docs/采购订单.md`（或独立 `docs/采购变更管理.md` 若已有则增量）
- 云效：外协变更管理拆条（列表菜单 / 发起编辑 / 状态机 / 自动审阻断 / 详情入口）；采购变更扩展可单列「变更内容扩展」或并入现有 2901–2905 补充说明
- `项目资料.md`：登记菜单、扩展能力、发布仍仅前端

## 12. 修订记录

| 日期 | 变更概述 |
|---|---|
| 2026-12-02 | 首版设计：方案 A；采购/外协变更扩展 + 外协变更管理菜单 |
