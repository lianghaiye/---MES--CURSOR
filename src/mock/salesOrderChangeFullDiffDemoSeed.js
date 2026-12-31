/**
 * 订单变更「全字段改动」演示：
 * - 基本信息 ORDER_CHANGE_HEADER_KEYS 每一项原/新都不同 → 详情橙色「原→新」
 * - 明细数量/交期/税率/单价/折扣/补充说明均改动，另有一行取消 → 原/新列对照
 * 变更单状态：待审核（销售单列表展示为「变更中」）
 */
import dayjs from 'dayjs'
import { createLineItem, createSalesOrder } from '@/mock/salesOrders'
import {
  PRICE_CHANGE_STATUS,
  normalizePriceChangeRecord,
  snapshotOrderChangeHeader,
} from '@/utils/salesPriceChange'

export const SALES_ORDER_CHANGE_FULL_DIFF_DEMO = {
  salesOrderId: 'so-seed-change-full',
  salesOrderNo: 'XSDD20261203-CHG',
  changeId: 'spc-seed-change-full',
  changeNo: 'JGBG20261203099',
  linePump: 'line-seed-change-full-1',
  lineMotor: 'line-seed-change-full-2',
}

/** 变更前头信息（与销售单现态一致） */
const HEADER_OLD = {
  urgency: '正常',
  contractType: '标准合同',
  contractNo: 'HT-20261203-OLD',
  settlementCurrency: '人民币',
  orderType: '国内订单',
  customerName: '测试人员',
  contactPerson: 'TEST',
  contactPhone: '16522033362',
  deliveryAddress: '淄博市张店区演示大道 88 号',
  deliveryMethod: '送货',
  techSpecCode: 'TS-CHG-OLD-001',
  reminderDate: '2026-12-15',
  salesperson: '张三',
  settlementType: '月结',
  paymentRatio: '30%',
  downPaymentAmount: 10000,
  remark: '全字段变更演示：变更前备注',
}

/** 变更后头信息：每个字段都与 HEADER_OLD 不同 */
const HEADER_NEW = {
  urgency: '紧急',
  contractType: '框架合同',
  contractNo: 'HT-20261203-NEW',
  settlementCurrency: '美元',
  orderType: '海外订单',
  customerName: '人纷纷',
  contactPerson: '张三',
  contactPhone: '13800138000',
  deliveryAddress: '济南市历下区变更后路 66 号',
  deliveryMethod: '物流',
  techSpecCode: 'TS-CHG-NEW-002',
  reminderDate: '2026-12-28',
  salesperson: '李四',
  settlementType: '预付',
  paymentRatio: '50%',
  downPaymentAmount: 25000,
  remark: '全字段变更演示：客户、交期、结算、备注均已调整',
}

/** 构建挂载变更的销售订单（头字段保持变更前，待审未回写） */
export function buildSalesOrderChangeFullDiffDemoSalesOrder() {
  const now = dayjs('2026-12-03 10:00')
  return createSalesOrder({
    id: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.salesOrderId,
    orderNo: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.salesOrderNo,
    ...HEADER_OLD,
    region: '华北',
    progressStatus: '进行中',
    deliveryStatus: '未发货',
    businessType: '自产销售',
    documentDate: '2026-12-01',
    createdAt: now.subtract(2, 'day').format('YYYY-MM-DD HH:mm'),
    creator: '张三',
    approver: 'admin1',
    approvedAt: now.subtract(1, 'day').format('YYYY-MM-DD HH:mm'),
    inventoryStatus: '充足',
    lineItems: [
      createLineItem({
        id: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.linePump,
        productName: '潜水电泵 QJ200-40/3',
        productCode: 'CP2610004',
        specModel: 'QJ200-40/3',
        material: '不锈钢316L',
        unit: '台',
        salesQty: 2,
        qty: 2,
        shippedQty: 0,
        taxRate: 13,
        unitPriceExTax: 8500,
        unitPriceInTax: 9605,
        listUnitPriceExTax: 8500,
        lineDiscountRate: 1,
        totalPriceExTax: 17000,
        totalPriceInTax: 19210,
        deliveryDate: '2026-12-10',
        supplementDesc: '变更前：泵体防腐涂装',
        deliveryMode: '整件',
        businessType: '自产销售',
      }),
      createLineItem({
        id: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.lineMotor,
        productName: '潜水电机',
        productCode: 'PRD-YQST250',
        specModel: '750kW',
        material: '铸铁',
        unit: '台',
        salesQty: 1,
        qty: 1,
        shippedQty: 0,
        taxRate: 13,
        unitPriceExTax: 12000,
        unitPriceInTax: 13560,
        listUnitPriceExTax: 12000,
        lineDiscountRate: 1,
        totalPriceExTax: 12000,
        totalPriceInTax: 13560,
        deliveryDate: '2026-12-12',
        supplementDesc: '电机接线盒防水',
        deliveryMode: '整件',
        businessType: '自产销售',
      }),
    ],
  })
}

