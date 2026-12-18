import type { LotteryType } from '@/rules/types'
import { getMainNums } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

/** 统计给定若干期里，7 个余数组各自的主区出号次数（出号个数累加，非出现期数） */
function countsByGroup(draws: number[][], type: LotteryType, range: number): number[] {
  const counts = new Array<number>(7).fill(0)
  for (const draw of draws) {
    for (const n of getMainNums(draw, type)) {
      if (n >= 1 && n <= range) counts[n % 7] += 1
    }
  }
  return counts
}

export const sevenRemainderKill: MethodModule = {
  id: 'seven-remainder',
  no: 4,
  title: '除7余数杀号',
  category: '尾数算术',
  kind: 'kill',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '主区号码按除以 7 的余数分 7 组（余 0：07/14/21/28…）。每期主区铺不满 7 组，必有整组轮空。统计近 10 期每组出号次数，取最少的「休眠组」整组杀掉；若该组近 3 期仍零出且次冷组也零出，再并入次冷一组，一次最多杀 2 组。',
  legend: [
    { label: '休眠组（整组杀）', color: LEGEND.vermillion },
    { label: '其余余数组', color: LEGEND.jade },
  ],
  note: '近 10 期最冷的除7余数组整组杀，最多并杀 2 组',
  apply(history: number[][], type: LotteryType) {
    const killed = new Set<number>()
    if (history.length < 3) {
      return { killed, note: '需要至少 3 期历史，无法定位休眠余数组' }
    }
    const range = mainRange(type)
    const groups: number[][] = Array.from({ length: 7 }, () => [])
    for (let n = 1; n <= range; n++) groups[n % 7].push(n)

    const counts = countsByGroup(history.slice(0, 10), type, range)
    // 冷 → 热排序：次数升序，并列取组号小者
    const order = Array.from({ length: 7 }, (_, g) => g).sort(
      (a, b) => counts[a] - counts[b] || a - b,
    )
    const sleeping = order[0]
    const nextCold = order[1]
    for (const n of groups[sleeping]) killed.add(n)

    // 休眠组与次冷组近 3 期都零出，才并杀第二组（最多 2 组）
    const recentCounts = countsByGroup(history.slice(0, 3), type, range)
    const merged = recentCounts[sleeping] === 0 && recentCounts[nextCold] === 0
    if (merged) for (const n of groups[nextCold]) killed.add(n)

    const base = `休眠组 = 余 ${sleeping}（近 10 期 ${counts[sleeping]} 次）`
    const note = merged
      ? `${base}，次冷组 = 余 ${nextCold} 近 3 期同样零出 → 并杀 ${killed.size} 码`
      : `${base} → 杀 ${killed.size} 码`
    return { killed, note }
  },
}
