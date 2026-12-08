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

/**
 * 会员关系枚举（user 相对 member，对齐后端 UserMemberRelation* 常量，值域 1~7、9）。
 * 反向语义：2 子女 ↔ 父母、5 孙辈 ↔ 祖辈、6 父母 ↔ 子女、7 祖辈 ↔ 孙辈。
 */
export const MEMBER_RELATION_MAP: Record<number, string> = {
  1: '本人',
  2: '子女',
  3: '配偶',
  4: '兄弟姐妹',
  5: '孙辈',
  6: '父母',
  7: '祖辈',
  9: '其他',
}

/** 关系下拉选项（数字键升序，9 其他排最后）。 */
export const MEMBER_RELATION_OPTIONS = Object.entries(MEMBER_RELATION_MAP)
  .map(([value, label]) => ({ value: Number(value), label }))

/** 关系默认值：本人（后端 relation 默认 1）。 */
export const DEFAULT_MEMBER_RELATION = 1

/** 关系文案；未知值回退为「关系 N」，空值回退为空串由调用方决定占位。 */
export function memberRelationLabel(value?: number | null): string {
  if (value == null) return ''
  return MEMBER_RELATION_MAP[value] ?? `关系 ${value}`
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

/** 操作记录：一次状态流转的动作、执行人与备注（对齐最新接口的 action / action_name / operator_xxx / time）。 */
export interface HealthAccessOperateRecord {
  /** 动作编码，如 admin_create / admin_assign / staff_confirm */
  action: string
  /** 动作名称（中文），如「管理员登记」「分配健管师」「健管师确认」 */
  action_name?: string
  operator_id: number
  /** 执行人姓名 */
  operator_name?: string
  /** 执行人岗位码：Admin / Doctor / HealthMgr / Caregiver */
  operator_role?: string
  /** 备注 / 说明 */
  remark?: string
  /** 操作时间（UTC 秒） */
  time?: number
  /* ---- 以下为历史字段，新接口不再返回，仅作兼容兜底 ---- */
  content?: string
  created_at?: number
  op_name?: string
  operator?: string
}

export interface HealthAccessItem extends ApiData {
  apply_code: string,
  created_at: number,
  /** 需求描述（必填说明的补充文本，界面上作为「需求说明」展示） */
  demand_desc: string,
  /** 需求标签：接口/列表可能返回字符串数组或 JSON 数组字符串，统一用 parseDemandTags 解析 */
  demand_tags: string[] | string,
  followup_records: HealthAccessFollowupRecord[],
  id: number,
  institution_id: number,
  institution_name: string,
  lead_id: number,
  member_id: number,
  member_name: string,
  mobile: string,
  operate_records: HealthAccessOperateRecord[],
  /** 申请人相对会员的关系，取值见 MEMBER_RELATION_MAP（1 本人 … 7 祖辈、9 其他） */
  relation: number,
  remark: string,
  source_type: number,
  staff_id: number,
  staff_name: string,
  status: number,
  updated_at: number,
  user_id: number
}

/** 健康服务接入创建/更新请求体（不再使用 health_intent，意向统一走 demand_tags + demand_desc）。 */
export interface HealthAccessCreate extends ApiData {
  member_id: number
  institution_id?: number
  source_type?: number
  /** 需求描述：补充说明，选填 */
  demand_desc?: string
  /** 需求标签 JSON 数组字符串，如 ["高血压管理","糖尿病管理"]，由 stringifyDemandTags 生成 */
  demand_tags?: string
  /** 申请人相对会员的关系，默认 1（本人），取值见 MEMBER_RELATION_MAP */
  relation?: number
  remark?: string
}

/** 需求标签（需求标签）字典接口返回：兼容直接数组、JSON 数组字符串与 { tags, settings_key } 三种形态。 */
export interface DemandTagsResult {
  tags?: unknown
  settings_key?: string
}

export function getHealthAccessDemandTags() {
  return http.get<DemandTagsResult | string[] | string>('/v1/staff/health-accesses/demand-tags')
}

/**
 * 统一解析需求标签：字典接口与接入记录的 demand_tags 都可能是数组、JSON 数组字符串，
 * 或包了一层 { tags }。规整为去空、去重的字符串数组；非 JSON 的纯文本按单个标签处理。
 */
export function parseDemandTags(raw: unknown): string[] {
  if (raw == null) return []
  let value = raw
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return []
    try {
      value = JSON.parse(text)
    } catch {
      return [text]
    }
  }
  if (Array.isArray(value)) {
    const list = value.map((item) => String(item ?? '').trim()).filter(Boolean)
    return Array.from(new Set(list))
  }
  if (typeof value === 'object') {
    const tags = (value as DemandTagsResult).tags
    return tags === value ? [] : parseDemandTags(tags)
  }
  return []
}

/** 提交前把选中标签序列化为 JSON 数组字符串；未选择时返回 undefined，不传该字段。 */
export function stringifyDemandTags(tags?: string[] | null): string | undefined {
  const list = parseDemandTags(tags ?? [])
  return list.length ? JSON.stringify(list) : undefined
}

export function getHealthAccesses(params: PageParams & {
  status?: number
  source_type?: number
  key?: string
  days?: number
  /** 指定会员ID：逗号分隔（1,2,3）或 JSON 数组（[1,2,3]），非空时只返回这些会员的接入信息 */
  member_ids?: string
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

/** 确认接入：relation 为申请人相对会员的关系（见 MEMBER_RELATION_MAP），不传由后端默认 1。 */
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
