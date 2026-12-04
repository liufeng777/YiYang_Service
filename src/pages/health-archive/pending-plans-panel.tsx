/**
 * 待审核健康方案
 * 后端未提供跨会员的方案列表接口，这里复用工作台 overview 的方案分组
 * （workbench.plans：按登录角色返回待初审 / 待复核分组），
 * 点击「去审核」进入对应会员健康档案的「健康方案」页完成审核。
 */
import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Card, Empty, Table } from 'antd'
import { useNavigate } from 'react-router-dom'
import Tag from '@/components/StatusTag'
import SensitiveText from '@/components/SensitiveText'
import { workbenchApi } from '@/api'
import type { WorkbenchPlanGroup, WorkbenchPlanItem } from '@/api/modules/workbench'

/** 审核环节：1-待健管师初审；2-待医生复核。 */
const AUDIT_STATUS_TEXT: Record<number, string> = {
  1: '待健管师初审',
  2: '待医生复核',
}

function planText(row: WorkbenchPlanItem) {
  return row.plan_name || row.title || row.health_intent || '健康方案'
}

export default function PendingPlansPanel() {
  const navigate = useNavigate()
  const [group, setGroup] = useState<WorkbenchPlanGroup>()
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const overview = await workbenchApi.getOverview()
      setGroup(overview.workbench?.plans)
    } catch {
      setGroup(undefined)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const items = group?.items ?? []
  const auditStatus = group?.audit_status ?? 1

  return (
    <Card variant="borderless" className="list-card table-fill">
      <Alert
        type="info"
        showIcon
        className="archive-plan-review-alert"
        message={`当前待审核方案 ${group?.count ?? 0} 条`}
        description="审核在会员健康档案的「健康方案」页完成；点击「去审核」进入对应会员的方案列表后提交审核结论。"
      />
      <Table<WorkbenchPlanItem>
        rowKey={(row, index) => String(row.plan_id ?? row.id ?? index)}
        size="small"
        loading={loading}
        dataSource={items}
        pagination={false}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无待审核方案" /> }}
        scroll={{ x: 720 }}
        columns={[
          {
            title: '健康会员',
            key: 'member',
            width: 160,
            render: (_: unknown, row: WorkbenchPlanItem) => (
              <SensitiveText allowReveal={false} type="name" value={row.member_name} />
            ),
          },
          {
            title: '方案',
            key: 'plan',
            render: (_: unknown, row: WorkbenchPlanItem) => (
              <div className="archive-primary-cell">
                <strong>{planText(row)}</strong>
                <span>{row.health_intent || '健康管理意向未填写'}</span>
              </div>
            ),
          },
          {
            title: '审核环节',
            key: 'audit_status',
            width: 150,
            render: () => <Tag color="orange">{AUDIT_STATUS_TEXT[auditStatus] ?? '待审核'}</Tag>,
          },
          {
            title: '操作',
            key: 'action',
            width: 110,
            render: (_: unknown, row: WorkbenchPlanItem) => (
              <Button
                size="small"
                type="primary"
                disabled={!row.member_id}
                onClick={() => navigate(`/health-record/${row.member_id}?tab=plans`)}
              >
                去审核
              </Button>
            ),
          },
        ]}
      />
    </Card>
  )
}
