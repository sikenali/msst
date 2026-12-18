import { describe, it, expect } from 'vitest'
import { methodPanelMethods, getMethodModule } from '../index'

describe('methodPanel registry', () => {
  it('starts empty and returns undefined for unknown id', () => {
    expect(methodPanelMethods).toEqual([])
    expect(getMethodModule('nope')).toBeUndefined()
  })
})
