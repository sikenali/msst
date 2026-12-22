import { describe, it, expect } from 'vitest'
import { generateSSQ, generateDLT } from '../useLottery'

describe('generation simplified', () => {
  it('generateSSQ 单式返回 6+1 合法号码', () => {
    const results = generateSSQ(1, 'single')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].red).toHaveLength(6)
    expect(results[0].blue).toHaveLength(1)
    expect(results[0].red.every((n) => n >= 1 && n <= 33)).toBe(true)
    expect(results[0].blue.every((n) => n >= 1 && n <= 16)).toBe(true)
  })

  it('generateDLT 单式返回 5+2 合法号码', () => {
    const results = generateDLT(1, 'single')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].front).toHaveLength(5)
    expect(results[0].back).toHaveLength(2)
    expect(results[0].front.every((n) => n >= 1 && n <= 35)).toBe(true)
    expect(results[0].back.every((n) => n >= 1 && n <= 12)).toBe(true)
  })
})
