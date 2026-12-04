# 工作中心默认扣减仓库 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在库存扣减记录页配置「工作中心 → 默认扣减仓库」；完工生成扣减单时优先用该配置带出仓库。

**Architecture:** 新增 `workCenterDeductWarehouseStore`（localStorage）存映射；`resolveBackflushWarehouse` 先查配置再回退旧逻辑；列表工具栏打开 `WorkCenterDeductWarehouseModal` 编辑。

**Tech Stack:** Vue 3 `<script setup>` + Ant Design Vue 4；`persistJson` / `reactive` store；无新后端接口。本仓库无单测框架，验收用浏览器手工步骤。

**Spec:** `docs/superpowers/specs/2026-12-04-work-center-deduct-warehouse-design.md`

## Global Constraints

- 前端 Mock only；无新 API / 无新菜单路由
- 每工作中心 **1 个** 默认扣减仓（不拆线边/发料列）
- 解析优先级：配置命中（启用仓）→ 按当前扣减方式走现有回退
- 改配置 **不** 回写已有扣减单仓库
- 中文注释；业务名 `英文(中文)` 出现在知识库时标注
- UI：弹窗规范（标题底边、横向表单/小控件、脏关闭二次确认）

## File map

| 文件 | 职责 |
|---|---|
| `src/store/workCenterDeductWarehouseStore.js` | 配置 CRUD + localStorage |
| `src/utils/backflushDeduct.js` | `resolveBackflushWarehouse` 前置查配置 |
| `src/views/inventory/components/WorkCenterDeductWarehouseModal.vue` | 配置弹窗 |
| `src/views/inventory/InventoryDeductRecordView.vue` | 工具栏入口 |
| `docs/库存扣减记录.md` | 业务知识库（新建完整梳理） |
| `项目资料.md` | 追加本次功能 |
| 设计稿 | 状态改为已实现（实现完成后） |

---

### Task 1: Store — 工作中心扣减仓配置

**Files:**
- Create: `src/store/workCenterDeductWarehouseStore.js`

**Interfaces:**
- Produces:
  - `workCenterDeductWarehouseState`：`{ rows: Array<{ workCenter, warehouseName, warehouseCode }> }`
  - `getDeductWarehouseByWorkCenter(workCenter: string) => { warehouseName, warehouseCode } | null`
  - `listDeductWarehouseRowsForEditor() => Array`（合并 `workCenterOptions` + 有仓孤儿行）
  - `saveWorkCenterDeductWarehouses(rows: Array) => { ok: boolean, message?: string }`
  - `findEnabledWarehouse(nameOrCode)` 内部用，供校验

- [ ] **Step 1: 新建 store 文件**

