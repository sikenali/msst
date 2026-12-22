import type { LotteryType } from '@/rules/types'
import { getMainNums, numFreq, missHistory } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

/** 三区边界：SSQ 33 → 1-11/12-22/23-33；DLT 35 → 1-12/13-24/25-35 */
function zonesOf(range: number): [number, number][] {
  return range <= 33
    ? [[1, 11], [12, 22], [23, 33]]
    : [[1, 12], [13, 24], [25, 35]]
}

/** 从最近一期往前，号码连续落地的期数 */
function streakOf(n: number, mainHistory: number[][]): number {
  let streak = 0
  for (const draw of mainHistory) {
    if (!draw.includes(n)) break
    streak++
  }
  return streak
}

/** 近 10 期各尾数出现的期数（同一期内同尾只计 1 次） */
function tailDrawCounts(last10: number[][]): Map<number, number> {
  const counts = new Map<number, number>()
  for (let t = 0; t <= 9; t++) counts.set(t, 0)
  for (const draw of last10) {
    const tails = new Set(draw.map(n => n % 10))
    for (const t of tails) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  return counts
}

export const layerPointKill: MethodModule = {
  id: 'layer-point-kill',
  no: 10,
  title: '分层点杀',
  category: '首尾结构',
  kind: 'kill',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '三层批量剔废号（仅主区）：①区间层——复盘近 5 期找休眠区间，把其中近 10 期热透支号与长期冷号批量标记，每区留 1~2 个防回补；②冷热层——过热号（连续 ≥3 期落地）与超冷号（遗漏 >15 且无回补）两头杀，温号保留；③尾数层——找出近 10 期持续走冷的 1~2 个尾数，该尾号码全杀。**确定读法**：各层按近 5/10 期频次定冷热，三层互相验证后合并，控制总量 6~12 个（不足从冷尾补、超过按区间→冷热→尾数优先级截断）。',
  legend: [{ label: '分层被杀号', color: LEGEND.vermillion }],
  note: '分层点杀：区间层 + 冷热层 + 尾数层三层点杀，总量控制 6~12 码',
  apply(history: number[][], type: LotteryType) {
    const killed = new Set<number>()
    if (history.length < 5) {
      return { killed, note: '分层点杀需至少 5 期历史（区间层复盘近 5 期休眠区间）' }
    }

    const range = mainRange(type)
    const mainHistory = history.map(draw =>
      getMainNums(draw, type).filter(n => n >= 1 && n <= range),
    )
    const last5 = mainHistory.slice(0, 5)
    const last10 = mainHistory.slice(0, 10)
    const freq10 = numFreq(last10, range)
    const zones = zonesOf(range)

    // ===== 第 1 层：区间层 =====
    // 近 5 期各区间落号量，取最休眠的区间（并列时按区间序号，最多取 2 个）
    const zoneCounts = zones.map(([lo, hi]) => {
      let count = 0
      for (const draw of last5) {
        for (const n of draw) if (n >= lo && n <= hi) count++
      }
      return count
    })
    const minZoneCount = Math.min(...zoneCounts)
    const dormantZones = zoneCounts
      .map((count, i) => ({ count, i }))
      .filter(x => x.count === minZoneCount)
      .slice(0, 2)
      .map(x => x.i)

    const zoneKilled = new Set<number>()
    for (const zi of dormantZones) {
      const [lo, hi] = zones[zi]
      const zoneSize = hi - lo + 1
      const maxPerZone = Math.max(1, zoneSize - 2) // 每区留 2 个防回补，不整区杀光

      // 热透支号：近 10 期频次高（≥2 次），频次降序、号码升序
      const hot = Array.from({ length: zoneSize }, (_, i) => lo + i)
        .filter(n => (freq10.get(n) ?? 0) >= 2)
        .sort((a, b) => (freq10.get(b) ?? 0) - (freq10.get(a) ?? 0) || a - b)

      // 长冷号：遗漏 ≥10 期，遗漏降序、号码升序
      const cold = Array.from({ length: zoneSize }, (_, i) => lo + i)
        .filter(n => missHistory(n, mainHistory) >= 10)
        .sort((a, b) => missHistory(b, mainHistory) - missHistory(a, mainHistory) || a - b)

      const picked: number[] = []
      for (const n of [...hot, ...cold]) {
        if (picked.length >= maxPerZone) break
        if (!picked.includes(n)) picked.push(n)
      }
      for (const n of picked) zoneKilled.add(n)
    }

    // ===== 第 2 层：冷热层 =====
    // 过热：连续 ≥3 期落地；超冷：遗漏 >15 且无回补。两头各取最多 3 个，温号保留。
    const overheated = Array.from({ length: range }, (_, i) => i + 1)
      .filter(n => streakOf(n, mainHistory) >= 3)
      .sort((a, b) => streakOf(b, mainHistory) - streakOf(a, mainHistory) || a - b)
      .slice(0, 3)
    const overcold = Array.from({ length: range }, (_, i) => i + 1)
      .filter(n => missHistory(n, mainHistory) > 15)
      .sort((a, b) => missHistory(b, mainHistory) - missHistory(a, mainHistory) || a - b)
      .slice(0, 3)

    const heatKilled = new Set<number>([...overheated, ...overcold])

    // ===== 第 3 层：尾数层 =====
    // 近 10 期出现期数最少的 1~2 个尾数视为走冷尾，该尾号码全杀。
    const tailCounts = tailDrawCounts(last10)
    const tailOrder = Array.from({ length: 10 }, (_, t) => t).sort(
      (a, b) => (tailCounts.get(a) ?? 0) - (tailCounts.get(b) ?? 0) || a - b,
    )
    const coldTailLimit = 4 // 10 期中出现 ≤4 期视为走冷
    let coldTails = tailOrder.filter(t => (tailCounts.get(t) ?? 0) <= coldTailLimit).slice(0, 2)
    if (coldTails.length === 0) coldTails = tailOrder.slice(0, 1)

    const tailKilled = new Set<number>()
    for (const t of coldTails) {
      for (let n = 1; n <= range; n++) if (n % 10 === t) tailKilled.add(n)
    }

    // ===== 总量控制 =====
    for (const n of zoneKilled) killed.add(n)
    for (const n of heatKilled) killed.add(n)
    for (const n of tailKilled) killed.add(n)

    // 不足 6 码：按尾数由冷到热整尾补入
    if (killed.size < 6) {
      for (const t of tailOrder) {
        if (killed.size >= 6) break
        for (let n = 1; n <= range; n++) {
          if (n % 10 === t) {
            killed.add(n)
            tailKilled.add(n)
          }
        }
      }
    }

    // 超过 12 码：按（区间→冷热→尾数）优先级，从低优先层起削掉信号最弱者
    if (killed.size > 12) {
      const drop = (n: number): void => {
        killed.delete(n)
        zoneKilled.delete(n)
        heatKilled.delete(n)
        tailKilled.delete(n)
      }
      const signalOf = (n: number): number =>
        Math.max(streakOf(n, mainHistory), missHistory(n, mainHistory))

      // 先削尾数层独有号（尾数越不冷越先削）
      const tailOnly = [...tailKilled]
        .filter(n => !zoneKilled.has(n) && !heatKilled.has(n))
        .sort((a, b) => {
          const ta = tailCounts.get(a % 10) ?? 0
          const tb = tailCounts.get(b % 10) ?? 0
          return tb - ta || b - a
        })
      for (const n of tailOnly) {
        if (killed.size <= 12) break
        drop(n)
      }

      // 再削冷热层独有号（信号越弱越先削）
      const heatOnly = [...heatKilled]
        .filter(n => !zoneKilled.has(n))
        .sort((a, b) => signalOf(a) - signalOf(b) || b - a)
      for (const n of heatOnly) {
        if (killed.size <= 12) break
        drop(n)
      }

      // 最后才动区间层（保留热透支/长冷信号最强者）
      const zoneOnly = [...zoneKilled].sort(
        (a, b) =>
          Math.max(freq10.get(a) ?? 0, missHistory(a, mainHistory) / 5) -
            Math.max(freq10.get(b) ?? 0, missHistory(b, mainHistory) / 5) || b - a,
      )
      for (const n of zoneOnly) {
        if (killed.size <= 12) break
        drop(n)
      }
    }

    const zoneLabel = dormantZones.map(i => `${zones[i][0]}-${zones[i][1]}`).join('/')
    const overheatCount = overheated.filter(n => heatKilled.has(n)).length
    const overcoldCount = overcold.filter(n => heatKilled.has(n)).length
    const note =
      `分层点杀：区间层 ${zoneKilled.size} 码（休眠区 ${zoneLabel}，热透支+长冷，留 2 防回补）；` +
      `冷热层 ${heatKilled.size} 码（过热 ${overheatCount} + 超冷 ${overcoldCount}，温号保留）；` +
      `尾数层 ${tailKilled.size} 码（冷尾 ${coldTails.join('/')}）→ 共杀 ${killed.size} 码`

    return { killed, note }
  },
}
