/**
 * 人员管理 - 人员详情
 * 设计稿：专业医护人员.png（Tabs：基本信息/执业资质/服务授权）、普通人员.png（单页）
 * 已对接：
 * - GET /api/v1/staff/staffs/:id              人员详情（含 services 授权服务对象数组）
 * - GET /api/v1/staff/staffs/:id/credentials  执业资质列表（§7.3）
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Drawer, Segmented, Space, Spin } from 'antd'
import { ArrowLeftOutlined, CheckCircleFilled } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import { staffApi } from '@/api'
import type { CredentialItem, StaffDetail as StaffDetailData } from '@/api/modules/staff'
import ServiceSelect from './service-select'
import { buildStaffUpdatePayload, getLeafServiceIds, STAFF_TYPE_MAP } from './shared'
import { StaffAvatar } from './avatar'
import './index.less'

const PRO_TABS = ['基本信息', '执业资质', '服务授权']

const CREDENTIAL_AUDIT_MAP: Record<number, string> = {
  0: '待审核',
  1: '已通过',
  2: '已驳回',
}

export default function StaffDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { message, modal } = App.useApp()
  const [tab, setTab] = useState('基本信息')
  const [detail, setDetail] = useState<StaffDetailData | null>(null)
  const [credentials, setCredentials] = useState<CredentialItem[]>([])
  const [loading, setLoading] = useState(false)
  const [serviceDrawerOpen, setServiceDrawerOpen] = useState(false)
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([])
  const [savingServices, setSavingServices] = useState(false)

  const fetchDetail = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await staffApi.getStaffDetail(Number(id))
      setDetail(res)
      if (res.credentials) {
        setCredentials(res.credentials)
      } else {
        const list = await staffApi.getStaffCredentials(Number(id)).catch(() => [])
        setCredentials(list)
      }
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const isPro = detail?.staff_type === 2
  const positionName = detail?.position_name

  const handleDelete = () => {
    if (!detail) return
    modal.confirm({
      title: '确认删除该人员？',
      content: `人员：${detail.name}。删除后不可恢复，请谨慎操作。`,
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await staffApi.deleteStaff(detail.id)
          message.success('人员已删除')
          navigate('/staff')
        } catch {
          // 错误提示由拦截器统一处理
        }
      },
    })
  }

  const openServiceDrawer = () => {
    if (!detail) return
    setSelectedServiceIds(getLeafServiceIds(detail.services))
    setServiceDrawerOpen(true)
  }

  const closeServiceDrawer = () => {
    if (savingServices) return
    setServiceDrawerOpen(false)
  }

  const saveServices = async () => {
    if (!detail) return
    setSavingServices(true)
    try {
      await staffApi.updateStaff(
        detail.id,
        buildStaffUpdatePayload(detail, { service_ids: selectedServiceIds }),
      )
      message.success(`已保存 ${selectedServiceIds.length} 项服务授权`)
      setServiceDrawerOpen(false)
      await fetchDetail()
    } catch {
      // 保存失败时保留 Drawer 和当前选择，错误提示由拦截器统一处理
    } finally {
      setSavingServices(false)
    }
  }

  const baseFields = detail
    ? [
        { label: '姓名', value: <SensitiveText plain type="name" value={detail.name} /> },
        {
          label: '性别',
          value: detail.gender !== undefined ? staffApi.STAFF_GENDER_MAP[detail.gender] ?? '-' : '-',
        },
        { label: '手机号', value: <SensitiveText plain type="phone" value={detail.phone} /> },
        { label: '身份证号', value: <SensitiveText plain type="idCard" value={detail.id_card} /> },
        { label: '岗位', value: positionName || detail.title || '-' },
        { label: '人员类型', value: STAFF_TYPE_MAP[detail.staff_type] ?? '-' },
      ]
    : []

  return (
    <div className="staff-page">
      <PageContainer
        title={isPro ? '专业医护人员详情' : '普通用户详情'}
        description={
          isPro
            ? '查看人员关系、人员角色、执业资质、服务授权、审核记录和派单资格'
            : '单页查看基础信息和账号状态'
        }
        extra={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/staff')}>返回人员列表</Button>
            <Button onClick={() => navigate(`/staff/${detail?.id}/edit`)} disabled={!detail}>编辑</Button>
            <Button danger onClick={handleDelete} disabled={!detail}>删除</Button>
          </Space>
        }
      >
        <Spin spinning={loading}>
          {/* 专业医护人员 Tabs */}
          {isPro && (
            <div className="staff-detail__tabs">
              <Segmented value={tab} onChange={(v) => setTab(v as string)} options={PRO_TABS} block />
            </div>
          )}

          {/* 人员头卡 */}
          {detail && (
            <div className="staff-card staff-profile">
              <div className="staff-profile__main">
                <StaffAvatar src={detail.avatar_url} name={detail.name} size={56} />
                <div>
                  <div className="staff-profile__name">
                    <SensitiveText plain type="name" value={detail.name} />
                    {positionName && (
                      <span className="status-tag status-tag--blue">{positionName}</span>
                    )}
                    <span className="status-tag status-tag--green">
                      {detail.referral_code}
                    </span>
                  </div>
                  <div className="staff-profile__meta">
                    <SensitiveText plain type="phone" value={detail.phone} /> · 机构 #{detail.institution_name}
                  </div>
                  {detail.brief && (
                    <div className="staff-profile__brief" title={detail.brief}>{detail.brief}</div>
                  )}
                </div>
              </div>
              <div className="staff-profile__side">
                <div className="staff-profile__cell">
                  <div className="staff-profile__cell-label">人员状态</div>
                  <span className={`status-tag status-tag--${detail.status === 1 ? 'green' : 'red'}`}>
                    {detail.status === 1 ? '启用' : '停用'}
                  </span>
                </div>
                <div className="staff-profile__cell">
                  <div className="staff-profile__cell-label">资质到期预警</div>
                  <span
                    className={`status-tag status-tag--${detail.upcoming_credential_expire ? 'orange' : 'green'}`}
                  >
                    {detail.upcoming_credential_expire ? '即将到期' : '正常'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 基本信息 */}
          {(!isPro || tab === '基本信息') && detail && (
            <div className="staff-card">
              <div className="staff-card__title">基础信息</div>
              <div className="staff-card__sub">
                {isPro
                  ? '专业医护人员的实名信息、人员角色和任职关系'
                  : '普通人员仅维护账号与患者管理所需信息'}
              </div>
              <div className="staff-field-grid">
                {baseFields.map((f) => (
                  <div key={f.label} className="staff-field">
                    <div className="staff-field__label">{f.label}</div>
                    <div className="staff-field__value">{f.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 执业资质 */}
          {isPro && tab === '执业资质' && detail && (
            <div className="staff-card">
              <div className="staff-card__header">
                <div>
                  <div className="staff-card__title">执业资质</div>
                  <div className="staff-card__sub">证照照片、有效期和人工审核留痕</div>
                </div>
                <Button
                  type="primary"
                  onClick={() => navigate(`/staff/${detail.id}/credential-upload`)}
                >
                  + 新增资质
                </Button>
              </div>
              {credentials.length === 0 ? (
                <div className="staff-note">暂无执业资质记录</div>
              ) : (
                <div className="staff-field-grid">
                  {credentials.map((c) => (
                    <CredentialFields key={c.id} {...c} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 服务授权 */}
          {isPro && tab === '服务授权' && detail && (
            <div className="staff-card">
              <div className="staff-card__header">
                <div>
                  <div className="staff-card__title">服务授权</div>
                  <div className="staff-card__sub">查看该人员已授权的机构服务项目</div>
                </div>
                <Space>
                  <span className="staff-text--muted">共 {getLeafServiceIds(detail.services).length} 项</span>
                  <Button type="primary" onClick={openServiceDrawer}>
                    配置服务授权
                  </Button>
                </Space>
              </div>
              <div className="staff-field">
                <div className="staff-field__label">已授权项目</div>
                <div className="staff-auth-tags">
                  {(detail.services ?? []).length === 0 ? (
                    <span className="staff-text--muted">暂无授权服务项目</span>
                  ) : (
                    (detail.services ?? []).map((service) => (
                      <span key={service.id} className="status-tag status-tag--teal staff-auth-service">
                        <CheckCircleFilled />
                        <span>{service.name || `服务 #${service.id}`}</span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </Spin>
      </PageContainer>

      <Drawer
        title="配置服务授权"
        extra={<span className="staff-text--muted">已选择 {selectedServiceIds.length} 项</span>}
        width={560}
        open={serviceDrawerOpen}
        onClose={closeServiceDrawer}
        closable={!savingServices}
        maskClosable={!savingServices}
        destroyOnHidden
        footer={(
          <div className="staff-service-drawer__footer">
            <Button onClick={closeServiceDrawer} disabled={savingServices}>取消</Button>
            <Button type="primary" loading={savingServices} onClick={saveServices}>保存服务授权</Button>
          </div>
        )}
      >
        <div className="staff-service-drawer__meta">
          为{detail?.name ?? '该人员'}选择可承接的服务项目，保存时将提交人员的完整资料。
        </div>
        {detail && (
          <ServiceSelect
            value={selectedServiceIds}
            onChange={setSelectedServiceIds}
            disabled={savingServices}
          />
        )}
      </Drawer>
    </div>
  )
}

/** 单条资质的三列字段（名称/有效期/状态） */
function CredentialFields(c: CredentialItem) {
  return (
    <>
      <div className="staff-field">
        <div className="staff-field__label">资质类型</div>
        <div className="staff-field__value">{c.credential_type || '-'}</div>
      </div>
      <div className="staff-field">
        <div className="staff-field__label">有效期至</div>
        <div className="staff-field__value">{c.valid_until || '-'}</div>
      </div>
      <div className="staff-field">
        <div className="staff-field__label">审核状态</div>
        <div className="staff-field__value">{CREDENTIAL_AUDIT_MAP[c.audit_status] ?? '-'}</div>
      </div>
    </>
  )
}
