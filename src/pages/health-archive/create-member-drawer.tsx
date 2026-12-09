/** 新增健康档案：通过 POST /api/v1/staff/members 创建实名会员。
 *  底部开关「同步申请接入健康会员」时，建档成功后再单独调用 POST /api/v1/staff/health-accesses，
 *  用 demand_tags（字典多选的 JSON 数组字符串）+ demand_desc（补充说明）提交需求标签；
 *  建档接口不再传 health_intent / apply_health_access。
 *  出生日期选填：不校验与身份证一致，支持按身份证自动带出与「年龄快捷选择」。 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, App, Button, DatePicker, Drawer, Form, Input, Select, Switch } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { healthAccessApi, memberApi } from '@/api'
import { stringifyDemandTags } from '@/api/modules/health-access'
import DemandTagPicker, { validateDemandIntent } from '@/components/DemandTagPicker'
import ArchiveConsentNotice from './consent-notice'
import { getChineseIdCardBirthday, isValidChineseIdCard } from './id-card'

interface CreateMemberFormValues {
  name: string
  gender: number
  /** 出生日期：选填，不要求与身份证一致 */
  birthday?: Dayjs
  phone: string
  id_card: string
  emergency_contact?: string
  emergency_phone?: string
  /** 开启后在建档成功后追加一条健康服务接入申请 */
  apply_health_access?: boolean
  /** 需求标签（字典多选） */
  demand_tags?: string[]
  /** 需求描述：补充说明 */
  demand_desc?: string
  /** 合规告知同意（仅前端校验，接口无对应字段） */
  consent?: boolean
}

interface CreateMemberDrawerProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

/** 年龄快捷选项：老年人群常用年龄段，点一次即可完成生日选择。 */
export const BIRTHDAY_AGE_SHORTCUTS = [50, 60, 65, 70, 75, 80, 85, 90]

/** 按「今天 - 年龄」推算生日（同月同日），用于年龄快捷选择。 */
export function birthdayFromAge(age: number, today: Dayjs = dayjs()): Dayjs {
  return today.subtract(age, 'year').startOf('day')
}

/** 由生日推算年龄；空值或未来日期返回 undefined。 */
export function ageFromBirthday(birthday?: Dayjs | null): number | undefined {
  if (!birthday) return undefined
  const age = dayjs().diff(birthday, 'year')
  return age >= 0 ? age : undefined
}

/** 身份证可解析出出生日期时返回 YYYY-MM-DD，用于自动带出与日期面板默认定位。 */
export function birthdayFromIdCard(idCard?: string): string | undefined {
  if (!idCard) return undefined
  return getChineseIdCardBirthday(idCard)
}

/**
 * 按身份证顺序码（第 17 位）推断性别：奇数为男（1）、偶数为女（2）。
 * 只要满足 18 位基本格式即推断（不强制校验码，证件号可能有误，用户可二次修改）。
 */
export function genderFromIdCard(idCard?: string): 1 | 2 | undefined {
  const normalized = (idCard ?? '').trim().toUpperCase()
  if (!/^\d{17}[\dX]$/.test(normalized)) return undefined
  const sequence = Number(normalized[16])
  if (Number.isNaN(sequence)) return undefined
  return sequence % 2 === 1 ? 1 : 2
}

/** 统一清理输入并只提交建档接口支持的字段（意向字段属于接入接口，不在此提交）。 */
export function toCreateMemberPayload(values: CreateMemberFormValues) {
  return {
    name: values.name.trim(),
    gender: values.gender,
    birthday: values.birthday ? values.birthday.format('YYYY-MM-DD') : undefined,
    phone: values.phone.trim(),
    id_card: values.id_card.trim().toUpperCase(),
    emergency_contact: values.emergency_contact?.trim() || undefined,
    emergency_phone: values.emergency_phone?.trim() || undefined,
  }
}

/** 建档成功后追加的接入申请请求体：需求标签序列化为 JSON 数组字符串，需求描述为补充说明。 */
export function toAccessApplyPayload(memberId: number, values: CreateMemberFormValues) {
  return {
    member_id: memberId,
    source_type: 1,
    demand_tags: stringifyDemandTags(values.demand_tags),
    demand_desc: values.demand_desc?.trim() || undefined,
  }
}

