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
  | 'workbench.plan_overdue.count'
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
  | 'workbench.managed_members.plan_overdue_count'
  | 'workbench.managed_members.uncontacted_count'

/** 带权限控制的配置项（权限码为空表示所有登录用户可见）。 */
export interface Permissioned {
  /** 用户拥有任一权限码即可；all:manage 全量放行。 */
  permissions?: string[]
}

/** 跳转时携带的筛选参数，键名与目标页面筛选项一致（如 status / severity）。 */
export type JumpQuery = Record<string, string | number>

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
  /** 按卡片统计口径携带的筛选参数，打开目标页面时自动应用筛选。 */
  query?: JumpQuery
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
  /** 行点击跳转地址（如方案条目直达对应会员的健康方案页）。 */
  path?: string
}

export interface MainPanelConfig extends Permissioned {
  title: string
  source:
    | 'orders'
    | 'plans'
    | 'planOverdueMembers'
    | 'warnings'
    | 'activities'
    | 'staffLoad'
    | 'followups'
    | 'workOrders'
    | 'appointments'
    | 'access'
  variant: 'dot' | 'plain'
  items: ListItem[]
  /** 卡片性质：danger 待处理/严重（红），success 通知类统计（绿），缺省为品牌绿。 */
  tone?: 'danger' | 'success'
  /** 后端返回的待处理总数（用于标题角标，缺省时使用当前展示条数）。 */
  total?: number
  emptyText?: string
  path?: string
  /** 按面板数据口径携带的筛选参数。 */
  query?: JumpQuery
  linkText?: string
}

export interface StatRow extends Permissioned {
  label: string
  value: string
  danger?: boolean
  key?: OverviewFieldKey
  /** 可视化条占比（0-100），为 0 时仍渲染轨道与「0」数值。 */
  ratio?: number
  /** 点击该统计项跳转的目标页面 */
  path?: string
  /** 跳转时携带的筛选参数 */
  query?: JumpQuery
}

export interface StatsPanelConfig extends Permissioned {
  type: 'stats'
  title: string
  items: StatRow[]
  /** 图表面板排布：grid 与列表卡片同网格（默认按卡片列数），full 独占整行 */
  placement?: 'grid' | 'full'
  /** 展示形态：list 列表 + 可视化条（默认），tile 指标瓦片（数字优先，不展示进度条） */
  variant?: 'list' | 'tile'
}

export interface TrendBar {
  label: string
  value: number
  /** 柱体百分比高度；0 值也保留最小底座高度。 */
  height: number
  /** 值为 0：仍渲染柱体，仅使用弱化配色。 */
  zero?: boolean
  /** 后端未返回趋势数据时的占位柱。 */
  placeholder?: boolean
}

export interface TrendPanelConfig extends Permissioned {
  type: 'trend'
  title: string
  bars: TrendBar[]
  footnote?: string
  /** 图表面板排布：grid 与列表卡片同网格（默认按卡片列数），full 独占整行 */
  placement?: 'grid' | 'full'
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
  /** 统计 / 趋势图表面板，支持多个；`placement` 决定与卡片同网格还是独占整行 */
  side?: SidePanelConfig | SidePanelConfig[]
  quickLinksTitle: string
  quickLinks: QuickLink[]
}

export type SidePanelConfig = StatsPanelConfig | TrendPanelConfig
