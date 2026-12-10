# 明细行选料多选拆行 · 设计

日期：2026-12-10  
状态：已实现  
范围：前端 Mock（`i-doms-web`），无新后端接口

## 1. 背景与目标

出入库、采购、外协、BOM、销售等单据明细里，行内「搜索编码/名称」及「搜索更多」弹窗目前多为**单选**：选一个改当前行，加多行要反复操作。

目标：支持**一次多选**；选几个就带入几行明细（当前行填第一项，其余追加）。

## 2. 已确认决策

| 项 | 结论 |
|---|---|
| 入口 | 行内下拉 +「搜索更多」弹窗 **都** 多选 |
| 拆行 | 当前行填第 1 项，其余追加新行 |
| 同编码已在明细 | **仅 BOM** 跳过并 toast；出库/入库/采购/外协/销售等 **允许** 同物料多行 |
| 实现形态 | 增强共用选料控件 + 父页统一拆行约定（方案 1） |

补充：出库等现网在行内单选时会提示「该物品已在明细中」——本期按「非 BOM 允许重复」**去掉**这类拦截（含单选与多选）。

## 3. 交互细则

### 3.1 行内下拉（`InventoryLineItemSelect` / `BomSubItemMaterialSelect`）

- `a-select`（或等价）开启多选：`mode="multiple"`，选项展示 `[编码] 名称`
- 用户勾选后，以下任一时机提交已选列表（实现时二选一，优先体验顺的）：
  - **推荐**：下拉关闭（`dropdown-visible-change` → false）且本轮勾选非空 → emit `select-many`
  - 备选：下拉底部加「确定 (N)」再提交
- 提交后清空多选临时态；展示上当前行仍以「当前行物料名/编码」为准（不必把多选 tag 留在单元格里）
- 「搜索更多...」打开弹窗，`multiple=true`

### 3.2 「搜索更多」弹窗（`SelectBomMaterialModal`）

- 默认已是 `multiple: true`，行内入口**禁止**再传 `:multiple="false"`
- `@selected` 已为数组；行内包装组件转成 `select-many`

### 3.3 拆行算法

```
applyMultiPick(record, items, ctx):
  list = normalize(items) // 非空数组
  if BOM:
    { keep, skipped } = filterByExistingCode(list, ctx.lines, excludeRecordId=record.id)
    if skipped>0: toast「已跳过 n 个已在明细中的物料」
    list = keep
  if list empty: return
  applyOne(record, list[0])
  for item in list[1..]:
    ctx.lines.splice(indexOf(record)+1+i, 0, createLine(item))
    // 或 push 到末尾；推荐插在当前行之后，便于对照
```

- `applyOne` / `createLine` 复用各页现有「单选落字段」逻辑（仓库、数量默认值等）
- SPU/产品族模板：若现网单选有变体配置弹窗，多选时 **第 1 个 SPU 仍可走原配置流**；其余 SPU 行先落「待配置变体」草稿行（与现网批量添加产品行为对齐，见各页 `onSalesProductsSelected`）

### 3.4 清空

- 行内 clear：只清当前行物料字段，不删行（与现网一致）

## 4. 控件与工具

### 4.1 `InventoryLineItemSelect.vue`

- Props：沿用 `value` / `fallbackName` / `placeholder`；新增可选 `multiple` 默认 `true`（若个别场景必须单选可关）
- Emits：
  - `select-many(items: object[])` —— 多选提交（主路径）
  - `select(item)` —— 兼容：`select-many` 长度为 1 时可同时或仅发 `select`（父页优先接 `select-many`）
  - `clear`
- 内嵌 `SelectBomMaterialModal`：`multiple` 与 prop 一致；`onPicked` 对数组整包 `select-many`

### 4.2 `BomSubItemMaterialSelect.vue`

- 同上；BOM 父组件负责去重

### 4.3 建议工具 `src/utils/lineItemMultiPick.js`

