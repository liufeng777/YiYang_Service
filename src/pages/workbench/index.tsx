/**
 * 工作台：仅请求 overview，按岗位模板和角色数据结构渲染。
 * 所有指标、任务、活动、人员负荷和趋势卡片共享 overview 加载状态。
 */
import { useEffect, useMemo, useState } from 'react'
import PageContainer from '@/components/PageContainer'
import { useUserStore } from '@/store/modules/user'
import { workbenchApi } from '@/api'
import type { DashboardOverview } from '@/api/modules/workbench'
import { workbenchConfigs, defaultWorkbenchConfig } from './configs'
import { applyRealData } from './view-model'
import {
  MetricRow,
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
  const side = config.side

  return (
    <div className="workbench-page">
      <PageContainer title={title} description={config.subtitle}>
        {/* {config.banner && <AlertBanner config={config.banner} />} */}
        <MetricRow items={config.metrics} loading={loading} />

        {/* 卡片两列排布；趋势图换行独占一行，统计面板占一格 */}
        <div className="workbench-page__grid">
          {gridPanels.map((panel) => (
            <MainPanel key={`${panel.source}-${panel.title}`} config={panel} loading={loading} />
          ))}
          {side?.type === 'stats' && <StatsPanel config={side} loading={loading} />}
          {side?.type === 'trend' && (
            <div className="workbench-page__grid-full">
              <TrendPanel config={side} loading={loading} />
            </div>
          )}
        </div>

        <QuickLinksRow title={config.quickLinksTitle} links={config.quickLinks} />
      </PageContainer>
    </div>
  )
}
