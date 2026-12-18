import { describe, it, expect } from 'vitest'
import { existingRuleMethods } from '../existingRules'
import { allSelectRules } from '@/rules/select/index'
import { allKillRules } from '@/rules/kill/index'
import { allBoldRules } from '@/rules/bold/index'
import { goldenRatioDLTSelect } from '@/rules/select/goldenRatioDLTSelect'
import { headTailDiffTailKill, headPlusBlueKill } from '@/rules/kill/headTailKill'
import { fiveRowSevenColKill } from '@/rules/kill/fiveRowSevenColKill'
import { blue12Kill } from '@/rules/kill/blue12Kill'
import { sumHalfBold } from '@/rules/bold/sumHalfBold'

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
