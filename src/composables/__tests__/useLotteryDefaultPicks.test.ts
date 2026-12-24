import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { generateSSQ, generateDLT, setCurrentLotteryType } from '../useLottery'
import { clearActiveMethod, setActiveMethodId } from '../useMethodPanel'
import { ssqHistoryData, dltHistoryData } from '../useHistoryData'
import { brokenRowEnabled, brokenColumnEnabled } from '../useWuxingQilie'
import { ssqRedNumbers, ssqBlueNumbers, dltRedNumbers, dltBlueNumbers } from '../useUserSelections'
import { buildSingleTypePicks, type SsqSet, type DltSet } from '@/rules/predict/trendPredictor'

vi.mock('@/components/toast', () => ({ showToast: vi.fn(), hideToast: vi.fn() }))

/** 30 期确定性 ssq 历史行（挂载到 ssqHistoryData）：7 高频（25/30 行），蓝列 8 高频 */
function makeSsqRows() {
  const rows: Array<{ issue: string; red: number[]; blue: number }> = []
  for (let i = 0; i < 30; i++) {
    const red: number[] = [2, 11, 19, 27]
    if (i % 3 !== 2) red.push(7) // 25/30 行
    if (i === 29) red.push(33) // 仅 1 次
    red.sort((a, b) => a - b)
    const blue = i < 25 ? 8 : i === 25 ? 15 : 3
    rows.push({ issue: `t${i}`, red, blue })
  }
  return rows
}

/** 30 期确定性 ssq 历史（trendPredictor 输入形式：新→旧，[6红, 1蓝]） */
function makeSsqHistory(): number[][] {
  return makeSsqRows().map(r => [...r.red, r.blue])
}

/** 30 期确定性 dlt 历史行（挂载到 dltHistoryData）：前区 7 高频，后区 4 高频 */
function makeDltRows() {
  const rows: Array<{ issue: string; front: number[]; back: number[] }> = []
  for (let i = 0; i < 30; i++) {
    const front: number[] = [3, 13, 25]
    if (i % 3 !== 2) front.push(7)
    if (i === 29) front.push(33)
    front.sort((a, b) => a - b)
    let back: number[]
    if (i % 6 === 0) back = [4, 9]
    else if (i % 6 === 1) back = [4, 12]
    else back = [1, 5]
    rows.push({ issue: `t${i}`, front, back })
  }
  return rows
}

/** 30 期确定性 dlt 历史（trendPredictor 输入形式：新→旧，[5前, 2后]） */
function makeDltHistory(): number[][] {
  return makeDltRows().map(r => [...r.front, ...r.back])
}

function resetAll() {
  clearActiveMethod()
  setCurrentLotteryType('ssq') // 复位彩种，避免 dlt 测试泄漏
  ssqRedNumbers.value = []
  ssqBlueNumbers.value = []
  dltRedNumbers.value = []
  dltBlueNumbers.value = []
  brokenRowEnabled.value = false
  brokenColumnEnabled.value = false
  ssqHistoryData.value = []
  dltHistoryData.value = []
}

function assertAscending(nums: number[]) {
  for (let i = 1; i < nums.length; i++) {
    expect(nums[i]).toBeGreaterThan(nums[i - 1])
  }
}