export default function CreateMemberDrawer({ open, onClose, onCreated }: CreateMemberDrawerProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<CreateMemberFormValues>()
  const [submitting, setSubmitting] = useState(false)
  /** 开启「同步申请接入健康会员」后才展示意向填写 */
  const applyHealthAccess = Form.useWatch('apply_health_access', form)
  const idCardValue = Form.useWatch('id_card', form)
  const birthdayValue = Form.useWatch('birthday', form)
  /** 记录上次由身份证自动带出的生日 / 性别；用户手动改过就不再覆盖 */
  const autoFilledBirthday = useRef<string | undefined>(undefined)
  const autoFilledGender = useRef<number | undefined>(undefined)

  const validateIdCard = (_rule: unknown, value?: string) => {
    if (!value) return Promise.resolve()
    if (!isValidChineseIdCard(value)) {
      return Promise.reject(new Error('请输入合法的 18 位身份证号'))
    }
    return Promise.resolve()
  }

  const clearAutoFill = () => {
    autoFilledBirthday.current = undefined
    autoFilledGender.current = undefined
  }

  /**
   * 身份证号输入后自动带出性别与出生日期（证件号可能有误，字段仍可二次修改；
   * 用户改过的字段视为最终值，后续不再被覆盖）。
   */
  useEffect(() => {
    if (!open) return
    const parsedBirthday = birthdayFromIdCard(idCardValue)
    if (parsedBirthday) {
      const current = form.getFieldValue('birthday') as Dayjs | undefined
      const currentText = current?.format('YYYY-MM-DD')
      const untouched = !currentText || currentText === autoFilledBirthday.current
      if (untouched && currentText !== parsedBirthday) {
        form.setFieldValue('birthday', dayjs(parsedBirthday))
        autoFilledBirthday.current = parsedBirthday
      }
    }
    const parsedGender = genderFromIdCard(idCardValue)
    if (parsedGender != null) {
      const currentGender = form.getFieldValue('gender') as number | undefined
      const untouched = currentGender == null || currentGender === autoFilledGender.current
      if (untouched && currentGender !== parsedGender) {
        form.setFieldValue('gender', parsedGender)
        autoFilledGender.current = parsedGender
      }
    }
  }, [idCardValue, open, form])

  /* 日期面板默认定位：优先身份证出生日期，否则 60 年前，避免从今年逐月往回翻 */
  const defaultPickerValue = useMemo(() => {
    const parsed = birthdayFromIdCard(idCardValue)
    return parsed ? dayjs(parsed) : dayjs().subtract(60, 'year')
  }, [idCardValue])

  const birthdayAge = ageFromBirthday(birthdayValue)

  const close = () => {
    if (submitting) return
    clearAutoFill()
    form.resetFields()
    onClose()
  }

  const submit = async (values: CreateMemberFormValues) => {
    setSubmitting(true)
    try {
      const created = await memberApi.createMember(toCreateMemberPayload(values))
      let accessApplied = false
      let accessFailed = false
      if (values.apply_health_access) {
        /* 接入接口才支持需求标签/需求描述，故建档成功后单独提交一次 */
        try {
          await healthAccessApi.createHealthAccess(toAccessApplyPayload(created.id, values))
          accessApplied = true
        } catch {
          accessFailed = true
        }
      }
      if (accessFailed) {
        message.warning(
          `健康档案创建成功（会员 ID：${created.id}），但健康会员接入申请未提交成功，请到「健康会员」列表手动登记`,
        )
      } else if (accessApplied) {
        message.success(`健康档案创建成功，已同步提交健康会员接入申请（会员 ID：${created.id}）`)
      } else {
        message.success(`健康档案创建成功，会员 ID：${created.id}`)
      }
      form.resetFields()
      clearAutoFill()
      onCreated()
    } catch {
      // 建档失败时保留表单，错误提示由拦截器统一处理。
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      title="新增健康档案"
      width={640}
      open={open}
      onClose={close}
      closable={!submitting}
      maskClosable={!submitting}
      destroyOnHidden
      footer={
        <div className="archive-create-drawer__footer">
          <Button onClick={close} disabled={submitting}>取消</Button>
          <Button type="primary" loading={submitting} onClick={() => form.submit()}>
            创建健康档案
          </Button>
        </div>
      }
    >
      <Alert
        type="info"
        showIcon
        title="姓名、手机号和身份证号将用于实名核验；性别与出生日期会按身份证号自动带出，如证件号有误可直接修改。"
        className="archive-create-drawer__notice"
      />
      <Form<CreateMemberFormValues>
        form={form}
        layout="vertical"
        requiredMark
        disabled={submitting}
        scrollToFirstError
        onFinish={submit}
      >
        <div className="archive-create-form__grid">
          <Form.Item
            name="name"
            label="姓名"
            rules={[{ required: true, whitespace: true, message: '请输入会员姓名' }]}
          >
            <Input placeholder="请输入会员真实姓名" maxLength={50} />
          </Form.Item>
          <Form.Item
            name="id_card"
            label="身份证号"
            rules={[
              { required: true, message: '请输入身份证号' },
              { validator: validateIdCard },
            ]}
          >
            <Input placeholder="请输入合法的 18 位身份证号" maxLength={18} />
          </Form.Item>
          <Form.Item
            name="phone"
            label="手机号"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的 11 位手机号' },
            ]}
          >
            <Input placeholder="请输入 11 位手机号" maxLength={11} />
          </Form.Item>
          <Form.Item
            name="gender"
            label="性别"
            rules={[{ required: true, message: '请选择性别' }]}
          >
            <Select
              placeholder="默认按身份证推断，可修改"
              options={[{ value: 1, label: '男' }, { value: 2, label: '女' }]}
            />
          </Form.Item>
          <Form.Item
            name="birthday"
            label="出生日期（选填）"
            className="archive-create-form__wide"
            // extra={(
            //   <div className="archive-create-form__birthday-extra">
            //     <span className="archive-create-form__age-quick">
            //       年龄快捷选择：
            //       {BIRTHDAY_AGE_SHORTCUTS.map((age) => (
            //         <Button
            //           key={age}
            //           type="link"
            //           size="small"
            //           onClick={() => {
            //             autoFilledBirthday.current = undefined
            //             form.setFieldValue('birthday', birthdayFromAge(age))
            //           }}
            //         >
            //           {age} 岁
            //         </Button>
            //       ))}
            //     </span>
            //   </div>
            // )}
          >
            <DatePicker
              className="archive-full-width"
              format="YYYY年M月D日"
              placeholder="选填，可手动选择"
              allowClear
              showToday={false}
              defaultPickerValue={defaultPickerValue}
              disabledDate={(current) => Boolean(current && current.isAfter(dayjs(), 'day'))}
            />
          </Form.Item>
          <Form.Item name="emergency_contact" label="紧急联系人（选填）">
            <Input placeholder="请输入紧急联系人姓名" maxLength={50} />
          </Form.Item>
          <Form.Item
            name="emergency_phone"
            label="紧急联系电话（选填）"
            rules={[{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的 11 位手机号' }]}
          >
            <Input placeholder="请输入紧急联系电话" maxLength={11} />
          </Form.Item>
        </div>

        {/* 可选附加服务：用开关 + 独立卡片承载，与下方合规「同意」勾选区分，避免误点 */}
        <div className="archive-create-form__addon">
          <div className="archive-create-form__addon-head">
            <div className="archive-create-form__addon-text">
              <div className="archive-create-form__addon-title">同步申请接入「健康会员」（可选）</div>
              <div className="archive-create-form__addon-hint">
                开启后提交会先建档，再生成一条健康服务接入申请，由医护管理员分配健管师
              </div>
            </div>
            <Form.Item name="apply_health_access" valuePropName="checked" noStyle>
              <Switch checkedChildren="开" unCheckedChildren="关" />
            </Form.Item>
          </div>
          {applyHealthAccess && (
            <div className="archive-create-form__addon-body">
              <Form.Item
                name="demand_tags"
                label="需求标签（可多选）"
                dependencies={['demand_desc']}
                extra="勾选本次希望提供的健康管理方向；未列出的需求可在下方需求描述中补充"
                rules={[
                  {
                    validator: (_rule, value?: string[]) => {
                      const error = validateDemandIntent({
                        demand_tags: value,
                        demand_desc: form.getFieldValue('demand_desc'),
                      })
                      return error ? Promise.reject(new Error(error)) : Promise.resolve()
                    },
                  },
                ]}
              >
                <DemandTagPicker disabled={submitting} />
              </Form.Item>
              <Form.Item name="demand_desc" label="需求描述" className="archive-create-form__addon-last">
                <Input.TextArea
                  rows={2}
                  maxLength={200}
                  showCount
                  placeholder="补充说明会员的健康服务需求（与上方意向至少填一项）"
                />
              </Form.Item>
            </div>
          )}
        </div>

        {/* 合规告知：必须勾选同意才能建档（接口无同意字段，仅前端阻断） */}
        <div className="archive-create-form__consent-divider">提交前请阅读并确认以下告知</div>
        <ArchiveConsentNotice />
      </Form>
    </Drawer>
  )
}
