import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'

// jsdom 无 WebGL：mock 掉 three 场景与构建器，保持可观测（构造/show/dispose 计数）
const mocks = vi.hoisted(() => ({
  ctor: vi.fn(),
  show: vi.fn(),
  dispose: vi.fn(),
  resetView: vi.fn(),
  builder: vi.fn(),
}))

vi.mock('@/three/scene', () => ({
  DiagramScene: class {
    constructor(el: HTMLElement) {
      mocks.ctor(el)
    }
    show = mocks.show
    dispose = mocks.dispose
    resetView = mocks.resetView
  },
}))

vi.mock('@/three/methodBuilders', () => ({
  methodBuilder: mocks.builder,
}))

import MethodPanel from '../MethodPanel.vue'
import { methodPanelMethods } from '@/rules/methodPanel'
import { activeMethodId, clearActiveMethod } from '@/composables/useMethodPanel'

const CATEGORIES = ['尾数算术', '首尾结构', '图阵幻方', '统计数据', '现有规则']

const inCategory = (c: string) => methodPanelMethods.filter((m) => m.category === c)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.builder.mockImplementation(() => () => {})
  localStorage.clear()
  clearActiveMethod()
})

describe('MethodPanel', () => {
  it('renders every registered method in the left list', () => {
    const w = mount(MethodPanel)
    expect(w.find('.method-list').exists()).toBe(true)
    expect(w.findAll('.method-item').length).toBe(methodPanelMethods.length)
  })

  it('renders a category tab for each category', () => {
    const w = mount(MethodPanel)
    const labels = w.findAll('.tab').map((t) => t.text())
    expect(labels).toEqual(CATEGORIES)
  })

  it('clicking a tab filters the list to that category', async () => {
    const w = mount(MethodPanel)
    const tabs = w.findAll('.tab')

    await tabs[0].trigger('click')
    expect(w.findAll('.method-item').length).toBe(inCategory('尾数算术').length)

    await tabs[1].trigger('click')
    expect(w.findAll('.method-item').length).toBe(inCategory('首尾结构').length)
    expect(w.findAll('.method-item').length).toBeGreaterThan(0)
  })

  it('shows the selected method principle and offers 设为推荐', async () => {
    const w = mount(MethodPanel)
    const first = methodPanelMethods[0]

    expect(w.find('.rule-text').text()).toContain(first.principle)
    expect(w.find('.toggle-switch').text()).toContain('设为推荐')

    const second = methodPanelMethods[1]
    await w.findAll('.method-item')[1].trigger('click')
    expect(w.find('.rule-text').text()).toContain(second.principle)
  })

  it('clicking the toggle sets the selected method active', async () => {
    const w = mount(MethodPanel)
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(methodPanelMethods[0].id)
  })

  it('keeps methods mutually exclusive', async () => {
    const w = mount(MethodPanel)
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(methodPanelMethods[0].id)

    await w.findAll('.method-item')[1].trigger('click')
    await w.find('.toggle-switch').trigger('click')

    expect(activeMethodId.value).toBe(methodPanelMethods[1].id)
    // 只有一项处于“已启用”状态
    expect(w.findAll('.method-item.enabled').length).toBe(1)
    expect(w.findAll('.method-item.enabled')[0].text()).toContain(methodPanelMethods[1].title)
  })

  it('mounts DiagramScene, shows a builder, and disposes on unmount', async () => {
    const w = mount(MethodPanel)

    expect(mocks.ctor).toHaveBeenCalledTimes(1)
    expect(mocks.ctor.mock.calls[0][0]).toBe(w.find('.canvas-host').element)
    expect(mocks.builder).toHaveBeenCalledWith(methodPanelMethods[0])
    expect(mocks.show).toHaveBeenCalledTimes(1)

    await w.findAll('.method-item')[1].trigger('click')
    expect(mocks.show).toHaveBeenCalledTimes(2)

    w.unmount()
    expect(mocks.dispose).toHaveBeenCalledTimes(1)
  })
})
