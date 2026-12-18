import type { LotteryType } from '@/rules/types'
import { getMainNums, numFreq } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

/** 双色球三区：1-11 / 12-22 / 23-33 */
function zoneOf(n: number): 0 | 1 | 2 {
  if (n <= 11) return 0
  if (n <= 22) return 1
  return 2
}

/** 三区比的 7 种合法形态（每区 1~3 枚，合计 6 枚） */
const ZONE_PATTERNS: [number, number, number][] = [
  [1, 2, 3],
  [1, 3, 2],
  [2, 1, 3],
  [2, 2, 2],
  [2, 3, 1],
  [3, 2, 1],
  [3, 1, 2],
]

type Heat = 'hot' | 'warm' | 'cold'

/** 冷热温口径：近 40 期热 ≥9 / 温 5-8 / 冷 ≤4 */
function heatOf(freq: number): Heat {
  if (freq >= 9) return 'hot'
  if (freq >= 5) return 'warm'
  return 'cold'
}

/** AC 值：两两绝对差去重后的个数再减 (号码数-1)，即标准 AC（6 红为 diffs.size-5） */
function acValue(nums: number[]): number {
  const diffs = new Set<number>()
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) diffs.add(Math.abs(nums[i] - nums[j]))
  }
  return diffs.size - (nums.length - 1)
}

/** 连号组数：极大连续段（长度 ≥2）的个数 */
function consecutiveGroups(nums: number[]): number {
  const sorted = [...nums].sort((a, b) => a - b)
  let groups = 0
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1] === sorted[i] + 1 && (i === 0 || sorted[i - 1] !== sorted[i] - 1)) groups++
  }
  return groups
}

interface Analysis {
  small: number
  hot: number
  warm: number
  cold: number
  repeat: number
  groups: number
  edges: number
  maxTail: number
  odd: number
  even: number
  sum: number
  span: number
  ac: number
}

function analyze(
  nums: number[],
  lastDraw: number[],
  freq: Map<number, number>,
  range: number,
): Analysis {
  const tailCount = new Map<number, number>()
  const edgeSet = new Set<number>()
  for (const n of lastDraw) {
    if (n - 1 >= 1) edgeSet.add(n - 1)
    if (n + 1 <= range) edgeSet.add(n + 1)
  }
  let small = 0
  let odd = 0
  let sum = 0
  let hot = 0
  let warm = 0
  let cold = 0
  for (const n of nums) {
    tailCount.set(n % 10, (tailCount.get(n % 10) ?? 0) + 1)
    if (n <= 16) small++
    if (n % 2 === 1) odd++
    sum += n
    const h = heatOf(freq.get(n) ?? 0)
    if (h === 'hot') hot++
    else if (h === 'warm') warm++
    else cold++
  }
  return {
    small,
    hot,
    warm,
    cold,
    repeat: nums.filter(n => lastDraw.includes(n)).length,
    groups: consecutiveGroups(nums),
    edges: nums.filter(n => edgeSet.has(n)).length,
    maxTail: Math.max(...tailCount.values()),
    odd,
    even: nums.length - odd,
    sum,
    span: Math.max(...nums) - Math.min(...nums),
    ac: acValue(nums),
  }
}

interface Check {
  ok: boolean
  relax: boolean
}

function checkRange(v: number, lo: number, hi: number, relaxLo: number, relaxHi: number): Check {
  return { ok: v >= lo && v <= hi, relax: v >= relaxLo && v <= relaxHi }
}

/** 各步校验：ok=原始阈值通过；relax=放宽 1 档（阈值外扩 1）后通过 */
function checksOf(a: Analysis) {
  return {
    small: checkRange(a.small, 2, 4, 1, 5),
    hot: checkRange(a.hot, 2, 2, 1, 3),
    warm: checkRange(a.warm, 2, 3, 1, 4),
    cold: checkRange(a.cold, 0, 1, 0, 2),
    repeat: { ok: a.repeat >= 1, relax: a.repeat >= 1 },
    groups: { ok: a.groups >= 1, relax: a.groups >= 1 },
    edges: checkRange(a.edges, 1, 2, 0, 3),
    tail: checkRange(a.maxTail, 0, 3, 0, 4),
    parity: { ok: a.odd >= 2 && a.odd <= 4, relax: a.odd === 1 || a.odd === 5 },
    sum: checkRange(a.sum, 90, 120, 89, 121),
    span: checkRange(a.span, 22, 30, 21, 31),
    ac: checkRange(a.ac, 3, 10, 2, 11),
  }
}

