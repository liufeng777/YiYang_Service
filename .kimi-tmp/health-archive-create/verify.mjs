import assert from 'node:assert/strict'
import dayjs from 'dayjs'
import { createServer } from 'vite'

const server = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
})

try {
  const [
    { toCreateMemberPayload },
    { canCreateHealthArchive },
    { getChineseIdCardBirthday, isIdCardBirthdayMatched, isValidChineseIdCard },
    { memberApi },
    { http },
  ] = await Promise.all([
    server.ssrLoadModule('/src/pages/health-archive/create-member-drawer.tsx'),
    server.ssrLoadModule('/src/pages/health-archive/list.tsx'),
    server.ssrLoadModule('/src/pages/health-archive/id-card.ts'),
    server.ssrLoadModule('/src/api/index.ts'),
    server.ssrLoadModule('/src/utils/request.ts'),
  ])

  assert.equal(canCreateHealthArchive('Admin'), true)
  assert.equal(canCreateHealthArchive('HealthMgr'), true)
  assert.equal(canCreateHealthArchive('Doctor'), false)
  assert.equal(canCreateHealthArchive('Caregiver'), false)
  assert.equal(canCreateHealthArchive(undefined), false)

  const validIdCard = '11010519491231002X'
  assert.equal(isValidChineseIdCard(validIdCard), true)
  assert.equal(isValidChineseIdCard(validIdCard.toLowerCase()), true)
  assert.equal(isValidChineseIdCard('110105194912310021'), false, '错误校验码应被拒绝')
  assert.equal(isValidChineseIdCard(`99010519491231002X`), false, '非法地址码应被拒绝')
  assert.equal(getChineseIdCardBirthday('11010519490231002X'), undefined, '非法出生日期应被拒绝')
  assert.equal(getChineseIdCardBirthday(validIdCard), '1949-12-31')
  assert.equal(isIdCardBirthdayMatched(validIdCard, dayjs('1949-12-31')), true)
  assert.equal(isIdCardBirthdayMatched(validIdCard, dayjs('1949-12-30')), false)

  const payload = toCreateMemberPayload({
    name: '  张三  ',
    gender: 1,
    birthday: dayjs('1949-12-31'),
    phone: ' 13800138000 ',
    id_card: `${validIdCard.toLowerCase()} `,
    emergency_contact: '  ',
    emergency_phone: undefined,
  })

  assert.deepEqual(payload, {
    name: '张三',
    gender: 1,
    birthday: '1949-12-31',
    phone: '13800138000',
    id_card: validIdCard,
    emergency_contact: undefined,
    emergency_phone: undefined,
  })

  const calls = []
  http.post = async (url, data) => {
    calls.push({ url, data })
    return { id: 123 }
  }
  const created = await memberApi.createMember(payload)
  assert.equal(created.id, 123)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/v1/staff/members')
  assert.deepEqual(calls[0].data, payload)

  console.log('健康档案新增：岗位权限、身份证合法性、出生日期匹配及 POST 调用断言通过')
} finally {
  await server.close()
}
