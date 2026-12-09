import { http } from '@/utils/request'
import type { PageParams, PageResult } from '@/types/api'
import type { ApiData, Id } from './common'

export type HealthPlanStatus = 1 | 2 | 3 | 9
export type InterventionFieldType = 1 | 2 | 3 | 4 | 5

export interface HealthPlanGoal extends ApiData {
  id?: Id
  category?: number // 1关键指标   2用药依从  3饮食  4运动  5睡眠  6急性事件与安全  7心理情绪
  goal_code?: string
  goal_label?: string
  goal_basis?: string
  status?: number
  sort_order?: number
}

export interface HealthPlanIntervention extends ApiData {
  id?: Id
  interv_code?: string
  interv_name?: string
  action_desc?: string
  interv_basis?: string
  field_type?: InterventionFieldType // 1数值/2文本/3布尔/4枚举/5多选
  field_unit?: string
  metric_code?: string
  option_json?: string
  checkin_freq_type?: 1 | 2 // 1每日 / 2每周N次
  checkin_freq_value?: number // 每周N时的N (每日恒1)
  required?: number
  status?: number
  sort_order?: number
}

export interface HealthPlanReview extends ApiData {
  id?: Id
  action?: 1 | 2 | 3 | 4 | 9
  operator_id?: Id
  operator_name?: string
  role?: string
  remark?: string
  operated_at?: number
}

/** 通用 object 响应保留扩展字段，核心字段与设计 v2.3 中的 v2.4/v2.5 决策对齐。 */
export interface HealthPlan extends ApiData {
  id: Id
  member_id?: Id
  plan_type?: number // 1 健康方案
  health_intent?: string
  duration_days?: number
  review_remark?: string
  status?: HealthPlanStatus
  /** 方案开始日期，UTC 秒级时间戳。 */
  start_date?: number
  /** 方案结束日期，UTC 秒级时间戳。 */
  end_date?: number
  created_at?: number
  updated_at?: number
  goal_count?: number
  intervention_count?: number
  goals?: HealthPlanGoal[]
  interventions?: HealthPlanIntervention[]
  audit_reviews?: HealthPlanReview[]
  confirmed_by_name: string
  created_by_name: string
}

export interface HealthPlanDetail extends ApiData {
  plan?: HealthPlan
  goals?: HealthPlanGoal[]
  interventions?: HealthPlanIntervention[]
  audit_reviews?: HealthPlanReview[]
}

export interface HealthPlanPayload {
  plan_type: number
  health_intent?: string
  duration_days: number
  start_date?: number
  end_date?: number
  goals: HealthPlanGoal[]
  interventions: HealthPlanIntervention[]
}

export interface HealthPlanDraftRequest {
  requirement: string
  plan_type?: number
  duration_days?: number
  use_health_record?: number
}

export interface HealthPlanDraft {
  plan_type?: number
  health_intent?: string
  duration_days?: number
  goals: HealthPlanGoal[]
  interventions: HealthPlanIntervention[]
}

export interface HealthPlanDraftResult extends ApiData {
  task_no?: string
  status?: 1 | 2 | 3
  error_msg?: string
  goals?: HealthPlanGoal[]
  interventions?: HealthPlanIntervention[]
  draft?: HealthPlanDraft
}

export interface HealthPlanCheckinItem {
  intervention_id: number
  field_value?: number
  value_text?: string
  is_abnormal?: number
}

export interface HealthPlanCheckin extends HealthPlanCheckinItem, ApiData {
  id: Id
  plan_id?: Id
  member_id?: Id
  checkin_time?: number
  created_at?: number
}

/** checkin-stats 的真实响应字段；rate 为不带百分号的百分比字符串。 */
export interface HealthPlanInterventionStat extends ApiData {
  intervention_id?: Id
  interv_code?: string
  interv_name?: string
  due_times?: number
  actual_times?: number
  rate?: string | number
}

export interface HealthPlanCheckinStats extends ApiData {
  plan_id?: Id
  due_times?: number
  actual_times?: number
  missing_times?: number
  rate?: string | number
  consecutive_days?: number
  interv_stats?: HealthPlanInterventionStat[]
}

export interface HealthPlanCheckinDueItem extends ApiData {
  intervention_id?: Id
  interv_code?: string
  interv_name?: string
  field_type?: InterventionFieldType
  checkin_freq_type?: 1 | 2
  checkin_freq_value?: number
  due_times?: number
}

export interface HealthPlanCheckinDue extends ApiData {
  plan_id?: Id
  list?: HealthPlanCheckinDueItem[]
}

/** checkin-dued / checkin-stats 的日期参数均为 UTC 秒。 */
export interface PlanCheckinDateParams {
  start_date?: number
  end_date?: number
}

export function getHealthPlans(memberId: Id, params: PageParams & { status?: HealthPlanStatus }) {
  return http.get<PageResult<HealthPlan>>(`/v1/staff/members/${memberId}/plans`, { ...params })
}

export function createHealthPlan(memberId: Id, data: HealthPlanPayload) {
  return http.post<HealthPlanDetail>(`/v1/staff/members/${memberId}/plans`, data)
}

export function getHealthPlanDetail(id: Id) {
  return http.get<HealthPlanDetail>(`/v1/staff/plans/${id}`)
}

export function updateHealthPlan(id: Id, data: HealthPlanPayload) {
  return http.put<HealthPlanDetail>(`/v1/staff/plans/${id}`, data)
}

