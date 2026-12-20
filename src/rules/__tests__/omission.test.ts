import { describe, it, expect } from 'vitest'
import { computeOmissions } from '../omission'

describe('computeOmissions', () => {
  it('当期出现遗漏=0，越久远越大（history[0] 为最新一期）', () => {
    // 与规则引擎约定一致：history[0]=当期, history[1]=上一期, history[2]=两期前
    const history = [[1,2,3], [4,5,6], [1,7,8]]
    const m = computeOmissions(history, 8)
    expect(m.get(1)).toBe(0)   // 当期出现（history[0]）
    expect(m.get(4)).toBe(1)   // 上一期出现（history[1]）
    expect(m.get(7)).toBe(2)   // 两期前出现（history[2]）
    expect(m.get(8)).toBe(2)   // 两期前出现
    expect(m.get(2)).toBe(0)   // 当期出现
  })
  it('从未出现 = history.length', () => {
    const history = [[1,2,3]]
    const m = computeOmissions(history, 5)
    expect(m.get(4)).toBe(1)
    expect(m.get(5)).toBe(1)
  })
  it('空历史：所有号码遗漏 = 0', () => {
    const m = computeOmissions([], 5)
    expect(m.size).toBe(5)
    for (const n of [1, 2, 3, 4, 5]) expect(m.get(n)).toBe(0)
  })
})
