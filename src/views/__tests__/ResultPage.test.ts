import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ResultPage from '@/views/ResultPage.vue'

// 可变的共享状态：引擎组合注数（模拟 useLottery 暴露的引擎结果）
const h = vi.hoisted(() => ({
  engineNoteCount: { value: 0 },
  engineOverLimit: { value: false },
  generateSSQ: vi.fn(),
  generateDLT: vi.fn(),
  applyDisplayNoteCount: vi.fn(),
}))

vi.mock('@/composables/useUserSelections', async () => {
  const { ref } = await import('vue')
  const userNotes = ref(5)
  const userMode = ref<'single' | 'multiple' | 'dantuo'>('single')
  return {
    useUserSelections: () => ({
      userNotes,
      setNotes: (v: number) => { userNotes.value = v },
      userMode,
      setMode: (v: 'single' | 'multiple' | 'dantuo') => { userMode.value = v },
      clearAll: () => {},
      clearAllIncludingRedBlue: () => {},
    }),
  }
})

vi.mock('@/composables/useLottery', async () => {
  const { ref } = await import('vue')
  return {
    generateSSQ: h.generateSSQ,
    generateDLT: h.generateDLT,
    formatTime: () => '2026-12-18 15:00:00',
    getIssueNumber: () => '26038',
    setIssueNumber: vi.fn(),
    currentIssueNumber: ref(''),
    currentIssuePrefix: ref('260'),
    currentIssueSuffix: ref('038'),
    engineNoteCount: h.engineNoteCount,
    engineOverLimit: h.engineOverLimit,
    applyDisplayNoteCount: h.applyDisplayNoteCount,
  }
})

function mountResultPage(overrides = {}) {
  return mount(ResultPage, {
    props: {
      visible: true,
      lotteryType: 'ssq' as const,
      notes: 5,
      mode: 'single' as const,
      ...overrides,
    },
    global: {
      stubs: {
        PageHeader: true,
        RulesCard: true,
        NumberBall: true,
        CopperCoinIcon: true,
        BaguaFullIcon: true,
        Toast: true,
        KillRulesModal: true,
      },
    },
  })
}

describe('ResultPage 弹框', () => {
  beforeEach(() => {
    h.generateSSQ.mockReset()
    h.generateDLT.mockReset()
    h.applyDisplayNoteCount.mockReset()
    h.engineNoteCount.value = 0
    h.engineOverLimit.value = false
    h.generateSSQ.mockImplementation(() =>
      Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
    )
  })

  it('visible=false 不渲染 overlay', () => {
    expect(mountResultPage({ visible: false }).find('.result-overlay').exists()).toBe(false)
  })

  it('visible=true 渲染 .result-overlay + role=dialog', () => {
    const w = mountResultPage()
    expect(w.find('.result-overlay').exists()).toBe(true)
    expect(w.find('.result-overlay').attributes('role')).toBe('dialog')
    expect(w.find('.result-overlay').attributes('aria-modal')).toBe('true')
  })

  it('点击 backdrop emit close', async () => {
    const w = mountResultPage()
    await w.find('.result-overlay').trigger('click')
    expect(w.emitted('close')).toBeTruthy()
  })

  it('点击面板内部不 emit close', async () => {
    const w = mountResultPage()
    await w.find('.result-panel').trigger('click')
    expect(w.emitted('close')).toBeFalsy()
  })

  it('点击关闭按钮 emit close', async () => {
    const w = mountResultPage()
    await w.find('.result-close').trigger('click')
    expect(w.emitted('close')).toBeTruthy()
  })

  it('浮标「再生成」emit regenerate', async () => {
    const w = mountResultPage()
    const icons = w.findAll('.result-icon-item-h')
    expect(icons.length).toBe(3)
    await icons[1].trigger('click') // save / regenerate / share
    expect(w.emitted('regenerate')).toBeTruthy()
  })
})

