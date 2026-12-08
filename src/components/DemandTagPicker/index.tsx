/**
 * 需求标签（需求标签）多选控件。
 * 选项来源：GET /v1/staff/health-accesses/demand-tags（配置在 system_settings.health_access_demand_tags）。
 * 受控组件，配合 Form.Item 使用；提交时用 stringifyDemandTags 序列化为 JSON 数组字符串写入 demand_tags。
 */
import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Checkbox, Spin } from 'antd'
import { healthAccessApi } from '@/api'
import { parseDemandTags } from '@/api/modules/health-access'
import './index.less'

/** 字典在单次会话内复用：成功结果缓存，失败不缓存以便重试。 */
let cachedTags: string[] | null = null

/**
 * 需求标签校验：至少勾选一个标签，或填写需求描述。
 * 字典为空/加载失败时用户仍可只填需求描述提交，因此不在「标签」上做 required。
 */
export function validateDemandIntent(
  values: { demand_tags?: string[]; demand_desc?: string },
): string | undefined {
  const tags = (values.demand_tags ?? []).filter(Boolean)
  const desc = values.demand_desc?.trim()
  if (tags.length || desc) return undefined
  return '请至少勾选一项需求标签，或填写需求描述'
}

interface DemandTagPickerProps {
  value?: string[]
  onChange?: (value: string[]) => void
  disabled?: boolean
}

export default function DemandTagPicker({ value = [], onChange, disabled }: DemandTagPickerProps) {
  const [tags, setTags] = useState<string[]>(cachedTags ?? [])
  const [loading, setLoading] = useState(cachedTags == null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const res = await healthAccessApi.getHealthAccessDemandTags()
      const list = parseDemandTags(res)
      cachedTags = list
      setTags(list)
    } catch {
      /* 拦截器已提示，这里只标记失败态，允许用户重试或改用需求描述 */
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (cachedTags) return
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="demand-tag-picker__loading">
        <Spin size="small" />
        <span>正在加载可选意向…</span>
      </div>
    )
  }

  if (!tags.length) {
    return (
      <div className="demand-tag-picker__empty">
        <Alert
          type={failed ? 'warning' : 'info'}
          showIcon
          title={failed
            ? '需求标签加载失败，可直接在需求描述中补充说明'
            : '暂无可选的需求标签，可直接在需求描述中补充说明'}
        />
        {failed && <Button size="small" onClick={() => void load()}>重新加载</Button>}
      </div>
    )
  }

  return (
    <Checkbox.Group
      className="demand-tag-picker"
      disabled={disabled}
      value={value}
      onChange={(checked) => onChange?.((checked as (string | number)[]).map(String))}
      options={tags.map((tag) => ({ label: tag, value: tag }))}
    />
  )
}
