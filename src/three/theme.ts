/**
 * 选号方法图阵 —— 主题与常量
 *
 * 匹配项目 "JADE & INK"（RuleAnalysis.vue）深色主题：
 * 墨底 #0a0c15、青玉 #3ba873、鎏金 #c9a84c、朱砂 #d94f4f。
 * 三.js 场景、标签、球体、光效统一取色于此。
 */

export const THEME = {
  bg: 0x0a0c15,
  surface: 0x111422,
  card: 0x161a2e,
  border: 0x1e2440,
  jade: 0x3ba873,
  jadeLight: 0x5ddb92,
  jadeDark: 0x2d8a5e,
  gold: 0xc9a84c,
  goldDim: 0x8a7535,
  vermillion: 0xd94f4f,
  vermillionDim: 0x8a3030,
  blue: 0x3b82f6,
  blueLight: 0x7cb3f5,
  textPrimary: 0xe8e6e3,
  textSecondary: 0x9492a0,
  textDim: 0x5c5a6a,
} as const

/** 真质数（1-33 内 11 个）—— 乌拉姆螺旋 / 矩阵用 */
export const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31] as const

/** 方法 #11「质合数螺旋」的"质"集（原文把 01 也计入，共 12 个） */
export const PRIMES_INCL_ONE = [1, 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31] as const

/** 麒麟四幻图 / 4×4 矩阵的位置分类 */
export type QilinPos = 'center' | 'edge' | 'corner'

/** 判断蓝球在 4×4 幻阵中的位置类（行/列 0-3） */
export function qilinPos(row: number, col: number): QilinPos {
  const isCornerRow = row === 0 || row === 3
  const isCornerCol = col === 0 || col === 3
  if (isCornerRow && isCornerCol) return 'corner'
  if (isCornerRow || isCornerCol) return 'edge'
  return 'center'
}

/** 方法 #15 攒九图：4 环 × 8 位（杨辉幻圆，中心 9） */
export const YANGHUI_CENTER = 9
export const YANGHUI_RINGS: number[][] = [
  [1, 4, 11, 20, 30, 26, 25, 21],
  [2, 5, 15, 17, 31, 27, 22, 19],
  [3, 7, 10, 16, 32, 28, 24, 18],
  [6, 12, 8, 13, 33, 29, 23, 14],
]
/** 四条轴线名（对应直径 a=0..3） */
export const YANGHUI_AXES = ['天枢', '地衡', '青龙', '白虎'] as const

/** 方法 #16 九宫归位：9 宫（洛书三阶方位），每宫号码范围 */
export const NINE_PALACES: { name: string; from: number; to: number }[] = [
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

/** 洛书九宫排布（row, col）—— 5 居中，戴九履一、左三右七、二四为肩、六八为足 */
export const LUOSHU_GRID: { palace: number; row: number; col: number }[] = [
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
 * 方法 #11 质合数螺旋 —— 阿基米德螺旋坐标（三层圈层）
 * 返回 { n, angle, radius, layer, isPrime } 数组
 */
export interface SpiralPoint {
  n: number
  angle: number
  radius: number
  layer: 1 | 2 | 3
  isPrime: boolean
}

export function primeCompositeSpiral(): SpiralPoint[] {
  const points: SpiralPoint[] = []
  const total: number = 33
  const turns: number = 3
  for (let i = 0; i < total; i++) {
    const n = i + 1
    const t = total === 1 ? 0 : i / (total - 1) // 0..1
    const angle = t * turns * Math.PI * 2
    const radius = 1.55 + t * 3.95
    const layer = n <= 9 ? 1 : n <= 22 ? 2 : 3
    points.push({ n, angle, radius, layer, isPrime: (PRIMES_INCL_ONE as readonly number[]).includes(n) })
  }
  return points
}

/**
 * 方法 #12 乌拉姆螺旋 —— 自然数从中心 1 起顺时针螺旋的网格坐标
 * 返回 { n, x, y }（网格坐标，整数）
 */
export interface UlamPoint {
  n: number
  x: number
  y: number
}

export function ulamSpiral(count = 33): UlamPoint[] {
  const pts: UlamPoint[] = []
  let x = 0
  let y = 0
  pts.push({ n: 1, x, y })
  let step = 1
  let dir = 0 // 0=右 1=上 2=左 3=下
  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  let n = 1
  while (n < count) {
    for (let s = 0; s < 2; s++) {
      for (let k = 0; k < step; k++) {
        if (n >= count) break
        x += dirs[dir][0]
        y += dirs[dir][1]
        n++
        pts.push({ n, x, y })
      }
      dir = (dir + 1) % 4
    }
    step++
  }
  return pts
}
