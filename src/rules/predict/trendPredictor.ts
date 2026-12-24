import { createDefaultEngine, applyAllKillRules } from '../engine'

export interface SsqSet { red: number[]; blue: number }
export interface DltSet { front: number[]; back: number[] }
export interface TrendPicks { ssq: { sets: SsqSet[] }; dlt: { sets: DltSet[] } }

export const TREND_CONFIG = {
  hotWindow: 30,
  momentumWindow: 10,
  omissionDueRatio: 1.5,
  weightHot: 0.35,
  weightOmission: 0.25,
  weightMomentum: 0.15,
  candidatePool: 12,
  setCount: 5,
  minHistory: 10,
} as const

// ===== 前区模型（热号/遗漏/动量）=====

/**
 * 计算前区每个号码（1..range）的热号/遗漏/动量分数，全部号码都打分（不做硬性剔除），
 * 被杀号标注 killed: true 用于软性降权。
 * 返回按 (score 降序, killed 升序（未杀号优先）, n 升序) 排序的数组。
 * - hot: 近 min(hotWindow, len) 行出现次数 / 窗口
 * - omission: currentOmission / (avgOmission * omissionDueRatio)，夹 [0,1]；
 *   全历史未出现时固定 0.5
 * - momentum: 近 momentumWindow 行出现次数 / momentumWindow
 * - score = (wHot*hot + wOmission*omission + wMomentum*momentum) / (wHot + wOmission + wMomentum)
 */
export function scoreFrontNumbers(
  history: number[][],
  type: 'ssq' | 'dlt'
): Array<{ n: number; score: number; killed: boolean }> {
  const range = type === 'ssq' ? 33 : 35
  const len = history.length

  // 被杀号（前区）：默认引擎 10 条前区杀号规则；仅用于标注/软降权，不做剔除
  const engine = createDefaultEngine(type)
  const killed = applyAllKillRules(engine.getKillRules(), history, range, type)

  const hotWindow = Math.min(TREND_CONFIG.hotWindow, len)
  const momWindow = Math.min(TREND_CONFIG.momentumWindow, len)

  const frontCount = type === 'ssq' ? 6 : 5
  const totalCount: number[] = new Array(range + 1).fill(0)
  const hotCount: number[] = new Array(range + 1).fill(0)
  const momCount: number[] = new Array(range + 1).fill(0)
  const foundAt: number[] = new Array(range + 1).fill(-1)

  for (let i = 0; i < len; i++) {
    const front = history[i].slice(0, frontCount)
    for (const n of front) {
      if (n < 1 || n > range) continue
      totalCount[n]++
      if (i < hotWindow) hotCount[n]++
      if (i < momWindow) momCount[n]++
      if (foundAt[n] === -1) foundAt[n] = i
    }
  }

  const scored: Array<{ n: number; score: number; killed: boolean }> = []
  for (let n = 1; n <= range; n++) {
    const hot = hotWindow > 0 ? hotCount[n] / hotWindow : 0

    // currentOmission：距上次出现的行数（行 0 = 最新）；全历史未出现则 = len
    const currentOmission = foundAt[n] === -1 ? len : foundAt[n]
    const avgOmission = totalCount[n] > 0 ? (len - 1) / totalCount[n] : 0
    const omission = avgOmission > 0
      ? Math.min(currentOmission / (avgOmission * TREND_CONFIG.omissionDueRatio), 1)
      : 0.5

    const momentum = momWindow > 0 ? momCount[n] / momWindow : 0

    const wSum = TREND_CONFIG.weightHot + TREND_CONFIG.weightOmission + TREND_CONFIG.weightMomentum
    const score = (
      TREND_CONFIG.weightHot * hot +
      TREND_CONFIG.weightOmission * omission +
      TREND_CONFIG.weightMomentum * momentum
    ) / wSum

    scored.push({ n, score, killed: killed.has(n) })
  }

  // 按 score 降序、killed 升序（未杀号优先）、n 升序（显式 tie-break）
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.killed !== b.killed) return a.killed ? 1 : -1
    return a.n - b.n
  })
  return scored
}

