/**
 * 工作台：仅请求 overview，按岗位模板和角色数据结构渲染。
 * 数量统一由各卡片标题角标展示（不再单独渲染指标卡），所有卡片共享 overview 加载状态。
 */
import { Fragment, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import PageContainer from '@/components/PageContainer'
import { useUserStore } from '@/store/modules/user'
import { workbenchApi } from '@/api'
import type { DashboardOverview } from '@/api/modules/workbench'
import { workbenchConfigs, defaultWorkbenchConfig } from './configs'
import { applyRealData } from './view-model'
import {
  MainPanel,
  StatsPanel,
  TrendPanel,
  QuickLinksRow,
} from './components'
import './index.less'

function greetingWord(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '凌晨好'
  if (hour < 12) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export default function Workbench() {
  const userInfo = useUserStore((state) => state.userInfo)
  const [overview, setOverview] = useState<DashboardOverview>()
  const [loading, setLoading] = useState(true)

  const baseConfig = useMemo(() => {
    const positionCode = userInfo?.positionCode
    return (positionCode && workbenchConfigs[positionCode]) || defaultWorkbenchConfig
  }, [userInfo?.positionCode])

  useEffect(() => {
    let active = true
    setLoading(true)
    setOverview(undefined)
    workbenchApi.getOverview()
      .then((res) => {
        if (active) setOverview(res)
      })
      .catch(() => {
        // 错误提示由请求拦截器统一处理
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userInfo?.id])

  const config = useMemo(
    () => applyRealData(baseConfig, overview),
    [baseConfig, overview],
  )

  const title = config.greeting
    ? `${greetingWord()}，${userInfo?.nickname || overview?.staff_name || '用户'}`
    : (config.title ?? '工作台')
  const gridPanels = useMemo(
    () => [
      ...(config.panels ?? []),
      ...(config.main ? [config.main] : []),
    ],
    [config.panels, config.main],
  )
  /* 图表面板：placement=grid 与列表卡片同网格排布，其余独占整行 */
  const sideItems = useMemo(
    () => (Array.isArray(config.side) ? config.side : config.side ? [config.side] : []),
    [config.side],
  )
  const gridSideItems = sideItems.filter((item) => item.placement === 'grid')
  const fullSideItems = sideItems.filter((item) => item.placement !== 'grid')
  const gridItemCount = gridPanels.length + gridSideItems.length
  /* 面板较多时（如健管师 6 个）一行 3 个；其余按一行 2 个排布 */
  const gridColumns = gridItemCount >= 6 ? 3 : 2
  const gridStyle = { '--wb-grid-columns': gridColumns } as CSSProperties
  /* 只有 1~2 张卡片时改用等宽网格并排，避免瀑布流把卡片挤到同一列 */
  const gridLayoutClass = gridItemCount > 0 && gridItemCount <= 2
    ? ` workbench-page__grid--even workbench-page__grid--${gridItemCount}`
    : ''

  return (
    <div className="workbench-page">
      <PageContainer title={title} description={config.subtitle}>
        {/* {config.banner && <AlertBanner config={config.banner} />} */}
        {/* 指标卡已移除：数量统一由下方各卡片的标题角标展示，避免同一口径重复渲染 */}
        <div className={`workbench-page__grid${gridLayoutClass}`} style={gridStyle}>
          {gridPanels.map((panel) => (
            <MainPanel key={`${panel.source}-${panel.title}`} config={panel} loading={loading} />
          ))}
          {gridSideItems.map((item) => (
            <Fragment key={`${item.type}-${item.title}`}>
              {item.type === 'stats'
                ? <StatsPanel config={item} loading={loading} />
                : <TrendPanel config={item} loading={loading} />}
            </Fragment>
          ))}
        </div>

        {fullSideItems.map((item) => (
          <div className="workbench-page__side" key={`${item.type}-${item.title}`}>
            {item.type === 'stats'
              ? <StatsPanel config={item} loading={loading} inline />
              : <TrendPanel config={item} loading={loading} />}
          </div>
        ))}

        <QuickLinksRow title={config.quickLinksTitle} links={config.quickLinks} />
      </PageContainer>
    </div>
  )
}
