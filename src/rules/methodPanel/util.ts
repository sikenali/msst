import type { LotteryType } from '@/rules/types'

/** 主区号码上限：双色球 33，大乐透前区 35 */
export function mainRange(type: LotteryType): number {
  return type === 'dlt' ? 35 : 33
}