```javascript
/**
 * 工作中心默认扣减仓库配置（前端 Mock）
 * - 每工作中心 1 个默认仓；空 = 未配置，解析时回退旧逻辑
 */
import { reactive } from 'vue'
import { persistJson } from '@/utils/safeStorage'
import { workCenterOptions } from '@/store/employeeGroupStore'
import { warehouseState } from '@/store/warehouseStore'

const STORAGE_KEY = 'i_doms_work_center_deduct_warehouse'

function normalizeRow(raw) {
  const workCenter = String(raw?.workCenter || '').trim()
  const warehouseName = String(raw?.warehouseName || '').trim()
  const warehouseCode = String(raw?.warehouseCode || '').trim()
  if (!workCenter) return null
  return { workCenter, warehouseName, warehouseCode }
}

function loadRows() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    const list = Array.isArray(parsed?.rows) ? parsed.rows : Array.isArray(parsed) ? parsed : []
    return list.map(normalizeRow).filter(Boolean).filter((r) => r.warehouseName || r.warehouseCode)
  } catch {
    return []
  }
}

function persist() {
  // 只持久化至少有仓名或编码的行
  const rows = workCenterDeductWarehouseState.rows.filter((r) => r.warehouseName || r.warehouseCode)
  persistJson(STORAGE_KEY, { rows })
}

export const workCenterDeductWarehouseState = reactive({
  rows: loadRows(),
})

/** 在启用仓库中按编码优先、名称其次查找 */
export function findEnabledWarehouseByCodeOrName({ warehouseCode, warehouseName } = {}) {
  const list = warehouseState.warehouses || []
  const code = String(warehouseCode || '').trim()
  const name = String(warehouseName || '').trim()
  if (code) {
    const byCode = list.find((w) => w.enabled !== false && String(w.code || '').trim() === code)
    if (byCode) return byCode
  }
  if (name) {
    const byName = list.find((w) => w.enabled !== false && String(w.name || '').trim() === name)
    if (byName) return byName
  }
  return null
}

/** 解析用：有配置且仓仍启用才返回 */
export function getDeductWarehouseByWorkCenter(workCenter) {
  const center = String(workCenter || '').trim()
  if (!center) return null
  void workCenterDeductWarehouseState.rows
  const row = workCenterDeductWarehouseState.rows.find((r) => r.workCenter === center)
  if (!row || !(row.warehouseName || row.warehouseCode)) return null
  const hit = findEnabledWarehouseByCodeOrName(row)
  if (!hit) return null
  return { warehouseName: hit.name, warehouseCode: hit.code || '' }
}

/**
 * 编辑器用行集：workCenterOptions ∪ 已保存有仓但不在选项中的孤儿行
 * 返回副本，含空仓占位行
 */
export function listDeductWarehouseRowsForEditor() {
  void workCenterDeductWarehouseState.rows
  const map = new Map()
  for (const c of workCenterOptions) {
    map.set(c, { workCenter: c, warehouseName: '', warehouseCode: '' })
  }
  for (const r of workCenterDeductWarehouseState.rows) {
    map.set(r.workCenter, {
      workCenter: r.workCenter,
      warehouseName: r.warehouseName || '',
      warehouseCode: r.warehouseCode || '',
    })
  }
  return Array.from(map.values())
}

/**
 * 保存编辑行：校验停用仓；只写入有仓的行
 * @returns {{ ok: boolean, message?: string }}
 */
export function saveWorkCenterDeductWarehouses(rows) {
  const next = []
  for (const raw of rows || []) {
    const row = normalizeRow(raw)
    if (!row) continue
    if (!row.warehouseName && !row.warehouseCode) continue
    const hit = findEnabledWarehouseByCodeOrName(row)
    if (!hit) {
      return {
        ok: false,
        message: `工作中心「${row.workCenter}」的仓库已停用或不存在，请改选或清空`,
      }
    }
    next.push({
      workCenter: row.workCenter,
      warehouseName: hit.name,
      warehouseCode: hit.code || '',
    })
  }
  workCenterDeductWarehouseState.rows = next
  persist()
  return { ok: true }
}
```

- [ ] **Step 2: 手工冒烟（浏览器控制台或临时引用）**

在已 `npm run serve` 的页面控制台（或后续 Task 接好后）：

1. `saveWorkCenterDeductWarehouses([{ workCenter: '机加车间', warehouseName: '库线边仓', warehouseCode: '' }])` → `{ ok: true }`
2. `getDeductWarehouseByWorkCenter('机加车间')` → 返回启用仓名称
3. `localStorage.getItem('i_doms_work_center_deduct_warehouse')` 有 JSON

Expected: 上述均成立。

- [ ] **Step 3: Commit**

```bash
git add src/store/workCenterDeductWarehouseStore.js
git commit -m "feat: 新增工作中心默认扣减仓库 store"
```

---

### Task 2: 解析 — `resolveBackflushWarehouse` 配置优先

**Files:**
- Modify: `src/utils/backflushDeduct.js`

**Interfaces:**
- Consumes: `getDeductWarehouseByWorkCenter` from Task 1
- Produces: 同签名 `resolveBackflushWarehouse(workOrder) => { warehouseName, warehouseCode }`，行为变更：配置优先

- [ ] **Step 1: 更新文件头注释与 import**

在 `backflushDeduct.js` 顶部注释中补充：

```text
 * - 优先：工作中心默认扣减仓配置（workCenterDeductWarehouseStore）
 * - 未配置再按模式回退：自主领料（领料单→…）/ 无领料（工单仓→发料类仓→…）
```

增加：

```javascript
import { getDeductWarehouseByWorkCenter } from '@/store/workCenterDeductWarehouseStore'
```

- [ ] **Step 2: 在 `resolveBackflushWarehouse` 开头插入配置命中**

