import { describe, it, expect, beforeEach } from 'vitest'
import { activeMethodId, setActiveMethodId, clearActiveMethod, initActiveMethod } from '../useMethodPanel'

describe('useMethodPanel', () => {
  beforeEach(() => { localStorage.clear(); clearActiveMethod() })
  it('is mutually exclusive: set A then B keeps only B', () => {
    setActiveMethodId('a'); setActiveMethodId('b')
    expect(activeMethodId.value).toBe('b')
  })
  it('persists to localStorage and restores on init', () => {
    setActiveMethodId('head-tail-cross')
    expect(localStorage.getItem('msst_active_method')).toBe('head-tail-cross')
    initActiveMethod()
    expect(activeMethodId.value).toBe('head-tail-cross')
  })
  it('clears', () => { setActiveMethodId('a'); clearActiveMethod(); expect(activeMethodId.value).toBe('') })
})
