import { describe, it, expect } from 'vitest'
import { fiveRowSevenCol } from '../fiveRowSevenCol'
import { fiveRowSevenColKill } from '@/rules/kill/fiveRowSevenColKill'

describe('method 6 five-row-seven-col (DLT only)', () => {
  it('delegates to existing fiveRowSevenColKill and only applies to dlt', () => {
    expect(fiveRowSevenCol.appliesTo).toEqual(['dlt'])
    const history = [[1, 8, 15, 22, 29, 3, 9], [2, 9, 16, 23, 30, 4, 10], [3, 10, 17, 24, 31, 5, 11]]
    const r = fiveRowSevenCol.apply(history, 'dlt')
    // 现有规则杀近 3 期 ≤1 次出号的行/列
    expect(r.killed!.size).toBeGreaterThan(0)
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('matches the existing rule output exactly and kills only 前区 1..35', () => {
    const history = [[1, 8, 15, 22, 29, 3, 9], [2, 9, 16, 23, 30, 4, 10], [3, 10, 17, 24, 31, 5, 11]]
    const r = fiveRowSevenCol.apply(history, 'dlt')
    const expected = fiveRowSevenColKill.apply(history, 35, 'dlt')
    expect([...r.killed!].sort((a, b) => a - b)).toEqual([...expected].sort((a, b) => a - b))
    for (const n of r.killed!) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(35)
    }
  })

  it('returns empty killed + dlt-only note for ssq', () => {
    const r = fiveRowSevenCol.apply([[1, 2, 3, 4, 5, 6, 7]], 'ssq')
    expect(r.killed!.size).toBe(0)
    expect(r.note).toContain('仅适用大乐透')
  })

  it('exposes the documented metadata', () => {
    expect(fiveRowSevenCol).toMatchObject({
      id: 'five-row-seven-col',
      no: 6,
      title: '五行七列杀号',
      category: '图阵幻方',
      kind: 'kill',
      appliesTo: ['dlt'],
      source: 'doc',
      existingRuleName: fiveRowSevenColKill.name,
    })
    expect(typeof fiveRowSevenCol.note).toBe('string')
    expect(fiveRowSevenCol.legend.some(l => l.color === '#d94f4f')).toBe(true)
  })

  it('is deterministic (no randomness)', () => {
    const history = [[1, 8, 15, 22, 29, 3, 9], [2, 9, 16, 23, 30, 4, 10], [3, 10, 17, 24, 31, 5, 11]]
    const a = fiveRowSevenCol.apply(history, 'dlt')
    const b = fiveRowSevenCol.apply(history, 'dlt')
    expect([...a.killed!].sort((x, y) => x - y)).toEqual([...b.killed!].sort((x, y) => x - y))
  })
})
