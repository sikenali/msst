import type { LotteryType } from '@/rules/types'
import { getMainNums, numFreq } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

/** 近 10 期主区频次（numFreq 会连蓝球/后区一起数，故先裁成主区行） */
function recentMainFreq(history: number[][], type: LotteryType, range: number): Map<number, number> {
  return numFreq(history.slice(0, 10).map(draw => getMainNums(draw, type)), range)
}

function freqOf(freq: Map<number, number>, n: number): number {
  return freq.get(n) ?? 0
}

/** 三区：Z1 1..11 / Z2 12..22 / Z3 23..mainRange（SSQ 23..33，DLT 23..35） */
function zoneOf(n: number): 0 | 1 | 2 {
  if (n <= 11) return 0
  if (n <= 22) return 1
  return 2
}

export const substituteRing: MethodModule = {
  id: 'substitute-ring',
  no: 5,
  title: '替数围红',
  category: '尾数算术',
  kind: 'select',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '尾数互替（1↔6、2↔7、3↔8、4↔9、5↔0，即尾 +5 取个位）。上期主区尾数逐个换成替尾得到「替尾集」；按近 10 期冷热对替尾号排序，取最热的 4 枚作核心替数胆码，再叠加 1 枚上期重号 + 1 枚邻号，不足 6 码时用剩余替尾号补齐。',
  legend: [{ label: '替尾核心', color: LEGEND.gold }],
  note: '上期尾数 +5 取个位得替尾集，热替取前 4 为核心，再叠 1 重号 + 1 邻号',
  apply(history: number[][], type: LotteryType) {
    if (history.length < 1) {
      return { candidates: [], note: '需要至少 1 期历史，无法取上期尾数' }
    }
    const range = mainRange(type)
    const lastMain = getMainNums(history[0], type).filter(n => n >= 1 && n <= range)
    const tails = [...new Set(lastMain.map(n => n % 10))]
    if (tails.length === 0) {
      return { candidates: [], note: '上期主区数据为空，无法取替尾' }
    }
    const sub = new Set(tails.map(t => (t + 5) % 10))
    const freq = recentMainFreq(history, type, range)

    // 候选替尾号：热替优先，并列取号码小者
    const pool: number[] = []
    for (let n = 1; n <= range; n++) {
      if (sub.has(n % 10)) pool.push(n)
    }
    pool.sort((a, b) => freqOf(freq, b) - freqOf(freq, a) || a - b)
    const core = pool.slice(0, 4)

    // 三区分散：核心不足 3 区时，用热替候补把某区的 1 枚换掉（换区不增枚）。
    // 候补按热度降序；只换「本区仍有 >1 枚」的最冷核心号，保证不把某区掏空。
    for (const cand of pool) {
      const covered = new Set(core.map(zoneOf))
      if (covered.size >= 3) break
      if (core.includes(cand)) continue
      if (covered.has(zoneOf(cand))) continue
      let leastHot = -1
      let leastHeat = Infinity
      for (let i = 0; i < core.length; i++) {
        if (core.filter(n => zoneOf(n) === zoneOf(core[i])).length <= 1) continue
        const heat = freqOf(freq, core[i])
        if (heat < leastHeat || (heat === leastHeat && core[i] > core[leastHot])) {
          leastHot = i
          leastHeat = heat
        }
      }
      if (leastHot < 0) continue
      core[leastHot] = cand
    }
    const chosen = new Set(core)

    // 重号：上期主区里近 10 期频次最高的 1 枚（并列取号码小者）
    const repeat = [...lastMain].sort((a, b) => freqOf(freq, b) - freqOf(freq, a) || a - b)[0]
    if (repeat !== undefined) chosen.add(repeat)

    // 邻号：上期某号 ±1，范围合法且未选，取最小的 1 枚
    const neighbors: number[] = []
    for (const n of lastMain) {
      for (const c of [n - 1, n + 1]) {
        if (c >= 1 && c <= range) neighbors.push(c)
      }
    }
    neighbors.sort((a, b) => a - b)
    const neighbor = neighbors.find(n => !chosen.has(n))
    if (neighbor !== undefined) chosen.add(neighbor)

    // 不足 6 码：从剩余替尾号（热 → 冷）补齐
    if (chosen.size < 6) {
      for (const n of pool) {
        if (chosen.size >= 6) break
        chosen.add(n)
      }
    }

    const subText = [...sub].sort((a, b) => a - b).join('/')
    const parts = [`核心 ${core.length} 码`]
    if (repeat !== undefined) parts.push(`重号 ${repeat}`)
    if (neighbor !== undefined) parts.push(`邻号 ${neighbor}`)
    return {
      candidates: [...chosen].sort((a, b) => a - b),
      note: `替尾集 {${subText}} → ${parts.join(' + ')}`,
    }
  },
}
