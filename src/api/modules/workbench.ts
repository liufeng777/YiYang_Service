import { http } from '@/utils/request'
import type { PageResult } from '@/types/api'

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

/** GET /v1/staff/dashboard/overview 最新返回结构。 */
export interface DashboardOverview {
  dashboard: {
    act_summary: DashboardActivitySummary
    staff_load: DashboardStaffLoad[]
    wo_summary: DashboardWorkOrderSummary
    wo_trend: DashboardWorkOrderTrend
  }
  /** 数据日期，Unix 秒时间戳。 */
  date: number
  institution: number
  recent_activities: DashboardRecentActivity[]
  role: string
  staff_id: number
  staff_name: string
}

export interface DashboardWarningItem {
  id: number
  member_id: number
  member_name: string
  severity: number
  title: string
  warning_status: number
}

export function getOverview(params?: { staff_id?: number }) {
  return http.get<DashboardOverview>('/v1/staff/dashboard/overview', { ...params })
}

export function getWarnings(params?: { page?: number; page_size?: number; severity?: number }) {
  return http.get<PageResult<DashboardWarningItem>>('/v1/staff/dashboard/warnings', {
    page: 1,
    page_size: 5,
    ...params,
  })
}
