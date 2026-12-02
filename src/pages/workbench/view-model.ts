/** 将角色模板与 overview 合成为工作台展示配置。 */
import type {
  DashboardOverview,
  DashboardRecentActivity,
  DashboardStaffLoad,
  DashboardWarningItem,
  WorkbenchAppointmentItem,
  WorkbenchFollowupItem,
  WorkbenchOrderItem,
  WorkbenchPlanGroup,
  WorkbenchPlanItem,
  WorkbenchWorkOrderItem,
} from '@/api/modules/workbench'
import { maskName } from '@/components/SensitiveText'
import { FOLLOWUP_STATUS_MAP, FOLLOWUP_TYPE_MAP } from '@/api/modules/followup'
import { WO_STATUS_MAP } from '@/api/modules/work-order'
import { formatAmount, formatDateTime } from '@/utils'
import { formatOverviewValue, readOverviewField } from './fields'
import type {
  ListItem,
  MainPanelConfig,
  StatsPanelConfig,
  TrendPanelConfig,
  WorkbenchConfig,
} from './types'

const SEVERITY_TEXT: Record<number, string> = { 1: '低风险', 2: '中风险', 3: '高风险' }
const POSITION_TEXT: Record<string, string> = {
  Admin: '医护管理员', Doctor: '执业医师', HealthMgr: '健管师', Caregiver: '照护人员',
}
const ACTIVITY_TYPE_TEXT: Record<number, string> = {
  1: '社区活动', 2: '康养旅游', 3: '健康课堂', 4: '健康活动', 5: '其他',
}

function memberText(memberName?: string, memberId?: number) {
  if (memberName) return maskName(memberName)
  return memberId != null ? `会员 #${memberId}` : '会员未提供'
}

export function orderToListItem(order: WorkbenchOrderItem): ListItem {
  const title = order.service_name || order.order_no || '待审核订单'
  const createdAt = order.created_at
    ? formatDateTime(order.created_at * 1000, 'MM-DD HH:mm')
    : ''
  const amount = order.amount != null && order.amount !== '' ? formatAmount(order.amount) : ''
  return {
    title,
    info: [
      memberText(order.member_name, order.member_id),
      title !== order.order_no ? order.order_no : '',
      createdAt,
      amount,
    ].filter(Boolean).join(' · '),
    tag: '待审核',
    tone: 'danger',
  }
}

export function planToListItem(plan: WorkbenchPlanItem, group?: WorkbenchPlanGroup): ListItem {
  return {
    title: plan.plan_name || plan.title || plan.health_intent || '健康方案',
    info: memberText(plan.member_name, plan.member_id),
    tag: group?.audit_status === 1 ? '待初审' : '待复核',
    tone: 'danger',
  }
}

export function warningToListItem(warning: DashboardWarningItem): ListItem {
  const severity = warning.severity ?? 0
  return {
    title: warning.title || '健康预警',
    info: memberText(warning.member_name, warning.member_id),
    tag: SEVERITY_TEXT[severity] ?? '待处置',
    tone: severity >= 2 ? 'danger' : 'muted',
  }
}

export function followupToListItem(followup: WorkbenchFollowupItem): ListItem {
  const planTime = followup.plan_time
    ? formatDateTime(followup.plan_time * 1000, 'MM-DD HH:mm')
    : '时间待定'
  const followupType = FOLLOWUP_TYPE_MAP[followup.followup_type ?? 0] ?? '随访任务'
  return {
    title: `${followupType} #${followup.followup_id}`,
    info: `${memberText(followup.member_name, followup.member_id)} · ${planTime}`,
    tag: FOLLOWUP_STATUS_MAP[followup.status ?? 0] ?? '待处理',
    tone: followup.status === 2 ? 'muted' : 'danger',
  }
}

export function workOrderToListItem(workOrder: WorkbenchWorkOrderItem): ListItem {
  const staffName = workOrder.assigned_staff_name || workOrder.expect_staff_name
  const expectedAt = workOrder.expected_start_at
    ? formatDateTime(workOrder.expected_start_at * 1000, 'MM-DD HH:mm')
    : '时间待定'
  const title = workOrder.service_name || workOrder.work_order_no || '服务工单'
  const status = workOrder.wo_status ?? 0
  return {
    title,
    info: [
      memberText(workOrder.member_name, workOrder.member_id),
      title !== workOrder.work_order_no ? workOrder.work_order_no : '',
      staffName,
      expectedAt,
    ].filter(Boolean).join(' · '),
    tag: WO_STATUS_MAP[status] ?? '待处理',
    tone: status === 5 ? 'success' : [1, 2, 3].includes(status) ? 'danger' : 'muted',
  }
}

export function appointmentToListItem(
  appointment: WorkbenchAppointmentItem,
  source: 'appointments' | 'access',
): ListItem {
  const appointmentAt = appointment.appointment_time
    ? formatDateTime(appointment.appointment_time * 1000, 'MM-DD HH:mm')
    : '时间待定'
  return {
    title: appointment.title || (source === 'access' ? '到访接待' : '预约到访'),
    info: `${memberText(appointment.member_name, appointment.member_id)} · ${appointmentAt}`,
    tag: '待处理',
    tone: 'muted',
  }
}

