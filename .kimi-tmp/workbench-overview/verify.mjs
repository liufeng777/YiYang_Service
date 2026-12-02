import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'

const readResponse = (name) => JSON.parse(
  readFileSync(new URL(`./${name}`, import.meta.url), 'utf8').trim().replace(/,$/, ''),
)

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const [{ applyRealData }, { workbenchConfigs }, { POSITIONS }] = await Promise.all([
    server.ssrLoadModule('/src/pages/workbench/view-model.ts'),
    server.ssrLoadModule('/src/pages/workbench/configs.ts'),
    server.ssrLoadModule('/src/store/modules/user.ts'),
  ])

  const admin = readResponse('response-9.txt')
  const doctor = readResponse('response-10.txt')
  const healthManager = readResponse('response-11.txt')
  const caregiver = {
    date: 1796140800,
    institution: 3,
    recent_activities: admin.recent_activities,
    role: 'workbench',
    staff_id: 38,
    staff_name: 'liufeng',
    workbench: { work_orders: { count: 0, done_count: 0, items: [] } },
  }

  const render = (position, overview) => applyRealData(
    workbenchConfigs[position],
    overview,
  )
  const metric = (config, label) => config.metrics.find((item) => item.label === label)?.value
  const panel = (config, title) => config.panels?.find((item) => item.title === title)

  const adminView = render(POSITIONS.ADMIN, admin)
  assert.equal(metric(adminView, '待处理工单'), 1)
  assert.equal(metric(adminView, '工单完成率'), '0.0%')
  assert.equal(adminView.banner?.count, 1)
  assert.equal(panel(adminView, '近期健康活动')?.items.length, 4)
  assert.match(panel(adminView, '近期健康活动')?.items[0].info ?? '', /社区活动/)
  assert.equal(adminView.main?.items.length, 8)
  assert.equal(adminView.side?.bars.length, 10)

  const doctorView = render(POSITIONS.DOCTOR, doctor)
  assert.equal(metric(doctorView, '待审核订单'), 3)
  assert.equal(metric(doctorView, '待复核方案'), 0)
  assert.equal(metric(doctorView, '待处置预警'), 0)
  assert.equal(panel(doctorView, '订单审核')?.items.length, 3)
  assert.equal(panel(doctorView, '订单审核')?.items[0].orderNo, 'SO261202G8AD')
  assert.equal(panel(doctorView, '订单审核')?.items[0].orderId, 1077)
  assert.match(panel(doctorView, '订单审核')?.items[0].info ?? '', /¥0\.05/)
  assert.equal(panel(doctorView, '方案复核')?.items.length, 0)
  assert.equal(panel(doctorView, '方案复核')?.emptyText, '暂无待复核方案')
  assert.equal(panel(doctorView, '健康预警')?.items.length, 0)
  assert.equal(panel(doctorView, '健康预警')?.emptyText, '暂无待处置预警')

  const healthManagerView = render(POSITIONS.HEALTH_MANAGER, healthManager)
  assert.equal(metric(healthManagerView, '待随访'), 2)
  assert.equal(metric(healthManagerView, '待处理工单'), 5)
  assert.equal(metric(healthManagerView, '在管会员'), 1)
  assert.equal(panel(healthManagerView, '随访任务')?.items[0].title, '日常随访 #12')
  assert.equal(panel(healthManagerView, '随访任务')?.items[0].tag, '待回访')
  assert.match(panel(healthManagerView, '服务工单')?.items[0].info ?? '', /WO202611112A3AA7A2/)
  assert.equal(panel(healthManagerView, '服务工单')?.items[0].tag, '服务中')
  assert.deepEqual(
    healthManagerView.side?.items.map((item) => item.value),
    ['0', '1', '0'],
  )

  const caregiverView = render(POSITIONS.CARE_GIVER, caregiver)
  assert.equal(metric(caregiverView, '待处理工单'), 0)
  assert.equal(metric(caregiverView, '已完成工单'), 0)
  assert.equal(caregiverView.banner, undefined)
  assert.equal(panel(caregiverView, '我的服务工单')?.items.length, 0)
  assert.equal(caregiverView.main, undefined)

  console.log('工作台四岗位 overview 响应断言：全部通过')
} finally {
  await server.close()
}
