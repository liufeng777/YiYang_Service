import type { ReactNode } from 'react'
import { Image } from 'antd'
import type { ServiceRecord } from '@/api/modules/work-order'
import { formatDateTime } from '@/utils'

const RECORD_STATUS_MAP: Record<number, string> = {
  1: '待签到',
  2: '待核验',
  3: '服务中',
  4: '服务后评估',
  5: '完成前确认',
  6: '已完成',
  9: '已中止',
}

const VITAL_LABELS: Record<string, string> = {
  systolic: '收缩压',
  diastolic: '舒张压',
  blood_pressure: '血压',
  heart_rate: '心率',
  pulse: '脉搏',
  temperature: '体温',
  spo2: '血氧',
  blood_oxygen: '血氧',
  blood_glucose: '血糖',
  respiratory_rate: '呼吸频率',
}

const VITAL_UNITS: Record<string, string> = {
  systolic: ' mmHg',
  diastolic: ' mmHg',
  heart_rate: ' 次/分',
  pulse: ' 次/分',
  temperature: ' ℃',
  spo2: '%',
  blood_oxygen: '%',
  blood_glucose: ' mmol/L',
  respiratory_rate: ' 次/分',
}

interface PhotoItem {
  src: string
  title: string
}

/** datatypes.JSON 在不同返回场景中可能是已解析 JSON，也可能是 JSON 字符串。 */
function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return value
  }
}

function formatScalar(value: unknown): string {
  if (value == null || value === '') return '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function formatVitalSigns(value: unknown): string {
  const parsed = parseJson(value)
  if (Array.isArray(parsed)) {
    return parsed.map(formatVitalSigns).filter((text) => text !== '-').join('；') || '-'
  }
  if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed)
    if ('name' in parsed && 'value' in parsed) {
      const name = formatScalar(parsed.name)
      const unit = 'unit' in parsed ? formatScalar(parsed.unit) : '-'
      return `${name}：${formatScalar(parsed.value)}${unit === '-' ? '' : unit}`
    }
    return entries.map(([key, item]) => {
      const unit = typeof item === 'object' || item == null ? '' : (VITAL_UNITS[key] ?? '')
      return `${VITAL_LABELS[key] ?? key}：${formatScalar(item)}${unit}`
    }).join('；') || '-'
  }
  return formatScalar(parsed)
}

function formatConsumables(value: ServiceRecord['service_consumables']): string {
  const parsed = parseJson(value)
  if (!Array.isArray(parsed)) return formatVitalSigns(parsed)
  return parsed.map((item) => {
    if (!item || typeof item !== 'object') return formatScalar(item)
    const consumable = item as Record<string, unknown>
    const name = formatScalar(consumable.name)
    const count = consumable.count == null ? '' : ` × ${formatScalar(consumable.count)}`
    const unit = consumable.unit ? formatScalar(consumable.unit) : ''
    return `${name}${count}${unit}`
  }).filter((text) => text !== '-').join('；') || '-'
}

function normalizePhotos(record: ServiceRecord): PhotoItem[] {
  const parsed = parseJson(record.service_photos)
  const values = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
  const servicePhotos = values.flatMap((item, index) => {
    if (typeof item === 'string' && item) {
      return [{ src: item, title: `服务照片 ${index + 1}` }]
    }
    if (item && typeof item === 'object') {
      const photo = item as Record<string, unknown>
      const src = photo.url ?? photo.photo_url ?? photo.src
      if (typeof src === 'string' && src) {
        const title = photo.title ?? photo.name
        return [{ src, title: typeof title === 'string' && title ? title : `服务照片 ${index + 1}` }]
      }
    }
    return []
  })
  return record.check_in_photo
    ? [{ src: record.check_in_photo, title: '签到照片' }, ...servicePhotos]
    : servicePhotos
}

function RecordField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="wo-kv">
      <span className="wo-kv__label">{label}</span>
      <span className="wo-kv__value">{children}</span>
    </div>
  )
}

export default function ServiceRecordCard({ record }: { record: ServiceRecord }) {
  const photos = normalizePhotos(record)
  const hasLocation = typeof record.check_in_lng === 'number' && typeof record.check_in_lat === 'number'
  const statusTone = record.status === 6 ? 'green' : record.status === 9 ? 'red' : 'blue'

  return (
    <div className="wo-card wo-service-record">
      <div className="wo-card__header">
        <span className="wo-card__title wo-card__title--green">服务详情</span>
        {record.status != null && (
          <span className={`status-tag status-tag--${statusTone}`}>
            {RECORD_STATUS_MAP[record.status] ?? '-'}
          </span>
        )}
      </div>

      <div className="wo-grid3">
        <RecordField label="签到时间">
          {record.check_in_time ? formatDateTime(record.check_in_time * 1000) : '-'}
        </RecordField>
        <RecordField label="签到位置">
          {hasLocation ? `${record.check_in_lng!.toFixed(6)}, ${record.check_in_lat!.toFixed(6)}` : '-'}
        </RecordField>
        <RecordField label="服务前体征">{formatVitalSigns(record.vital_signs_before)}</RecordField>
        <RecordField label="服务后体征">{formatVitalSigns(record.vital_signs_after)}</RecordField>
        <RecordField label="客户评价">{record.customer_feedback || '-'}</RecordField>
        <RecordField label="满意度">
          {record.satisfaction_score ? `${record.satisfaction_score} 分` : '-'}
        </RecordField>
      </div>

      <div className="wo-service-record__block">
        <span className="wo-service-record__label">服务内容</span>
        <div className="wo-service-record__value">{record.service_content || 'aaaaa'}</div>
      </div>
      <div className="wo-service-record__block">
        <span className="wo-service-record__label">服务耗材</span>
        <div className="wo-service-record__value">{formatConsumables(record.service_consumables)}</div>
      </div>
      {record.remark && (
        <div className="wo-service-record__block">
          <span className="wo-service-record__label">备注</span>
          <div className="wo-service-record__value">{record.remark}</div>
        </div>
      )}

      {photos.length > 0 && (
        <div className="wo-service-record__block">
          <span className="wo-service-record__label">签到与服务照片</span>
          <Image.PreviewGroup>
            <div className="wo-service-record__photos">
              {photos.map((photo, index) => (
                <div key={`${photo.src}-${index}`}>
                  <Image className="wo-service-record__photo" src={photo.src} alt={photo.title} />
                  <div className="wo-service-record__photo-title">{photo.title}</div>
                </div>
              ))}
            </div>
          </Image.PreviewGroup>
        </div>
      )}
    </div>
  )
}
