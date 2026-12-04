import { http } from '@/utils/request'

export interface DashboardWorkOrderSummary {
  aborted: number
  cancelled: number
  completed: number
  /** 后端返回带百分号的字符串，如 "75.0%"。 */
  completion_rate: string
  pending: number
  total: number
}

export interface DashboardActivitySummary {
  activity_count: number
  capacity_total: number
  /** 后端返回带百分号的字符串，如 "60.0%"。 */
  reg_rate: string
  registered_total: number
}

export interface DashboardStaffLoad {
  done_count: number
  hours: number
  pending_count: number
  position: string
  staff_id: number
  staff_name: string
  total_work: number
}

export interface DashboardWorkOrderTrend {
  labels: string[]
  values: number[]
}

export interface DashboardRecentActivity {
  activity_id: number
  activity_type: number
  cover_image: string
  end_date: number
  location: string
  max_participants: number
  registered_count: number
  start_date: number
  status: number
  target_crowd: string
  title: string
}

/** 医生待审核订单；条目字段按接口实际返回可选，避免空数组场景过度约束。 */
export interface WorkbenchOrderItem {
  id?: number
  order_id?: number
  order_no?: string
  member_id?: number
  member_name?: string
  service_name?: string
  /** 订单金额，后端按十进制字符串返回。 */
  amount?: string
  /** 下单时间，Unix 秒时间戳。 */
  created_at?: number
  expect_staff?: number
}

/** 方案任务（待初审 / 待复核方案，医生复核使用）。 */
export interface WorkbenchPlanItem {
  id?: number
  plan_id?: number
  member_id?: number
  member_name?: string
  title?: string
  plan_name?: string
  health_intent?: string
  status?: number
  audit_status?: number
}

export interface DashboardWarningItem {
  id?: number
  warning_id?: number
  member_id?: number
  member_name?: string
  severity?: number
  title?: string
  warning_status?: number
}

export interface WorkbenchWorkOrderItem {
  work_order_id: number
  work_order_no?: string
  member_id?: number
  member_name?: string
  service_name?: string
  assigned_staff_name?: string
  expect_staff_name?: string
  expected_start_at?: number
  wo_status?: number
}

export interface WorkbenchFollowupItem {
  followup_id: number
  followup_type?: number
  member_id?: number
  member_name?: string
  plan_time?: number
  status?: number
  warning_id?: number
}

/** 预约 / 接待条目当前响应为空，保留通用任务字段供后续列表渲染。 */
export interface WorkbenchAppointmentItem {
  id?: number
  appointment_id?: number
  member_id?: number
  member_name?: string
  title?: string
  appointment_time?: number
  status?: number
}

export interface WorkbenchTaskGroup<T> {
  /** 当前待处理任务数。 */
  count: number
  /** 已完成任务数。 */
  done_count: number
  items: T[]
}

export interface WorkbenchPlanGroup extends WorkbenchTaskGroup<WorkbenchPlanItem> {
  /** 1-健管师初审；2-医生复核。 */
  audit_status: 1 | 2
}

/** 逾期未制定方案的会员（健管师「方案待制定」待办，对应 workbench.plan_overdue）。 */
export interface WorkbenchOverduePlanMember {
  member_id?: number
  member_name?: string
  /** 性别文案（后端已转「男 / 女」） */
  gender?: string
  /** 接入状态码及文案 */
  access_status?: number
  access_status_name?: string
  /** 接入时间（后端已格式化的字符串） */
  access_time?: string
  /** 最近一次方案结束时间；空字符串表示从未制定过方案 */
  last_plan_end_time?: string
}

/** 分组结构兼容：后端可能直接返回数组、{ count, items } 或分页式 { count, list }。 */
export interface WorkbenchOverduePlanGroup {
  count?: number
  items?: WorkbenchOverduePlanMember[]
  list?: WorkbenchOverduePlanMember[]
}

export interface WorkbenchManagedMembers {
  high_risk_count: number
  managed_total: number
  new_received_count: number
  /** 方案逾期（未制定）会员数 */
  plan_overdue_count?: number
  uncontacted_count: number
}

/** GET /v1/staff/dashboard/overview：管理员返回 dashboard，业务岗位返回 workbench。 */
export interface DashboardOverview {
  dashboard?: {
    act_summary: DashboardActivitySummary
    staff_load: DashboardStaffLoad[]
    wo_summary: DashboardWorkOrderSummary
    wo_trend: DashboardWorkOrderTrend
  }
  workbench?: {
    orders?: WorkbenchTaskGroup<WorkbenchOrderItem>
    plans?: WorkbenchPlanGroup
    /** 逾期未制定方案的会员名单（当前后端字段名为 plan_overdue） */
    plan_overdue?: WorkbenchOverduePlanGroup | WorkbenchOverduePlanMember[]
    /** 兼容旧字段名 */
    plan_overdue_members?: WorkbenchOverduePlanGroup | WorkbenchOverduePlanMember[]
    warnings?: WorkbenchTaskGroup<DashboardWarningItem>
    access?: WorkbenchTaskGroup<WorkbenchAppointmentItem>
    appointments?: WorkbenchTaskGroup<WorkbenchAppointmentItem>
    followups?: WorkbenchTaskGroup<WorkbenchFollowupItem>
    managed_members?: WorkbenchManagedMembers
    work_orders?: WorkbenchTaskGroup<WorkbenchWorkOrderItem>
  }
  /** 数据日期，Unix 秒时间戳。 */
  date: number
  institution: number
  recent_activities: DashboardRecentActivity[]
  /** dashboard-管理员；workbench-医生、健管师等业务岗位。 */
  role: string
  staff_id: number
  staff_name: string
}

export function getOverview(params?: { staff_id?: number }) {
  return http.get<DashboardOverview>('/v1/staff/dashboard/overview', { ...params })
}
