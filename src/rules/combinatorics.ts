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

/** 惰性生成 arr 中取 k 个元素的组合（字典序升序），k 非法时不产出 */
function* combinations(items: number[], k: number): Generator<number[]> {
  const n = items.length
  if (k < 0 || k > n) return
  const idx: number[] = []
  for (let i = 0; i < k; i++) idx.push(i)
  while (true) {
    yield idx.map((i) => items[i])
    let i = k - 1
    while (i >= 0 && idx[i] === i + n - k) i--
    if (i < 0) return
    idx[i]++
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1
  }
}

function sortAsc(nums: number[]): number[] {
  return [...nums].sort((a, b) => a - b)
}

interface ExpandResult {
  notes: LotteryNote[]
  noteCount: number
  overLimit: boolean
}

/**
 * 将单式/复式/胆拖输入展开为单注列表（前区、后区各自升序）。
 * 复式/胆拖按字典序组合展开：前区组合为外层、后区组合为内层。
 * 总注数超过 cap 时只生成前 cap 注并置 overLimit=true（不物化全部组合）。
 */
export function expandNotes(
  input: BetInput,
  type: LotteryType,
  cap: number = MAX_NOTES,
): ExpandResult {
  const total = countNotes(input, type)
  if (total === 0) return { notes: [], noteCount: 0, overLimit: false }

  const overLimit = total > cap
  const limit = overLimit ? cap : total
  const pf = pickFront(type)
  const pb = pickBack(type)
  const notes: LotteryNote[] = []

  // 胆拖：input.front 为拖码，胆码固定并入前区；其余模式 input.front 即前区
  const banker = input.mode === 'dantuo' ? sortAsc(input.banker) : []
  const frontArr = sortAsc(input.front)
  const backArr = sortAsc(input.back)
  const frontK = input.mode === 'dantuo' ? pf - banker.length : pf

  outer: for (const fc of combinations(frontArr, frontK)) {
    const front = input.mode === 'dantuo' ? sortAsc([...banker, ...fc]) : fc
    for (const bc of combinations(backArr, pb)) {
      if (notes.length >= limit) break outer
      notes.push({ type: input.mode, front: [...front], back: bc })
    }
  }

  return { notes, noteCount: notes.length, overLimit }
}
