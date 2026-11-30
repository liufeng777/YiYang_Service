/**
 * 各岗位工作台模板配置
 * - 模板按登录用户的 positionCode 选择，展示内容再按 permissions 过滤
 * - 数值取自 GET /api/v1/staff/dashboard/overview 最新结构：
 *   工单汇总 / 工单趋势 / 活动汇总 / 近期活动 / 人员负荷
 * - Admin 优先展示机构人员负荷；医生、健管师优先展示健康预警；
 *   对应管理权限缺失时可回退到近期活动，避免越权展示管理数据
 * - 健康预警列表仍取 GET /api/v1/staff/dashboard/warnings
 */
import { POSITIONS, type PositionCode } from '@/store/modules/user'
import { PERMISSIONS } from '@/router/routes'
import type {
  MainPanelConfig,
  MetricItem,
  TrendPanelConfig,
  WorkbenchConfig,
} from './types'

const WORK_ORDER_PERMISSIONS = [PERMISSIONS.WO_VIEW, PERMISSIONS.ORDER_VIEW]

function createWorkOrderMetrics(
  path = '/work-order',
  permissions: string[] = [PERMISSIONS.WO_VIEW],
): MetricItem[] {
  return [
    {
      label: '待处理工单',
      value: 0,
      key: 'dashboard.wo_summary.pending',
      danger: true,
      linkText: '进入处理',
      path,
      permissions,
    },
    {
      label: '工单总量',
      value: 0,
      key: 'dashboard.wo_summary.total',
      linkText: '查看工单',
      path,
      permissions,
    },
    {
      label: '已完成工单',
      value: 0,
      key: 'dashboard.wo_summary.completed',
      linkText: '查看工单',
      path,
      permissions,
    },
    {
      label: '工单完成率',
      value: '-',
      key: 'dashboard.wo_summary.completion_rate',
      linkText: '查看工单',
      path,
      permissions,
    },
  ]
}

const warningMain: MainPanelConfig = {
  title: '健康预警待处置',
  source: 'warnings',
  variant: 'dot',
  items: [],
  emptyText: '暂无待处置预警',
  permissions: [PERMISSIONS.WARN_VIEW],
}

const activityMain: MainPanelConfig = {
  title: '近期健康活动',
  source: 'activities',
  variant: 'plain',
  items: [],
  emptyText: '暂无近期活动',
  permissions: [PERMISSIONS.ACTIVITY_VIEW],
}

const workOrderTrend: TrendPanelConfig = {
  type: 'trend',
  title: '近 10 日工单趋势',
  permissions: WORK_ORDER_PERMISSIONS,
  bars: [],
  stats: [
    { label: '工单总量', value: '-', key: 'dashboard.wo_summary.total', permissions: WORK_ORDER_PERMISSIONS },
    { label: '已完成', value: '-', key: 'dashboard.wo_summary.completed', permissions: WORK_ORDER_PERMISSIONS },
    { label: '待处理', value: '-', key: 'dashboard.wo_summary.pending', danger: true, permissions: WORK_ORDER_PERMISSIONS },
    { label: '完成率', value: '-', key: 'dashboard.wo_summary.completion_rate', permissions: WORK_ORDER_PERMISSIONS },
  ],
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
    {
      label: '待处理工单',
      value: 0,
      key: 'dashboard.wo_summary.pending',
      danger: true,
      linkText: '进入处理',
      path: '/work-order',
      permissions: [PERMISSIONS.WO_VIEW],
    },
    {
      label: '工单完成率',
      value: '-',
      key: 'dashboard.wo_summary.completion_rate',
      linkText: '查看工单',
      path: '/work-order',
      permissions: [PERMISSIONS.WO_VIEW],
    },
    {
      label: '健康活动',
      value: 0,
      key: 'dashboard.act_summary.activity_count',
      suffix: '场',
      linkText: '查看活动',
      path: '/health-activity',
      permissions: [PERMISSIONS.ACTIVITY_VIEW],
    },
    {
      label: '活动报名',
      value: 0,
      key: 'dashboard.act_summary.registered_total',
      suffix: '人',
      linkText: '查看活动',
      path: '/health-activity',
      permissions: [PERMISSIONS.ACTIVITY_VIEW],
    },
  ],
  main: {
    title: '人员工作负荷',
    source: 'staffLoad',
    variant: 'plain',
    items: [],
    emptyText: '暂无人员工作数据',
    permissions: [PERMISSIONS.STAFFMGR_VIEW],
  },
  fallbackMain: activityMain,
  side: workOrderTrend,
  quickLinksTitle: '管理快捷入口',
  quickLinks: [
    { label: '人员管理', path: '/staff', permissions: [PERMISSIONS.STAFFMGR_VIEW] },
    { label: '机构信息', path: '/organization', permissions: [PERMISSIONS.ORG_VIEW] },
    { label: '服务工单', path: '/work-order', permissions: [PERMISSIONS.WO_VIEW] },
    { label: '健康活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
    { label: '健康预警', path: '/warning', permissions: [PERMISSIONS.WARN_VIEW] },
  ],
}

