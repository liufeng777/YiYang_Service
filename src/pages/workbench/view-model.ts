/**
 * 工作台视图模型
 * 把岗位模板配置 + overview / warnings 接口数据 + 当前用户权限，
 * 合成为可直接渲染的配置。
 * - 指标 / 横幅 / 面板 / 统计行按权限过滤
 * - Admin 人员负荷、近期活动、健康预警分别使用真实接口数据
 * - 工单趋势按接口 values 归一化为柱状高度，保留原值用于悬浮提示
 */
import type {
  DashboardOverview,
  DashboardRecentActivity,
  DashboardStaffLoad,
  DashboardWarningItem,
} from '@/api/modules/workbench'
import { maskName } from '@/components/SensitiveText'
import { hasAnyPermission } from '@/router/menu'
import { formatDateTime } from '@/utils'
import { formatOverviewValue, readOverviewField } from './fields'
import type {
  ListItem,
  MainPanelConfig,
  StatsPanelConfig,
  TrendPanelConfig,
  WorkbenchConfig,
} from './types'

/** 预警等级文案（health_warnings.severity）。 */
const SEVERITY_TEXT: Record<number, string> = { 1: '低风险', 2: '中风险', 3: '高风险' }

const POSITION_TEXT: Record<string, string> = {
  Admin: '医护管理员',
  Doctor: '执业医师',
  HealthMgr: '健管师',
  Caregiver: '照护人员',
}

/** 预警清单 → 主面板列表项。 */
export function warningToListItem(warning: DashboardWarningItem): ListItem {
  return {
    title: warning.title || '健康预警',
    info: warning.member_name ? maskName(warning.member_name) : `会员 #${warning.member_id}`,
    tag: SEVERITY_TEXT[warning.severity] ?? '待核实',
    tone: warning.severity >= 2 ? 'danger' : 'muted',
  }
}

/** 近期活动 → 主面板列表项。 */
export function activityToListItem(activity: DashboardRecentActivity): ListItem {
  const date = activity.start_date
    ? formatDateTime(activity.start_date * 1000, 'MM-DD')
    : '日期待定'
  const detail = activity.location || activity.target_crowd || '健康活动'
  return {
    title: activity.title || '健康活动',
    info: `${date} · ${detail}`,
    tag: activity.max_participants > 0
      ? `${activity.registered_count}/${activity.max_participants} 人`
      : `${activity.registered_count} 人报名`,
    tone: activity.registered_count > 0 ? 'success' : 'muted',
  }
}

/** 人员负荷 → 主面板列表项，仅在人员管理权限下调用。 */
export function staffLoadToListItem(staff: DashboardStaffLoad): ListItem {
  const position = POSITION_TEXT[staff.position] ?? staff.position ?? '未设置岗位'
  return {
    title: staff.staff_name || `员工 #${staff.staff_id}`,
    info: `${position} · 待处理 ${staff.pending_count} · 已完成 ${staff.done_count} · ${staff.hours} 小时`,
    tag: `${staff.total_work} 项工作`,
    tone: staff.pending_count > 0 ? 'danger' : 'muted',
  }
}

/** 按面板数据源生成列表；主面板无权限时整项剔除。 */
export function buildMain(
  main: MainPanelConfig | undefined,
  overview: DashboardOverview | undefined,
  warnings: DashboardWarningItem[],
  permissions: string[],
): MainPanelConfig | undefined {
  if (!main || !hasAnyPermission(main.permissions, permissions)) return undefined

  if (main.source === 'warnings') {
    return {
      ...main,
      items: warnings.map(warningToListItem),
      emptyText: main.emptyText ?? '暂无待处置预警',
    }
  }

  if (main.source === 'activities') {
    return {
      ...main,
      items: (overview?.recent_activities ?? []).slice(0, 5).map(activityToListItem),
      emptyText: main.emptyText ?? '暂无近期活动',
    }
  }

  return {
    ...main,
    items: (overview?.dashboard?.staff_load ?? []).slice(0, 8).map(staffLoadToListItem),
    emptyText: main.emptyText ?? '暂无人员工作数据',
  }
}

/** 右侧面板：统计行按权限过滤并取 overview 数值，趋势使用真实 labels / values。 */
export function buildSide(
  side: StatsPanelConfig | TrendPanelConfig | undefined,
  overview: DashboardOverview | undefined,
  permissions: string[],
): StatsPanelConfig | TrendPanelConfig | undefined {
  if (!side || !hasAnyPermission(side.permissions, permissions)) return undefined

  if (side.type === 'stats') {
    const items = side.items
      .filter((item) => hasAnyPermission(item.permissions, permissions))
      .map((item) => ({ ...item, value: String(formatOverviewValue(item.key, overview)) }))
    return items.length > 0 ? { ...side, items } : undefined
  }

  const stats = side.stats
    .filter((item) => hasAnyPermission(item.permissions, permissions))
    .map((item) => ({ ...item, value: String(formatOverviewValue(item.key, overview)) }))
  if (stats.length === 0) return undefined

  const trend = overview?.dashboard?.wo_trend
  const values = trend?.values ?? []
  const labels = trend?.labels ?? []
  const maxValue = Math.max(...values, 0)
  const bars = values.map((value, index) => ({
    label: labels[index] ?? `第 ${index + 1} 天`,
    value,
    // 有数值时保留最小可见高度；0 值仍保持为空，避免误导。
    height: maxValue > 0 && value > 0 ? Math.max((value / maxValue) * 100, 4) : 0,
  }))
  const footnote = labels.length > 0
    ? `${labels[0]} 至 ${labels[labels.length - 1]} · 单位：单`
    : side.footnote

  return { ...side, stats, bars, footnote }
}

/** 用真实接口数据 + 角色模板 + 权限过滤生成最终展示配置。 */
export function applyRealData(
  config: WorkbenchConfig,
  overview: DashboardOverview | undefined,
  warnings: DashboardWarningItem[],
  permissions: string[],
): WorkbenchConfig {
  const bannerCount = readOverviewField(config.banner?.key, overview)
  const numericBannerCount = Number(bannerCount)
  const banner =
    config.banner &&
    hasAnyPermission(config.banner.permissions, permissions) &&
    bannerCount !== undefined &&
    Number.isFinite(numericBannerCount) &&
    numericBannerCount > 0
      ? { ...config.banner, count: numericBannerCount }
      : undefined

  const metrics = config.metrics
    .filter((metric) => hasAnyPermission(metric.permissions, permissions))
    .map((metric) => ({ ...metric, value: formatOverviewValue(metric.key, overview) }))

  // 首选面板无权限时使用岗位模板声明的回退面板，不会突破权限边界。
  const main = config.main && hasAnyPermission(config.main.permissions, permissions)
    ? config.main
    : config.fallbackMain

  return {
    ...config,
    banner,
    metrics,
    main: buildMain(main, overview, warnings, permissions),
    side: buildSide(config.side, overview, permissions),
  }
}
