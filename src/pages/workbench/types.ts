/** 工作台模板与 overview 字段类型。 */

export type OverviewFieldKey =
  | 'dashboard.wo_summary.pending'
  | 'dashboard.wo_summary.total'
  | 'dashboard.wo_summary.completed'
  | 'dashboard.wo_summary.completion_rate'
  | 'dashboard.wo_summary.aborted'
  | 'dashboard.wo_summary.cancelled'
  | 'dashboard.act_summary.activity_count'
  | 'dashboard.act_summary.capacity_total'
  | 'dashboard.act_summary.registered_total'
  | 'dashboard.act_summary.reg_rate'
  | 'workbench.orders.count'
  | 'workbench.orders.done_count'
  | 'workbench.plans.count'
  | 'workbench.plans.done_count'
  | 'workbench.warnings.count'
  | 'workbench.warnings.done_count'
  | 'workbench.access.count'
  | 'workbench.access.done_count'
  | 'workbench.appointments.count'
  | 'workbench.appointments.done_count'
  | 'workbench.followups.count'
  | 'workbench.followups.done_count'
  | 'workbench.work_orders.count'
  | 'workbench.work_orders.done_count'
  | 'workbench.managed_members.managed_total'
  | 'workbench.managed_members.high_risk_count'
  | 'workbench.managed_members.new_received_count'
  | 'workbench.managed_members.uncontacted_count'

/** 带权限控制的配置项（权限码为空表示所有登录用户可见）。 */
export interface Permissioned {
  /** 用户拥有任一权限码即可；all:manage 全量放行。 */
  permissions?: string[]
}

export interface BannerConfig extends Permissioned {
  title: string
  count: number
  desc: string
  actionText: string
  path: string
  key?: OverviewFieldKey
}

export interface MetricItem extends Permissioned {
  label: string
  value: number | string
  suffix?: string
  danger?: boolean
  linkText?: string
  path?: string
  key?: OverviewFieldKey
}

export interface ListItem {
  title: string
  info?: string
  /** 真实订单号及其详情 ID；缺少 ID 时仅展示订单号文本。 */
  orderId?: number | string
  orderNo?: string
  tag?: string
  tone?: 'danger' | 'success' | 'muted'
}

export interface MainPanelConfig extends Permissioned {
  title: string
  source:
    | 'orders'
    | 'plans'
    | 'warnings'
    | 'activities'
    | 'staffLoad'
    | 'followups'
    | 'workOrders'
    | 'appointments'
    | 'access'
  variant: 'dot' | 'plain'
  items: ListItem[]
  emptyText?: string
  path?: string
  linkText?: string
}

export interface StatRow extends Permissioned {
  label: string
  value: string
  danger?: boolean
  key?: OverviewFieldKey
}

export interface StatsPanelConfig extends Permissioned {
  type: 'stats'
  title: string
  items: StatRow[]
}

export interface TrendBar {
  label: string
  value: number
  height: number
}

export interface TrendPanelConfig extends Permissioned {
  type: 'trend'
  title: string
  bars: TrendBar[]
  stats: StatRow[]
  footnote?: string
}

export interface QuickLink {
  label: string
  path: string
  tone?: 'default' | 'warn' | 'info'
  permissions?: string[]
}

export interface WorkbenchConfig {
  greeting?: boolean
  title?: string
  subtitle: string
  banner?: BannerConfig
  metrics: MetricItem[]
  /** 医生、健管师等多任务列表使用独立卡片网格。 */
  panels?: MainPanelConfig[]
  main?: MainPanelConfig
  fallbackMain?: MainPanelConfig
  side?: StatsPanelConfig | TrendPanelConfig
  quickLinksTitle: string
  quickLinks: QuickLink[]
}
