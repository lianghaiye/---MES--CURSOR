/** 生产退料演示种子 */

export const MATERIAL_RETURN_MODES = {
  WORK_ORDER: 'work-order',
  REQUISITION: 'requisition',
}

export function materialReturnModeLabel(mode) {
  if (mode === MATERIAL_RETURN_MODES.REQUISITION) return '领料单退料'
  return '工单退料'
}

export const MATERIAL_RETURN_AUDIT = {
  PENDING: '待审核',
  APPROVED: '审核通过',
  REJECTED: '审核驳回',
}

export const MATERIAL_RETURN_AUDIT_OPTIONS = [
  { label: '待审核', value: MATERIAL_RETURN_AUDIT.PENDING },
  { label: '审核通过', value: MATERIAL_RETURN_AUDIT.APPROVED },
  { label: '审核驳回', value: MATERIAL_RETURN_AUDIT.REJECTED },
]

export function createMaterialReturnSeed() {
  return [
    {
      id: 'mret-seed-001',
      returnNo: 'MT202607210001',
      mode: MATERIAL_RETURN_MODES.REQUISITION,
      workOrderId: '',
      workOrderCode: '',
      workOrders: [],
      materialReqId: 'mr-seed-003',
      materialReqNo: 'ML202607200003',
      workshop: '装配车间',
      fromWarehouse: '线边仓-装配',
      returnWarehouse: '原料仓',
      reason: '试制剩余未用',
      remark: '快速领料剩余退回',
      lineCount: 1,
      totalQty: 1,
      lines: [
        {
          id: 'mret-seed-001-1',
          itemCode: 'M-090',
          itemName: '密封垫片',
          specModel: '',
          material: '',
          drawingNo: '',
          unit: '件',
          issuedQty: 4,
          deductedQty: 0,
          returnedQty: 0,
          cutSettleQty: 0,
          returnableQty: 4,
          returnQty: 1,
          fromWarehouse: '线边仓-装配',
          returnWarehouse: '原料仓',
          materialReqNo: 'ML202607200003',
        },
      ],
      outboundId: '',
      outboundDocNo: '',
      outboundStatus: '—',
      inboundId: '',
      inboundDocNo: '',
      inboundStatus: '—',
      auditStatus: MATERIAL_RETURN_AUDIT.PENDING,
      rejectReason: '',
      applicant: '王芳',
      createdAt: '2026-07-21 09:12:00',
    },
  ]
}
