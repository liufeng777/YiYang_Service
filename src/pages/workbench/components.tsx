/** 工作台共享区块：所有数据卡片统一支持 overview 加载态。 */
import { useCallback, useMemo } from 'react'
import { Skeleton } from 'antd'
import { ArrowRightOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import OrderNumberLink from '@/components/OrderNumberLink'
import { useUserStore } from '@/store/modules/user'
import { hasPathAccess } from '@/router/menu'
import type {
  BannerConfig,
  MetricItem,
  MainPanelConfig,
  StatsPanelConfig,
  TrendPanelConfig,
  QuickLink,
} from './types'

const EMPTY_PERMISSIONS: string[] = []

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

export function MetricRow({ items, loading = false }: { items: MetricItem[]; loading?: boolean }) {
  const canAccessPath = useCanAccessPath()
  if (items.length === 0) return null
  return (
    <div className="wb-metrics" aria-busy={loading}>
      {items.map((item) => (
        <div key={item.label} className="wb-metric">
          <div className="wb-metric__label">{item.label}</div>
          {loading ? (
            <Skeleton active title={false} paragraph={{ rows: 1, width: '45%' }} />
          ) : (
            <>
              <div className={`wb-metric__value${item.danger ? ' wb-metric__value--danger' : ''}`}>
                {item.value}
                {item.suffix && <span className="wb-metric__suffix">{item.suffix}</span>}
              </div>
              {item.linkText && item.path && canAccessPath(item.path) && (
                <Link to={item.path} className="wb-metric__link">
                  {item.linkText} <ArrowRightOutlined />
                </Link>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  )
}

export function MainPanel({ config, loading = false }: { config: MainPanelConfig; loading?: boolean }) {
  const canAccessPath = useCanAccessPath()
  return (
    <div className="wb-panel" aria-busy={loading}>
      <div className="wb-panel__header">
        <div className="wb-panel__title">{config.title}</div>
        {config.path && canAccessPath(config.path) && (
          <Link to={config.path} className="wb-panel__link">
            {config.linkText ?? '查看全部'} <ArrowRightOutlined />
          </Link>
        )}
      </div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 4 }} /> : (
        <div className="wb-list">
          {config.items.length === 0 && (
            <div className="wb-list__empty">{config.emptyText ?? '暂无数据'}</div>
          )}
          {config.items.map((item, index) => (
            <div key={`${item.title}-${index}`} className="wb-list__row">
              <div className="wb-list__left">
                {config.variant === 'dot' && (
                  <span className={`wb-list__dot${item.tone === 'danger' ? ' wb-list__dot--danger' : ''}`} />
                )}
                <span className="wb-list__title">{item.title}</span>
              </div>
              {item.orderNo && (
                <OrderNumberLink
                  className="wb-list__order"
                  orderId={item.orderId}
                  orderNo={item.orderNo}
                />
              )}
              {item.info && <span className="wb-list__info">{item.info}</span>}
              {item.tag && (
                <span className={`status-tag status-tag--${item.tone === 'danger' ? 'red' : item.tone === 'success' ? 'green' : 'gray'}`}>
                  {item.tag}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function StatsPanel({ config, loading = false }: { config: StatsPanelConfig; loading?: boolean }) {
  return (
    <div className="wb-panel" aria-busy={loading}>
      <div className="wb-panel__title">{config.title}</div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 4 }} /> : (
        <div className="wb-stats">
          {config.items.map((item) => (
            <div key={item.label} className="wb-stats__row">
              <span className="wb-stats__label">{item.label}</span>
              <span className={`wb-stats__value${item.danger ? ' wb-stats__value--danger' : ''}`}>
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function TrendPanel({ config, loading = false }: { config: TrendPanelConfig; loading?: boolean }) {
  return (
    <div className="wb-panel" aria-busy={loading}>
      <div className="wb-panel__title">{config.title}</div>
      {loading ? <Skeleton active title={false} paragraph={{ rows: 5 }} /> : (
        <div className="wb-trend">
          <div className="wb-trend__bars">
            {config.bars.map((bar, index) => (
              <span
                key={`${bar.label}-${index}`}
                className={`wb-trend__bar${index === config.bars.length - 1 ? ' wb-trend__bar--active' : ''}`}
                style={{ height: `${bar.height}%` }}
                title={`${bar.label}：${bar.value} 单`}
                aria-label={`${bar.label}，${bar.value} 单`}
              />
            ))}
          </div>
          <div className="wb-trend__stats">
            {config.stats.map((item) => (
              <div key={item.label} className="wb-trend__stat">
                <div className="wb-trend__stat-label">{item.label}</div>
                <div className={`wb-trend__stat-value${item.danger ? ' wb-trend__stat-value--danger' : ''}`}>
                  {item.value}
                </div>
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
      <div className="wb-panel__title">{title}</div>
      <div className="wb-quick__links">
        {visibleLinks.map((link) => (
          <Link
            key={link.label}
            to={link.path}
            className={`wb-quick__link${link.tone ? ` wb-quick__link--${link.tone}` : ''}`}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
