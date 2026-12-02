/**
 * 服务工单 - 工单详情
 * 左侧：基础信息、预约与派单、服务详情（records[0]，有数据时）；右侧：履约 stages Timeline；底部：异常记录。
 * 页面数据仅来自 GET /api/v1/staff/work-orders/:id，不再请求订单、排单或预警接口。
 * POST /api/v1/staff/work-orders/:id/dispatch 仅在用户主动派单时调用（?dispatch=1 自动打开排单板）。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Spin, Timeline } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import dayjs from 'dayjs'
import PageContainer from '@/components/PageContainer'
import OrderNumberLink from '@/components/OrderNumberLink'
import SensitiveText from '@/components/SensitiveText'
import { workOrderApi } from '@/api'
import {
  WO_STATUS_MAP,
  type ReassignLog,
  type WorkOrderDetail,
} from '@/api/modules/work-order'
import { WARNING_STATUS_MAP } from '@/api/modules/warning'
import { useUserStore } from '@/store'
import { formatDateTimeRange } from '@/utils'
import DispatchBoard from './DispatchBoard'
import ServiceRecordCard from './service-record'
import './index.less'

const STEP_TITLES = ['C端预约', '机构派单', '确认接单', '开始服务', '已完成']

/** 工单状态 → 当前所处步骤下标（5 为全部完成；对齐 WO_STATUS_MAP） */
const STATUS_STAGE: Record<number, number> = {
  1: 1, // 待派单 → 机构派单进行中
  2: 2, // 待接单(已派单) → 确认接单进行中
  3: 3, // 待服务 → 等待开始服务
  4: 3, // 服务中 → 开始服务进行中
  5: 5, // 已完成
  8: 1, // 已取消
  9: 3, // 服务终止
}

/** 订单审核状态（推断：1-已通过 2-已驳回，以后端实际返回为准） */
const AUDIT_STATUS_MAP: Record<number, string> = {
  1: '已通过',
  2: '已驳回',
}

const fmt = (ts?: number | null, pattern = 'YYYY-MM-DD HH:mm') =>
  ts ? dayjs(ts * 1000).format(pattern) : '-'

