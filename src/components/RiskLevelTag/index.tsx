import StatusTag from '@/components/StatusTag'

/** 健康风险等级 → 标签色：1 红、2 黄、3 蓝、4 绿、5 灰（未知等级按灰色兜底）。 */
const RISK_LEVEL_TONE_MAP: Record<number, 'red' | 'orange' | 'blue' | 'green' | 'gray'> = {
  1: 'red',
  2: 'orange',
  3: 'blue',
  4: 'green',
  5: 'gray',
}

interface RiskLevelTagProps {
  /** 风险等级值（risk_level），用于决定标签配色 */
  level?: number | null
  /** 风险等级名称（risk_level_name），用于标签文案 */
  name?: string | null
}

/** 健康风险标签：按 risk_level 渲染 risk_level_name，颜色随等级变化。 */
export default function RiskLevelTag({ level, name }: RiskLevelTagProps) {
  if (name == null || name === '') return <>-</>
  const tone = level != null ? RISK_LEVEL_TONE_MAP[level] ?? 'gray' : 'gray'
  return <StatusTag color={tone}>{name}</StatusTag>
}
