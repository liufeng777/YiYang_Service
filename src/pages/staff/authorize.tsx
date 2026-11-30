/**
 * 人员管理 - 配置服务授权
 * 已对接人员详情、服务分类树与人员更新接口；service_ids 的实际保存规则需后端联调确认。
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Spin } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import { staffApi } from '@/api'
import type { ServiceSimpleItem, StaffDetail } from '@/api/modules/staff'
import ServiceSelect from './service-select'
import './index.less'

function getLeafServiceIds(items: ServiceSimpleItem[] = []): number[] {
  return items.flatMap((item) => item.children?.length ? getLeafServiceIds(item.children) : [item.id])
}

export default function StaffAuthorize() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { message } = App.useApp()
  const [detail, setDetail] = useState<StaffDetail | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const fetchDetail = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await staffApi.getStaffDetail(id)
      setDetail(res)
      setSelected(getLeafServiceIds(res.services))
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const onSubmit = async () => {
    if (!id || !detail) return
    setSaving(true)
    try {
      await staffApi.updateStaff(id, { service_ids: selected })
      message.success(`已提交 ${selected.length} 项服务授权`)
      navigate(`/staff/${id}`)
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="staff-page">
      <PageContainer
        title="配置服务授权"
        description={`选择${detail?.name ?? '该人员'}可以承接的具体服务项目`}
        extra={(
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/staff/${id}`)}>
            返回人员详情
          </Button>
        )}
      >
        <Spin spinning={loading}>
          {detail && (
            <>
              <div className="staff-card staff-profile">
                <div className="staff-profile__main">
                  <div className="staff-profile__avatar">{(detail.name || '-')[0]}</div>
                  <div>
                    <div className="staff-profile__name">
                      <SensitiveText plain type="name" value={detail.name} />
                    </div>
                    <div className="staff-profile__meta">
                      {detail.position_name || detail.title || '未设置岗位'} · 机构 #{detail.institution_id}
                    </div>
                  </div>
                </div>
              </div>

              <div className="staff-card">
                <div className="staff-card__header">
                  <div>
                    <div className="staff-card__title">可授权服务项目</div>
                    <div className="staff-card__sub">从服务分类树中选择末级项目，支持搜索与分类筛选</div>
                  </div>
                  <span className="staff-text--muted">已选择 {selected.length} 项</span>
                </div>
                <ServiceSelect value={selected} onChange={setSelected} disabled={saving} />
              </div>

              <div className="staff-card staff-auth-footer">
                <span className="staff-text--muted">保存时将提交当前选择的全部末级服务项目</span>
                <div className="staff-detail__actions">
                  <Button onClick={() => navigate(`/staff/${id}`)}>取消</Button>
                  <Button type="primary" loading={saving} onClick={onSubmit}>保存服务授权</Button>
                </div>
              </div>
            </>
          )}
        </Spin>
      </PageContainer>
    </div>
  )
}
