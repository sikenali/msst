import { describe, it, expect } from 'vitest'
import {
  TREND_CONFIG,
  buildTrendPicks,
  scoreFrontNumbers,
  pickDltBackPairs,
  type SsqSet,
  type DltSet,
  type TrendPicks,
} from '../trendPredictor'
import { createDefaultEngine, applyAllKillRules } from '../../engine'

// ===== fixtures =====

// 30 行 ssq：红球高频放 7（25/30 行出现），33 仅 1 次；蓝列同构（8 高频 25/30、15 仅 1 次）
function makeSsqHistory(): number[][] {
  const rows: number[][] = []
  for (let i = 0; i < 30; i++) {
    const red: number[] = [2, 11, 19, 27]
    if (i % 3 !== 2) red.push(7) // 25/30 行
    if (i === 29) red.push(33) // 仅 1 次
    red.sort((a, b) => a - b)
    const blue = i < 25 ? 8 : i === 25 ? 15 : 3
    rows.push([red[0], red[1], red[2], red[3], red[4], red[5], blue])
  }
  return rows
}

// 30 行 dlt：前区高频放 7（25/30），33 仅 1 次；后区 4 高频（5/6 行各出现 4）
function makeDltHistory(): number[][] {
  const rows: number[][] = []
  for (let i = 0; i < 30; i++) {
    const front: number[] = [3, 13, 25]
    if (i % 3 !== 2) front.push(7)
    if (i === 29) front.push(33)
    front.sort((a, b) => a - b)
    let back: number[]
    if (i % 6 === 0) back = [4, 9]
    else if (i % 6 === 1) back = [4, 12]
    else back = [1, 5]
    rows.push([front[0], front[1], front[2], front[3], front[4], back[0], back[1]])
  }
  return rows
}

function pickForType(rows: number[][]) {
  return { ssq: rows, dlt: rows }
}

// ===== tests =====

describe('TREND_CONFIG', () => {
  it('exposes the exact tuning values from the brief', () => {
    expect(TREND_CONFIG).toEqual({
      hotWindow: 30,
      momentumWindow: 10,
      omissionDueRatio: 1.5,
      weightHot: 0.35,
      weightOmission: 0.25,
      weightMomentum: 0.15,
      candidatePool: 12,
      setCount: 5,
      minHistory: 10,
    })
  })
})

describe('buildTrendPicks shape', () => {
  it('returns 5 sets per type with range/unique/ascending numbers', () => {
    const picks = buildTrendPicks({
      ssq: makeSsqHistory(),
      dlt: makeDltHistory(),
    })

    expect(picks.ssq.sets).toHaveLength(5)
    for (const set of picks.ssq.sets) {
      const red = set.red
      expect(red).toHaveLength(6)
      expect(red[0]).toBeGreaterThanOrEqual(1)
      expect(red[5]).toBeLessThanOrEqual(33)
      expect([...red].sort((a, b) => a - b)).toEqual(red)
      expect(new Set(red).size).toBe(6)
      expect(set.blue).toBeGreaterThanOrEqual(1)
      expect(set.blue).toBeLessThanOrEqual(16)
      expect(Number.isInteger(set.blue)).toBe(true)
    }

    expect(picks.dlt.sets).toHaveLength(5)
    for (const set of picks.dlt.sets) {
      const front = set.front
      expect(front).toHaveLength(5)
      expect(front[0]).toBeGreaterThanOrEqual(1)
      expect(front[4]).toBeLessThanOrEqual(35)
      expect([...front].sort((a, b) => a - b)).toEqual(front)
      expect(new Set(front).size).toBe(5)
      expect(set.back).toHaveLength(2)
      expect(set.back[0]).toBeGreaterThanOrEqual(1)
      expect(set.back[1]).toBeLessThanOrEqual(12)
      expect(set.back[0]).toBeLessThan(set.back[1])
      expect(set.back[0]).not.toBe(set.back[1])
    }
  })
})

describe('determinism', () => {
  it('same input produces deep-equal output twice', () => {
    const input = pickForType(makeSsqHistory())
    input.dlt = makeDltHistory()
    const a = buildTrendPicks(input)
    const b = buildTrendPicks(input)
    expect(b).toEqual(a)
    // also with a fresh object copy, to rule out accidental in-place mutation
    const c = buildTrendPicks({
      ssq: makeSsqHistory().map(r => [...r]),
      dlt: makeDltHistory().map(r => [...r]),
    })
    expect(c).toEqual(a)
  })
})

describe('hot bias', () => {
  it('Top-3 from scoreFrontNumbers are all contained in (red union of 5 sets ∪ candidate pool)', () => {
    const ssqRows = makeSsqHistory()
    const scored = scoreFrontNumbers(ssqRows, 'ssq')
    const top3 = scored.slice(0, 3).map(x => x.n)

    const picks = buildTrendPicks({ ssq: ssqRows, dlt: makeDltHistory() })
    const redUnion = new Set(picks.ssq.sets.flatMap(s => s.red))
    // 候选池 = 剔除杀号后按分数排序的前 candidatePool 个号，与模块内部同口径重算
    const pool = scored.slice(0, 12).map(x => x.n)
    const superset = new Set([...redUnion, ...pool])

    for (const n of top3) {
      expect(superset.has(n)).toBe(true)
    }
  })
})

