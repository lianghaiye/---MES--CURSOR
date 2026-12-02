# WEB--通用列表--双视图页面支持设置默认视图

> 云效：`NYVC-2893` · 工作项 ID：`a1911d1df0c6014c0cc5d2d3d3`  
> 所属迭代：柳航临时迭代 · 所属模块：主数据

## 一、业务背景与目标

### 1.1 痛点

1. 系统内多个业务页面支持「主从视图 / 列表视图」（或「SKU 视图 / 模板视图」「单据视图 / 明细视图」）双视图切换，但原先每次点击切换按钮都会直接覆盖本地记忆，用户临时切一次视图就会改变下次打开时的默认展示。
2. 质检工单、拆解工单仍停留在旧版单图标切换，与生产工单、总装工单、出入库等页面的双视图切换交互不统一。

### 1.2 目标

| 目标 | 说明 |
|---|---|
| 独立设置默认视图 | 视图切换按钮旁增加小齿轮设置图标，点击弹窗显式设置「下次进入本页默认展示的视图」 |
| 临时切换与默认分离 | 点击主按钮仅临时切换当前展示，不覆盖用户的默认视图配置 |
| 全站双视图统一 | 全站所有双视图页面统一使用同一套切换组件与默认视图持久化机制 |

### 1.3 角色

所有使用双视图页面的业务角色（计划员、生产主管、仓管、质检、采购员、工艺/主数据管理员等）。

---

## 二、范围与非目标

### 2.1 本期范围（In Scope）

1. **通用视图切换组件**（`LayoutModeSwitch.vue`）及**默认视图持久化工具**（`layoutModePreference.js`）。
2. 全站 **16 个双视图页面**统一接入：

**原清单（10）**

- 生产计划（`ProductionPlanView.vue`）
- 生产工单（`WorkOrderManagementView.vue` + `WorkOrderTableLayout.vue`）
- 总装工单（`AssemblyWorkOrderManagementView.vue` + `WorkOrderTableLayout.vue`）
- 质检工单（`QcWorkOrderManagementView.vue` + `WorkOrderTableLayout.vue`，由旧版图标统一为按钮组）
- 拆解工单（`DisassemblyWorkOrderManagementView.vue` + `DisassemblyWorkOrderTableLayout.vue`，由旧版图标统一为按钮组）
- 入库管理（`InboundManagementView.vue`）
- 出库管理（`OutboundManagementView.vue`）
- 待入库清单（`PendingInboundListView.vue`）
- 待出库清单（`PendingOutboundListView.vue`）
- 物料/产品主数据（`MasterItemInfoView.vue`，SKU 视图 / 模板视图）

**增补（6，采购/外协/领料）**

- 采购申请（`PurchaseRequisitionView.vue`，单据视图 / 明细视图）
- 采购订单（`PurchaseOrderView.vue`，单据视图 / 明细视图）
- 采购收货（`PurchaseReceiptView.vue`，单据视图 / 明细视图）
- 外协订单（`OutsourcingOrderView.vue`，单据视图 / 明细视图）
- 外协收货（`OutsourcingReceiptView.vue`，单据视图 / 明细视图）
- 领料管理（`MaterialRequisitionManagementView.vue`，单据视图 / 明细视图）

### 2.2 非目标（Out of Scope）

- 本期默认视图偏好保存在浏览器 `localStorage`（按页面独立存储），不新增后端用户配置接口。
- 非双视图切换的业务分段筛选（如「未读/全部」「按物料/按单据」等）不在本期范围。
- **仅固定明细、无双视图切换**的页面不在本期（如发料管理、采购退货、外协异常处理等）。

---

## 三、功能需求详述

### 3.1 控件形态与位置

- 在原有视图切换 `a-radio-group` 右侧紧邻增加小号设置图标按钮（`<SettingOutlined />`，26×26px 文本按钮，hover 高亮，tooltip「设置默认视图」）。
- 无论当前处于何种视图，切换组件后均可见该设置图标。

### 3.2 交互规则