// ===== 候选池 + 组合枚举 =====

/** 候选池：对全量打分结果按 (score 降序, killed 升序, n 升序) 取 Top candidatePool。
 *  被杀号不再剔除，仅软性降权（killed 排在未杀号之后），因此池恒满。 */
function topScoringNumbers(scored: Array<{ n: number; score: number; killed: boolean }>): Array<{ n: number; score: number; killed: boolean }> {
  return scored.slice(0, TREND_CONFIG.candidatePool)
}

/** 三区覆盖度（ssq: [1-11,12-22,23-33]；dlt: [1-12,13-24,25-35]）：命中区数 / 3 */
function zoneCoverage(combo: number[], type: 'ssq' | 'dlt'): number {
  const zones: [number, number][] = type === 'ssq'
    ? [[1, 11], [12, 22], [23, 33]]
    : [[1, 12], [13, 24], [25, 35]]
  let hit = 0
  for (const [s, e] of zones) {
    if (combo.some(n => n >= s && n <= e)) hit++
  }
  return hit / zones.length
}

/** 和值是否落在近 momentumWindow 期前区和值 [min,max] 区间内 */
function sumInRange(combo: number[], history: number[][], type: 'ssq' | 'dlt'): number {
  const win = Math.min(TREND_CONFIG.momentumWindow, history.length)
  const sums = history.slice(0, win).map(row => {
    const front = type === 'ssq' ? row.slice(0, 6) : row.slice(0, 5)
    return front.reduce((a, b) => a + b, 0)
  })
  const lo = Math.min(...sums)
  const hi = Math.max(...sums)
  const s = combo.reduce((a, b) => a + b, 0)
  return s >= lo && s <= hi ? 1 : 0.2
}

/** 奇偶平衡（ssq 奇数 2–4 / dlt 奇数 2–3）：命中则 1，否则 0 */
function oddEvenBalance(combo: number[], type: 'ssq' | 'dlt'): number {
  const odd = combo.filter(n => n % 2 === 1).length
  if (type === 'ssq') return odd >= 2 && odd <= 4 ? 1 : 0
  return odd >= 2 && odd <= 3 ? 1 : 0
}

/** 每组出现连号扣 0.4，返回扣减后的连号因子（0 或负值） */
function consecutivePenalty(combo: number[]): number {
  const sorted = [...combo].sort((a, b) => a - b)
  let pairs = 0
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) pairs++
  }
  return -0.4 * pairs
}

/** DFS 升序枚举所有 C(pool, pick) 组合，按组合分取 Top setCount */
function comboTop5(
  pool: Array<{ n: number; score: number }>,
  pick: number,
  history: number[][],
  type: 'ssq' | 'dlt'
): number[][] {
  const setCount = TREND_CONFIG.setCount
  const results: { combo: number[]; score: number }[] = []

  function dfs(start: number, path: number[]): void {
    if (path.length === pick) {
      const combo = [...path].sort((a, b) => a - b)
      const score =
        0.4 * zoneCoverage(combo, type) +
        0.4 * sumInRange(combo, history, type) +
        0.2 * oddEvenBalance(combo, type) +
        consecutivePenalty(combo)
      results.push({ combo, score })
      return
    }
    for (let i = start; i < pool.length; i++) {
      path.push(pool[i].n)
      dfs(i + 1, path)
      path.pop()
    }
  }

  dfs(0, [])

  // 按分降序、组合字典序升取 Top setCount
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    // 字典序升
    for (let i = 0; i < a.combo.length; i++) {
      if (a.combo[i] !== b.combo[i]) return a.combo[i] - b.combo[i]
    }
    return 0
  })

  return results.slice(0, setCount).map(r => r.combo)
}

// ===== 蓝球 / 后区 =====

