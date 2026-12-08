/**
 * 生活习惯字段联动规则（纯逻辑，不含 UI）
 * 主字段取到「无/不」语义时，其派生字段没有意义，需要在表单里清空并禁用，保存时也不提交。
 * - 吸烟情况「从不」→ 每日吸烟量、吸烟年数
 * - 饮酒情况「不饮酒」→ 饮酒类型
 * - 运动习惯「不运动」→ 运动方式、运动频率、运动时长
 * 取值口径见 swagger：smoking_status 1=从不 2=已戒烟 3=当前吸烟；
 * drink_status 1=不饮酒 2=偶尔 3=经常 4=酗酒；exercise_habit 1=规律运动 2=偶尔运动 3=不运动。
 */
import type { ArchiveEnumOption, ArchiveEnumOptions } from '@/api/modules/health-archive'

/** 联动派生字段配置：hint 用于禁用态占位提示，说明为什么不用填。 */
export interface LifestyleLinkDependent {
  name: string
  hint: string
}

export interface LifestyleLinkRule {
  /** 主字段名 */
  field: string
  /** 后端常量取值 */
  inactiveValue: number
  /** 字典 label 关键词兜底：后端调整枚举取值顺序时仍能命中 */
  inactiveLabel: RegExp
  dependents: LifestyleLinkDependent[]
}

export const LIFESTYLE_LINK_RULES: LifestyleLinkRule[] = [
  {
    field: 'smoking_status',
    inactiveValue: 1,
    inactiveLabel: /从不/,
    dependents: [
      { name: 'smoke_daily', hint: '选择「从不吸烟」时无需填写' },
      { name: 'smoke_years', hint: '选择「从不吸烟」时无需填写' },
    ],
  },
  {
    field: 'drink_status',
    inactiveValue: 1,
    inactiveLabel: /不饮/,
    dependents: [{ name: 'drink_type', hint: '选择「不饮酒」时无需填写' }],
  },
  {
    field: 'exercise_habit',
    inactiveValue: 3,
    inactiveLabel: /不运动/,
    dependents: [
      { name: 'exercise_type', hint: '选择「不运动」时无需填写' },
      { name: 'exercise_freq', hint: '选择「不运动」时无需填写' },
      { name: 'exercise_duration', hint: '选择「不运动」时无需填写' },
    ],
  },
]

/** 派生字段名 → 禁用态提示文案 */
export const LIFESTYLE_LINK_HINTS: Record<string, string> = Object.fromEntries(
  LIFESTYLE_LINK_RULES.flatMap((rule) => rule.dependents.map((item) => [item.name, item.hint])),
)

/** 主字段当前取值是否落在「无/不」语义：先比常量值，再用字典 label 兜底。 */
export function isInactiveLinkValue(
  rule: LifestyleLinkRule,
  options: ArchiveEnumOption[] | undefined,
  value: unknown,
) {
  if (value == null || value === '') return false
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return false
  const label = options?.find((option) => option.value === numeric)?.label ?? ''
  return numeric === rule.inactiveValue || rule.inactiveLabel.test(label)
}

/** 按主字段取值计算派生字段的禁用态（key 为字段名）。 */
export function buildInactiveMap(
  values: Record<string, unknown>,
  enumOptions: ArchiveEnumOptions,
): Record<string, boolean> {
  const map: Record<string, boolean> = {}
  LIFESTYLE_LINK_RULES.forEach((rule) => {
    const inactive = isInactiveLinkValue(rule, enumOptions[rule.field], values[rule.field])
    rule.dependents.forEach((dependent) => {
      map[dependent.name] = inactive
    })
  })
  return map
}

/** 当前需要清空 / 禁用的派生字段名列表。 */
export function inactiveDependentNames(inactiveMap: Record<string, boolean>): string[] {
  return LIFESTYLE_LINK_RULES.flatMap((rule) =>
    inactiveMap[rule.dependents[0].name] ? rule.dependents.map((dependent) => dependent.name) : [],
  )
}

/**
 * 保存前清洗：主字段为「无/不」语义时剔除派生字段，
 * 避免禁用字段仍带历史值（例如先填了每日吸烟量，再把状态改成从不）提交给后端。
 */
export function stripInactiveLifestyle<T extends object>(values: T, enumOptions: ArchiveEnumOptions): T {
  const next = { ...values } as Record<string, unknown>
  inactiveDependentNames(buildInactiveMap(next, enumOptions)).forEach((name) => {
    delete next[name]
  })
  return next as T
}
