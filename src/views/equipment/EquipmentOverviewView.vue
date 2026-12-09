<template>
  <div class="eq-page overview-page">
    <!-- 页头：对齐原型「定时任务 + 发起报修」 -->
    <div class="page-head">
      <div>
        <h1 class="page-title">设备概览</h1>
        <p class="page-desc">设备状态、今日点检保养任务与维修进展一屏总览</p>
      </div>
      <a-space :size="8">
        <a-button size="small" @click="exportToMiniapp">同步到小程序</a-button>
        <a-button size="small" @click="$router.push('/equipment/schedules')">定时任务配置</a-button>
        <a-button type="primary" size="small" @click="openRepair">发起报修</a-button>
      </a-space>
    </div>

    <!-- KPI 四卡 -->
    <a-row :gutter="[12, 8]">
      <a-col :xs="12" :sm="12" :md="6">
        <div class="kpi-card" @click="$router.push('/equipment/devices')">
          <div class="kpi-label">设备总数</div>
          <div class="kpi-num">
            {{ o.deviceTotal }}<small>台</small>
          </div>
          <div class="kpi-ft">
            已贴码 <b>{{ o.qrCovered }}</b> 台 · 覆盖率
            {{ o.deviceTotal ? Math.round((o.qrCovered / o.deviceTotal) * 100) : 0 }}%
          </div>
        </div>
      </a-col>
      <a-col :xs="12" :sm="12" :md="6">
        <div class="kpi-card accent-teal" @click="$router.push('/equipment/devices')">
          <div class="kpi-label">设备完好率</div>
          <div class="kpi-num">
            {{ o.intactRate }}<small>%</small>
          </div>
          <div class="kpi-ft">
            在用 <b>{{ o.inUse }}</b> · 闲置 <b>{{ o.idle }}</b> · 故障
            <b>{{ o.fault || 0 }}</b> · 维修 <b>{{ o.repairing }}</b>
          </div>
        </div>
      </a-col>
      <a-col :xs="12" :sm="12" :md="6">
        <div class="kpi-card accent-amber" @click="$router.push('/equipment/inspection-tasks')">
          <div class="kpi-label">今日任务</div>
          <div class="kpi-num">
            {{ o.todayTaskTotal }}<small>项</small>
          </div>
          <div class="kpi-ft">
            已完成 <b>{{ o.todayTaskDone }}</b> 项 · 待执行
            <b>{{ o.todayTaskPending }}</b> 项
          </div>
        </div>
      </a-col>
      <a-col :xs="12" :sm="12" :md="6">
        <div class="kpi-card accent-red" @click="$router.push('/equipment/repair-orders')">
          <div class="kpi-label">待处理报修</div>
          <div class="kpi-num">
            {{ o.openRepairCount }}<small>单</small>
          </div>
          <div class="kpi-ft">
            待派工 <b>{{ o.pendingRepair }}</b> 单 · 未关闭合计
            <b>{{ o.openRepairCount }}</b>
          </div>
        </div>
      </a-col>
    </a-row>

    <a-row :gutter="[12, 8]" class="main-grid">
      <!-- 左列 -->
      <a-col :xs="24" :lg="14">
        <div class="panel-card">
          <div class="panel-head">
            <span>今日任务执行进度</span>
            <span class="sub">{{ o.updatedAt }} 更新</span>
          </div>
          <div class="panel-body">
            <div class="progress-row">
              <div class="nm">点检任务</div>
              <a-progress
                :percent="pct(o.inspDone, o.inspTotal)"
                :show-info="false"
                size="small"
                stroke-color="#2563eb"
              />
              <div class="vl">{{ o.inspDone }} / {{ o.inspTotal }}</div>
            </div>
            <div class="progress-row">
              <div class="nm">保养任务</div>
              <a-progress
                :percent="pct(o.maintainDone, o.maintainTotal)"
                :show-info="false"
                size="small"
                stroke-color="#0d9488"
              />
              <div class="vl">{{ o.maintainDone }} / {{ o.maintainTotal }}</div>
            </div>
            <div class="progress-row">
              <div class="nm">异常闭环</div>
              <a-progress
                :percent="pct(o.loopDone, o.loopTotal)"
                :show-info="false"
                size="small"
                stroke-color="#d97706"
              />
              <div class="vl">{{ o.loopDone }} / {{ o.loopTotal }}</div>
            </div>
            <div class="hint-bar">
              调度引擎按点检/保养方案生成任务；可在「定时任务」配置生产日历与立即执行，扫码演示见「扫码演示」。
            </div>
          </div>
        </div>

        <div class="panel-card" style="margin-top: 8px">
          <div class="panel-head">
            <span>待处理报修</span>
            <a-button type="link" size="small" @click="$router.push('/equipment/repair-orders')">
              全部记录 ›
            </a-button>
          </div>
          <div class="panel-body list-body">
            <div v-if="!o.openRepairs.length" class="empty">暂无待处理报修</div>
            <div v-for="r in o.openRepairs" :key="r.id" class="list-item">
              <div class="ico">⚑</div>
              <div class="tt">
                <b>{{ r.deviceName }} · {{ faultShort(r) }}</b>
                <span>{{ r.orderNo }} · {{ r.reporter }} {{ formatTime(r.reportedAt) }}</span>
              </div>
              <a-tag :color="repairColor(r.status)" size="small">{{ r.status }}</a-tag>
            </div>
          </div>
        </div>
      </a-col>

      <!-- 右列 -->
      <a-col :xs="24" :lg="10">
        <div class="panel-card">
          <div class="panel-head"><span>设备状态分布</span></div>
          <div class="panel-body donut-wrap">
            <div
              class="donut"
              :style="{ background: donutBg }"
            >
              <div class="donut-c">
                <b>{{ o.intactRate }}%</b>
                <span>完好率</span>
              </div>
            </div>
            <div class="legend">
              <div>
                <i style="background: #16a34a" />在用 <b>{{ o.inUse }}</b>
              </div>
              <div>
                <i style="background: #f59e0b" />闲置 <b>{{ o.idle }}</b>
              </div>
              <div>
                <i style="background: #a855f7" />故障 <b>{{ o.fault || 0 }}</b>
              </div>
              <div>
                <i style="background: #dc2626" />维修 <b>{{ o.repairing }}</b>
              </div>
            </div>
          </div>
        </div>

        <div class="panel-card impact-card" style="margin-top: 8px">
          <div class="panel-head">
            <span>影响生产异常</span>
            <a-button type="link" size="small" @click="$router.push('/equipment/inspection-tasks')">
              点检任务 ›
            </a-button>
          </div>
          <div class="panel-body list-body">
            <div v-if="!(o.impactProductionAlerts || []).length" class="empty">暂无影响生产的异常</div>
            <div
              v-for="row in o.impactProductionAlerts || []"
              :key="row.id"
              class="list-item impact-item"
            >
              <div class="ico danger">!</div>
              <div class="tt">
                <b>{{ row.deviceName || row.deviceCode }} · {{ row.orderNo }}</b>
                <span>{{ row.planDate }} · {{ row.assignText || '—' }}</span>
              </div>
              <a-tag color="error" size="small">影响生产</a-tag>
            </div>
          </div>
        </div>

        <div class="panel-card" style="margin-top: 8px">
          <div class="panel-head">
            <span>最近扫码动态</span>
            <span class="sub">小程序 / 执行回写</span>
          </div>
          <div class="panel-body list-body">
            <div v-if="!o.recentActivities.length" class="empty">暂无动态，执行点检/保养后会出现</div>
            <div v-for="(a, i) in o.recentActivities" :key="i" class="list-item">
              <div class="avatar">{{ (a.who || '?').slice(0, 1) }}</div>
              <div class="tt">
                <b>{{ a.text }}</b>
                <span>{{ a.who }} · {{ formatTime(a.time) }}</span>
              </div>
              <a-tag :color="a.tagColor" size="small">{{ a.tag }}</a-tag>
            </div>
          </div>
        </div>
      </a-col>
    </a-row>

    <RepairFormModal v-model:open="repairOpen" @saved="onRepairSaved" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { REPAIR_STATUS } from '@/mock/equipmentSeed'
