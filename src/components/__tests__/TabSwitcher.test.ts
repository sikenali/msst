import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { liquidGlass } from '@/directives/liquidGlass'
import TabSwitcher from '../TabSwitcher.vue'

const global = { directives: { lg: liquidGlass } }

describe('TabSwitcher variant=icon', () => {
  it('icon 模式按钮无原生 title（去重复）', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq', variant: 'icon' }, global })
    expect(w.find('.tab-btn').attributes('title')).toBeUndefined()
  })

  it('hover 用自定义 tooltip 显示全名', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq', variant: 'icon' }, global })
    expect(w.find('.tab-tooltip').text()).toBe('双色球')
  })

  it('icon 模式隐藏短标签', () => {
    const w = mount(TabSwitcher, { props: { modelValue: 'ssq', variant: 'icon' }, global })
    expect(w.find('.tab-label').exists()).toBe(false)
  })
})