/** 执业医师：工单审核与健康预警优先，无预警权限时展示有权限的近期活动。 */
const reviewDoctor: WorkbenchConfig = {
  greeting: true,
  subtitle: '关注服务工单进度与待处置健康预警',
  banner: {
    title: '待处理工单',
    count: 0,
    desc: '存在待处理服务工单，请及时审核并跟进',
    actionText: '进入处理',
    path: '/order-audit',
    key: 'dashboard.wo_summary.pending',
    permissions: WORK_ORDER_PERMISSIONS,
  },
  metrics: createWorkOrderMetrics('/order-audit', WORK_ORDER_PERMISSIONS),
  main: warningMain,
  fallbackMain: activityMain,
  side: workOrderTrend,
  quickLinksTitle: '专业信息快捷入口',
  quickLinks: [
    { label: '订单审核', path: '/order-audit', permissions: WORK_ORDER_PERMISSIONS },
    { label: '健康档案', path: '/health-record', tone: 'info', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '健康预警', path: '/warning', tone: 'info', permissions: [PERMISSIONS.WARN_VIEW] },
    { label: '随访管理', path: '/followup', tone: 'info', permissions: [PERMISSIONS.FOLLOWUP] },
    { label: '健康活动', path: '/health-activity', tone: 'info', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
  ],
}

/** 健管师：保留健康预警核心待办，并展示其有权限查看的工单与活动数据。 */
const healthManager: WorkbenchConfig = {
  greeting: true,
  subtitle: '关注健康预警、服务工单与近期健康活动',
  banner: {
    title: '待处理工单',
    count: 0,
    desc: '存在待处理服务工单，请及时跟进服务安排',
    actionText: '进入处理',
    path: '/work-order',
    key: 'dashboard.wo_summary.pending',
    permissions: [PERMISSIONS.WO_VIEW],
  },
  metrics: createWorkOrderMetrics(),
  main: warningMain,
  fallbackMain: activityMain,
  side: workOrderTrend,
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

/** 照护人员：聚焦本人服务履约，不展示机构其他人员负荷。 */
const caregiver: WorkbenchConfig = {
  greeting: true,
  subtitle: '关注本人服务工单进度与近期服务安排',
  banner: {
    title: '待处理工单',
    count: 0,
    desc: '存在待处理服务工单，请及时确认并完成服务',
    actionText: '进入处理',
    path: '/work-order',
    key: 'dashboard.wo_summary.pending',
    permissions: [PERMISSIONS.WO_VIEW],
  },
  metrics: createWorkOrderMetrics(),
  main: activityMain,
  side: workOrderTrend,
  quickLinksTitle: '快捷入口',
  quickLinks: [
    { label: '服务工单', path: '/work-order', permissions: [PERMISSIONS.WO_VIEW] },
    { label: '患者档案', path: '/member', permissions: [PERMISSIONS.HEALTH_VIEW] },
    { label: '咨询记录', path: '/consultation', permissions: [PERMISSIONS.CONSULT_VIEW] },
    { label: '健康活动', path: '/health-activity', permissions: [PERMISSIONS.ACTIVITY_VIEW] },
  ],
}

/** 岗位 → 工作台模板映射（未知岗位回退到健管师模板）。 */
export const workbenchConfigs: Record<PositionCode, WorkbenchConfig> = {
  [POSITIONS.ADMIN]: orgAdmin,
  [POSITIONS.DOCTOR]: reviewDoctor,
  [POSITIONS.HEALTH_MANAGER]: healthManager,
  [POSITIONS.CARE_GIVER]: caregiver,
}

export const defaultWorkbenchConfig = healthManager
