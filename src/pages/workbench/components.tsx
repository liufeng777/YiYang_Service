/** 工作台共享区块：所有数据卡片统一支持 overview 加载态。 */
import { useCallback, useMemo } from 'react'
import type { CSSProperties } from 'react'
import { Skeleton, Tooltip } from 'antd'
import { ArrowRightOutlined } from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import OrderNumberLink from '@/components/OrderNumberLink'
import { useUserStore } from '@/store/modules/user'
import { hasPathAccess } from '@/router/menu'
import type {
  BannerConfig,
  JumpQuery,
  MetricItem,
  MainPanelConfig,
  StatsPanelConfig,
  TrendPanelConfig,
  QuickLink,
} from './types'

const EMPTY_PERMISSIONS: string[] = []

/** 拼接带筛选参数的跳转地址，供列表页初始化筛选。 */
export function buildJumpPath(path: string, query?: JumpQuery) {
  if (!query) return path
  const entries = Object.entries(query)
  if (entries.length === 0) return path
  const search = new URLSearchParams()
  entries.forEach(([key, value]) => search.set(key, String(value)))
  return `${path}?${search.toString()}`
}

/** 卡片由角色模板决定，仅跳转入口继续受岗位与路由权限约束。 */
function useCanAccessPath() {
  const permissions = useUserStore((state) => state.userInfo?.permissions ?? EMPTY_PERMISSIONS)
  const positionCode = useUserStore((state) => state.userInfo?.positionCode)
  return useCallback(
    (path: string) => hasPathAccess(path, permissions, positionCode),
    [permissions, positionCode],
  )
}

export function AlertBanner({ config }: { config: BannerConfig }) {
  return (
    <div className="wb-banner">
      <div className="wb-banner__left">
        <div className="wb-banner__title">
          {config.title} <span className="wb-banner__count">{config.count}</span>
        </div>
        <div className="wb-banner__desc">{config.desc}</div>
      </div>
      <Link to={config.path} className="wb-banner__action">
        {config.actionText} <ArrowRightOutlined />
      </Link>
    </div>
  )
}

/**
 * 指标卡行（大数字统计）。
 * 工作台已改为直接展示各卡片标题角标，不再渲染指标卡；保留组件以供需展示总量时复用。
 */
