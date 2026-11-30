<template>
  <div class="pt-board" :class="{ 'is-standalone': isStandalone }">
    <div class="board">
      <div class="header">
        <div class="title">采购追溯看板</div>
        <div class="spacer" />
        <div class="legend">
          <span><i class="dot done" />已完成</span>
          <span><i class="dot doing" />进行中</span>
          <span><i class="dot todo" />未开始</span>
        </div>
        <div class="subtitle">
          1 销售订单 → 1 采购申请 → N 采购订单（按供应商拆分）→ 每张采购订单 1 收货 + 1 质检 + 1
          入库 · 输入销售订单号即可全链路追溯
        </div>
      </div>

      <div class="searchbar">
        <div class="search-icon" aria-hidden="true" />
        <input
          v-model="query"
          placeholder="输入销售订单号，例如 20261128001"
          autocomplete="off"
          @keydown.enter="search"
        />
        <button type="button" @click="search">搜索</button>
        <div class="chips">
          <span
            v-for="no in sampleNos"
            :key="no"
            class="chip"
            @click="pickSample(no)"
            >{{ no }}</span
          >
        </div>
      </div>
      <div v-if="msgError && msg" class="msg err">{{ msg }}</div>

      <!-- 搜索条件下：成品追溯 / 质量异常跟踪 -->
      <div class="view-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="view-tab"
          :class="{ active: activeTab === 'product' }"
          :aria-selected="activeTab === 'product'"
          @click="activeTab = 'product'"
        >
          成品追溯
        </button>
        <button
          type="button"
          role="tab"
          class="view-tab"
          :class="{ active: activeTab === 'quality' }"
          :aria-selected="activeTab === 'quality'"
          @click="activeTab = 'quality'"
        >
          质量异常跟踪
          <span v-if="badCount" class="tab-badge">{{ badCount }}</span>
        </button>
      </div>

      <template v-if="order">
        <div class="ctx">
          <div v-for="(item, idx) in ctxItems" :key="idx">
            <label>{{ item.label }}</label>
            <strong :style="{ color: item.color || '#111827' }">{{ item.value }}</strong>
          </div>
        </div>

        <!-- Tab：成品追溯 -->
        <div v-show="activeTab === 'product'" class="main">
          <div class="side">
            <div class="panel">
              <h3>
                成品追溯摘要
                <span class="tag">{{ productTag }}</span>
              </h3>
              <div class="row"><span>成品型号</span><b>{{ order.product }}</b></div>
              <div class="row"><span>客户</span><b>{{ order.customer }}</b></div>
              <div class="row">
                <span>订单数量</span><b style="color: #6b7280">待补充</b>
              </div>
              <div class="row">
                <span>计划交付</span><b style="color: #6b7280">待补充</b>
              </div>
              <div class="row"><span>BOM 物料</span><b>{{ bomMaterials }}</b></div>
              <div class="progress-label">
                <span>单据执行进度</span>
                <span
                  >已完成 {{ stateCount.done }} / 进行中 {{ stateCount.doing }} / 未开始
                  {{ stateCount.todo }}</span
                >
              </div>
              <div class="progress">
                <i
                  :style="{
                    width: `${(stateCount.done / stateTotal) * 100}%`,
                    background: COLOR.done,
                  }"
                />
                <i
                  :style="{
                    width: `${(stateCount.doing / stateTotal) * 100}%`,
                    background: COLOR.doing,
                  }"
                />
                <i
                  :style="{
                    width: `${(stateCount.todo / stateTotal) * 100}%`,
                    background: COLOR.todo,
                  }"
                />
              </div>
              <div class="note">
                统计口径：销售订单 + 采购申请 +
                {{ order.lanes.length }}×(采购订单 / 收货 / 质检 / 入库) = {{ stateTotal }} 张单据
              </div>
            </div>
          </div>

          <div class="rightcol">
            <div class="backbone">
              <div class="bnode" style="--accent: #2f6bff">
                <div class="bh">
                  <span>销售订单</span>
                  <span class="st done-st">已完成</span>
                </div>
                <div class="bline"><span>单号</span><b>{{ order.no }}</b></div>
                <div class="bline"><span>客户</span><b>{{ order.customer }}</b></div>
                <div class="bline"><span>完成</span><b>{{ order.soTime }}</b></div>
              </div>
              <div class="bconn">1:1<br />→</div>
              <div class="bnode" style="--accent: #0e9f9c">
                <div class="bh">
                  <span>采购申请</span>
                  <span class="st done-st">已完成</span>
                </div>
                <div class="bline"><span>单号</span><b>{{ order.pr }}</b></div>
                <div class="bline"><span>部门</span><b>生产部</b></div>
                <div class="bline"><span>完成</span><b>{{ order.prTime }}</b></div>
              </div>
              <div class="bconn">1:N<br />按供应商<br />拆分 ↓</div>
            </div>

            <div
              class="lanes"
              @wheel.prevent="onWheel"
              @touchstart.passive="onTouchStart"
              @touchend.passive="onTouchEnd"
            >
              <div v-for="(lane, k) in pageLanes" :key="lane.po" class="lane">
                <div class="lane-title">
                  供应商分支 {{ pageStart + k + 1 }} / {{ order.lanes.length }} ·
                  {{ lane.supplier }}
                </div>
                <!-- 鱼骨：每节点上/中/下收进同一外框盒子 -->
                <svg
                  class="fish"
                  viewBox="0 0 1280 160"
                  width="100%"
                  height="160"
                  role="img"
                  :aria-label="`供应商分支追溯鱼骨图 ${lane.supplier}`"
                >
                  <defs>
                    <marker
                      :id="`arw${pageStart + k}`"
                      viewBox="0 0 10 10"
                      refX="9"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M1 1L9 5L1 9" fill="none" stroke="#94A3B8" stroke-width="1.5" />
                    </marker>
                  </defs>
                  <!-- 四阶段主轴：PO → 收货 → 质检 → 入库 -->
                  <line
                    x1="30"
                    y1="80"
                    x2="1250"
                    y2="80"
                    stroke="#94A3B8"
                    stroke-width="2"
                    :marker-end="`url(#arw${pageStart + k})`"
                  />
                  <line
                    x1="245"
                    y1="80"
                    x2="335"
                    y2="80"
                    stroke="#94A3B8"
                    stroke-width="2"
                    :marker-end="`url(#arw${pageStart + k})`"
                  />
                  <line
                    x1="535"
                    y1="80"
                    x2="625"
                    y2="80"
                    stroke="#94A3B8"
                    stroke-width="2"
                    :marker-end="`url(#arw${pageStart + k})`"
                  />
                  <line
                    x1="825"
                    y1="80"
                    x2="915"
                    y2="80"
                    stroke="#94A3B8"
                    stroke-width="2"
                    :marker-end="`url(#arw${pageStart + k})`"
                  />
                  <template v-for="n in fishNodes(lane)" :key="n.cx + n.title">
                    <!-- 外框盒子：节点名 + 单号 + 物料（无彩色状态横条） -->
                    <rect
                      :x="n.cx - 100"
                      y="8"
                      width="200"
                      height="144"
                      rx="10"
                      fill="#FFFFFF"
                      stroke="#E3E8F0"
                    />
                    <rect :x="n.cx - 100" y="8" width="4" height="144" :fill="n.c" />
                    <!-- ① 上：节点标题 -->
                    <circle :cx="n.cx - 84" cy="28" r="4" :fill="n.c" />
                    <text :x="n.cx - 72" y="32" font-size="12" font-weight="600" fill="#111827">
                      {{ n.title }}
                    </text>
                    <text :x="n.cx - 84" y="48" font-size="9" fill="#6B7280">
                      {{ cut(n.sub, 24) }}
                    </text>
                    <line
                      :x1="n.cx - 92"
                      y1="56"
                      :x2="n.cx + 92"
                      y2="56"
                      stroke="#EDF0F5"
                      stroke-width="1"
                    />
                    <!-- ② 中：单号 / 状态 / 时间 -->
                    <text :x="n.cx - 90" y="74" font-size="11" font-weight="600" fill="#111827">
                      {{ n.no }}
                    </text>
                    <text
                      :x="n.cx + 90"
                      y="74"
                      font-size="9"
                      font-weight="600"
                      :fill="COLOR[n.state]"
                      text-anchor="end"
                    >
                      {{ n.status }}
                    </text>
                    <text :x="n.cx - 90" y="92" font-size="9.5" fill="#6B7280">
                      完成 {{ n.time }}
                    </text>
                    <line
                      :x1="n.cx - 92"
                      y1="106"
                      :x2="n.cx + 92"
                      y2="106"
                      stroke="#EDF0F5"
                      stroke-width="1"
                    />
                    <!-- ③ 下：物料 / 明细 -->
                    <text :x="n.cx - 90" y="126" font-size="10" font-weight="600" fill="#111827">
                      {{ cut(matText(lane), 24) }}
                    </text>
                    <text :x="n.cx - 90" y="142" font-size="9" :fill="n.dcolor || '#6B7280'">
                      {{ cut(n.detail, 24) }}
                    </text>
                  </template>
                </svg>
              </div>
            </div>

            <div class="pager">
              <button type="button" :disabled="curPage <= 1" @click="gotoPage(curPage - 1)">
                ← 上一页
              </button>
              <span class="pageinfo">
                第 <b>{{ curPage }}</b> / {{ totalPages }} 页 · 本页 {{ pageLanes.length }} 张采购订单 ·
                共 {{ order.lanes.length }} 张
              </span>
              <button
                type="button"
                :disabled="curPage >= totalPages"
                @click="gotoPage(curPage + 1)"
              >
                下一页 →
              </button>
              <span class="swipehint">滚轮 / 上下滑动可翻页</span>
            </div>
          </div>
        </div>

        <!-- Tab：质量异常跟踪 -->
        <div v-show="activeTab === 'quality'" class="quality-pane">
          <div class="panel warn quality-card">
            <h3>
              质量异常跟踪
              <span class="tag" :class="{ red: !!badLanes.length }">{{
                badLanes.length ? `待处理 ${badLanes.length}` : '无异常'
              }}</span>
            </h3>
            <template v-if="badLanes.length">
              <div v-for="lane in badLanes" :key="lane.iq.no" class="quality-block">
                <div class="row"><span>异常单据</span><b>{{ lane.iq.no }}</b></div>
                <div class="row">
                  <span>物料</span><b>{{ lane.name }} {{ lane.spec }}</b>
                </div>
                <div class="row"><span>供应商</span><b>{{ lane.supplier }}</b></div>
                <div class="row">
                  <span>抽检 / 合格</span><b>{{ lane.iq.sample }} / {{ lane.iq.passed }}</b>
                </div>
                <div class="row">
                  <span>检验结论</span
                  ><b :style="{ color: COLOR.bad }">{{ lane.iq.result }}</b>
                </div>
                <div class="row"><span>关联收货</span><b>{{ lane.gr.no }}</b></div>
                <div class="row"><span>采购订单</span><b>{{ lane.po }}</b></div>
                <div class="note-box">
                  <b :style="{ color: COLOR.bad }">处置要求</b>
                  <span style="color: #6b7280"> · 待补充（示例占位）</span>
                </div>
              </div>
            </template>
            <div v-else class="row"><span>当前订单</span><b>暂无让步接收记录</b></div>
          </div>
        </div>
      </template>

    </div>
  </div>
