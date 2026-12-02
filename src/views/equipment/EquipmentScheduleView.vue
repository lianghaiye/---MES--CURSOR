<template>
  <div class="eq-page">
    <div class="toolbar-row">
      <a-button type="primary" size="small" @click="openCreate">
        <PlusOutlined />
        新建调度规则
      </a-button>
    </div>

    <div class="table-card">
      <div class="section-head">
        生产日历（点击切换：生产日 → 休息日 → 停线日 → 默认）
        <span class="cal-legend">
          <i class="lg work" />生产日
          <i class="lg rest" />休息日
          <i class="lg stop" />停线日
        </span>
      </div>
      <div class="cal-nav">
        <a-button size="small" @click="shiftMonth(-1)">上月</a-button>
        <b>{{ monthLabel }}</b>
        <a-button size="small" @click="shiftMonth(1)">下月</a-button>
      </div>
      <div class="cal-weekhd">
        <span v-for="w in weekNames" :key="w">{{ w }}</span>
      </div>
      <div class="cal-grid">
        <button
          v-for="cell in monthCells"
          :key="cell.key"
          type="button"
          class="cal-cell"
          :class="[cell.typeClass, { muted: !cell.inMonth, today: cell.isToday }]"
          :disabled="!cell.inMonth"
          @click="onCycleDay(cell.date)"
        >
          <span class="d">{{ cell.day }}</span>
          <span class="t">{{ cell.typeLabel }}</span>
        </button>
      </div>
      <div class="cal-tip">休息日 / 停线日自动跳过任务生成；仅「生产日」执行调度。</div>
    </div>

    <div class="table-card">
      <a-table
        :columns="columns"
        :data-source="list"
        row-key="id"
        size="small"
        bordered
        :pagination="false"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'index'">{{ index + 1 }}</template>
          <template v-else-if="column.key === 'kind'">
            <a-tag>{{ record.kind }}</a-tag>
          </template>
          <template v-else-if="column.key === 'enabled'">
            <a-switch
              size="small"
              :checked="record.enabled"
              @change="(v) => toggleEnabled(record, v)"
            />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="runNow(record)">立即执行</a-button>
              <a-button type="link" size="small" @click="openEdit(record)">编辑</a-button>
              <a-button type="link" size="small" danger @click="handleDelete(record)">删除</a-button>
            </a-space>
          </template>
          <template v-else>
            {{ cell(record, column) }}
          </template>
        </template>
      </a-table>
    </div>

    <div class="table-card">
      <div class="section-head">最近执行日志</div>
      <a-table
        :columns="logColumns"
        :data-source="logs"
        row-key="id"
        size="small"
        bordered
        :pagination="{ pageSize: 8, size: 'small' }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.dataIndex">
            {{ record[column.dataIndex] || '—' }}
          </template>
        </template>
      </a-table>
    </div>

    <ScheduleFormModal v-model:open="modalOpen" :record="editRecord" @saved="tick++" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import dayjs from 'dayjs'