export function MetricRow({ items, loading = false }: { items: MetricItem[]; loading?: boolean }) {
  const canAccessPath = useCanAccessPath()
  if (items.length === 0) return null
  /* 指标数量随岗位变化，按数量平分一行，避免末行只剩少量卡片 */
  const columnStyle = { '--wb-metric-columns': items.length } as CSSProperties
  return (
    <div className="wb-metrics" aria-busy={loading} style={columnStyle}>
      {items.map((item) => (
        <div
          key={item.label}
          className={`wb-metric${item.danger ? ' wb-metric--danger' : ''}`}
        >
          <div className="wb-metric__head">
            <div className="wb-metric__label">{item.label}</div>
            {!loading && item.linkText && item.path && canAccessPath(item.path) && (
              <Link to={buildJumpPath(item.path, item.query)} className="wb-metric__link">
                {item.linkText} <ArrowRightOutlined />
              </Link>
            )}
          </div>
          {loading ? (
            <Skeleton active title={false} paragraph={{ rows: 1, width: '45%' }} />
          ) : (
            <div className={`wb-metric__value${item.danger ? ' wb-metric__value--danger' : ''}`}>
              {item.value}
              {item.suffix && <span className="wb-metric__suffix">{item.suffix}</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function MainPanel({ config, loading = false }: { config: MainPanelConfig; loading?: boolean }) {
  const canAccessPath = useCanAccessPath()
  const navigate = useNavigate()
  /* 近期活动与人员负荷信息较长，行内边距略收紧 */
  const dense = config.source === 'activities' || config.source === 'staffLoad'
  const total = config.total ?? config.items.length
  /* 卡片性质决定标题竖条与数量角标配色：待处理 / 严重为红，通知类统计为绿 */
  const toneClass = config.tone ? ` wb-panel--${config.tone}` : ''

  return (
    <div className={`wb-panel${dense ? ' wb-panel--dense' : ''}${toneClass}`} aria-busy={loading}>
      <div className="wb-panel__header">
        <div className="wb-panel__title">
          <span className="wb-panel__title-text">{config.title}</span>
          {!loading && total > 0 && (
            <span className="wb-panel__badge">{total}</span>
          )}
        </div>
        {config.path && canAccessPath(config.path) && (
          <Link to={buildJumpPath(config.path, config.query)} className="wb-panel__link">
            {config.linkText ?? '查看全部'} <ArrowRightOutlined />
          </Link>
        )}
      </div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 4 }} /> : (
        <div className="wb-list">
          {config.items.length === 0 && (
            <div className="wb-list__empty">{config.emptyText ?? '暂无数据'}</div>
          )}
          {config.items.map((item, index) => {
            const jump = () => { if (item.path) navigate(item.path) }
            return (
              <div
                key={`${item.title}-${index}`}
                className={`wb-list__row${item.path ? ' wb-list__row--link' : ''}`}
                role={item.path ? 'link' : undefined}
                tabIndex={item.path ? 0 : undefined}
                onClick={item.path
                  /* 行内订单号等链接已自行处理导航时不再触发整行跳转 */
                  ? (event) => { if (!event.defaultPrevented) jump() }
                  : undefined}
                onKeyDown={item.path
                  ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      jump()
                    }
                  }
                  : undefined}
              >
                <div className="wb-list__left">
                  {config.variant === 'dot' && (
                    <span className={`wb-list__dot${item.tone === 'danger' ? ' wb-list__dot--danger' : ''}`} />
                  )}
                  <span className="wb-list__title" title={item.title}>{item.title}</span>
                </div>
                {item.orderNo && (
                  <OrderNumberLink
                    className="wb-list__order"
                    orderId={item.orderId}
                    orderNo={item.orderNo}
                  />
                )}
                {item.info && <span className="wb-list__info" title={item.info}>{item.info}</span>}
                {item.tag && (
                  <span className={`status-tag status-tag--${item.tone === 'danger' ? 'red' : item.tone === 'success' ? 'green' : 'gray'}`}>
                    {item.tag}
                  </span>
                )}
              </div>
            )
          })}
          {total > config.items.length && (
            <div className="wb-list__more">
              共 {total} 条，展示前 {config.items.length} 条
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function StatsPanel({
  config,
  loading = false,
  inline = false,
}: {
  config: StatsPanelConfig
  loading?: boolean
  /** 横向平铺（跨整行时使用），每项独立成块 */
  inline?: boolean
}) {
  const canAccessPath = useCanAccessPath()

  const renderBody = (item: StatsPanelConfig['items'][number]) => (
    <>
      <div className="wb-stats__head">
        <span className="wb-stats__label">{item.label}</span>
        <span className={`wb-stats__value${item.danger ? ' wb-stats__value--danger' : ''}`}>
          {item.value}
        </span>
      </div>
      <div className="wb-stats__track" role="presentation">
        <span
          className={`wb-stats__fill${item.danger ? ' wb-stats__fill--danger' : ''}`}
          style={{ width: `${item.ratio ?? 0}%` }}
        />
      </div>
    </>
  )

  const wrapperClass = [
    'wb-stats',
    inline ? 'wb-stats--inline' : '',
    config.variant === 'tile' ? 'wb-stats--tile' : '',
  ].filter(Boolean).join(' ')

  return (
    <div className="wb-panel" aria-busy={loading}>
      <div className="wb-panel__header">
        <div className="wb-panel__title">
          <span className="wb-panel__title-text">{config.title}</span>
        </div>
      </div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 4 }} /> : (
        <div className={wrapperClass}>
          {config.items.map((item) => (
            item.path && canAccessPath(item.path) ? (
              <Link
                key={item.label}
                to={buildJumpPath(item.path, item.query)}
                className="wb-stats__row wb-stats__row--link"
              >
                {renderBody(item)}
              </Link>
            ) : (
              <div key={item.label} className="wb-stats__row">{renderBody(item)}</div>
            )
          ))}
        </div>
      )}
    </div>
  )
}

export function TrendPanel({ config, loading = false }: { config: TrendPanelConfig; loading?: boolean }) {
  const lastIndex = config.bars.length - 1

  return (
    <div className="wb-panel" aria-busy={loading}>
      <div className="wb-panel__header">
        <div className="wb-panel__title">
          <span className="wb-panel__title-text">{config.title}</span>
        </div>
      </div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 5 }} /> : (
        <div className="wb-trend">
          {/* 柱体对 0 值与无数据场景同样渲染，保证图表骨架始终可见 */}
          <div className="wb-trend__bars">
            {config.bars.map((bar, index) => (
              <div key={`${bar.label}-${index}`} className="wb-trend__col">
                <span className="wb-trend__value">{bar.placeholder ? '-' : bar.value}</span>
                <Tooltip title={`${bar.label}：${bar.value} 单`} placement="top">
                  {/* 命中区域覆盖整列高度，0 值柱也能稳定触发提示 */}
                  <span className="wb-trend__bar-hit">
                    <span
                      className={[
                        'wb-trend__bar',
                        index === lastIndex ? 'wb-trend__bar--active' : '',
                        bar.zero ? 'wb-trend__bar--zero' : '',
                      ].filter(Boolean).join(' ')}
                      style={{ height: `${bar.height}%` }}
                      aria-label={`${bar.label}，${bar.value} 单`}
                    />
                  </span>
                </Tooltip>
                <span className="wb-trend__axis" title={bar.label}>
                  {bar.placeholder ? '—' : bar.label}
                </span>
              </div>
            ))}
          </div>
          {config.footnote && <div className="wb-trend__footnote">{config.footnote}</div>}
        </div>
      )}
    </div>
  )
}

/** 快捷入口与菜单、路由共用岗位和权限判断。 */
export function QuickLinksRow({ title, links }: { title: string; links: QuickLink[] }) {
  const canAccessPath = useCanAccessPath()
  const visibleLinks = useMemo(
    () => links.filter((link) => canAccessPath(link.path)),
    [links, canAccessPath],
  )

  if (visibleLinks.length === 0) return null

  return (
    <div className="wb-panel wb-quick">
      <div className="wb-panel__header">
        <div className="wb-panel__title">
          <span className="wb-panel__title-text">{title}</span>
        </div>
      </div>
      <div className="wb-quick__links">
        {visibleLinks.map((link) => (
          <Link
            key={link.label}
            to={link.path}
            className={`wb-quick__link${link.tone ? ` wb-quick__link--${link.tone}` : ''}`}
          >
            <ArrowRightOutlined className="wb-quick__icon" />
            <span>{link.label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
