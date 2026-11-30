/** 人员服务授权选择器：读取服务分类树，仅允许选择末级服务项目。 */
import { useEffect, useMemo, useState } from 'react'
import { Button, Empty, Input, Spin } from 'antd'
import { CheckSquareFilled } from '@ant-design/icons'
import { staffApi } from '@/api'
import type { ServiceSimpleItem } from '@/api/modules/staff'

interface ServiceOption extends ServiceSimpleItem {
  category: string
  path: string
}

interface ServiceSelectProps {
  value: number[]
  onChange: (value: number[]) => void
  disabled?: boolean
}

function flattenServices(items: ServiceSimpleItem[], parents: string[] = []): ServiceOption[] {
  return items.flatMap((item) => {
    const path = [...parents, item.name].filter(Boolean)
    if (item.children?.length) return flattenServices(item.children, path)
    return [{
      ...item,
      category: parents[parents.length - 1] || '未分类',
      path: path.join(' / ') || `服务 #${item.id}`,
    }]
  })
}

export default function ServiceSelect({ value, onChange, disabled = false }: ServiceSelectProps) {
  const [services, setServices] = useState<ServiceOption[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('全部')

  useEffect(() => {
    let active = true
    setLoading(true)
    staffApi.getAllServicesSimp()
      .then((res) => {
        if (active) setServices(flattenServices(res))
      })
      .catch(() => {
        if (active) setServices([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(
    () => ['全部', ...new Set(services.map((service) => service.category))],
    [services],
  )
  const visibleServices = useMemo(
    () => services.filter((service) => {
      if (category !== '全部' && service.category !== category) return false
      if (!keyword) return true
      return service.path.toLowerCase().includes(keyword.toLowerCase())
    }),
    [services, category, keyword],
  )

  const toggleService = (id: number) => {
    if (disabled) return
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  }

  return (
    <div>
      <Input
        placeholder="搜索服务项目或分类"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value.trim())}
        allowClear
        disabled={disabled}
      />
      <div className="staff-service-categories">
        {categories.map((item) => (
          <Button
            key={item}
            size="small"
            type={category === item ? 'primary' : 'default'}
            onClick={() => setCategory(item)}
            disabled={disabled}
          >
            {item}
          </Button>
        ))}
      </div>
      <Spin spinning={loading}>
        {visibleServices.length === 0 && !loading ? (
          <Empty description={keyword || category !== '全部' ? '未找到匹配的服务项目' : '暂无可选服务项目'} />
        ) : (
          <div className="staff-service-grid">
            {visibleServices.map((service) => {
              const checked = value.includes(service.id)
              return (
                <button
                  type="button"
                  key={service.id}
                  className={`staff-service-item${checked ? ' staff-service-item--checked' : ''}`}
                  onClick={() => toggleService(service.id)}
                  aria-pressed={checked}
                  disabled={disabled}
                >
                  <span className="staff-service-item__head">
                    {checked
                      ? <CheckSquareFilled className="staff-service-item__check" />
                      : <span className="staff-service-item__box" />}
                    <span className="staff-service-item__name">{service.name || `服务 #${service.id}`}</span>
                  </span>
                  <span className="staff-service-item__meta">{service.path}</span>
                </button>
              )
            })}
          </div>
        )}
      </Spin>
    </div>
  )
}
