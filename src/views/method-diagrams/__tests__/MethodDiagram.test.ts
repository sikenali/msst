import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MethodDiagram from '../MethodDiagram.vue'
import { DIAGRAM_IDS } from '../geometry'

describe('MethodDiagram', () => {
  it.each(DIAGRAM_IDS)('id=%s 渲染 img 徽章 + md-anim 类（无 svg）', (id) => {
    const w = mount(MethodDiagram, { props: { id } })
    expect(w.find('img').exists()).toBe(true)
    expect(w.classes()).toContain(`md-anim-${id}`)
    expect(w.find('svg').exists()).toBe(false)
  })

  it.each(DIAGRAM_IDS)('id=%s img 指向 /methods/<id>.png 且带可访问性标注', (id) => {
    const w = mount(MethodDiagram, { props: { id } })
    const img = w.find('img')
    expect(img.attributes('src')).toBe(`/methods/${id}.png`)
    expect(img.attributes('alt')).toBe(`选号方法图阵 #${id}`)
    expect(w.attributes('role')).toBe('img')
    expect(w.attributes('aria-label')).toBe(`选号方法图阵 #${id}`)
  })
})
