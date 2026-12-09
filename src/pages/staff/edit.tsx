/** 人员管理 - 编辑人员基本信息、岗位和账号状态。 */
import { useEffect, useMemo, useState } from 'react'
import { App, Button, Form, Input, Select, Spin, Switch } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import { staffApi } from '@/api'
import type { PositionItem, StaffDetail } from '@/api/modules/staff'
import { useUserStore } from '@/store/modules/user'
import { buildStaffUpdatePayload, STAFF_TYPE_MAP } from './shared'
import { AvatarUpload } from './avatar'
import './index.less'

interface StaffEditValues {
  name: string
  gender: number
  phone: string
  id_card?: string
  position_code: string
  avatar_url?: string
  brief?: string
  enabled: boolean
}

export default function StaffEdit() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { message } = App.useApp()
  const [form] = Form.useForm<StaffEditValues>()
  const watchedName = Form.useWatch('name', form)
  const [detail, setDetail] = useState<StaffDetail | null>(null)
  const [positions, setPositions] = useState<PositionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  /* 头像上传未返回时禁用保存，避免提交空的头像地址 */
  const [avatarUploading, setAvatarUploading] = useState(false)
  const institutionName = useUserStore((state) => state.userInfo?.institutionName)

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    staffApi.getStaffDetail(id)
      .then((res) => {
        if (!active) return
        setDetail(res)
        form.setFieldsValue({
          name: res.name,
          gender: res.gender,
          phone: res.phone,
          id_card: res.id_card,
          position_code: res.position_code,
          avatar_url: res.avatar_url,
          brief: res.brief,
          enabled: res.status === 1,
        })
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, form])

  useEffect(() => {
    staffApi.getPositions()
      .then((res) => setPositions(res.list))
      .catch(() => undefined)
  }, [])

  const positionOptions = useMemo(() => {
    // 两类人员均可选择岗位接口返回的全部四个角色。
    const options = positions.map((position) => ({
      value: position.position_code,
      label: position.position_name,
    }))
    // 保留接口中已停用或未返回的当前岗位，避免编辑其他字段时误改角色。
    if (
      detail?.position_code &&
      !options.some((option) => option.value === detail.position_code)
    ) {
      options.unshift({
        value: detail.position_code,
        label: detail.position_name || detail.position_code,
      })
    }
    return options
  }, [positions, detail])

  const handleSubmit = async (values: StaffEditValues) => {
    if (!id || !detail) return
    if (avatarUploading) {
      message.warning('头像上传中，请稍候再保存')
      return
    }
    setSubmitting(true)
    try {
      await staffApi.updateStaff(id, buildStaffUpdatePayload(detail, {
        name: values.name.trim(),
        gender: values.gender,
        phone: values.phone.trim(),
        id_card: values.id_card?.trim() ?? '',
        position_code: values.position_code,
        avatar_url: values.avatar_url ?? '',
        brief: values.brief?.trim() ?? '',
        status: values.enabled ? 1 : 0,
      }))
      message.success('人员信息已更新')
      navigate(`/staff/${id}`)
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="staff-page">
      <PageContainer
        title={detail ? `编辑${STAFF_TYPE_MAP[detail.staff_type] ?? '人员'}` : '编辑人员'}
        description="维护人员基本信息、人员角色与账号状态，人员类型不可在编辑时变更"
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/staff')}>返回人员列表</Button>}
      >
        <Spin spinning={loading}>
          {detail ? (
            <div className="staff-card">
              <Form<StaffEditValues>
                form={form}
                layout="vertical"
                requiredMark
                onFinish={handleSubmit}
                disabled={submitting}
              >
                <div className="staff-section__title">基本信息</div>
                <div className="staff-form__grid">
                  <Form.Item name="name" label="姓名" rules={[{ required: true, whitespace: true, message: '请输入姓名' }]}>
                    <Input placeholder="请输入姓名" maxLength={50} />
                  </Form.Item>
                  <Form.Item name="gender" label="性别" rules={[{ required: true, message: '请选择性别' }]}>
                    <Select
                      placeholder="请选择"
                      options={staffApi.STAFF_GENDER_OPTIONS}
                    />
                  </Form.Item>
                  <Form.Item
                    name="phone"
                    label="手机号"
                    rules={[
                      { required: true, message: '请输入手机号' },
                      { pattern: /^\d{11}$/, message: '请输入 11 位手机号' },
                    ]}
                  >
                    <Input placeholder="请输入 11 位手机号" maxLength={11} />
                  </Form.Item>
                  <Form.Item name="id_card" label="身份证号">
                    <Input placeholder="请输入身份证号" maxLength={18} />
                  </Form.Item>
                </div>

                <div className="staff-profile-editor">
                  <div className="staff-profile-editor__avatar">
                    <Form.Item name="avatar_url">
                      <AvatarUpload fallbackName={watchedName} onUploadingChange={setAvatarUploading} />
                    </Form.Item>
                  </div>
                  <Form.Item
                    name="brief"
                    label="个人简介"
                    className="staff-profile-editor__brief"
                    extra="用于人员详情及服务展示，建议突出专业方向与擅长领域。"
                  >
                    <Input.TextArea
                      rows={2} maxLength={100} showCount
                      placeholder="填写专业方向、擅长领域或个人简介"
                    />
                  </Form.Item>
                </div>

                <div className="staff-section__title">机构与人员角色</div>
                <div className="staff-form__grid">
                  <Form.Item label="所属机构">
                    <Input value={institutionName ?? `机构 #${detail.institution_id}`} disabled />
                  </Form.Item>
                  <Form.Item name="position_code" label="人员角色" rules={[{ required: true, message: '请选择人员角色' }]}>
                    <Select
                      placeholder="请选择人员角色"
                      options={positionOptions}
                      showSearch
                      optionFilterProp="label"
                    />
                  </Form.Item>
                  <Form.Item name="enabled" label="账号状态" valuePropName="checked">
                    <Switch checkedChildren="启用" unCheckedChildren="停用" />
                  </Form.Item>
                </div>

                <div className="staff-detail__actions">
                  <Button onClick={() => navigate(`/staff/${id}`)}>取消</Button>
                  <Button
                    type="primary" htmlType="submit" loading={submitting}
                    disabled={avatarUploading}
                  >
                    {avatarUploading ? '头像上传中…' : '保存修改'}
                  </Button>
                </div>
              </Form>
            </div>
          ) : !loading ? (
            <div className="staff-note">未获取到人员信息，请返回列表后重试</div>
          ) : null}
        </Spin>
      </PageContainer>
    </div>
  )
}
