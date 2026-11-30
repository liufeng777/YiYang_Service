/**
 * 健康会员列表
 * 查询健康服务接入记录，详情与处理操作统一在独立详情页完成。
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Input, Select, Table } from 'antd'
import Tag from '@/components/StatusTag'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import { healthAccessApi } from '@/api'
import {
  HEALTH_ACCESS_STATUS_COLOR_MAP, HEALTH_ACCESS_STATUS_MAP, type HealthAccessItem,
} from '@/api/modules/health-access'
import { formatDateTime } from '@/utils'
import './index.less'

interface Filters { key: string; status?: number; source_type?: number; days?: number }

const EMPTY_FILTERS: Filters = { key: '' }

export default function MemberList() {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS)
  const [list, setList] = useState<HealthAccessItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await healthAccessApi.getHealthAccesses({
        page, page_size: pageSize, key: applied.key || undefined,
        status: applied.status, source_type: applied.source_type, days: applied.days,
      })
      setList(res.list ?? [])
      setTotal(res.total ?? 0)
    } catch { /* 拦截器统一提示 */ } finally { setLoading(false) }
  }, [page, pageSize, applied])

  useEffect(() => { load() }, [load])

  const search = () => { setPage(1); setApplied({ ...filters }) }
  const reset = () => { setFilters(EMPTY_FILTERS); setApplied(EMPTY_FILTERS); setPage(1) }

  const columns = [
    {
      title: '健康会员', key: 'member_name', dataIndex: 'member_name',
      render: (value?: string) => <SensitiveText allowReveal={false} type="name" value={value} />,
    },
    { 
      title: '服务需求',
      key: 'demand',
      render: (_: unknown, row: HealthAccessItem) => (
        <div className='table-cell'>
          <strong>{row.health_intent || '-'}</strong>
          <span className='table-cell__span'>{row.apply_code}</span>
        </div>
      )  },
    { 
      title: '健管师',
      dataIndex: 'staff_name',
      key: 'staff_name',
      render: (_: string, row: any) => {
        return <div className='table-cell'>
          <strong>{row.staff_name}</strong>
          <span className='table-cell__span'>{row.institution_name}</span>
        </div>
      },
    },
    {
      title: '来源', dataIndex: 'source_type', key: 'source_type',
      render: (value?: number) => value === 1 ? '线下登记' : value != null ? `来源 ${value}` : '-',
    },
    {
      title: '接入状态', dataIndex: 'status', key: 'status',
      render: (value?: number) => (
        <Tag color={value != null ? HEALTH_ACCESS_STATUS_COLOR_MAP[value] ?? 'default' : 'default'}>
          {value != null ? HEALTH_ACCESS_STATUS_MAP[value] ?? `状态 ${value}` : '-'}
        </Tag>
      ),
    },
    { title: '登记时间', dataIndex: 'created_at', key: 'created_at', render: (value?: number) => value ? formatDateTime(value * 1000) : '-' },
    {
      title: '操作', key: 'action', width: 110,
      render: (_: unknown, row: HealthAccessItem) => (
        <Button size="small" onClick={() => navigate(`/member/${row.id}`)}>查看详情</Button>
      ),
    },
  ]

  return (
    <PageContainer
      title="健康会员管理"
      description="通过健康服务接入流程登记会员需求，并完成分配、确认、跟进与转派"
      // extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>新增健康会员</Button>}
    >
      <Card variant="borderless" className="filter-bar">
        <Input
          placeholder="会员名 / 手机号 / 编号"
          value={filters.key}
          onChange={(event) => setFilters((prev) => ({ ...prev, key: event.target.value.trim() }))}
          onPressEnter={search}
          allowClear
        />
        <Select
          placeholder="全部状态" value={filters.status} allowClear
          onChange={(value) => setFilters((prev) => ({ ...prev, status: value }))}
          options={Object.entries(HEALTH_ACCESS_STATUS_MAP).map(([value, label]) => ({ value: Number(value), label }))}
        />
        <Select
          placeholder="全部来源" value={filters.source_type} allowClear
          onChange={(value) => setFilters((prev) => ({ ...prev, source_type: value }))}
          options={[{ value: 1, label: '线下登记' }]}
        />
        {/* <InputNumber
          min={1} precision={0} placeholder="最近 N 天" value={filters.days}
          onChange={(value) => setFilters((prev) => ({ ...prev, days: value ?? undefined }))}
        /> */}
        <Button onClick={reset}>重置</Button>
        <Button type="primary" onClick={search}>查询</Button>
      </Card>

      <Card variant="borderless" className="list-card table-fill">
        <Table<HealthAccessItem>
          rowKey="id" columns={columns} dataSource={list} loading={loading}
          pagination={{
            current: page, pageSize, total, showSizeChanger: true,
            showTotal: (value) => `共 ${value} 条`,
            onChange: (nextPage, nextPageSize) => { setPage(nextPage); setPageSize(nextPageSize) },
          }}
        />
      </Card>
    </PageContainer>
  )
}
