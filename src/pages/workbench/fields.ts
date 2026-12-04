/** 按明确字段路径读取 overview，避免不同业务计数混用。 */
import type { DashboardOverview, WorkbenchOverduePlanMember } from '@/api/modules/workbench'
import type { OverviewFieldKey } from './types'

/** 方案待制定（逾期未制定方案会员）分组：优先读取 plan_overdue，兼容旧字段与三种结构。 */
export function overduePlanMemberGroup(overview?: DashboardOverview): {
  count: number
  items: WorkbenchOverduePlanMember[]
} {
  const raw = overview?.workbench?.plan_overdue ?? overview?.workbench?.plan_overdue_members
  if (Array.isArray(raw)) return { count: raw.length, items: raw }
  const items = raw?.items ?? raw?.list ?? []
  return { count: raw?.count ?? items.length, items }
}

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
  'workbench.orders.count': (o) => o.workbench?.orders?.count ?? 0,
  'workbench.orders.done_count': (o) => o.workbench?.orders?.done_count ?? 0,
  'workbench.plans.count': (o) => o.workbench?.plans?.count ?? 0,
  'workbench.plans.done_count': (o) => o.workbench?.plans?.done_count ?? 0,
  'workbench.plan_overdue.count': (o) => overduePlanMemberGroup(o).count,
  'workbench.warnings.count': (o) => o.workbench?.warnings?.count ?? 0,
  'workbench.warnings.done_count': (o) => o.workbench?.warnings?.done_count ?? 0,
  'workbench.access.count': (o) => o.workbench?.access?.count ?? 0,
  'workbench.access.done_count': (o) => o.workbench?.access?.done_count ?? 0,
  'workbench.appointments.count': (o) => o.workbench?.appointments?.count ?? 0,
  'workbench.appointments.done_count': (o) => o.workbench?.appointments?.done_count ?? 0,
  'workbench.followups.count': (o) => o.workbench?.followups?.count ?? 0,
  'workbench.followups.done_count': (o) => o.workbench?.followups?.done_count ?? 0,
  'workbench.work_orders.count': (o) => o.workbench?.work_orders?.count ?? 0,
  'workbench.work_orders.done_count': (o) => o.workbench?.work_orders?.done_count ?? 0,
  'workbench.managed_members.managed_total': (o) => o.workbench?.managed_members?.managed_total ?? 0,
  'workbench.managed_members.high_risk_count': (o) => o.workbench?.managed_members?.high_risk_count ?? 0,
  'workbench.managed_members.new_received_count': (o) => o.workbench?.managed_members?.new_received_count ?? 0,
  'workbench.managed_members.plan_overdue_count': (o) => o.workbench?.managed_members?.plan_overdue_count ?? 0,
  'workbench.managed_members.uncontacted_count': (o) => o.workbench?.managed_members?.uncontacted_count ?? 0,
}

export function readOverviewField(
  key: OverviewFieldKey | undefined,
  overview?: DashboardOverview,
): number | string | undefined {
  if (!key || !overview) return undefined
  return OVERVIEW_READERS[key](overview)
}

export function formatOverviewValue(
  key: OverviewFieldKey | undefined,
  overview?: DashboardOverview,
): number | string {
  const value = readOverviewField(key, overview)
  return value === undefined ? '-' : value
}