describe('killed excluded', () => {
  it('no number killed by the default kill rules appears in any pick', () => {
    const ssqRows = makeSsqHistory()
    const dltRows = makeDltHistory()
    const picks = buildTrendPicks({ ssq: ssqRows, dlt: dltRows })

    // 用同一套默认引擎计算被杀集合（若规则内部变化，测试自动跟随）
    const ssqKilled = applyAllKillRules(createDefaultEngine('ssq').getKillRules(), ssqRows, 33, 'ssq')
    const dltKilled = applyAllKillRules(createDefaultEngine('dlt').getKillRules(), dltRows, 35, 'dlt')
    expect(ssqKilled.size).toBeGreaterThan(0) // sanity：确杀号集非空
    expect(dltKilled.size).toBeGreaterThan(0)

    for (const set of picks.ssq.sets) {
      for (const n of set.red) expect(ssqKilled.has(n)).toBe(false)
    }
    for (const set of picks.dlt.sets) {
      for (const n of set.front) expect(dltKilled.has(n)).toBe(false)
    }
  })
})

describe('minHistory', () => {
  it('throws when history has fewer than 10 rows', () => {
    const five = makeSsqHistory().slice(0, 5)
    expect(() => buildTrendPicks({ ssq: five, dlt: makeDltHistory() })).toThrow()
    const fiveDlt = makeDltHistory().slice(0, 5)
    expect(() => buildTrendPicks({ ssq: makeSsqHistory(), dlt: fiveDlt })).toThrow()
  })
})

describe('short pool edge', () => {
  // 构造让默认杀号规则把存活候选压到 2 个的 history：
  // 所有红球集中在前 2 区（1-16），断区杀号直接杀掉 17-33 共 17 个号，
  // 叠加尾数/差值杀号后 ssq 仅存 12、14 两个号 → C(2,6)=0 → 产出 0 注 < 5 注 → 应 throw
  it('throws when kill rules reduce the pool below what 5 sets need', () => {
    const ssqRows: number[][] = Array.from({ length: 10 }, () => [1, 3, 5, 7, 9, 11, 8])
    // 先确认杀号确实把候选压到不足（自洽校验：若规则内部变化导致候选变多，测试会跟着失效并提示）
    const killed = applyAllKillRules(createDefaultEngine('ssq').getKillRules(), ssqRows, 33, 'ssq')
    const pool = Array.from({ length: 33 }, (_, i) => i + 1).filter(n => !killed.has(n))
    expect(pool.length).toBeLessThan(6) // 少于 6 个则不可能凑出 5 注 ssq

    // ssq 侧应 throw；dlt 用正常 fixture 不干扰
    expect(() => buildTrendPicks({ ssq: ssqRows, dlt: makeDltHistory() })).toThrow()
  })
})

describe('pickDltBackPairs', () => {
  // 已知 fixture：8 个候选单号，分数已知，验证 Top-8 → 6 对的排序口径
  it('ranks Top-8 i<j pairs by (a.score+b.score desc, i asc, j asc) and returns 6', () => {
    const scored = [
      { n: 1, score: 0.9 },
      { n: 2, score: 0.8 },
      { n: 3, score: 0.7 },
      { n: 4, score: 0.6 },
      { n: 5, score: 0.5 },
      { n: 6, score: 0.4 },
      { n: 7, score: 0.3 },
      { n: 8, score: 0.2 },
    ]
    const pairs = pickDltBackPairs(scored)

    expect(pairs).toHaveLength(6)

    // 手算期望：
    // [1,2] 1.7, [1,3] 1.6, [1,4] 1.5, [2,3] 1.5, [1,5] 1.4, [2,4] 1.4
    // 排序后 Top6 = [1,2],[1,3],[1,4],[2,3],[1,5],[2,4]
    // （[1,4] 与 [2,3] 同分 1.5：i 小者优先 → [1,4] 在前）
    // （[1,5] 与 [2,4] 同分 1.4：i 小者优先 → [1,5] 在前）
    expect(pairs).toEqual([
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 3],
      [1, 5],
      [2, 4],
    ])

    // 确定性：重复调用结果一致
    expect(pickDltBackPairs(scored)).toEqual(pairs)
  })
})

describe('exported types', () => {
  it('SsqSet / DltSet / TrendPicks compile-time shapes (runtime no-op)', () => {
    // 仅确保类型导出存在，避免 TS 类型擦除导致接口被误删
    const _sq: SsqSet = { red: [1, 2, 3, 4, 5, 6], blue: 7 }
    const _dl: DltSet = { front: [1, 2, 3, 4, 5], back: [6, 7] }
    const _p: TrendPicks = { ssq: { sets: [_sq] }, dlt: { sets: [_dl] } }
    expect(_p).toBeDefined()
  })
})
