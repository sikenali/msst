/**
 * 选号方法图阵 —— 12 张图阵的 2D 几何数据（纯函数，无 Vue / 无 DOM）
 *
 * 供 MethodDiagram.vue 直接渲染 SVG 使用。
 * 坐标统一落在 0-400 的归一化 viewBox 内（VIEWBOX_SIZE = 400），
 * 圆形图阵以 (200, 200) 为圆心；角度按 SVG 习惯：0 指向右侧，y 轴向下。
 *
 * 数据口径与 MethodDiagrams.vue 的 methods[]（principle / legend）保持一致：
 * - 红区 01-33 标准质数 11 个（02/03/05/07/11/13/17/19/23/29/31）；
 * - #11 质合数螺旋把 01 也计入质数 → 12 个；
 * - #13 4×4 幻阵行/列/对角和恒 34；#15 攒九图环/轴和恒 138；
 * - #7 首尾和 34：01↔33 … 16↔18，17 为对称轴。
 */

/** 所有图阵共用的归一化 viewBox 边长（坐标范围 0-400） */
export const VIEWBOX_SIZE = 400

/** 12 张图阵的 id，顺序与 MethodDiagrams.vue 的 methods[] 一致 */
export const DIAGRAM_IDS: string[] = ['11', '12', '13', '14', '15', '16', '17', '23', '25', '6', '7', '18']

// ────────────────────────── 公共常量 ──────────────────────────

const C = VIEWBOX_SIZE / 2 // 圆形图阵圆心 200
const round2 = (v: number): number => Math.round(v * 100) / 100

/** 红区 01-33 标准质数（11 个） */
const PRIMES: readonly number[] = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31]

/** #11 原文口径：01 也计入质数（12 个） */
const PRIMES_INCL_ONE: readonly number[] = [1, ...PRIMES]

// ────────────────────────── 类型 ──────────────────────────

export type PrimeKind = 'prime' | 'composite'

export interface SpiralCell {
  num: number
  x: number
  y: number
  kind: PrimeKind
  /** 内层 01-09 / 中层 10-22 / 外层 23-33 */
  layer: 1 | 2 | 3
}

export interface UlamCell {
  num: number
  x: number
  y: number
  isPrime: boolean
}

export interface YanghuiDiagram {
  center: number
  rings: number[][]
  /** 四条直径（天枢/地衡/青龙/白虎），每条 8 数，和恒 138 */
  axes: number[][]
}

export interface NinePalaceCell {
  palace: number
  nums: number[]
  x: number
  y: number
}

export interface FourCircle {
  center: number
  rings: number[][]
  /** 同环隔圆心对位：环位 i ↔ i+4 */
  opposite: [number, number][]
}

export interface GoldenSpiralDiagram {
  zones: { x: number; y: number; label: string }[]
  points: { x: number; y: number }[]
}

export interface FibonacciArc {
  /** 四分之一圆弧半径 = 斐波那契数 */
  r: number
  /** 起始角（弧度） */
  a0: number
  /** 终止角（弧度） */
  a1: number
  /** 该段对应的斐波那契数（2/3/5/8/13/21/34） */
  n: number
}

export type WuxingElement = '水' | '火' | '木' | '金' | '土'

export interface WuxingCell {
  row: number
  col: number
  num: number
  element: WuxingElement
}

export interface PairPoint {
  a: number
  b: number
  /** 该对在 17 轴两侧对称排布时的中点 */
  x: number
  y: number
}

export interface DragonZone {
  zone: string
  nums: number[]
  /** 示例传承箭头：[上期龙头, 下期龙头] */
  arrows: [number, number][]
}

// ────────────────────────── #11 质合数螺旋 ──────────────────────────

/**
 * 01-33 三层顺时针螺旋（内层 01-09 / 中层 10-22 / 外层 23-33）。
 * 质=prime（含 01，共 12 个），合=composite。
 */
