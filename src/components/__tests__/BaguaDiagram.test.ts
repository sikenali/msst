import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BaguaDiagram from '../BaguaDiagram.vue'

describe('BaguaDiagram', () => {
  it('渲染 .bagua-wrapper（2D 结构，无 .bagua-3d）', () => {
    const wrapper = mount(BaguaDiagram)
    expect(wrapper.find('.bagua-wrapper').exists()).toBe(true)
    expect(wrapper.find('.bagua-3d').exists()).toBe(false)
  })
  it('spinning=true 时加 .bagua-spinning', () => {
    const wrapper = mount(BaguaDiagram, { props: { spinning: true } })
    expect(wrapper.find('.bagua-wrapper').classes()).toContain('bagua-spinning')
  })
})
