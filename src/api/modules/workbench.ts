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

/** 方案初审 / 复核任务。 */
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

export interface WorkbenchManagedMembers {
  high_risk_count: number
  managed_total: number
  new_received_count: number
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
