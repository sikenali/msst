import type { LotteryType } from './types'

export type BetMode = 'single' | 'multiple' | 'dantuo'
export interface LotteryNote { type: BetMode; front: number[]; back: number[] }
export type BetInput =
  | { mode: 'single'; front: number[]; back: number[] }
  | { mode: 'multiple'; front: number[]; back: number[] }
  | { mode: 'dantuo'; banker: number[]; front: number[]; back: number[] }
export const MAX_NOTES = 200

/** 标准数：ssq 前区 6 / 后区 1；dlt 前区 5 / 后区 2 */
function pickFront(type: LotteryType): number {
  return type === 'ssq' ? 6 : 5
}
function pickBack(type: LotteryType): number {
  return type === 'ssq' ? 1 : 2
}

export function combination(n: number, k: number): number {
  if (k < 0 || k > n || n < 0) return 0
  if (k === 0 || k === n) return 1
  // 用乘法+约分避免大数溢出；n≤35 场景安全
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return Math.round(r)
}

/** 单式：标准数齐备 = 1 注，否则 0 */
export function countSingle(front: number[], back: number[], type: LotteryType): number {
  return front.length === pickFront(type) && back.length === pickBack(type) ? 1 : 0
}

/** 复式：ssq C(red,6)×blue.length；dlt C(front,5)×C(back,2) */
export function countMultiple(front: number[], back: number[], type: LotteryType): number {
  if (type === 'ssq') return combination(front.length, 6) * back.length
  return combination(front.length, 5) * combination(back.length, 2)
}

/** 胆拖：胆数必须小于标准前区数，且拖数 ≥ 标准前区数 − 胆数，否则 0 */
export function countDantuo(banker: number[], drag: number[], back: number[], type: LotteryType): number {
  const pf = pickFront(type)
  if (banker.length >= pf || drag.length < pf - banker.length) return 0
  if (type === 'ssq') return combination(drag.length, pf - banker.length) * back.length
  return combination(drag.length, pf - banker.length) * combination(back.length, 2)
}

/** 按投注模式分派（dantuo 用 input.banker 为胆码、input.front 为拖码） */
export function countNotes(input: BetInput, type: LotteryType): number {
  switch (input.mode) {
    case 'single':
      return countSingle(input.front, input.back, type)
    case 'multiple':
      return countMultiple(input.front, input.back, type)
    case 'dantuo':
      return countDantuo(input.banker, input.front, input.back, type)
  }
}