function scoreOf(a: Analysis): number {
  const c = checksOf(a)
  const weight = (x: Check): number => (x.ok ? 100 : x.relax ? 50 : 0)
  const base = [
    c.small,
    c.hot,
    c.warm,
    c.cold,
    c.repeat,
    c.groups,
    c.edges,
    c.tail,
    c.parity,
    c.sum,
    c.span,
    c.ac,
  ].reduce((s, x) => s + weight(x), 0)
  // 同分时偏好和值贴近中枢 105、AC 贴近 6
  return base - Math.abs(a.sum - 105) * 0.1 - Math.abs(a.ac - 6) * 0.1
}

/** 在固定三区比的前提下，按冷热温配额做一次确定性的初始取号 */
function pickInitial(
  quotas: [number, number, number],
  freq: Map<number, number>,
  segPrimary: '12-16' | '17-22',
  range: number,
): number[] {
  const segBonus = (n: number): number =>
    zoneOf(n) === 1 && ((segPrimary === '12-16' && n <= 16) || (segPrimary === '17-22' && n >= 17)) ? 1 : 0
  const chosen: number[] = []
  let hotLeft = 2
  let warmLeft = 3
  let coldLeft = 1
  for (let z = 0; z < 3; z++) {
    for (let k = 0; k < quotas[z]; k++) {
      const cands: number[] = []
      for (let n = 1; n <= range; n++) {
        if (zoneOf(n) === z && !chosen.includes(n)) cands.push(n)
      }
      const order: Heat[] = []
      if (hotLeft > 0) order.push('hot')
      if (warmLeft > 0) order.push('warm')
      if (coldLeft > 0) order.push('cold')
      let pick: number | undefined
      for (const h of order) {
        const pool = cands.filter(n => heatOf(freq.get(n) ?? 0) === h)
        if (pool.length === 0) continue
        pool.sort(
          (a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0) || segBonus(b) - segBonus(a) || b - a,
        )
        pick = pool[0]
        if (h === 'hot') hotLeft--
        else if (h === 'warm') warmLeft--
        else coldLeft--
        break
      }
      if (pick === undefined) {
        cands.sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0) || b - a)
        pick = cands[0]
      }
      chosen.push(pick)
    }
  }
  return chosen.sort((a, b) => a - b)
}

/**
 * 确定读法：不穷举 C(33,6)，只在同区内做有限次单号/双号替换，
 * 让九步校验（小号/冷热温/关系码/奇偶和值跨度/AC）尽量通过。
 */
function repair(
  nums: number[],
  lastDraw: number[],
  freq: Map<number, number>,
  range: number,
): number[] {
  let best = [...nums].sort((a, b) => a - b)
  let bestScore = scoreOf(analyze(best, lastDraw, freq, range))
  const evaluate = (cand: number[]): number => scoreOf(analyze(cand, lastDraw, freq, range))

  for (let iter = 0; iter < 6; iter++) {
    let next = best
    let nextScore = bestScore

    // 单号替换
    for (let i = 0; i < best.length; i++) {
      const z = zoneOf(best[i])
      for (let n = 1; n <= range; n++) {
        if (n === best[i] || best.includes(n) || zoneOf(n) !== z) continue
        const cand = [...best]
        cand[i] = n
        cand.sort((a, b) => a - b)
        const s = evaluate(cand)
        if (s > nextScore + 1e-9) {
          next = cand
          nextScore = s
        }
      }
    }

    // 双号替换（仍限同区，保持三区比不变）
    for (let i = 0; i < best.length; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const zi = zoneOf(best[i])
        const zj = zoneOf(best[j])
        for (let n = 1; n <= range; n++) {
          if (best.includes(n) || zoneOf(n) !== zi) continue
          for (let m = 1; m <= range; m++) {
            if (m === n || best.includes(m) || zoneOf(m) !== zj) continue
            const cand = [...best]
            cand[i] = n
            cand[j] = m
            cand.sort((a, b) => a - b)
            const s = evaluate(cand)
            if (s > nextScore + 1e-9) {
              next = cand
              nextScore = s
            }
          }
        }
      }
    }

    if (nextScore <= bestScore + 1e-9) break
    best = next
    bestScore = nextScore
  }
  return best
}

interface BlueResult {
  picks: number[]
  excluded: number
  penalized: number
}

