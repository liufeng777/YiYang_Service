import type { ServiceSimpleItem, StaffDetail, StaffUpdatePayload } from '@/api/modules/staff'

export type StaffTypeKey = 'normal' | 'pro'

export const STAFF_TYPE_MAP: Record<number, string> = {
  1: '普通用户',
  2: '专业医护人员',
}

/** 详情中的授权服务可能按树返回，只提取末级服务项目 ID。 */
export function getLeafServiceIds(items: ServiceSimpleItem[] = []): number[] {
  return items.flatMap((item) => item.children?.length ? getLeafServiceIds(item.children) : [item.id])
}

/** 编辑人员时统一提交全部可维护字段，避免局部更新清空其他信息。 */
export function buildStaffUpdatePayload(
  detail: StaffDetail,
  overrides: Partial<StaffUpdatePayload> = {},
): StaffUpdatePayload {
  return {
    institution_id: detail.institution_id,
    name: detail.name,
    gender: detail.gender ?? 0,
    phone: detail.phone,
    id_card: detail.id_card ?? '',
    staff_type: detail.staff_type,
    position_code: detail.position_code ?? '',
    status: detail.status,
    service_ids: getLeafServiceIds(detail.services),
    avatar_url: detail.avatar_url ?? '',
    brief: detail.brief ?? '',
    ...overrides,
  }
}
