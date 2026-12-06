/**
 * 顶部导航栏：折叠按钮 + 面包屑 + 当前机构 + 搜索 + 用户信息
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Breadcrumb, Dropdown, Layout, Avatar, Badge, Space, Button } from 'antd'
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  LogoutOutlined,
  UserOutlined,
  SwapOutlined,
  BellOutlined,
} from '@ant-design/icons'
import { useLocation, useNavigate } from 'react-router-dom'
import { messageApi } from '@/api'
import { unreadTotal } from '@/api/modules/message'
import { findBreadcrumb } from '@/router/menu'
import { useAppStore } from '@/store/modules/app'
import { useUserStore } from '@/store/modules/user'
import MessageCenter from '@/pages/message/message-center'
import SensitiveText from '@/components/SensitiveText'

export default function HeaderBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const collapsed = useAppStore((state) => state.collapsed)
  const toggleCollapsed = useAppStore((state) => state.toggleCollapsed)
  const userInfo = useUserStore((state) => state.userInfo)
  const currentOrg = useUserStore((state) => state.currentOrg)
  const logout = useUserStore((state) => state.logout)
  const [messageOpen, setMessageOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const refreshUnread = useCallback(async () => {
    try {
      const result = await messageApi.getUnreadMessageCount()
      setUnreadCount(unreadTotal(result))
    } catch { /* 拦截器统一提示 */ }
  }, [])

  useEffect(() => {
    setUnreadCount(0)
    void refreshUnread()
  }, [currentOrg?.id, refreshUnread])

  const breadcrumbItems = useMemo(
    () =>
      findBreadcrumb(location.pathname).map((item, index, list) => ({
        // 末级为当前页不可点击；其余层级（含一级导航）点击跳转对应落点页
        title:
          index === list.length - 1 ? (
            item.title
          ) : (
            <a
              onClick={(event) => {
                event.preventDefault()
                navigate(item.path)
              }}
            >
              {item.title}
            </a>
          ),
      })),
    [location.pathname, navigate],
  )

  return (
    <Layout.Header className="layout-header">
      <div className="layout-header__left">
        <Button
          type="text"
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={toggleCollapsed}
          className="layout-header__trigger"
        />
        <Breadcrumb items={breadcrumbItems} />
      </div>
      <div className="layout-header__right">
        {/* 当前机构（点击切换机构，对齐选择机构页「进入后仍可在顶部切换」） */}
        <div className="layout-header__org" onClick={() => navigate('/select-org')}>
          <span className="layout-header__field-label">当前机构</span>
          <span className="layout-header__org-name">
            {currentOrg?.name ?? '选择机构'} <SwapOutlined />
          </span>
        </div>
        {/* 全局搜索（姓名 / 手机号，回车跳转线索列表） */}
        {/* <div className="layout-header__search">
          <span className="layout-header__field-label">搜索</span>
          <Input
            size="small"
            placeholder="姓名 / 手机号"
            allowClear
            onPressEnter={(e) =>
              navigate(`/leads?keyword=${encodeURIComponent(e.currentTarget.value.trim())}`)
            }
          />
        </div> */}
        <Badge count={unreadCount} size="small" overflowCount={99}>
          <Button
            type="text" icon={<BellOutlined />} aria-label="消息中心"
            className="layout-header__message" onClick={() => setMessageOpen(true)}
          />
        </Badge>
        <Dropdown
          menu={{
            items: [
              {
                key: 'logout',
                icon: <LogoutOutlined />,
                label: '退出登录',
                onClick: () => {
                  logout()
                  navigate('/login', { replace: true })
                },
              },
            ],
          }}
        >
          <Space className="layout-header__user" size={8}>
            <Avatar
              size={28}
              src={userInfo?.avatar || undefined}
              icon={<UserOutlined />}
            />
            <SensitiveText plain type="name" value={userInfo?.nickname || '管理员'} />
          </Space>
        </Dropdown>
        <MessageCenter open={messageOpen} onClose={() => setMessageOpen(false)} onUnreadChange={setUnreadCount} />
      </div>
    </Layout.Header>
  )
}
