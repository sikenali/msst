import { describe, it, expect } from 'vitest'
import { existingRuleMethods } from '../existingRules'
import { allSelectRules } from '@/rules/select/index'
import { allKillRules, applyAllKillRules } from '@/rules/kill/index'
import { allBoldRules } from '@/rules/bold/index'
import { goldenRatioDLTSelect } from '@/rules/select/goldenRatioDLTSelect'
import { twinStarSelect } from '@/rules/select/twinStarSelect'
import { redBlueIntegratedSelect } from '@/rules/select/simultaneous'
import { headTailDiffTailKill, headPlusBlueKill } from '@/rules/kill/headTailKill'
import { fiveRowSevenColKill } from '@/rules/kill/fiveRowSevenColKill'
import { blue12Kill } from '@/rules/kill/blue12Kill'
import { remainder012Kill } from '@/rules/kill/remainderKill'
import { zoneOmissionKill } from '@/rules/kill/zoneKill'
import { sumHalfBold } from '@/rules/bold/sumHalfBold'

const sorted = (set: Set<number>) => [...set].sort((a, b) => a - b)

describe('existing rule wrappers', () => {
  it('wraps all select rules as select methods that forward apply', () => {
    expect(existingRuleMethods.length).toBeGreaterThan(0)
    const prime = existingRuleMethods.find(m => m.existingRuleName === '质合数螺旋选号法')
    expect(prime).toBeDefined()
    expect(prime!.kind).toBe('select')
    const r = prime!.apply([[2, 3, 5, 7, 11, 13, 4], [1, 4, 9, 16, 25, 33, 2]], 'ssq')
    expect(Array.isArray(r.candidates)).toBe(true)
  })

  it('wraps every select/kill/bold rule exactly once', () => {
    expect(existingRuleMethods.length).toBe(
      allSelectRules.length + allKillRules.length + allBoldRules.length,
    )
    const names = existingRuleMethods.map(m => m.existingRuleName)
    expect(new Set(names).size).toBe(names.length)

    for (const rule of allSelectRules) {
      const m = existingRuleMethods.find(x => x.existingRuleName === rule.name)
      expect(m, rule.name).toBeDefined()
      expect(m!.kind).toBe('select')
      expect(m!.source).toBe('existing')
    }
    for (const rule of allKillRules) {
      const m = existingRuleMethods.find(x => x.existingRuleName === rule.name)
      expect(m, rule.name).toBeDefined()
      expect(m!.kind).toBe('kill')
      expect(m!.source).toBe('existing')
    }
    for (const rule of allBoldRules) {
      const m = existingRuleMethods.find(x => x.existingRuleName === rule.name)
      expect(m, rule.name).toBeDefined()
      expect(m!.kind).toBe('select')
      expect(m!.source).toBe('existing')
    }
  })

  it('forwards select output to candidates', () => {
    const m = existingRuleMethods.find(
      x => x.existingRuleName === goldenRatioDLTSelect.name,
    )!
    const history = [[1, 8, 15, 22, 29, 3, 9]]
    const r = m.apply(history, 'dlt')
    expect(r.candidates).toEqual(goldenRatioDLTSelect.apply(history, 35, 'dlt').output)
  })

  it('forwards kill output to killed, restricted to the main range', () => {
    const m = existingRuleMethods.find(
      x => x.existingRuleName === headTailDiffTailKill.name,
    )!
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = m.apply(history, 'ssq')
    const expected = headTailDiffTailKill.apply(history, 33, 'ssq')
    expect([...r.killed!].sort((a, b) => a - b)).toEqual(
      [...expected].sort((a, b) => a - b),
    )
    for (const n of r.killed!) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(33)
    }
  })

  it('forwards bold output to candidates', () => {
    const m = existingRuleMethods.find(x => x.existingRuleName === sumHalfBold.name)!
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = m.apply(history, 'ssq')
    expect(r.candidates).toEqual(sumHalfBold.apply(history))
  })

  it('routes 蓝球12杀法 output to blueKilled only, never main-zone killed', () => {
    const m = existingRuleMethods.find(x => x.existingRuleName === blue12Kill.name)!
    const history = [
      [2, 8, 12, 20, 26, 32, 5],
      [3, 9, 14, 21, 27, 31, 8],
      [4, 10, 16, 22, 28, 30, 11],
    ]
    const r = m.apply(history, 'ssq')
    expect(r.blueKilled).toBeInstanceOf(Set)
    expect(r.blueKilled!.size).toBeGreaterThan(0)
    expect(r.killed).toBeUndefined()
    const expected = blue12Kill.apply(history, 33, 'ssq')
    expect([...r.blueKilled!].sort((a, b) => a - b)).toEqual(
      [...expected].sort((a, b) => a - b),
    )
    for (const n of r.blueKilled!) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(16)
    }
  })

  it('keeps 龙头+蓝球杀号 in main-zone killed (blue input, not blue output)', () => {
    const m = existingRuleMethods.find(
      x => x.existingRuleName === headPlusBlueKill.name,
    )!
    const r = m.apply([[2, 8, 12, 20, 26, 32, 5]], 'ssq')
    expect(r.killed).toBeInstanceOf(Set)
    expect(r.killed!.size).toBeGreaterThan(0)
    expect(r.blueKilled).toBeUndefined()
    expect(m.appliesTo).toEqual(['ssq', 'dlt'])
  })

  it('routes 后区双子星组合法 output to blueCandidates (DLT back), never main candidates', () => {
    const m = existingRuleMethods.find(x => x.existingRuleName === twinStarSelect.name)!
    expect(m.kind).toBe('select')
    expect(m.appliesTo).toEqual(['dlt'])
    expect(m.note).toContain('后区')
    const history = Array.from({ length: 10 }, (_, i) => [
      1, 2, 3, 4, 5,
      i % 2 === 0 ? 1 : 2,
      i % 2 === 0 ? 7 : 8,
    ])
    const r = m.apply(history, 'dlt')
    expect(r.candidates).toBeUndefined()
    expect(r.blueCandidates).toEqual([1, 7, 2, 8])
    for (const n of r.blueCandidates!) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(12)
    }
  })

  it('routes 红蓝一体同时定位法 output to blueCandidates (SSQ blue), never main candidates', () => {
    const m = existingRuleMethods.find(
      x => x.existingRuleName === redBlueIntegratedSelect.name,
    )!
    expect(m.kind).toBe('select')
    expect(m.appliesTo).toEqual(['ssq'])
    expect(m.note).toContain('蓝')
    // 与规则引擎一致：按规则周期裁剪历史后转发（该规则周期为 1，故此处输出为空，但绝无主区候选）
    const history = [[1, 5, 10, 15, 20, 25, 12]]
    const r = m.apply(history, 'ssq')
    expect(r.candidates).toBeUndefined()
    expect(r.blueCandidates).toBeInstanceOf(Array)
    for (const n of r.blueCandidates!) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(16)
    }
  })

  it('012路杀号 wrapper trims history like the rule engine', () => {
    const history = [
      [3, 6, 9, 12, 15, 18, 1],
      [1, 2, 4, 5, 7, 8, 2],
      [1, 2, 4, 5, 7, 8, 3],
      [21, 24, 27, 30, 33, 1, 2],
      [21, 24, 27, 30, 33, 1, 3],
      [21, 24, 27, 30, 33, 1, 4],
      [21, 24, 27, 30, 33, 1, 5],
      [21, 24, 27, 30, 33, 1, 6],
    ]
    const m = existingRuleMethods.find(x => x.existingRuleName === remainder012Kill.name)!
    const wrapper = m.apply(history, 'ssq')
    const engine = applyAllKillRules([remainder012Kill], history, 33, 'ssq')
    expect(wrapper.killed!.size).toBeGreaterThan(0)
    expect(sorted(wrapper.killed!)).toEqual(sorted(engine))
    // 未裁剪会得到不同结果（说明测试确实钉住了裁剪行为）
    expect(sorted(remainder012Kill.apply(history, 33, 'ssq'))).not.toEqual(sorted(engine))
  })

  it('区间遗漏杀号 wrapper trims history like the rule engine', () => {
    const history = [
      [1, 2, 3, 4, 5, 6, 7],
      [8, 9, 10, 1, 2, 3, 4],
      [12, 13, 14, 15, 16, 17, 5],
      [23, 24, 25, 26, 27, 28, 6],
      [12, 13, 14, 15, 16, 17, 7],
      [23, 24, 25, 26, 27, 29, 8],
      [12, 13, 14, 15, 16, 17, 9],
      [23, 24, 25, 26, 27, 30, 10],
    ]
    const m = existingRuleMethods.find(x => x.existingRuleName === zoneOmissionKill.name)!
    const wrapper = m.apply(history, 'ssq')
    const engine = applyAllKillRules([zoneOmissionKill], history, 33, 'ssq')
    expect(wrapper.killed!.size).toBeGreaterThan(0)
    expect(sorted(wrapper.killed!)).toEqual(sorted(engine))
    expect(sorted(zoneOmissionKill.apply(history, 33, 'ssq'))).not.toEqual(sorted(engine))
  })

  it('exposes wrapper metadata (source, id, no, category, appliesTo, principle)', () => {
    const five = existingRuleMethods.find(
      x => x.existingRuleName === fiveRowSevenColKill.name,
    )!
    expect(five).toMatchObject({
      id: `existing-${fiveRowSevenColKill.name}`,
      title: fiveRowSevenColKill.name,
      category: '图阵幻方',
      kind: 'kill',
      appliesTo: ['dlt'],
      source: 'existing',
      existingRuleName: fiveRowSevenColKill.name,
      principle: fiveRowSevenColKill.description,
    })

    const blue = existingRuleMethods.find(x => x.existingRuleName === blue12Kill.name)!
    expect(blue.category).toBe('现有规则')
    expect(blue.appliesTo).toEqual(['ssq'])

    const bold = existingRuleMethods.find(x => x.existingRuleName === sumHalfBold.name)!
    expect(bold.category).toBe('现有规则')
    expect(bold.appliesTo).toEqual(['ssq'])

    const nos = existingRuleMethods.map(m => m.no)
    expect(new Set(nos).size).toBe(nos.length)
    for (const no of nos) expect(no).toBeGreaterThanOrEqual(100)
  })
})
