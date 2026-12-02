<template>
  <div class="eq-page">
    <a-row :gutter="[12, 12]" class="kpi-row">
      <a-col :xs="12" :sm="8" :md="6" v-for="item in kpis" :key="item.label">
        <div class="kpi-card" @click="item.path && $router.push(item.path)">
          <div class="kpi-label">{{ item.label }}</div>
          <div class="kpi-num" :style="{ color: item.color || '#1f2329' }">{{ item.value }}</div>
          <div class="kpi-ft">{{ item.ft }}</div>
        </div>
      </a-col>
    </a-row>

    <div class="table-card">
      <div class="section-head">快捷入口</div>
      <a-space wrap>
        <a-button size="small" @click="$router.push('/equipment/categories')">设备分类</a-button>
        <a-button size="small" @click="$router.push('/equipment/devices')">设备台账</a-button>
        <a-button size="small" @click="$router.push('/equipment/inspection-items')">点检项</a-button>
        <a-button size="small" @click="$router.push('/equipment/inspection-standards')"
          >点检方案</a-button
        >
        <a-button size="small" @click="$router.push('/equipment/maintain-items')">保养项</a-button>
        <a-button size="small" @click="$router.push('/equipment/maintain-plans')">保养方案</a-button>
        <a-button size="small" @click="$router.push('/equipment/schedules')">定时任务</a-button>
        <a-button size="small" type="primary" @click="$router.push('/equipment/miniapp')"
          >扫码演示</a-button
        >
      </a-space>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { equipmentState, getEquipmentOverview } from '@/store/equipmentStore'

const overview = computed(() => {
  void equipmentState.devices.length
  void equipmentState.inspectionTasks.length
  void equipmentState.maintainOrders.length
  void equipmentState.repairOrders.length
  return getEquipmentOverview()
})

const kpis = computed(() => {
  const o = overview.value
  return [
    {
      label: '设备总数',
      value: o.deviceTotal,
      ft: `在用 ${o.inUse} · 闲置 ${o.idle}`,
      path: '/equipment/devices',
    },
    {
      label: '维修中设备',
      value: o.repairing,
      ft: '台账状态联动',
      color: '#dc2626',
      path: '/equipment/devices',
    },
    {
      label: '今日待点检',
      value: o.pendingInsp,
      ft: '点检任务',
      color: '#2563eb',
      path: '/equipment/inspection-tasks',
    },
    {
      label: '待保养工单',
      value: o.pendingMaintain,
      ft: '保养工单',
      path: '/equipment/maintain-orders',
    },
    {
      label: '待派工维修',
      value: o.pendingRepair,
      ft: '维修工单',
      color: '#d97706',
      path: '/equipment/repair-orders',
    },
  ]
})
</script>

<style lang="less" scoped>
@import './equipment-page.less';

.kpi-card {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 14px 16px;
  cursor: pointer;
  transition: box-shadow 0.15s;
  &:hover {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }
}
.kpi-label {
  font-size: 12px;
  color: #8b95a7;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  margin-top: 6px;
  line-height: 1.2;
}
.kpi-ft {
  margin-top: 4px;
  font-size: 12px;
  color: #8b95a7;
}
.section-head {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: #1f2329;
}
</style>
