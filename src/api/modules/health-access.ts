import { http } from '@/utils/request'
import type { PageParams, PageResult } from '@/types/api'
import type { ApiData, Id } from './common'

export const HEALTH_ACCESS_STATUS_MAP: Record<number, string> = {
  0: '未接入', 1: '待处理', 2: '管理拒绝', 3: '待健管师确认', 4: '健管师拒绝', 5: '已接入',
}

/** 全局 StatusTag 色调：待处理提醒、待确认信息、拒绝风险、已接入成功。 */
export const HEALTH_ACCESS_STATUS_COLOR_MAP: Record<number, string> = {
  0: 'gray', 1: 'orange', 2: 'red', 3: 'blue', 4: 'red', 5: 'green',
}

/** 随访记录：谁在什么时间跟进了什么内容。 */
export interface HealthAccessFollowupRecord {
  content?: string
  operator_id: number,
  /** 跟进时间（UTC 秒） */
  time?: number
  operator_name?: string
  operator_role?: string; // Admin / Doctor / HealthMgr / Caregiver
}

/** 操作记录：一次状态流转的动作名称、人员与说明。 */
export interface HealthAccessOperateRecord {
  action: string,
  content: string,
  created_at: number,
  op_name: string, // 操作名称
  operator: string // 操作人员名称
}

export interface HealthAccessItem extends ApiData {
  apply_code: string,
  created_at: number,
  demand_desc: string,
  demand_tags: string[],
  followup_records: HealthAccessFollowupRecord[],
  health_intent: string,
  id: number,
  institution_id: number,
  institution_name: string,
  lead_id: number,
  member_id: number,
  member_name: string,
  mobile: string,
  operate_records: HealthAccessOperateRecord[],
  relation: number,
  remark: string,
  source_type: number,
  staff_id: number,
  staff_name: string,
  status: number,
  updated_at: number,
  user_id: number
}

export interface HealthAccessCreate extends ApiData {
  member_id: number
  institution_id?: number
  source_type?: number
  demand_desc?: string
  demand_tags?: string
  health_intent?: string
  relation?: number
  remark?: string
}

export function getHealthAccesses(params: PageParams & {
  status?: number
  source_type?: number
  key?: string
  days?: number
}) {
  return http.get<PageResult<HealthAccessItem>>('/v1/staff/health-accesses', { ...params })
}

export function createHealthAccess(data: HealthAccessCreate) {
  return http.post<ApiData>('/v1/staff/health-accesses', data)
}

export function getHealthAccessDetail(id: Id) {
  return http.get<HealthAccessItem>(`/v1/staff/health-accesses/${id}`)
}

export function assignHealthAccess(id: Id, data: { staff_id: number }) {
  return http.post<ApiData>(`/v1/staff/health-accesses/${id}/assign`, data)
}

export function confirmHealthAccess(id: Id, data: { relation?: number } = {}) {
  return http.post<ApiData>(`/v1/staff/health-accesses/${id}/confirm`, data)
}

export function followupHealthAccess(id: Id, data: { content: string }) {
  return http.post<ApiData>(`/v1/staff/health-accesses/${id}/followup`, data)
}

export function rejectHealthAccess(id: Id, data: { reason?: string } = {}) {
  return http.post<ApiData>(`/v1/staff/health-accesses/${id}/reject`, data)
}

export function transferHealthAccess(id: Id, data: { institution_id: number; reason?: string }) {
  return http.post<ApiData>(`/v1/staff/health-accesses/${id}/transfer`, data)
}
