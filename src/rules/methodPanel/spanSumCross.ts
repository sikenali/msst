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

/** 主区三区索引：SSQ 1-11/12-22/23-33；DLT 1-12/13-24/25-35 */
function zoneOf(n: number, range: number): number {
  const width = Math.ceil(range / 3)
  return Math.min(2, Math.floor((n - 1) / width))
}

const DIR_LABEL: Record<'up' | 'down' | 'stable', string> = {
  up: '升',
  down: '降',
  stable: '稳',
}

export const spanSumCross: MethodModule = {
  id: 'span-sum-cross',
  no: 8,
  title: '首尾差+首尾和交叉',
  category: '首尾结构',
  kind: 'select',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '首尾差（跨度）双色球 87% 落 18~26（核心 21~25），大乐透按同原理推 ~15~24；首尾和围绕中枢（SSQ 34 / DLT 36，黄金段 ±6）。取核心中点（差 SSQ 23 / DLT 20；和中枢）解 B−A=差、A+B=和，得龙头 A、凤尾 B；在 A、B 各 ±1 的小范围与中间号内，按区间 2:2:2 + 奇偶 3:3 取满足的号，candidates=这些号。',
  legend: [{ label: '首尾差/和交叉号', color: LEGEND.gold }],
  note: '核心中点解 B−A=差、A+B=和，龙头/凤尾 ±1，中间按区间 2:2:2 + 奇偶 3:3 填充',
  apply(history: number[][], type: LotteryType) {
    if (history.length < 5) {
      return { candidates: [], note: '需要至少 5 期历史，无法计算首尾差与首尾和' }
    }
    const range = mainRange(type)
    const centerSum = range + 1 // SSQ 34 / DLT 36
    const coreSpan = type === 'ssq' ? 23 : 20 // 差核心中点

    // 近 5 期首尾差均值定方向
    const recentSpans = history
      .slice(0, 5)
      .map(draw => tailOf(draw, type) - headOf(draw, type))
    const avgSpan = recentSpans.reduce((s, v) => s + v, 0) / recentSpans.length
    const direction: 'up' | 'down' | 'stable' =
      avgSpan > 26 ? 'down' : avgSpan < 18 ? 'up' : 'stable'

    // 以核心差中点为基准微调目标差
    const targetSpan = clamp(
      coreSpan + (direction === 'up' ? 1 : direction === 'down' ? -1 : 0),
      1,
      range - 1,
    )

    // 首尾和以中枢为目标（±4 浮动带）
    const targetSum = centerSum
    const sumLow = targetSum - 4
    const sumHigh = targetSum + 4

    // 解 B−A=targetSpan、A+B=targetSum
    const A = clamp(Math.round((targetSum - targetSpan) / 2), 1, range)
    const B = clamp(Math.round((targetSum + targetSpan) / 2), 1, range)

    // 区间 2:2:2 + 奇偶 3:3 填充：每区最多 2 枚、奇偶各最多 3 枚、共 6 枚
    const candidates = new Set<number>()
    const zoneCount = [0, 0, 0]
    const parityCount = [0, 0] // [偶, 奇]
    const tryAdd = (n: number): void => {
      if (n < 1 || n > range || candidates.size >= 6) return
      if (candidates.has(n)) return
      const z = zoneOf(n, range)
      const p = n % 2
      if (zoneCount[z] >= 2 || parityCount[p] >= 3) return
      candidates.add(n)
      zoneCount[z]++
      parityCount[p]++
    }

    // 龙头/凤尾先入池，保证解出的 A、B 一定在候选中
    tryAdd(A)
    tryAdd(B)
    // 再在 A±1..B±1（含中间号）中按均衡条件取满足的号
    for (let n = Math.max(1, A - 1); n <= Math.min(range, B + 1); n++) {
      tryAdd(n)
    }

    return {
      candidates: [...candidates].sort((a, b) => a - b),
      note: `首尾差核心 ${coreSpan} → 目标差 ${targetSpan}（近 5 期均值 ${avgSpan.toFixed(1)} 定${DIR_LABEL[direction]}）；首尾和中枢 ${targetSum}（${sumLow}~${sumHigh}）→ 龙头 ${A}、凤尾 ${B}`,
    }
  },
}
