/**
 * 人员管理 - 新增人员
 * 设计稿：普通人员基本信息.png（新增普通用户，单页表单）、
 *        专业人员基本信息.png / 新增执业资质.png / 服务授权.png（新增专业医护人员，3 步向导）
 * 已对接：
 * - GET  /api/v1/staff/positions       岗位（人员角色）选项
 * - GET  /api/v1/staff/staffs/by-phone 按完整手机号精确查找人员
 * - POST /api/v1/staff/staffs/existed-one 绑定已存在人员到当前机构
 * - POST /api/v1/staff/staffs           新增不存在的人员（§7.2）
 * - GET  /api/v1/staff/services/simp    服务分类树（专业人员服务授权）
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, AutoComplete, Button, Input, Select, Steps, Switch, App } from 'antd'
import { ArrowLeftOutlined, LoadingOutlined, SearchOutlined } from '@ant-design/icons'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import { staffApi } from '@/api'
import type { PositionItem, StaffSearchItem } from '@/api/modules/staff'
import { useUserStore } from '@/store/modules/user'
import CredentialUpload from './credential-upload'
import type { CredentialDraft } from './credential-upload'
import type { StaffTypeKey } from './shared'
import ServiceSelect from './service-select'
import { AvatarUpload } from './avatar'
import './index.less'

const PRO_STEPS = ['基本信息', '执业资质', '服务授权']
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,20}$/

/** 人员关系选项（字典接口待补充，先按设计稿固定项） */
// const RELATION_OPTIONS = ['本机构在职', '多点执业', '外部协作']

