import { describe, it, expect } from 'vitest'
import { headTailCrossKill } from '../headTailCrossKill'

describe('method 1 head-tail-cross kill', () => {
  it('kills 合尾 and 跨尾 whole tails for SSQ example 02/32', () => {
    // history[0] 最新一期：主区升序后龙头 02、凤尾 32
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = headTailCrossKill.apply(history, 'ssq')
    // 合尾=(2+32)%10=4，跨尾=(32-2)%10=0 → 杀尾 4 和 0 全部号
    expect(r.killed).toContain(4)
    expect(r.killed).toContain(14)
    expect(r.killed).toContain(24)
    expect(r.killed).toContain(10)
    expect(r.killed).toContain(20)
    expect(r.killed).toContain(30)
    expect(r.killed!.size).toBe(6)
  })

  it('returns empty killed and a note when history is empty', () => {
    const r = headTailCrossKill.apply([], 'ssq')
    expect(r.killed!.size).toBe(0)
    expect(r.note.length).toBeGreaterThan(0)
  })

  it('uses DLT front range (35) when type is dlt', () => {
    // 前区升序：龙头 02、凤尾 35 → 合尾 7、跨尾 3
    const history = [[2, 9, 17, 24, 35, 3, 11]]
    const r = headTailCrossKill.apply(history, 'dlt')
    expect(r.killed).toContain(7)
    expect(r.killed).toContain(17)
    expect(r.killed).toContain(27)
    expect(r.killed).not.toContain(35) // 35%10=5，不属于合尾7或跨尾3
    expect(r.killed).toContain(3)
    expect(r.killed).toContain(13)
    expect(r.killed).toContain(23)
    expect(r.killed).toContain(33)
    expect(r.killed!.size).toBe(7)
  })
})
