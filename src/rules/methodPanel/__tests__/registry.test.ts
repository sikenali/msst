import { describe, it, expect } from 'vitest'
import { methodPanelMethods, getMethodModule } from '../index'

describe('methodPanel registry', () => {
  it('registers methods in order and returns undefined for unknown id', () => {
    expect(methodPanelMethods.map(m => m.id)).toEqual([
      'head-tail-cross',
      'position-tail-overlay',
      'tail-remainder',
      'seven-remainder',
      'substitute-ring',
      'five-row-seven-col',
      'head-tail-sum-34',
      'span-sum-cross',
      'nine-step-flow',
      'layer-point-kill',
    ])
    expect(getMethodModule('head-tail-cross')?.no).toBe(1)
    expect(getMethodModule('position-tail-overlay')?.no).toBe(2)
    expect(getMethodModule('tail-remainder')?.no).toBe(3)
    expect(getMethodModule('seven-remainder')?.no).toBe(4)
    expect(getMethodModule('substitute-ring')?.no).toBe(5)
    expect(getMethodModule('five-row-seven-col')?.no).toBe(6)
    expect(getMethodModule('head-tail-sum-34')?.no).toBe(7)
    expect(getMethodModule('span-sum-cross')?.no).toBe(8)
    expect(getMethodModule('nine-step-flow')?.no).toBe(9)
    expect(getMethodModule('layer-point-kill')?.no).toBe(10)
    expect(getMethodModule('nope')).toBeUndefined()
  })
})
