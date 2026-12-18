import { describe, it, expect } from 'vitest'
import { nineStepFlow } from '../nineStepFlow'

const history = Array.from({ length: 50 }, (_, i) => [
  1 + i % 10,
  4 + i % 10,
  7 + i % 10,
  11 + i % 6,
  17 + i % 6,
  23 + i % 6,
  1 + i % 9,
])

function acValue(nums: number[]): number {
  const diffs = new Set<number>()
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) diffs.add(Math.abs(nums[i] - nums[j]))
  }
  return diffs.size - (nums.length - 1)
}

describe('method 9 nine-step flow (SSQ only)', () => {
  it('applies only to ssq and produces candidates + 3 blue candidates', () => {
    expect(nineStepFlow.appliesTo).toEqual(['ssq'])
    const r = nineStepFlow.apply(history, 'ssq')
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.blueCandidates!.length).toBeGreaterThanOrEqual(3)
    expect(r.note).toContain('九步')
  })

  it('builds a six-number ticket through the nine-step chain', () => {
    const r = nineStepFlow.apply(history, 'ssq')
    const c = r.candidates!
    expect(c.length).toBe(6)
    const sum = c.reduce((s, v) => s + v, 0)
    const span = Math.max(...c) - Math.min(...c)
    expect(sum).toBeGreaterThanOrEqual(90)
    expect(sum).toBeLessThanOrEqual(120)
    expect(span).toBeGreaterThanOrEqual(22)
    expect(span).toBeLessThanOrEqual(30)
    expect(acValue(c)).toBeGreaterThanOrEqual(3)
    expect(acValue(c)).toBeLessThanOrEqual(10)
    expect(r.blueCandidates!.every(n => n >= 1 && n <= 16)).toBe(true)
    expect(r.note).toContain('三区比')
    expect(r.note).toContain('蓝球')
  })

  it('uses the standard AC definition (distinct diffs − (n−1))', () => {
    const r = nineStepFlow.apply(history, 'ssq')
    // 固定样例 [6,10,11,19,20,33]：去重差值 11 个，标准 AC = 11 − 5 = 6
    expect(acValue(r.candidates!)).toBe(6)
    expect(r.note).toContain('AC 6')
  })

  it('returns empty results with a note when history is too short', () => {
    const r = nineStepFlow.apply(history.slice(0, 39), 'ssq')
    expect(r.candidates).toEqual([])
    expect(r.blueCandidates).toEqual([])
    expect(r.note).toContain('40')
  })

  it('rejects non-ssq types', () => {
    const r = nineStepFlow.apply(history, 'dlt')
    expect(r.candidates).toEqual([])
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('is deterministic for the same input', () => {
    expect(nineStepFlow.apply(history, 'ssq')).toEqual(nineStepFlow.apply(history, 'ssq'))
  })

  it('has the required method metadata', () => {
    expect(nineStepFlow).toMatchObject({
      id: 'nine-step-flow',
      no: 9,
      kind: 'select',
      category: '首尾结构',
      source: 'doc',
      appliesTo: ['ssq'],
    })
    expect(typeof nineStepFlow.note).toBe('string')
    expect(nineStepFlow.legend.some(l => l.color === '#c9a84c')).toBe(true)
  })
})
