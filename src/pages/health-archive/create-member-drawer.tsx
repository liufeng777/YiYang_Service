/** 新增健康档案：通过 POST /api/v1/staff/members 创建实名会员。
 *  底部勾选「申请健康会员」时，建档成功后再单独调用 POST /api/v1/staff/health-accesses，
 *  用 demand_tags（字典多选的 JSON 数组字符串）+ demand_desc（补充说明）提交需求标签；
 *  建档接口不再传 health_intent / apply_health_access。 */
import { useState } from 'react'
import { Alert, App, Button, Checkbox, DatePicker, Drawer, Form, Input, Select } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { healthAccessApi, memberApi } from '@/api'
import { stringifyDemandTags } from '@/api/modules/health-access'
import DemandTagPicker, { validateDemandIntent } from '@/components/DemandTagPicker'
import ArchiveConsentNotice from './consent-notice'
import { isIdCardBirthdayMatched, isValidChineseIdCard } from './id-card'

interface CreateMemberFormValues {
  name: string
  gender: number
  birthday: Dayjs
  phone: string
  id_card: string
  emergency_contact?: string
  emergency_phone?: string
  /** 勾选后在建档成功后追加一条健康服务接入申请 */
  apply_health_access?: boolean
  /** 需求标签（需求标签，字典多选） */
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

/** 统一清理输入并只提交建档接口支持的字段（意向字段属于接入接口，不在此提交）。 */
export function toCreateMemberPayload(values: CreateMemberFormValues) {
  return {
    name: values.name.trim(),
    gender: values.gender,
    birthday: values.birthday.format('YYYY-MM-DD'),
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
  /** 勾选「申请健康会员」后才要求填写管理意向 */
  const applyHealthAccess = Form.useWatch('apply_health_access', form)

  const validateIdCard = (_rule: unknown, value?: string) => {
    if (!value) return Promise.resolve()
    if (!isValidChineseIdCard(value)) {
      return Promise.reject(new Error('请输入合法的 18 位身份证号'))
    }
    const birthday = form.getFieldValue('birthday')
    if (birthday && !isIdCardBirthdayMatched(value, birthday)) {
      return Promise.reject(new Error('身份证号中的出生日期与所选出生日期不一致'))
    }
    return Promise.resolve()
  }

  const validateBirthday = (_rule: unknown, value?: Dayjs) => {
    if (!value) return Promise.resolve()
    if (value.isAfter(dayjs(), 'day')) {
      return Promise.reject(new Error('出生日期不能晚于今天'))
    }
    const idCard = form.getFieldValue('id_card')
    if (idCard && isValidChineseIdCard(idCard) && !isIdCardBirthdayMatched(idCard, value)) {
      return Promise.reject(new Error('出生日期与身份证号中的出生日期不一致'))
    }
    return Promise.resolve()
  }

  const close = () => {
    if (submitting) return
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
        title="姓名、手机号和身份证号将用于实名核验，请确认与本人有效证件一致。"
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
            name="gender"
            label="性别"
            rules={[{ required: true, message: '请选择性别' }]}
          >
            <Select
              placeholder="请选择性别"
              options={[{ value: 1, label: '男' }, { value: 2, label: '女' }]}
            />
          </Form.Item>
          <Form.Item
            name="birthday"
            label="出生日期"
            dependencies={['id_card']}
            rules={[
              { required: true, message: '请选择出生日期' },
              { validator: validateBirthday },
            ]}
          >
            <DatePicker
              className="archive-full-width"
              placeholder="请选择出生日期，须与身份证一致"
              disabledDate={(current) => Boolean(current && current.isAfter(dayjs(), 'day'))}
            />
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
            name="id_card"
            label="身份证号"
            className="archive-create-form__wide"
            dependencies={['birthday']}
            rules={[
              { required: true, message: '请输入身份证号' },
              { validator: validateIdCard },
            ]}
          >
            <Input placeholder="请输入合法的 18 位身份证号" maxLength={18} />
          </Form.Item>
          <Form.Item name="emergency_contact" label="紧急联系人">
            <Input placeholder="请输入紧急联系人姓名（选填）" maxLength={50} />
          </Form.Item>
          <Form.Item
            name="emergency_phone"
            label="紧急联系电话"
            rules={[{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的 11 位手机号' }]}
          >
            <Input placeholder="请输入紧急联系电话（选填）" maxLength={11} />
          </Form.Item>
        </div>

        {/* 建档后追加健康服务接入申请：意向走需求标签（字典多选）+ 需求描述，不再使用 health_intent */}
        <div className="archive-create-form__apply">
          <Form.Item name="apply_health_access" valuePropName="checked">
            <Checkbox>同时申请接入「健康会员」，交由医护管理员分配健管师</Checkbox>
          </Form.Item>
          <div className="archive-create-form__apply-hint">
            勾选后提交将先创建档案，再生成一条健康服务接入申请，可在「健康会员」列表查看接入状态。
          </div>
          {applyHealthAccess && (
            <>
              <Form.Item
                name="demand_tags"
                label="需求标签（可多选）"
                className="archive-create-form__apply-intent"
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
              <Form.Item name="demand_desc" label="需求描述">
                <Input.TextArea
                  rows={2}
                  maxLength={200}
                  showCount
                  placeholder="补充说明会员的健康服务需求（与上方意向至少填一项）"
                />
              </Form.Item>
            </>
          )}
        </div>

        {/* 合规告知：必须勾选同意才能建档（接口无同意字段，仅前端阻断） */}
        <ArchiveConsentNotice />
      </Form>
    </Drawer>
  )
}
