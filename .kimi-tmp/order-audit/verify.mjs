import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const [
    { fetchAllOrders, getOrderStatus, splitOrdersByAudit },
    { orderApi },
    { http },
    { default: OrderNumberLink },
    { orderToListItem },
    { routes },
    { hasAccess, hasPathAccess },
  ] = await Promise.all([
    server.ssrLoadModule('/src/pages/order-audit/order-list.ts'),
    server.ssrLoadModule('/src/api/index.ts'),
    server.ssrLoadModule('/src/utils/request.ts'),
    server.ssrLoadModule('/src/components/OrderNumberLink/index.tsx'),
    server.ssrLoadModule('/src/pages/workbench/view-model.ts'),
    server.ssrLoadModule('/src/router/routes.tsx'),
    server.ssrLoadModule('/src/router/menu.tsx'),
  ])

  const allOrders = Array.from({ length: 205 }, (_, index) => ({
    id: index + 1,
    order_no: `SO${index + 1}`,
    order_status: index % 3 === 0 ? 2 : 4,
  }))
  const calls = []
  http.get = async (url, params) => {
    calls.push({ url, params })
    const detailMatch = url.match(/^\/v1\/staff\/orders\/(\d+)$/)
    if (detailMatch) return { id: Number(detailMatch[1]) }
    assert.equal(url, '/v1/staff/orders')
    assert.equal(params.order_status, 0)
    const start = (params.page - 1) * params.page_size
    return {
      list: allOrders.slice(start, start + params.page_size),
      total: allOrders.length,
      page: params.page,
      page_size: params.page_size,
    }
  }

  const fetched = await fetchAllOrders('陈')
  assert.equal(fetched.length, 205, '应汇总全部分页，而非只过滤第一页')
  assert.deepEqual(calls.map((call) => call.params.page), [1, 2, 3])
  assert.ok(calls.every((call) => call.params.keyword === '陈'))
  assert.ok(calls.every((call) => call.params.page_size === 100))

  calls.length = 0
  await fetchAllOrders('')
  assert.equal(calls[0].params.keyword, undefined, '空关键字不应发送空字符串')

  const groups = splitOrdersByAudit([
    { id: 1, order_status: 2 },
    { id: 2, status: 2 },
    { id: 3, order_status: 4 },
    { id: 4, order_status: 9 },
    { id: 5, order_status: 1 },
  ])
  assert.deepEqual(groups.pending.map((order) => order.id), [1, 2])
  assert.deepEqual(groups.reviewed.map((order) => order.id), [3, 4, 5])
  assert.equal(getOrderStatus({ id: 2, status: 2 }), 2)
  assert.equal(getOrderStatus({ id: 6 }), 0)

  const detail = await orderApi.getOrderDetail(1077)
  assert.equal(detail.id, 1077)
  assert.equal(calls.at(-1).url, '/v1/staff/orders/1077')

  const linkHtml = renderToStaticMarkup(React.createElement(
    MemoryRouter,
    null,
    React.createElement(OrderNumberLink, { orderId: 1077, orderNo: 'SO261202G8AD' }),
  ))
  assert.match(linkHtml, /href="\/order-audit\/1077"/)
  assert.doesNotMatch(linkHtml, /SO261202G8AD"/, '订单号不能被拼入详情 ID 路径')
  const plainHtml = renderToStaticMarkup(React.createElement(
    MemoryRouter,
    null,
    React.createElement(OrderNumberLink, { orderNo: 'SO-NO-ID' }),
  ))
  assert.doesNotMatch(plainHtml, /<a/, '缺少订单 ID 时只能展示文本')

  const workbenchItem = orderToListItem({
    order_id: 1078,
    order_no: 'SO2612028ARR',
    service_name: '伤口拆线',
    member_name: '陈桂香',
    amount: '0.01',
  })
  assert.equal(workbenchItem.orderId, 1078)
  assert.equal(workbenchItem.orderNo, 'SO2612028ARR')

  const auditRoute = routes.find((route) => route.path === '/order-audit')
  const listRoute = auditRoute.children.find((route) => route.path === '')
  const detailRoute = auditRoute.children.find((route) => route.path === ':id')
  const listMeta = {
    ...listRoute.meta,
    permissions: listRoute.meta.permissions ?? auditRoute.meta.permissions,
    positions: listRoute.meta.positions ?? auditRoute.meta.positions,
  }
  assert.equal(hasAccess(listMeta, [], 'Caregiver'), false, '照护人员不应看到审核列表')
  assert.equal(hasAccess(detailRoute.meta, [], 'Caregiver'), true, '照护人员可只读关联订单详情')
  assert.equal(hasPathAccess('/order-audit', [], 'Caregiver'), false, '只读详情不能放大审核菜单一权限')
  for (const position of ['Admin', 'Doctor', 'HealthMgr', 'Caregiver']) {
    assert.equal(hasAccess(detailRoute.meta, [], position), true)
  }

  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const listSource = read('src/pages/order-audit/index.tsx')
  const detailSource = read('src/pages/order-audit/detail.tsx')
  assert.doesNotMatch(listSource, /getPendingConfirmOrders/, '审核页不得再依赖旧待确认队列')
  assert.match(listSource, /fetchAllOrders\(appliedKeyword\)/)
  assert.match(listSource, /currentOrders\.slice/)
  assert.match(detailSource, /view === 'pending' && canAudit/)
  assert.match(detailSource, /open=\{canAudit && rejectOpen\}/)
  assert.match(read('src/pages/work-order/index.tsx'), /orderId=\{row\.order_id\}/)
  assert.match(read('src/pages/work-order/detail.tsx'), /orderId=\{detail\.order_id\}/)

  console.log('订单审核：全部订单跨页汇总、状态分组、订单 ID 链接及四岗位权限断言通过')
} finally {
  await server.close()
}
