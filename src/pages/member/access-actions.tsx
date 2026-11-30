/**
 * 健康服务接入操作：分配、确认、跟进、拒绝与转派。
 */
import { useState } from 'react'
import { App, Button, Card, Form, Input, InputNumber, Modal, Select, Space } from 'antd'
import { healthAccessApi, staffApi } from '@/api'
import type { HealthAccessItem } from '@/api/modules/health-access'
import type { StaffItem } from '@/api/modules/staff'

type ActionType = 'assign' | 'confirm' | 'followup' | 'reject' | 'transfer'

interface AccessActionsProps {
  detail: HealthAccessItem
  onSuccess: () => void
}

const ACTION_TITLES: Record<ActionType, string> = {
  assign: '分配健管师',
  confirm: '确认接入',
  followup: '添加跟进',
  reject: '拒绝接入',
  transfer: '转派机构',
}

export default function AccessActions({ detail, onSuccess }: AccessActionsProps) {
  const { message } = App.useApp()
  const [actionForm] = Form.useForm()
  const [action, setAction] = useState<ActionType>()
  const [acting, setActing] = useState(false)
  const [staffs, setStaffs] = useState<StaffItem[]>([])
  const [staffLoading, setStaffLoading] = useState(false)

  const loadStaffs = async () => {
    setStaffLoading(true)
    try {
      const res = await staffApi.getStaffList({ page: 1, page_size: 100 })
      setStaffs(res.list ?? [])
    } catch { /* 拦截器统一提示 */ } finally { setStaffLoading(false) }
  }

  const openAction = (type: ActionType) => {
    setAction(type)
    if (type === 'assign' && staffs.length === 0 && !staffLoading) void loadStaffs()
  }

  const submit = async () => {
    if (!action) return
    let values
    try {
      values = await actionForm.validateFields()
    } catch {
      return
    }

    setActing(true)
    try {
      const id = detail.id
      if (action === 'assign') await healthAccessApi.assignHealthAccess(id, { staff_id: values.staff_id })
      if (action === 'confirm') await healthAccessApi.confirmHealthAccess(id, { relation: values.relation })
      if (action === 'followup') await healthAccessApi.followupHealthAccess(id, { content: values.content.trim() })
      if (action === 'reject') await healthAccessApi.rejectHealthAccess(id, { reason: values.reason?.trim() || undefined })
      if (action === 'transfer') await healthAccessApi.transferHealthAccess(id, {
        institution_id: values.institution_id,
        reason: values.reason?.trim() || undefined,
      })
      message.success(`${ACTION_TITLES[action]}成功`)
      setAction(undefined)
      onSuccess()
    } catch { /* 拦截器统一提示 */ } finally { setActing(false) }
  }

  return (
    <>
      <Card variant="borderless" className="mb-card" title="接入操作">
        <Space wrap>
          <Button onClick={() => openAction('assign')}>分配健管师</Button>
          <Button onClick={() => openAction('followup')}>添加跟进</Button>
          <Button onClick={() => openAction('transfer')}>转派机构</Button>
          <Button onClick={() => openAction('confirm')}>确认接入</Button>
          <Button danger onClick={() => openAction('reject')}>拒绝接入</Button>
        </Space>
      </Card>

      <Modal
        title={action ? ACTION_TITLES[action] : ''}
        open={action != null}
        onCancel={() => setAction(undefined)}
        onOk={() => void submit()}
        confirmLoading={acting}
        cancelButtonProps={{ disabled: acting }}
        okButtonProps={{ danger: action === 'reject' }}
        closable={!acting}
        maskClosable={!acting}
        destroyOnHidden
      >
        {action && (
          <Form
            form={actionForm}
            layout="vertical"
            preserve={false}
            initialValues={{
              relation: detail.relation || 1,
              staff_id: detail.staff_id || undefined,
              institution_id: detail.institution_id || undefined,
            }}
          >
            {action === 'assign' && (
              <Form.Item name="staff_id" label="目标健管师" rules={[{ required: true, message: '请选择健管师' }]}>
                <Select
                  showSearch
                  optionFilterProp="label"
                  loading={staffLoading}
                  placeholder="请选择健管师"
                  options={staffs.map((staff) => ({
                    value: staff.id,
                    label: `${staff.name} · ${staff.position_name || staff.position_code || staff.id}`,
                  }))}
                />
              </Form.Item>
            )}
            {action === 'confirm' && (
              <Form.Item name="relation" label="关系类型">
                <InputNumber min={1} precision={0} placeholder="请输入关系类型" />
              </Form.Item>
            )}
            {action === 'followup' && (
              <Form.Item
                name="content"
                label="跟进内容"
                rules={[{ required: true, whitespace: true, message: '请输入跟进内容' }]}
              >
                <Input.TextArea rows={4} maxLength={1000} showCount placeholder="请输入本次跟进内容" />
              </Form.Item>
            )}
            {(action === 'reject' || action === 'transfer') && (
              <Form.Item name="reason" label={action === 'reject' ? '拒绝原因' : '转派原因'}>
                <Input.TextArea rows={3} maxLength={500} showCount />
              </Form.Item>
            )}
            {action === 'transfer' && (
              <Form.Item
                name="institution_id"
                label="目标机构 ID"
                rules={[{ required: true, message: '请输入目标机构 ID' }]}
              >
                <InputNumber min={1} precision={0} placeholder="请输入目标机构 ID" />
              </Form.Item>
            )}
          </Form>
        )}
      </Modal>
    </>
  )
}
