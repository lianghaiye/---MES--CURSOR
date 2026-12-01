/**
 * 采购追溯看板示例数据
 * 映射：1 销售订单 → 1 采购申请 → N 采购订单（按供应商）→ 每单 1 收货 + 1 来料质检 + 1 采购入库
 */

/** 基准订单（减速机场景） */
const BASE = {
  no: '20261128001',
  customer: '华东重工装备',
  product: 'XWD-100 减速机',
  pr: 'CG261128006',
  soTime: '2026-11-28 09:15',
  prTime: '2026-11-28 10:40',
  lanes: [
    {
      supplier: '苏州精锻齿轮',
      po: 'CGDD261128012',
      poStatus: '已下达',
      poState: 'done',
      poTime: '2026-11-28 14:20',
      code: 'M10021',
      name: '齿轮轴',
      spec: '40Cr Φ45',
      qty: '200 件',
      gr: {
        no: 'CGSH261128003',
        status: '收货中',
        state: 'doing',
        time: '预计 2026-12-03 18:00',
        date: '2026-12-02',
        wh: '零件仓 A01',
        recv: '198 件',
        batch: 'L261202-01',
      },
      iq: {
        no: 'QC-20261128-009',
        status: '待检验',
        state: 'todo',
        time: '待完成',
        inspector: '待分配',
        sample: '—',
        passed: '—',
        result: '待检验',
        resultState: 'todo',
      },
      ib: {
        no: 'CGRK261128003',
        status: '待入库',
        state: 'todo',
        time: '待完成',
        wh: '零件仓 A01',
        qty: '—',
      },
    },
    {
      supplier: '宁波铸件厂',
      po: 'CGDD261128013',
      poStatus: '已下达',
      poState: 'done',
      poTime: '2026-11-28 14:25',
      code: 'M10022',
      name: '减速机箱体',
      spec: 'HT250',
      qty: '150 件',
      gr: {
        no: 'CGSH261128004',
        status: '已收货',
        state: 'done',
        time: '2026-12-02 11:20',
        date: '2026-12-02',
        wh: '毛坯仓 A02',
        recv: '150 件',
        batch: 'L261202-02',
      },
      iq: {
        no: 'QC-20261128-010',
        status: '检验中',
        state: 'doing',
        time: '预计 2026-12-04 17:00',
        date: '2026-12-02',
        inspector: '李工',
        sample: '15 件',
        passed: '—',
        result: '检验中',
        resultState: 'doing',
      },
      ib: {
        no: 'CGRK261128004',
        status: '待入库',
        state: 'todo',
        time: '待完成',
        wh: '毛坯仓 A02',
        qty: '—',
      },
    },
    {
      supplier: '东莞联达传动',
      po: 'CGDD261128014',
      poStatus: '已下达',
      poState: 'done',
      poTime: '2026-11-28 14:30',
      code: 'M10023',
      name: '球轴承',
      spec: '6208-2RS',
      qty: '80 套',
      gr: {
        no: 'CGSH261128005',
        status: '已收货',
        state: 'done',
        time: '2026-12-03 09:45',
        date: '2026-12-03',
        wh: '零件仓 A03',
        recv: '78 套',
        batch: 'L261203-01',
      },
      iq: {
        no: 'QC-20261128-011',
        status: '已完成',
        state: 'done',
        time: '2026-12-03 16:10',
        date: '2026-12-03',
        inspector: '王工',
        sample: '8 套',
        passed: '7 套',
        result: '让步接收',
        resultState: 'bad',
      },
      ib: {
        no: 'CGRK261128005',
        status: '入库中',
        state: 'doing',
        time: '预计 2026-12-04 12:00',
        wh: '零件仓 A03',
        qty: '7 套',
      },
    },
    {
      supplier: '常州瑞齿轮传动',
      po: 'CGDD261128021',
      poStatus: '已下达',
      poState: 'done',
      poTime: '2026-11-28 14:35',
      code: 'M10024',
      name: '行星齿轮',
      spec: '20CrMnTi m3',
      qty: '120 件',
      gr: {
        no: 'CGSH261128015',
        status: '已收货',
        state: 'done',
        time: '2026-12-04 10:30',
        date: '2026-12-04',
        wh: '零件仓 A04',
        recv: '120 件',
        batch: 'L261204-01',
      },
      iq: {
        no: 'QC-20261128-018',
        status: '已完成',
        state: 'done',
        time: '2026-12-04 15:20',
        date: '2026-12-04',
        inspector: '周工',
        sample: '12 件',
        passed: '12 件',
        result: '允收',
        resultState: 'done',
      },
      ib: {
        no: 'CGRK261128015',
        status: '已入库',
        state: 'done',
        time: '2026-12-04 17:00',
        wh: '零件仓 A04',
        qty: '120 件',
      },
    },
    {
      supplier: '无锡油封制品',
      po: 'CGDD261128022',
      poStatus: '已下达',
      poState: 'done',
      poTime: '2026-11-28 14:40',
      code: 'M10025',
      name: '骨架油封',
      spec: 'TC 45×65×10',
      qty: '200 件',
      gr: {
        no: 'CGSH261128016',
        status: '收货中',
        state: 'doing',
        time: '预计 2026-12-05 18:00',
        date: '2026-12-05',
        wh: '零件仓 A05',
        recv: '160 件',
        batch: 'L261205-01',
      },
      iq: {
        no: 'QC-20261128-019',
        status: '待检验',
        state: 'todo',
        time: '待完成',
        inspector: '待分配',
        sample: '—',
        passed: '—',
        result: '待检验',
        resultState: 'todo',
      },
      ib: {
        no: 'CGRK261128016',
        status: '待入库',
        state: 'todo',
        time: '待完成',
        wh: '零件仓 A05',
        qty: '—',
      },
    },
  ],
}

