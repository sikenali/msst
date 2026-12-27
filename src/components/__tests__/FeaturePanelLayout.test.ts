import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FeaturePanelLayout from '../FeaturePanelLayout.vue'

describe('FeaturePanelLayout', () => {
  it('渲染 left/graphic/desc/footer 四区', () => {
    const w = mount(FeaturePanelLayout, {
      slots: {
        left: '<div class="t-left"/>',
        graphic: '<div class="t-graphic"/>',
        desc: '<div class="t-desc"/>',
        footer: '<div class="t-footer"/>',
      },
    })
    expect(w.find('.t-left').exists()).toBe(true)
    expect(w.find('.t-graphic').exists()).toBe(true)
    expect(w.find('.t-desc').exists()).toBe(true)
    expect(w.find('.t-footer').exists()).toBe(true)
  })
})
