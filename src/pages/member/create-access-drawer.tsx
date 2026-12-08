/**
 * 新增健康会员（线下登记）：POST /api/v1/staff/health-accesses
 * 1. 先按手机号 / 身份证号（兼容姓名）筛查会员，拿到 member_id；
 * 2. 再勾选需求标签（需求标签多选，选项来自 demand-tags 字典）并补充需求描述，提交后生成一条待医护管理员处理的接入申请。
 * 说明：建档侧「勾选申请健康会员」在建档成功后调用同一接入接口提交 demand_tags + demand_desc，与本抽屉互为两种接入入口。
 */
import { useState } from 'react'
import { Alert, App, Button, Drawer, Empty, Form, Input, Radio, Select, Spin, Tag } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { healthAccessApi, memberApi } from '@/api'
import type { MemberItem } from '@/api/modules/member'
import type { HealthAccessItem } from '@/api/modules/health-access'
import {
  DEFAULT_MEMBER_RELATION, HEALTH_ACCESS_STATUS_MAP, MEMBER_RELATION_OPTIONS, stringifyDemandTags,
} from '@/api/modules/health-access'
import DemandTagPicker, { validateDemandIntent } from '@/components/DemandTagPicker'
import { maskName, maskPhone } from '@/components/SensitiveText'

interface CreateAccessFormValues {
  relation: number
  /** 需求标签（需求标签），来自字典接口的多选结果 */
  demand_tags?: string[]
  /** 需求描述：补充说明，选填 */
  demand_desc?: string
  remark?: string
}

interface CreateAccessDrawerProps {
  open: boolean
  onClose: () => void
  /** 提交成功：关闭抽屉并刷新列表 */
  onCreated: () => void
}

const PHONE_RE = /^1[3-9]\d{9}$/
const ID_CARD_RE = /^\d{17}[\dXx]$/
/** 筛查结果最多展示条数（接口单页上限内取一页，够线下登记选定） */
const SEARCH_PAGE_SIZE = 20
/** 进行中的接入状态：待处理 / 待健管师确认 */
const ONGOING_STATUS = [1, 3]

export type MemberMatchKind = 'phone' | 'id_card' | 'name' | ''

/** 计算年龄；出生日期缺失或非法时返回 undefined。 */
export function memberAge(birthday?: string): number | undefined {
  if (!birthday) return undefined
  const date = dayjs(birthday)
  if (!date.isValid()) return undefined
  const age = dayjs().diff(date, 'year')
  return age >= 0 ? age : undefined
}

/**
 * 标注筛查关键字与会员的匹配方式，帮助工作人员确认是同一个人。
 * 接口口径为「姓名 / 手机号 / 身份证号三者之一完全相等」，因此一律按精确相等比对；
 * 列表接口未返回 id_card 时无法比对证件号，返回空串交由界面提示人工核对。
 */
export function matchMemberKind(member: MemberItem, keyword: string): MemberMatchKind {
  const value = keyword.trim()
  if (!value) return ''
  if (PHONE_RE.test(value)) {
    return member.phone && member.phone.trim() === value ? 'phone' : ''
  }
  if (ID_CARD_RE.test(value)) {
    const idCard = member.id_card?.trim().toUpperCase()
    return idCard && idCard === value.toUpperCase() ? 'id_card' : ''
  }
  return member.name && member.name.trim() === value ? 'name' : ''
}

/** 命中项排到最前，便于默认查看最可能的那条。 */
export function sortMembersByMatch(members: MemberItem[], keyword: string): MemberItem[] {
  return [...members].sort((a, b) => {
    const hitA = matchMemberKind(a, keyword) ? 0 : 1
    const hitB = matchMemberKind(b, keyword) ? 0 : 1
    return hitA - hitB
  })
}

/** 组装接入申请请求体（source_type=1 线下登记，机构由后端默认取当前机构）。
 *  需求标签走 demand_tags（JSON 数组字符串）+ demand_desc（补充说明），不再使用 health_intent。 */
