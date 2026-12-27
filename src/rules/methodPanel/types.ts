import type { LotteryType } from '@/rules/types'

export type MethodKind = 'select' | 'kill'
export interface LegendItem { label: string; color: string }
export interface MethodResult {
  candidates?: number[]
  killed?: Set<number>
  blueCandidates?: number[]
  blueKilled?: Set<number>
  note: string
}
export interface MethodModule {
  id: string
  no: number
  title: string
  category: string
  kind: MethodKind
  appliesTo: LotteryType[]
  source: 'doc' | 'existing'
  existingRuleName?: string
  principle: string
  legend: LegendItem[]
  note: string
  apply(history: number[][], type: LotteryType): MethodResult
}