describe('无选择默认按历史数据推荐（初始化界面）', () => {
  beforeEach(resetAll)
  afterEach(resetAll)

  it('ssq：无任何选择 + 足量历史 → 与 trendPredictor 完全一致的单式推荐', () => {
    ssqHistoryData.value = makeSsqRows()
    const expected = buildSingleTypePicks(makeSsqHistory(), 'ssq', 5) as SsqSet[]
    const expectedResults = expected.map(s => ({ type: 'single' as const, red: [...s.red], blue: [s.blue] }))

    const result = generateSSQ(5, 'single')
    expect(result).toHaveLength(5)
    expect(result).toEqual(expectedResults)
    result.forEach(r => {
      expect(r.type).toBe('single')
      expect(r.red).toHaveLength(6)
      expect(r.blue).toHaveLength(1)
      assertAscending(r.red)
      r.red.forEach(n => {
        expect(n).toBeGreaterThanOrEqual(1)
        expect(n).toBeLessThanOrEqual(33)
      })
      expect(r.blue[0]).toBeGreaterThanOrEqual(1)
      expect(r.blue[0]).toBeLessThanOrEqual(16)
    })
  })

  it('dlt：无任何选择 + 足量历史 → 与 trendPredictor 完全一致的单式推荐', () => {
    setCurrentLotteryType('dlt')
    dltHistoryData.value = makeDltRows()
    const expected = buildSingleTypePicks(makeDltHistory(), 'dlt', 5) as DltSet[]
    const expectedResults = expected.map(s => ({ type: 'single' as const, front: [...s.front], back: [...s.back] }))

    const result = generateDLT(5, 'single')
    expect(result).toHaveLength(5)
    expect(result).toEqual(expectedResults)
    result.forEach(r => {
      expect(r.type).toBe('single')
      expect(r.front).toHaveLength(5)
      expect(r.back).toHaveLength(2)
      assertAscending(r.front)
      assertAscending(r.back)
      r.front.forEach(n => {
        expect(n).toBeGreaterThanOrEqual(1)
        expect(n).toBeLessThanOrEqual(35)
      })
      r.back.forEach(n => {
        expect(n).toBeGreaterThanOrEqual(1)
        expect(n).toBeLessThanOrEqual(12)
      })
    })
  })

  it('ssq：请求注数 > 5 时循环补齐，且恒为合法单式', () => {
    ssqHistoryData.value = makeSsqRows()
    const result = generateSSQ(8, 'single')
    expect(result).toHaveLength(8)
    result.forEach(r => {
      expect(r.type).toBe('single')
      expect(r.red).toHaveLength(6)
      expect(r.blue).toHaveLength(1)
      assertAscending(r.red)
    })
  })

  it('ssq：历史不足 minHistory 期 → 回落随机路径（结构仍合法）', () => {
    ssqHistoryData.value = makeSsqRows().slice(0, 3) // 3 期 < 10
    const result = generateSSQ(5, 'single')
    expect(result).toHaveLength(5)
    result.forEach(r => {
      expect(r.type).toBe('single')
      expect(r.red).toHaveLength(6)
      expect(r.blue).toHaveLength(1)
      assertAscending(r.red)
    })
  })

  it('ssq：选了固定号码 → 走原规则输出（固定号优先，不走历史推荐）', () => {
    ssqHistoryData.value = makeSsqRows()
    ssqRedNumbers.value = [1, 2, 3, 4, 5, 6]
    // 与首页一致传默认目标数（6+1 单式）
    const result = generateSSQ(1, 'single', 6, 1)
    expect(result[0].type).toBe('single')
    expect(result[0].red).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('ssq：选了复式 → 走原规则输出（复式结构，不走历史单式推荐）', () => {
    ssqHistoryData.value = makeSsqRows()
    const result = generateSSQ(1, 'multiple')
    expect(result[0].type).toBe('multiple')
    expect(result[0].red.length).toBeGreaterThan(6)
  })

  it('ssq：改了红球数量 → 走原规则输出（target 生效，不走历史推荐）', () => {
    ssqHistoryData.value = makeSsqRows()
    const result = generateSSQ(1, 'single', 7, 1)
    expect(result[0].type).toBe('multiple')
    expect(result[0].red).toHaveLength(7)
  })

  it('ssq：启用了面板方法 → 走原规则输出（不走历史单式推荐）', () => {
    ssqHistoryData.value = makeSsqRows()
    setActiveMethodId('tail-remainder') // 方法3 尾数余数法（候选注入）
    const result = generateSSQ(1, 'single', 10, 1)
    // target 10 红生效 → 复式结构，证明未走「历史单式推荐」（6 红）
    expect(result[0].type).toBe('multiple')
    expect(result[0].red).toHaveLength(10)
  })
})
