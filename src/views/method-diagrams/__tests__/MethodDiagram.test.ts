import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MethodDiagram from '../MethodDiagram.vue'
import { DIAGRAM_IDS } from '../geometry'

describe('MethodDiagram', () => {
  it.each(DIAGRAM_IDS)('id=%s 渲染 svg + md-anim 类', (id) => {
    const w = mount(MethodDiagram, { props: { id } })
    expect(w.find('svg').exists()).toBe(true)
    expect(w.classes()).toContain(`md-anim-${id}`)
  })

  it.each(DIAGRAM_IDS)('id=%s svg 非空（含实际图形元素）', (id) => {
    const w = mount(MethodDiagram, { props: { id } })
    const svg = w.find('svg')
    expect(svg.attributes('viewBox')).toBe('0 0 400 400')
    expect(svg.findAll('circle, rect, path, text, line').length).toBeGreaterThan(0)
  })
})
