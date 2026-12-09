/** 健康方案结构化创建与审核期编辑。 */
import { useEffect, useMemo, useState } from 'react'
import {
  Alert, App, Button, Card, Checkbox, DatePicker, Empty, Form, Input, InputNumber,
  Select, Space, Spin,
} from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { planApi } from '@/api'
import FormDrawer from '@/components/FormDrawer'
import {
  interventionFromDict,
  type HealthPlan, type HealthPlanDraft, type HealthPlanGoal, type HealthPlanIntervention,
  type InterventionDictItem,
} from '@/api/modules/plan'
import {
  detailParts, GOAL_CATEGORY_OPTIONS, PLAN_TYPE_META, planTitle,
} from './plan-shared'

interface EditorValues {
  plan_type: number
  health_intent?: string
  duration_days: number
  start_date?: Dayjs
  end_date?: Dayjs
  goals: HealthPlanGoal[]
  interventions: HealthPlanIntervention[]
}

/** 新目标：编码/排序/状态由后端数据表预留，表单只维护分类、名称与依据。 */
const newGoal = (): HealthPlanGoal => ({
  category: 1, goal_label: '', goal_basis: '',
})

function dateValue(value?: number) {
  return value && value > 0 ? dayjs(value * 1000) : undefined
}

/**
 * 依据字典勾选结果同步干预列表：
 * 只对「当前分类字典里的干预项」按勾选增删，其他分类或历史方案带入的干预项原样保留。
 */
export function syncInterventionsWithDict(
  current: HealthPlanIntervention[],
  dictItems: InterventionDictItem[],
  checked: string[],
): HealthPlanIntervention[] {
  const visible = new Set(dictItems.map((item) => item.interv_code))
  const kept = current.filter((item) => {
    const code = item.interv_code
    if (!code || !visible.has(code)) return true
    return checked.includes(code)
  })
  const existing = new Set(kept.map((item) => item.interv_code).filter(Boolean))
  const added = dictItems
    .filter((item) => checked.includes(item.interv_code) && !existing.has(item.interv_code))
    .map(interventionFromDict)
  return [...kept, ...added]
}