export function primeCompositeSpiral(): SpiralCell[] {
  const total = 33
  const turns = 3
  const cells: SpiralCell[] = []
  for (let i = 0; i < total; i++) {
    const num = i + 1
    const t = i / (total - 1) // 0..1
    const angle = t * turns * Math.PI * 2
    const radius = 48 + t * 145
    cells.push({
      num,
      x: round2(C + Math.cos(angle) * radius),
      y: round2(C + Math.sin(angle) * radius),
      kind: PRIMES_INCL_ONE.includes(num) ? 'prime' : 'composite',
      layer: num <= 9 ? 1 : num <= 22 ? 2 : 3,
    })
  }
  return cells
}

// ────────────────────────── #12 乌拉姆螺旋 ──────────────────────────

/**
 * 1-33 从中心起顺时针排成方阵螺旋，标准质数（11 个）标记 isPrime。
 * 网格中心对齐到 viewBox 中心，单元格边长 56。
 */
export function ulamSpiral(): UlamCell[] {
  const count = 33
  const cell = 56
  const raw: { num: number; gx: number; gy: number }[] = [{ num: 1, gx: 0, gy: 0 }]
  let gx = 0
  let gy = 0
  let num = 1
  let step = 1
  let dir = 0
  const dirs: [number, number][] = [
    [1, 0], // 右
    [0, 1], // 上
    [-1, 0], // 左
    [0, -1], // 下
  ]
  while (num < count) {
    for (let s = 0; s < 2; s++) {
      for (let k = 0; k < step; k++) {
        if (num >= count) break
        gx += dirs[dir][0]
        gy += dirs[dir][1]
        num++
        raw.push({ num, gx, gy })
      }
      dir = (dir + 1) % 4
    }
    step++
  }

  const xs = raw.map((p) => p.gx)
  const ys = raw.map((p) => p.gy)
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2

  return raw.map((p) => ({
    num: p.num,
    x: C + (p.gx - midX) * cell,
    y: C - (p.gy - midY) * cell,
    isPrime: PRIMES.includes(p.num),
  }))
}

// ────────────────────────── #13 麒麟四幻图 / #14 矩阵 ──────────────────────────

/** 4×4 幻阵：每行、每列、两条对角线和均为 34 */
export function magicSquare4x4(): number[][] {
  return [
    [4, 9, 5, 16],
    [14, 7, 11, 2],
    [15, 6, 10, 3],
    [1, 12, 8, 13],
  ]
}

/** 蓝球 01-16 顺序矩阵（4 行 4 列） */
export function matrixBlue4x4(): number[][] {
  return [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
  ]
}

// ────────────────────────── #15 攒九图（杨辉幻圆） ──────────────────────────

/**
 * 中心 9，1-33 摊成 4 环 × 8 位 + 四条直径轴。
 * 每环、每轴 8 数之和恒为 138。
 */
export function yanghui(): YanghuiDiagram {
  const center = 9
  const rings: number[][] = [
    [1, 4, 11, 20, 30, 26, 25, 21],
    [2, 5, 15, 17, 31, 27, 22, 19],
    [3, 7, 10, 16, 32, 28, 24, 18],
    [6, 12, 8, 13, 33, 29, 23, 14],
  ]
  // 直径轴：由内向外一侧 + 对侧由外向内，保持沿轴顺序
  const axes: number[][] = [0, 1, 2, 3].map((a) => [
    rings[0][a],
    rings[1][a],
    rings[2][a],
    rings[3][a],
    rings[3][a + 4],
    rings[2][a + 4],
    rings[1][a + 4],
    rings[0][a + 4],
  ])
  return { center, rings, axes }
}

// ────────────────────────── #16 九宫归位 ──────────────────────────

const NINE_PALACES: { name: string; from: number; to: number }[] = [
  { name: '一宫', from: 1, to: 4 },
  { name: '二宫', from: 5, to: 8 },
  { name: '三宫', from: 9, to: 11 },
  { name: '四宫', from: 12, to: 15 },
  { name: '五宫', from: 16, to: 19 },
  { name: '六宫', from: 20, to: 22 },
  { name: '七宫', from: 23, to: 26 },
  { name: '八宫', from: 27, to: 30 },
  { name: '九宫', from: 31, to: 33 },
]

