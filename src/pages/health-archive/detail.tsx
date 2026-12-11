/** 以 member_id 为上下文的健康档案维护工作台。 */
import { useEffect, useState } from 'react'
import { Button, Card, Descriptions, Tabs } from 'antd'
import Tag from '@/components/StatusTag'
import {
  ArrowLeftOutlined, CalendarOutlined, PhoneOutlined, UserOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import RiskLevelTag from '@/components/RiskLevelTag'
import SensitiveText from '@/components/SensitiveText'
import { healthArchiveApi } from '@/api'
import type { ArchiveEnumOptions, HealthArchiveOverview } from '@/api/modules/health-archive'
import { BasicPanel, RecordsPanel } from './archive-forms'
import ChronicPanel from './chronic-panel'
import MetricsPanel from './metrics-panel'
import './index.less'

/** 档案详情页签；支持 ?tab=plans 深链直达健康方案列表（只读，方案在健康会员模块维护）。 */
const TAB_KEYS = ['basic', 'records', 'chronic', 'metrics', 'plans'] as const
type TabKey = (typeof TAB_KEYS)[number]

function isTabKey(value: string | null): value is TabKey {
  return value != null && (TAB_KEYS as readonly string[]).includes(value)
}

export default function HealthArchiveDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const memberId = id ?? ''
  const tabParam = searchParams.get('tab')
  const activeTab: TabKey = isTabKey(tabParam) ? tabParam : 'basic'
  const [overview, setOverview] = useState<HealthArchiveOverview>()
  const [overviewLoading, setOverviewLoading] = useState(false)
  const [enumOptions, setEnumOptions] = useState<ArchiveEnumOptions>({})

  const onTabChange = (key: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', key)
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    setOverviewLoading(true)
    healthArchiveApi.getHealthArchiveOverview(memberId)
      .then(setOverview)
      .catch(() => setOverview(undefined))
      .finally(() => setOverviewLoading(false))
  }, [memberId])

  useEffect(() => {
    healthArchiveApi.getHealthArchiveEnumOptions().then(setEnumOptions).catch(() => undefined)
  }, [])

  const member = overview?.member

  return (
    <PageContainer
      title="健康档案详情"
      extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/health-record')}>返回档案列表</Button>}
    >
      <div className="archive-detail">
        <Card
          className="archive-member-summary" loading={overviewLoading}
          title={<><UserOutlined /> 会员信息</>}
        >
          <Descriptions size='small' column={{ xs: 2, sm: 5 }}>
            <Descriptions.Item label="年龄">{member?.age != null ? `${member.age} 岁` : '-'}</Descriptions.Item>
            <Descriptions.Item label="性别">
              {member?.gender === 1 ? <Tag color="blue">男</Tag> : member?.gender === 2 ? <Tag color="magenta">女</Tag> : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="健康等级">
              <RiskLevelTag level={overview?.risk_level} name={overview?.risk_level_name} />
            </Descriptions.Item>
            <Descriptions.Item label={<><CalendarOutlined /> 出生日期</>}>{member?.birthday || '-'}</Descriptions.Item>
            <Descriptions.Item label={<><PhoneOutlined /> 联系电话</>}>
              <SensitiveText type="phone" value={member?.phone} />
            </Descriptions.Item>
          </Descriptions>
        </Card>
        <Tabs
          type='card'
          tabPosition="left"
          className="archive-primary-tabs"
          activeKey={activeTab}
          onChange={onTabChange}
          items={[
            { key: 'basic', label: '主档案与生活习惯', children: <BasicPanel memberId={memberId} overview={overview} loading={overviewLoading} enumOptions={enumOptions} /> },
            { key: 'records', label: '病史记录', children: <RecordsPanel memberId={memberId} enumOptions={enumOptions} /> },
            { key: 'chronic', label: '慢病专病', children: <ChronicPanel memberId={memberId} /> },
            { key: 'metrics', label: '健康指标', children: <MetricsPanel memberId={memberId} /> },
          ]}
        />
      </div>
    </PageContainer>
  )
}
