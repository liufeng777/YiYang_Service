/**
 * 健康会员列表
 * 查询健康服务接入记录，详情与处理操作统一在独立详情页完成。
 * 支持 ?member_id=&tab=plans 深链：自动定位该会员的接入记录并跳到详情对应页签。
 * 「新增健康会员」：按手机号/身份证号筛查会员拿到 member_id 后提交接入申请。
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { App, Button, Card, Input, Select, Table } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import { healthAccessApi } from '@/api'
import {
  HEALTH_ACCESS_STATUS_COLOR_MAP, HEALTH_ACCESS_STATUS_MAP, parseDemandTags,
  type HealthAccessItem,
} from '@/api/modules/health-access'
import { hasAnyPermission } from '@/router/menu'
import { useUserStore } from '@/store/modules/user'
import { formatDateTime, readNumberQuery } from '@/utils'
import CreateAccessDrawer from './create-access-drawer'
import './index.less'

interface Filters { key: string; status?: number; source_type?: number; days?: number }

const EMPTY_FILTERS: Filters = { key: '' }
/** 深链定位会员时一次拉取的接入记录条数上限（列表接口不支持按 member_id 过滤）。 */
const DEEPLINK_PAGE_SIZE = 200
/** 新增接入登记所需权限（member:edit，机构管理员 all:manage 自动放行）。 */
const CREATE_ACCESS_PERMISSIONS = ['member:edit']
const EMPTY_PERMISSIONS: string[] = []

export default function MemberList() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const permissions = useUserStore((state) => state.userInfo?.permissions ?? EMPTY_PERMISSIONS)
  const canCreateAccess = hasAnyPermission(CREATE_ACCESS_PERMISSIONS, permissions)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS)
  const [list, setList] = useState<HealthAccessItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [createOpen, setCreateOpen] = useState(false)

  /* 工作台「方案待制定」等入口以 member_id 深链进来，定位到对应接入记录后跳转详情 */
  const targetMemberId = readNumberQuery(searchParams, 'member_id')
  const targetTab = searchParams.get('tab')

  useEffect(() => {
    if (targetMemberId == null) return
    let active = true
    healthAccessApi.getHealthAccesses({ page: 1, page_size: DEEPLINK_PAGE_SIZE })
      .then((res) => {
        if (!active) return
        /* 同一会员可能存在多条历史接入记录，取最新一条 */
        const hit = (res.list ?? [])
          .filter((row) => Number(row.member_id) === targetMemberId)
          .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0))[0]
        if (hit) {
          navigate(`/member/${hit.id}${targetTab ? `?tab=${targetTab}` : ''}`, { replace: true })
        } else {
          /* 未找到接入记录时清掉参数，回到普通列表并提示 */
          message.warning('未找到该会员的健康接入记录')
          const next = new URLSearchParams(searchParams)
          next.delete('member_id')
          next.delete('tab')
          setSearchParams(next, { replace: true })
        }
      })
      .catch(() => {
        /* 拦截器统一提示 */
      })
    return () => { active = false }
  }, [targetMemberId, targetTab, navigate, searchParams, setSearchParams])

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
  /** 新增接入申请成功：关闭抽屉并刷新当前页（新记录按创建时间排序会在第 1 页，切回第 1 页拉取）。 */
  const onAccessCreated = () => {
    setCreateOpen(false)
    if (page === 1) {
      load()
    } else {
      setPage(1)
    }
  }

  const columns = [
    {
      title: '健康会员', key: 'member_name', dataIndex: 'member_name',
      render: (value?: string) => <SensitiveText allowReveal={false} type="name" value={value} />,
    },
    { 
      title: '服务需求',
      key: 'demand',
      render: (_: unknown, row: HealthAccessItem) => {
        const tags = parseDemandTags(row.demand_tags)
        return (
          <div className='table-cell'>
            <strong>{tags.length ? tags.join('、') : (row.demand_desc || '-')}</strong>
            <span className='table-cell__span'>{row.apply_code}</span>
          </div>
        )
      }  },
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
        <span className={`status-tag status-tag--${value != null ? HEALTH_ACCESS_STATUS_COLOR_MAP[value] ?? 'gray' : 'gray'}`}>
          {value != null ? HEALTH_ACCESS_STATUS_MAP[value] ?? '未知' : '-'}
        </span>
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
      extra={canCreateAccess ? (
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          新增健康会员
        </Button>
      ) : undefined}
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
      {canCreateAccess && (
        <CreateAccessDrawer
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={onAccessCreated}
        />
      )}
    </PageContainer>
  )
}