import { equipmentState, getEquipmentOverview } from '@/store/equipmentStore'
import RepairFormModal from './components/RepairFormModal.vue'

const router = useRouter()
const repairOpen = ref(false)

const o = computed(() => {
  void equipmentState.devices.length
  void equipmentState.inspectionTasks.length
  void equipmentState.maintainOrders.length
  void equipmentState.repairOrders.length
  return getEquipmentOverview()
})

/** 环形图：在用绿 / 闲置黄 / 故障紫 / 维修红 */
const donutBg = computed(() => {
  const fault = o.value.fault || 0
  const total = Math.max(o.value.inUse + o.value.idle + fault + o.value.repairing, 1)
  const p1 = (o.value.inUse / total) * 100
  const p2 = p1 + (o.value.idle / total) * 100
  const p3 = p2 + (fault / total) * 100
  return `conic-gradient(#16a34a 0 ${p1}%, #f59e0b ${p1}% ${p2}%, #a855f7 ${p2}% ${p3}%, #dc2626 ${p3}% 100%)`
})

function pct(done, total) {
  if (!total) return 0
  return Math.min(100, Math.round((done / total) * 100))
}

function formatTime(t) {
  if (!t) return '—'
  return dayjs(t).isValid() ? dayjs(t).format('MM-DD HH:mm') : String(t)
}

function faultShort(r) {
  const s = String(r.faultDesc || r.source || '故障').trim()
  return s.length > 12 ? `${s.slice(0, 12)}…` : s
}

function repairColor(status) {
  if (status === REPAIR_STATUS.PENDING) return 'error'
  if (status === REPAIR_STATUS.DOING) return 'warning'
  if (status === REPAIR_STATUS.ACCEPT) return 'processing'
  return 'default'
}

