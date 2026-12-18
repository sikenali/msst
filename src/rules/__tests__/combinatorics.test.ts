import { describe, it, expect } from 'vitest'
import { combination, countSingle, countMultiple, countDantuo, countNotes, MAX_NOTES } from '../combinatorics'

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
