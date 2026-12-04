/**
 * 各岗位工作台模板。
 * - Admin 读取 dashboard；Doctor / HealthMgr / Caregiver 读取 workbench。
 * - 卡片按角色模板完整保留，权限配置仅用于约束页面跳转。
 */
import { POSITIONS, type PositionCode } from '@/store/modules/user'
import { PERMISSIONS } from '@/router/routes'
import type {
  JumpQuery, MainPanelConfig, MetricItem, StatsPanelConfig, TrendPanelConfig, WorkbenchConfig,
} from './types'

const APPOINTMENT_PERMISSIONS = [PERMISSIONS.APPT_VIEW, PERMISSIONS.LEAD_VIEW]

/** 预警列表「待处理」状态码（见 warningApi.WARNING_STATUS_MAP）。 */
const WARNING_PENDING_QUERY: JumpQuery = { status: 1 }
/** 随访列表「待回访」状态码。 */
const FOLLOWUP_PENDING_QUERY: JumpQuery = { status: 1 }
/** 到访预约「待办」状态码。 */
const APPOINTMENT_PENDING_QUERY: JumpQuery = { status: 1 }
/** 服务工单「已完成」状态码。 */
const WORK_ORDER_DONE_QUERY: JumpQuery = { status: 5 }

const activityPanel: MainPanelConfig = {
  title: '近期健康活动',
  source: 'activities',
  variant: 'plain',
  items: [],
  emptyText: '暂无近期活动',
  /* 活动属于通知类信息，使用品牌绿 */
  tone: 'success',
  path: '/health-activity',
  linkText: '查看活动',
  permissions: [PERMISSIONS.ACTIVITY_VIEW],
}

const workOrderTrend: TrendPanelConfig = {
  type: 'trend',
  title: '近 10 日工单趋势',
  permissions: [PERMISSIONS.WO_VIEW],
  bars: [],
  /* 独占整行（管理员工作台：三项统计走瀑布流，趋势图整行铺满） */
  placement: 'full',
}

/** 管理员：活动运营概况（dashboard.act_summary）。 */
const adminActivityStats: StatsPanelConfig = {
  type: 'stats',
  title: '活动运营概况',
  placement: 'grid',
  /* 指标瓦片：数字优先，避免不同口径的进度条产生误导 */
  variant: 'tile',
  permissions: [PERMISSIONS.ACTIVITY_VIEW],
  items: [
    { label: '健康活动', value: '-', key: 'dashboard.act_summary.activity_count', path: '/health-activity' },
    { label: '活动名额', value: '-', key: 'dashboard.act_summary.capacity_total', path: '/health-activity' },
    { label: '报名人数', value: '-', key: 'dashboard.act_summary.registered_total', path: '/health-activity' },
    { label: '报名率', value: '-', key: 'dashboard.act_summary.reg_rate', path: '/health-activity' },
  ],
}

/** 管理员：工单履约概况（dashboard.wo_summary）。 */
const adminWorkOrderStats: StatsPanelConfig = {
  type: 'stats',
  title: '工单履约概况',
  placement: 'grid',
  variant: 'tile',
  permissions: [PERMISSIONS.WO_VIEW],
  items: [
    { label: '工单总量', value: '-', key: 'dashboard.wo_summary.total', path: '/work-order' },
    { label: '已完成', value: '-', key: 'dashboard.wo_summary.completed', path: '/work-order' },
    { label: '待处理', value: '-', key: 'dashboard.wo_summary.pending', danger: true, path: '/work-order' },
    { label: '完成率', value: '-', key: 'dashboard.wo_summary.completion_rate', path: '/work-order' },
    { label: '已取消', value: '-', key: 'dashboard.wo_summary.cancelled', path: '/work-order' },
    { label: '已中止', value: '-', key: 'dashboard.wo_summary.aborted', path: '/work-order' },
  ],
}

function taskMetric(
  label: string,
  key: MetricItem['key'],
  path: string,
  permissions: string[],
  danger = false,
  query?: JumpQuery,
): MetricItem {
  return { label, value: 0, key, path, permissions, danger, linkText: '进入处理', suffix: '项', query }
}

