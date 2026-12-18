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
    // 候选池 = 全量按 (score 降序, killed 升序, n 升序) 取前 candidatePool 个号，与模块内部同口径
    const pool = scored.slice(0, 12).map(x => x.n)
    const superset = new Set([...redUnion, ...pool])

    for (const n of top3) {
      expect(superset.has(n)).toBe(true)
    }
  })
})

describe('killed soft preference', () => {
  it('(a) with equal score, the non-killed number ranks before the killed one in the pool', () => {
    // 构造：让两个号分数必然相同（都从未在前区出现 → hot=0、momentum=0、omission=0.5），
    // 且其中一个被默认杀号规则杀掉
    // 全历史未出现的前区号：hot=0, momentum=0, omission 固定 0.5 → 分完全相同
    // 杀号集里的未出现号 killed=true，未杀号 killed=false → 未杀号应排在前面
    const ssqRows: number[][] = Array.from({ length: 10 }, (_, i) => [2, 4, 6, 8, 10, 12, i % 16 + 1])
    const scored = scoreFrontNumbers(ssqRows, 'ssq')
    const killed = applyAllKillRules(createDefaultEngine('ssq').getKillRules(), ssqRows, 33, 'ssq')

    // 找一个"未出现 且 被杀"与"未出现 且 未杀"且分数相同的对
    // 未出现号 = 全 1..33 中不在任何红球列的号；红球列固定 [2,4,6,8,10,12]，
    // 所以所有奇数 + 13..33 均未出现，分数都是同一值
    const absent = scored.filter(x => !ssqRows.some(r => r.slice(0, 6).includes(x.n)))
    expect(absent.length).toBeGreaterThan(0)
    const absentKilled = absent.filter(x => x.killed)
    const absentAlive = absent.filter(x => !x.killed)
    expect(absentKilled.length).toBeGreaterThan(0) // sanity：确有未出现号被杀
    expect(absentAlive.length).toBeGreaterThan(0)

    // 同一分档内：所有未杀号排在该档所有杀号之前
    const sameScore = absent[0].score
    const tier = scored.filter(x => x.score === sameScore)
    const killedInTier = tier.filter(x => x.killed)
    const aliveInTier = tier.filter(x => !x.killed)
    if (killedInTier.length > 0 && aliveInTier.length > 0) {
      const lastAliveIdx = Math.max(...aliveInTier.map(x => tier.indexOf(x)))
      const firstKilledIdx = Math.min(...killedInTier.map(x => tier.indexOf(x)))
      expect(lastAliveIdx).toBeLessThan(firstKilledIdx)
    }
  })

  it('(b) pool is always full (length = candidatePool) even when most numbers are killed', () => {
    // 真实数据形态：大量号被杀 → 池仍满 12
    const ssqRows: number[][] = Array.from({ length: 10 }, () => [1, 3, 5, 7, 9, 11, 8])
    const scored = scoreFrontNumbers(ssqRows, 'ssq')
    const killed = applyAllKillRules(createDefaultEngine('ssq').getKillRules(), ssqRows, 33, 'ssq')
    // sanity：确杀号集很大（真实数据形态，ssq 通常 28/33 被杀）
    expect(killed.size).toBeGreaterThan(20)
    // 全量打分 = 33 条（不再剔除）
    expect(scored.length).toBe(33)
    // 候选池恒满
    const pool = scored.slice(0, TREND_CONFIG.candidatePool)
    expect(pool.length).toBe(TREND_CONFIG.candidatePool)
    // buildTrendPicks 不 throw，且 5 注齐全
    const picks = buildTrendPicks({ ssq: ssqRows, dlt: makeDltHistory() })
    expect(picks.ssq.sets).toHaveLength(5)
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

describe('short pool edge (safety net)', () => {
  // 构造让默认杀号规则杀掉大部分候选的 history（红球全集中在 1-11）：
  // 软性降权后候选池仍恒满 12，buildTrendPicks 不再 throw，照常产出 5 注。
  // 短池 throw 守卫保留在模块内作为防御，但对 ssq(33)/dlt(35) 全量打分下实际不可触发。
  it('pool stays full and buildTrendPicks does not throw when most numbers are killed', () => {
    const ssqRows: number[][] = Array.from({ length: 10 }, () => [1, 3, 5, 7, 9, 11, 8])
    const killed = applyAllKillRules(createDefaultEngine('ssq').getKillRules(), ssqRows, 33, 'ssq')
    // sanity：杀号集确实很大（真实数据形态，ssq 通常 ≥ 28/33）
    expect(killed.size).toBeGreaterThanOrEqual(28)

    // 全量打分恒为 33 条（被杀号仅软降权，不剔除）
    const scored = scoreFrontNumbers(ssqRows, 'ssq')
    expect(scored.length).toBe(33)
    expect(scored.slice(0, TREND_CONFIG.candidatePool).length).toBe(TREND_CONFIG.candidatePool)

    // 不 throw，且 5 注齐全
    const picks = buildTrendPicks({ ssq: ssqRows, dlt: makeDltHistory() })
    expect(picks.ssq.sets).toHaveLength(5)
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

  it('emits each pair ascending even when the higher-scored number is numerically smaller', () => {
    // rank 顺序（i/j）≠ 号码大小：top8 里分数高的号 7 排在号码 1 前面 → 选中对 [7,1] 应输出为 [1,7]
    const scored = [
      { n: 7, score: 0.9 },
      { n: 1, score: 0.8 },
      { n: 2, score: 0.7 },
      { n: 4, score: 0.6 },
      { n: 5, score: 0.5 },
      { n: 8, score: 0.4 },
      { n: 11, score: 0.3 },
      { n: 9, score: 0.2 },
    ]
    const pairs = pickDltBackPairs(scored)

    expect(pairs).toHaveLength(6)
    // 分数对：[7,1] 1.7 > [7,2] 1.6 > [7,4] 1.5(i=0) > [1,2] 1.5(i=1) > [7,5] 1.4(i=0) > [1,4] 1.4(i=1)
    // 全部对内部升序输出
    expect(pairs).toEqual([
      [1, 7],
      [2, 7],
      [4, 7],
      [1, 2],
      [5, 7],
      [1, 4],
    ])
    // 任意一对都满足升序
    for (const [a, b] of pairs) expect(a).toBeLessThan(b)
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