```js
/**
 * @param {object} opts
 * @param {object} opts.record 当前行
 * @param {object[]} opts.items 所选物料
 * @param {object[]} opts.lines 明细数组（可写）
 * @param {(item)=>object} opts.createLine
 * @param {(record, item)=>void} opts.applyToRecord
 * @param {boolean} [opts.skipDuplicateByCode]
 * @param {(code)=>string} [opts.getCode]
 * @returns {{ applied: number, skipped: number }}
 */
export function applyLineItemMultiPick(opts) { ... }
```

### 4.4 `SelectBomMaterialModal`

- 不改默认多选；审计行内入口去掉 `:multiple="false"`

## 5. 父页接入清单（本期必做）

| 模块 | 文件 | 行内控件 | 工具栏「添加」弹窗 | 去重 |
|---|---|---|---|---|
| 出库 | `OutboundOrderFormModal.vue` | `InventoryLineItemSelect` → `select-many` | 已有 `SelectBomMaterialModal`（保持多选拆行） | 否；**删除**行内同编码拦截 |
| 入库 | `InboundOrderFormModal.vue` | 同上 | 同上 | 否；同上若有拦截则删 |
| 采购申请 | `CreatePurchaseRequisitionModal.vue` | 同上 | 弹窗已多选则对齐拆行 | 否 |
| 采购订单 | `CreatePurchaseOrderModal.vue` | 若仅有「添加」弹窗，确保多选拆行 | `@selected` 数组 | 否 |
| 外协订单 | `CreateOutsourcingOrderModal.vue` | 同上 | 已有添加逻辑，核对多选 | 否 |
| 外协发料等 | `OutsourcingGenerateIssueModal.vue` 等 | 有行内/添加则接 | — | 否 |
| BOM | `BomMaterialTable.vue` + `BomSubItemMaterialSelect` | `select-many` | 创建页弹窗若加子件 | **是** |
| 销售订单 | `CreateSalesOrderModal.vue` | 工具栏添加为主 | 已默认多选，核对拆行 | 否 |
| 销售合同 | `SalesContractFormModal.vue` / Change | 添加弹窗 | 多选拆行 | 否 |

**明确不改语义（非明细加料）**

- 质检模板适用范围、随货配件、范围字段、盘点/扣减「添加」若已是业务多选且非本交互，保持现状
- `ProductMaterialSelect`、`EcnNewMaterialSelect` 等非「表格明细行」场景：本期可不改；若同款下拉则可选对齐

## 6. 边界与错误

| 情况 | 行为 |
|---|---|
| 多选 0 项关闭下拉 | 不改行 |
| BOM 全部被去重 | toast 跳过数；当前行不变 |
| 物料缺编码 | 该项跳过，不计入 applied |
| 提交中 | 防抖：关闭下拉只处理一次 |

## 7. 文件与知识库（实现时）

| 类型 | 路径 |
|---|---|
| 工具 | `src/utils/lineItemMultiPick.js`（建议） |
| 控件 | `InventoryLineItemSelect.vue`、`BomSubItemMaterialSelect.vue` |
| 父页 | 见 §5 |
| 设计 | 本文 |
| 知识库 | `docs/明细行选料多选.md`（新建） |
| 项目资料 | `项目资料.md` 追加一条 |

## 8. 非目标

- 不改后端接口 / 不改选料主数据源
- 不强制所有 `SelectBomMaterialModal` 使用方改成拆行（仅明细表加料场景）
- 不做跨页「已选物料」全局记忆
- 不在本期重做销售 SPU 变体配置流程（仅与现网批量添加对齐）

## 9. 验收要点

1. 出库：行内下拉多选 3 个 → 当前行 1 + 新增 2；同编码可再次选入
2. 出库：「搜索更多」多选同样拆行
3. 入库 / 采购申请：同上
4. BOM：多选含已有子件编码 → 跳过并提示；新编码落行
5. 销售/外协「添加产品」弹窗：多选条数 = 新增明细条数（与现网一致或补齐）
6. 单选 1 个：行为与改造前一致（仅去掉非 BOM 的「已在明细」拦截）

## 10. 修订记录

| 日期 | 变更 |
|---|---|
| 2026-12-10 | 初稿：下拉+弹窗多选；首行填充+追加；仅 BOM 去重；共用控件方案 |
