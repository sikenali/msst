import type { LotteryType } from '@/rules/types'
import { getMainNums } from '@/rules/base'
import type { MethodModule } from './types'

function mainRange(type: LotteryType): number {
  return type === 'dlt' ? 35 : 33
}

function sortedMain(draw: number[], type: LotteryType): number[] {
  return [...getMainNums(draw, type)].sort((a, b) => a - b)
}

function tailHeat(draws: number[][], type: LotteryType, tail: number): number {
  return draws.reduce(
    (acc, draw) => acc + getMainNums(draw, type).filter(n => n % 10 === tail).length,
    0,
  )
}

function hasTail(draw: number[], type: LotteryType, tail: number): boolean {
  return getMainNums(draw, type).some(n => n % 10 === tail)
}

export const positionTailOverlay: MethodModule = {
  id: 'position-tail-overlay',
  no: 2,
  title: '同位叠加（黄金胆尾）',
  category: '尾数算术',
  kind: 'select',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '上上期与上期主区各自升序，同位相加只取个位得到若干尾数；出现次数最多的尾数即当期「黄金胆尾」，主区只在该尾对应的号码里挑。某尾连续 3 期未露面则剔除，不死等回补。',
  legend: [{ label: '黄金胆尾', color: 'amber' }],
  note: '同位和取个位找最热尾，作为下期胆尾号池',
  apply(history: number[][], type: LotteryType) {
    if (history.length < 2) {
      return { candidates: [], note: '历史不足 2 期，无法做同位叠加' }
    }
    const a = sortedMain(history[1], type)
    const b = sortedMain(history[0], type)
    const picks = Math.min(a.length, b.length)
    if (picks === 0) {
      return { candidates: [], note: '上期主区数据为空，无法做同位叠加' }
    }
    const counts = new Map<number, number>()
    for (let i = 0; i < picks; i++) {
      const tail = (a[i] + b[i]) % 10
      counts.set(tail, (counts.get(tail) ?? 0) + 1)
    }
    // 计数最大者为黄金胆尾；并列取近 3 期更热者，仍并列取尾小者
    const recent = history.slice(0, 3)
    let goldenTail = -1
    let bestCount = 0
    let bestHeat = -1
    for (let tail = 0; tail <= 9; tail++) {
      const count = counts.get(tail) ?? 0
      if (count === 0) continue
      const heat = tailHeat(recent, type, tail)
      if (count > bestCount || (count === bestCount && heat > bestHeat)) {
        goldenTail = tail
        bestCount = count
        bestHeat = heat
      }
    }
    const candidates: number[] = []
    for (let n = 1; n <= mainRange(type); n++) {
      if (n % 10 === goldenTail) candidates.push(n)
    }
    // 连续 3 期未露面就杀掉，不死等回补
    if (history.length >= 4 && !recent.some(draw => hasTail(draw, type, goldenTail))) {
      return {
        candidates: [],
        note: `黄金胆尾 ${goldenTail} 近 3 期未露面，剔除全部同尾号`,
      }
    }
    return {
      candidates,
      note: `黄金胆尾 ${goldenTail}（同位和出现 ${bestCount} 次）→ ${candidates.length} 码`,
    }
  },
}