export function activityToListItem(activity: DashboardRecentActivity): ListItem {
  const startDate = activity.start_date ? formatDateTime(activity.start_date * 1000, 'MM-DD') : '日期待定'
  const endDate = activity.end_date ? formatDateTime(activity.end_date * 1000, 'MM-DD') : ''
  const date = endDate && endDate !== startDate ? `${startDate} ~ ${endDate}` : startDate
  const type = ACTIVITY_TYPE_TEXT[activity.activity_type] ?? '健康活动'
  const detail = activity.location || activity.target_crowd || '地点待定'
  return {
    title: activity.title || '健康活动',
    info: [date, type, detail].filter(Boolean).join(' · '),
    tag: activity.max_participants > 0
      ? `${activity.registered_count}/${activity.max_participants} 人`
      : `${activity.registered_count} 人报名`,
    tone: activity.registered_count > 0 ? 'success' : 'muted',
  }
}

export function staffLoadToListItem(staff: DashboardStaffLoad): ListItem {
  const position = POSITION_TEXT[staff.position] ?? staff.position ?? '未设置岗位'
  return {
    title: staff.staff_name || `员工 #${staff.staff_id}`,
    info: `${position} · 待处理 ${staff.pending_count} · 已完成 ${staff.done_count} · ${staff.hours} 小时`,
    tag: `${staff.total_work} 项工作`,
    tone: staff.pending_count > 0 ? 'danger' : 'muted',
  }
}

/** 面板由角色模板决定，只从 overview 取数；空分组也保留卡片和空态。 */
export function buildMain(
  main: MainPanelConfig | undefined,
  overview: DashboardOverview | undefined,
): MainPanelConfig | undefined {
  if (!main) return undefined
  const workbench = overview?.workbench
  let items: ListItem[] = []

  switch (main.source) {
    case 'orders':
      items = (workbench?.orders?.items ?? []).slice(0, 5).map(orderToListItem)
      break
    case 'plans':
      items = (workbench?.plans?.items ?? []).slice(0, 5)
        .map((plan) => planToListItem(plan, workbench?.plans))
      break
    case 'warnings':
      items = (workbench?.warnings?.items ?? []).slice(0, 5).map(warningToListItem)
      break
    case 'followups':
      items = (workbench?.followups?.items ?? []).slice(0, 5).map(followupToListItem)
      break
    case 'workOrders':
      items = (workbench?.work_orders?.items ?? []).slice(0, 5).map(workOrderToListItem)
      break
    case 'appointments':
    case 'access':
      items = (workbench?.[main.source]?.items ?? []).slice(0, 5)
        .map((item) => appointmentToListItem(item, main.source as 'appointments' | 'access'))
      break
    case 'activities':
      items = (overview?.recent_activities ?? []).slice(0, 5).map(activityToListItem)
      break
    case 'staffLoad':
      items = (overview?.dashboard?.staff_load ?? []).slice(0, 8).map(staffLoadToListItem)
      break
  }

  return { ...main, items, emptyText: main.emptyText ?? '暂无数据' }
}

export function buildSide(
  side: StatsPanelConfig | TrendPanelConfig | undefined,
  overview: DashboardOverview | undefined,
): StatsPanelConfig | TrendPanelConfig | undefined {
  if (!side) return undefined

  if (side.type === 'stats') {
    const items = side.items
      .map((item) => ({ ...item, value: String(formatOverviewValue(item.key, overview)) }))
    return { ...side, items }
  }

  const stats = side.stats
    .map((item) => ({ ...item, value: String(formatOverviewValue(item.key, overview)) }))

  const trend = overview?.dashboard?.wo_trend
  const values = trend?.values ?? []
  const labels = trend?.labels ?? []
  const maxValue = Math.max(...values, 0)
  const bars = values.map((value, index) => ({
    label: labels[index] ?? `第 ${index + 1} 天`,
    value,
    height: maxValue > 0 && value > 0 ? Math.max((value / maxValue) * 100, 4) : 0,
  }))
  const footnote = labels.length > 0
    ? `${labels[0]} 至 ${labels[labels.length - 1]} · 单位：单`
    : side.footnote

  return { ...side, stats, bars, footnote }
}

export function applyRealData(
  config: WorkbenchConfig,
  overview: DashboardOverview | undefined,
): WorkbenchConfig {
  const bannerCount = readOverviewField(config.banner?.key, overview)
  const numericBannerCount = Number(bannerCount)
  const banner = config.banner &&
    bannerCount !== undefined && Number.isFinite(numericBannerCount) && numericBannerCount > 0
    ? { ...config.banner, count: numericBannerCount }
    : undefined

  const metrics = config.metrics
    .map((metric) => ({ ...metric, value: formatOverviewValue(metric.key, overview) }))

  const panels = config.panels
    ?.map((panel) => buildMain(panel, overview))
    .filter((panel): panel is MainPanelConfig => Boolean(panel))

  const main = config.main ?? config.fallbackMain

  return {
    ...config,
    banner,
    metrics,
    panels,
    main: buildMain(main, overview),
    side: buildSide(config.side, overview),
  }
}
