import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import HomePage from '../HomePage.vue'
import WuxingNumberGrid from '@/components/WuxingNumberGrid.vue'
import BackZoneGrid from '@/components/BackZoneGrid.vue'
import { liquidGlass } from '@/directives/liquidGlass'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {} }),
}))

// 仅保留与「运数→网格上限、运式切换」相关的组件真实渲染，
// 其余重组件（八卦图/历史/结果弹框等）用占位 stub 隔离，避免网络/three.js 副作用。
// ResultPage 用带 props 的桩，捕获生成结果弹框的入参。
const ResultPageStub = {
  name: 'ResultPage',
  props: ['visible', 'lotteryType', 'notes', 'mode', 'targetRedCount', 'targetBlueCount'],
  emits: ['close', 'regenerate'],
  template: '<div class="rp-stub" />',
}

const stubs = {
  Toast: true,
  TabSwitcher: true,
  PageHeader: true,
  BaguaDiagram: true,
  RuleDrawer: true,
  KillRulesModal: true,
  SelectModal: true,
  BoldModal: true,
  FilterModal: true,
  MatrixModal: true,
  WuxingQilieModal: true,
  ResultPage: ResultPageStub,
  DrawHistoryPanel: true,
  TrendPanel: true,
  CopperCoinIcon: true,
}

function mountHomePage() {
  return mount(HomePage, { global: { stubs, directives: { lg: liquidGlass } } })
}

/** 桌面参数区第一个 NoteCounter 是「红佛女」，其第 2 个按钮为 + */
async function clickRedCounterPlus(wrapper: ReturnType<typeof mountHomePage>) {
  const redCounter = wrapper.findAll('.note-counter')[0]
  const plusBtn = redCounter.findAll('.counter-btn')[1]
  await plusBtn.trigger('click')
  await nextTick()
}

describe('HomePage 运数与网格选号联动', () => {
  it('默认双色球：红球网格 max-count 为 6', () => {
    const wrapper = mountHomePage()
    expect(wrapper.findComponent(WuxingNumberGrid).props('maxCount')).toBe(6)
    expect(wrapper.findComponent(BackZoneGrid).props('maxCount')).toBe(1)
  })

  it('红球计数器增至 7 时，红球网格 max-count 跟随为 7', async () => {
    const wrapper = mountHomePage()
    await clickRedCounterPlus(wrapper)
    expect(wrapper.findComponent(WuxingNumberGrid).props('maxCount')).toBe(7)
  })

  it('蓝球计数器增至 2 时，蓝球网格 max-count 跟随为 2', async () => {
    const wrapper = mountHomePage()
    const blueCounter = wrapper.findAll('.note-counter')[1]
    const plusBtn = blueCounter.findAll('.counter-btn')[1]
    await plusBtn.trigger('click')
    await nextTick()
    expect(wrapper.findComponent(BackZoneGrid).props('maxCount')).toBe(2)
  })

  it('红球超限时运式自动切为复式（复式按钮高亮）', async () => {
    const wrapper = mountHomePage()
    await clickRedCounterPlus(wrapper)
    // 桌面运式区三个按钮：单式/复式/胆拖
    const modeButtons = wrapper.findAll('.mode-selector-btn')
    expect(modeButtons[1].classes()).toContain('active')
  })
})

describe('HomePage 生成结果弹框（ResultPage）', () => {
  it('点击生成后 ResultPage 接收 visible=true 与当前参数', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mountHomePage()
      // 运式重置为单式（全局 userMode 可能被前序用例改动）
      await wrapper.findAll('.mode-selector-btn')[0].trigger('click')
      await wrapper.find('.generate-btn').trigger('click')
      await vi.advanceTimersByTimeAsync(4000)
      await nextTick()
      const rp = wrapper.findComponent(ResultPageStub)
      expect(rp.exists()).toBe(true)
      expect(rp.props('visible')).toBe(true)
      expect(rp.props('lotteryType')).toBe('ssq')
      expect(rp.props('notes')).toBe(5)
      expect(rp.props('mode')).toBe('single')
      expect(rp.props('targetRedCount')).toBe(6)
      expect(rp.props('targetBlueCount')).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ResultPage close → visible 变为 false', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mountHomePage()
      await wrapper.find('.generate-btn').trigger('click')
      await vi.advanceTimersByTimeAsync(4000)
      await nextTick()
      const rp = wrapper.findComponent(ResultPageStub)
      expect(rp.props('visible')).toBe(true)
      rp.vm.$emit('close')
      await nextTick()
      expect(wrapper.findComponent(ResultPageStub).props('visible')).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('HomePage 液态玻璃按钮', () => {
  it('核心按钮挂载 v-lg', () => {
    const w = mountHomePage()
    expect(w.find('.generate-btn').attributes('data-lg')).toBe('')
    expect(w.findAll('.mode-selector-btn').length).toBeGreaterThan(0)
    expect(w.findAll('.mode-selector-btn')[0].attributes('data-lg')).toBe('')
    expect(w.findAll('.rule-icon')[0].attributes('data-lg')).toBe('')
  })
})
