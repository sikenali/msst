import type { LotteryType, FilterRule, KillRule, SelectRule, BoldRule, MatrixRule } from './types'
import { allKillRules, applyAllKillRules, applySelectedKillRules } from './kill/index'
import { allSelectRules } from './select/index'
import { allBoldRules, runAllBoldRules, crossValidateBold } from './bold/index'
import { allFilters, validateCombination, filterCombinations } from './filters/index'
import { allMatrixRules } from './matrix/index'
import { getMainNums, getBackNums } from './base'
import { getHistoryForRule } from './config'
import { expandNotes, MAX_NOTES } from './combinatorics'
import type { BetMode, BetInput, LotteryNote } from './combinatorics'

export interface EngineConfig {
  type: LotteryType
  enabledKillRuleNames?: string[]
  enabledSelectRuleNames?: string[]
  enabledBoldRuleNames?: string[]
  enabledFilterNames?: string[]
  enabledMatrixRuleNames?: string[]
  blueKillRuleNames?: string[]      // 蓝球/后区杀号
  blueSelectRuleNames?: string[]    // 蓝球/后区选号
  mode?: BetMode                    // 投注模式：single/multiple/dantuo，默认 single
  maxNotes?: number                 // 注数上限，默认 MAX_NOTES
}

export interface EngineResult {
  killed: Set<number>
  candidates: number[]
  boldNumbers: Map<string, number[]>
  boldCross: number[]
  filtered: number[][]
  matrices: Map<string, number[][]>
  validation: { valid: boolean; failedRules: string[] }
  backKilled: Set<number>          // 后区/蓝球杀号结果
  backCandidates: number[]         // 后区/蓝球候选
  finalBack: number[][]            // 最终后区/蓝球组合
  notes: LotteryNote[]             // 展开后的单注列表（按投注模式）
  noteCount: number                // 实际注数（受 maxNotes 截断）
  overLimit: boolean               // 是否超过 maxNotes 上限
}

export class RuleEngine {
  private config: EngineConfig

  constructor(config: EngineConfig) {
    this.config = config
  }

  getKillRules(): KillRule[] {
    if (!this.config.enabledKillRuleNames) return allKillRules
    return allKillRules.filter(r => this.config.enabledKillRuleNames!.includes(r.name))
  }

  getSelectRules(): SelectRule[] {
    if (!this.config.enabledSelectRuleNames) return allSelectRules
    return allSelectRules.filter(r => this.config.enabledSelectRuleNames!.includes(r.name))
  }

  getBoldRules(): BoldRule[] {
    if (!this.config.enabledBoldRuleNames) return allBoldRules
    return allBoldRules.filter(r => this.config.enabledBoldRuleNames!.includes(r.name))
  }

  getFilters(): FilterRule[] {
    if (!this.config.enabledFilterNames) return allFilters
    return allFilters.filter(r => this.config.enabledFilterNames!.includes(r.name))
  }

  getMatrixRules(): MatrixRule[] {
    if (!this.config.enabledMatrixRuleNames) return allMatrixRules
    return allMatrixRules.filter(r => this.config.enabledMatrixRuleNames!.includes(r.name))
  }

