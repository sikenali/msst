import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import * as h from '@/composables/useLottery'

vi.mock('@/composables/useLottery', async () => {
  const actual = await vi.importActual('@/composables/useLottery')
  return {
    ...actual,
    generateSSQ: vi.fn(() => Array.from({ length: 5 }, () => ({ type: 'single', red: [1, 2, 3, 4, 5, 6], blue: [1] }))),
    generateDLT: vi.fn(() => Array.from({ length: 5 }, () => ({ type: 'single', front: [1, 2, 3, 4, 5], back: [1, 2] }))),
  }
})

import ResultPage from '@/views/ResultPage.vue'

const mountInline = () => mount(ResultPage, {
  props: { visible: true, inline: true, lotteryType: 'ssq', notes: 5, mode: 'single', targetRedCount: 6, targetBlueCount: 1 },
  global: { directives: { lg: {} } },
})

describe('inline 结果区布局', () => {
  beforeEach(() => { vi.mocked(h.generateSSQ).mockReset() })

  it('顶部返回图标存在，标题不存在，右侧浮标主按钮展开 4 个操作图标', async () => {
    const w = mountInline()
    // 左上角返回图标
    expect(w.find('.ri-back').exists()).toBe(true)
    // 标题"双色球/大乐透 · 生成结果"已移除
    expect(w.find('.ri-topbar-title').exists()).toBe(false)
    // 右侧福/财主按钮存在
    const main = w.find('.ri-float-main')
    expect(main.exists()).toBe(true)
    expect(main.text()).toBe('福')
    // 点击主按钮展开 4 个操作图标
    await main.trigger('click')
    await w.vm.$nextTick()
    const icons = w.findAll('.ri-float-icon')
    expect(icons.length).toBe(4)
    // 每个图标带 hover 文字（tooltip span）
    const labels = icons.map(i => i.find('.ri-float-icon-tooltip').text())
    expect(labels).toEqual(['换一批', '复制号码', '分享', '保存图片'])
    // 换一批（第一个）→ regenerate
    await icons[0].trigger('click')
    expect(w.emitted('regenerate')).toBeTruthy()
    // 返回 → close
    await w.find('.ri-back').trigger('click')
    expect(w.emitted('close')).toBeTruthy()
    w.unmount()
  })
})
