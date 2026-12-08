/**
 * 健康服务接入操作：分配、确认、跟进、拒绝与转派。
 * 按钮按接入状态展示，与接口的状态流转保持一致：
 * 1 待处理 → 分配健管师 / 转派 / 拒绝；3 待健管师确认 → 确认接入 / 转派 / 拒绝；
 * 5 已接入 → 仅可跟进；2 管理拒绝、4 健管师拒绝为终态，不再提供操作。
 */
import { useState } from 'react'
import { App, Button, Card, Form, Input, InputNumber, Modal, Select, Space, Typography } from 'antd'
import { healthAccessApi, staffApi } from '@/api'
import type { HealthAccessItem } from '@/api/modules/health-access'
import { DEFAULT_MEMBER_RELATION, MEMBER_RELATION_OPTIONS } from '@/api/modules/health-access'
import type { StaffItem } from '@/api/modules/staff'

type ActionType = 'assign' | 'confirm' | 'followup' | 'reject' | 'transfer'

interface AccessActionsProps {
  detail: HealthAccessItem
  onSuccess: () => void
}

const ACTION_TITLES: Record<ActionType, string> = {
  assign: '分配健管师',
  confirm: '确认接入',
  followup: '添加随访',
  reject: '拒绝接入',
  transfer: '转派机构',
}

/** 接入状态（health_access.status）。 */
const ACCESS_STATUS = {
  PENDING: 1,
  MANAGER_REJECTED: 2,
  WAIT_CONFIRM: 3,
  MANAGER_CONFIRM_REJECTED: 4,
  JOINED: 5,
} as const

export default function AccessActions({ detail, onSuccess }: AccessActionsProps) {
  const { message } = App.useApp()
  const [actionForm] = Form.useForm()
  const [action, setAction] = useState<ActionType>()
  const [acting, setActing] = useState(false)
  const [staffs, setStaffs] = useState<StaffItem[]>([])
  const [staffLoading, setStaffLoading] = useState(false)

  const status = detail.status
  /** 待处理：可分配、转派、拒绝；待健管师确认：可确认、转派、拒绝；已接入：仅跟进。 */
  const canAssign = status === ACCESS_STATUS.PENDING
  const canConfirm = status === ACCESS_STATUS.WAIT_CONFIRM
  const canReject = status === ACCESS_STATUS.PENDING || status === ACCESS_STATUS.WAIT_CONFIRM
  const canTransfer = status === ACCESS_STATUS.PENDING || status === ACCESS_STATUS.WAIT_CONFIRM
  const canFollowup = canReject || status === ACCESS_STATUS.JOINED
  const isFinalRejected = status === ACCESS_STATUS.MANAGER_REJECTED
    || status === ACCESS_STATUS.MANAGER_CONFIRM_REJECTED
  const hasAction = canAssign || canConfirm || canReject || canTransfer || canFollowup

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
      <Card variant="borderless" className="mb-card" title="接入操作" extra={hasAction ? (
          <Space wrap>
            {canFollowup && <Button onClick={() => openAction('followup')}>添加随访</Button>}
            {canAssign && <Button onClick={() => openAction('assign')}>分配健管师</Button>}
            {canConfirm && (
              <Button type="primary" onClick={() => openAction('confirm')}>确认接入</Button>
            )}
            {canTransfer && <Button onClick={() => openAction('transfer')}>转派机构</Button>}
            {canReject && <Button danger onClick={() => openAction('reject')}>拒绝接入</Button>}
          </Space>
        ) : (
          <Typography.Text type="secondary">
            {isFinalRejected ? '该接入申请已拒绝，无需继续操作。' : '当前状态无可执行的接入操作。'}
          </Typography.Text>
        )}>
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
              relation: detail.relation || DEFAULT_MEMBER_RELATION,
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
              <Form.Item name="relation" label="申请人与会员关系">
                <Select
                  placeholder="请选择关系"
                  options={MEMBER_RELATION_OPTIONS}
                />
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