在 `void warehouseState.warehouses` 之后、`if (isInventoryDeductByActual())` 之前插入：

```javascript
  // 工作中心显式配置优先于领料单 / 仓库主数据反查
  const fromConfig = getDeductWarehouseByWorkCenter(workOrder.workCenter)
  if (fromConfig?.warehouseName) {
    return {
      warehouseName: fromConfig.warehouseName,
      warehouseCode: fromConfig.warehouseCode || '',
    }
  }
```

其余回退分支 **原样保留**（自主领料 / 无领料两段不要删）。

- [ ] **Step 3: 手工验收解析**

前置：Task 1 已为「装配车间」配好仓 A；找一张 `workCenter=装配车间` 且有领料单（入库仓为 B）的工单，触发完工或在控制台：

```javascript
import { resolveBackflushWarehouse } from '@/utils/backflushDeduct'
// 在组件调试中调用，workOrder 带 workCenter 与领料关联
```

Expected:
1. 有配置 → 返回仓 A（不是领料单 B）
2. 清空该工作中心配置并保存后 → 回到领料单 B 或旧回退

- [ ] **Step 4: Commit**

```bash
git add src/utils/backflushDeduct.js
git commit -m "feat: 完工扣减默认仓优先读工作中心配置"
```

---

### Task 3: 配置弹窗 UI

**Files:**
- Create: `src/views/inventory/components/WorkCenterDeductWarehouseModal.vue`

**Interfaces:**
- Consumes: `listDeductWarehouseRowsForEditor`、`saveWorkCenterDeductWarehouses`、`warehouseState` / `getWarehouseSelectOptions`
- Produces: 组件 props `open`；emit `update:open`

- [ ] **Step 1: 创建弹窗组件**

要点（完整实现时按此结构写，注释用中文）：

```vue
<template>
  <a-modal
    :open="open"
    title="工作中心默认扣减仓库"
    :width="520"
    :mask-closable="false"
    destroy-on-close
    @cancel="handleCancel"
  >
    <a-alert
      type="info"
      show-icon
      style="margin-bottom: 12px"
      message="按工作中心带出新建扣减单的默认仓库；未配置时回退领料单/仓库主数据等旧逻辑。功能参数决定扣线边或扣发料，本表不拆两列。"
    />
    <a-table
      :columns="columns"
      :data-source="draftRows"
      row-key="workCenter"
      size="small"
      :pagination="false"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'warehouse'">
          <a-select
            v-model:value="record.warehouseKey"
            allow-clear
            size="small"
            style="width: 100%"
            placeholder="请选择"
            :options="warehouseOpts"
          />
        </template>
      </template>
    </a-table>
    <template #footer>
      <a-button @click="handleCancel">取消</a-button>
      <a-button type="primary" :loading="saving" @click="handleOk">保存</a-button>
    </template>
  </a-modal>
</template>
```

Script 要点：

1. `watch(open)`：打开时 `draftRows = listDeductWarehouseRowsForEditor()` 映射为带 `warehouseKey = name|code`；`snapshot = JSON.stringify(draft)` 做脏检查
2. `warehouseOpts`：启用仓；若草稿仓已停用，额外塞一条 `{ label: '名称（已停用）', value, disabled: true }` 或仍可选但保存时 `saveWorkCenterDeductWarehouses` 会失败——按 spec：保存前须改选或清空
3. `handleCancel`：若 `JSON.stringify(draft) !== snapshot` → `Modal.confirm({ title: '内容未保存，确认离开？' })` 再关
4. `handleOk`：把 `warehouseKey` 拆成 name/code → `saveWorkCenterDeductWarehouses`；失败 `message.error` 不关；成功 `message.success('保存成功')` 关弹窗
5. 遵守 `modal-layout`：宽 520；不要 vertical 表单

列定义：

```javascript
const columns = [
  { title: '工作中心', dataIndex: 'workCenter', key: 'workCenter', width: 140 },
  { title: '默认扣减仓库', key: 'warehouse', width: 280 },
]
```

- [ ] **Step 2: 本地打开弹窗冒烟（可先在父页临时挂载，或等 Task 4）**

Expected: 打开见工作中心行；改仓保存后刷新仍在；清空保存后该行不在 localStorage；脏点取消有确认。

