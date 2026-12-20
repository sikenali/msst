import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { generateSSQ, generateDLT, getKilledSet, getMethodPanelSource } from '../useLottery'
import { setActiveMethodId, clearActiveMethod, initActiveMethod, activeMethodId } from '../useMethodPanel'
import { ssqHistoryData, dltHistoryData } from '../useHistoryData'
import { methodPanelMethods } from '@/rules/methodPanel'
import type { MethodModule } from '@/rules/methodPanel'
import { allSelectRules } from '@/rules/select/index'
import { allKillRules } from '@/rules/kill/index'
import type { KillRule, SelectRule } from '@/rules/types'
import {
  setSelectRuleNames,
  setKillRuleNames,
  setBoldRuleNames,
  setFilterNames,
  setMatrixRuleName,
} from '@/composables/useRuleEngine'

vi.mock('@/components/toast', () => ({ showToast: vi.fn(), hideToast: vi.fn() }))
import { showToast } from '@/components/toast'

const H = [[2, 8, 12, 20, 26, 32, 5]] // 一期：龙头 02 凤尾 32

function draw(blue: number) {
  return { issue: 'test', red: [2, 8, 12, 20, 26, 32], blue }
}

/** 50 期确定性双色球历史（方法 9 需 ≥40 期） */
function ssqDraws(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    issue: `t${i}`,
    red: [1, 2, 3, 4, 5, 6].map(n => ((n + i) % 33) + 1).sort((a, b) => a - b),
    blue: (i % 16) + 1,
  }))
}

/** 临时注册一个面板方法用于接线测试，用完必须 pop。 */
function fakePanel(id: string, overrides: Partial<MethodModule> = {}): MethodModule {
  return {
    id, no: 900, title: 'fake', category: 'test', kind: 'select',
    appliesTo: ['ssq'], source: 'doc', principle: '', legend: [], note: '',
    apply: () => ({ note: '' }),
    ...overrides,
  }
}

function resetAll() {
  clearActiveMethod()
  ssqHistoryData.value = []
  dltHistoryData.value = []
  setSelectRuleNames([])
  setKillRuleNames([])
  setBoldRuleNames([])
  setFilterNames([])
  setMatrixRuleName('')
  vi.mocked(showToast).mockClear()
}

describe('useLottery method panel integration', () => {
  beforeEach(resetAll)
  afterEach(resetAll)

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

  it('restores the persisted method on a fresh boot (main.ts calls initActiveMethod)', () => {
    // 模拟整页刷新：模块状态清空、localStorage 仍持有已启用方法
    activeMethodId.value = ''
    localStorage.setItem('msst_active_method', 'tail-remainder')
    ssqHistoryData.value = [draw(5)]

    initActiveMethod() // 与 src/main.ts 启动时一致

    expect(activeMethodId.value).toBe('tail-remainder')
    // 不传 history：走未裁剪全量历史；龙头 02 凤尾 32 → 重点尾 0
    expect(getMethodPanelSource('ssq')!.candidates).toEqual([10, 20, 30])
  })

  it('uses untrimmed full history so method 9 reaches its ≥40-draw requirement', () => {
    ssqHistoryData.value = ssqDraws(50)
    setActiveMethodId('nine-step-flow') // 方法9 需 ≥40 期；展示层仍只取 30 期
    const src = getMethodPanelSource('ssq')
    expect(src!.candidates!.length).toBeGreaterThan(0)
  })
})