export default function WorkOrderDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const institutionName = useUserStore((s) => s.userInfo?.institutionName)

  const [detail, setDetail] = useState<WorkOrderDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [dispatchOpen, setDispatchOpen] = useState(() => searchParams.get('dispatch') === '1')

  const fetchDetail = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await workOrderApi.getWorkOrderDetail(id)
      setDetail(res)
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  /* 履约 Timeline：阶段标题与时间均来自详情接口 stages。 */
  const stage = detail ? (STATUS_STAGE[detail.wo_status] ?? 0) : 0
  const getStageTime = (name: string) =>
    detail?.stages.find((item) => item.name === name)?.time
  const timelineItems = useMemo(() => {
    if (!detail) return []
    return detail.stages.map((item, index) => ({
      name: item.name,
      title: STEP_TITLES[index] ?? item.name,
      time: item.time,
      state: (item.time ? 'done' : index === stage ? 'active' : 'todo') as 'done' | 'active' | 'todo',
    }))
  }, [detail, stage])

  /* 订单审核展示：审核人 · 状态 · 时间（详情接口未返回时降级 -） */
  const auditText = useMemo(() => {
    const name = detail?.audit_staff_name
    const status = detail?.audit_status
    const at = detail?.audit_at
    if (!name && status == null) return '-'
    const parts = [
      name,
      status != null ? (AUDIT_STATUS_MAP[status] ?? '') : '',
    ].filter(Boolean)
    return `${parts.join(' · ') || '-'}${at ? ` ${fmt(at)}` : ''}`
  }, [detail])

  /* 所有展示字段均直接读取工单详情。 */
  const staffName = detail?.assigned_staff_name || detail?.expect_staff_name || ''
  const assignedAt = detail?.assigned_at
  const createdAt = detail?.created_at ?? getStageTime('created_at')
  const plannedStartAt = detail?.planned_start_at
  const plannedStopAt = detail?.planned_stop_at
  const reassignLogs: ReassignLog[] = detail?.reassign_logs ?? []
  const warnings = detail?.warnings ?? []
  const serviceRecord = detail?.records?.[0]

  /** 是否可派单 / 调整派单（待派单 / 待接单 / 待服务） */
  const canDispatch = detail ? [1, 2, 3].includes(detail.wo_status) : false

  return (
    <div className="wo-page">
      <PageContainer
        title="服务工单详情"
        description={(
          <span>
            工单编号 {detail?.work_order_no ?? '-'} · 关联订单{' '}
            <OrderNumberLink orderId={detail?.order_id} orderNo={detail?.order_no} />
          </span>
        )}
        extra={<Button icon={<ArrowLeftOutlined />} color="primary" variant="outlined" onClick={() => navigate('/work-order')}>返回列表</Button>}
      >
        <Spin spinning={loading}>
          {detail && (
            <>
              <div className="wo-detail-layout">
                <div className="wo-detail-layout__content">
                  {/* 基础信息 */}
                  <div className="wo-card">
                    <div className="wo-card__header">
                      <span className="wo-card__title wo-card__title--green">基础信息</span>
                    </div>
                    <div className="wo-grid2">
                      <div className="wo-kv">
                        <span className="wo-kv__label">工单编号</span>
                        <span className="wo-kv__value">{detail.work_order_no || '-'}</span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">当前状态</span>
                        <span className="wo-kv__value">
                          <span className="status-tag status-tag--blue">
                            {WO_STATUS_MAP[detail.wo_status] ?? '-'}
                          </span>
                        </span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">关联订单</span>
                        <span className="wo-kv__value">
                          <OrderNumberLink orderId={detail.order_id} orderNo={detail.order_no} />
                        </span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">服务项目</span>
                        <span className="wo-kv__value">{detail.service_name || '-'}</span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">服务对象</span>
                        <span className="wo-kv__value"><SensitiveText type="name" value={detail.member_name} /></span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">所属机构</span>
                        <span className="wo-kv__value">
                          {detail.institution_name || institutionName || '-'}
                        </span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">订单审核</span>
                        <span className="wo-kv__value">{auditText}</span>
                      </div>
                      <div className="wo-kv">
                        <span className="wo-kv__label">创建时间</span>
                        <span className="wo-kv__value">
                          {fmt(createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 预约与派单 */}
                  <div className="wo-card">
                    <div className="wo-card__header">
                      <span className="wo-card__title wo-card__title--green">预约与派单</span>
                      {canDispatch && (
                        <Button color="primary" variant="outlined" size="small" onClick={() => setDispatchOpen(true)}>
                          {detail.wo_status === 1 ? '去派单' : '调整派单'}
                        </Button>
                      )}
                    </div>
                    <div className="wo-grid2">
                <div className="wo-kv">
                  <span className="wo-kv__label">服务时间</span>
                  <span className="wo-kv__value wo-kv__value—bolder">
                    {formatDateTimeRange(plannedStartAt, plannedStopAt)}
                  </span>
                </div>
                <div className="wo-kv">
                  <span className="wo-kv__label">服务地址</span>
                  <span className="wo-kv__value"><SensitiveText type="address" value={detail.service_address} /></span>
                </div>
                <div className="wo-kv">
                  <span className="wo-kv__label">期望时间</span>
                  <span className="wo-kv__value">
                    {formatDateTimeRange(detail.expected_start_at, detail.expected_stop_at)}
                  </span>
                </div>
                <div className="wo-kv">
                    <span className="wo-kv__label">服务人员</span>
                    <span className="wo-kv__value">
                      <SensitiveText plain type="name" value={staffName} />
                    </span>
                  </div>
                  <div className="wo-kv">
                    <span className="wo-kv__label">派单时间</span>
                    <span className="wo-kv__value">{fmt(assignedAt)}</span>
                  </div>
              </div>

                  {/*
                    <div className="wo-card__section">派单安排</div>
                    {staffName ? (
                      <div className="wo-grid2">

                      </div>
                    ) : (
                      <div className="wo-empty">尚未派单</div>
                    )} */}

                    {/* 改派记录 */}
                    {reassignLogs.length > 0 && (
                      <div className="wo-reassign">
                        <div className="wo-reassign__title">改派记录</div>
                        {reassignLogs.map((log, i) => (
                          <div key={i} className="wo-reassign__row">
                            {fmt(log.time, 'MM-DD HH:mm')}　<SensitiveText plain type="name" value={log.from_staff_name} /> →{' '}
                            <SensitiveText plain type="name" value={log.to_staff_name} />；原因：{log.reason || '-'}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <aside className="wo-detail-layout__aside">
                  <div className="wo-card wo-stage-timeline">
                    <div className="wo-card__header">
                      <span className="wo-card__title wo-card__title--green">履约进度</span>
                    </div>
                    <Timeline
                      items={timelineItems.map((item) => ({
                        key: item.name,
                        color: item.state === 'done' ? 'green' : item.state === 'active' ? 'blue' : 'gray',
                        children: (
                          <div>
                            <div className={`wo-stage-timeline__title wo-stage-timeline__title--${item.state}`}>
                              {item.title}
                            </div>
                            <div className="wo-stage-timeline__time">{fmt(item.time)}</div>
                          </div>
                        ),
                      }))}
                    />
                  </div>
                </aside>
              </div>

              {serviceRecord && <ServiceRecordCard record={serviceRecord} />}
              {/* 异常记录（健康异常，底部通栏） */}
              <div className="wo-card wo-detail-warnings">
                <div className="wo-card__header">
                  <span className="wo-card__title wo-card__title--green">异常记录</span>
                  <Button color="primary" variant="outlined" onClick={() => navigate('/warning')}>查看 / 处理健康异常</Button>
                </div>
                {warnings.length > 0 ? (
                  <>
                    {warnings.map((w) => (
                      <div key={w.id} className="wo-kv">
                        <span className="wo-kv__label">健康异常</span>
                        <span className="wo-kv__value">
                          {fmt(w.created_at, 'MM-DD HH:mm:ss')}　{w.title || '-'} ·{' '}
                          <Button type="link" style={{padding: 0}} onClick={() => {
                            navigate(`/warning/${w.id}/handle`)
                          }}>{WARNING_STATUS_MAP[w.warning_status] ?? '待处理'}</Button>
                        </span>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="wo-empty">当前工单服务对象暂无健康异常记录。</div>
                )}
              </div>
            </>
          )}
        </Spin>
      </PageContainer>

      {/* 派单 / 改派排单板（?dispatch=1 自动打开），关闭后重置本次调整状态。 */}
      {dispatchOpen && detail && id && (
        <DispatchBoard
          key={`${detail.id}-${detail.assigned_staff_id}-${detail.planned_start_at ?? 0}`}
          open={dispatchOpen}
          orders={[detail]}
          onClose={() => setDispatchOpen(false)}
          onDone={() => {
            setDispatchOpen(false)
            fetchDetail()
          }}
        />
      )}
    </div>
  )
}
