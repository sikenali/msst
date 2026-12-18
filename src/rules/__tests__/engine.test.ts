import { describe, it, expect } from 'vitest'
import { RuleEngine } from '../engine'
import { allSelectRules } from '../select/index'
import { getHistoryForRule } from '../config'

const hist = [
  [1,2,3,4,5,6,7],
  [8,9,10,11,12,13,14],
  [15,16,17,18,19,20,21],
]

// 足够期数的历史：多数选号规则需要≥5期历史才产出号码
const mergeHist = [
  [1,2,3,4,5,6,7],
  [8,9,10,11,12,13,14],
  [15,16,17,18,19,20,21],
  [22,23,24,25,26,27,28],
  [2,4,6,8,10,12,14],
  [3,6,9,12,15,18,21],
  [5,10,15,20,25,30,33],
  [1,7,13,19,25,31,32],
  [4,8,12,16,20,24,28],
  [6,12,18,24,30,33,2],
  [9,11,13,15,17,19,21],
  [14,16,18,20,22,24,26],
]

function ruleOutput(name: string, hist: number[][], range: number, type: 'ssq' | 'dlt'): number[] {
  const rule = allSelectRules.find(r => r.name === name)!
  return rule.apply(getHistoryForRule(hist, rule.name), range, type).output
}

describe('RuleEngine 组合层', () => {
  it('默认模式 single 产出 1 注且 noteCount=1', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.notes.length).toBe(1)
    expect(r.noteCount).toBe(1)
    expect(r.overLimit).toBe(false)
  })
  it('mode=multiple 产出复式注数', () => {
    const eng = new RuleEngine({ type: 'ssq', mode: 'multiple', maxNotes: 200 })
    const r = eng.execute(hist)
    expect(r.noteCount).toBeGreaterThan(1)
    expect(r.notes.every(n => n.type === 'multiple')).toBe(true)
  })
  it('maxNotes 生效：超过上限 overLimit=true 且 noteCount=maxNotes', () => {
    // 默认 ssq 复式只产 3 注（C(6,6)×3），无法超 5 注上限，故用 dlt（默认产 C(5,5)×C(4,2)=6 注）触发截断
    const eng = new RuleEngine({ type: 'dlt', mode: 'multiple', maxNotes: 5 })
    const r = eng.execute(hist)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(5)
    expect(r.notes.length).toBe(5)
  })
  it('EngineResult 保留既有字段', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.killed).toBeInstanceOf(Set)
    expect(Array.isArray(r.candidates)).toBe(true)
    expect(Array.isArray(r.finalBack)).toBe(true)
  })
})

describe('RuleEngine 多选号规则优先级合并', () => {
  it('前区：多选号规则按启用顺序合并去重，第一条优先', () => {
    const names = ['三点合围选号法', '奖号时钟法']
    // enabledKillRuleNames=[] 避免默认全量杀号规则将候选池清空，聚焦合并行为
    const eng = new RuleEngine({ type: 'ssq', enabledSelectRuleNames: names, enabledKillRuleNames: [] })
    const r = eng.execute(mergeHist)
    // 期望：两规则输出去重并集，第一条在最前
    const expected = [...new Set([...ruleOutput(names[0], mergeHist, 33, 'ssq'), ...ruleOutput(names[1], mergeHist, 33, 'ssq')])]
      .filter(n => !r.killed.has(n))
    expect(r.candidates).toEqual(expected)
  })

  it('后区：多选号规则按启用顺序合并去重', () => {
    const names = ['三点合围选号法', '奇异数定胆选号']
    const eng = new RuleEngine({ type: 'ssq', blueSelectRuleNames: names })
    const r = eng.execute(mergeHist)
    const expected = [...new Set([...ruleOutput(names[0], mergeHist, 16, 'ssq'), ...ruleOutput(names[1], mergeHist, 16, 'ssq')])]
      .filter(n => !r.backKilled.has(n))
    expect(r.backCandidates).toEqual(expected)
  })
})
