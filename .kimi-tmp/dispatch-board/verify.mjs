import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const { getReassignPlanStartAt, resolveReassignStaffId } = await server.ssrLoadModule(
    '/src/pages/work-order/DispatchBoard/index.tsx',
  )
  const candidates = [
    { id: 11, name: '可派人员甲', position_name: '健管师' },
    { id: 22, name: '可派人员乙', position_name: '照护人员' },
  ]

  assert.equal(resolveReassignStaffId(11, candidates), 11, '接口内当前人员应保留原派单行')
  assert.equal(resolveReassignStaffId(22, candidates), 22, '接口内其他人员应可正常分配')
  assert.equal(resolveReassignStaffId(99, candidates), 0, '接口外当前人员应进入待分配池')
  assert.equal(resolveReassignStaffId(undefined, candidates), 0, '缺少当前人员时应进入待分配池')
  assert.equal(resolveReassignStaffId(11, []), 0, '空候选列表不能保留人员行')

  const expectedAt = 1800000000
  const plannedAt = 1800003600
  const order = { expected_start_at: expectedAt, planned_start_at: plannedAt }
  assert.equal(getReassignPlanStartAt(order, 0), expectedAt, '待分配应使用期望时间段')
  assert.equal(getReassignPlanStartAt(order, 11), plannedAt, '可派人员行应保留原计划时间段')
  assert.equal(
    getReassignPlanStartAt({ expected_start_at: undefined, planned_start_at: plannedAt }, 0),
    plannedAt,
    '无期望时间时待分配回退到原计划时间',
  )
  assert.equal(
    getReassignPlanStartAt({ expected_start_at: expectedAt, planned_start_at: undefined }, 11),
    expectedAt,
    '无原计划时间时人员行回退到期望时间',
  )

  const source = readFileSync(
    new URL('../../src/pages/work-order/DispatchBoard/index.tsx', import.meta.url),
    'utf8',
  )
  assert.doesNotMatch(source, /nextCandidates\.push/, '不得把接口外人员补入候选列表')
  assert.doesNotMatch(source, /matchedStaff/, '人员排班接口不得反向扩大可派单人员范围')
  assert.ok(
    (source.match(/resolveReassignStaffId\(/g) ?? []).length >= 3,
    '初始化和排班回包都应执行可派单人员校验',
  )
  assert.ok(
    (source.match(/getReassignPlanStartAt\(/g) ?? []).length >= 3,
    '初始化和排班回包都应使用统一的期望时间规则',
  )

  console.log('派单面板：候选人员边界、待分配及期望时间段断言通过')
} finally {
  await server.close()
}
