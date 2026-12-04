/**
 * 订单审核：GET /api/v1/staff/orders 汇总当前查询的全部订单，
 * 按待确认状态拆分为待审核 / 已审核，并分别进行本地分页。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, Input, Table, Tabs } from 'antd'
import { useNavigate } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import OrderNumberLink from '@/components/OrderNumberLink'
import SensitiveText from '@/components/SensitiveText'
import { ORDER_STATUS_MAP, type OrderItem } from '@/api/modules/order'
import { formatDateTime } from '@/utils'
import { fetchAllOrders, getOrderStatus, splitOrdersByAudit } from './order-list'
import './index.less'

/** 审核状态 → 全局状态标签配色 */
export const STATUS_TONE: Record<number, string> = {
  1: 'orange',
  2: 'orange',
  3: 'blue',
  4: 'green',
  5: 'gray',
  6: 'blue',
  7: 'purple',
  8: 'red',
  9: 'red',
}

type AuditTab = 'pending' | 'reviewed'

export default function OrderAuditList() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')
  const [orders, setOrders] = useState<OrderItem[]>([])
  const [activeTab, setActiveTab] = useState<AuditTab>('pending')
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const requestId = useRef(0)

  const fetchList = useCallback(async () => {
    const currentRequest = ++requestId.current
    setLoading(true)
    try {
      const result = await fetchAllOrders(appliedKeyword)
      if (currentRequest === requestId.current) setOrders(result)
    } catch {
      // 错误提示由拦截器统一处理；失败时不沿用上一次查询结果。
      if (currentRequest === requestId.current) setOrders([])
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [appliedKeyword])

  useEffect(() => {
    fetchList()
    return () => {
      requestId.current += 1
    }
  }, [fetchList])

  const groups = useMemo(() => splitOrdersByAudit(orders), [orders])
  const currentOrders = groups[activeTab]
  const list = useMemo(
    () => currentOrders.slice((page - 1) * pageSize, page * pageSize),
    [currentOrders, page, pageSize],
  )

  const columns = [
    {
      title: '订单号',
      key: 'order_no',
      render: (_: unknown, row: OrderItem) => (
        <div className="table-cell">
          <strong><OrderNumberLink orderId={row.id} orderNo={row.order_no} /></strong>
          <span className="table-cell__span">{row.created_at ? formatDateTime(row.created_at * 1000) : '-'}</span>
        </div>
      ),
    },
    {
      title: '服务对象',
      key: 'member_name',
      dataIndex: 'member_name',
      render: (value?: string) => <SensitiveText allowReveal={false} type="name" value={value} />,
    },
    {
      title: '服务项目',
      dataIndex: 'service_name',
      key: 'service_name',
      render: (_: unknown, row: OrderItem) => (
        <div className="table-cell">
          <strong>
            {row.service_name || '-'}
            {row.service_count ? ` (${row.service_count}次)` : ''}
          </strong>
          {row.remark && <span className="table-cell__span">{row.remark}</span>}
        </div>
      ),
    },
    {
      title: '订单金额',
      key: 'amount',
      render: (_: unknown, row: OrderItem) => (
        <div className="table-cell">
          <strong>{row.amount != null ? `¥${row.amount}` : '-'}</strong>
          <span className="table-cell__span">{row.paid_at ? formatDateTime(row.paid_at * 1000) : '-'}</span>
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      render: (_: unknown, row: OrderItem) => {
        const status = getOrderStatus(row)
        return (
          <span className={`status-tag status-tag--${STATUS_TONE[status] ?? 'blue'}`}>
            {ORDER_STATUS_MAP[status] ?? '未知状态'}
          </span>
        )
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: unknown, row: OrderItem) => (
        <Button size="small" onClick={() => navigate(`/order-audit/${row.id}`)}>
          {activeTab === 'pending' ? '审核' : '查看详情'}
        </Button>
      ),
    },
  ]

  return (
    <div className="oa-page">
      <PageContainer
        title="订单审核"
        description="核对服务适用性、相关禁忌与申请资料，完成订单审核"
      >
        <Card variant="borderless" className="filter-bar">
          <Input
            placeholder="订单号 / 姓名 / 手机号"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value.trim())}
            onPressEnter={() => {
              setAppliedKeyword(keyword)
              setPage(1)
            }}
            allowClear
          />
          <Button
            onClick={() => {
              setKeyword('')
              setAppliedKeyword('')
              setPage(1)
            }}
          >
            重置
          </Button>
          <Button
            type="primary"
            onClick={() => {
              setAppliedKeyword(keyword)
              setPage(1)
            }}
          >
            查询
          </Button>
        </Card>

        <Card variant="borderless" className="list-card table-fill">
          <Tabs
            type="card"
            activeKey={activeTab}
            onChange={(key) => {
              setActiveTab(key as AuditTab)
              setPage(1)
            }}
            items={[
              { key: 'pending', label: `待审核 (${groups.pending.length})` },
              { key: 'reviewed', label: `已审核 (${groups.reviewed.length})` },
            ]}
          />
          <Table<OrderItem>
            rowKey="id"
            columns={columns}
            dataSource={list}
            loading={loading}
            pagination={{
              current: page,
              pageSize,
              total: currentOrders.length,
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPageSize === pageSize ? nextPage : 1)
                setPageSize(nextPageSize)
              },
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
          />
        </Card>
      </PageContainer>
    </div>
  )
}
