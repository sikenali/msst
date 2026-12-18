import { describe, it, expect } from 'vitest'
import { RuleEngine } from '../engine'

const hist = [
  [1,2,3,4,5,6,7],
  [8,9,10,11,12,13,14],
  [15,16,17,18,19,20,21],
]

describe('RuleEngine 组合层', () => {
  it('默认模式 single 产出 1 注且 noteCount=1', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.notes.length).toBe(1)
    expect(r.noteCount).toBe(1)
    expect(r.overLimit).toBe(false)
  })
  it('mode=multiple 产出复式注数', () => {
    const eng = new RuleEngine({ type: 'ssq', mode: 'multiple', maxNotes: 200 })
    const r = eng.execute(hist)
    expect(r.noteCount).toBeGreaterThan(1)
    expect(r.notes.every(n => n.type === 'multiple')).toBe(true)
  })
  it('maxNotes 生效：超过上限 overLimit=true 且 noteCount=maxNotes', () => {
    // 默认 ssq 复式只产 3 注（C(6,6)×3），无法超 5 注上限，故用 dlt（默认产 C(5,5)×C(4,2)=6 注）触发截断
    const eng = new RuleEngine({ type: 'dlt', mode: 'multiple', maxNotes: 5 })
    const r = eng.execute(hist)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(5)
    expect(r.notes.length).toBe(5)
  })
  it('EngineResult 保留既有字段', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.killed).toBeInstanceOf(Set)
    expect(Array.isArray(r.candidates)).toBe(true)
    expect(Array.isArray(r.finalBack)).toBe(true)
  })
})