/** 洛书九宫排布：戴九履一、左三右七、二四为肩、六八为足，五居中 */
const LUOSHU_GRID: { palace: number; row: number; col: number }[] = [
  { palace: 4, row: 0, col: 0 },
  { palace: 9, row: 0, col: 1 },
  { palace: 2, row: 0, col: 2 },
  { palace: 3, row: 1, col: 0 },
  { palace: 5, row: 1, col: 1 },
  { palace: 7, row: 1, col: 2 },
  { palace: 8, row: 2, col: 0 },
  { palace: 1, row: 2, col: 1 },
  { palace: 6, row: 2, col: 2 },
]

/**
 * 33 红划 9 宫（一宫 01-04 … 九宫 31-33），按洛书方位摆进 3×3。
 * 宫格中心坐标：单元格边长 110，居中于 viewBox。
 */
export function ninePalaces(): NinePalaceCell[] {
  const cell = 110
  return LUOSHU_GRID.map((slot) => {
    const def = NINE_PALACES[slot.palace - 1]
    const nums: number[] = []
    for (let n = def.from; n <= def.to; n++) nums.push(n)
    return {
      palace: slot.palace,
      nums,
      x: C + (slot.col - 1) * cell,
      y: C + (slot.row - 1) * cell,
    }
  })
}

// ────────────────────────── #17 四种幻圆图 ──────────────────────────

/**
 * 中心 1 / 17 / 33 / 9 四张幻圆。
 * 前三张同环对位号之和固定（中心 1 为 35，中心 17 / 33 为 34）；
 * 攒九图（中心 9）按环/轴 138 单独对照。
 */
export function fourCircles(): FourCircle[] {
  const specs: { center: number; rings: number[][] }[] = [
    {
      center: 1,
      rings: [
        [2, 3, 4, 5, 33, 32, 31, 30],
        [6, 7, 8, 9, 29, 28, 27, 26],
        [10, 11, 12, 13, 25, 24, 23, 22],
        [14, 15, 16, 17, 21, 20, 19, 18],
      ],
    },
    {
      center: 17,
      rings: [
        [1, 2, 3, 4, 33, 32, 31, 30],
        [5, 6, 7, 8, 29, 28, 27, 26],
        [9, 10, 11, 12, 25, 24, 23, 22],
        [13, 14, 15, 16, 21, 20, 19, 18],
      ],
    },
    {
      center: 33,
      rings: [
        [2, 3, 4, 5, 32, 31, 30, 29],
        [6, 7, 8, 9, 28, 27, 26, 25],
        [10, 11, 12, 13, 24, 23, 22, 21],
        [14, 15, 16, 1, 20, 19, 18, 17],
      ],
    },
    {
      center: 9,
      rings: yanghui().rings,
    },
  ]

  return specs.map((spec) => {
    const opposite: [number, number][] = []
    for (const ring of spec.rings) {
      for (let a = 0; a < 4; a++) opposite.push([ring[a], ring[a + 4]])
    }
    return { center: spec.center, rings: spec.rings, opposite }
  })
}

// ────────────────────────── #23 黄金分割 ──────────────────────────

/**
 * 黄金对数螺线（φ≈1.618）：两圈、按弧长 0.382 / 0.618 切三区。
 * points 为螺线采样点；zones 为三区标签锚点（沿径向略向外偏移）。
 */
