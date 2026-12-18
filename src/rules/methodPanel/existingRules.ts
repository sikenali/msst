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

/** 唯一按蓝球区（1-16）出号的杀号规则；其输出必须走 blueKilled 而非主区 killed。 */
const BLUE_KILL_RULE_NAME = '蓝球12杀法'

/**
 * 杀号规则：Set<number> → killed（按主区 range 调用，只涉及主区）。
 * 例外：「蓝球12杀法」杀的是蓝球 1-16，输出进 blueKilled，且只适用双色球
 * （1-16 超出大乐透后区 1-12）。注意不能用 includes('蓝球') 判断：
 * 「龙头+蓝球杀号」「龙头与蓝球差值杀号」是消费蓝球输入的主区杀号，仍走 killed。
 */
function wrapKill(rule: KillRule, no: number): MethodModule {
  const isBlueKill = rule.name === BLUE_KILL_RULE_NAME
  return {
    ...metadata(rule, no),
    appliesTo: isBlueKill
      ? (['ssq'] as LotteryType[])
      : (rule.appliesTo ?? (['ssq', 'dlt'] as LotteryType[])),
    kind: 'kill',
    note: `复用现有规则「${rule.name}」`,
    apply(history, type) {
      const output = rule.apply(history, mainRange(type), type)
      if (isBlueKill) {
        return {
          blueKilled: output,
          note: `复用现有规则「${rule.name}」→ 杀 ${output.size} 个蓝码`,
        }
      }
      return {
        killed: output,
        note: `复用现有规则「${rule.name}」→ 杀 ${output.size} 码`,
      }
    },
  }
}

/** 定胆规则：number[] → candidates（bold.apply 只接收 history）。 */
function wrapBold(rule: BoldRule, no: number): MethodModule {
  return {
    ...metadata(rule, no),
    // 所有 bold 规则内部硬编码 getMainNums(..., 'ssq')，不能用于大乐透（会把后区当主区）。
    appliesTo: rule.appliesTo ?? (['ssq'] as LotteryType[]),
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
