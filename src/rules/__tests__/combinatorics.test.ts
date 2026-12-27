import { describe, it, expect } from 'vitest'
import { combination, countSingle, countMultiple, countDantuo, countNotes, MAX_NOTES, expandNotes } from '../combinatorics'

describe('combination', () => {
  it('computes C(n,k)', () => {
    expect(combination(33, 6)).toBe(1107568)
    expect(combination(35, 5)).toBe(324632)
    expect(combination(5, 2)).toBe(10)
  })
  it('returns 0 for invalid input', () => {
    expect(combination(3, 5)).toBe(0)
    expect(combination(0, 0)).toBe(1)
  })
})

describe('countNotes 单式/复式/胆拖', () => {
  it('单式 ssq：6红+1蓝 = 1注', () => {
    expect(countSingle([1,2,3,4,5,6], [7], 'ssq')).toBe(1)
  })
  it('单式 dlt：5前+2后 = 1注', () => {
    expect(countSingle([1,2,3,4,5], [6,7], 'dlt')).toBe(1)
  })
  it('单式数量不足 = 0注', () => {
    expect(countSingle([1,2,3], [7], 'ssq')).toBe(0)
  })
  it('复式 ssq：C(7,6)×2蓝 = 14注', () => {
    expect(countMultiple([1,2,3,4,5,6,7], [8,9], 'ssq')).toBe(14)
  })
  it('复式 dlt：C(6,5)×C(3,2) = 18注', () => {
    expect(countMultiple([1,2,3,4,5,6], [7,8,9], 'dlt')).toBe(18)
  })
  it('胆拖 ssq：胆2拖5×3蓝 = C(5,4)×3 = 15注', () => {
    expect(countDantuo([1,2], [3,4,5,6,7], [8,9,10], 'ssq')).toBe(15)
  })
  it('胆拖 dlt：胆1拖6×C(3,2) = C(6,4)×3 = 45注', () => {
    expect(countDantuo([1], [2,3,4,5,6,7], [8,9,10], 'dlt')).toBe(45)
  })
  it('胆拖非法（胆≥标准）返回 0', () => {
    expect(countDantuo([1,2,3,4,5,6], [7], [8], 'ssq')).toBe(0)
  })
  it('MAX_NOTES = 200', () => {
    expect(MAX_NOTES).toBe(200)
  })
})

describe('expandNotes', () => {
  it('单式展开为 1 注', () => {
    const r = expandNotes({ mode: 'single', front: [1,2,3,4,5,6], back: [7] }, 'ssq')
    expect(r.noteCount).toBe(1)
    expect(r.notes).toEqual([{ type: 'single', front: [1,2,3,4,5,6], back: [7] }])
    expect(r.overLimit).toBe(false)
  })
  it('复式展开为全组合且升序', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7], back: [8,9] }, 'ssq')
    expect(r.noteCount).toBe(14)
    expect(r.notes[0].front).toEqual([1,2,3,4,5,6])
    expect(r.notes[13].front).toEqual([2,3,4,5,6,7])
  })
  it('超过 cap 时截断且 overLimit=true', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7,8,9,10], back: [11,12] }, 'ssq', 20)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(20)
    expect(r.notes.length).toBe(20)
  })
  it('胆拖非法输入返回空 notes 不抛错', () => {
    const r = expandNotes({ mode: 'dantuo', banker: [1,2,3,4,5,6], front: [7], back: [8] }, 'ssq')
    expect(r.noteCount).toBe(0)
    expect(r.notes).toEqual([])
  })
  it('复式数量不足（total=0）返回空', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5], back: [7,8] }, 'ssq')
    expect(r.noteCount).toBe(0)
    expect(r.notes).toEqual([])
    expect(r.overLimit).toBe(false)
  })
  it('胆拖合法展开：胆2拖5×3蓝=15注且前区升序', () => {
    const r = expandNotes({ mode: 'dantuo', banker: [1,2], front: [3,4,5,6,7], back: [8,9,10] }, 'ssq')
    expect(r.noteCount).toBe(15)
    expect(r.overLimit).toBe(false)
    expect(r.notes[0].front).toEqual([1,2,3,4,5,6])
    expect(r.notes[14].front).toEqual([1,2,4,5,6,7])
    expect(r.notes.every(n => n.front.length === 6)).toBe(true)
  })
  it('复式 dlt：C(6,5)×C(3,2)=18注', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6], back: [7,8,9] }, 'dlt')
    expect(r.noteCount).toBe(18)
    expect(r.overLimit).toBe(false)
    expect(r.notes[0].front).toEqual([1,2,3,4,5])
    expect(r.notes[17].front).toEqual([2,3,4,5,6])
  })
  it('cap 默认 MAX_NOTES=200', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7,8,9,10], back: [11,12] }, 'ssq')
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(MAX_NOTES)
    expect(r.notes.length).toBe(MAX_NOTES)
  })
  it('cap=0 时不生成任何注', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7], back: [8,9] }, 'ssq', 0)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(0)
    expect(r.notes).toEqual([])
  })
})
