import type { LotteryType } from '@/rules/types'
import { getMainNums } from '@/rules/base'
import type { MethodModule } from './types'
import { mainRange, LEGEND } from './util'

export const tailRemainder: MethodModule = {
  id: 'tail-remainder',
  no: 3,
  title: '凤尾÷龙头余数尾',
  category: '尾数算术',
  kind: 'select',
  appliesTo: ['ssq', 'dlt'],
  source: 'doc',
  principle:
    '上期主区升序后取龙头、凤尾。用凤尾除以龙头，其余数的个位即当期重点尾，主区只在该尾对应的号码里挑。龙头为 01 时余数恒为 0，只作防守参考。',
  legend: [{ label: '余数尾', color: LEGEND.gold }],
  note: '凤尾÷龙头取余数尾，作为下期重点尾号池',
  apply(history: number[][], type: LotteryType) {
    if (history.length < 1) {
      return { candidates: [], note: '无历史数据，无法计算凤尾÷龙头余数' }
    }
    const sorted = [...getMainNums(history[0], type)].sort((a, b) => a - b)
    const head = sorted[0]
    const tail = sorted[sorted.length - 1]
    const rem = tail % head
    const focusTail = rem % 10
    const candidates: number[] = []
    for (let n = 1; n <= mainRange(type); n++) {
      if (n % 10 === focusTail) candidates.push(n)
    }
    const base = `凤尾 ${tail} ÷ 龙头 ${head} = 余 ${rem} → 重点尾 ${focusTail}`
    return {
      candidates,
      note: head === 1 ? `${base}（龙头为 01，余数恒 0，只作防守）` : base,
    }
  },
}