| 动作 | 行为 |
|---|---|
| 点击视图切换按钮 | 仅切换当前页面展示的视图，**不修改**已保存的默认视图 |
| 点击设置图标 | 弹出气泡浮层（Popover，标题「默认视图设置」），展示「下次进入本页时默认展示：」+ 视图单选项，回显当前默认配置 |
| 在浮层中切换选项 | 立即保存至 `localStorage`（键名 `${storageKey}:default`），toast 提示「已将默认视图设为「xxx」」，自动关闭浮层 |
| 重新进入该页面 | 读取 `${storageKey}:default` 作为初始视图；未设置过时兼容旧键 `${storageKey}`；均无则回落页面默认 |

### 3.3 各页面持久化键名

| 页面 | 存储键（`storageKey`） | 视图选项 | 兜底默认 |
|---|---|---|---|
| 生产计划 | `i_doms_plan_layout` | 主从视图 / 列表视图 | 主从视图 |
| 生产工单 | `i_doms_wo_layout` | 主从视图 / 列表视图 | 主从视图 |
| 总装工单 | `i_doms_assembly_wo_layout` | 主从视图 / 列表视图 | 主从视图 |
| 质检工单 | `i_doms_qc_wo_layout` | 主从视图 / 列表视图 | 主从视图 |
| 拆解工单 | `i_doms_dwo_layout` | 主从视图 / 列表视图 | 主从视图 |
| 入库管理 | `i_doms_inbound_layout` | 主从视图 / 列表视图 | 主从视图 |
| 出库管理 | `i_doms_outbound_layout` | 主从视图 / 列表视图 | 主从视图 |
| 待入库清单 | `i_doms_pending_inbound_layout` | 主从视图 / 列表视图 | 主从视图 |
| 待出库清单 | `i_doms_pending_outbound_layout` | 主从视图 / 列表视图 | 主从视图 |
| 物料/产品主数据 | `i_doms_master_item_view` | SKU 视图 / 模板视图 | SKU 视图 |
| 采购申请 | `i_doms_purchase_req_layout` | 单据视图 / 明细视图 | 单据视图 |
| 采购订单 | `i_doms_purchase_order_layout` | 单据视图 / 明细视图 | 单据视图 |
| 采购收货 | `i_doms_purchase_receipt_layout` | 单据视图 / 明细视图 | 单据视图 |
| 外协订单 | `i_doms_outsourcing_order_layout` | 单据视图 / 明细视图 | 单据视图 |
| 外协收货 | `i_doms_outsourcing_receipt_layout` | 单据视图 / 明细视图 | 单据视图 |
| 领料管理 | `i_doms_material_req_layout` | 单据视图 / 明细视图 | 单据视图 |

---

## 四、技术与代码关联

| 项 | 位置 |
|---|---|
| 通用视图切换组件 | `src/components/LayoutModeSwitch.vue` |
| 默认视图持久化工具 | `src/utils/layoutModePreference.js` |
| 工单列表视图共用组件 | `src/views/production/components/WorkOrderTableLayout.vue`、`DisassemblyWorkOrderTableLayout.vue` |
| 接入页面 | 见 2.1 清单共 **16** 个视图 |

---

## 五、验收标准

- [ ] 上述 16 个双视图页面在两种视图下，视图按钮右侧均展示设置图标
- [ ] 点击设置图标弹出「默认视图设置」浮层，选中后提示保存成功并自动关闭
- [ ] 在页面内临时切换视图后刷新/重新打开该页，仍按所设「默认视图」展示，不被临时切换覆盖
- [ ] 各页面默认视图互相独立，修改 A 页默认视图不影响 B 页
- [ ] 质检工单、拆解工单切换控件与其他双视图页面视觉及交互一致
- [ ] 采购/外协/领料「单据视图 / 明细视图」页面同样支持默认视图设置

---

## 六、修订记录

| 日期 | 变更概述 | 关联 |
|---|---|---|
| 2026-12-01 | 首版并创建 NYVC-2893 | 柳航临时迭代 |
| 2026-12-02 | 范围由 10 扩至 16：增补采购申请/订单/收货、外协订单/收货、领料管理 | NYVC-2893 |
