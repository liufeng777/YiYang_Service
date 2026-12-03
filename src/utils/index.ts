/**
 * 通用工具函数
 */
import dayjs from 'dayjs'

/** 格式化日期时间 */
export function formatDateTime(
  value?: string | number | Date,
  format = 'YYYY-MM-DD HH:mm',
) {
  if (!value) return '-'
  return dayjs(value).format(format)
}

/** 格式化秒级 Unix 时间戳区间；同一天仅保留结束时间的时分。 */
export function formatDateTimeRange(startAt?: number | null, stopAt?: number | null) {
  if (!startAt || !stopAt) return '-'
  const start = dayjs(startAt * 1000)
  const stop = dayjs(stopAt * 1000)
  if (!start.isValid() || !stop.isValid()) return '-'
  const stopFormat = start.isSame(stop, 'day') ? 'HH:mm' : 'YYYY-MM-DD HH:mm'
  return `${start.format('YYYY-MM-DD HH:mm')} ~ ${stop.format(stopFormat)}`
}

/** 读取 URL 查询参数中的数值筛选值（工作台卡片深链初始化筛选用）。 */
export function readNumberQuery(
  searchParams: URLSearchParams,
  key: string,
): number | undefined {
  const raw = searchParams.get(key)
  if (raw === null || raw.trim() === '') return undefined
  const value = Number(raw)
  return Number.isFinite(value) ? value : undefined
}

/** 千分位数字格式化 */
export function formatNumber(value?: number | string, digits = 2) {
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  return num.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** 金额格式化（保留两位） */
export function formatAmount(value?: number | string) {
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  return `¥${num.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/** 触发浏览器下载 */
export function downloadBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
