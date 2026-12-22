import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'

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

const inCategory = (c: string) => methodPanelMethods.filter((m) => m.category === c)

/** 类别顺序 = methodPanelMethods 中类别首次出现的顺序 */
const derivedCategories = (): string[] => {
  const seen: string[] = []
  for (const m of methodPanelMethods) if (!seen.includes(m.category)) seen.push(m.category)
  return seen
}

const titles = (w: VueWrapper) => w.findAll('.method-item').map((i) => i.find('.method-title').text())
/** 按注册表下标取列表项（标题可能重名，如 doc 方法与现有规则包装，故不按 title 查） */
const itemByIndex = (w: VueWrapper, index: number) => w.findAll('.method-item')[index]!
const tabByText = (w: VueWrapper, text: string) => w.findAll('.tab').find((t) => t.text() === text)!
const typeBtn = (w: VueWrapper, text: string) => w.findAll('.type-btn').find((b) => b.text() === text)!

let wrappers: VueWrapper[] = []
let containers: HTMLElement[] = []

/**
 * 每次挂载都 attachTo 一个新的宿主元素：@vue/test-utils 在不给 target 时会复用
 * 上一个实例（连同 activeCategory / lotteryType 等 ref），造成跨测试状态泄漏。
 */
function open(): VueWrapper {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const w = mount(MethodPanel, { attachTo: container })
  wrappers.push(w)
  containers.push(container)
  return w
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.builder.mockImplementation(() => () => {})
  localStorage.clear()
  clearActiveMethod()
})

afterEach(() => {
  for (const w of wrappers) if (w.exists()) w.unmount()
  for (const c of containers) c.remove()
  wrappers = []
  containers = []
})

describe('MethodPanel', () => {
  it('renders every registered method in the left list', () => {
    const w = open()
    expect(w.find('.method-list').exists()).toBe(true)
    expect(w.findAll('.method-item').length).toBe(methodPanelMethods.length)
  })

  it('renders one group per category, each group in array order', () => {
    const w = open()
    const headers = w.findAll('.method-group').map((g) => g.find('.group-head').text())
    // (a) 分组顺序 == 类别首次出现顺序
    expect(headers).toEqual(derivedCategories().map((c) => `▸${c}类`))

    const groupTitles = w.findAll('.method-group').map((g) =>
      g.findAll('.method-title').map((t) => t.text()),
    )
    const groupNos = w.findAll('.method-group').map((g) =>
      g.findAll('.method-no').map((n) => n.text()),
    )

    // (b) 组内方法顺序 == methodPanelMethods 中该类别的数组顺序（标题可重名，故去重看 no）
    for (const [i, category] of derivedCategories().entries()) {
      expect(groupTitles[i]).toEqual(inCategory(category).map((m) => m.title))
      expect(new Set(groupNos[i]).size).toBe(groupNos[i].length)
    }

    // (c) 全部方法恰好各出现一次：按 no 多重集相同（无遗漏、无重复），
    //     不比较跨组顺序——合并同类别必然打乱数组顺序（如 #139 并入图阵幻方 #6 之后）。
    expect([...groupNos.flat()].sort()).toEqual(methodPanelMethods.map((m) => `#${m.no}`).sort())
    expect([...groupTitles.flat()].sort()).toEqual(methodPanelMethods.map((m) => m.title).sort())

    // (d) 图阵幻方合并为单组：方法 6 与 existing-五行七列杀号
    const dltGroup = w
      .findAll('.method-group')
      .find((g) => g.find('.group-head').text().includes('图阵幻方'))!
    const dltIds = dltGroup.findAll('.method-no').map((n) => n.text())
    expect(dltIds).toEqual(
      methodPanelMethods
        .filter((m) => m.category === '图阵幻方')
        .map((m) => `#${m.no}`),
    )
    expect(dltIds.length).toBe(2)
  })

  it('renders a category tab for each category in first-appearance order', () => {
    const w = open()
    const labels = w.findAll('.tab').map((t) => t.text())
    expect(labels).toEqual(derivedCategories())
    expect(labels).not.toContain('统计数据')
  })

  it('clicking a tab filters the list to that category', async () => {
    const w = open()
    const tabs = w.findAll('.tab')

    await tabs[0].trigger('click')
    expect(w.findAll('.method-item').length).toBe(inCategory('尾数算术').length)

    await tabs[1].trigger('click')
    expect(w.findAll('.method-item').length).toBe(inCategory(derivedCategories()[1]).length)
    expect(w.findAll('.method-item').length).toBeGreaterThan(0)
  })

  it('filtering by a category preserves its source-array order', async () => {
    const w = open()
    const target = derivedCategories()[1]

    await tabByText(w, target).trigger('click')

    const expected = methodPanelMethods.filter((m) => m.category === target).map((m) => m.title)
    expect(titles(w)).toEqual(expected)
  })

  it('shows the selected method principle and offers 设为推荐', async () => {
    const w = open()
    const first = methodPanelMethods[0]

    expect(w.find('.rule-text').text()).toContain(first.principle)
    expect(w.find('.toggle-switch').text()).toContain('设为推荐')

    const second = methodPanelMethods[1]
    await w.findAll('.method-item')[1].trigger('click')
    expect(w.find('.rule-text').text()).toContain(second.principle)
  })

  it('clicking the toggle sets the selected method active', async () => {
    const w = open()
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(methodPanelMethods[0].id)
  })

  it('clicking the toggle again clears the active method', async () => {
    const w = open()
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(methodPanelMethods[0].id)

    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe('')
    expect(w.find('.toggle-switch').text()).toContain('设为推荐')
  })

  it('keeps methods mutually exclusive', async () => {
    const w = open()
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
    const w = open()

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

describe('MethodPanel 大乐透专用角标', () => {
  const DLT_METHOD_INDEX = methodPanelMethods.findIndex((m) => m.id === 'five-row-seven-col')
  const clickDlt = (w: VueWrapper) => typeBtn(w, '大乐透').trigger('click')

  it('badges the 大乐透-only method while the lottery is 双色球', () => {
    const w = open()
    const item = itemByIndex(w, DLT_METHOD_INDEX)
    expect(item.find('.method-title').text()).toBe('五行七列杀号')
    expect(item.find('.method-badge').text()).toBe('大乐透专用')
  })

  it('drops the badge once the lottery switches to 大乐透', async () => {
    const w = open()
    expect(itemByIndex(w, DLT_METHOD_INDEX).find('.method-badge').exists()).toBe(true)

    await clickDlt(w)

    expect(itemByIndex(w, DLT_METHOD_INDEX).find('.method-badge').exists()).toBe(false)
  })

  it('shows the panel-head exclusive badge only when the lottery does not match', async () => {
    const w = open()
    await itemByIndex(w, DLT_METHOD_INDEX).trigger('click')

    // 默认双色球：方法 6 不适用 → 角标出现
    expect(w.find('.panel-head .exclusive-badge').text()).toBe('大乐透专用')

    // 切到大乐透：适用 → 角标消失
    await clickDlt(w)
    expect(w.find('.panel-head .exclusive-badge').exists()).toBe(false)
  })
})
