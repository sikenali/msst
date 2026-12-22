import { describe, it, expect } from 'vitest'
import { sevenRemainderKill } from '../sevenRemainderKill'

describe('method 4 seven-remainder kill', () => {
  it('kills the least-frequent remainder group (7,14,21,28) when it never appears', () => {
    // 10 期全避开除7余0组（7/14/21/28）
    const history = Array.from({ length: 10 }, () => [1, 2, 3, 4, 5, 6, 8])
    const r = sevenRemainderKill.apply(history, 'ssq')
    expect(r.killed).toContain(7)
    expect(r.killed).toContain(14)
    expect(r.killed).toContain(21)
    expect(r.killed).toContain(28)
  })

  it('returns empty killed and a note when there are fewer than 3 draws', () => {
    const r = sevenRemainderKill.apply([[1, 2, 3, 4, 5, 6]], 'ssq')
    expect(r.killed?.size ?? 0).toBe(0)
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('uses the DLT front range (35) so remainder-0 includes 35', () => {
    const history = Array.from({ length: 10 }, () => [1, 2, 3, 4, 5])
    const r = sevenRemainderKill.apply(history, 'dlt')
    expect(r.killed).toContain(35)
    for (const n of r.killed ?? []) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(35)
    }
  })

  it('merges the next-coldest group when both are idle over the last 3 draws (max 2 groups)', () => {
    // 近 3 期只出余 2/3/4/5/6，余 0 与余 1 都整组轮空；更早的期数里余 0 只出 1 次、余 1 只出 1 次
    const recent = Array.from({ length: 3 }, () => [2, 3, 4, 5, 6, 9])
    const earlier = [
      [7, 2, 3, 4, 5, 6],
      [8, 2, 3, 4, 5, 6],
      [2, 3, 4, 5, 6, 9],
      [2, 3, 4, 5, 6, 9],
      [2, 3, 4, 5, 6, 9],
      [2, 3, 4, 5, 6, 9],
      [2, 3, 4, 5, 6, 9],
    ]
    const r = sevenRemainderKill.apply([...recent, ...earlier], 'ssq')
    expect(r.killed).toContain(7)
    expect(r.killed).toContain(1)
    // 余 0（4 码）+ 余 1（5 码）= 9 码，且不并入第三组
    expect(r.killed?.size).toBe(9)
    expect(r.killed).not.toContain(2)
    expect(r.note).toContain('余 0')
    expect(r.note).toContain('余 1')
  })

  it('explains the sleeping group in the note and is deterministic', () => {
    const history = Array.from({ length: 10 }, () => [1, 2, 3, 4, 5, 6])
    const first = sevenRemainderKill.apply(history, 'ssq')
    const second = sevenRemainderKill.apply(history, 'ssq')
    expect(second.killed).toEqual(first.killed)
    expect(first.note).toContain('休眠组 = 余 0')
  })

  it('only kills main-area numbers and exposes the design metadata', () => {
    const history = Array.from({ length: 10 }, () => [1, 2, 3, 4, 5, 6, 12])
    const r = sevenRemainderKill.apply(history, 'ssq')
    for (const n of r.killed ?? []) {
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(33)
    }
    expect(sevenRemainderKill).toMatchObject({
      id: 'seven-remainder',
      no: 4,
      kind: 'kill',
      category: '尾数算术',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
  })
})