describe('ResultPage props 驱动生成', () => {
  beforeEach(() => {
    h.generateSSQ.mockReset()
    h.generateDLT.mockReset()
    h.engineNoteCount.value = 0
    h.engineOverLimit.value = false
    h.generateSSQ.mockImplementation(() =>
      Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
    )
    h.generateDLT.mockImplementation(() =>
      Array.from({ length: 3 }, () => ({ type: 'single', front: [1, 2, 3, 4, 5], back: [1, 2] }))
    )
  })

  it('生成参数来自 props（lotteryType/notes/mode/target 计数）', () => {
    mountResultPage({ notes: 5, mode: 'single', targetRedCount: 7, targetBlueCount: 2 })
    expect(h.generateSSQ).toHaveBeenCalledWith(5, 'single', 7, 2)
    expect(h.generateDLT).not.toHaveBeenCalled()
  })

  it('lotteryType=dlt 走 generateDLT', () => {
    mountResultPage({ lotteryType: 'dlt', notes: 3 })
    expect(h.generateDLT).toHaveBeenCalledWith(3, 'single', undefined, undefined)
    expect(h.generateSSQ).not.toHaveBeenCalled()
  })

  it('visible 由 false 变 true 时重新生成', async () => {
    const w = mountResultPage({ visible: false })
    expect(h.generateSSQ).not.toHaveBeenCalled()
    await w.setProps({ visible: true })
    expect(h.generateSSQ).toHaveBeenCalledTimes(1)
  })

  it('props.notes 变化时按新注数重新生成', async () => {
    const w = mountResultPage({ notes: 5 })
    expect(h.generateSSQ).toHaveBeenCalledWith(5, 'single', undefined, undefined)
    await w.setProps({ notes: 8 })
    expect(h.generateSSQ).toHaveBeenLastCalledWith(8, 'single', undefined, undefined)
  })
})

describe('ResultPage 注数/金额展示（引擎 noteCount 为准）', () => {
  beforeEach(() => {
    h.generateSSQ.mockReset()
    h.generateDLT.mockReset()
    h.engineNoteCount.value = 0
    h.engineOverLimit.value = false
  })

  it('复式：组合注数 = 引擎 noteCount，金额 = noteCount × 2 元', async () => {
    // 用户选 7 红 + 1 蓝（复式）→ 引擎组合层给出 C(7,6)×1 = 7 注
    h.engineNoteCount.value = 7
    h.engineOverLimit.value = false
    h.generateSSQ.mockReturnValue([{ type: 'multiple', red: [1, 2, 3, 4, 5, 6, 7], blue: [1] }])

    const wrapper = mountResultPage({ notes: 1, mode: 'multiple' })
    await flushPromises()

    expect(wrapper.text()).toContain('组合注数')
    expect(wrapper.text()).toContain('7 注')
    expect(wrapper.text()).toContain('14 元') // 7 × 2
  })

  it('复式超过 200 注：显示「注数过多，请减少选号」提示', async () => {
    // 10 红 + 1 蓝（复式）→ C(10,6) = 210 注 > 200 → 超限
    h.engineNoteCount.value = 210
    h.engineOverLimit.value = true
    h.generateSSQ.mockReturnValue([{ type: 'multiple', red: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], blue: [1] }])

    const wrapper = mountResultPage({ notes: 1, mode: 'multiple' })
    await flushPromises()

    expect(wrapper.text()).toContain('注数过多')
    expect(wrapper.text()).toContain('减少选号')
    expect(wrapper.text()).toContain('≤200')
  })

  it('单式：保持既有展示（注数 = 生成单注数，金额 = 注数 × 2 元，不触发超限提示）', async () => {
    h.engineNoteCount.value = 1 // 引擎单式 noteCount 恒为 1，但展示不应使用它
    h.engineOverLimit.value = false
    h.generateSSQ.mockReturnValue(
      Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
    )

    const wrapper = mountResultPage({ notes: 5, mode: 'single' })
    await flushPromises()

    expect(wrapper.text()).toContain('合计 10 元') // 5 注 × 2 元
    expect(wrapper.text()).not.toContain('注数过多')
    expect(wrapper.text()).not.toContain('组合注数') // 单式不显示组合注数行
  })
})
