import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { liquidGlass } from '@/directives/liquidGlass'
import TabSwitcher from '../TabSwitcher.vue'

const global = { directives: { lg: liquidGlass } }

describe('TabSwitcher（仅图标、hover 显示文字）', () => {
  it('渲染 双色球 与 大乐透 两个图标按钮（hover 文案）', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq' }, global })
    const labels = w.findAll('.tab-tooltip').map((el) => el.text())
    expect(labels).toEqual(['双色球', '大乐透'])
  })

  it('按钮无原生 title（无重复提示）', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq' }, global })
    w.findAll('.tab-btn').forEach((btn) => {
      expect(btn.attributes('title')).toBeUndefined()
    })
  })

  it('激活标签高亮（含底部指示条），非激活不高亮', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq' }, global })
    const btns = w.findAll('.tab-btn')
    expect(btns[0].classes()).toContain('is-active')
    expect(btns[1].classes()).not.toContain('is-active')
    expect(btns[0].find('.tab-indicator').exists()).toBe(true)
    expect(btns[1].find('.tab-indicator').exists()).toBe(true)
  })

  it('点击标签切换当前彩种', async () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq' }, global })
    await w.findAll('.tab-btn')[1].trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['dlt'])
  })
})
