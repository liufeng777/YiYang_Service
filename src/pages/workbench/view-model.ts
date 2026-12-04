/** 将角色模板与 overview 合成为工作台展示配置。 */
import type {
  DashboardOverview,
  DashboardRecentActivity,
  DashboardStaffLoad,
  DashboardWarningItem,
  WorkbenchAppointmentItem,
  WorkbenchFollowupItem,
  WorkbenchOrderItem,
  WorkbenchOverduePlanMember,
  WorkbenchPlanGroup,
  WorkbenchPlanItem,
  WorkbenchWorkOrderItem,
} from '@/api/modules/workbench'
import { maskName } from '@/components/SensitiveText'
import { FOLLOWUP_STATUS_MAP, FOLLOWUP_TYPE_MAP } from '@/api/modules/followup'
import { WO_STATUS_MAP } from '@/api/modules/work-order'
import { formatAmount, formatDateTime } from '@/utils'
import { formatOverviewValue, overduePlanMemberGroup, readOverviewField } from './fields'
import type {
  ListItem,
  MainPanelConfig,
  SidePanelConfig,
  StatRow,
  TrendBar,
  WorkbenchConfig,
} from './types'

/** 列表卡片最多展示条数：紧凑行高下尽量让一屏容纳更多记录。 */
const TASK_LIST_LIMIT = 6
const ACTIVITY_LIST_LIMIT = 8
const STAFF_LOAD_LIMIT = 10
/** 后端未返回趋势数据时的占位天数与柱体最小高度（含 0 值柱）。 */
const TREND_PLACEHOLDER_DAYS = 10
const MIN_BAR_HEIGHT = 5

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
  const createdAt = order.created_at
    ? formatDateTime(order.created_at * 1000, 'MM-DD HH:mm')
    : ''
  const amount = order.amount != null && order.amount !== '' ? formatAmount(order.amount) : ''
  const orderId = order.order_id ?? order.id
  return {
    title: order.service_name || '待审核订单',
    info: [
      memberText(order.member_name, order.member_id),
      createdAt,
      amount,
    ].filter(Boolean).join(' · '),
    orderId,
    orderNo: order.order_no,
    tag: '待审核',
    tone: 'danger',
    /* 直达订单审核详情 */
    path: orderId != null ? `/order-audit/${orderId}` : undefined,
  }
}

export function planToListItem(plan: WorkbenchPlanItem, group?: WorkbenchPlanGroup): ListItem {
  return {
    title: plan.plan_name || plan.title || plan.health_intent || '健康方案',
    info: memberText(plan.member_name, plan.member_id),
    tag: group?.audit_status === 1 ? '待初审' : '待复核',
    tone: 'danger',
    /* 直达对应会员健康档案的「健康方案」页签 */
    path: plan.member_id != null ? `/health-record/${plan.member_id}?tab=plans` : undefined,
  }
}

export function warningToListItem(warning: DashboardWarningItem): ListItem {
  const severity = warning.severity ?? 0
  const warningId = warning.id ?? warning.warning_id
  return {
    title: warning.title || '健康预警',
    info: memberText(warning.member_name, warning.member_id),
    tag: SEVERITY_TEXT[severity] ?? '待处置',
    tone: severity >= 2 ? 'danger' : 'muted',
    /* 直达预警处置页 */
    path: warningId != null ? `/warning/${warningId}/handle` : undefined,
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
    /* 直达随访详情 */
    path: followup.followup_id != null ? `/followup/${followup.followup_id}` : undefined,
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
    /* 直达工单详情 */
    path: workOrder.work_order_id != null ? `/work-order/${workOrder.work_order_id}` : undefined,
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
    /* 直达活动详情 */
    path: activity.activity_id != null ? `/health-activity/${activity.activity_id}` : undefined,
  }
}

export function staffLoadToListItem(staff: DashboardStaffLoad): ListItem {
  const position = POSITION_TEXT[staff.position] ?? staff.position ?? '未设置岗位'
  return {
    title: staff.staff_name || `员工 #${staff.staff_id}`,
    info: `${position} · 待处理 ${staff.pending_count} · 已完成 ${staff.done_count} · ${staff.hours} 小时`,
    tag: `${staff.total_work} 项工作`,
    tone: staff.pending_count > 0 ? 'danger' : 'muted',
    /* 直达人员管理 */
    path: '/staff',
  }
}

