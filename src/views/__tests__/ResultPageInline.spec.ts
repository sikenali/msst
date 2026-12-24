import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import * as h from '@/composables/useLottery'

vi.mock('@/composables/useLottery', async () => {
  const actual = await vi.importActual('@/composables/useLottery')
  return {
    ...actual,
    generateSSQ: vi.fn(() => Array.from({ length: 5 }, () => ({ type: 'single', red: [1,2,3,4,5,6], blue: [1] }))),
    generateDLT: vi.fn(() => Array.from({ length: 5 }, () => ({ type: 'single', front: [1,2,3,4,5], back: [1,2] }))),
  }
})

import ResultPage from '@/views/ResultPage.vue'

const mountInline = () => mount(ResultPage, {
  props: { visible: true, inline: true, lotteryType: 'ssq', notes: 5, mode: 'single', targetRedCount: 6, targetBlueCount: 1 },
  global: { directives: { lg: {} } },
})

describe('inline 结果区新布局', () => {
  beforeEach(() => { vi.mocked(h.generateSSQ).mockReset() })
  it('顶部返回图标 + 无期号文案 + 底部 3 个透明图标', async () => {
    const w = mountInline()
    // 返回按钮
    expect(w.find('.ri-back').exists()).toBe(true)
    // 期号文案已移除（.ri-head 整块删除，票面自身"合计"金额行保留）
    expect(w.find('.ri-issue').exists()).toBe(false)
    expect(w.find('.ri-head').exists()).toBe(false)
    // 底部 3 个操作图标
    const actions = w.findAll('.ri-action')
    expect(actions.length).toBe(3)
    // 换一批 → regenerate
    await actions[0].trigger('click')
    expect(w.emitted('regenerate')).toBeTruthy()
    // 返回 → close
    await w.find('.ri-back').trigger('click')
    expect(w.emitted('close')).toBeTruthy()
    w.unmount()
  })
})