/** 第 8 步：蓝球独立筛（近 50 期频次 ≥7 剔除、遗漏 >45 降权，出 3 候选并覆盖小/大） */
function pickBlue(history: number[][]): BlueResult {
  const window = history.slice(0, 50)
  const freq = new Map<number, number>()
  const lastSeen = new Map<number, number>()
  for (let n = 1; n <= 16; n++) {
    freq.set(n, 0)
    lastSeen.set(n, -1)
  }
  window.forEach((draw, i) => {
    const b = draw[draw.length - 1]
    if (b >= 1 && b <= 16) {
      freq.set(b, (freq.get(b) ?? 0) + 1)
      if (lastSeen.get(b) === -1) lastSeen.set(b, i)
    }
  })
  const missOf = (n: number): number => {
    const i = lastSeen.get(n) ?? -1
    return i < 0 ? window.length : i
  }
  const all = Array.from({ length: 16 }, (_, i) => i + 1)
  const eligible = all.filter(n => (freq.get(n) ?? 0) < 7)
  const pool = eligible.length >= 3 ? eligible : all
  const excluded = 16 - eligible.length
  const penalized = pool.filter(n => missOf(n) > 45).length

  const lastBlue = window[0]?.[window[0].length - 1] ?? 0
  const prevBlue = window[1]?.[window[1].length - 1] ?? 0
  const lastOdd = lastBlue % 2 === 1
  const prevOdd = prevBlue % 2 === 1
  const lastBig = lastBlue >= 9
  const prevBig = prevBlue >= 9
  const score = (n: number): number => {
    let s = (freq.get(n) ?? 0) * 2 + Math.min(missOf(n), 45) * 0.5
    if (missOf(n) > 45) s -= 30 // 遗漏 >45 降权
    if (lastBig && prevBig && n <= 8) s += 3 // 连大偏小
    if (!lastBig && !prevBig && n >= 9) s += 3 // 连小偏大
    if (lastOdd && prevOdd && n % 2 === 0) s += 3 // 连奇偏偶
    if (!lastOdd && !prevOdd && n % 2 === 1) s += 3 // 连偶偏奇
    return s
  }
  const rank = [...pool].sort((a, b) => score(b) - score(a) || a - b)
  const small = rank.filter(n => n <= 8)
  const large = rank.filter(n => n >= 9)
  const picks: number[] = []
  if (small.length > 0 && large.length > 0) {
    picks.push(small[0], large[0])
    for (const n of rank) {
      if (picks.length >= 3) break
      if (!picks.includes(n)) picks.push(n)
    }
  } else {
    for (const n of rank) {
      if (picks.length >= 3) break
      picks.push(n)
    }
  }
  return { picks: picks.sort((a, b) => a - b), excluded, penalized }
}

/** 第 9 步：覆盖率终检（近 200 期五指标同时满足的占比） */
function coverageRate(
  history: number[][],
  type: LotteryType,
  pattern: [number, number, number],
): { rate: number; n: number } {
  const n = Math.min(200, history.length)
  let pass = 0
  for (let i = 0; i < n; i++) {
    const main = getMainNums(history[i], type).filter(v => v >= 1 && v <= 33)
    if (main.length < 6) continue
    const z = [0, 0, 0]
    for (const v of main) z[zoneOf(v)]++
    const odd = main.filter(v => v % 2 === 1).length
    const sum = main.reduce((s, v) => s + v, 0)
    const span = Math.max(...main) - Math.min(...main)
    const ac = acValue(main)
    if (
      z[0] === pattern[0] &&
      z[1] === pattern[1] &&
      z[2] === pattern[2] &&
      odd >= 2 &&
      odd <= 4 &&
      sum >= 90 &&
      sum <= 120 &&
      span >= 22 &&
      span <= 30 &&
      ac >= 3 &&
      ac <= 10
    ) {
      pass++
    }
  }
  return { rate: n > 0 ? (pass / n) * 100 : 0, n }
}

function pad(n: number): string {
  return n.toString().padStart(2, '0')
}

