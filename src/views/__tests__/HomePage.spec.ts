import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import HomePage from '../HomePage.vue'
import WuxingNumberGrid from '@/components/WuxingNumberGrid.vue'
import BackZoneGrid from '@/components/BackZoneGrid.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {} }),
}))

// 仅保留与「运数→网格上限、运式切换」相关的组件真实渲染，
// 其余重组件（八卦图/历史/结果弹框等）用占位 stub 隔离，避免网络/three.js 副作用。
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
  ResultCard: true,
  DrawHistoryPanel: true,
  TrendPanel: true,
  CopperCoinIcon: true,
}

function mountHomePage() {
  return mount(HomePage, { global: { stubs } })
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
