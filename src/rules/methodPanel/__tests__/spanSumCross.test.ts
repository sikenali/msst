import { describe, it, expect } from 'vitest'
import { spanSumCross } from '../spanSumCross'

describe('method 8 span+sum cross', () => {
  it('solves B-A=span, A+B=sum from core midpoints, in-range candidates', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    const r = spanSumCross.apply(history, 'ssq')
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note).toContain('差')
    expect(r.note).toContain('和')
    // 精确 pin：A=6、B=28，按区间 2:2:2 + 奇偶 3:3 填充 → [5,6,12,13,23,28]
    expect(r.candidates).toEqual([5, 6, 12, 13, 23, 28])
    expect(r.note).toContain('龙头 6')
    expect(r.note).toContain('凤尾 28')
    const zones = [0, 0, 0]
    for (const n of r.candidates!) zones[Math.floor((n - 1) / 11)]++
    expect(zones).toEqual([2, 2, 2])
    expect(r.candidates!.filter(n => n % 2 === 0).length).toBe(3)
  })

  it('returns empty candidates with a note when history is too short', () => {
    const r = spanSumCross.apply(
      [
        [1, 7, 13, 19, 25, 31, 8],
        [2, 8, 14, 20, 26, 32, 6],
        [3, 9, 15, 21, 27, 33, 5],
        [4, 10, 16, 22, 28, 30, 7],
      ],
      'ssq',
    )
    expect(r.candidates).toEqual([])
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('handles DLT range and keeps candidates within 1..35', () => {
    const history = [
      [1, 7, 13, 19, 25, 3, 4],
      [2, 8, 14, 20, 26, 5, 6],
      [3, 9, 15, 21, 27, 7, 8],
      [4, 10, 16, 22, 28, 9, 10],
      [5, 11, 17, 23, 29, 11, 12],
    ]
    const r = spanSumCross.apply(history, 'dlt')
    expect(r.candidates!.every(n => n >= 1 && n <= 35)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note).toContain('差')
    expect(r.note).toContain('和')
    // DLT：A=8、B=28，三区 1-12/13-24/25-35，2:2:2 + 3:3 → [7,8,13,14,25,28]
    expect(r.candidates).toEqual([7, 8, 13, 14, 25, 28])
    const zones = [0, 0, 0]
    for (const n of r.candidates!) zones[Math.floor((n - 1) / 12)]++
    expect(zones).toEqual([2, 2, 2])
    expect(r.candidates!.filter(n => n % 2 === 0).length).toBe(3)
  })

  it('is deterministic for the same input', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    expect(spanSumCross.apply(history, 'ssq').candidates).toEqual(
      spanSumCross.apply(history, 'ssq').candidates,
    )
  })

  it('has the required method metadata', () => {
    expect(spanSumCross).toMatchObject({
      id: 'span-sum-cross',
      no: 8,
      kind: 'select',
      category: '首尾结构',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
    expect(typeof spanSumCross.note).toBe('string')
    expect(spanSumCross.legend.some(l => l.color === '#c9a84c')).toBe(true)
  })
})
