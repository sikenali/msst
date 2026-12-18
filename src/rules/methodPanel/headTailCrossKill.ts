import type { LotteryType } from '@/rules/types'
import { getMainNums } from '@/rules/base'
import { headTailDiffTailKill } from '@/rules/kill/headTailKill'
import type { MethodModule } from './types'

function mainRange(type: LotteryType): number {
  return type === 'dlt' ? 35 : 33
}

export const headTailCrossKill: MethodModule = {
  id: 'head-tail-cross',
  no: 1,
  title: '首尾合跨杀号',
  category: '首尾合跨',
  kind: 'kill',
  appliesTo: ['ssq', 'dlt'],
  source: 'existing',
  existingRuleName: headTailDiffTailKill.name,
  principle:
    '上期主区升序后取龙头、凤尾。合尾=(龙头+凤尾)个位，跨尾=(凤尾-龙头)个位；杀掉所有尾数为合尾或跨尾的号码。跨尾半复用「首尾差值取尾杀号」规则。',
  legend: [
    { label: '合尾', color: 'amber' },
    { label: '跨尾', color: 'sky' },
  ],
  note: '杀合尾+跨尾全部同尾号（每尾约 3~4 码）',
  apply(history: number[][], type: LotteryType) {
    const killed = new Set<number>()
    if (history.length === 0) {
      return { killed, note: '无历史数据，无法计算首尾合跨' }
    }
    const range = mainRange(type)
    const main = getMainNums(history[0], type)
    const sorted = [...main].sort((a, b) => a - b)
    const head = sorted[0]
    const tail = sorted[sorted.length - 1]
    const sumTail = (head + tail) % 10
    const crossTail = (tail - head) % 10
    // 跨尾半：复用首尾差值取尾杀号
    for (const n of headTailDiffTailKill.apply(history, range, type)) killed.add(n)
    // 合尾半：新写
    for (let n = 1; n <= range; n++) {
      if (n % 10 === sumTail) killed.add(n)
    }
    return {
      killed,
      note: `合尾 ${sumTail} + 跨尾 ${crossTail} → 杀 ${killed.size} 码`,
    }
  },
}
