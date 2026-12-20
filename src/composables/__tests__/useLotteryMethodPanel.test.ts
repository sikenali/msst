import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { generateSSQ, getKilledSet, getMethodPanelSource } from '../useLottery'
import { setActiveMethodId, clearActiveMethod } from '../useMethodPanel'
import { ssqHistoryData } from '../useHistoryData'
import { methodPanelMethods } from '@/rules/methodPanel'
import type { MethodModule } from '@/rules/methodPanel'

const H = [[2, 8, 12, 20, 26, 32, 5]] // 一期：龙头 02 凤尾 32

function draw(blue: number) {
  return { issue: 'test', red: [2, 8, 12, 20, 26, 32], blue }
}

describe('useLottery method panel integration', () => {
  beforeEach(() => { clearActiveMethod(); ssqHistoryData.value = [] })
  afterEach(() => { clearActiveMethod(); ssqHistoryData.value = [] })

  it('returns candidates for a select method (tail-remainder → 10/20/30)', () => {
    setActiveMethodId('tail-remainder') // 方法3
    const src = getMethodPanelSource('ssq', H)
    expect(src!.candidates).toEqual([10, 20, 30])
  })

  it('returns killed for a kill method, never blueKilled (no leak to blue)', () => {
    setActiveMethodId('head-tail-cross') // 方法1
    const src = getMethodPanelSource('ssq', H)
    expect(src!.killed!.size).toBeGreaterThan(0)
    expect([...src!.killed!].every(n => n <= 33)).toBe(true)
    expect(src!.blueKilled).toBeUndefined() // 不泄漏到蓝球/后区
  })

  it('returns notApplicable when method appliesTo excludes current type', () => {
    setActiveMethodId('five-row-seven-col') // 方法6 仅 dlt
    const src = getMethodPanelSource('ssq', H)
    expect(src!.notApplicable).toBe(true)
    expect(src!.candidates).toBeUndefined()
    expect(src!.killed).toBeUndefined()
  })
})

describe('useLottery generation wiring', () => {
  beforeEach(() => { clearActiveMethod(); ssqHistoryData.value = [] })
  afterEach(() => { clearActiveMethod(); ssqHistoryData.value = [] })

  it('injects panel select candidates into the generated main zone', () => {
    setActiveMethodId('tail-remainder')
    ssqHistoryData.value = [draw(5)]
    const result = generateSSQ(1, 'single', 10, 1)
    expect(result[0].red).toHaveLength(10)
    expect(result[0].red).toEqual(expect.arrayContaining([10, 20, 30]))
  })

  it('never leaks main-zone panel kills into the blue zone', () => {
    setActiveMethodId('head-tail-cross')
    ssqHistoryData.value = [draw(5)]
    const main = getKilledSet(33)
    const blue = getKilledSet(16)
    expect(main.size).toBeGreaterThan(0)
    expect(blue.size).toBe(0)
  })

  it('never leaks blue-zone panel kills into the main zone', () => {
    setActiveMethodId('existing-蓝球12杀法')
    ssqHistoryData.value = [draw(5), draw(6), draw(7)]
    const main = getKilledSet(33)
    const blue = getKilledSet(16)
    expect(blue.size).toBeGreaterThan(0)
    expect(main.size).toBe(0)
  })

  it('falls back silently when the active method does not apply to the type', () => {
    setActiveMethodId('five-row-seven-col')
    ssqHistoryData.value = [draw(5)]
    const result = generateSSQ(1, 'single')
    expect(result[0].red).toHaveLength(6)
    expect(result[0].blue).toHaveLength(1)
  })

  it('prefers panel blueCandidates for the blue ball', () => {
    const fake: MethodModule = {
      id: 'fake-blue', no: 999, title: 'fake', category: 'test', kind: 'select',
      appliesTo: ['ssq'], source: 'doc', principle: '', legend: [], note: '',
      apply: () => ({ blueCandidates: [7], note: '' }),
    }
    methodPanelMethods.push(fake)
    try {
      setActiveMethodId('fake-blue')
      const result = generateSSQ(1, 'single')
      expect(result[0].blue).toEqual([7])
    } finally {
      methodPanelMethods.pop()
    }
  })

  it('falls back to the existing path when panel blueCandidates are insufficient', () => {
    const fake: MethodModule = {
      id: 'fake-blue-short', no: 998, title: 'fake', category: 'test', kind: 'select',
      appliesTo: ['ssq'], source: 'doc', principle: '', legend: [], note: '',
      apply: () => ({ blueCandidates: [7], note: '' }),
    }
    methodPanelMethods.push(fake)
    try {
      setActiveMethodId('fake-blue-short')
      const result = generateSSQ(1, 'single', 6, 2)
      expect(result[0].blue).toHaveLength(2)
      expect(result[0].blue).toContain(7)
    } finally {
      methodPanelMethods.pop()
    }
  })
})
