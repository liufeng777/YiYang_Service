/**
 * 服务工单 - 审核通过结果页
 * 数据来自 GET /api/v1/staff/orders/{id}，不再使用本地 mock。
 */
import { useEffect, useState } from 'react'
import { Button, Spin } from 'antd'
import { ArrowLeftOutlined, CheckCircleFilled } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import OrderNumberLink from '@/components/OrderNumberLink'
import SensitiveText from '@/components/SensitiveText'
import { orderApi } from '@/api'
import type { OrderDetail } from '@/api/modules/order'
import './index.less'

const GENDER_MAP: Record<number, string> = { 0: '未知', 1: '男', 2: '女' }

export default function WorkOrderAuditResult() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    orderApi.getOrderDetail(id)
      .then((res) => {
        if (active) setOrder(res)
      })
      .catch(() => {
        // 错误提示由拦截器统一处理
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const memberMeta = order
    ? [
        order.member_gender !== undefined ? GENDER_MAP[order.member_gender] ?? '未知' : '',
        order.member_age != null ? `${order.member_age} 岁` : '',
      ].filter(Boolean).join(' · ')
    : '-'

  return (
    <div className="wo-page">
      <PageContainer
        title="医生审核服务订单"
        description="审核结论已记录，订单进入后续服务流程"
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/work-order')}>返回工单列表</Button>}
      >
        <Spin spinning={loading}>
          <div className="wo-card wo-result">
            <CheckCircleFilled className="wo-result__icon" />
            <div className="wo-result__title">服务订单审核通过</div>
            <div className="wo-result__sub">
              订单编号：<OrderNumberLink orderId={order?.id ?? id} orderNo={order?.order_no} />
            </div>

            <div className="wo-result__member">
              <div className="wo-result__member-name">
                <SensitiveText type="name" value={order?.member_name || '-'} />
                <span className="wo-result__member-meta">{memberMeta}</span>
              </div>
              <div className="wo-result__member-org">{order?.institution_name || '所属机构未提供'}</div>
              <div className="wo-result__member-tags">
                {(order?.member_chronic_disease ?? []).map((disease) => (
                  <span key={disease} className="status-tag status-tag--blue">{disease}</span>
                ))}
              </div>
            </div>

            <div className="wo-note wo-note--green wo-result__note">
              审核结论已提交，可在服务工单列表中查看对应工单并安排派单。
            </div>
            <div className="wo-result__tip">派单操作需要工单 ID，请从工单列表进入对应工单。</div>

            <div className="wo-result__actions">
              <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/work-order')}>返回工单列表</Button>
              <Button type="primary" onClick={() => navigate('/work-order')}>进入派单</Button>
            </div>
          </div>
        </Spin>
      </PageContainer>
    </div>
  )
}
