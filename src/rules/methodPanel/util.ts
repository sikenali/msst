import type { LotteryType } from '@/rules/types'

/** 主区号码上限：双色球 33，大乐透前区 35 */
export function mainRange(type: LotteryType): number {
  return type === 'dlt' ? 35 : 33
}

/** 面板图例色（THEME 的 CSS 字符串形式）：鎏金 / 青玉 / 朱砂 */
export const LEGEND = {
  gold: '#c9a84c', // 鎏金 THEME.gold
  jade: '#3ba873', // 青玉 THEME.jade
  vermillion: '#d94f4f', // 朱砂 THEME.vermillion
} as const
