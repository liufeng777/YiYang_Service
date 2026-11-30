/**
 * 工作台：仅请求 overview，按岗位模板、角色数据结构和权限码渲染。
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
  AlertBanner,
  MetricRow,
  MainPanel,
  StatsPanel,
  TrendPanel,
  QuickLinksRow,
} from './components'
import './index.less'

const EMPTY_PERMISSIONS: string[] = []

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
  const permissions = useUserStore((state) => state.userInfo?.permissions ?? EMPTY_PERMISSIONS)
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
    () => applyRealData(baseConfig, overview, permissions),
    [baseConfig, overview, permissions],
  )

  const title = config.greeting
    ? `${greetingWord()}，${userInfo?.nickname || overview?.staff_name || '用户'}`
    : (config.title ?? '工作台')
  const hasPanels = Boolean(config.main || config.side)
  const hasTaskPanels = Boolean(config.panels?.length)

  return (
    <div className="workbench-page">
      <PageContainer title={title} description={config.subtitle}>
        {config.banner && <AlertBanner config={config.banner} />}
        <MetricRow items={config.metrics} loading={loading} />

        {hasTaskPanels && (
          <div className="workbench-page__task-panels">
            {config.panels!.map((panel) => (
              <MainPanel key={panel.title} config={panel} loading={loading} />
            ))}
          </div>
        )}

        {hasPanels && (
          <div className={`workbench-page__panels${config.main && config.side ? '' : ' workbench-page__panels--single'}`}>
            {config.main && <MainPanel config={config.main} loading={loading} />}
            {config.side?.type === 'stats' && <StatsPanel config={config.side} loading={loading} />}
            {config.side?.type === 'trend' && <TrendPanel config={config.side} loading={loading} />}
          </div>
        )}

        <QuickLinksRow title={config.quickLinksTitle} links={config.quickLinks} />
      </PageContainer>
    </div>
  )
}