/** 方案待制定：逾期未制定方案的会员，点击直达该会员健康档案的方案页签。 */
export function overduePlanMemberToListItem(member: WorkbenchOverduePlanMember): ListItem {
  /* 后端已返回格式化时间字符串，只取日期部分保持行内紧凑 */
  const accessDate = member.access_time ? member.access_time.split(' ')[0] : ''
  return {
    title: memberText(member.member_name, member.member_id),
    info: [
      member.access_status_name,
      member.gender,
      accessDate ? `接入 ${accessDate}` : '',
      member.last_plan_end_time ? `方案止于 ${member.last_plan_end_time}` : '从未制定方案',
    ].filter(Boolean).join(' · '),
    tag: '方案待制定',
    tone: 'danger',
    /* 直达健康会员详情「健康方案」页签：列表按 member_id 定位接入记录 */
    path: member.member_id != null
      ? `/member?member_id=${member.member_id}&tab=plans`
      : undefined,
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
  let total: number | undefined

  switch (main.source) {
    case 'orders':
      total = workbench?.orders?.count
      items = (workbench?.orders?.items ?? []).slice(0, TASK_LIST_LIMIT).map(orderToListItem)
      break
    case 'plans':
      total = workbench?.plans?.count
      items = (workbench?.plans?.items ?? []).slice(0, TASK_LIST_LIMIT)
        .map((plan) => planToListItem(plan, workbench?.plans))
      break
    case 'planOverdueMembers': {
      const group = overduePlanMemberGroup(overview)
      total = group.count
      items = group.items.slice(0, TASK_LIST_LIMIT).map(overduePlanMemberToListItem)
      break
    }
    case 'warnings':
      total = workbench?.warnings?.count
      items = (workbench?.warnings?.items ?? []).slice(0, TASK_LIST_LIMIT).map(warningToListItem)
      break
    case 'followups':
      total = workbench?.followups?.count
      items = (workbench?.followups?.items ?? []).slice(0, TASK_LIST_LIMIT).map(followupToListItem)
      break
    case 'workOrders':
      total = workbench?.work_orders?.count
      items = (workbench?.work_orders?.items ?? []).slice(0, TASK_LIST_LIMIT).map(workOrderToListItem)
      break
    case 'appointments':
    case 'access':
      total = workbench?.[main.source]?.count
      items = (workbench?.[main.source]?.items ?? []).slice(0, TASK_LIST_LIMIT)
        .map((item) => appointmentToListItem(item, main.source as 'appointments' | 'access'))
      break
    case 'activities':
      total = overview?.recent_activities?.length
      items = (overview?.recent_activities ?? []).slice(0, ACTIVITY_LIST_LIMIT).map(activityToListItem)
      break
    case 'staffLoad':
      total = overview?.dashboard?.staff_load?.length
      items = (overview?.dashboard?.staff_load ?? []).slice(0, STAFF_LOAD_LIMIT).map(staffLoadToListItem)
      break
  }

  return { ...main, items, total: total ?? items.length, emptyText: main.emptyText ?? '暂无数据' }
}

/** 读取数值型展示值（后端部分字段为带百分号的字符串）。 */
function numericValue(value: string): number {
  const numeric = Number(String(value).replace(/[^\d.-]/g, ''))
  return Number.isFinite(numeric) ? numeric : 0
}

/** 为统计行补充相对最大值的可视化比例；全 0 或单位混合时比例为 0（仍渲染轨道）。 */
function withRatio(rows: StatRow[]): StatRow[] {
  const texts = rows.map((row) => String(row.value))
  const percentCount = texts.filter((text) => text.includes('%')).length
  const mixedUnit = percentCount > 0 && percentCount < texts.length
  const numbers = texts.map(numericValue)
  const max = Math.max(...numbers, 0)

  return rows.map((row, index) => ({
    ...row,
    ratio: mixedUnit || max <= 0
      ? 0
      : Math.max((numbers[index] / max) * 100, numbers[index] > 0 ? 10 : 0),
  }))
}

/** 趋势柱：值为 0 时保留最小底座高度，无数据时渲染占位柱，保证图表始终可见。 */
function buildTrendBars(overview: DashboardOverview | undefined): TrendBar[] {
  const trend = overview?.dashboard?.wo_trend
  const values = trend?.values ?? []
  const labels = trend?.labels ?? []

  if (values.length === 0) {
    return Array.from({ length: TREND_PLACEHOLDER_DAYS }, (_, index) => ({
      label: labels[index] ?? `第 ${index + 1} 天`,
      value: 0,
      height: MIN_BAR_HEIGHT,
      zero: true,
      placeholder: true,
    }))
  }

  const maxValue = Math.max(...values, 0)
  return values.map((value, index) => ({
    label: labels[index] ?? `第 ${index + 1} 天`,
    value,
    height: value > 0 && maxValue > 0
      ? Math.max((value / maxValue) * 100, MIN_BAR_HEIGHT + 3)
      : MIN_BAR_HEIGHT,
    zero: !(value > 0),
  }))
}

function buildSideItem(
  side: SidePanelConfig,
  overview: DashboardOverview | undefined,
): SidePanelConfig {
  if (side.type === 'stats') {
    const items = withRatio(
      side.items.map((item) => ({ ...item, value: String(formatOverviewValue(item.key, overview)) })),
    )
    return { ...side, items }
  }

  const bars = buildTrendBars(overview)
  const labels = overview?.dashboard?.wo_trend?.labels ?? []
  const footnote = labels.length > 0
    ? `${labels[0]} 至 ${labels[labels.length - 1]} · 单位：单`
    : side.footnote ?? '后端未返回趋势数据，图表为占位展示'

  return { ...side, bars, footnote }
}

/** 图表面板支持单个或多个配置，统一输出为数组便于网格排布。 */
export function buildSide(
  side: SidePanelConfig | SidePanelConfig[] | undefined,
  overview: DashboardOverview | undefined,
): SidePanelConfig[] | undefined {
  if (!side) return undefined
  const list = Array.isArray(side) ? side : [side]
  return list.map((item) => buildSideItem(item, overview))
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

  const mainConfig = config.main ?? config.fallbackMain
  /* 主面板若已作为任务卡片渲染，避免同一数据在工作台重复出现 */
  const mainDuplicated = Boolean(
    mainConfig && panels?.some((panel) => panel.source === mainConfig.source),
  )

  return {
    ...config,
    banner,
    metrics,
    panels,
    main: mainDuplicated ? undefined : buildMain(mainConfig, overview),
    side: buildSide(config.side, overview),
  }
}
