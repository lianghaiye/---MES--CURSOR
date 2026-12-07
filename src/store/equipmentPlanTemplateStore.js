/**
 * 设备维保模板 Store（业务类型 bizScope = 点检 | 保养）
 */
import { reactive } from 'vue'
import dayjs from 'dayjs'
import {
  EQUIPMENT_PLAN_BIZ_SCOPE,
  cloneEquipmentPlanTemplates,
  createEquipmentPlanTemplate,
  filterEquipmentPlanTemplates,
  metricToPlanField,
  nextEquipmentPlanTemplateCode,
  planTemplateToLegacyMaintainPlan,
  planTemplateToLegacyStandard,
} from '@/mock/equipmentPlanTemplate'
import { pickMetricFieldsForPlan } from '@/store/equipmentMetricLibraryStore'

const SEED_KEY = 'i_doms_equipment_plan_template_seed_v'
/** v2：适用范围 global|single|category + 整单结论 sheetPassRule */
const SEED_VERSION = '2'

function nowText() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

function initTemplates() {
  try {
    if (localStorage.getItem(SEED_KEY) !== SEED_VERSION) {
      localStorage.setItem(SEED_KEY, SEED_VERSION)
      return cloneEquipmentPlanTemplates()
    }
  } catch {
    /* ignore */
  }
  return cloneEquipmentPlanTemplates()
}

export const equipmentPlanTemplateState = reactive({
  templates: initTemplates(),
})

export function ensureEquipmentPlanTemplateSeed() {
  if (!equipmentPlanTemplateState.templates.length) {
    equipmentPlanTemplateState.templates.splice(
      0,
      0,
      ...cloneEquipmentPlanTemplates(),
    )
    try {
      localStorage.setItem(SEED_KEY, SEED_VERSION)
    } catch {
      /* ignore */
    }
    return true
  }
  return false
}

export function listEquipmentPlanTemplates(filters = {}) {
  return filterEquipmentPlanTemplates(equipmentPlanTemplateState.templates, filters)
}

export function getEquipmentPlanTemplateById(id) {
  return equipmentPlanTemplateState.templates.find((t) => t.id === id) || null
}

export function addEquipmentPlanTemplate(payload = {}, operator = 'admin1') {
  const bizScope =
    payload.bizScope === EQUIPMENT_PLAN_BIZ_SCOPE.MAINTAIN
      ? EQUIPMENT_PLAN_BIZ_SCOPE.MAINTAIN
      : EQUIPMENT_PLAN_BIZ_SCOPE.INSP
  if (!String(payload.name || '').trim()) return { ok: false, message: '请输入方案名称' }
  const fields = Array.isArray(payload.fields) ? payload.fields : []
  if (!fields.length) return { ok: false, message: '请至少从指标库添加一个指标' }
  const now = nowText()
  const row = createEquipmentPlanTemplate({
    ...payload,
    id: `eq-pt-${Date.now()}`,
    code:
      String(payload.code || '').trim() ||
      nextEquipmentPlanTemplateCode(equipmentPlanTemplateState.templates, bizScope),
    bizScope,
    fields,
    // 对齐质检：新建默认停用，列表启用后再参与任务生成
    status: payload.status === '启用' ? '启用' : '停用',
    creator: operator,
    createdAt: now,
    updater: operator,
    updatedAt: now,
  })
  equipmentPlanTemplateState.templates.unshift(row)
  return { ok: true, template: row }
}

export function updateEquipmentPlanTemplate(id, payload = {}, operator = 'admin1') {
  const row = getEquipmentPlanTemplateById(id)
  if (!row) return { ok: false, message: '方案不存在' }
  const fields = Array.isArray(payload.fields) ? payload.fields : row.fields
  if (!fields.length) return { ok: false, message: '请至少保留一个指标' }
  const next = createEquipmentPlanTemplate({
    ...row,
    ...payload,
    id: row.id,
    fields,
    creator: row.creator,
    createdAt: row.createdAt,
    updater: operator,
    updatedAt: nowText(),
  })
  Object.assign(row, next)
  return { ok: true, template: row }
}

export function toggleEquipmentPlanTemplateStatus(id, operator = 'admin1') {
  const row = getEquipmentPlanTemplateById(id)
  if (!row) return { ok: false, message: '方案不存在' }
  row.status = row.status === '启用' ? '停用' : '启用'
  row.updater = operator
  row.updatedAt = nowText()
  return { ok: true, template: row }
}

export function deleteEquipmentPlanTemplate(id) {
  const row = getEquipmentPlanTemplateById(id)
  if (!row) return { ok: false, message: '方案不存在' }
  if (row.status === '启用') return { ok: false, message: '请先停用后再删除' }
  const idx = equipmentPlanTemplateState.templates.findIndex((t) => t.id === id)
  if (idx < 0) return { ok: false, message: '方案不存在' }
  equipmentPlanTemplateState.templates.splice(idx, 1)
  return { ok: true }
}

/** 启用中的点检方案（旧 standard 形态，供任务生成） */
export function listEnabledInspectionPlanAsStandards() {
  return listEquipmentPlanTemplates({
    bizScope: EQUIPMENT_PLAN_BIZ_SCOPE.INSP,
    status: '启用',
  }).map(planTemplateToLegacyStandard)
}

/** 启用中的保养方案（旧 plan 形态） */
export function listEnabledMaintainPlansFromTemplates() {
  return listEquipmentPlanTemplates({
    bizScope: EQUIPMENT_PLAN_BIZ_SCOPE.MAINTAIN,
    status: '启用',
  }).map(planTemplateToLegacyMaintainPlan)
}

/** 从指标库挑入方案 fields（按业务类型过滤场景） */
export function pickMetricsIntoPlanFields(libraryIds = [], currentFields = [], bizScope = '') {
  const { added, skipped } = pickMetricFieldsForPlan(libraryIds, currentFields, bizScope)
  const start = currentFields.length
  const normalized = added.map((snap, i) =>
    metricToPlanField(
      {
        id: snap.libraryFieldId || snap.id,
        code: snap.code,
        name: snap.name,
        type: snap.type,
        required: snap.required,
        options: snap.options,
        optionRows: snap.optionRows,
        judgeRule: snap.judgeRule,
        standardMin: snap.standardMin,
        standardMax: snap.standardMax,
        standardValue: snap.standardValue,
        passOptions: snap.passOptions,
        standardText: snap.standardText,
        withUnit: snap.withUnit,
        unit: snap.unit,
        unitPosition: snap.unitPosition,
        allowDecimal: snap.allowDecimal,
        children: snap.children,
        part: snap.part,
        method: snap.method,
        description: snap.description,
        placeholder: snap.placeholder,
      },
      start + i,
    ),
  )
  return { ok: true, added: normalized, skipped }
}
