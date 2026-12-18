import { describe, it, expect } from 'vitest'
import { substituteRing } from '../substituteRing'

describe('method 5 substitute-ring', () => {
  it('picks 4 core substitute-tail numbers + 1 repeat + 1 neighbor, all in range', () => {
    const history = [
      [2, 8, 14, 20, 26, 32, 5],
      [1, 7, 13, 19, 25, 31, 6],
      [3, 9, 15, 21, 27, 33, 7],
    ]
    const r = substituteRing.apply(history, 'ssq')
    // 上期尾 2,8,4,0,6,2 → 替尾 7,3,9,5,1,7 → 替尾集 {7,3,9,5,1}
    const subTails = new Set([7, 3, 9, 5, 1])
    expect(r.candidates!.length).toBeGreaterThanOrEqual(4)
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    // 至少 4 个来自替尾号
    const fromSub = r.candidates!.filter(n => subTails.has(n % 10))
    expect(fromSub.length).toBeGreaterThanOrEqual(4)
  })

  it('builds core by last-10 heat, then adds 1 repeat and 1 neighbor', () => {
    const history = [
      [2, 8, 14, 20, 26, 32, 5], // 上期 → 替尾集 {1,3,5,7,9}
      [1, 3, 7, 29, 13, 23, 6],  // 替尾 29×3；9/13/23×2；32 重号×3
      [29, 9, 13, 23, 29, 13, 7],
      [29, 9, 23, 2, 32, 32, 8],
      [9, 13, 23, 3, 7, 29, 9],
      [1, 9, 13, 23, 29, 29, 10],
      [5, 9, 13, 29, 1, 32, 11],
      [7, 13, 23, 9, 3, 29, 12],
      [1, 7, 29, 9, 13, 23, 13],
      [3, 5, 9, 13, 23, 29, 14],
    ]
    const r = substituteRing.apply(history, 'ssq')
    // 替尾号近 10 期热度：29(3) > 09/13/23(2) > 其余(1) → 核心 [29,9,13,23]
    // 重号：上期 2/8/14/20/26/32 中近 10 期最热 = 32（3 次，其余各 1 次）
    // 邻号：最小未选邻号 = 1（2 的 ±1）
    expect(r.candidates).toEqual([1, 9, 13, 23, 29, 32])
    expect(r.note).toContain('替尾集')
  })

  it('returns empty candidates and a note when history is empty', () => {
    const r = substituteRing.apply([], 'ssq')
    expect(r.candidates).toEqual([])
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('uses DLT front range (35) for candidates', () => {
    const history = [
      [2, 8, 14, 21, 30, 2, 8],
      [3, 9, 17, 24, 35, 5, 11],
    ]
    const r = substituteRing.apply(history, 'dlt')
    expect(r.candidates!.every(n => n >= 1 && n <= 35)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(4)
  })

  it('fills up to 6 unique candidates when the substitute pool is thin', () => {
    const history = [
      [10, 13, 20, 23, 26, 30, 5],
      [1, 7, 13, 19, 25, 31, 6],
    ]
    const r = substituteRing.apply(history, 'ssq')
    expect(r.candidates!.length).toBe(6)
    expect(r.candidates).toEqual([...new Set(r.candidates!)].sort((a, b) => a - b))
  })

  it('spreads the core across all three zones when the hottest 4 are all in one zone', () => {
    // 上期尾 1,2,3,4,5,6 → 替尾集 {6,7,8,9,0,1}
    // 热度集中 Z1：1×4, 4/5/7×3；Z2/Z3 全部 ×1 → 裸取前 4 会是 [1,4,5,7]（全在 Z1）
    // 三区分散后应覆盖 Z1/Z2/Z3 三区
    const history = [
      [1, 2, 3, 4, 5, 6, 5],
      [1, 4, 5, 7, 10, 14, 6],
      [1, 4, 7, 16, 25, 26, 7],
      [1, 5, 10, 14, 15, 24, 8],
      [4, 5, 7, 10, 17, 27, 9],
      [2, 7, 10, 15, 24, 26, 10],
      [4, 5, 14, 16, 25, 27, 11],
      [6, 7, 10, 15, 24, 27, 12],
      [2, 4, 16, 17, 25, 26, 13],
      [2, 5, 14, 15, 24, 27, 14],
    ]
    const r = substituteRing.apply(history, 'ssq')
    const subTails = new Set([6, 7, 8, 9, 0, 1])
    const zone = (n: number) => (n <= 11 ? 0 : n <= 22 ? 1 : 2)
    const fromSub = r.candidates!.filter(n => subTails.has(n % 10))
    const zones = new Set(fromSub.map(zone))
    expect(zones.size).toBeGreaterThanOrEqual(3)
  })

  it('is deterministic and exposes the design metadata', () => {
    const history = [
      [2, 8, 14, 20, 26, 32, 5],
      [1, 7, 13, 19, 25, 31, 6],
      [3, 9, 15, 21, 27, 33, 7],
    ]
    const first = substituteRing.apply(history, 'ssq')
    const second = substituteRing.apply(history, 'ssq')
    expect(second.candidates).toEqual(first.candidates)
    expect(substituteRing).toMatchObject({
      id: 'substitute-ring',
      no: 5,
      kind: 'select',
      category: '尾数算术',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
    expect(typeof substituteRing.note).toBe('string')
  })
})
