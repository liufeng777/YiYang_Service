/**
 * 工作台数值读取器
 * 按配置中的 OverviewFieldKey 从 GET /dashboard/overview 取数，
 * 避免用指标文案标签做模糊匹配导致口径错乱（如「待审核服务订单」误匹配「订单」）
 */
import type { DashboardOverview } from '@/api/modules/workbench'
import type { OverviewFieldKey } from './types'

/** 字段键 → 取值函数（前端仅读取接口已返回的字段） */
const OVERVIEW_READERS: Record<
  OverviewFieldKey,
  (overview: DashboardOverview) => number | string
> = {
  'dashboard.wo_summary.pending': (o) => o.dashboard?.wo_summary?.pending ?? 0,
  'dashboard.wo_summary.total': (o) => o.dashboard?.wo_summary?.total ?? 0,
  'dashboard.wo_summary.completed': (o) => o.dashboard?.wo_summary?.completed ?? 0,
  'dashboard.wo_summary.completion_rate': (o) => o.dashboard?.wo_summary?.completion_rate ?? '0.0%',
  'dashboard.wo_summary.aborted': (o) => o.dashboard?.wo_summary?.aborted ?? 0,
  'dashboard.wo_summary.cancelled': (o) => o.dashboard?.wo_summary?.cancelled ?? 0,
  'dashboard.act_summary.activity_count': (o) => o.dashboard?.act_summary?.activity_count ?? 0,
  'dashboard.act_summary.capacity_total': (o) => o.dashboard?.act_summary?.capacity_total ?? 0,
  'dashboard.act_summary.registered_total': (o) => o.dashboard?.act_summary?.registered_total ?? 0,
  'dashboard.act_summary.reg_rate': (o) => o.dashboard?.act_summary?.reg_rate ?? '0.0%',
}

/**
 * 读取 overview 字段值
 * @returns 未配置 key 或接口数据未就绪时返回 undefined（展示为「-」）
 */
export function readOverviewField(
  key: OverviewFieldKey | undefined,
  overview?: DashboardOverview,
): number | string | undefined {
  if (!key || !overview) return undefined
  return OVERVIEW_READERS[key](overview)
}

/** 格式化展示值：无数据来源 / 未加载时统一显示「-」 */
export function formatOverviewValue(
  key: OverviewFieldKey | undefined,
  overview?: DashboardOverview,
): number | string {
  const value = readOverviewField(key, overview)
  return value === undefined ? '-' : value
}