/**
 * 基于基准单复制并偏移单号后缀，可选 mutate 微调状态
 */
function variant(no, customer, product, pr, shift, mutate) {
  let s = JSON.stringify(BASE).replace(/20261128001/g, no).replace(/CG261128006/g, pr)
  const bump = (_m, a, b) => a + String(Number(b) + shift).padStart(3, '0')
  s = s
    .replace(/(CGDD261128)(\d{3})/g, bump)
    .replace(/(CGSH261128)(\d{3})/g, bump)
    .replace(/(CGRK261128)(\d{3})/g, bump)
    .replace(/(QC-20261128-)(\d{3})/g, bump)
  const r = JSON.parse(s)
  r.no = no
  r.customer = customer
  r.product = product
  r.pr = pr
  if (mutate) mutate(r)
  return r
}

/** 可检索的销售订单字典（键 = 销售订单号） */
export const PURCHASE_TRACE_ORDERS = {
  '20261128001': BASE,
  '20261128002': variant(
    '20261128002',
    '北方矿山机械',
    'XWD-130 减速机',
    'CG261128007',
    3,
    (r) => {
      r.lanes[0].iq = {
        ...r.lanes[0].iq,
        status: '检验中',
        state: 'doing',
        time: '预计 2026-12-05 12:00',
        inspector: '陈工',
        sample: '20 件',
        passed: '—',
        result: '检验中',
        resultState: 'doing',
      }
    },
  ),
  '20261128003': variant(
    '20261128003',
    '华南输送设备',
    'XWD-80 减速机',
    'CG202611008',
    6,
    (r) => {
      r.lanes[0].gr = {
        ...r.lanes[0].gr,
        status: '已收货',
        state: 'done',
        time: '2026-12-02 15:40',
        recv: '200 件',
      }
      r.lanes[0].iq = {
        ...r.lanes[0].iq,
        status: '已完成',
        state: 'done',
        time: '2026-12-02 17:30',
        inspector: '赵工',
        sample: '20 件',
        passed: '20 件',
        result: '允收',
        resultState: 'done',
      }
      r.lanes[2].iq = { ...r.lanes[2].iq, result: '允收', resultState: 'done', passed: '8 套' }
    },
  ),
}

/** 示例单号芯片列表 */
export const PURCHASE_TRACE_SAMPLE_NOS = Object.keys(PURCHASE_TRACE_ORDERS)

/**
 * 按销售订单号精确或模糊查找
 * @returns {{ key: string, order: object } | null}
 */
export function findPurchaseTraceOrder(query) {
  const q = String(query || '').trim()
  if (!q) return null
  if (PURCHASE_TRACE_ORDERS[q]) return { key: q, order: PURCHASE_TRACE_ORDERS[q] }
  const key = Object.keys(PURCHASE_TRACE_ORDERS).find((k) => k.includes(q))
  if (!key) return null
  return { key, order: PURCHASE_TRACE_ORDERS[key] }
}