/** 待审变更单：头全改 + 行1全改 + 行2取消 */
export function buildSalesOrderChangeFullDiffDemoPriceChange() {
  return normalizePriceChangeRecord({
    id: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.changeId,
    changeNo: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.changeNo,
    salesOrderId: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.salesOrderId,
    salesOrderNo: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.salesOrderNo,
    status: PRICE_CHANGE_STATUS.PENDING,
    reasonType: ['设计变更', '交期调整', '材料涨价'],
    reason: '演示数据：基本信息与明细凡可改字段均已调整，便于核对原→新展示。',
    oldCustomerName: HEADER_OLD.customerName,
    newCustomerName: HEADER_NEW.customerName,
    headerOld: snapshotOrderChangeHeader(HEADER_OLD),
    headerNew: snapshotOrderChangeHeader(HEADER_NEW),
    taxModeExcluding: true,
    lines: [
      // 行1：数量/交期/税率/单价/折扣/补充说明全部改动
      {
        salesLineId: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.linePump,
        productCode: 'CP2610004',
        productName: '潜水电泵 QJ200-40/3',
        specModel: 'QJ200-40/3',
        material: '不锈钢316L',
        unit: '台',
        qty: 3,
        oldQty: 2,
        newQty: 3,
        appliedShipQty: 0,
        oldDeliveryDate: '2026-12-10',
        newDeliveryDate: '2026-12-20',
        oldSupplementDesc: '变更前：泵体防腐涂装',
        newSupplementDesc: '变更后：泵体防腐涂装并加装防护罩',
        oldTaxRate: 13,
        newTaxRate: 9,
        taxRate: 9,
        listUnitPriceExTax: 8500,
        oldUnitPriceExTax: 8500,
        oldUnitPriceInTax: 9605,
        newUnitPriceExTax: 9200,
        newUnitPriceInTax: 10028,
        oldLineDiscountRate: 1,
        newLineDiscountRate: 0.95,
        oldCancelled: false,
        cancelled: false,
      },
      // 行2：取消行（对照「取消」态）
      {
        salesLineId: SALES_ORDER_CHANGE_FULL_DIFF_DEMO.lineMotor,
        productCode: 'PRD-YQST250',
        productName: '潜水电机',
        specModel: '750kW',
        material: '铸铁',
        unit: '台',
        qty: 0,
        oldQty: 1,
        newQty: 0,
        appliedShipQty: 0,
        oldDeliveryDate: '2026-12-12',
        newDeliveryDate: '2026-12-12',
        oldSupplementDesc: '电机接线盒防水',
        newSupplementDesc: '电机接线盒防水',
        oldTaxRate: 13,
        newTaxRate: 13,
        taxRate: 13,
        listUnitPriceExTax: 12000,
        oldUnitPriceExTax: 12000,
        oldUnitPriceInTax: 13560,
        newUnitPriceExTax: 12000,
        newUnitPriceInTax: 13560,
        oldLineDiscountRate: 1,
        newLineDiscountRate: 1,
        oldCancelled: false,
        cancelled: true,
      },
    ],
    creator: '张三',
    createdAt: '2026-12-03 09:30',
    submitter: '张三',
    submittedAt: '2026-12-03 09:35',
    approver: '',
    approvedAt: '',
    opinion: '',
  })
}

/** 注入销售订单（按 id 去重） */
export function ensureSalesOrderChangeFullDiffDemoSalesOrders(orders = []) {
  const list = Array.isArray(orders) ? [...orders] : []
  const demo = buildSalesOrderChangeFullDiffDemoSalesOrder()
  if (!list.some((o) => o.id === demo.id)) list.unshift(demo)
  return list
}

/** 注入变更单（按 id 去重；已有则用最新全字段稿覆盖，便于迭代演示数据） */
export function ensureSalesOrderChangeFullDiffDemoPriceChanges(list = []) {
  const next = Array.isArray(list) ? [...list] : []
  const demo = buildSalesOrderChangeFullDiffDemoPriceChange()
  const idx = next.findIndex((o) => o.id === demo.id)
  if (idx === -1) next.unshift(demo)
  else next[idx] = demo
  return next
}
