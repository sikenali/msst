import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TabSwitcher from '../TabSwitcher.vue'

describe('TabSwitcher', () => {
  it('渲染双色球/大乐透两个图标按钮，hover 显示全名', () => {
    const wrapper = mount(TabSwitcher)
    const buttons = wrapper.findAll('button.tab-btn')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].attributes('title')).toBe('双色球')
    expect(buttons[1].attributes('title')).toBe('大乐透')
    expect(wrapper.find('button.tab-btn .tab-icon--ssq').exists()).toBe(true)
    expect(wrapper.find('button.tab-btn .tab-icon--dlt').exists()).toBe(true)
  })
  it('默认选中双色球', () => {
    const wrapper = mount(TabSwitcher)
    expect(wrapper.findAll('button.tab-btn')[0].classes()).toContain('tab-btn--active-ssq')
  })
  it('点击大乐透 emit update:modelValue dlt 并高亮', async () => {
    const wrapper = mount(TabSwitcher)
    const buttons = wrapper.findAll('button.tab-btn')
    await buttons[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['dlt'])
    expect(buttons[1].classes()).toContain('tab-btn--active-dlt')
  })
})
