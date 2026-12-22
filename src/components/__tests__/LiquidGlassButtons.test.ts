import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { liquidGlass } from '@/directives/liquidGlass'
import LuckyNumberPicker from '@/components/LuckyNumberPicker.vue'
import NumberPickerModal from '@/components/NumberPickerModal.vue'
import BirthdayPicker from '@/components/BirthdayPicker.vue'
import KillRulesModal from '@/components/KillRulesModal.vue'
import WuxingQilieModal from '@/components/WuxingQilieModal.vue'
import TabSwitcher from '@/components/TabSwitcher.vue'
import PageHeader from '@/components/PageHeader.vue'
import NoteCounter from '@/components/NoteCounter.vue'
import RuleAnalysis from '@/views/RuleAnalysis.vue'
import NumberBallGrid from '@/components/NumberBallGrid.vue'
import WuxingNumberGrid from '@/components/WuxingNumberGrid.vue'
import BackZoneGrid from '@/components/BackZoneGrid.vue'

const global = { directives: { lg: liquidGlass } }

describe('选择器组件液态玻璃按钮', () => {
  it('LuckyNumberPicker 确认/取消挂 v-lg', () => {
    const w = mount(LuckyNumberPicker, { props: { theme: 'ssq' }, global })
    expect(w.find('.picker-btn--confirm').attributes('data-lg')).toBe('')
    expect(w.find('.picker-btn--cancel').attributes('data-lg')).toBe('')
  })
  it('NumberPickerModal 关闭挂 v-lg、号码球 spotless', () => {
    const w = mount(NumberPickerModal, {
      props: { visible: true, title: '测试', type: 'red', lotteryType: 'ssq', selectedNumbers: [] },
      global,
    })
    expect(w.find('.picker-close').attributes('data-lg')).toBe('')
    expect(w.find('.number-ball').classes()).toContain('lg--spotless')
  })
  it('BirthdayPicker 增减钮挂 v-lg', () => {
    const w = mount(BirthdayPicker, { props: { theme: 'ssq' }, global })
    expect(w.findAll('.bp-btn')[0].attributes('data-lg')).toBe('')
  })
})

describe('规则弹窗液态玻璃按钮', () => {
  it('KillRulesModal：apply/close 挂 v-lg、tab 走 before、开关 label spotless', () => {
    const w = mount(KillRulesModal, { props: { visible: true, lotteryType: 'ssq' }, global })
    expect(w.find('.km-btn--apply').attributes('data-lg')).toBe('')
    expect(w.find('.km-close').attributes('data-lg')).toBe('')
    expect(w.find('.km-tab').attributes('data-lg')).toBe('before')
    expect(w.find('.km-toggle').classes()).toContain('lg--spotless')
  })
  it('WuxingQilieModal：apply 挂 v-lg、开关 label spotless', () => {
    const w = mount(WuxingQilieModal, { props: { visible: true, lotteryType: 'ssq' }, global })
    expect(w.find('.wq-btn--apply').attributes('data-lg')).toBe('')
    expect(w.find('.wq-toggle').classes()).toContain('lg--spotless')
  })
})

describe('Tab/面板/其余组件液态玻璃按钮', () => {
  it('TabSwitcher / PageHeader / NoteCounter 按钮挂 v-lg', () => {
    const w = mount(TabSwitcher, { global })
    expect(w.find('.tab-btn').attributes('data-lg')).toBe('')
    const ph = mount(PageHeader, { global })
    expect(ph.findAll('.history-btn')[0].attributes('data-lg')).toBe('')
    const nc = mount(NoteCounter, { global })
    expect(nc.findAll('.counter-btn')[0].attributes('data-lg')).toBe('')
  })
  it('RuleAnalysis 侧栏挂 v-lg、格子 spotless', async () => {
    const w = mount(RuleAnalysis, { global })
    expect(w.find('.sidebar-item').attributes('data-lg')).toBe('')
    // num-cell 仅在「定胆」模块渲染
    const boldItem = w.findAll('.sidebar-item').find((b) => b.text().includes('定胆'))
    expect(boldItem).toBeTruthy()
    await boldItem!.trigger('click')
    await w.vm.$nextTick()
    expect(w.find('.num-cell').classes()).toContain('lg--spotless')
  })
})

describe('选号网格液态玻璃格子', () => {
  it('格子 spotless（不挂光斑/监听）', () => {
    const w = mount(NumberBallGrid, { props: { totalNumbers: 12, maxCount: 6 }, global })
    expect(w.find('.grid-ball').classes()).toContain('lg--spotless')
    const wz = mount(WuxingNumberGrid, { props: { totalNumbers: 12, maxCount: 6 }, global })
    expect(wz.find('.wuxing-cell').classes()).toContain('lg--spotless')
    const bz = mount(BackZoneGrid, { props: { totalNumbers: 12, maxCount: 2 }, global })
    expect(bz.find('.bz-cell').classes()).toContain('lg--spotless')
  })
})
