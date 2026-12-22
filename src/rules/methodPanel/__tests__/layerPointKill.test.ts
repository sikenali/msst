import { describe, it, expect } from 'vitest'
import { layerPointKill } from '../layerPointKill'

describe('method 10 layer-point kill', () => {
  it('kills hot-overdue + deep-cold + cold-tail numbers, capped 6-12', () => {
    const history = Array.from({ length: 20 }, (_, i) => [1 + i % 8, 9 + i % 8, 17 + i % 8, 25 + i % 8, 2 + i % 5, 29 + i % 4, 3 + i % 12])
    const r = layerPointKill.apply(history, 'ssq')
    expect(r.killed!.size).toBeGreaterThanOrEqual(6)
    expect(r.killed!.size).toBeLessThanOrEqual(12)
    expect([...r.killed!].every(n => n >= 1 && n <= 33)).toBe(true)
  })

  it('has the required method metadata', () => {
    expect(layerPointKill).toMatchObject({
      id: 'layer-point-kill',
      no: 10,
      kind: 'kill',
      category: '首尾结构',
      source: 'doc',
      appliesTo: ['ssq', 'dlt'],
    })
    expect(typeof layerPointKill.note).toBe('string')
    expect(layerPointKill.note).toContain('分层')
    expect(layerPointKill.legend.some(l => l.color === '#d94f4f')).toBe(true)
  })

  it('returns empty killed with a note when history is too short', () => {
    const r = layerPointKill.apply([[1, 2, 3, 4, 5, 6, 7]], 'ssq')
    expect(r.killed!.size).toBe(0)
    expect(r.note).toContain('5')
  })

  it('is deterministic and stays within the DLT main range', () => {
    const history = Array.from({ length: 20 }, (_, i) => [1 + i % 10, 8 + i % 10, 15 + i % 10, 22 + i % 10, 29 + i % 7, 2 + i % 6, 4 + i % 9])
    const a = layerPointKill.apply(history, 'dlt')
    const b = layerPointKill.apply(history, 'dlt')
    expect(a).toEqual(b)
    expect([...a.killed!].every(n => n >= 1 && n <= 35)).toBe(true)
    expect(a.killed!.size).toBeGreaterThanOrEqual(6)
    expect(a.killed!.size).toBeLessThanOrEqual(12)
  })
})
