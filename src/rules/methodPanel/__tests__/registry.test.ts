import { describe, it, expect } from 'vitest'
import { methodPanelMethods, getMethodModule } from '../index'

describe('methodPanel registry', () => {
  it('registers method 1 and returns undefined for unknown id', () => {
    expect(methodPanelMethods.map(m => m.id)).toEqual(['head-tail-cross'])
    expect(getMethodModule('head-tail-cross')?.no).toBe(1)
    expect(getMethodModule('nope')).toBeUndefined()
  })
})
