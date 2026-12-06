/**
 * 人员管理 - 人员列表（设计稿：人员列表.png）
 * 已对接 GET /api/v1/staff/staffs（服务端分页，支持 keyword / staff_type / status / position_code 筛选）
 * 岗位筛选项对接 GET /api/v1/staff/positions
 * 说明：顶部统计卡无对应接口，已移除
 */
import { useCallback, useEffect, useState } from 'react'
import { App, Button, Card, Input, Modal, Select, Space, Table } from 'antd'
import { PlusOutlined, SolutionOutlined, UserOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import SensitiveText from '@/components/SensitiveText'
import { staffApi } from '@/api'
import type { PositionItem, StaffItem } from '@/api/modules/staff'
import { STAFF_TYPE_MAP } from '../shared'
import { StaffAvatar } from '../avatar'
import '../index.less'

const STAFF_STATUS_MAP: Record<number, string> = {
  9: '已停用',
  1: '已启用',
}

interface Filters {
  keyword: string
  staff_type?: number
  position_code?: string
  status?: number
}

export default function StaffList() {
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const [createTypeOpen, setCreateTypeOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<number>()
  const [statusChangingId, setStatusChangingId] = useState<number>()
  const [resettingPasswordId, setResettingPasswordId] = useState<number>()
  const [filters, setFilters] = useState<Filters>({ keyword: '' })
  const [applied, setApplied] = useState<Filters>({ keyword: '' })
  const [positions, setPositions] = useState<PositionItem[]>([])
  const [list, setList] = useState<StaffItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const fetchList = useCallback(async () => {
    setLoading(true)
    try {
      const res = await staffApi.getStaffList({
        page,
        page_size: pageSize,
        keyword: applied.keyword || undefined,
        staff_type: applied.staff_type,
        position_code: applied.position_code,
        status: applied.status,
      })
      setList(res.list)
      setTotal(res.total)
    } catch {
      // 错误提示由拦截器统一处理
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, applied])

  useEffect(() => {
    fetchList()
  }, [fetchList])

  useEffect(() => {
    staffApi
      .getPositions()
      .then((res) => setPositions(res.list))
      .catch(() => {
        // 错误提示由拦截器统一处理
      })
  }, [])

  const applyFilters = () => {
    setApplied(filters)
    setPage(1)
  }

  const resetFilters = () => {
    const init: Filters = { keyword: '' }
    setFilters(init)
    setApplied(init)
    setPage(1)
  }

  const handleStatusChange = (row: StaffItem) => {
    const nextStatus = row.status === 1 ? 9 : 1
    const action = nextStatus === 1 ? '启用' : '停用'
    modal.confirm({
      title: `确认${action}该人员？`,
      content: `人员：${row.name}。${nextStatus === 9 ? '停用后该账号将无法正常使用。' : '启用后该账号将恢复正常使用。'}`,
      okText: `确认${action}`,
      cancelText: '取消',
      okButtonProps: { danger: nextStatus === 9 },
      onOk: async () => {
        setStatusChangingId(row.id)
        try {
          await staffApi.updateStaffStatus(row.id, { status: nextStatus })
          message.success(`人员已${action}`)
          await fetchList()
        } catch {
          // 错误提示由拦截器统一处理
        } finally {
          setStatusChangingId(undefined)
        }
      },
    })
  }

  const handleResetPassword = (row: StaffItem) => {
    modal.confirm({
      title: '确认重置该人员的登录密码？',
      content: `人员：${row.name}。重置后，系统会通过短信将随机 6 位密码（数字 + 大写字母）下发到该人员预留手机号，请确认手机号可正常接收短信。`,
      okText: '确认重置',
      cancelText: '取消',
      onOk: async () => {
        setResettingPasswordId(row.id)
        try {
          await staffApi.resetStaffPassword(row.id)
          message.success('密码已重置，随机 6 位密码将通过短信下发到该人员手机号')
        } catch {
          // 错误提示由拦截器统一处理
        } finally {
          setResettingPasswordId(undefined)
        }
      },
    })
  }

  const handleDelete = (row: StaffItem) => {
    modal.confirm({
      title: '确认删除该人员？',
      content: `人员：${row.name}。删除后不可恢复，请谨慎操作。`,
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        setDeletingId(row.id)
        try {
          await staffApi.deleteStaff(row.id)
          message.success('人员已删除')
          // 删除当前页最后一条时自动返回上一页，其他情况刷新当前页。
          if (list.length === 1 && page > 1) {
            setPage(page - 1)
          } else {
            await fetchList()
          }
        } catch {
          // 错误提示由拦截器统一处理
        } finally {
          setDeletingId(undefined)
        }
      },
    })
  }

  const columns = [
    {
      title: '人员',
      key: 'name',
      render: (_: unknown, row: StaffItem) => (
        <div className="staff-cell">
          <StaffAvatar src={row.avatar_url} name={row.name} size={32} />
          <div className='table-cell'>
            <strong><SensitiveText plain type="name" value={row.name} /></strong>
            <span className='table-cell__span'>
              {row.brief
                ? row.brief
                : <SensitiveText plain type="phone" value={row.phone} />}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: '性别',
      key: 'gender',
      width: 80,
      render: (_: unknown, row: StaffItem) =>
        row.gender !== undefined ? staffApi.STAFF_GENDER_MAP[row.gender] ?? '-' : '-',
    },
    {
      title: '人员类型',
      key: 'staff_type',
      render: (_: unknown, row: StaffItem) => (
        <div className='table-cell'>
          <strong>{STAFF_TYPE_MAP[row.staff_type] ?? '-'}</strong>
          <span className='table-cell__span'>{row.referral_code}</span>
        </div>
      )
    },
    {
      title: '岗位',
      key: 'position',
      render: (_: unknown, row: StaffItem) =>
        <div className='table-cell'>
          <strong>{row.position_name || '-'}</strong>
          {row.title && row.title !== row.position_name && <span className='table-cell__span'>{row.title || '-'}</span>}
        </div>
    },
    {
      title: '资质与授权',
      key: 'credential',
      render: (_: unknown, row: StaffItem) =>
        row.upcoming_credential_expire ? (
          <span className="status-tag status-tag--orange">资质即将到期</span>
        ) : (
          <span className="staff-text--muted">-</span>
        ),
    },
    {
      title: '人员状态',
      key: 'status',
      render: (_: unknown, row: StaffItem) => (
        <span className={`status-tag status-tag--${row.status === 1 ? 'green' : 'red'}`}>
          {STAFF_STATUS_MAP[row.status] ?? '-'}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 320,
      render: (_: unknown, row: StaffItem) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => navigate(`/staff/${row.id}`)}>查看</Button>
          <Button size="small" onClick={() => navigate(`/staff/${row.id}/edit`)}>编辑</Button>
          <Button
            size="small"
            loading={resettingPasswordId === row.id}
            disabled={statusChangingId === row.id || deletingId === row.id}
            onClick={() => handleResetPassword(row)}
          >
            重置密码
          </Button>
          <Button
            size="small"
            danger={row.status === 1}
            loading={statusChangingId === row.id}
            disabled={deletingId === row.id || resettingPasswordId === row.id}
            onClick={() => handleStatusChange(row)}
          >
            {row.status === 1 ? '停用' : '启用'}
          </Button>
          <Button
            size="small"
            danger
            loading={deletingId === row.id}
            disabled={statusChangingId === row.id || resettingPasswordId === row.id}
            onClick={() => handleDelete(row)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ]

  const openCreate = (type: 'normal' | 'pro') => {
    setCreateTypeOpen(false)
    navigate(`/staff/create?type=${type}`)
  }

  return (
    <div className="staff-page">
      <PageContainer
        title="人员管理"
        description="机构管理员维护当前机构普通用户、专业医护人员及账号状态"
        extra={
          <Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateTypeOpen(true)}>
              新增人员
            </Button>
          </Space>
        }
      >
        {/* 筛选 */}
        <Card variant="borderless" className="filter-bar">
          <Input
            placeholder="请输入姓名或手机号"
            value={filters.keyword}
            onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value.trim() }))}
            allowClear
          />
          <Select
            placeholder="全部类型"
            value={filters.staff_type}
            onChange={(v) => setFilters((f) => ({ ...f, staff_type: v }))}
            options={Object.entries(STAFF_TYPE_MAP).map(([value, label]) => ({
              value: Number(value),
              label,
            }))}
            allowClear
          />
          <Select
            placeholder="全部岗位"
            value={filters.position_code}
            onChange={(v) => setFilters((f) => ({ ...f, position_code: v }))}
            options={positions.map((p) => ({ value: p.position_code, label: p.position_name }))}
            allowClear
            showSearch
            optionFilterProp="label"
          />
          <Select
            placeholder="全部状态"
            value={filters.status}
            onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
            options={Object.entries(STAFF_STATUS_MAP).map(([value, label]) => ({
              value: Number(value),
              label,
            }))}
            allowClear
          />
          <Button onClick={resetFilters}>重置</Button>
          <Button type="primary" onClick={applyFilters}>查询</Button>
        </Card>

        {/* 人员表格 */}
        <Card variant="borderless" className="list-card table-fill">
          <Table<StaffItem>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={list}
            loading={loading}
            pagination={{
              current: page,
              pageSize,
              total,
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPage)
                setPageSize(nextPageSize)
              },
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
          />
        </Card>
      </PageContainer>

      <Modal
        title="选择人员类型"
        open={createTypeOpen}
        onCancel={() => setCreateTypeOpen(false)}
        footer={null}
        centered
        width={520}
      >
        <p className="staff-type-modal__desc">请选择本次要新增的人员类型，进入后按对应流程填写。</p>
        <div className="staff-type-choices">
          <button type="button" className="staff-type-choice" onClick={() => openCreate('normal')}>
            <UserOutlined className="staff-type-choice__icon" />
            <span className="staff-type-choice__title">普通用户</span>
            <span className="staff-type-choice__desc">非上门服务的管理人员</span>
          </button>
          <button type="button" className="staff-type-choice" onClick={() => openCreate('pro')}>
            <SolutionOutlined className="staff-type-choice__icon" />
            <span className="staff-type-choice__title">专业医护人员</span>
            <span className="staff-type-choice__desc">上门服务人员，需上传执业资质</span>
          </button>
        </div>
      </Modal>
    </div>
  )
}