</template>

<script>
export default { name: 'PurchaseTraceBoardView' }
</script>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  PURCHASE_TRACE_SAMPLE_NOS,
  findPurchaseTraceOrder,
  PURCHASE_TRACE_ORDERS,
} from '@/mock/purchaseTraceBoardSeed'

const PAGE_SIZE = 3
const COLOR = { done: '#16A34A', doing: '#EA9B0B', todo: '#9CA3AF', bad: '#DC2626' }

const route = useRoute()
/** 独立投屏页（无主布局） */
const isStandalone = computed(() => !!route.meta?.standalone)

const query = ref('20261128001')
const msg = ref('')
const msgError = ref(false)
const order = ref(null)
const curPage = ref(1)
/** product=成品追溯；quality=质量异常跟踪 */
const activeTab = ref('product')
const sampleNos = PURCHASE_TRACE_SAMPLE_NOS

let wheelLock = false
let touchY = null

/** 截断过长文案，避免鱼骨图溢出 */
function cut(s, max) {
  const t = String(s ?? '')
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

function matText(lane) {
  return `${lane.code} ${lane.name} ${lane.spec}`
}

/** 单条供应商分支：采购订单 → 收货 → 来料质检 → 采购入库 */
function fishNodes(lane) {
  return [
    {
      cx: 140,
      c: '#7C5CFC',
      title: '采购订单',
      sub: lane.supplier,
      no: lane.po,
      status: lane.poStatus,
      state: lane.poState,
      time: lane.poTime,
      detail: `数量 ${lane.qty}`,
    },
    {
      cx: 430,
      c: '#EA9B0B',
      title: '采购收货',
      sub: lane.gr.wh,
      no: lane.gr.no,
      status: lane.gr.status,
      state: lane.gr.state,
      time: lane.gr.time,
      detail: `实收 ${lane.gr.recv} · ${lane.gr.batch}`,
    },
    {
      cx: 720,
      c: '#16A34A',
      title: '来料质检',
      sub: lane.iq.inspector,
      no: lane.iq.no,
      status: lane.iq.status,
      state: lane.iq.state,
      time: lane.iq.time,
      detail: `抽检 ${lane.iq.sample} / 合格 ${lane.iq.passed} · ${lane.iq.result}`,
      dcolor: COLOR[lane.iq.resultState],
    },
    {
      cx: 1010,
      c: '#0E9F9C',
      title: '采购入库',
      sub: lane.ib.wh,
      no: lane.ib.no,
      status: lane.ib.status,
      state: lane.ib.state,
      time: lane.ib.time,
      detail: `入库 ${lane.ib.qty}`,
    },
  ]
}

const productTag = computed(() => (order.value?.product || '').split(' ')[0] || '')
const bomMaterials = computed(() => (order.value?.lanes || []).map((l) => l.name).join(' / '))

/** 销售订单+采购申请视为已完成，再叠各分支 PO/收货/质检状态 */
const allStates = computed(() => {
  if (!order.value) return []
  const states = ['done', 'done']
  order.value.lanes.forEach((l) => states.push(l.poState, l.gr.state, l.iq.state, l.ib.state))
  return states
})

const stateCount = computed(() => {
  const list = allStates.value
  return {
    done: list.filter((x) => x === 'done').length,
    doing: list.filter((x) => x === 'doing').length,
    todo: list.filter((x) => x === 'todo').length,
  }
})

const stateTotal = computed(() => allStates.value.length || 1)

const badLanes = computed(() =>
  (order.value?.lanes || []).filter((l) => l.iq.resultState === 'bad'),
)

const badCount = computed(() => badLanes.value.length)

const ctxItems = computed(() => {
  if (!order.value) return []
  const suppliers = new Set(order.value.lanes.map((l) => l.supplier)).size
  return [
    { label: '追溯对象', value: order.value.no },
    { label: '采购申请', value: order.value.pr },
    { label: '成品型号', value: order.value.product },
    { label: '采购订单', value: `${order.value.lanes.length} 张（按供应商拆分）` },
    { label: '涉及供应商', value: `${suppliers} 家` },
    {
      label: '异常质检',
      value: `${badCount.value} 笔`,
      color: badCount.value ? COLOR.bad : '#16A34A',
    },
  ]
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil((order.value?.lanes?.length || 0) / PAGE_SIZE)),
)

const pageStart = computed(() => (curPage.value - 1) * PAGE_SIZE)

const pageLanes = computed(() => {
  if (!order.value) return []
  return order.value.lanes.slice(pageStart.value, pageStart.value + PAGE_SIZE)
})

watch(totalPages, (pages) => {
  if (curPage.value > pages) curPage.value = pages
})

/** 加载订单并重置到第 1 页（成功不再展示绿字提示） */
function loadOrder(found) {
  order.value = found.order
  curPage.value = 1
  msgError.value = false
  msg.value = ''
}

function search() {
  const q = query.value.trim()
  if (!q) {
    msgError.value = true
    msg.value = '请先输入销售订单号'
    return
  }
  const found = findPurchaseTraceOrder(q)
  if (!found) {
    msgError.value = true
    msg.value = `未找到与「${q}」匹配的销售订单，可点右侧示例单号试试`
    return
  }
  loadOrder(found)
}

function pickSample(no) {
  query.value = no
  search()
}

function gotoPage(p) {
  curPage.value = Math.min(totalPages.value, Math.max(1, p))
}

function turnPage(delta) {
  gotoPage(curPage.value + delta)
}

function onWheel(e) {
  if (wheelLock) return
  wheelLock = true
  setTimeout(() => {
    wheelLock = false
  }, 420)
  turnPage(e.deltaY > 0 ? 1 : -1)
}

function onTouchStart(e) {
  touchY = e.touches[0].clientY
}

function onTouchEnd(e) {
  if (touchY === null) return
  const dy = e.changedTouches[0].clientY - touchY
  touchY = null
  if (Math.abs(dy) > 35) turnPage(dy < 0 ? 1 : -1)
}

// 进入页默认展示基准示例单
loadOrder({ key: '20261128001', order: PURCHASE_TRACE_ORDERS['20261128001'] })
</script>

<style scoped>
.pt-board {
  height: 100%;
  overflow: auto;
  padding: 10px;
  background: #f4f6fa;
  color: #111827;
  font-family: 'Microsoft YaHei', 'PingFang SC', Arial, sans-serif;
}

.pt-board.is-standalone {
  min-height: 100vh;
}

.board {
  max-width: 1600px;
  min-height: calc(100% - 0px);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.header {
  background: #fff;
  border: 1px solid #e3e8f0;
  border-radius: 12px;
  padding: 9px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.title {
  font-size: 20px;
  font-weight: 700;
}

.subtitle {
  font-size: 11px;
  color: #6b7280;
  flex-basis: 100%;
  margin-top: -4px;
}

.spacer {
  flex: 1;
}

.legend {
  display: flex;
  gap: 14px;
  align-items: center;
  font-size: 11px;
  color: #6b7280;
}

.legend .dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 5px;
}

.legend .dot.done {
  background: #16a34a;
}
.legend .dot.doing {
  background: #ea9b0b;
}
.legend .dot.todo {
  background: #9ca3af;
}

.searchbar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border: 1px solid #e3e8f0;
  border-radius: 12px;
  padding: 8px 12px;
  flex-wrap: wrap;
}

.search-icon {
  width: 14px;
  height: 14px;
  border: 2px solid #94a3b8;
  border-radius: 50%;
  position: relative;
  flex: none;
}

.search-icon:after {
  content: '';
  position: absolute;
  width: 7px;
  height: 2px;
  background: #94a3b8;
  right: -5px;
  bottom: -2px;
  transform: rotate(45deg);
}

.searchbar input {
  flex: 1;
  min-width: 220px;
  border: 1px solid #d7dee8;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
  font-family: inherit;
  outline: none;
}

.searchbar input:focus {
  border-color: #2f6bff;
}

.searchbar > button {
  background: #2f6bff;
  color: #fff;
  border: 0;
  border-radius: 8px;
  padding: 8px 18px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.searchbar > button:hover {
  background: #1e5ae0;
}

.chips {
  display: flex;
  gap: 6px;
}

.chip {
  background: #f4f6fa;
  border: 1px solid #e3e8f0;
  color: #6b7280;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 11px;
  cursor: pointer;
}

.chip:hover {
  border-color: #2f6bff;
  color: #2f6bff;
}

.msg {
  font-size: 11px;
  min-height: 14px;
  margin: 0 2px;
  color: #16a34a;
}

.msg.err {
  color: #dc2626;
}

.view-tabs {
  display: flex;
  gap: 0;
  background: #fff;
  border: 1px solid #e3e8f0;
  border-radius: 10px;
  padding: 4px;
  width: fit-content;
}

.view-tab {
  border: 0;
  background: transparent;
  padding: 6px 16px;
  font-size: 13px;
  font-weight: 600;
  color: #6b7280;
  border-radius: 8px;
  cursor: pointer;
  font-family: inherit;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.view-tab.active {
  background: #eef2ff;
  color: #2f6bff;
}

.tab-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: #fee2e2;
  color: #dc2626;
  font-size: 11px;
  line-height: 16px;
  text-align: center;
}

.ctx {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  background: #fff;
  border: 1px solid #e3e8f0;
  border-radius: 10px;
}

.ctx > div {
  padding: 7px 12px;
  border-right: 1px solid #edf0f5;
}

.ctx > div:last-child {
  border-right: 0;
}

.ctx label {
  display: block;
  font-size: 10px;
  color: #6b7280;
  margin-bottom: 2px;
}

.ctx strong {
  font-size: 12px;
  font-weight: 600;
}

.main {
  display: grid;
  grid-template-columns: 370px 1fr;
  gap: 10px;
  flex: 1;
}

.side {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel {
  background: #fff;
  border: 1px solid #e8ecf3;
  border-radius: 12px;
  padding: 10px 12px;
  border-left: 4px solid #2f6bff;
}

.panel.warn {
  border-left-color: #dc2626;
}

.panel h3 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tag {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 9px;
  background: #eef2ff;
  color: #2f6bff;
}

.tag.red {
  background: #fee2e2;
  color: #dc2626;
}

.row {
  display: flex;
  font-size: 11px;
  margin-bottom: 4px;
}

.row span {
  width: 82px;
  color: #6b7280;
  flex: none;
}

.row b {
  font-weight: 600;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: #6b7280;
  margin: 8px 0 4px;
}

.progress {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
}

.progress i {
  display: block;
  height: 8px;
}

.note {
  font-size: 10px;
  color: #9ca3af;
  margin-top: 6px;
}

.note-box {
  background: #fef2f2;
  border-radius: 8px;
  padding: 7px 10px;
  margin-top: 8px;
  font-size: 11px;
}

.quality-pane {
  flex: 1;
}

.quality-card {
  max-width: 720px;
}

.quality-block + .quality-block {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #f0d0d0;
}

.rightcol {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.backbone {
  display: flex;
  align-items: stretch;
  gap: 8px;
  background: #fff;
  border: 1px solid #e8ecf3;
  border-radius: 12px;
  padding: 8px 12px;
}

.bnode {
  flex: 1;
  min-width: 0;
  border: 1px solid #e3e8f0;
  border-left: 4px solid var(--accent);
  border-radius: 8px;
  padding: 6px 10px;
}

.bh {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 3px;
}

.bline {
  display: flex;
  font-size: 10.5px;
  line-height: 1.45;
}

.bline span {
  width: 38px;
  color: #6b7280;
  flex: none;
}

.bline b {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bconn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #6b7280;
  flex: none;
  min-width: 44px;
  text-align: center;
}

.st.done-st {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 9px;
  background: #e7f6ec;
  color: #16a34a;
  white-space: nowrap;
}

.lanes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 2px 0;
  flex-wrap: wrap;
}

.pager button {
  background: #fff;
  color: #2f6bff;
  border: 1px solid #d7dee8;
  border-radius: 7px;
  padding: 5px 14px;
  font-size: 11px;
  cursor: pointer;
  font-family: inherit;
}

.pager button:hover:not(:disabled) {
  background: #eef2ff;
}

.pager button:disabled {
  color: #b9c2cf;
  border-color: #e8ecf3;
  cursor: not-allowed;
}

.pageinfo {
  font-size: 11px;
  color: #6b7280;
}

.swipehint {
  font-size: 10px;
  color: #9ca3af;
}

.lane {
  background: #fff;
  border: 1px solid #e8ecf3;
  border-radius: 12px;
  padding: 8px 12px 6px;
}

.lane-title {
  font-size: 10px;
  color: #9ca3af;
  margin-bottom: 6px;
}

@media (max-width: 1100px) {
  .main {
    grid-template-columns: 1fr;
  }
  .ctx {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
