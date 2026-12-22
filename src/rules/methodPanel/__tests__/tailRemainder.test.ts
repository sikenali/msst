import { describe, it, expect } from 'vitest'
import { tailRemainder } from '../tailRemainder'

describe('method 3 tail remainder', () => {
  it('candidates are the remainder-tail numbers (32÷2=16 rem 0 → tail 0)', () => {
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = tailRemainder.apply(history, 'ssq')
    expect(r.candidates).toEqual([10, 20, 30])
  })

  it('head=01 时余数恒 0，note 提示防守', () => {
    const history = [[1, 8, 12, 20, 26, 32, 5]]
    const r = tailRemainder.apply(history, 'ssq')
    expect(r.note).toContain('防守')
  })

  it('uses the non-zero remainder as the focus tail and explains it in the note', () => {
    // 龙头 03、凤尾 32 → 32 % 3 = 2 → 重点尾 2
    const history = [[3, 8, 12, 20, 26, 32, 5]]
    const r = tailRemainder.apply(history, 'ssq')
    expect(r.candidates).toEqual([2, 12, 22, 32])
    expect(r.note).toContain('凤尾 32 ÷ 龙头 3 = 余 2 → 重点尾 2')
  })

  it('returns empty candidates and a note when there is no history', () => {
    const r = tailRemainder.apply([], 'ssq')
    expect(r.candidates).toEqual([])
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('uses DLT front range (35) for candidates', () => {
    // 前区升序 06/10/15/22/35 → 35 % 6 = 5 → 重点尾 5
    const history = [[6, 10, 15, 22, 35, 3, 8]]
    const r = tailRemainder.apply(history, 'dlt')
    expect(r.candidates).toEqual([5, 15, 25, 35])
  })

  it('is deterministic and exposes the design metadata', () => {
    const history = [[3, 8, 12, 20, 26, 32, 5]]
    const first = tailRemainder.apply(history, 'ssq')
    const second = tailRemainder.apply(history, 'ssq')
    expect(second.candidates).toEqual(first.candidates)
    expect(tailRemainder).toMatchObject({
      id: 'tail-remainder',
      no: 3,
      kind: 'select',
      category: '尾数算术',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
  })
})