export default function StaffCreate() {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [searchParams] = useSearchParams()
  const currentOrg = useUserStore((state) => state.currentOrg)
  const institutionName = useUserStore((state) => state.userInfo?.institutionName)
  const type: StaffTypeKey = searchParams.get('type') === 'pro' ? 'pro' : 'normal'
  const [step, setStep] = useState(() => {
    const s = Number(searchParams.get('step'))
    return s >= 1 && s <= 3 ? s : 1
  })

  /* 岗位（人员角色）选项 */
  const [positions, setPositions] = useState<PositionItem[]>([])
  useEffect(() => {
    staffApi
      .getPositions()
      .then((res) => setPositions(res.list))
      .catch(() => {
        // 错误提示由拦截器统一处理
      })
  }, [])

  // 普通用户与专业服务人员共用岗位接口返回的全部选项，不按人员类型过滤。
  const positionOptions = useMemo(
    () => positions.map((position) => ({
      value: position.position_code,
      label: position.position_name,
    })),
    [positions],
  )

  /* 基本信息（两类人员共用 + 专业人员扩展） */
  const [name, setName] = useState('')
  const [gender, setGender] = useState<number>()
  const [idCard, setIdCard] = useState('')
  const [phone, setPhone] = useState('')
  const [staffNo, setStaffNo] = useState('')
  const [password, setPassword] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [positionCode, setPositionCode] = useState<string>()
  /* 头像（先上传拿到地址）与个人简介 */
  const [avatarUrl, setAvatarUrl] = useState<string>()
  const [brief, setBrief] = useState('')
  /* 头像上传未返回时禁用提交，避免保存时还没有图片地址 */
  const [avatarUploading, setAvatarUploading] = useState(false)
  // const [relations, setRelations] = useState<string[]>(['本机构在职'])
  const [submitting, setSubmitting] = useState(false)
  const [credentialDraft, setCredentialDraft] = useState<CredentialDraft>({ file_urls: [] })
  const [credentialUploading, setCredentialUploading] = useState(false)
  const [credentialUploadReady, setCredentialUploadReady] = useState(false)
  const [serviceIds, setServiceIds] = useState<number[]>([])

  /* 其他机构人员查询 */
  const [phoneSearchResults, setPhoneSearchResults] = useState<StaffSearchItem[]>([])
  const [phoneSearching, setPhoneSearching] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffSearchItem>()
  const existingStaffMatch = selectedStaff ?? phoneSearchResults.find((item) => item.phone === phone.trim())

  const applyExistingStaff = useCallback((staff: StaffSearchItem) => {
    setStep(1)
    setName(staff.name)
    setGender(staff.gender)
    setIdCard(staff.id_card ?? '')
    setPhone(staff.phone)
    setStaffNo('')
    setPassword('')
    setEnabled(true)
    setPositionCode(undefined)
    setSelectedStaff(staff)
    setPhoneSearchResults([])
  }, [])

  useEffect(() => {
    const keyword = phone.trim()
    if (selectedStaff || !/^\d{11}$/.test(keyword)) {
      setPhoneSearchResults([])
      setPhoneSearching(false)
      return
    }

    let active = true
    setPhoneSearching(true)
    const timer = setTimeout(() => {
      staffApi.searchStaffByPhone(keyword)
        .then((list) => {
          if (!active) return
          const matchedStaff = list.find((item) => item.phone === keyword)
          if (matchedStaff) {
            applyExistingStaff(matchedStaff)
            return
          }
          setPhoneSearchResults(list)
        })
        .catch(() => {
          if (!active) return
          setPhoneSearchResults([])
          setPhoneSearching(false)
          // message.error('人员查询失败，请稍后重试')
        })
        .finally(() => {
          if (active) setPhoneSearching(false)
        })
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [phone, selectedStaff, currentOrg?.id, message, applyExistingStaff])

  const handleExistingStaffSelect = (selectedPhone: string) => {
    const staff = phoneSearchResults.find((item) => item.phone === selectedPhone)
    if (!staff) return
    applyExistingStaff(staff)
    message.success(`已回填${staff.name}的信息，请确认后加入当前机构`)
  }

  const handlePhoneChange = (value: string) => {
    const nextPhone = value.replace(/\D/g, '').slice(0, 11)
    if (selectedStaff && selectedStaff.phone !== nextPhone) {
      setSelectedStaff(undefined)
      setName('')
      setGender(undefined)
      setIdCard('')
      setStaffNo('')
      setPassword('')
      setPositionCode(undefined)
      setEnabled(true)
    }
    setPhone(nextPhone)
    setPhoneSearchResults([])
  }

  const desc = useMemo(() => {
    if (existingStaffMatch) return '人员已存在，可快捷添加到当前机构'
    if (type === 'normal') return '填写普通用户基础信息，所属机构默认为当前登录机构'
    const stepDesc = [
      '填写基本信息、人员角色与任职关系',
      '上传执业资质照片并填写必要证照信息',
      '选择人员可执行的机构已开通服务项目',
    ][step - 1]
    return `步骤 ${step}/3：${stepDesc}`
  }, [type, step, existingStaffMatch])

  const validatePassword = () => {
    if (!password) {
      message.warning('请填写初始密码')
      return false
    }
    if (!PASSWORD_RULE.test(password)) {
      message.warning('初始密码需为 6-20 位，且同时包含字母和数字')
      return false
    }
    return true
  }

  const validateBase = (checkPassword = true) => {
    if (!name.trim() || gender === undefined || !phone.trim() || !positionCode) {
      message.warning('请填写姓名、性别、手机号与人员角色')
      return false
    }
    if (!/^\d{11}$/.test(phone.trim())) {
      message.warning('请输入完整的 11 位手机号')
      return false
    }
    // if (phoneSearching || !phoneSearched) {
    //   message.warning('正在确认手机号是否已存在，请稍候')
    //   return false
    // }
    const matchedStaff = selectedStaff ?? phoneSearchResults.find((item) => item.phone === phone.trim())
    if (checkPassword && !matchedStaff && !validatePassword()) return false
    return true
  }

  const validateCredential = () => {
    if (credentialUploading) {
      message.warning('资质文件仍在上传，请稍候')
      return false
    }
    if (!credentialDraft.credential_type?.trim()) {
      message.warning('请输入资质类型')
      return false
    }
    if (!credentialDraft.valid_until) {
      message.warning('请选择资质有效期')
      return false
    }
    if (!credentialDraft.file_urls.length) {
      message.warning('请至少成功上传一份资质文件')
      return false
    }
    if (!credentialUploadReady) {
      message.warning('存在未上传成功的资质文件，请重试或删除后再继续')
      return false
    }
    return true
  }

  const doCreate = async (staffType: number) => {
    if (avatarUploading) {
      message.warning('头像上传中，请稍候再提交')
      return
    }
    if (!currentOrg?.id) {
      message.warning('未获取到当前机构，请重新选择机构')
      return
    }
    if (!existingStaffMatch) {
      if (!validateBase(false)) return
      // if (phoneSearching || !phoneSearched) {
      //   message.warning('正在确认手机号是否已存在，请稍候')
      //   return
      // }
    }

    setSubmitting(true)
    try {
      if (existingStaffMatch) {
        await staffApi.bindExistingStaff(existingStaffMatch.id)
        message.success(`已将${existingStaffMatch.name}添加到${institutionName ?? '当前机构'}`)
        navigate('/staff')
        return
      }

      const normalizedPhone = phone.trim()
      if (!validatePassword() || (staffType === 2 && !validateCredential())) return
      const staff = await staffApi.createStaff({
        institution_id: Number(currentOrg.id),
        name: name.trim(),
        phone: normalizedPhone,
        gender,
        id_card: idCard.trim() || undefined,
        staff_type: staffType,
        position_code: positionCode,
        status: enabled ? 1 : 0,
        password,
        avatar_url: avatarUrl,
        brief: brief.trim() || undefined,
        service_ids: staffType === 2 ? serviceIds : undefined,
      })
      if (staffType === 2) {
        try {
          await staffApi.createCredential(staff.id, {
            credential_type: credentialDraft.credential_type!.trim(),
            valid_until: credentialDraft.valid_until!.format('YYYY-MM-DD'),
            file_urls: credentialDraft.file_urls,
          })
        } catch {
          message.warning('人员已保存，但资质保存失败，请在人员详情补录')
          navigate('/staff')
          return
        }
      }
      message.success(
        staffType === 1
          ? '人员已保存'
          : '人员与执业资质已保存，服务选择已随人员信息提交',
      )
      navigate('/staff')
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="staff-page staff-create">
      <PageContainer
        title={existingStaffMatch ? '添加已存在人员' : type === 'pro' ? '新增专业医护人员' : '新增普通用户'}
        description={desc}
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/staff')}>返回人员列表</Button>}
      >
        <div className="staff-create__layout">
          {type === 'pro' && !existingStaffMatch && (
            <div className="staff-create__header">
              <Steps
                className="staff-steps"
                current={step - 1}
                onChange={(current) => setStep(current + 1)}
                items={PRO_STEPS.map((title) => ({ title }))}
              />
            </div>
          )}

          <div className="staff-create__content">
        {/* 步骤 1 / 普通用户：基本信息 */}
        {(type === 'normal' || step === 1) && (
          <div className="staff-card">
            <div className="staff-section__title">
              {existingStaffMatch ? '已存在人员信息' : type === 'pro' ? '人员基本信息' : '人员信息'}
            </div>
            {existingStaffMatch && (
              <Alert
                className="staff-existing-alert"
                type="info"
                showIcon
                message={`检测到${existingStaffMatch.name}已存在`}
                description={`人员已存在，可快捷添加到当前机构'}`}
              />
            )}
            <div className="staff-form__grid">
              <div className="staff-field">
                <div className="staff-field__label">
                  姓名 <span className="staff-required">*</span>
                </div>
                <Input
                  placeholder="请输入姓名"
                  value={name}
                  disabled={Boolean(existingStaffMatch) || submitting}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">
                  性别 <span className="staff-required">*</span>
                </div>
                <Select
                  placeholder="请选择"
                  value={gender}
                  onChange={setGender}
                  options={staffApi.STAFF_GENDER_OPTIONS}
                  disabled={Boolean(existingStaffMatch) || submitting}
                />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">
                  手机号 <span className="staff-required">*</span>
                </div>
                <AutoComplete
                  value={phone}
                  options={phoneSearchResults.map((staff) => ({
                    value: staff.phone,
                    label: (
                      <div className="staff-phone-option">
                        <div className="staff-phone-option__main">
                          <strong>{staff.name}</strong>
                          <span>{staff.phone}</span>
                        </div>
                      </div>
                    ),
                  }))}
                  filterOption={false}
                  defaultActiveFirstOption={false}
                  notFoundContent={phoneSearching ? '正在查询…' : null}
                  onChange={handlePhoneChange}
                  onSelect={handleExistingStaffSelect}
                  popupMatchSelectWidth={320}
                  disabled={submitting}
                >
                  <Input
                    placeholder="请输入完整的 11 位手机号查询人员"
                    maxLength={11}
                    suffix={phoneSearching ? <LoadingOutlined /> : <SearchOutlined />}
                  />
                </AutoComplete>
                {existingStaffMatch ? (
                  <div className="staff-field__hint staff-field__hint--selected">
                    人员已存在，可快捷添加到当前机构
                  </div>
                ) : (
                  <div className="staff-field__hint">输入完整手机号后自动检查；已存在人员可直接添加到当前机构。</div>
                )}
              </div>
              <div className="staff-field">
                <div className="staff-field__label">
                  初始密码 {!existingStaffMatch && <span className="staff-required">*</span>}
                </div>
                <Input.Password
                  placeholder={existingStaffMatch ? '已存在人员无需设置初始密码' : '6-20 位，需包含字母和数字'}
                  value={password}
                  maxLength={20}
                  disabled={Boolean(existingStaffMatch) || submitting}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">身份证号</div>
                <Input
                  placeholder="请输入身份证号"
                  value={idCard}
                  disabled={Boolean(existingStaffMatch) || submitting}
                  onChange={(e) => setIdCard(e.target.value)}
                />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">工号</div>
                <Input
                  placeholder="请输入工号"
                  value={staffNo}
                  disabled={Boolean(existingStaffMatch) || submitting}
                  onChange={(e) => setStaffNo(e.target.value)}
                />
              </div>
            </div>

            {/* 头像与简介：头像先走上传接口，再把返回地址随人员信息提交 */}
            {!existingStaffMatch && (
              <div className="staff-form__grid">
                <div className="staff-field">
                  <div className="staff-field__label">头像</div>
                  <AvatarUpload
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    fallbackName={name}
                    disabled={submitting}
                    onUploadingChange={setAvatarUploading}
                  />
                  <div className="staff-field__hint">
                    {avatarUploading ? '头像上传中，完成后可继续填写或保存…' : '支持 PNG / JPG / WebP，建议 1:1 正方形，小于 2MB。'}
                  </div>
                </div>
                <div className="staff-field">
                  <div className="staff-field__label">简介</div>
                  <Input.TextArea
                    rows={3}
                    maxLength={200}
                    showCount
                    placeholder="填写专业方向、擅长领域或个人简介"
                    value={brief}
                    disabled={submitting}
                    onChange={(e) => setBrief(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="staff-section__title">机构与人员角色</div>
            <div className="staff-form__grid">
              <div className="staff-field">
                <div className="staff-field__label">所属机构（当前）</div>
                <Input value={institutionName ?? '当前机构'} disabled />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">
                  人员角色 {!existingStaffMatch && <span className="staff-required">*</span>}
                </div>
                <Select
                  placeholder={existingStaffMatch ? '添加已存在人员时无需设置' : '请选择人员角色'}
                  value={positionCode}
                  onChange={setPositionCode}
                  options={positionOptions}
                  showSearch
                  optionFilterProp="label"
                  disabled={Boolean(existingStaffMatch) || submitting}
                />
              </div>
              <div className="staff-field">
                <div className="staff-field__label">账号状态</div>
                <div className="staff-field__switch">
                  <Switch
                    checked={enabled}
                    onChange={setEnabled}
                    disabled={Boolean(existingStaffMatch) || submitting}
                  />
                  <span>{enabled ? '启用' : '停用'}</span>
                </div>
              </div>
            </div>

            {/* {type === 'pro' && (
              <>
                <div className="staff-field">
                  <div className="staff-field__label">人员关系</div>
                  <Checkbox.Group
                    value={relations}
                    onChange={(v) => setRelations(v as string[])}
                    options={RELATION_OPTIONS}
                  />
                </div>
                <div className="staff-section__title">人员关系有效期</div>
                <div className="staff-form__grid staff-form__grid--2">
                  <div className="staff-field">
                    <div className="staff-field__label">有效期开始</div>
                    <DatePicker placeholder="开始日期" />
                  </div>
                  <div className="staff-field">
                    <div className="staff-field__label">有效期结束</div>
                    <DatePicker placeholder="结束日期" />
                  </div>
                </div>
              </>
            )} */}
          </div>
        )}

        {/* 步骤 2：保持组件挂载，返回上一步时保留表单与已上传文件 */}
        {type === 'pro' && !existingStaffMatch && (
          <div hidden={step !== 2}>
            <CredentialUpload
              embedded
              onDraftChange={setCredentialDraft}
              onUploadingChange={setCredentialUploading}
              onUploadReadyChange={setCredentialUploadReady}
            />
          </div>
        )}

        {/* 步骤 3：读取真实服务分类树并选择末级服务项目 */}
        {type === 'pro' && !existingStaffMatch && step === 3 && (
          <div className="staff-card">
            <div className="staff-card__header">
              <div>
                <div className="staff-card__title">服务授权</div>
                <div className="staff-card__sub">从服务分类树中选择该人员可承接的具体服务项目</div>
              </div>
              <span className="staff-text--muted">已选择 {serviceIds.length} 项</span>
            </div>
            <ServiceSelect value={serviceIds} onChange={setServiceIds} disabled={submitting} />
          </div>
        )}
          </div>

          {/* 底部操作：固定展示，不随表单滚动 */}
          <div className="staff-create__actions">
            {existingStaffMatch ? (
              <>
                <Button onClick={() => navigate('/staff')}>取消</Button>
                <Button
                  type="primary"
                  loading={submitting}
                  onClick={() => doCreate(type === 'pro' ? 2 : 1)}
                >
                  添加到本机构
                </Button>
              </>
            ) : type === 'normal' ? (
              <>
                <Button onClick={() => navigate('/staff')}>取消</Button>
                <Button
                  type="primary" loading={submitting}
                  disabled={avatarUploading}
                  onClick={() => doCreate(1)}
                >
                  {avatarUploading ? '头像上传中…' : '保存普通用户'}
                </Button>
              </>
            ) : (
              <>
                {step === 1 ? (
                  <Button onClick={() => navigate('/staff')}>取消</Button>
                ) : (
                  <Button onClick={() => setStep(step - 1)}>上一步</Button>
                )}
                {step < 3 ? (
                  <Button
                    type="primary"
                    /* 头像仍在上传时不允许进入下一步，避免回填地址丢失 */
                    disabled={step === 1 && avatarUploading}
                    onClick={() => {
                      if (step === 1 && !validateBase()) return
                      if (step === 2 && !validateCredential()) return
                      setStep(step + 1)
                    }}
                  >
                    {step === 1 && avatarUploading ? '头像上传中…' : `下一步：${PRO_STEPS[step]}`}
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    loading={submitting}
                    disabled={credentialUploading || !credentialUploadReady || avatarUploading}
                    onClick={() => doCreate(2)}
                  >
                    提交并完成
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </PageContainer>
    </div>
  )
}
