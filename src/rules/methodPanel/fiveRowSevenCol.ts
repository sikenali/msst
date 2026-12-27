import type { LotteryType } from '@/rules/types'
import { fiveRowSevenColKill } from '@/rules/kill/fiveRowSevenColKill'
import type { MethodModule } from './types'
import { LEGEND } from './util'

export const fiveRowSevenCol: MethodModule = {
  id: 'five-row-seven-col',
  no: 6,
  title: '五行七列杀号',
  category: '图阵幻方',
  kind: 'kill',
  appliesTo: ['dlt'],
  source: 'doc',
  existingRuleName: fiveRowSevenColKill.name,
  principle:
    '大乐透前区 1-35 排成 5 行 7 列矩阵（行：1-7、8-14…29-35；列：同除 7 余数）。统计近 3 期每个行/列的出号次数，出号 ≤1 次的行或列整组杀号。直接复用现有「五行七列杀号」规则。',
  legend: [{ label: '冷行/冷列（整组杀）', color: LEGEND.vermillion }],
  note: '近 3 期 ≤1 次出号行/列整组杀（复用现有五行七列规则）',
  apply(history: number[][], type: LotteryType) {
    if (type !== 'dlt') {
      return { killed: new Set<number>(), note: '仅适用大乐透' }
    }
    const killed = fiveRowSevenColKill.apply(history, 35, 'dlt')
    return {
      killed,
      note: `近 3 期 ≤1 次出号行/列整组杀（复用现有五行七列规则）→ 杀 ${killed.size} 码`,
    }
  },
}
