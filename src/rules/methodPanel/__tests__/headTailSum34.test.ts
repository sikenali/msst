import { describe, it, expect } from 'vitest'
import { headTailSum34 } from '../headTailSum34'

describe('method 7 head-tail sum 34', () => {
  it('uses axis (range+1)/2 and returns head+tail around it for SSQ', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    const r = headTailSum34.apply(history, 'ssq')
    // 轴 17，和 34；候选含头尾，和允许 ±4
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('returns empty candidates with a note when history is too short', () => {
    const r = headTailSum34.apply(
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
    const r = headTailSum34.apply(history, 'dlt')
    expect(r.candidates!.every(n => n >= 1 && n <= 35)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note).toContain('和')
  })

  it('is deterministic for the same input', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    expect(headTailSum34.apply(history, 'ssq').candidates).toEqual(
      headTailSum34.apply(history, 'ssq').candidates,
    )
  })
})