export function goldenSpiral(): GoldenSpiralDiagram {
  const PHI = 1.618
  const b = Math.log(PHI) / (Math.PI / 2) // ≈0.30635
  const turns = 2
  const T = turns * Math.PI * 2
  const rMax = 175
  const a = rMax / Math.exp(b * T)
  const N = 96

  const raw: { x: number; y: number; r: number; angle: number }[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * T
    const r = a * Math.exp(b * t)
    raw.push({ x: C + Math.cos(t) * r, y: C + Math.sin(t) * r, r, angle: t })
  }

  // 按弧长归一化定位 0.382 / 0.618 分割点
  const cum = [0]
  for (let i = 1; i < raw.length; i++) {
    const dx = raw[i].x - raw[i - 1].x
    const dy = raw[i].y - raw[i - 1].y
    cum.push(cum[i - 1] + Math.hypot(dx, dy))
  }
  const total = cum[cum.length - 1]
  const idxAt = (f: number): number => {
    let i = 0
    while (i < cum.length - 1 && cum[i] < total * f) i++
    return i
  }
  const c1 = idxAt(0.382)
  const c2 = idxAt(0.618)

  const zoneAnchor = (i: number, label: string) => {
    const p = raw[i]
    const offset = 18
    return {
      x: round2(p.x + Math.cos(p.angle) * offset),
      y: round2(p.y + Math.sin(p.angle) * offset),
      label,
    }
  }

  return {
    points: raw.map((p) => ({ x: round2(p.x), y: round2(p.y) })),
    zones: [
      zoneAnchor(Math.round(c1 / 2), '一区 01-12'),
      zoneAnchor(Math.round((c1 + c2) / 2), '二区 13-20'),
      zoneAnchor(Math.round((c2 + N) / 2), '三区 21-33'),
    ],
  }
}

// ────────────────────────── #25 斐波那契圆弧 ──────────────────────────

const FIB = [2, 3, 5, 8, 13, 21, 34] as const

/**
 * 斐波那契四分之一圆弧：2/3/5/8/13/21/34 每段 90° 相切连续。
 * 角度单位为弧度；渲染时可按 r 由小到大顺序拼接（圆心按斐波那契拼图推导）。
 */
export function fibonacciArcs(): FibonacciArc[] {
  return FIB.map((n, k) => ({
    r: n,
    a0: (k * Math.PI) / 2,
    a1: (k * Math.PI) / 2 + Math.PI / 2,
    n,
  }))
}

// ────────────────────────── #6 五行七列 ──────────────────────────

const WUXING_ROWS: WuxingElement[] = ['水', '火', '木', '金', '土']

/**
 * 大乐透前区 01-35 按 7 个一组排 5 行：
 * 水 01-07、火 08-14、木 15-21、金 22-28、土 29-35。
 * 行 = 五行，列 = 除 7 余数（col 0 → 余 1，col 6 → 余 0）。
 */
export function wuxingGrid(): WuxingCell[] {
  const cells: WuxingCell[] = []
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) {
      cells.push({
        row,
        col,
        num: row * 7 + col + 1,
        element: WUXING_ROWS[row],
      })
    }
  }
  return cells
}

// ────────────────────────── #7 首尾和 34 ──────────────────────────

/**
 * 红球 01-33 以 17 为对称轴：01↔33 … 16↔18，每对和恒 34。
 * 返回 16 对；x/y 为该对的中点，两端号码位于 (x±70, y)，
 * 对称轴 17 位于 (200, 200)（图阵正中心）。
 */
export function pairSum34(): PairPoint[] {
  const pairs: PairPoint[] = []
  for (let a = 1; a <= 16; a++) {
    const row = a - 1
    pairs.push({
      a,
      b: 34 - a,
      x: C,
      y: round2(C + (row - 7.5) * 20),
    })
  }
  return pairs
}

// ────────────────────────── #18 龙头遗传 ──────────────────────────

/**
 * 近 50 期龙头（上期最小红球）区间惯性：
 * 极小区 01-03、中小区 04-07、偏大区 08-11。
 * arrows 为示例传承 [上期龙头, 下期龙头]，对应 methods[] 中的区间规则。
 */
export function dragonInheritance(): DragonZone[] {
  return [
    { zone: '极小区', nums: [1, 2, 3], arrows: [[2, 4], [3, 5]] },
    { zone: '中小区', nums: [4, 5, 6, 7], arrows: [[6, 5], [6, 7]] },
    { zone: '偏大区', nums: [8, 9, 10, 11], arrows: [[9, 5], [10, 4]] },
  ]
}
