import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ResultPage from '@/views/ResultPage.vue'

// 可变的共享状态：路由查询 + 引擎组合注数（模拟 useLottery 暴露的引擎结果）
const h = vi.hoisted(() => ({
  routeQuery: { type: 'ssq', notes: '5', mode: 'single' as 'single' | 'multiple' | 'dantuo' },
  push: vi.fn(),
  engineNoteCount: { value: 0 },
  engineOverLimit: { value: false },
  generateSSQ: vi.fn(),
  generateDLT: vi.fn(),
  applyDisplayNoteCount: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: h.push }),
  useRoute: () => ({ query: h.routeQuery }),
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

function mountResultPage() {
  return mount(ResultPage, {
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

describe('ResultPage 注数/金额展示（引擎 noteCount 为准）', () => {
  beforeEach(() => {
    h.push.mockReset()
    h.generateSSQ.mockReset()
    h.generateDLT.mockReset()
    h.applyDisplayNoteCount.mockReset()
    // 默认：单式、5 注、未超限
    h.routeQuery = { type: 'ssq', notes: '5', mode: 'single' }
    h.engineNoteCount.value = 0
    h.engineOverLimit.value = false
    h.generateSSQ.mockImplementation(() =>
      Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
    )
  })

  it('复式：组合注数 = 引擎 noteCount，金额 = noteCount × 2 元', async () => {
    // 用户选 7 红 + 1 蓝（复式）→ 引擎组合层给出 C(7,6)×1 = 7 注
    h.routeQuery = { type: 'ssq', notes: '1', mode: 'multiple' }
    h.engineNoteCount.value = 7
    h.engineOverLimit.value = false
    h.generateSSQ.mockReturnValue([{ type: 'multiple', red: [1, 2, 3, 4, 5, 6, 7], blue: [1] }])

    const wrapper = mountResultPage()
    await flushPromises()

    expect(wrapper.text()).toContain('组合注数')
    expect(wrapper.text()).toContain('7 注')
    expect(wrapper.text()).toContain('14 元') // 7 × 2
  })

  it('复式超过 200 注：显示「注数过多，请减少选号」提示', async () => {
    // 10 红 + 1 蓝（复式）→ C(10,6) = 210 注 > 200 → 超限
    h.routeQuery = { type: 'ssq', notes: '1', mode: 'multiple' }
    h.engineNoteCount.value = 210
    h.engineOverLimit.value = true
    h.generateSSQ.mockReturnValue([{ type: 'multiple', red: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], blue: [1] }])

    const wrapper = mountResultPage()
    await flushPromises()

    expect(wrapper.text()).toContain('注数过多')
    expect(wrapper.text()).toContain('减少选号')
    expect(wrapper.text()).toContain('≤200')
  })

  it('单式：保持既有展示（注数 = 生成单注数，金额 = 注数 × 2 元，不触发超限提示）', async () => {
    h.routeQuery = { type: 'ssq', notes: '5', mode: 'single' }
    h.engineNoteCount.value = 1 // 引擎单式 noteCount 恒为 1，但展示不应使用它
    h.engineOverLimit.value = false
    h.generateSSQ.mockReturnValue(
      Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
    )

    const wrapper = mountResultPage()
    await flushPromises()

    expect(wrapper.text()).toContain('合计 10 元') // 5 注 × 2 元
    expect(wrapper.text()).not.toContain('注数过多')
    expect(wrapper.text()).not.toContain('组合注数') // 单式不显示组合注数行
  })

  it('旧 URL numbers 路径：按加载选号重算注数（I1 回归）', async () => {
    // 旧版 URL 直接编码 numbers，不经过 generateSSQ → 需 applyDisplayNoteCount 重算
    const loadedNumbers = [{ type: 'multiple' as const, red: [1, 2, 3, 4, 5, 6, 7], blue: [1] }]
    h.routeQuery = {
      type: 'ssq',
      mode: 'multiple',
      notes: '1',
      numbers: encodeURIComponent(JSON.stringify(loadedNumbers)),
    } as unknown as typeof h.routeQuery

    const wrapper = mountResultPage()
    await flushPromises()

    // 验证分享/旧URL路径确实调用 applyDisplayNoteCount 重算（真实计数由 useLottery.test 覆盖；
    // 此处 mock 的 engineNoteCount 为非响应式普通对象，故不断言渲染值——既知 Task 7 minor）
    expect(h.applyDisplayNoteCount).toHaveBeenCalledTimes(1)
    expect(h.applyDisplayNoteCount).toHaveBeenCalledWith(loadedNumbers, 'ssq')
    expect(wrapper.exists()).toBe(true)
  })
})