/** 医护管理员：机构经营、活动运营和人员负荷视图。 */
const orgAdmin: WorkbenchConfig = {
  greeting: true,
  subtitle: '掌握机构工单履约、活动运营与人员工作负荷',
  banner: {
    title: '待处理工单',
    count: 0,
    desc: '存在待处理工单，请及时安排并跟进服务履约',
    actionText: '进入处理',
    path: '/work-order',
    key: 'dashboard.wo_summary.pending',
    permissions: [PERMISSIONS.WO_VIEW],
  },
  metrics: [
    taskMetric('待处理工单', 'dashboard.wo_summary.pending', '/work-order', [PERMISSIONS.WO_VIEW], true),
    {
      label: '工单完成率', value: '-', key: 'dashboard.wo_summary.completion_rate',
      linkText: '查看已完成', path: '/work-order', query: WORK_ORDER_DONE_QUERY,
      permissions: [PERMISSIONS.WO_VIEW],
    },
    {
      label: '健康活动', value: 0, key: 'dashboard.act_summary.activity_count', suffix: '场',
      linkText: '查看活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW],
    },
    {
      label: '活动报名', value: 0, key: 'dashboard.act_summary.registered_total', suffix: '人',
      linkText: '查看活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW],
    },
  ],
  panels: [activityPanel],
  main: {
    title: '人员工作负荷', source: 'staffLoad', variant: 'plain', items: [], tone: 'success',
    emptyText: '暂无人员工作数据', path: '/staff', linkText: '人员管理',
    permissions: [PERMISSIONS.STAFFMGR_VIEW],
  },
  fallbackMain: activityPanel,
  /* dashboard 三项统计走瀑布流（一行 2 个），近 10 日工单趋势单独整行铺满 */
  side: [adminActivityStats, adminWorkOrderStats, workOrderTrend],
  quickLinksTitle: '管理快捷入口',
  quickLinks: [
    { label: '人员管理', path: '/staff', permissions: [PERMISSIONS.STAFFMGR_VIEW] },
    { label: '机构信息', path: '/organization', permissions: [PERMISSIONS.ORG_VIEW] },
    { label: '服务工单', path: '/work-order', permissions: [PERMISSIONS.WO_VIEW] },
    { label: '健康活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
    { label: '健康预警', path: '/warning', permissions: [PERMISSIONS.WARN_VIEW] },
  ],
}

/** 执业医师：订单审核、方案复核、健康预警优先。 */
const reviewDoctor: WorkbenchConfig = {
  greeting: true,
  subtitle: '优先处理待审核订单、待复核方案与待处置健康预警',
  banner: {
    title: '待审核订单',
    count: 0,
    desc: '存在待审核订单，请及时核对服务申请',
    actionText: '进入处理',
    path: '/order-audit',
    key: 'workbench.orders.count',
    permissions: [PERMISSIONS.ORDER_VIEW],
  },
  metrics: [
    taskMetric('待审核订单', 'workbench.orders.count', '/order-audit', [PERMISSIONS.ORDER_VIEW], true),
    taskMetric('待复核方案', 'workbench.plans.count', '/health-record', [PERMISSIONS.HEALTH_VIEW], true),
    taskMetric('待处置预警', 'workbench.warnings.count', '/warning', [PERMISSIONS.WARN_VIEW], true, WARNING_PENDING_QUERY),
  ],
  panels: [
    {
      title: '订单审核', source: 'orders', variant: 'dot', items: [], emptyText: '暂无待审核订单', tone: 'danger',
      path: '/order-audit', linkText: '进入处理', permissions: [PERMISSIONS.ORDER_VIEW],
    },
    {
      title: '方案复核', source: 'plans', variant: 'dot', items: [], emptyText: '暂无待复核方案', tone: 'danger',
      path: '/health-record', linkText: '进入处理', permissions: [PERMISSIONS.HEALTH_VIEW],
    },
    {
      title: '健康预警', source: 'warnings', variant: 'dot', items: [], emptyText: '暂无待处置预警', tone: 'danger',
      path: '/warning', query: WARNING_PENDING_QUERY, linkText: '进入处理', permissions: [PERMISSIONS.WARN_VIEW],
    },
    activityPanel,
  ],
  quickLinksTitle: '专业信息快捷入口',
  quickLinks: [
    { label: '订单审核', path: '/order-audit', permissions: [PERMISSIONS.ORDER_VIEW] },
    { label: '方案复核', path: '/health-record', tone: 'info', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '健康预警', path: '/warning', tone: 'info', permissions: [PERMISSIONS.WARN_VIEW] },
    { label: '随访管理', path: '/followup', tone: 'info', permissions: [PERMISSIONS.FOLLOWUP] },
    { label: '健康活动', path: '/health-activity', tone: 'info', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
  ],
}

/** 健康管理师：优先完成缺失的健康方案，并展示随访、工单、预约、接待与在管会员。 */
const healthManager: WorkbenchConfig = {
  greeting: true,
  subtitle: '优先为逾期会员制定健康方案，跟进随访、服务工单与在管会员',
  banner: {
    title: '方案待制定',
    count: 0,
    desc: '存在逾期未完成健康方案制定的会员，请及时补充方案',
    actionText: '进入处理',
    path: '/health-record',
    key: 'workbench.plan_overdue.count',
    permissions: [PERMISSIONS.HEALTH_VIEW],
  },
  metrics: [
    taskMetric('方案待制定', 'workbench.plan_overdue.count', '/health-record', [PERMISSIONS.HEALTH_VIEW], true),
    taskMetric('待随访', 'workbench.followups.count', '/followup', [PERMISSIONS.FOLLOWUP], true, FOLLOWUP_PENDING_QUERY),
    taskMetric('待处理工单', 'workbench.work_orders.count', '/work-order', [PERMISSIONS.WO_VIEW], true),
    taskMetric('预约到访', 'workbench.appointments.count', '/admission', APPOINTMENT_PERMISSIONS, false, APPOINTMENT_PENDING_QUERY),
    taskMetric('待接待', 'workbench.access.count', '/admission', APPOINTMENT_PERMISSIONS, false, APPOINTMENT_PENDING_QUERY),
    {
      label: '在管会员', value: 0, key: 'workbench.managed_members.managed_total', suffix: '人',
      linkText: '查看会员', path: '/member', permissions: [PERMISSIONS.HEALTH_VIEW],
    },
  ],
  panels: [
    {
      title: '方案待制定', source: 'planOverdueMembers', variant: 'dot', items: [], tone: 'danger',
      emptyText: '暂无逾期未制定方案的会员',
      path: '/member', linkText: '查看会员', permissions: [PERMISSIONS.HEALTH_VIEW],
    },
    {
      title: '随访任务', source: 'followups', variant: 'dot', items: [], emptyText: '暂无待随访任务', tone: 'danger',
      path: '/followup', query: FOLLOWUP_PENDING_QUERY, linkText: '进入处理', permissions: [PERMISSIONS.FOLLOWUP],
    },
    {
      title: '服务工单', source: 'workOrders', variant: 'dot', items: [], emptyText: '暂无待处理工单', tone: 'danger',
      path: '/work-order', linkText: '进入处理', permissions: [PERMISSIONS.WO_VIEW],
    },
    {
      title: '预约到访', source: 'appointments', variant: 'plain', items: [], emptyText: '暂无预约到访', tone: 'danger',
      path: '/admission', query: APPOINTMENT_PENDING_QUERY, linkText: '进入处理', permissions: APPOINTMENT_PERMISSIONS,
    },
    {
      title: '到访接待', source: 'access', variant: 'plain', items: [], emptyText: '暂无待接待任务', tone: 'danger',
      path: '/admission', query: APPOINTMENT_PENDING_QUERY, linkText: '进入处理', permissions: APPOINTMENT_PERMISSIONS,
    },
    activityPanel,
  ],
  side: {
    type: 'stats',
    title: '会员跟进概况',
    permissions: [PERMISSIONS.HEALTH_VIEW],
    /* 五项统计全部渲染，点击进入健康会员列表查看明细 */
    items: [
      { label: '在管会员', value: '-', key: 'workbench.managed_members.managed_total', path: '/member' },
      { label: '新接入会员', value: '-', key: 'workbench.managed_members.new_received_count', path: '/member' },
      { label: '待联系会员', value: '-', key: 'workbench.managed_members.uncontacted_count', danger: true, path: '/member' },
      { label: '方案逾期会员', value: '-', key: 'workbench.managed_members.plan_overdue_count', danger: true, path: '/member' },
      { label: '高风险会员', value: '-', key: 'workbench.managed_members.high_risk_count', danger: true, path: '/health-record' },
    ],
  },
  quickLinksTitle: '快捷入口',
  quickLinks: [
    { label: '健康档案', path: '/health-record', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '健康会员', path: '/member', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '服务工单', path: '/work-order', permissions: [PERMISSIONS.WO_VIEW] },
    { label: '随访管理', path: '/followup', permissions: [PERMISSIONS.FOLLOWUP] },
    { label: '健康预警', path: '/warning', permissions: [PERMISSIONS.WARN_VIEW] },
    { label: '健康活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
  ],
}

/** 照护人员：聚焦本人服务工单，不展示机构其他人员负荷。 */
const caregiver: WorkbenchConfig = {
  greeting: true,
  subtitle: '关注本人服务工单进度与近期服务安排',
  banner: {
    title: '待处理工单', count: 0, desc: '存在待处理服务工单，请及时确认并完成服务',
    actionText: '进入处理', path: '/work-order', key: 'workbench.work_orders.count',
    permissions: [PERMISSIONS.WO_VIEW],
  },
  metrics: [
    taskMetric('待处理工单', 'workbench.work_orders.count', '/work-order', [PERMISSIONS.WO_VIEW], true),
    {
      label: '已完成工单', value: 0, key: 'workbench.work_orders.done_count', suffix: '项',
      linkText: '查看已完成', path: '/work-order', query: WORK_ORDER_DONE_QUERY,
      permissions: [PERMISSIONS.WO_VIEW],
    },
  ],
  panels: [
    {
      title: '我的服务工单', source: 'workOrders', variant: 'dot', items: [], emptyText: '暂无待处理工单', tone: 'danger',
      path: '/work-order', linkText: '查看工单', permissions: [PERMISSIONS.WO_VIEW],
    },
    activityPanel,
  ],
  quickLinksTitle: '快捷入口',
  quickLinks: [
    { label: '服务工单', path: '/work-order', permissions: [PERMISSIONS.WO_VIEW] },
    { label: '患者档案', path: '/member', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '咨询记录', path: '/consultation', permissions: [PERMISSIONS.CONSULT_VIEW] },
    { label: '健康活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
  ],
}

export const workbenchConfigs: Record<PositionCode, WorkbenchConfig> = {
  [POSITIONS.ADMIN]: orgAdmin,
  [POSITIONS.DOCTOR]: reviewDoctor,
  [POSITIONS.HEALTH_MANAGER]: healthManager,
  [POSITIONS.CARE_GIVER]: caregiver,
}

export const defaultWorkbenchConfig = healthManager