  execute(history: number[][], notes: number = 5): EngineResult {
    const range = this.config.type === 'ssq' ? 33 : 35
    const pickCount = this.config.type === 'ssq' ? 6 : 5
    const backRange = this.config.type === 'ssq' ? 16 : 12
    const backPick = this.config.type === 'ssq' ? 1 : 2

    // ===== 前区/红球处理 =====
    const killRules = this.getKillRules()
    const killed = killRules.length > 0
      ? applyAllKillRules(killRules, history, range, this.config.type)
      : new Set<number>()

    let candidates: number[] = []
    const selectRules = this.getSelectRules()
    if (selectRules.length > 0) {
      // 仅显式多选时合并；默认（未配置 enabledSelectRuleNames → 返回全部规则）仍取第一条，保持既有行为
      if (this.config.enabledSelectRuleNames && selectRules.length > 1) {
        candidates = this.mergeRuleOutputs(selectRules, history, range, killed)
      } else {
        const h = getHistoryForRule(history, selectRules[0].name)
        const result = selectRules[0].apply(h, range, this.config.type)
        candidates = result.output.filter((n: number) => !killed.has(n))
      }
    } else {
      candidates = Array.from({ length: range }, (_, i) => i + 1)
        .filter(n => !killed.has(n))
    }

    if (candidates.length < pickCount) {
      const allNums = Array.from({ length: range }, (_, i) => i + 1)
      const extra = allNums.filter(n => !candidates.includes(n)).sort(() => Math.random() - 0.5)
      candidates.push(...extra.slice(0, pickCount - candidates.length))
    }

    const boldNumbers = runAllBoldRules(history)
    const boldCross = crossValidateBold(history)

    const filters = this.getFilters()
    const allCombos = this.generateCombinations(candidates.slice(0, Math.min(12, candidates.length)), pickCount)
    const filtered = filters.length > 0
      ? filterCombinations(allCombos, this.config.type, filters.map(f => f.name))
      : allCombos

    const finalCombos = filtered.length > 0 ? filtered : allCombos

    const matrices = new Map<string, number[][]>()
    for (const matrix of this.getMatrixRules()) {
      matrices.set(matrix.name, matrix.apply(candidates.slice(0, Math.min(9, candidates.length)), pickCount, ''))
    }

    const validation = filtered.length > 0
      ? validateCombination(filtered[0], this.config.type, this.config.enabledFilterNames)
      : { valid: true, failedRules: [] }

    // ===== 后区/蓝球处理 =====
    const backKilled = new Set<number>()
    if (this.config.blueKillRuleNames) {
      const blueKillers = allKillRules.filter(r => this.config.blueKillRuleNames!.includes(r.name))
      const bk = applyAllKillRules(blueKillers, history, backRange, this.config.type)
      for (const n of bk) backKilled.add(n)
    }

    let backCandidates: number[] = []
    if (this.config.blueSelectRuleNames) {
      const blueSelectors = allSelectRules.filter(r => this.config.blueSelectRuleNames!.includes(r.name))
      if (blueSelectors.length > 0) {
        if (blueSelectors.length > 1) {
          backCandidates = this.mergeRuleOutputs(blueSelectors, history, backRange, backKilled)
        } else {
          const bh = getHistoryForRule(history, blueSelectors[0].name)
          const br = blueSelectors[0].apply(bh, backRange, this.config.type)
          backCandidates = br.output.filter((n: number) => !backKilled.has(n))
        }
      }
    }
    if (backCandidates.length < backPick) {
      for (let n = 1; n <= backRange; n++) {
        if (!backKilled.has(n) && !backCandidates.includes(n)) {
          backCandidates.push(n)
        }
        if (backCandidates.length >= backPick + 2) break
      }
    }

    // 生成后区组合
    const finalBack: number[][] = []
    if (backPick === 1) {
      for (const n of backCandidates.slice(0, 3)) finalBack.push([n])
    } else {
      for (let i = 0; i < backCandidates.length && finalBack.length < 6; i++) {
        for (let j = i + 1; j < backCandidates.length && finalBack.length < 6; j++) {
          finalBack.push([backCandidates[i], backCandidates[j]])
        }
      }
    }

    // ===== 引擎组合层：按投注模式展开单注列表 =====
    const front = candidates   // 前区/红球候选池（升序去重）
    const back = backCandidates // 后区/蓝球候选池
    const mode = this.config.mode ?? 'single'
    let input: BetInput
    if (mode === 'single') {
      input = { mode: 'single', front: front.slice(0, pickCount), back: back.slice(0, backPick) }
    } else if (mode === 'multiple') {
      input = { mode: 'multiple', front, back }
    } else {
      const banker = boldCross.length > 0 ? boldCross : ([...boldNumbers.values()][0] ?? [])
      input = { mode: 'dantuo', banker, front: front.filter(n => !banker.includes(n)), back }
    }
    const maxNotes = this.config.maxNotes ?? MAX_NOTES
    const { notes: expandedNotes, noteCount, overLimit } = expandNotes(input, this.config.type, maxNotes)

    return {
      killed, candidates, boldNumbers, boldCross,
      filtered: finalCombos, matrices, validation,
      backKilled, backCandidates, finalBack,
      notes: expandedNotes, noteCount, overLimit,
    }
  }

  /**
   * 按启用顺序合并多条选号规则输出：去重且保持顺序（首条最高优先级），并过滤已杀号。
   */
  private mergeRuleOutputs(rules: SelectRule[], history: number[][], range: number, killed: Set<number>): number[] {
    const seen = new Set<number>()
    const merged: number[] = []
    for (const rule of rules) {
      const h = getHistoryForRule(history, rule.name)
      const result = rule.apply(h, range, this.config.type)
      for (const n of result.output) {
        if (!seen.has(n) && !killed.has(n)) {
          seen.add(n)
          merged.push(n)
        }
      }
    }
    return merged
  }

  private generateCombinations(pool: number[], pick: number): number[][] {
    const result: number[][] = []
    function dfs(start: number, path: number[]) {
      if (path.length === pick) {
        result.push([...path])
        return
      }
      for (let i = start; i < pool.length; i++) {
        path.push(pool[i])
        dfs(i + 1, path)
        path.pop()
      }
    }
    dfs(0, [])
    return result
  }
}

export function createDefaultEngine(type: LotteryType): RuleEngine {
  return new RuleEngine({
    type,
    enabledKillRuleNames: [
      '减法/差值杀号',
      '红一红二减法杀号',
      '龙头杀号',
      '凤尾杀号',
      '龙头+蓝球杀号',
      '龙头与蓝球差值杀号',
      '和值尾数杀号',
      '过热尾数杀号',
      '断区杀号',
      '红蓝联动绝对值杀号',
    ],
    enabledFilterNames: [
      '奇偶过滤',
      '大小过滤',
      '区间过滤',
      '连号过滤',
      '尾数过滤',
      '和值范围过滤',
      '质合比过滤',
    ],
  })
}

export {
  allKillRules,
  applyAllKillRules,
  applySelectedKillRules,
  allSelectRules,
  allBoldRules,
  runAllBoldRules,
  crossValidateBold,
  allFilters,
  validateCombination,
  filterCombinations,
  allMatrixRules,
}
