/** 18 位居民身份证校验：地址码、出生日期、顺序码及 GB 11643 校验码。 */
import type { Dayjs } from 'dayjs'

const PROVINCE_CODES = new Set([
  '11', '12', '13', '14', '15',
  '21', '22', '23',
  '31', '32', '33', '34', '35', '36', '37',
  '41', '42', '43', '44', '45', '46',
  '50', '51', '52', '53', '54',
  '61', '62', '63', '64', '65',
  '71', '81', '82',
])
const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
const ID_CHECK_CODES = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']

/** 读取并校验身份证中的出生日期，无效日期或未来日期返回 undefined。 */
export function getChineseIdCardBirthday(idCard: string): string | undefined {
  const normalized = idCard.trim().toUpperCase()
  if (!/^\d{17}[\dX]$/.test(normalized)) return undefined

  const year = Number(normalized.slice(6, 10))
  const month = Number(normalized.slice(10, 12))
  const day = Number(normalized.slice(12, 14))
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ||
    date.getTime() > Date.now()
  ) return undefined

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function isValidChineseIdCard(idCard: string): boolean {
  const normalized = idCard.trim().toUpperCase()
  if (!/^\d{17}[\dX]$/.test(normalized)) return false
  if (!PROVINCE_CODES.has(normalized.slice(0, 2))) return false
  if (!getChineseIdCardBirthday(normalized)) return false
  if (normalized.slice(14, 17) === '000') return false

  const sum = ID_WEIGHTS.reduce(
    (total, weight, index) => total + Number(normalized[index]) * weight,
    0,
  )
  return ID_CHECK_CODES[sum % 11] === normalized[17]
}

/** 身份证本身合法时才可能匹配，格式错误由身份证字段单独提示。 */
export function isIdCardBirthdayMatched(idCard: string, birthday: Dayjs): boolean {
  return isValidChineseIdCard(idCard) &&
    getChineseIdCardBirthday(idCard) === birthday.format('YYYY-MM-DD')
}