export function buildAccessCreatePayload(memberId: number, values: CreateAccessFormValues) {
  return {
    member_id: memberId,
    source_type: 1,
    relation: values.relation ?? DEFAULT_MEMBER_RELATION,
    demand_tags: stringifyDemandTags(values.demand_tags),
    demand_desc: values.demand_desc?.trim() || undefined,
    remark: values.remark?.trim() || undefined,
  }
}

const MATCH_TEXT: Record<Exclude<MemberMatchKind, ''>, string> = {
  phone: '手机号匹配',
  id_card: '身份证号匹配',
  name: '姓名匹配',
}

export default function CreateAccessDrawer({ open, onClose, onCreated }: CreateAccessDrawerProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<CreateAccessFormValues>()
  const [keyword, setKeyword] = useState('')
  const [members, setMembers] = useState<MemberItem[]>([])
  const [selected, setSelected] = useState<MemberItem>()
  const [searched, setSearched] = useState(false)
  const [querying, setQuerying] = useState(false)
  const [existing, setExisting] = useState<HealthAccessItem[]>([])
  const [checking, setChecking] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const reset = () => {
    setKeyword('')
    setMembers([])
    setSelected(undefined)
    setSearched(false)
    setExisting([])
    form.resetFields()
  }

  const close = () => {
    if (submitting) return
    reset()
    onClose()
  }

  /** 选中会员后查一次该会员的接入记录，避免对已接入/进行中的会员重复登记而不自知。 */
  const loadExisting = async (memberId: number) => {
    setChecking(true)
    setExisting([])
    try {
      const res = await healthAccessApi.getHealthAccesses({
        page: 1, page_size: 5, member_ids: String(memberId),
      })
      setExisting(res.list ?? [])
    } catch {
      /* 拦截器统一提示；已有记录仅作提示，不阻断登记 */
    } finally {
      setChecking(false)
    }
  }

  const chooseMember = (member?: MemberItem) => {
    setSelected(member)
    if (member) void loadExisting(member.id)
    else setExisting([])
  }

  const onQuery = async () => {
    const value = keyword.trim()
    if (!value) {
      message.warning('请输入完整的姓名、手机号或身份证号')
      return
    }
    setQuerying(true)
    try {
      const res = await memberApi.getMemberList({ page: 1, page_size: SEARCH_PAGE_SIZE, keyword: value })
      const list = sortMembersByMatch(res.list ?? [], value)
      setMembers(list)
      setSearched(true)
      const hit = list.find((item) => matchMemberKind(item, value))
      if (hit) chooseMember(hit)
      else chooseMember(undefined)
      if (!list.length) message.warning('未查询到匹配会员：姓名 / 手机号 / 身份证号需与建档信息完全一致')
    } catch {
      /* 拦截器统一提示 */
    } finally {
      setQuerying(false)
    }
  }

  const submit = async (values: CreateAccessFormValues) => {
    if (!selected) {
      message.warning('请先筛查并选择会员')
      return
    }
    setSubmitting(true)
    try {
      await healthAccessApi.createHealthAccess(buildAccessCreatePayload(selected.id, values))
      message.success(`已提交 ${maskName(selected.name)} 的健康会员接入申请`)
      reset()
      onCreated()
    } catch {
      /* 请求失败保留表单，错误提示由拦截器统一处理 */
    } finally {
      setSubmitting(false)
    }
  }

  const ongoing = existing.filter((item) => ONGOING_STATUS.includes(item.status))
  const joined = existing.find((item) => item.status === 5)
  const activeKeyword = keyword.trim()

  return (
    <Drawer
      title="新增健康会员"
      width={680}
      open={open}
      onClose={close}
      closable={!submitting}
      maskClosable={!submitting}
      destroyOnHidden
      footer={
        <div className="mb-access-drawer__footer">
          <Button onClick={close} disabled={submitting}>取消</Button>
          <Button type="primary" loading={submitting} disabled={!selected} onClick={() => form.submit()}>
            提交接入申请
          </Button>
        </div>
      }
    >
      <Alert
        type="info"
        showIcon
        title="输入会员完整姓名、手机号或身份证号（精确匹配）筛查出 member_id，选定会员后勾选需求标签并补充需求描述，提交即生成待医护管理员处理的接入申请。"
        className="mb-access-drawer__notice"
      />

      <div className="mb-access-drawer__step">1. 筛查会员</div>
      <div className="mb-access-drawer__query">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="完整姓名 / 手机号 / 身份证号"
          value={keyword}
          maxLength={32}
          disabled={submitting}
          onChange={(event) => setKeyword(event.target.value)}
          onPressEnter={onQuery}
        />
        <Button type="primary" onClick={onQuery} loading={querying} disabled={submitting}>
          筛查会员
        </Button>
      </div>
      <div className="mb-access-drawer__hint">
        按姓名 / 手机号 / 身份证号完全相等查询，不支持模糊匹配；请填写完整号码
      </div>

      <Spin spinning={querying || checking} tip="正在查询会员">
        {members.length > 0 ? (
          <Radio.Group
            className="mb-access-drawer__list"
            value={selected?.id}
            onChange={(event) => chooseMember(members.find((item) => item.id === Number(event.target.value)))}
          >
            {members.map((member) => {
              const kind = matchMemberKind(member, activeKeyword)
              const age = memberAge(member.birthday)
              return (
                <Radio key={member.id} value={member.id} className="mb-access-drawer__item">
                  <div className="mb-access-drawer__item-main">
                    <span className="mb-access-drawer__item-name">{maskName(member.name)}</span>
                    <span className="mb-access-drawer__item-meta">
                      {member.gender === 1 ? '男' : member.gender === 2 ? '女' : '性别未知'}
                      {age != null ? ` · ${age}岁` : ''}
                      {member.phone ? ` · ${maskPhone(member.phone)}` : ''}
                    </span>
                    {kind && <Tag color="green">{MATCH_TEXT[kind]}</Tag>}
                  </div>
                </Radio>
              )
            })}
          </Radio.Group>
        ) : (
          <Empty
            className="mb-access-drawer__empty"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={searched ? '未查询到匹配会员：姓名 / 手机号 / 身份证号需与建档信息完全一致' : '输入完整姓名 / 手机号 / 身份证号后点击「筛查会员」'}
          />
        )}
      </Spin>

      {selected && ongoing.length > 0 && (
        <Alert
          type="warning"
          showIcon
          className="mb-access-drawer__existing"
          title={`该会员已有进行中的接入申请（${HEALTH_ACCESS_STATUS_MAP[ongoing[0].status] ?? '处理中'}），提交后将新增一条登记记录。`}
        />
      )}
      {selected && !ongoing.length && joined && (
        <Alert
          type="success"
          showIcon
          className="mb-access-drawer__existing"
          title={`该会员已处于「已接入」状态${joined.apply_code ? `（申请编号 ${joined.apply_code}）` : ''}，本次为新的接入登记。`}
        />
      )}

      <div className="mb-access-drawer__step">2. 接入信息</div>
      {selected && (
        <div className="mb-access-drawer__selected">
          已选择：{maskName(selected.name)}
        </div>
      )}
      {!selected && <div className="mb-access-drawer__hint">请先在上方筛查并选定会员，再填写接入信息。</div>}
      <Form<CreateAccessFormValues>
        form={form}
        layout="vertical"
        requiredMark
        disabled={submitting || !selected}
        initialValues={{ relation: DEFAULT_MEMBER_RELATION }}
        onFinish={submit}
      >
        <Form.Item name="relation" label="申请人与会员关系">
          <Select placeholder="请选择关系" options={MEMBER_RELATION_OPTIONS} />
        </Form.Item>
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
          <DemandTagPicker disabled={submitting || !selected} />
        </Form.Item>
        <Form.Item name="demand_desc" label="需求描述">
          <Input.TextArea
            rows={3}
            maxLength={500}
            showCount
            placeholder="补充说明会员的健康服务需求（选填，与上方意向至少填一项）"
          />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} maxLength={200} showCount />
        </Form.Item>
      </Form>
    </Drawer>
  )
}
