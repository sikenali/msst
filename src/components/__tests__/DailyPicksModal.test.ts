import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref, type Ref } from 'vue'
import type { DailyPicksData } from '@/composables/useDailyPicks'

const mockFetchDailyPicks = vi.fn()
const dailyPicksMock: Ref<DailyPicksData | null> = ref(null)

vi.mock('@/composables/useDailyPicks', () => ({
  useDailyPicks: () => ({
    dailyPicks: dailyPicksMock,
    picksLoading: ref(false),
    fetchDailyPicks: mockFetchDailyPicks,
  }),
}))

import DailyPicksModal from '../DailyPicksModal.vue'

function makeFixedPicks(): DailyPicksData {
  return {
    date: '2026-12-17',
    generatedAt: '2026-12-17T01:00:00+08:00',
    ssq: {
      sets: [
        { red: [1, 2, 3, 4, 5, 6], blue: 7 },
        { red: [8, 9, 10, 11, 12, 13], blue: 8 },
        { red: [14, 15, 16, 17, 18, 19], blue: 9 },
        { red: [20, 21, 22, 23, 24, 25], blue: 10 },
        { red: [26, 27, 28, 29, 30, 31], blue: 11 },
      ],
    },
    dlt: {
      sets: [
        { front: [1, 2, 3, 4, 5], back: [1, 2] },
        { front: [6, 7, 8, 9, 10], back: [3, 4] },
        { front: [11, 12, 13, 14, 15], back: [5, 6] },
        { front: [16, 17, 18, 19, 20], back: [7, 8] },
        { front: [21, 22, 23, 24, 25], back: [9, 10] },
      ],
    },
  }
}

function mountModal(props: Record<string, unknown> = {}) {
  return mount(DailyPicksModal, {
    props: {
      visible: true,
      'onClose': () => {},
      ...props,
    },
  })
}

describe('DailyPicksModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    dailyPicksMock.value = makeFixedPicks()
  })

  it('默认渲染 ssq 标签：35 个球（30 红 + 5 蓝）', async () => {
    const wrapper = mountModal({ defaultTab: 'ssq' })
    await wrapper.vm.$nextTick()

    const balls = wrapper.findAll('.dpm-ball')
    expect(balls.length).toBe(35)
    expect(wrapper.findAll('.dpm-ball--red').length).toBe(30)
    expect(wrapper.findAll('.dpm-ball--blue').length).toBe(5)
  })

  it('切到 dlt 标签：35 个球（25 前区 + 10 后区）', async () => {
    const wrapper = mountModal({ defaultTab: 'dlt' })
    await wrapper.vm.$nextTick()

    const balls = wrapper.findAll('.dpm-ball')
    expect(balls.length).toBe(35)
    expect(wrapper.findAll('.dpm-ball--front').length).toBe(25)
    expect(wrapper.findAll('.dpm-ball--back').length).toBe(10)
  })

  it('dailyPicks 为 null 时显示"今日推荐生成中"占位', async () => {
    dailyPicksMock.value = null
    const wrapper = mountModal({ defaultTab: 'ssq' })
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.dpm-placeholder').exists()).toBe(true)
    expect(wrapper.find('.dpm-placeholder').text()).toContain('今日推荐生成中')
  })

  it('点击关闭按钮 emit close', async () => {
    const onClose = vi.fn()
    const wrapper = mountModal({ onClose })
    await wrapper.vm.$nextTick()

    await wrapper.find('.dpm-close').trigger('click')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('footer 显示 generatedAt 文案', async () => {
    dailyPicksMock.value = makeFixedPicks()
    const wrapper = mountModal({ defaultTab: 'ssq' })
    await wrapper.vm.$nextTick()

    const footer = wrapper.find('.dpm-footer')
    expect(footer.exists()).toBe(true)
    expect(footer.text()).toContain('2026-12-17')
    expect(footer.text()).toContain('由趋势预测引擎基于历史走势生成，仅供娱乐参考')
  })

  it('打开时调用 fetchDailyPicks', async () => {
    dailyPicksMock.value = null
    const wrapper = mount(DailyPicksModal, {
      props: {
        visible: false,
        'onClose': () => {},
      },
    })
    await wrapper.setProps({ visible: true, defaultTab: 'ssq' })

    expect(mockFetchDailyPicks).toHaveBeenCalled()
  })
})
