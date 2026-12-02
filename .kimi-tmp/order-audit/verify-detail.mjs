import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import dayjs from 'dayjs'
import { createServer } from 'vite'

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const { ReviewedOrderInfo, OrderPaymentLogs } = await server.ssrLoadModule(
    '/src/pages/order-audit/detail.tsx',
  )

  const reviewedOrder = {
    order_status: 8,
    confirm_reason: '',
    confirm_result: 0,
    confirmed_at: 1796112643,
    confirmed_by: 0,
    confirmed_by_name: '',
  }
  const reviewedHtml = renderToStaticMarkup(
    React.createElement(ReviewedOrderInfo, { order: reviewedOrder }),
  )
  assert.match(reviewedHtml, /审核原因/)
  assert.match(reviewedHtml, /<dt>审核结果<\/dt><dd>0<\/dd>/, 'confirm_result=0 必须展示而不是被当成空值')
  assert.match(reviewedHtml, /审核人/)
  assert.match(reviewedHtml, /审核时间/)
  assert.ok(reviewedHtml.includes(dayjs(1796112643 * 1000).format('YYYY-MM-DD HH:mm')))
  assert.equal(
    renderToStaticMarkup(React.createElement(ReviewedOrderInfo, {
      order: { ...reviewedOrder, order_status: 2 },
    })),
    '',
    '待审核订单不应显示历史审核结果',
  )

  const payLog = {
    amount: '0.05',
    channel_type: 1,
    create_at: 1796112606,
    log_id: 48,
    matched_at: 0,
    order_id: 1076,
    order_no: '',
    order_type: 1,
    paid_at: 1796112606,
    status: 1,
    transaction_fee: '0.00',
    transaction_id: '4500000560202612013426590967',
  }
  const paymentHtml = renderToStaticMarkup(
    React.createElement(OrderPaymentLogs, { logs: [payLog] }),
  )
  assert.match(paymentHtml, /支付日志 #48/)
  assert.match(paymentHtml, /¥ 0\.05/)
  assert.match(paymentHtml, /¥ 0\.00/)
  assert.match(paymentHtml, /4500000560202612013426590967/)
  assert.match(paymentHtml, /<dt>渠道类型<\/dt><dd>1<\/dd>/)
  assert.match(paymentHtml, /<dt>支付状态<\/dt><dd>1<\/dd>/)
  assert.ok(paymentHtml.includes(dayjs(1796112606 * 1000).format('YYYY-MM-DD HH:mm')))
  assert.match(paymentHtml, /<dt>匹配时间<\/dt><dd>-<\/dd>/, 'matched_at=0 应显示占位符')

  const emptyHtml = renderToStaticMarkup(React.createElement(OrderPaymentLogs, { logs: [] }))
  assert.match(emptyHtml, /共 0 条/)
  assert.match(emptyHtml, /暂无支付记录/)

  const source = readFileSync(
    new URL('../../src/pages/order-audit/detail.tsx', import.meta.url),
    'utf8',
  )
  assert.match(source, /<ReviewedOrderInfo order=\{order\} \/>/)
  assert.match(source, /<OrderPaymentLogs logs=\{order\.pay_logs\} \/>/)

  console.log('订单详情：审核结果字段、真实支付日志、零值与空态渲染断言通过')
} finally {
  await server.close()
}
