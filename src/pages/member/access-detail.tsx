/**
 * 健康会员接入详情
 * 展示申请、需求、随访与操作记录，并承载健康服务接入处理操作。
 * 随访按时间倒序紧凑渲染；操作记录用时间轴展示：第一行时间 + 操作人 + 角色，第二行动作名称。
 */
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftOutlined, FileTextOutlined, ProfileOutlined } from '@ant-design/icons'
import { Button, Card, Descriptions, Empty, Space, Spin, Tabs, Timeline } from 'antd'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import Tag from '@/components/StatusTag'
import { healthAccessApi } from '@/api'
import {
  HEALTH_ACCESS_STATUS_COLOR_MAP, HEALTH_ACCESS_STATUS_MAP, memberRelationLabel, parseDemandTags,
  type HealthAccessFollowupRecord, type HealthAccessItem, type HealthAccessOperateRecord,
} from '@/api/modules/health-access'
import HealthPlansPanel from '@/pages/health-archive/Plan/plans-panel'
import { formatDateTime } from '@/utils'
import AccessActions from './access-actions'
import './index.less'

/** 跟进 / 操作人角色：后端返回 Admin / Doctor 等岗位码。 */
const ROLE_TEXT: Record<string, string> = {
  Admin: '管理员',
  Doctor: '医生',
  HealthMgr: '健管师',
  Caregiver: '照护人员',
}

const ROLE_TONE: Record<string, string> = {
  Admin: 'purple',
  Doctor: 'green',
  HealthMgr: 'blue',
  Caregiver: 'teal',
}

/** 时间轴节点色：Timeline 仅支持预设色（blue/red/green/gray）或色值，按岗位给基础区分。 */
const ROLE_TIMELINE_COLOR: Record<string, string> = {
  Admin: 'blue',
  Doctor: 'green',
  HealthMgr: 'blue',
  Caregiver: 'gray',
}

function formatTime(value?: number) {
  return value ? formatDateTime(value * 1000) : '-'
}

function roleText(role?: string) {
  if (!role) return '工作人员'
  return ROLE_TEXT[role] ?? role
}

function formatSource(value?: number) {
  if (value === 1) return '线下登记'
  return value != null ? `来源 ${value}` : '-'
}

function followupTime(record: HealthAccessFollowupRecord) {
  return formatTime(record.time)
}

/** 操作时间：新接口 time（UTC 秒），历史数据回退 created_at。 */
export function operateTimeOf(record: HealthAccessOperateRecord) {
  return record.time ?? record.created_at ?? 0
}

/** 操作动作名：优先 action_name，其次历史 op_name / action 编码。 */
export function operateActionText(record: HealthAccessOperateRecord) {
  return record.action_name || record.op_name || record.action || '操作'
}

/** 操作说明：新接口 remark，历史数据 content。 */
export function operateRemark(record: HealthAccessOperateRecord) {
  return record.remark || record.content || ''
}

/** 操作人：新接口 operator_name，历史数据 operator。 */
export function operateOperator(record: HealthAccessOperateRecord) {
  return record.operator_name || record.operator || ''
}