/** 同前区模型作用于蓝列（ssq）或后区列（dlt），按 (score 降序, n 升序) 排序返回 */
function scoreBack(rows: number[][], type: 'ssq' | 'dlt'): Array<{ n: number; score: number }> {
  const range = type === 'ssq' ? 16 : 12
  const len = rows.length

  // 默认引擎未配置蓝/后区杀号规则（blueKillRuleNames 为空）→ backKilled 为空
  // 前区杀号规则不适用于蓝球/后区列

  const hotWindow = Math.min(TREND_CONFIG.hotWindow, len)
  const momWindow = Math.min(TREND_CONFIG.momentumWindow, len)

  const backCount = type === 'ssq' ? 1 : 2
  const totalCount = new Array(range + 1).fill(0)
  const hotCount = new Array(range + 1).fill(0)
  const momCount = new Array(range + 1).fill(0)
  const foundAt = new Array(range + 1).fill(-1)

  for (let i = 0; i < len; i++) {
    const back = type === 'ssq' ? [rows[i][rows[i].length - 1]] : rows[i].slice(rows[i].length - 2)
    for (const n of back) {
      if (n < 1 || n > range) continue
      totalCount[n]++
      if (i < hotWindow) hotCount[n]++
      if (i < momWindow) momCount[n]++
      if (foundAt[n] === -1) foundAt[n] = i
    }
  }

  // 后区每行 backCount 个，计数除以对应窗口归一（hot: 次数/(backCount*窗口)）
  const scored: Array<{ n: number; score: number }> = []
  for (let n = 1; n <= range; n++) {
    const hot = hotWindow > 0 ? hotCount[n] / (backCount * hotWindow) : 0
    const currentOmission = foundAt[n] === -1 ? len : foundAt[n]
    const avgOmission = totalCount[n] > 0 ? (len - 1) / totalCount[n] : 0
    const omission = avgOmission > 0
      ? Math.min(currentOmission / (avgOmission * TREND_CONFIG.omissionDueRatio), 1)
      : 0.5
    const momentum = momWindow > 0 ? momCount[n] / (backCount * momWindow) : 0

    const wSum = TREND_CONFIG.weightHot + TREND_CONFIG.weightOmission + TREND_CONFIG.weightMomentum
    const score = (
      TREND_CONFIG.weightHot * hot +
      TREND_CONFIG.weightOmission * omission +
      TREND_CONFIG.weightMomentum * momentum
    ) / wSum

    scored.push({ n, score })
  }

  // 按 score 降序、n 升序（显式 tie-break）
  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.n - b.n))
  return scored
}

/** dlt 后区：从 Top 8 单号里 i<j 枚举，按 (a.score+b.score 降序, i 升, j 升) 取 6 对 */
export function pickDltBackPairs(scored: Array<{ n: number; score: number }>): number[][] {
  const top8 = scored.slice(0, 8)
  const pairs: { pair: [number, number]; score: number; i: number; j: number }[] = []
  for (let i = 0; i < top8.length; i++) {
    for (let j = i + 1; j < top8.length; j++) {
      pairs.push({
        pair: [top8[i].n, top8[j].n],
        score: top8[i].score + top8[j].score,
        i,
        j,
      })
    }
  }
  pairs.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.i !== b.i) return a.i - b.i
    return a.j - b.j
  })
  return pairs.slice(0, 6).map(p => {
    // 每对内部升序（i/j 是 rank 下标，非号码大小）；pair 本身的 rank 顺序不变
    const [a, b] = p.pair
    return a < b ? [a, b] : [b, a]
  })
}

// ===== 自校验 =====