export const nineStepFlow: MethodModule = {
  id: 'nine-step-flow',
  no: 9,
  title: '九步组号法',
  category: '首尾结构',
  kind: 'select',
  appliesTo: ['ssq'],
  source: 'doc',
  principle:
    '九步全流程章法（仅双色球 6 红 + 蓝）：①定三区比（近 10 期主流，取 1:2:3~3:2:1 七种之一）②二区拆 12-16 / 17-22 取号段③校验小号枚数（01-16 口径）2~4 枚④按近 40 期冷热温配比（热 ≥9 取 2、温 5-8 取 2~3、冷 ≤4 取 0~1）⑤配关系码（1 重号 + 1 组连号 + 1~2 边号，同尾 ≤3）⑥校验奇偶 2:4/3:3/4:2 + 和值 90~120 + 跨度 22~30⑦AC 值 3~10⑧蓝球独立筛（近 50 期频次 ≥7 剔、遗漏 >45 降权，出 3 候选覆盖小/大）⑨覆盖率终检。**确定读法**：逐步构造 6 码候选并逐条校验，失败时同区内单/双号替换 + 阈值放宽 1 档（外扩 1），不穷举 C(33,6)。',
  legend: [{ label: '九步链候选号', color: LEGEND.gold }],
  note: '九步校验链：三区比→二区取号段→小号 2~4→冷热温→关系码→奇偶/和值/跨度→AC→蓝球 3 候选→覆盖率终检',
  apply(history: number[][], type: LotteryType) {
    if (type !== 'ssq' || history.length < 40) {
      return {
        candidates: [],
        blueCandidates: [],
        note: '九步组号法仅适用双色球，且需至少 40 期历史（覆盖近 40 期冷热温）',
      }
    }
    const range = mainRange(type) // SSQ 33
    const mainHistory = history.map(draw => getMainNums(draw, type).filter(n => n >= 1 && n <= range))
    const lastDraw = mainHistory[0]
    const freq = numFreq(mainHistory.slice(0, 40), range)

    // 第 1 步：定三区比（近 10 期主流，7 种合法形态之一；并列按表内顺序取前者）
    const last10 = mainHistory.slice(0, 10)
    let bestPattern: [number, number, number] = [2, 2, 2]
    let bestCount = -1
    for (const p of ZONE_PATTERNS) {
      let c = 0
      for (const main of last10) {
        const z = [0, 0, 0]
        for (const n of main) z[zoneOf(n)]++
        if (z[0] === p[0] && z[1] === p[1] && z[2] === p[2]) c++
      }
      if (c > bestCount) {
        bestCount = c
        bestPattern = p
      }
    }
    const pattern: [number, number, number] = bestCount > 0 ? bestPattern : [2, 2, 2]

    // 第 2 步：二区（12-22）取号段：拆 12-16 / 17-22，只划范围不选号
    let segA = 0
    let segB = 0
    for (const main of last10) {
      for (const n of main) {
        if (n >= 12 && n <= 16) segA++
        else if (n >= 17 && n <= 22) segB++
      }
    }
    const segPrimary: '12-16' | '17-22' = segA >= segB ? '12-16' : '17-22'

    // 第 3~7 步：构造 6 码并逐条校验（同区替换 + 放宽 1 档）
    const initial = pickInitial(pattern, freq, segPrimary, range)
    const finalNums = repair(initial, lastDraw, freq, range)
    const a = analyze(finalNums, lastDraw, freq, range)
    const c = checksOf(a)

    // 第 8 步：蓝球独立筛
    const blue = pickBlue(history)

    // 第 9 步：覆盖率终检
    const coverage = coverageRate(history, type, pattern)

    const status = (x: Check): string => (x.ok ? '达标' : x.relax ? '放宽一档' : '未达标')
    const heatOk = c.hot.ok && c.warm.ok && c.cold.ok
    const heatRelax = c.hot.relax && c.warm.relax && c.cold.relax
    const heatStatus = heatOk ? '达标' : heatRelax ? '放宽一档' : '未达标'
    const relOk = c.repeat.ok && c.groups.ok && c.edges.ok && c.tail.ok
    const relRelax = c.repeat.relax && c.groups.relax && c.edges.relax && c.tail.relax
    const relStatus = relOk ? '达标' : relRelax ? '放宽一档' : '未达标'
    const pssOk = c.parity.ok && c.sum.ok && c.span.ok
    const pssRelax = c.parity.relax && c.sum.relax && c.span.relax
    const pssStatus = pssOk ? '达标' : pssRelax ? '放宽一档' : '未达标'

    const note =
      `九步：①三区比 ${pattern.join(':')}（近10期主流 ${Math.max(bestCount, 0)} 次）；` +
      `②二区取号段 ${segPrimary}（12-16 ${segA} 次 / 17-22 ${segB} 次）；` +
      `③小号 ${a.small} 枚（01-16 口径，${status(c.small)}）；` +
      `④冷热温 热${a.hot}/温${a.warm}/冷${a.cold}（${heatStatus}）；` +
      `⑤关系码 重号${a.repeat}、连号${a.groups}组、边号${a.edges}、同尾最多${a.maxTail}（${relStatus}）；` +
      `⑥奇偶 ${a.odd}:${a.even}、和值 ${a.sum}、跨度 ${a.span}（${pssStatus}）；` +
      `⑦AC ${a.ac}（${status(c.ac)} 3~10）；` +
      `⑧蓝球 3 候选 ${blue.picks.map(pad).join('/')}（频次≥7 剔 ${blue.excluded} 枚、遗漏>45 降权 ${blue.penalized} 枚）；` +
      `⑨覆盖率 ${coverage.rate.toFixed(1)}%（近${coverage.n}期五指标同满足，${coverage.rate < 5 ? '偏紧已按放宽档输出' : '正常'}）`

    return { candidates: finalNums, blueCandidates: blue.picks, note }
  },
}