function openRepair() {
  repairOpen.value = true
}

/** 导出设备+班组数据到剪贴板，供小程序 H5「导入 WEB 数据」使用（跨端口不同源） */
async function exportToMiniapp() {
  try {
    const equipmentRaw = localStorage.getItem('i_doms_equipment_v1')
    if (!equipmentRaw) {
      message.warning('本地暂无设备数据')
      return
    }
    let equipment
    try {
      equipment = JSON.parse(equipmentRaw)
    } catch {
      message.error('设备数据损坏，无法导出')
      return
    }
    let employeeGroups = null
    try {
      const g = localStorage.getItem('i_doms_employee_groups')
      employeeGroups = g ? JSON.parse(g) : null
    } catch {
      employeeGroups = null
    }
    const payload = JSON.stringify({ equipment, employeeGroups })
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload)
    } else {
      const ta = document.createElement('textarea')
      ta.value = payload
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    const insp = (equipment.inspectionTasks || []).length
    const main = (equipment.maintainOrders || []).length
    const repair = (equipment.repairOrders || []).length
    message.success(
      `已复制到剪贴板（点巡 ${insp} / 保养 ${main} / 维修 ${repair}）。请打开小程序 H5 → 设备任务 →「导入 WEB 数据」`,
    )
  } catch (e) {
    message.error(e?.message || '导出失败')
  }
}

function onRepairSaved() {
  repairOpen.value = false
  router.push('/equipment/repair-orders')
}
</script>

<style lang="less" scoped>
@import './equipment-page.less';

.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
}
.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1f2329;
}
.page-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: #8b95a7;
}

.kpi-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 14px 16px;
  cursor: pointer;
  transition: box-shadow 0.15s;
  height: 100%;
  &:hover {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }
}
.kpi-label {
  font-size: 12px;
  color: #8b95a7;
}
.kpi-num {
  font-size: 26px;
  font-weight: 600;
  margin-top: 6px;
  line-height: 1.15;
  color: #1f2329;
  small {
    font-size: 13px;
    font-weight: 500;
    color: #8b95a7;
    margin-left: 4px;
  }
}
.kpi-ft {
  margin-top: 6px;
  font-size: 12px;
  color: #8b95a7;
  b {
    color: #4e5969;
    font-weight: 600;
  }
}
.accent-teal .kpi-num {
  color: #0f766e;
}
.accent-amber .kpi-num {
  color: #b45309;
}
.accent-red .kpi-num {
  color: #dc2626;
}

.main-grid {
  margin-top: 0;
}

.panel-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
  .sub {
    font-size: 12px;
    font-weight: 400;
    color: #8b95a7;
  }
}
.panel-body {
  padding: 14px 16px;
}
.list-body {
  padding: 4px 16px 12px;
}

.progress-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  .nm {
    width: 72px;
    flex: 0 0 72px;
    font-size: 13px;
    color: #4e5969;
  }
  :deep(.ant-progress) {
    flex: 1;
    margin: 0;
  }
  .vl {
    width: 56px;
    flex: 0 0 56px;
    text-align: right;
    font-size: 12px;
    color: #8b95a7;
  }
}

.hint-bar {
  margin-top: 4px;
  padding: 8px 12px;
  background: #f0f7ff;
  border: 1px solid #d8e7ff;
  border-radius: 8px;
  font-size: 12px;
  color: #1e4fae;
  line-height: 1.55;
}

.list-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed #f0f0f0;
  &:last-child {
    border-bottom: 0;
  }
  .ico,
  .avatar {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: #eaf0ff;
    color: #1d4ed8;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 600;
    flex: 0 0 28px;
  }
  .ico.danger {
    background: #fff1f0;
    color: #cf1322;
  }
  .tt {
    flex: 1;
    min-width: 0;
    line-height: 1.35;
    b {
      display: block;
      font-size: 13px;
      color: #1f2329;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    span {
      font-size: 11px;
      color: #8b95a7;
    }
  }
}
.empty {
  padding: 16px 0;
  text-align: center;
  color: #8b95a7;
  font-size: 13px;
}

.donut-wrap {
  display: flex;
  gap: 20px;
  align-items: center;
}
.donut {
  width: 118px;
  height: 118px;
  border-radius: 50%;
  position: relative;
  flex: 0 0 118px;
  &:after {
    content: '';
    position: absolute;
    inset: 16px;
    background: #fff;
    border-radius: 50%;
  }
}
.donut-c {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  b {
    font-size: 20px;
    font-weight: 700;
    line-height: 1;
  }
  span {
    font-size: 11px;
    color: #8b95a7;
    margin-top: 4px;
  }
}
.legend {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13px;
  color: #4e5969;
  div {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  i {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    display: block;
  }
  b {
    margin-left: auto;
    font-weight: 600;
    color: #1f2329;
    min-width: 24px;
    text-align: right;
  }
}
</style>