import { Modal, message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import { CALENDAR_DAY_TYPE } from '@/mock/equipmentSeed'
import {
  cycleCalendarDay,
  deleteSchedule,
  equipmentState,
  getCalendarDayType,
  listScheduleLogs,
  listSchedules,
  runScheduleNow,
  updateSchedule,
} from '@/store/equipmentStore'
import ScheduleFormModal from './components/ScheduleFormModal.vue'

const tick = ref(0)
const modalOpen = ref(false)
const editRecord = ref(null)
const monthCursor = ref(dayjs().startOf('month'))
const weekNames = ['一', '二', '三', '四', '五', '六', '日']

const monthLabel = computed(() => monthCursor.value.format('YYYY年MM月'))

const monthCells = computed(() => {
  void tick.value
  void Object.keys(equipmentState.calendarDays).length
  const start = monthCursor.value.startOf('month')
  const end = monthCursor.value.endOf('month')
  // dayjs: 0=周日；网格从周一开始
  const pad = (start.day() + 6) % 7
  const cells = []
  for (let i = 0; i < pad; i += 1) {
    cells.push({
      key: `pad-${i}`,
      inMonth: false,
      day: '',
      date: '',
      typeLabel: '',
      typeClass: '',
      isToday: false,
    })
  }
  let cur = start
  while (cur.isBefore(end) || cur.isSame(end, 'day')) {
    const date = cur.format('YYYY-MM-DD')
    const type = getCalendarDayType(date)
    cells.push({
      key: date,
      inMonth: true,
      day: cur.date(),
      date,
      typeLabel: type,
      typeClass:
        type === CALENDAR_DAY_TYPE.REST
          ? 'rest'
          : type === CALENDAR_DAY_TYPE.STOP
            ? 'stop'
            : 'work',
      isToday: date === dayjs().format('YYYY-MM-DD'),
    })
    cur = cur.add(1, 'day')
  }
  return cells
})

function shiftMonth(delta) {
  monthCursor.value = monthCursor.value.add(delta, 'month')
}

function onCycleDay(date) {
  if (!date) return
  cycleCalendarDay(date)
  tick.value += 1
}

const columns = [
  { title: '序号', key: 'index', width: 56, align: 'center' },
  { title: '规则名称', dataIndex: 'name', width: 180 },
  { title: '类型', key: 'kind', width: 90 },
  { title: '时间点', dataIndex: 'time', width: 90 },
  { title: '启用', key: 'enabled', width: 80 },
  { title: '上次执行', dataIndex: 'lastRunAt', width: 160 },
  { title: '结果', dataIndex: 'lastResult', ellipsis: true },
  { title: '操作', key: 'action', width: 200 },
]

const logColumns = [
  { title: '时间', dataIndex: 'time', width: 160 },
  { title: '类型', dataIndex: 'kind', width: 80 },
  { title: '生成数', dataIndex: 'count', width: 80 },
  { title: '触发', dataIndex: 'by', width: 100 },
  { title: '状态', dataIndex: 'status', width: 80 },
]

const list = computed(() => {
  void tick.value
  void equipmentState.schedules.length
  return listSchedules()
})

const logs = computed(() => {
  void tick.value
  void equipmentState.scheduleLogs.length
  return listScheduleLogs()
})

function cell(record, column) {
  const v = record[column.dataIndex]
  return v != null && String(v).trim() !== '' ? v : '—'
}

function openCreate() {
  editRecord.value = null
  modalOpen.value = true
}
function openEdit(record) {
  editRecord.value = { ...record }
  modalOpen.value = true
}

function toggleEnabled(record, v) {
  updateSchedule(record.id, { enabled: v })
  tick.value += 1
}

function runNow(record) {
  const res = runScheduleNow(record.id)
  if (!res.ok) {
    message.warning(res.message)
    return
  }
  message.success(res.message || '执行完成')
  tick.value += 1
}

function handleDelete(record) {
  Modal.confirm({
    title: '确认删除该规则？',
    content: record.name,
    okText: '删除',
    okType: 'danger',
    onOk() {
      const res = deleteSchedule(record.id)
      if (!res.ok) {
        message.warning(res.message)
        return
      }
      message.success('已删除')
      tick.value += 1
    },
  })
}
</script>

<style lang="less" scoped>
@import './equipment-page.less';
.section-head {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.cal-legend {
  font-size: 12px;
  font-weight: 400;
  color: #4e5969;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  .lg {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    display: inline-block;
  }
  .lg.work {
    background: #e6f4ff;
    border: 1px solid #91caff;
  }
  .lg.rest {
    background: #f5f5f5;
    border: 1px solid #d9d9d9;
  }
  .lg.stop {
    background: #fff7e6;
    border: 1px solid #ffd591;
  }
}
.cal-nav {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.cal-weekhd {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin-bottom: 6px;
  span {
    text-align: center;
    font-size: 12px;
    color: #8b95a7;
  }
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}
.cal-cell {
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  background: #fff;
  min-height: 52px;
  padding: 4px 6px;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  &.muted {
    visibility: hidden;
    pointer-events: none;
  }
  &.today {
    border-color: #1677ff;
  }
  &.work {
    background: #e6f4ff;
  }
  &.rest {
    background: #fafafa;
  }
  &.stop {
    background: #fff7e6;
  }
  .d {
    display: block;
    font-weight: 600;
    font-size: 13px;
  }
  .t {
    font-size: 11px;
    color: #4e5969;
  }
}
.cal-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #8b95a7;
}
</style>