- [ ] **Step 3: Commit**

```bash
git add src/views/inventory/components/WorkCenterDeductWarehouseModal.vue
git commit -m "feat: 工作中心默认扣减仓库配置弹窗"
```

---

### Task 4: 列表入口挂载

**Files:**
- Modify: `src/views/inventory/InventoryDeductRecordView.vue`

**Interfaces:**
- Consumes: `WorkCenterDeductWarehouseModal`

- [ ] **Step 1: 工具栏加按钮并挂弹窗**

在「导出」旁：

```vue
<a-button size="small" @click="configOpen = true">扣减仓库配置</a-button>
```

模板底部：

```vue
<WorkCenterDeductWarehouseModal v-model:open="configOpen" />
```

```javascript
import WorkCenterDeductWarehouseModal from './components/WorkCenterDeductWarehouseModal.vue'
const configOpen = ref(false)
```

- [ ] **Step 2: 端到端验收（对照 spec §8）**

| # | 步骤 | 期望 |
|---|---|---|
| 1 | 打开库存扣减记录 → 扣减仓库配置 | 弹窗列出 `workCenterOptions` |
| 2 | 给「装配车间」设仓并保存 | toast 成功；localStorage 有值 |
| 3 | 自主领料模式下，该中心工单完工（或看新建扣减单仓库） | 默认仓=配置仓，而非领料单仓 |
| 4 | 清空配置再完工 | 回退旧逻辑 |
| 5 | 改配置 | 已有待确认单仓库不变 |
| 6 | 选已停用仓保存 | 报错不关（或下拉不提供启用外可选且停用回显须清空） |
| 7 | 改后点取消 | 二次确认 |

- [ ] **Step 3: Commit**

```bash
git add src/views/inventory/InventoryDeductRecordView.vue
git commit -m "feat: 库存扣减记录入口接入扣减仓库配置"
```

---

### Task 5: 知识库与项目资料

**Files:**
- Create: `docs/库存扣减记录.md`（模块尚无独立知识库，须完整业务梳理 + 本次配置）
- Modify: `项目资料.md`
- Modify: `docs/superpowers/specs/2026-12-04-work-center-deduct-warehouse-design.md`（状态 → 已实现）
- Modify: `docs/ai-agent-kb/processes/P03-领料入库与库存扣减.md`（§5 补一句配置入口，可选但推荐）
- Modify: `docs/ai-agent-kb/manuals/07-库存出入库操作手册.md`（§6 补配置步骤一句）

- [ ] **Step 1: 写 `docs/库存扣减记录.md`**

结构必须含：业务背景与目标、核心流程（生成→待确认→确认/失败）、关键规则（三种扣减方式、预扣、下料结算行）、数据模型与入口文件、**工作中心默认扣减仓**（入口、一仓、解析顺序）、AI 维护要点、修订记录表。

- [ ] **Step 2: `项目资料.md` 追加**

在「本次功能」下加一条：库存扣减记录支持按工作中心配置默认扣减仓库；无新接口；知识库 `docs/库存扣减记录.md`；设计 `docs/superpowers/specs/2026-12-04-work-center-deduct-warehouse-design.md`。

- [ ] **Step 3: 设计稿状态改为「已实现」**

- [ ] **Step 4: Commit**

```bash
git add docs/库存扣减记录.md 项目资料.md docs/superpowers/specs/2026-12-04-work-center-deduct-warehouse-design.md docs/ai-agent-kb/processes/P03-领料入库与库存扣减.md docs/ai-agent-kb/manuals/07-库存出入库操作手册.md
git commit -m "docs: 库存扣减记录与工作中心默认仓配置说明"
```

---

## Spec coverage checklist

| Spec 项 | Task |
|---|---|
| 独立映射 + localStorage | T1 |
| 每中心 1 仓 | T1 / T3 |
| 配置优先解析 + 回退 | T2 |
| 工具栏入口 + 520 弹窗 | T3 / T4 |
| 脏关闭 / 停用仓校验 | T3 |
| 不改历史单 | T2（仅新建解析）+ 验收 T4 |
| 知识库 / 项目资料 | T5 |

## Placeholder scan

无 TBD；无「类似 Task N」；手工验收步骤已写清。
