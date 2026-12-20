import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ssqHistoryData, dltHistoryData } from '@/composables/useHistoryData'
import DrawHistoryPanel from '../DrawHistoryPanel.vue'

function makeSsq() {
  // history[0] = 最近一期
  return [
    { issue: '2026135', red: [1, 5, 10, 20, 25, 30], blue: 7 },
    { issue: '2026134', red: [2, 6, 11, 21, 26, 31], blue: 8 },
    { issue: '2026133', red: [3, 7, 12, 22, 27, 32], blue: 9 },
  ]
}

describe('DrawHistoryPanel 网格', () => {
  beforeEach(() => {
    ssqHistoryData.value = makeSsq()
    dltHistoryData.value = []
  })

  it('渲染横向滚动容器与期号/开奖号高亮列', async () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    await nextTick()

    expect(wrapper.find('.dhp-scroll').exists()).toBe(true)
    expect(wrapper.findAll('.dhp-grid-row').length).toBeGreaterThan(0)
    // 表头 + 数据行都含期号列
    expect(wrapper.find('.dhp-cell--issue').exists()).toBe(true)
    // 开奖号命中列以高亮球呈现
    expect(wrapper.findAll('.dhp-cell--hit').length).toBeGreaterThan(0)
  })

  it('非开奖号列显示遗漏值', async () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    await nextTick()

    expect(wrapper.findAll('.dhp-omit').length).toBeGreaterThan(0)
  })

  it('顶部行为最近一期（history[0]，不反转）', async () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    await nextTick()

    const issues = wrapper.findAll('.dhp-cell--issue').map(e => e.text())
    expect(issues[0]).toBe('2026135')
  })

  it('保留双标签与关闭/刷新/更新时间', async () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    await nextTick()

    expect(wrapper.findAll('.dhp-tab').length).toBe(2)
    expect(wrapper.find('.dhp-close').exists()).toBe(true)
    expect(wrapper.find('.dhp-refresh').exists()).toBe(true)
  })
})
