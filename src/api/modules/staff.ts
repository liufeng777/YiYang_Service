import { http } from '@/utils/request'
import type { PageParams, PageResult } from '@/types/api'

/** 服务简要信息；ListAllServiceSimp 按分类树返回时通过 children 挂载子级。 */
export interface ServiceSimpleItem {
  id: number
  name: string
  service_type: number | string
  children?: ServiceSimpleItem[]
}

/** /services/simp 返回的服务分类，services 为 null 时按空分类展示。 */
export interface ServiceCategoryItem {
  id: number
  name: string
  services?: ServiceSimpleItem[] | null
  status: number
}

export interface ServiceSimpleListResult {
  list: ServiceCategoryItem[]
}

export interface StaffItem {
  id: number
  institution_id: number
  institution_name: string
  position_code?: string
  position_name?: string
  staff_type: number
  name: string
  /** 0-未知 1-男 2-女。 */
  gender?: number
  phone: string
  avatar_url: string
  /** 个人简介 */
  brief?: string
  title: string
  referral_code?: string
  status: number
  upcoming_credential_expire: boolean
}

export interface StaffDetail extends StaffItem {
  id_card?: string
  credentials?: CredentialItem[]
  schedule_count?: number
  /** 已授权服务，替代原 service_ids 数字数组。 */
  services?: ServiceSimpleItem[]
}

export const STAFF_GENDER_MAP: Record<number, string> = {
  0: '未知',
  1: '男',
  2: '女',
}

export const STAFF_GENDER_OPTIONS = Object.entries(STAFF_GENDER_MAP).map(([value, label]) => ({
  value: Number(value),
  label,
}))

/** 按手机号查询人员结果。 */
export interface StaffSearchItem {
  id: number,
  id_card: string,
  name: string,
  phone: string,
  referral_code: string,
  title: string
  gender: number
}

type StaffSearchResponse = StaffSearchItem | StaffSearchItem[] | null

interface StaffSearchError {
  code?: number
  response?: {
    status?: number
    data?: { code?: number }
  }
}

function isStaffNotFoundError(error: unknown) {
  const { code, response } = (error ?? {}) as StaffSearchError
  return code === 404 || response?.status === 404 || response?.data?.code === 404
}

/** GET /api/v1/staff/staffs/by-phone：按完整手机号精确查找人员。 */
export async function searchStaffByPhone(phone: string) {
  try {
    const result = await http.get<StaffSearchResponse>(
      '/v1/staff/staffs/by-phone',
      { phone: phone.trim() },
      { skipErrorHandler: true },
    )
    if (!result) return []
    return Array.isArray(result) ? result : [result]
  } catch (error) {
    // 404 是新增流程的正常分支：没有可绑定的已存在人员，继续创建新人员。
    if (isStaffNotFoundError(error)) return []
    throw error
  }
}

/** POST /api/v1/staff/staffs/existed-one：把已存在人员绑定到当前机构。 */
export function bindExistingStaff(staffId: number) {
  return http.post<null>('/v1/staff/staffs/existed-one', { staff_id: staffId })
}

export interface CredentialItem {
  id: number
  staff_id: number
  credential_type: string
  file_urls: string[]
  valid_until: string
  audit_status: 0 | 1 | 2
  audited_by?: string
  audited_at?: string
}

export interface PositionItem {
  id: number
  position_code: string
  position_name: string
  description?: string
  status?: number
}

export function getStaffList(params: PageParams & {
  staff_type?: number
  status?: number
  position_code?: string
  keyword?: string
}) {
  return http.get<PageResult<StaffItem>>('/v1/staff/staffs', { ...params })
}

export function createStaff(data: Partial<StaffItem> & {
  password?: string
  gender?: number
  id_card?: string
  position_code?: string
  /** 新增专业服务人员时选择的服务项目 ID。 */
  service_ids?: number[]
}) {
  return http.post<StaffItem>('/v1/staff/staffs', data)
}

export function getStaffDetail(id: number | string) {
  return http.get<StaffDetail>(`/v1/staff/staffs/${id}`)
}

/** 编辑人员使用全量可维护字段，避免只传变更项导致其他资料被覆盖。 */
export interface StaffUpdatePayload {
  institution_id: number
  name: string
  gender: number
  phone: string
  id_card: string
  staff_type: number
  position_code: string
  status: number
  service_ids: number[]
  /** 头像地址：先调上传接口拿到 url 再回填 */
  avatar_url: string
  /** 个人简介 */
  brief: string
}

export function updateStaff(id: number | string, data: StaffUpdatePayload) {
  return http.put<null>(`/v1/staff/staffs/${id}`, data)
}

/** PUT /api/v1/staff/staffs/{id}/status：仅更新人员启用状态。 */
export function updateStaffStatus(id: number | string, data: { status: 1 | 9 }) {
  return http.put<null>(`/v1/staff/staffs/${id}/status`, data)
}

/** POST /api/v1/staff/staffs/{id}/reset-password：重置密码并通过短信下发。 */
export function resetStaffPassword(id: number | string) {
  return http.post<null>(`/v1/staff/staffs/${id}/reset-password`)
}

export function deleteStaff(id: number | string) {
  return http.delete<null>(`/v1/staff/staffs/${id}`)
}

export function getStaffCredentials(id: number | string) {
  return http.get<CredentialItem[]>(`/v1/staff/staffs/${id}/credentials`)
}

export function createCredential(id: number | string, data: Partial<CredentialItem>) {
  return http.post<CredentialItem>(`/v1/staff/staffs/${id}/credentials`, data)
}

export function updateCredential(id: number | string, data: Partial<CredentialItem>) {
  return http.put<null>(`/v1/staff/credentials/${id}`, data)
}

export function getPositions() {
  return http.get<PageResult<PositionItem>>('/v1/staff/positions')
}

/** ListAllServiceSimp：所有服务简要信息，按分类树状返回。 */
export function getAllServicesSimp() {
  return http.get<ServiceSimpleListResult>('/v1/staff/services/simp')
}
