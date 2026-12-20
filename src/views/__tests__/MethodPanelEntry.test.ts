import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import RuleAnalysis from '../RuleAnalysis.vue'

describe('method panel entry', () => {
  it('links to /method-panel from analysis page', () => {
    const w = mount(RuleAnalysis, { global: { stubs: { routerLink: true } } })
    const link = w.findAll('a, .entry-link').find(el => el.text().includes('选号方法面板'))
    expect(link).toBeDefined()
  })
})
