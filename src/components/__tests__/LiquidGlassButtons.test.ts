import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { liquidGlass } from '@/directives/liquidGlass'
import LuckyNumberPicker from '@/components/LuckyNumberPicker.vue'
import NumberPickerModal from '@/components/NumberPickerModal.vue'
import BirthdayPicker from '@/components/BirthdayPicker.vue'
import KillRulesModal from '@/components/KillRulesModal.vue'
import WuxingQilieModal from '@/components/WuxingQilieModal.vue'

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
