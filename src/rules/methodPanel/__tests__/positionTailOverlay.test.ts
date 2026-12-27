import { describe, it, expect } from 'vitest'
import { positionTailOverlay } from '../positionTailOverlay'

describe('method 2 position-tail overlay', () => {
  it('picks the most-frequent position-sum tail as golden tail candidates', () => {
    // 需要 >=3 期。上上期、上期 6 红升序同位相加取个位。
    const history = [
      [2, 8, 14, 20, 26, 32, 5],   // 最新
      [1, 7, 13, 19, 25, 31, 6],   // 上期
      [3, 9, 15, 21, 27, 33, 7],   // 上上期（供连续 3 期检查）
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    // 同位和：1+2=3,7+8=15,13+14=27,19+20=39,25+26=51,31+32=63 → 尾 3,5,7,9,1,3；3 出现 2 次最多
    expect(r.candidates).toEqual([3, 13, 23, 33])
  })

  it('returns empty candidates and a note when history is shorter than 2 draws', () => {
    const empty = positionTailOverlay.apply([], 'ssq')
    expect(empty.candidates).toEqual([])
    expect(empty.note.length).toBeGreaterThan(0)

    const one = positionTailOverlay.apply([[2, 8, 14, 20, 26, 32, 5]], 'ssq')
    expect(one.candidates).toEqual([])
    expect(one.note.length).toBeGreaterThan(0)
  })

  it('uses DLT front range (35) for candidates', () => {
    // 前区升序 上期 02/08/14/21/30、最新 03/09/17/24/35
    // 同位和尾：5,7,1,5,5 → 尾 5 出现 3 次最多
    const history = [
      [3, 9, 17, 24, 35, 2, 8],
      [2, 8, 14, 21, 30, 5, 11],
    ]
    const r = positionTailOverlay.apply(history, 'dlt')
    expect(r.candidates).toEqual([5, 15, 25, 35])
  })

  it('breaks a tie by the hotter tail over the last 3 draws', () => {
    // 同位和尾：0,8,4,0,6,4 → 尾 0 与尾 4 各 2 次并列
    // 近 3 期热度：尾 0 = 1（最新期 10），尾 4 = 2（上上期 04/14）→ 取尾 4
    const history = [
      [7, 10, 11, 12, 13, 16, 2],
      [3, 8, 13, 18, 23, 28, 9],
      [4, 9, 14, 17, 22, 25, 11],
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    expect(r.candidates).toEqual([4, 14, 24])
  })

  it('breaks a heat tie by the smaller tail', () => {
    // 同上同位和尾 0 与尾 4 各 2 次并列；近 3 期热度都为 2 → 取尾 0
    const history = [
      [7, 10, 11, 12, 13, 16, 2],
      [3, 8, 13, 18, 23, 28, 9],
      [4, 9, 14, 17, 20, 25, 11],
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    expect(r.candidates).toEqual([10, 20, 30])
  })

  it('drops the golden tail when it has not shown for 3 consecutive draws', () => {
    // 同位和尾：9,7,1,1,6,2 → 黄金胆尾 1；最近 3 期主区均无尾 1 的号
    const history = [
      [2, 4, 5, 14, 18, 30, 3],
      [17, 23, 26, 27, 28, 32, 8],
      [3, 6, 8, 12, 22, 33, 5],
      [1, 7, 11, 15, 21, 31, 6],
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    expect(r.candidates).toEqual([])
    expect(r.note).toContain('1')
  })

  it('keeps the golden tail when it showed in each of the last 3 draws', () => {
    // 同上，但上上期含 21（尾 1）→ 尾 1 近 3 期露面，保留同尾号
    const history = [
      [2, 4, 5, 14, 18, 30, 3],
      [17, 23, 26, 27, 28, 32, 8],
      [3, 6, 8, 12, 21, 33, 5],
      [1, 7, 11, 15, 21, 31, 6],
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    expect(r.candidates).toEqual([1, 11, 21, 31])
  })

  it('is deterministic and exposes the design metadata', () => {
    const history = [
      [2, 8, 14, 20, 26, 32, 5],
      [1, 7, 13, 19, 25, 31, 6],
      [3, 9, 15, 21, 27, 33, 7],
    ]
    const first = positionTailOverlay.apply(history, 'ssq')
    const second = positionTailOverlay.apply(history, 'ssq')
    expect(second.candidates).toEqual(first.candidates)
    expect(positionTailOverlay).toMatchObject({
      id: 'position-tail-overlay',
      no: 2,
      kind: 'select',
      category: '尾数算术',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
  })
})
