import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import MethodDiagrams from '@/views/MethodDiagrams.vue'

vi.mock('@/views/method-diagrams/MethodDiagram.vue', () => ({
  default: { name: 'MethodDiagram', props: ['id'], template: '<div class="md-stub"/>' },
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
}))

describe('MethodDiagrams', () => {
  it('渲染 MethodDiagram（无 WebGL canvas）', () => {
    const w = mount(MethodDiagrams)
    expect(w.find('.md-stub').exists()).toBe(true)
    expect(w.find('canvas').exists()).toBe(false)
  })

  it('各方法 note 不含过时 "SVG 动画" 字样（图阵已改图片徽章 + 整图动画）', async () => {
    const w = mount(MethodDiagrams)
    const tabs = w.findAll('.tab')
    expect(tabs.length).toBe(12)
    for (let i = 0; i < tabs.length; i++) {
      await tabs[i].trigger('click')
      const hint = w.find('.hint').text()
      expect(hint).not.toContain('SVG 动画')
      expect(hint.length).toBeGreaterThan(0)
    }
  })
})
