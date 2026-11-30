/**
 * 健康会员接入详情
 * 展示申请、需求、随访与操作记录，并承载健康服务接入处理操作。
 */
import { useEffect, useState } from 'react'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { Button, Card, Descriptions, Empty, List, Space, Spin, Timeline, Typography } from 'antd'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import Tag from '@/components/StatusTag'
import { healthAccessApi } from '@/api'
import {
  HEALTH_ACCESS_STATUS_COLOR_MAP, HEALTH_ACCESS_STATUS_MAP, type HealthAccessItem,
} from '@/api/modules/health-access'
import { formatDateTime } from '@/utils'
import AccessActions from './access-actions'
import './index.less'

function formatTime(value?: number) {
  return value ? formatDateTime(value * 1000) : '-'
}

function formatSource(value?: number) {
  if (value === 1) return '线下登记'
  return value != null ? `来源 ${value}` : '-'
}

export default function HealthAccessDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<HealthAccessItem>()
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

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

  return (
    <PageContainer
      title="健康会员详情"
      description="查看健康服务接入申请与记录，并完成分配、确认、跟进、拒绝和转派"
      extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/member')}>返回列表</Button>}
    >
      <Spin spinning={loading} tip="正在加载详情">
        {detail ? (
          <>
            <AccessActions detail={detail} onSuccess={() => setReloadKey((value) => value + 1)} />

            <Card variant="borderless" className="mb-card" title="基本信息">
              <Descriptions bordered column={{ xs: 1, md: 2, xl: 3 }}>
                <Descriptions.Item label="申请编号">{detail.apply_code || '-'}</Descriptions.Item>
                <Descriptions.Item label="接入状态">
                  <Tag color={HEALTH_ACCESS_STATUS_COLOR_MAP[detail.status] ?? 'default'}>
                    {HEALTH_ACCESS_STATUS_MAP[detail.status] ?? `状态 ${detail.status}`}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="健康意向">{detail.health_intent || '-'}</Descriptions.Item>
                <Descriptions.Item label="会员姓名">
                  <SensitiveText type="name" value={detail.member_name} />
                </Descriptions.Item>
                <Descriptions.Item label="联系电话">
                  <SensitiveText type="phone" value={detail.mobile} />
                </Descriptions.Item>
                {/* <Descriptions.Item label="关系类型">{detail.relation ?? '-'}</Descriptions.Item> */}
                <Descriptions.Item label="所属机构">{detail.institution_name || '-'}</Descriptions.Item>
                <Descriptions.Item label="健管师">{detail.staff_name || '-'}</Descriptions.Item>
                <Descriptions.Item label="来源">{formatSource(detail.source_type)}</Descriptions.Item>
                <Descriptions.Item label="创建时间">{formatTime(detail.created_at)}</Descriptions.Item>
                <Descriptions.Item label="需求标签">
                  {detail.demand_tags?.length
                    ? <Space wrap>{detail.demand_tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</Space>
                    : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="更新时间">{formatTime(detail.updated_at)}</Descriptions.Item>
                <Descriptions.Item label="需求说明">
                  {detail.demand_desc || '-'}
                </Descriptions.Item>
                <Descriptions.Item label="备注" span={{ xs: 1, md: 2, xl: 3 }}>
                  {detail.remark || '-'}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card variant="borderless" className="mb-card" title="随访记录">
              <List
                dataSource={detail.followup_records ?? []}
                locale={{ emptyText: '暂无随访记录' }}
                renderItem={(record, index) => (
                  <List.Item key={`${record.created_at ?? 'followup'}-${index}`}>
                    <List.Item.Meta
                      title={record.op_name || record.operator || '随访记录'}
                      description={(
                        <Space direction="vertical" size={4}>
                          <span>{record.content || '-'}</span>
                          <Typography.Text type="secondary">
                            {record.op_name && record.operator ? `操作人员：${record.operator} · ` : ''}
                            时间：{formatTime(record.created_at)}
                          </Typography.Text>
                        </Space>
                      )}
                    />
                  </List.Item>
                )}
              />
            </Card>

            <Card variant="borderless" className="mb-card" title="操作记录">
              {detail.operate_records?.length ? (
                <Timeline
                  items={detail.operate_records.map((record, index) => ({
                    key: `${record.created_at}-${index}`,
                    children: (
                      <Space direction="vertical" size={4}>
                        <Space wrap>
                          <Typography.Text strong>{record.action || '操作'}</Typography.Text>
                          <Typography.Text type="secondary">{formatTime(record.created_at)}</Typography.Text>
                        </Space>
                        <span>{record.content || '-'}</span>
                        <Typography.Text type="secondary">
                          操作人员：{record.op_name || record.operator || '-'}
                        </Typography.Text>
                      </Space>
                    ),
                  }))}
                />
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无操作记录" />}
            </Card>
          </>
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
