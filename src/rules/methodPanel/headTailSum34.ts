import type { LotteryType } from '@/rules/types'
import { getMainNums } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}

/** 某期主区升序后的龙头（最小号） */
function headOf(draw: number[], type: LotteryType): number {
  return [...getMainNums(draw, type)].sort((a, b) => a - b)[0]
}

/** 某期主区升序后的凤尾（最大号） */
function tailOf(draw: number[], type: LotteryType): number {
  const sorted = [...getMainNums(draw, type)].sort((a, b) => a - b)
  return sorted[sorted.length - 1]
}

export const headTailSum34: MethodModule = {
  id: 'head-tail-sum-34',
  no: 7,
  title: '首尾和 34',
  category: '首尾结构',
  kind: 'select',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '首尾和 = 龙头 + 凤尾。双色球主区 1-33、大乐透前区 1-35，其轴均为 (range+1)/2（SSQ 17、DLT 18），目标首尾和为 range+1（SSQ 34、DLT 36）。统计近 10 期首尾和均值定方向：高于目标 +4 则龙头下移、低于目标 -4 则上移，否则稳定；龙头取近 5 期龙头均值 ±2，凤尾 = 目标和 − 龙头（允许 ±4 浮动）。候选为龙头、凤尾及二者之间和落在 30~38 浮动带的号码。复用「首尾和区间选号」思路，不直接调用其实现。',
  legend: [{ label: '首尾和轴号', color: LEGEND.gold }],
  note: '近 10 期首尾和均值定方向，龙头 ≈ 近 5 期龙头均值，凤尾 = 目标和 − 龙头（±4）',
  apply(history: number[][], type: LotteryType) {
    if (history.length < 5) {
      return { candidates: [], note: '需要至少 5 期历史，无法计算首尾和' }
    }
    const range = mainRange(type)
    const axis = (range + 1) / 2 // SSQ 17、DLT 18
    const targetSum = range + 1 // SSQ 34、DLT 36

    // 近 10 期首尾和均值定方向
    const recentSums = history
      .slice(0, 10)
      .map(draw => headOf(draw, type) + tailOf(draw, type))
    const avg = recentSums.reduce((s, v) => s + v, 0) / recentSums.length
    const direction = avg > targetSum + 4 ? 'down' : avg < targetSum - 4 ? 'up' : 'stable'

    // 龙头候选 = 近 5 期龙头均值 ±2（方向微调）
    const recentHeads = history.slice(0, 5).map(draw => headOf(draw, type))
    const headAvg = recentHeads.reduce((s, v) => s + v, 0) / recentHeads.length
    const headBase = Math.round(headAvg)
    const head = clamp(
      direction === 'down' ? headBase - 1 : direction === 'up' ? headBase + 1 : headBase,
      Math.max(1, headBase - 2),
      Math.min(range, headBase + 2),
    )

    // 凤尾 = 目标和 − 龙头（允许 ±4 浮动）；落在 30~38 带内
    const tailLow = Math.max(1, targetSum - 4)
    const tailHigh = Math.min(range, targetSum + 4)
    const tail = clamp(targetSum - head, tailLow, tailHigh)

    // 候选 = 龙头、凤尾及二者之间号，取满足和 30~38 浮动带者
    const candidates = new Set<number>()
    candidates.add(head)
    candidates.add(tail)
    const lo = Math.min(head, tail)
    const hi = Math.max(head, tail)
    for (let n = lo; n <= hi; n++) {
      const s = head + n
      if (s >= targetSum - 4 && s <= targetSum + 4) candidates.add(n)
    }

    return {
      candidates: [...candidates].sort((a, b) => a - b),
      note: `轴 ${axis} / 目标和 ${targetSum} → 首尾和均值 ${avg.toFixed(1)} 定${direction}，龙头 ${head} 凤尾 ${tail}`,
    }
  },
}
