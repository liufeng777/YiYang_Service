import assert from 'node:assert/strict'
import { createServer } from 'vite'

const expectedMenus = {
  Admin: [
    '工作台', '健康档案', '健康会员', '随访管理', '健康预警', '订单审核',
    '服务工单', '健康活动', '咨询管理', '入住协同', '机构信息', '人员管理',
  ],
  Doctor: ['工作台', '健康档案', '健康会员', '随访管理', '健康预警', '订单审核', '咨询管理'],
  HealthMgr: ['工作台', '健康档案', '健康会员', '随访管理', '健康预警', '服务工单', '咨询管理', '入住协同'],
  Caregiver: ['工作台', '健康档案', '健康会员', '服务工单', '咨询管理'],
}

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const { buildMenuItems, filterRoutesByPermissions, hasAccess, hasPathAccess } = await server.ssrLoadModule('/src/router/menu.tsx')
  const { routes } = await server.ssrLoadModule('/src/router/routes.tsx')

  for (const [positionCode, expected] of Object.entries(expectedMenus)) {
    // 故意传入 all:manage，验证岗位白名单不会被全量权限越权放大。
    const items = buildMenuItems(['all:manage'], positionCode)
    const labels = items.filter((item) => item.type !== 'group').map((item) => item.label)
    assert.deepEqual(labels, expected, `${positionCode} 菜单不匹配`)

    const visibleRoutes = filterRoutesByPermissions(routes, ['all:manage'], positionCode)
    assert.equal(visibleRoutes.length, expected.length)
    assert.ok(visibleRoutes.every((route) => route.children.length > 0))
  }

  const orderAudit = routes.find((route) => route.path === '/order-audit')
  const staff = routes.find((route) => route.path === '/staff')
  assert.equal(hasAccess(orderAudit.meta, ['all:manage'], 'Doctor'), true)
  assert.equal(hasAccess(orderAudit.meta, ['all:manage'], 'HealthMgr'), false)
  assert.equal(hasAccess(orderAudit.meta, ['all:manage'], 'Caregiver'), false)
  assert.equal(hasAccess(staff.meta, ['all:manage'], 'Admin'), true)
  assert.equal(hasAccess(staff.meta, ['all:manage'], 'Doctor'), false)
  assert.equal(hasPathAccess('/health-activity', ['all:manage'], 'HealthMgr'), false)
  assert.equal(hasPathAccess('/health-activity', ['all:manage'], 'Admin'), true)

  console.log('四岗位侧边栏及路由访问断言：全部通过')
} finally {
  await server.close()
}