export default function HealthAccessDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [detail, setDetail] = useState<HealthAccessItem>()
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  /* 接入详情 / 健康方案：支持 ?tab=plans 深链直达方案页签（工作台方案待制定入口使用） */
  const activeTab: 'access' | 'plans' = searchParams.get('tab') === 'plans' ? 'plans' : 'access'
  const onTabChange = (key: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', key)
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    let active = true
    if (!id) {
      setDetail(undefined)
      setLoading(false)
      return () => { active = false }
    }

    setDetail(undefined)
    setLoading(true)
    healthAccessApi.getHealthAccessDetail(id)
      .then((res) => { if (active) setDetail(res) })
      .catch(() => { if (active) setDetail(undefined) })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [id, reloadKey])

  /* 记录按时间倒序，最新一条在最上方 */
  const followups = useMemo(
    () => [...(detail?.followup_records ?? [])].sort((a, b) => (b.time ?? 0) - (a.time ?? 0)),
    [detail?.followup_records],
  )
  /* 操作时间以新字段 time 为准，历史数据回退 created_at */
  const operateRecords = useMemo(
    () => [...(detail?.operate_records ?? [])].sort((a, b) => operateTimeOf(b) - operateTimeOf(a)),
    [detail?.operate_records],
  )

  return (
    <PageContainer
      title="健康会员详情"
      description="查看健康服务接入申请与记录，并完成分配、确认、跟进、拒绝和转派"
      extra={(
        <Space>
          {detail?.status === 5 && detail.member_id ? (
            <Button onClick={() => navigate(`/health-record/${detail.member_id}`)}>
              查看健康档案
            </Button>
          ) : null}
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/member')}>返回列表</Button>
        </Space>
      )}
    >
      <Spin spinning={loading} tip="正在加载详情">
        {detail ? (
          <Tabs
            className="mb-detail-tabs"
            type="card"
            activeKey={activeTab}
            onChange={onTabChange}
            items={[
              {
                key: 'access',
                label: (<span><ProfileOutlined /> 接入详情</span>),
                children: (
                  <>
                    <AccessActions detail={detail} onSuccess={() => setReloadKey((value) => value + 1)} />

            <Card variant="borderless" className="mb-card" title="基本信息">
              <Descriptions size='small' bordered column={{ xs: 1, md: 2, xl: 3 }}>
                <Descriptions.Item label="申请编号">{detail.apply_code || '-'}</Descriptions.Item>
                <Descriptions.Item label="接入状态">
                  <Tag color={HEALTH_ACCESS_STATUS_COLOR_MAP[detail.status] ?? 'default'}>
                    {HEALTH_ACCESS_STATUS_MAP[detail.status] ?? `状态 ${detail.status}`}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="会员姓名">
                  <SensitiveText type="name" value={detail.member_name} />
                </Descriptions.Item>
                <Descriptions.Item label="联系电话">
                  <SensitiveText type="phone" value={detail.mobile} />
                </Descriptions.Item>
                <Descriptions.Item label="关系类型">{memberRelationLabel(detail.relation) || '-'}</Descriptions.Item>
                <Descriptions.Item label="所属机构">{detail.institution_name || '-'}</Descriptions.Item>
                <Descriptions.Item label="健管师">{detail.staff_name || '-'}</Descriptions.Item>
                <Descriptions.Item label="来源">{formatSource(detail.source_type)}</Descriptions.Item>
                <Descriptions.Item label="创建时间">{formatTime(detail.created_at)}</Descriptions.Item>
                <Descriptions.Item label="需求标签">
                  {(() => {
                    const tags = parseDemandTags(detail.demand_tags)
                    return tags.length
                      ? <Space wrap>{tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</Space>
                      : '-'
                  })()}
                </Descriptions.Item>
                <Descriptions.Item label="更新时间">{formatTime(detail.updated_at)}</Descriptions.Item>
                <Descriptions.Item label="需求说明">
                  {detail.demand_desc || '-'}
                </Descriptions.Item>                <Descriptions.Item label="备注" span={{ xs: 1, md: 2, xl: 3 }}>
                  {detail.remark || '-'}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <div className="mb-records-grid">
              <Card
                variant="borderless" className="mb-card" title="随访记录"
                extra={<span className="mb-card__count">{followups.length} 条</span>}
              >
                {followups.length ? (
                  <ul className="mb-records">
                    {followups.map((record, index) => (
                      <li className="mb-record" key={`${record.operator_id}-${record.time ?? index}`}>
                        <div className="mb-record__head">
                          <Tag color={ROLE_TONE[record.operator_role ?? ''] ?? 'gray'}>
                            {roleText(record.operator_role)}
                          </Tag>
                          <span className="mb-record__operator">
                            <SensitiveText plain type="name" value={record.operator_name} />
                          </span>
                          <span className="mb-record__time">{followupTime(record)}</span>
                        </div>
                        <p className="mb-record__content" title={record.content}>{record.content || '-'}</p>
                      </li>
                    ))}
                  </ul>
                ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无随访记录" />}
              </Card>

              <Card
                variant="borderless" className="mb-card" title="操作记录"
                extra={<span className="mb-card__count">{operateRecords.length} 条</span>}
              >
                {operateRecords.length ? (
                  <Timeline
                    className="mb-operate-timeline"
                    items={operateRecords.map((record, index) => {
                      const role = record.operator_role
                      const time = operateTimeOf(record)
                      const remark = operateRemark(record)
                      return {
                        key: `${record.action}-${time}-${index}`,
                        color: role ? ROLE_TIMELINE_COLOR[role] ?? 'gray' : 'gray',
                        children: (
                          <div className="mb-operate-timeline__item">
                            <div className="mb-operate-timeline__meta">
                              <span className="mb-operate-timeline__time">{formatTime(time)}</span>
                              <span className="mb-operate-timeline__operator">
                                <SensitiveText plain type="name" value={operateOperator(record)} />
                              </span>
                              {role && (
                                <Tag color={ROLE_TONE[role] ?? 'gray'}>{roleText(role)}</Tag>
                              )}
                            </div>
                            <div className="mb-operate-timeline__action" title={record.action || undefined}>
                              {operateActionText(record)}
                            </div>
                            {remark && (
                              <div className="mb-operate-timeline__remark" title={remark}>{remark}</div>
                            )}
                          </div>
                        ),
                      }
                    })}
                  />
                ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无操作记录" />}
              </Card>
            </div>
                  </>
                ),
              },
              {
                key: 'plans',
                label: (<span><FileTextOutlined /> 健康方案</span>),
                children: detail.status === 5 && detail.member_id ? (
                  <div className="mb-plan-tab">
                    <HealthPlansPanel memberId={String(detail.member_id)} />
                  </div>
                ) : (
                  <Card variant="borderless" className="mb-card">
                    <Empty description="完成接入后可在本页面创建与管理健康方案" />
                  </Card>
                ),
              },
            ]}
          />
        ) : !loading && (
          <Card variant="borderless" className="mb-card">
            <Empty description={id ? '详情加载失败，请稍后重试' : '缺少接入记录 ID'}>
              {id && <Button type="primary" onClick={() => setReloadKey((value) => value + 1)}>重新加载</Button>}
            </Empty>
          </Card>
        )}
      </Spin>
    </PageContainer>
  )
}
