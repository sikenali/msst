import type { BoldRule, KillRule, LotteryType, SelectRule } from '@/rules/types'
import { allKillRules } from '@/rules/kill/index'
import { allSelectRules } from '@/rules/select/index'
import { allBoldRules } from '@/rules/bold/index'
import type { MethodModule } from './types'
import { mainRange } from './util'

/** 现有规则名 → 面板类别。五行/七列矩阵归入图阵幻方，其余（含蓝球）归入现有规则。 */
function categoryOf(name: string): string {
  if (name.includes('五行') || name.includes('七列')) return '图阵幻方'
  if (name.includes('蓝球')) return '现有规则'
  return '现有规则'
}

interface ExistingRuleMeta {
  name: string
  description: string
  appliesTo?: LotteryType[]
}

/** 三条规则库共有的元数据，转成 MethodModule 的前半部分。 */
function metadata(rule: ExistingRuleMeta, no: number) {
  return {
    id: `existing-${rule.name}`,
    no,
    title: rule.name,
    category: categoryOf(rule.name),
    appliesTo: rule.appliesTo ?? (['ssq', 'dlt'] as LotteryType[]),
    source: 'existing' as const,
    existingRuleName: rule.name,
    principle: rule.description,
    legend: [],
  }
}

/** 选号规则：RuleResult.output（number[]）→ candidates。 */
function wrapSelect(rule: SelectRule, no: number): MethodModule {
  return {
    ...metadata(rule, no),
    kind: 'select',
    note: `复用现有规则「${rule.name}」`,
    apply(history, type) {
      const { output } = rule.apply(history, mainRange(type), type)
      return {
        candidates: output,
        note: `复用现有规则「${rule.name}」→ ${output.length} 个候选`,
      }
    },
  }
}

/** 杀号规则：Set<number> → killed（按主区 range 调用，只涉及主区）。 */
function wrapKill(rule: KillRule, no: number): MethodModule {
  return {
    ...metadata(rule, no),
    kind: 'kill',
    note: `复用现有规则「${rule.name}」`,
    apply(history, type) {
      const killed = rule.apply(history, mainRange(type), type)
      return {
        killed,
        note: `复用现有规则「${rule.name}」→ 杀 ${killed.size} 码`,
      }
    },
  }
}

/** 定胆规则：number[] → candidates（bold.apply 只接收 history）。 */
function wrapBold(rule: BoldRule, no: number): MethodModule {
  return {
    ...metadata(rule, no),
    kind: 'select',
    note: `复用现有规则「${rule.name}」`,
    apply(history) {
      const candidates = rule.apply(history)
      return {
        candidates,
        note: `复用现有规则「${rule.name}」→ ${candidates.length} 个候选`,
      }
    },
  }
}

const methods: MethodModule[] = []
let nextNo = 100

for (const rule of allSelectRules) methods.push(wrapSelect(rule, nextNo++))
for (const rule of allKillRules) methods.push(wrapKill(rule, nextNo++))
for (const rule of allBoldRules) methods.push(wrapBold(rule, nextNo++))

/** 现有规则库的完整包装：选号 → 杀号 → 定胆，编号从 100 起。 */
export const existingRuleMethods: MethodModule[] = methods