describe('useLottery generation wiring (SSQ)', () => {
  beforeEach(resetAll)
  afterEach(resetAll)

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

  it('falls back when the active method does not apply to the type', () => {
    setActiveMethodId('five-row-seven-col')
    ssqHistoryData.value = [draw(5)]
    const result = generateSSQ(1, 'single')
    expect(result[0].red).toHaveLength(6)
    expect(result[0].blue).toHaveLength(1)
  })

  it('toasts when the active method is not applicable to the current type', () => {
    setActiveMethodId('five-row-seven-col') // 方法6 仅 dlt
    ssqHistoryData.value = [draw(5)]
    generateSSQ(1, 'single')
    expect(showToast).toHaveBeenCalledWith('当前彩种不适用该方法，已回退默认/现有规则')
  })

  it('does not inject panel select candidates that an active kill rule kills', () => {
    const fakeKill: KillRule = {
      name: 'fake-kill-102030',
      description: '',
      apply: () => new Set([10, 20, 30]),
    }
    allKillRules.push(fakeKill)
    try {
      setActiveMethodId('tail-remainder') // 面板候选 10/20/30
      setKillRuleNames(['fake-kill-102030'])
      ssqHistoryData.value = [draw(5)]
      const result = generateSSQ(1, 'single')
      expect(result[0].red).toHaveLength(6)
      expect(result[0].red).not.toEqual(expect.arrayContaining([10, 20, 30]))
    } finally {
      allKillRules.pop()
    }
  })

  it('routes 红蓝一体同时定位法 to blue candidates, never to the red pool', () => {
    setActiveMethodId('existing-红蓝一体同时定位法')
    ssqHistoryData.value = [{ issue: 'test', red: [1, 5, 10, 15, 20, 25], blue: 12 }]
    const src = getMethodPanelSource('ssq')!
    expect(src.candidates).toBeUndefined() // 蓝号绝不进红球候选池
    expect(src.blueCandidates).toBeInstanceOf(Array)
    const result = generateSSQ(1, 'single')
    expect(result[0].red).toHaveLength(6)
    expect(result[0].blue).toHaveLength(1)
  })

  it('prefers panel blueCandidates for the blue ball', () => {
    methodPanelMethods.push(fakePanel('fake-blue', {
      apply: () => ({ blueCandidates: [7], note: '' }),
    }))
    try {
      setActiveMethodId('fake-blue')
      const result = generateSSQ(1, 'single')
      expect(result[0].blue).toEqual([7])
    } finally {
      methodPanelMethods.pop()
    }
  })

  it('falls back to the existing path when panel blueCandidates are insufficient', () => {
    methodPanelMethods.push(fakePanel('fake-blue-short', {
      apply: () => ({ blueCandidates: [7], note: '' }),
    }))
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

describe('useLottery generation wiring (DLT)', () => {
  beforeEach(resetAll)
  afterEach(resetAll)

  it('injects panel select candidates into the DLT front zone', () => {
    setActiveMethodId('tail-remainder') // 适用 ssq + dlt
    dltHistoryData.value = [{ issue: 'test', front: [2, 8, 12, 20, 26], back: [5, 9] }]
    // 前区 26 ÷ 龙头 2 余 0 → 候选尾 0：10/20/30
    const result = generateDLT(1, 'single', 8, 2)
    expect(result[0].front).toHaveLength(8)
    expect(result[0].front).toEqual(expect.arrayContaining([10, 20, 30]))
  })

  it('prefers panel blueCandidates for the DLT back zone', () => {
    methodPanelMethods.push(fakePanel('fake-dlt-back', {
      appliesTo: ['ssq', 'dlt'],
      apply: () => ({ blueCandidates: [7, 9], note: '' }),
    }))
    try {
      setActiveMethodId('fake-dlt-back')
      const result = generateDLT(1, 'single')
      expect(result[0].back).toEqual([7, 9])
    } finally {
      methodPanelMethods.pop()
    }
  })

  it('routes 后区双子星组合法 to back candidates, never to the front pool', () => {
    dltHistoryData.value = Array.from({ length: 10 }, (_, i) => ({
      issue: `t${i}`,
      front: [1, 2, 3, 4, 5],
      back: i % 2 === 0 ? [1, 7] : [2, 8],
    }))
    setActiveMethodId('existing-后区双子星组合法')
    const src = getMethodPanelSource('dlt')!
    expect(src.candidates).toBeUndefined() // 后区号不进前区候选池
    expect(src.blueCandidates).toEqual([1, 7, 2, 8])
    const result = generateDLT(1, 'single')
    expect(result[0].back).toEqual([1, 7])
  })
})

describe('useLottery generation priority ordering', () => {
  beforeEach(resetAll)
  afterEach(resetAll)

  it('panel candidates take precedence over engine select candidates', () => {
    const fakeSelect: SelectRule = {
      name: 'fake-priority-select',
      description: '',
      bagua: 'qian',
      appliesTo: ['ssq'],
      apply: () => ({
        name: 'fake-priority-select',
        description: '',
        output: [4, 5, 6, 7, 8, 9],
      }),
    }
    allSelectRules.push(fakeSelect)
    methodPanelMethods.push(fakePanel('fake-priority-panel', {
      apply: () => ({ candidates: [10, 20, 30], note: '' }),
    }))
    try {
      setSelectRuleNames(['fake-priority-select'])
      setActiveMethodId('fake-priority-panel')
      // 目标 6 码：面板 10/20/30 先占 3 席，引擎候选只补 4/5/6 → 7/8/9 被挤出
      const result = generateSSQ(1, 'single')
      expect(result[0].red).toEqual([4, 5, 6, 10, 20, 30])
    } finally {
      methodPanelMethods.pop()
      allSelectRules.pop()
    }
  })
})
