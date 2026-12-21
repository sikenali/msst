import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ResultPageRoute from '@/views/ResultPageRoute.vue'

// Ruling P2：ResultPage 静态导入 useLottery/useUserSelections，
// 必须 vi.mock 整个模块为桩，避免加载其依赖图（仅 global.stubs 不够）。
const h = vi.hoisted(() => {
  const ResultPageStub = {
    name: 'ResultPage',
    props: ['visible', 'lotteryType', 'notes', 'mode', 'targetRedCount', 'targetBlueCount'],
    emits: ['close', 'regenerate'],
    template: '<div class="rp-stub" />',
  }
  return { ResultPageStub, push: vi.fn() }
})

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: h.push }),
  useRoute: () => ({ query: { type: 'ssq', notes: '5', mode: 'single', rc: '6', bc: '16' } }),
}))

vi.mock('@/views/ResultPage.vue', () => ({ default: h.ResultPageStub }))

function mountRoute() {
  return mount(ResultPageRoute)
}

beforeEach(() => {
  h.push.mockClear()
})

describe('ResultPageRoute（/result 深链）', () => {
  it('route.query → props（type/notes/mode/rc/bc）', () => {
    const w = mountRoute()
    const rp = w.findComponent(h.ResultPageStub)
    expect(rp.props('visible')).toBe(true)
    expect(rp.props('lotteryType')).toBe('ssq')
    expect(rp.props('notes')).toBe(5)
    expect(rp.props('mode')).toBe('single')
    expect(rp.props('targetRedCount')).toBe(6)
    expect(rp.props('targetBlueCount')).toBe(16)
  })

  it('close → router.push("/")', async () => {
    const w = mountRoute()
    w.findComponent(h.ResultPageStub).vm.$emit('close')
    await w.vm.$nextTick()
    expect(h.push).toHaveBeenCalledWith('/')
  })

  it('regenerate → 保持 visible=true（重建弹框重生成）', async () => {
    const w = mountRoute()
    w.findComponent(h.ResultPageStub).vm.$emit('regenerate')
    await w.vm.$nextTick()
    expect(w.findComponent(h.ResultPageStub).props('visible')).toBe(true)
    expect(h.push).not.toHaveBeenCalled()
  })
})