function validateOutput(
  ssqSets: SsqSet[],
  dltSets: DltSet[]
): void {
  for (const set of ssqSets) {
    if (set.red.length !== 6) throw new Error(`ssq red must have 6, got ${set.red.length}`)
    if (new Set(set.red).size !== 6) throw new Error(`ssq red has duplicates: ${set.red}`)
    for (let i = 1; i < set.red.length; i++) {
      if (set.red[i] <= set.red[i - 1]) throw new Error(`ssq red not ascending: ${set.red}`)
    }
    for (const n of set.red) {
      if (n < 1 || n > 33) throw new Error(`ssq red out of range: ${n}`)
    }
    if (set.blue < 1 || set.blue > 16 || !Number.isInteger(set.blue)) {
      throw new Error(`ssq blue out of range: ${set.blue}`)
    }
  }
  for (const set of dltSets) {
    if (set.front.length !== 5) throw new Error(`dlt front must have 5, got ${set.front.length}`)
    if (new Set(set.front).size !== 5) throw new Error(`dlt front has duplicates: ${set.front}`)
    for (let i = 1; i < set.front.length; i++) {
      if (set.front[i] <= set.front[i - 1]) throw new Error(`dlt front not ascending: ${set.front}`)
    }
    for (const n of set.front) {
      if (n < 1 || n > 35) throw new Error(`dlt front out of range: ${n}`)
    }
    if (set.back.length !== 2) throw new Error(`dlt back must have 2, got ${set.back.length}`)
    if (set.back[0] >= set.back[1]) throw new Error(`dlt back not ascending: ${set.back}`)
    for (const n of set.back) {
      if (n < 1 || n > 12) throw new Error(`dlt back out of range: ${n}`)
    }
  }
}

// ===== 主入口 =====

/**
 * 单彩种历史推导：仅对指定彩种（ssq/dlt）按热号/遗漏/动量打分，取 Top `count` 注。
 * 与 buildTrendPicks 完全同口径（同候选池、同组合分、同蓝/后区配号、同自校验），
 * 供前端「初始化界面无任何选择时默认按历史数据推荐」复用，不依赖每日一荐服务端产物。
 * - history 行格式：ssq = [6红, 1蓝]，dlt = [5前, 2后]（新→旧）
 * - count ≤ setCount(5) 按需返回；count > setCount 时返回全部 setCount 注（调用方循环补齐）
 */
export function buildSingleTypePicks(
  history: number[][],
  type: 'ssq' | 'dlt',
  count: number = TREND_CONFIG.setCount
): SsqSet[] | DltSet[] {
  if (history.length < TREND_CONFIG.minHistory) {
    throw new Error(`${type} history too short: ${history.length} < ${TREND_CONFIG.minHistory}`)
  }
  const need = Math.max(1, Math.min(count, TREND_CONFIG.setCount))

  if (type === 'ssq') {
    const scored = scoreFrontNumbers(history, 'ssq')
    const pool = topScoringNumbers(scored)
    const combos = comboTop5(pool, 6, history, 'ssq')
    if (combos.length < need) {
      throw new Error(
        `ssq: 候选池 ${pool.length} 个号，仅能产出 ${combos.length} 注 < ${need}，杀号过多请放宽规则`
      )
    }
    const backScored = scoreBack(history, 'ssq')
    const blues = backScored.slice(0, 3).map(x => x.n)
    return combos.slice(0, need).map((red, i) => ({ red, blue: blues[i % blues.length] }))
  }

  const scored = scoreFrontNumbers(history, 'dlt')
  const pool = topScoringNumbers(scored)
  const combos = comboTop5(pool, 5, history, 'dlt')
  if (combos.length < need) {
    throw new Error(
      `dlt: 候选池 ${pool.length} 个号，仅能产出 ${combos.length} 注 < ${need}，杀号过多请放宽规则`
    )
  }
  const backScored = scoreBack(history, 'dlt')
  const backPairs = pickDltBackPairs(backScored)
  return combos.slice(0, need).map((front, i) => ({ front, back: backPairs[i % backPairs.length] }))
}

export function buildTrendPicks(history: { ssq: number[][]; dlt: number[][] }): TrendPicks {
  const ssqSets = buildSingleTypePicks(history.ssq, 'ssq') as SsqSet[]
  const dltSets = buildSingleTypePicks(history.dlt, 'dlt') as DltSet[]

  validateOutput(ssqSets, dltSets)

  return { ssq: { sets: ssqSets }, dlt: { sets: dltSets } }
}
