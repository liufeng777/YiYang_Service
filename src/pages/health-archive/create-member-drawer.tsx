/** 新增健康档案：通过 POST /api/v1/staff/members 创建实名会员。 */
import { useState } from 'react'
import { Alert, App, Button, DatePicker, Drawer, Form, Input, Select } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { memberApi } from '@/api'
import { isIdCardBirthdayMatched, isValidChineseIdCard } from './id-card'

interface CreateMemberFormValues {
  name: string
  gender: number
  birthday: Dayjs
  phone: string
  id_card: string
  emergency_contact?: string
  emergency_phone?: string
}

interface CreateMemberDrawerProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

/** 统一清理输入并只提交接口支持的字段。 */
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

export default function CreateMemberDrawer({ open, onClose, onCreated }: CreateMemberDrawerProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<CreateMemberFormValues>()
  const [submitting, setSubmitting] = useState(false)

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
      message.success(`健康档案创建成功，会员 ID：${created.id}`)
      form.resetFields()
      onCreated()
    } catch {
      // 请求失败时保留表单，错误提示由拦截器统一处理。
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
      </Form>
    </Drawer>
  )
}
