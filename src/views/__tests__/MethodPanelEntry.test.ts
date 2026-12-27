import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import RuleAnalysis from '../RuleAnalysis.vue'

describe('method panel entry', () => {
  it('links to /method-panel from analysis page', () => {
    const w = mount(RuleAnalysis)
    const link = w.findAll('a').find(el => el.text().includes('选号方法面板'))
    expect(link).toBeDefined()
    expect(link?.attributes('href')).toBe('/method-panel')
  })
})
