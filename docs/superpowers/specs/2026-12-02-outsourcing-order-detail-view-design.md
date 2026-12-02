# 外协订单列表：明细视图 + 来源/销售单号蓝链

日期：2026-12-02  
范围：前端 Mock（`i-doms-web` / 本仓库），仅外协订单列表相关改动。

## 背景与目标

采购订单列表已支持「单据视图 / 明细视图」切换，以及来源单号蓝链；外协订单列表目前只有单据行，「来源单号」「销售单号」为纯文本，且搜索区无按明细物料筛选。

目标：

1. 外协订单列表对齐采购订单，增加明细视图（一行一物料）。
2. 「销售单号」「来源单号」改为蓝色链接（单据 / 明细均生效）。
3. 搜索区补产品名称 / 产品编号 / 规格型号 / 材质（按明细行模糊筛）。
4. 跳转前走现有权限钩子；本期钩子恒通过。

## 参考实现

- 采购订单列表：`src/views/procurement/PurchaseOrderView.vue`
  - `LayoutModeSwitch` + `layoutModePreference`
  - `detail` 模式按 `lineItems` 拆行、`DETAIL_MERGE_KEYS` 合并单元格
  - 独立列显隐键 `purchase-order-detail-v1`
- 蓝链工具：`src/utils/openSourceOrderLink.js`
  - `openSalesOrderByNo`、`openSourceOrderByNo`、`canAccessSourceModule`、`splitDocNos`
- 共用组件：`src/components/LayoutModeSwitch.vue`、`src/utils/layoutModePreference.js`

## 方案选型

采用 **同页双视图（对齐采购订单）**，不抽共用 composable；**不改**菜单「外协明细」`OutsourcingDetailView.vue`。

## 功能设计

### 1. 视图切换

| 项 | 约定 |
|---|---|
| 位置 | 工具栏右侧（列设置 / 刷新旁） |
| 组件 | `LayoutModeSwitch` |
| 选项 | `table` = 单据视图；`detail` = 明细视图 |
| 存储键 | `i_doms_outsourcing_order_layout` |
| 默认 | `table`（单据） |
| 切换时 | 重置页码、清空勾选（单据勾选 + 明细勾选） |

### 2. 明细视图数据

- 数据源：当前筛选后的外协订单列表。
- 拆行：按 `lineItems` 一行一物料；无明细时仍占一行（`${orderId}-0`）。
- `row-key`：明细行唯一键（如 `${orderId}-${lineId}`）。
- 单据级字段合并：状态、变更状态、外协单号、外协类型、外协工序、发料/回货/逾期状态、供应商、销售单号、合同编号、计划日期、加工总价、来源、来源单号、审计字段、操作等，在同订单连续行上 `rowSpan`（**仅当前页内**合并，对齐采购订单）。
- 行级字段不合并：产品名称、产品编码、规格型号、材质、计划数量、单位。
- 摘要条：明细模式下显示已选明细项数与明细总条数；单据模式保持现有数量 / 金额汇总。

### 3. 明细列（首版）

单据级（可合并）：状态、变更状态、外协单号、外协类型、外协工序、发料状态、回货状态、逾期状态、供应商、销售单号、合同编号、计划日期、加工总价、结算类型、结算周期、结算方式、来源、来源单号、创建人、创建时间、更新人、更新时间、操作（与单据视图列对齐，含结算三列）。

行级（不合并）：

| 列 | 取值 |
|---|---|
| 产品名称 | `line.productName \|\| line.itemName` |
| 产品编码 | `line.productCode \|\| line.itemCode` |
| 规格型号 | `line.specModel` |
| 材质 | `line.material` |
| 计划数量 | `line.planQty` |
| 单位 | `line.unit` |

说明：单据视图的「外协数量」汇总列在明细视图中改为行级计划数量 + 单位，不再展示 `qtySummary`。

列显隐：明细视图独立配置键 `outsourcing-order-detail-v1`；单据视图继续 `outsourcing-order-list-v8`，互不覆盖。列设置抽屉按当前视图切换读写。

变更状态左冻结：本期与现有外协单据列一致（**不强制**改为采购订单的 `fixed: 'left'`）。

### 4. 销售单号 / 来源单号蓝链

- 单据视图与明细视图均渲染为 `link-code`（有值时）；空值 `—`。
- **销售单号**：`openSalesOrderByNo({ orderNo, openTab, router })`。
- **来源单号**：取值 `sourceOrderNo || sourceWorkOrderNo`；多单号用 `splitDocNos` 拆分、换行展示；点击走 `openSourceOrderByNo`（先销售订单详情，再生产/总装工单列表带 `?code=`）。
- 未命中：工具内已有 `message.info` 提示。

### 5. 权限钩子

- 复用 `canAccessSourceModule`（本期恒 `true`）。
- 返回 `false` 时：`message.warning`，不 `openTab` / `router.push`。
- 不新增第二套钩子。

### 6. 产品四条件筛选

- 搜索区在外协单号附近增加：产品名称、产品编号、规格型号、材质。
- 扩展 `filterOutsourcingOrders`：与 `filterPurchaseOrders` 一致——任一明细行同时满足已填条件则订单命中；字段兼容 `productName/itemName`、`productCode/itemCode`。
- 单据视图与明细视图共用同一套筛选结果后再拆行。

### 7. 勾选与批量操作

- 明细视图独立 `selectedDetailKeys`。
- 批量操作取订单 id：明细模式下由勾选明细反推去重（对齐采购订单 `selectedOrderIds`）。
- 行内操作（编辑、提交、发料、收货、入库、价格变更等）作用于所属订单对象。

### 8. 非目标（本期不做）

- 不改「外协明细」菜单页 `OutsourcingDetailView.vue`。
- 不抽采购/外协共用 composable。
- 不接后端权限接口；不做真实菜单 ACL。
- 不改外协订单新增 / 编辑 / 详情页结构。
- 不强制变更状态左冻结。

## 主要改动文件

| 文件 | 改动 |
|---|---|
| `src/views/procurement/OutsourcingOrderView.vue` | 双视图、明细拆行合并、蓝链、产品筛选 UI、摘要条 |
| `src/mock/outsourcingOrders.js`（`filterOutsourcingOrders`） | 产品四条件按明细模糊筛 |
| `docs/外协订单.md` | 新建或增量：双视图、蓝链、筛选 |
| `项目资料.md` | 变更与发布补一条 |

## 验收要点

1. 工具栏可切换单据/明细，刷新后记住默认视图设置（与 `LayoutModeSwitch` 行为一致）。
2. 明细视图一行一 `lineItems`；同单号单元格合并正确；无明细订单仍显示一行。
3. 销售单号可进销售订单详情；来源单号可进销售详情或工单列表；找不到有提示。
4. 将 `canAccessSourceModule` 临时改为恒 `false` 时，点击只警告不跳转。
5. 产品名称/编号/规格/材质筛选按明细命中正确。
6. 明细勾选后，审核 / 批量提交 / 发料 / 收货 / 入库 / 完成 / 终结 / 打印等仍命中正确订单。

## 修订记录

| 日期 | 变更 |
|---|---|
| 2026-12-02 | 初稿：对齐采购订单双视图 + 销售/来源蓝链 + 产品四条件筛选 |
