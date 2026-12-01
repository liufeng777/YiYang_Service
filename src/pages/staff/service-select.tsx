/** 人员服务授权选择器：按“服务分类 / 服务项目”两级 Tree 展示，仅提交末级服务项目 ID。 */
import { useEffect, useMemo, useState } from 'react'
import type { Key } from 'react'
import { Empty, Spin, Tree } from 'antd'
import { staffApi } from '@/api'
import type { ServiceCategoryItem } from '@/api/modules/staff'

const CATEGORY_PREFIX = 'category:'
const SERVICE_PREFIX = 'service:'
const categoryKey = (id: number) => `${CATEGORY_PREFIX}${id}`
const serviceKey = (id: number) => `${SERVICE_PREFIX}${id}`

interface ServiceSelectProps {
  value: number[]
  onChange: (value: number[]) => void
  disabled?: boolean
}

export default function ServiceSelect({ value, onChange, disabled = false }: ServiceSelectProps) {
  const [categories, setCategories] = useState<ServiceCategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  // const [keyword, setKeyword] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Key[]>([])
  const [autoExpandParent, setAutoExpandParent] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    staffApi.getAllServicesSimp()
      .then((res) => {
        if (!active) return
        const list = res.list ?? []
        setCategories(list)
        setExpandedKeys(list.map((category) => categoryKey(category.id)))
      })
      .catch(() => {
        if (active) setCategories([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const treeData = useMemo(
    () => categories.map((category) => ({
      key: categoryKey(category.id),
      title: category.status === 1 ? category.name : `${category.name}（不可用）`,
      disabled: disabled || category.status !== 1,
      children: (category.services ?? []).map((service) => ({
        key: serviceKey(service.id),
        title: service.name || `服务 #${service.id}`,
        disabled,
      })),
    })),
    [categories, disabled],
  )

  // useEffect(() => {
  //   if (!keyword.trim()) return
  //   setExpandedKeys(categories.map((category) => categoryKey(category.id)))
  //   setAutoExpandParent(true)
  // }, [keyword, categories])

  return (
    <div>
      {/* <Input
        placeholder="搜索服务分类或服务项目"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        allowClear
        disabled={disabled}
      /> */}
      <Spin spinning={loading}>
        <div className="staff-service-tree">
          {categories.length === 0 && !loading ? (
            <Empty description="暂无可选服务项目" />
          ) : (
            <Tree
              checkable
              selectable={false}
              blockNode
              showLine
              disabled={disabled}
              treeData={treeData}
              checkedKeys={value.map(serviceKey)}
              expandedKeys={expandedKeys}
              autoExpandParent={autoExpandParent}
              onExpand={(keys) => {
                setExpandedKeys(keys)
                setAutoExpandParent(false)
              }}
              onCheck={(checked) => {
                const keys = Array.isArray(checked) ? checked : checked.checked
                const serviceIds = keys
                  .filter((key): key is string => typeof key === 'string' && key.startsWith(SERVICE_PREFIX))
                  .map((key) => Number(key.slice(SERVICE_PREFIX.length)))
                  .filter(Number.isFinite)
                onChange(serviceIds)
              }}
            />
          )}
        </div>
      </Spin>
    </div>
  )
}
