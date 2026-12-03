/**
 * 服务工单 - 医生审核
 * 已对接订单详情、审核通过和审核驳回接口；页面不再使用本地 mock。
 */
import { useEffect, useState } from 'react'
import { Button, Descriptions, Empty, Input, Spin, message } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import OrderNumberLink from '@/components/OrderNumberLink'
import SensitiveText from '@/components/SensitiveText'
import { orderApi } from '@/api'
import type { OrderDetail } from '@/api/modules/order'
import './index.less'

const GENDER_MAP: Record<number, string> = { 0: '未知', 1: '男', 2: '女' }

export default function WorkOrderAudit() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [opinion, setOpinion] = useState('')
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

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

  const onApprove = async () => {
    if (!id || !order) return
    setSubmitting(true)
    try {
      // 审核通过与不通过统一调用确认接口，decision=1 表示通过
      await orderApi.confirmOrder(id, { decision: 1 })
      message.success('审核通过，订单进入后续服务流程')
      navigate(`/work-order/${id}/audit-result`)
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setSubmitting(false)
    }
  }

  const onReject = async (text: string) => {
    if (!opinion.trim()) {
      message.warning('请填写审核意见')
      return
    }
    if (!id || !order) return
    setSubmitting(true)
    try {
      await orderApi.confirmOrder(id, {
        decision: 2,
        reject_reason: [opinion.trim(), text].filter(Boolean).join('；'),
      })
      message.success(text)
      navigate('/work-order')
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setSubmitting(false)
    }
  }

  const memberMeta = order
    ? [
        order.member_gender !== undefined ? GENDER_MAP[order.member_gender] ?? '未知' : '',
        order.member_age != null ? `${order.member_age} 岁` : '',
        ...(order.member_chronic_disease ?? []),
      ].filter(Boolean).join(' · ')
    : '-'

  return (
    <div className="wo-page">
      <PageContainer
        title={(
          <span className="wo-detail__title">
            <ArrowLeftOutlined className="wo-detail__back" onClick={() => navigate('/work-order')} />
            审核服务订单
          </span>
        )}
        description="核对订单、服务对象与健康信息后提交审核结论"
        extra={(
          <span className="status-tag status-tag--blue">
            {order ? orderApi.ORDER_STATUS_MAP[order.order_status] ?? '待医生审核' : '订单加载中'}
          </span>
        )}
      >
        <Spin spinning={loading}>
          <div className="wo-member">
            <div className="wo-member__main">
              <div>
                <div className="wo-member__name">
                  <SensitiveText type="name" value={order?.member_name || '-'} />
                </div>
                <div className="wo-member__meta">{memberMeta}</div>
              </div>
            </div>
            <div className="wo-member__side">
              <span>服务项目 {order?.service_name || '-'}</span>
              <span>
                订单 <OrderNumberLink orderId={order?.id} orderNo={order?.order_no} />
              </span>
            </div>
          </div>

          {!order && !loading ? (
            <div className="wo-card"><Empty description="未获取到订单详情，无法提交审核" /></div>
          ) : order && (
            <>
              <div className="wo-audit">
                <div className="wo-card wo-audit__nav">
                  <div className="wo-card__header"><span className="wo-card__title">会员健康信息</span></div>
                  {!order.member_chronic_disease.length && !order.member_health_record.length ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无健康信息" />
                  ) : (
                    <>
                      {order.member_chronic_disease.map((disease) => (
                        <div key={disease} className="wo-nav-item wo-nav-item--warn">
                          <span>{disease}</span><span>慢病</span>
                        </div>
                      ))}
                      {order.member_health_record.map((record) => (
                        <div
                          key={`${record.metric_id}-${record.record_time}`}
                          className={record.is_abnormal === 1 ? 'wo-nav-item wo-nav-item--warn' : 'wo-nav-item'}
                        >
                          <span>{record.metric_name}</span>
                          <span>{record.metric_value}{record.unit}</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                <div className="wo-card wo-audit__main">
                  <div className="wo-card__header">
                    <span className="wo-card__title">订单审核信息</span>
                    <span className="wo-card__sub">以下内容来自订单详情接口</span>
                  </div>
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="订单编号">
                      <OrderNumberLink orderId={order.id} orderNo={order.order_no} />
                    </Descriptions.Item>
                    <Descriptions.Item label="服务项目">{order.service_name || '-'}</Descriptions.Item>
                    <Descriptions.Item label="服务明细">{order.services.join('、') || '-'}</Descriptions.Item>
                    <Descriptions.Item label="服务地址">{`${order.address_region}${order.address_detail}` || '-'}</Descriptions.Item>
                    <Descriptions.Item label="订单备注">{order.remark || '-'}</Descriptions.Item>
                  </Descriptions>
                  <div className="wo-field">
                    <div className="wo-field__label">审核意见</div>
                    <Input.TextArea
                      rows={3}
                      value={opinion}
                      placeholder="请输入审核意见（不通过 / 退回时必填，将作为不通过原因提交）"
                      onChange={(event) => setOpinion(event.target.value)}
                    />
                  </div>
                </div>

                <div className="wo-audit__rail">
                  <div className="wo-card">
                    <div className="wo-card__header"><span className="wo-card__title">订单来源</span></div>
                    <div className="wo-audit__source">
                      <div className="wo-rail__row"><span className="wo-rail__label">所属机构</span><span>{order.institution_name || '-'}</span></div>
                      <div className="wo-rail__row"><span className="wo-rail__label">联系人</span><span>{order.contact_name || '-'}</span></div>
                      <div className="wo-rail__row">
                        <span className="wo-rail__label">联系电话</span>
                        <SensitiveText type="phone" value={order.contact_phone} />
                      </div>
                      <div className="wo-rail__row"><span className="wo-rail__label">订单金额</span><span>{order.amount || '-'}</span></div>
                    </div>
                    <div className="wo-note wo-note--blue">审核结论将直接提交至订单审核接口。</div>
                  </div>
                </div>
              </div>

              <div className="wo-audit__actions">
                <Button danger loading={submitting} onClick={() => onReject('已记录审核不通过原因，本次订单已结束')}>审核不通过</Button>
                <Button danger loading={submitting} onClick={() => onReject('已退回补充，工单保持未派单')}>退回补充</Button>
                <Button type="primary" loading={submitting} onClick={onApprove}>审核通过</Button>
              </div>
            </>
          )}
        </Spin>
      </PageContainer>
    </div>
  )
}
