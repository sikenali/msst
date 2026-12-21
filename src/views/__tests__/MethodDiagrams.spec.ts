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
})