export function createHealthPlanDraft(memberId: Id, data: HealthPlanDraftRequest) {
  // 仅提交文档允许的字段，避免把表单内部状态或其他扩展字段带入请求。
  const payload: HealthPlanDraftRequest = { requirement: data.requirement.trim() }
  if (data.plan_type !== undefined) payload.plan_type = Number(data.plan_type)
  if (data.duration_days !== undefined) payload.duration_days = Number(data.duration_days)
  if (data.use_health_record !== undefined) payload.use_health_record = Number(data.use_health_record)
  return http.post<{ task_no: string; poll_url?: string }>(`/v1/staff/members/${memberId}/plan-drafts`, payload)
}

export function getHealthPlanDraft(taskNo: string) {
  return http.get<HealthPlanDraftResult>(`/v1/staff/plan-drafts/${encodeURIComponent(taskNo)}`)
}

/** 审核意见随履历追加，并回写方案的 review_remark。 */
export function reviewHealthPlan(id: Id, data: { pass: boolean; remark?: string }) {
  return http.post<ApiData>(`/v1/staff/plans/${id}/review`, data)
}

export function abandonHealthPlan(id: Id) {
  return http.post<ApiData>(`/v1/staff/plans/${id}/abandon`)
}

export function createHealthPlanCheckin(id: Id, data: { items: HealthPlanCheckinItem[] }) {
  return http.post<ApiData>(`/v1/staff/plans/${id}/checkin`, data)
}

export function updateHealthPlanCheckin(id: Id, checkinId: Id, data: HealthPlanCheckinItem) {
  return http.put<ApiData>(`/v1/staff/plans/${id}/checkins/${checkinId}`, data)
}

export function deleteHealthPlanCheckin(id: Id, checkinId: Id) {
  return http.delete<ApiData>(`/v1/staff/plans/${id}/checkins/${checkinId}`)
}

export function getHealthPlanCheckinDue(id: Id, params?: PlanCheckinDateParams) {
  return http.get<HealthPlanCheckinDue>(`/v1/staff/plans/${id}/checkin-dued`, { ...params })
}

export function getHealthPlanCheckinStats(id: Id, params?: PlanCheckinDateParams) {
  return http.get<HealthPlanCheckinStats>(`/v1/staff/plans/${id}/checkin-stats`, { ...params })
}

export function getHealthPlanCheckins(id: Id, params: PageParams & {
  intervention_id?: Id
  start_time?: number
  end_time?: number
}) {
  return http.get<PageResult<HealthPlanCheckin>>(`/v1/staff/plans/${id}/checkins`, { ...params })
}

/* ===== 干预项字典（GET/POST /v1/staff/intervention-dicts） ===== */

/** 干预项字典项：category 与健康目标的分类同枚举（GOAL_CATEGORY_META）。 */
export interface InterventionDictItem extends ApiData {
  interv_code: string
  interv_name: string
  /** 干预类别（=目标分类） */
  category?: number
  field_type?: InterventionFieldType
  field_unit?: string
  metric_code?: string
  /** 联表回填的关联指标名称（详情接口） */
  metric_name?: string
  option_json?: string
  action_desc?: string
  remark?: string
  sort_order?: number
  /** 1 启用 / 9 停用 */
  status?: number
}

export interface InterventionDictParams extends PageParams {
  /** 干预编码/名称模糊匹配 */
  keyword?: string
  /** 干预类别（0/不传=全部） */
  category?: number
  /** 1 启用 / 9 停用 / 0 全部 */
  status?: number
  field_type?: number
}

export interface InterventionDictPayload {
  interv_code: string
  interv_name: string
  category?: number
  field_type?: InterventionFieldType
  field_unit?: string
  metric_code?: string
  option_json?: string
  action_desc?: string
  remark?: string
  sort_order?: number
}

/** 编辑参数：interv_code 为路径参数，不可修改。 */
export type InterventionDictUpdatePayload = Omit<InterventionDictPayload, 'interv_code'>

export function getInterventionDicts(params: InterventionDictParams) {
  return http.get<PageResult<InterventionDictItem>>('/v1/staff/intervention-dicts', { ...params })
}

export function getInterventionDict(code: string) {
  return http.get<InterventionDictItem>(`/v1/staff/intervention-dicts/${encodeURIComponent(code)}`)
}

export function createInterventionDict(data: InterventionDictPayload) {
  return http.post<ApiData>('/v1/staff/intervention-dicts', data)
}

export function updateInterventionDict(code: string, data: InterventionDictUpdatePayload) {
  return http.put<ApiData>(`/v1/staff/intervention-dicts/${encodeURIComponent(code)}`, data)
}

/** 启停：1=启用 / 9=停用；已被方案引用建议只停用不删除。 */
export function updateInterventionDictStatus(code: string, status: 1 | 9) {
  return http.put<ApiData>(`/v1/staff/intervention-dicts/${encodeURIComponent(code)}/status`, { status })
}

export function deleteInterventionDict(code: string) {
  return http.delete<ApiData>(`/v1/staff/intervention-dicts/${encodeURIComponent(code)}`)
}

/**
 * 字典项 → 方案干预项：勾选字典后带入编码/名称/打卡字段类型/单位/关联指标/可选项，
 * 打卡频次给默认值（每日 1 次）。表单不再手填这些字段，但提交时仍完整带给方案接口。
 */
export function interventionFromDict(item: InterventionDictItem): HealthPlanIntervention {
  return {
    interv_code: item.interv_code,
    interv_name: item.interv_name,
    action_desc: item.action_desc ?? '',
    field_type: item.field_type ?? 1,
    field_unit: item.field_unit || undefined,
    metric_code: item.metric_code || undefined,
    option_json: item.option_json || undefined,
    checkin_freq_type: 1,
    checkin_freq_value: 1,
  }
}
