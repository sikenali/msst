import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ResultPageRoute from '@/views/ResultPageRoute.vue'
import ResultPage from '@/views/ResultPage.vue'

// Ruling P2：ResultPage 静态导入 useLottery（依赖图重），
// 必须 vi.mock 整个模块为桩，避免加载其依赖图（仅 global.stubs 不够）。
const h = vi.hoisted(() => ({
  push: vi.fn(),
  query: { type: 'ssq', notes: '5', mode: 'single', rc: '6', bc: '16' } as Record<string, string>,
  generateSSQ: vi.fn(),
  generateDLT: vi.fn(),
  applyDisplayNoteCount: vi.fn(),
  engineNoteCount: { value: 0 },
  engineOverLimit: { value: false },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: h.push }),
  useRoute: () => ({ query: h.query }),
}))

vi.mock('@/composables/useLottery', async () => {
  const { ref } = await import('vue')
  return {
    generateSSQ: h.generateSSQ,
    generateDLT: h.generateDLT,
    formatTime: () => '2026-12-21 15:00:00',
    getIssueNumber: () => '26038',
    currentIssuePrefix: ref('260'),
    currentIssueSuffix: ref('038'),
    engineNoteCount: h.engineNoteCount,
    engineOverLimit: h.engineOverLimit,
    applyDisplayNoteCount: h.applyDisplayNoteCount,
  }
})

function mountRoute() {
  return mount(ResultPageRoute, {
    global: {
      stubs: {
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

beforeEach(() => {
  localStorage.clear()
  h.push.mockClear()
  h.generateSSQ.mockReset()
  h.generateDLT.mockReset()
  h.applyDisplayNoteCount.mockReset()
  h.engineNoteCount.value = 0
  h.engineOverLimit.value = false
  h.query = { type: 'ssq', notes: '5', mode: 'single', rc: '6', bc: '16' }
  h.generateSSQ.mockImplementation(() =>
    Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))
  )
})

describe('ResultPageRoute（/result 深链）', () => {
  it('route.query → props（type/notes/mode/rc/bc）', () => {
    const w = mountRoute()
    const rp = w.findComponent(ResultPage)
    expect(rp.props('visible')).toBe(true)
    expect(rp.props('lotteryType')).toBe('ssq')
    expect(rp.props('notes')).toBe(5)
    expect(rp.props('mode')).toBe('single')
    expect(rp.props('targetRedCount')).toBe(6)
    expect(rp.props('targetBlueCount')).toBe(16)
  })

  it('close → router.push("/")', async () => {
    const w = mountRoute()
    w.findComponent(ResultPage).vm.$emit('close')
    await w.vm.$nextTick()
    expect(h.push).toHaveBeenCalledWith('/')
  })

  it('regenerate → 保持 visible=true（重建弹框重生成）', async () => {
    const w = mountRoute()
    w.findComponent(ResultPage).vm.$emit('regenerate')
    await w.vm.$nextTick()
    expect(w.findComponent(ResultPage).props('visible')).toBe(true)
    expect(h.push).not.toHaveBeenCalled()
  })

  it('shareId → 读取 localStorage 渲染存储号码（不重新生成）', () => {
    const shareId = 'msst_test_share'
    localStorage.setItem(
      shareId,
      JSON.stringify({
        type: 'ssq',
        notes: 1,
        mode: 'single',
        numbers: [{ type: 'single', red: [7, 8, 9, 10, 11, 12], blue: [3] }],
        issueNumber: '26099',
        issuePrefix: '260',
        issueSuffix: '099',
        metaTime: '2026-12-20 10:00:00',
        ticketCode: 'TK-SHARED-001',
        drawDate: '2026-12-24',
        ticketTime: '2026-12-20 09:00:00',
        time: Date.now(),
      })
    )
    h.query = { shareId }

    const w = mountRoute()
    const text = w.text()

    // 分享的存储数据为准：渲染存储号码/期号/票号，且不得触发生成器
    expect(h.generateSSQ).not.toHaveBeenCalled()
    expect(h.generateDLT).not.toHaveBeenCalled()
    expect(text).toContain('07')
    expect(text).toContain('12')
    expect(text).toContain('03')
    expect(text).toContain('26099')
    expect(text).toContain('TK-SHARED-001')
  })
})