export default function PlanEditor({ memberId, open, plan, draft, onClose, onSaved }: {
  memberId: string
  open: boolean
  plan?: HealthPlan
  draft?: HealthPlanDraft
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const { message } = App.useApp()
  const [form] = Form.useForm<EditorValues>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  /** 干预项字典：按目标分类筛选后勾选 */
  const [dictCategory, setDictCategory] = useState<number>(1)
  const [dictItems, setDictItems] = useState<InterventionDictItem[]>([])
  const [dictLoading, setDictLoading] = useState(false)
  const interventionsValue = Form.useWatch('interventions', form) as HealthPlanIntervention[] | undefined
  const selectedCodes = useMemo(
    () => (interventionsValue ?? [])
      .map((item) => item.interv_code)
      .filter((code): code is string => Boolean(code)),
    [interventionsValue],
  )

  /* 按目标分类加载启用的干预项字典 */
  useEffect(() => {
    if (!open) return
    let active = true
    setDictLoading(true)
    planApi.getInterventionDicts({ page: 1, page_size: 100, category: dictCategory, status: 1 })
      .then((res) => { if (active) setDictItems(res.list ?? []) })
      .catch(() => { if (active) setDictItems([]) })
      .finally(() => { if (active) setDictLoading(false) })
    return () => { active = false }
  }, [open, dictCategory])

  useEffect(() => {
    if (!open) return
    let active = true
    form.resetFields()
    const applyCategory = (goals?: HealthPlanGoal[]) => {
      const first = goals?.find((goal) => goal.category)?.category
      if (first) setDictCategory(first)
    }
    const fillDraft = (value?: HealthPlanDraft) => {
      form.setFieldsValue({
        plan_type: value?.plan_type || 1,
        health_intent: value?.health_intent || '',
        duration_days: value?.duration_days || 90,
        goals: value?.goals?.length ? value.goals : [newGoal()],
        interventions: value?.interventions ?? [],
      })
      applyCategory(value?.goals)
    }
    if (!plan) {
      fillDraft(draft)
      return () => { active = false }
    }
    setLoading(true)
    planApi.getHealthPlanDetail(plan.id)
      .then((result) => {
        if (!active) return
        const parts = detailParts(result)
        form.setFieldsValue({
          plan_type: parts.plan.plan_type || 1,
          health_intent: parts.plan.health_intent || '',
          duration_days: parts.plan.duration_days || 90,
          start_date: dateValue(parts.plan.start_date),
          end_date: dateValue(parts.plan.end_date),
          goals: parts.goals.length ? parts.goals : [newGoal()],
          interventions: parts.interventions,
        })
        applyCategory(parts.goals)
      })
      .catch(() => { if (active) onClose() })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [open, plan?.id, draft, form, onClose])

  /**
   * 勾选/取消字典项：当前分类下按勾选同步干预列表，
   * 其他分类或历史方案带入的干预项保持不动（避免误删）。
   */
  const toggleDictItems = (checked: string[]) => {
    const current = (form.getFieldValue('interventions') as HealthPlanIntervention[] | undefined) ?? []
    form.setFieldValue('interventions', syncInterventionsWithDict(current, dictItems, checked))
  }

  const save = async () => {
    const values = await form.validateFields()
    if (values.goals.length > 5) {
      message.warning('每个方案最多设置 5 个健康目标')
      return
    }
    setSaving(true)
    /* 表单只维护常用字段；字典带入的 field_type/field_unit/metric_code/option_json
       以及历史数据里的 status/sort_order 仍保存在表单 store 中，按索引合并回提交 */
    const storedGoals = (form.getFieldValue('goals') as HealthPlanGoal[] | undefined) ?? []
    const storedInterventions = (form.getFieldValue('interventions') as HealthPlanIntervention[] | undefined) ?? []
    const payload = {
      plan_type: values.plan_type,
      health_intent: values.health_intent || undefined,
      duration_days: values.duration_days,
      start_date: values.start_date?.startOf('day').unix(),
      end_date: values.end_date?.endOf('day').unix(),
      goals: values.goals.map((goal, index) => ({ ...(storedGoals[index] ?? {}), ...goal })),
      interventions: values.interventions.map((item, index) => ({
        ...(storedInterventions[index] ?? {}),
        ...item,
        checkin_freq_value: item.checkin_freq_type === 2 ? item.checkin_freq_value : 1,
      })),
    }
    try {
      if (plan) await planApi.updateHealthPlan(plan.id, payload)
      else await planApi.createHealthPlan(memberId, payload)
      message.success(plan ? '方案内容已保存，审批进度保持不变' : '健康方案草稿已创建')
      form.resetFields()
      await onSaved()
      onClose()
    } catch { /* 保留输入 */ } finally { setSaving(false) }
  }

  return (
    <FormDrawer
      title={plan ? `编辑健康方案 · ${planTitle(plan)}` : draft ? '编辑 AI 方案草稿' : '新建健康方案'}
      open={open} onClose={onClose} onSubmit={save} confirmLoading={saving} width={1040}
    >
      <Spin spinning={loading}>
        <Alert
          type="info" showIcon className="plan-editor-alert"
          message={plan ? '审核期编辑只更新内容，不改变当前审批进度。' : '方案内容仅由健康目标与干预措施组成，保存后生成一条草稿方案。'}
        />
        <Form form={form} layout="vertical" requiredMark="optional">
          <Card size="small" title="基本信息" className="plan-editor-section">
            <div className="plan-form-grid">
              <Form.Item name="plan_type" label="方案类型" rules={[{ required: true, message: '请选择方案类型' }]}>
                <Select options={Object.entries(PLAN_TYPE_META).map(([value, label]) => ({ value: Number(value), label }))} />
              </Form.Item>
              <Form.Item name="duration_days" label="执行周期（天）" rules={[{ required: true, message: '请输入执行周期' }]}><InputNumber min={1} precision={0} className="archive-full-width" /></Form.Item>
              <Form.Item name="start_date" label="开始日期"><DatePicker className="archive-full-width" /></Form.Item>
              <Form.Item name="end_date" label="结束日期" dependencies={['start_date']} rules={[{ validator: (_, value: Dayjs | undefined) => {
                const start = form.getFieldValue('start_date') as Dayjs | undefined
                return value && start && value.isBefore(start, 'day') ? Promise.reject(new Error('结束日期不能早于开始日期')) : Promise.resolve()
              } }]}><DatePicker className="archive-full-width" /></Form.Item>
              <Form.Item name="health_intent" label="健康管理意向" className="plan-field-wide"><Input.TextArea rows={2} placeholder="记录会员的健康管理意向快照" /></Form.Item>
            </div>
          </Card>

          <Form.List
            name="goals"
            rules={[{ validator: async (_, value: HealthPlanGoal[]) => {
              if ((value?.length ?? 0) > 5) throw new Error('每个方案最多设置 5 个健康目标')
            } }]}
          >
            {(fields, { add, remove }, { errors }) => (
              <Card
                size="small" title={`健康目标（${fields.length}/5）`} className="plan-editor-section"
                extra={<Button size="small" icon={<PlusOutlined />} disabled={fields.length >= 5} onClick={() => add(newGoal())}>添加目标</Button>}
              >
                {fields.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无健康目标" />}
                {fields.map((field, index) => (
                  <div className="plan-editor-item" key={field.key}>
                    <div className="plan-editor-item__heading"><strong>目标 {index + 1}</strong><Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} /></div>
                    <Form.Item name={[field.name, 'id']} hidden><Input /></Form.Item>
                    <div className="plan-form-grid">
                      <Form.Item name={[field.name, 'category']} label="目标类别" rules={[{ required: true, message: '请选择目标类别' }]}>
                        <Select
                          options={GOAL_CATEGORY_OPTIONS}
                          placeholder="请选择目标类别"
                          onChange={(value: number) => setDictCategory(value)}
                        />
                      </Form.Item>
                      <Form.Item name={[field.name, 'goal_label']} label="目标名称" rules={[{ required: true, whitespace: true, message: '请输入目标名称' }]}><Input /></Form.Item>
                      <Form.Item name={[field.name, 'goal_basis']} label="目标依据" className="plan-field-wide"><Input.TextArea rows={2} placeholder="记录档案异常、就诊记录等目标来源和依据" /></Form.Item>
                    </div>
                  </div>
                ))}
                <Form.ErrorList errors={errors} />
              </Card>
            )}
          </Form.List>

          <Card size="small" title={`干预措施（${(interventionsValue ?? []).length}）`} className="plan-editor-section">
            {/* 干预项从字典勾选：先按目标分类筛选，每个分类下挂若干干预项 */}
            <div className="plan-interv-picker">
              <div className="plan-interv-picker__head">
                <span className="plan-interv-picker__label">按目标分类筛选干预项</span>
                <Select
                  className="plan-interv-picker__category"
                  value={dictCategory}
                  options={GOAL_CATEGORY_OPTIONS}
                  onChange={(value: number) => setDictCategory(value)}
                />
              </div>
              <Spin spinning={dictLoading}>
                {dictItems.length ? (
                  <Checkbox.Group
                    className="plan-interv-picker__options"
                    value={selectedCodes}
                    onChange={(checked) => toggleDictItems((checked as (string | number)[]).map(String))}
                    options={dictItems.map((item) => ({ value: item.interv_code, label: item.interv_name }))}
                  />
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={dictLoading ? '正在加载干预项' : '该目标分类下暂无启用的干预项'}
                  />
                )}
              </Spin>
              <div className="plan-interv-picker__hint">
                勾选项自动带入编码、打卡字段类型与单位等字典配置，无需再手工填写；取消勾选即从方案中移除。
              </div>
            </div>

            <Form.List name="interventions">
              {(fields, { remove }) => (
                <>
                  {fields.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="请在上方勾选干预项" />}
                  {fields.map((field, index) => {
                    const current = (interventionsValue ?? [])[field.name] ?? {}
                    const frequencyType = current.checkin_freq_type ?? 1
                    return (
                      <div className="plan-editor-item" key={field.key}>
                        <div className="plan-editor-item__heading">
                          <strong>{current.interv_name || current.interv_code || `干预 ${index + 1}`}</strong>
                          <Space size="small">
                            {current.interv_code && (
                              <span className="plan-interv-picker__code">{current.interv_code}</span>
                            )}
                            <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} />
                          </Space>
                        </div>
                        <Form.Item name={[field.name, 'id']} hidden><Input /></Form.Item>
                        <div className="plan-form-grid">
                          <Form.Item name={[field.name, 'checkin_freq_type']} label="打卡频次" rules={[{ required: true, message: '请选择打卡频次' }]}>
                            <Select
                              options={[{ value: 1, label: '每日 1 次' }, { value: 2, label: '每周 N 次' }]}
                              onChange={(value: 1 | 2) => {
                                if (value === 1) form.setFieldValue(['interventions', field.name, 'checkin_freq_value'], 1)
                              }}
                            />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'checkin_freq_value']}
                            label={frequencyType === 2 ? '每周次数' : '每日次数'}
                            rules={[{ required: true, message: '请填写次数' }]}
                          >
                            <InputNumber min={1} precision={0} disabled={frequencyType !== 2} className="archive-full-width" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'action_desc']} label="干预说明" className="plan-field-wide">
                            <Input.TextArea rows={2} placeholder="说明会员需要执行的具体行动" />
                          </Form.Item>
                          <Form.Item name={[field.name, 'interv_basis']} label="干预依据" className="plan-field-wide">
                            <Input.TextArea rows={2} placeholder="记录干预来源和健康依据" />
                          </Form.Item>
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </Form.List>
          </Card>
        </Form>
      </Spin>
    </FormDrawer>
  )
}
