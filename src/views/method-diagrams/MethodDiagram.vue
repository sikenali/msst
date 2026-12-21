<script setup lang="ts">
/**
 * 选号方法图阵 —— 单张图阵的 SVG 渲染器（2D，不依赖 three）
 *
 * 消费 ./geometry.ts 的 12 张图阵几何数据，渲染内联 SVG（viewBox 0 0 400 400），
 * 并按 id 挂专属动画类 `md-anim-<id>`（scoped CSS 实现，含 prefers-reduced-motion 降级）。
 *
 * 主题色板为 JADE & INK（内联自原 src/three/theme.ts；Task 7 删除 three 后不受影响）。
 */
import { computed } from 'vue'
import {
  primeCompositeSpiral,
  ulamSpiral,
  magicSquare4x4,
  matrixBlue4x4,
  yanghui,
  ninePalaces,
  fourCircles,
  goldenSpiral,
  fibonacciArcs,
  wuxingGrid,
  pairSum34,
  dragonInheritance,
  type WuxingElement,
} from './geometry'

const props = defineProps<{ id: string }>()

/** JADE & INK 主题色板（内联常量，禁止 import @/three/theme.ts） */
const C = {
  bg: '#0a0c15',
  surface: '#111422',
  card: '#161a2e',
  border: '#1e2440',
  jade: '#3ba873',
  jadeLight: '#5ddb92',
  jadeDark: '#2d8a5e',
  gold: '#c9a84c',
  goldDim: '#8a7535',
  vermillion: '#d94f4f',
  vermillionDim: '#8a3030',
  blue: '#3b82f6',
  blueLight: '#7cb3f5',
  textPrimary: '#e8e6e3',
  textSecondary: '#9492a0',
  textDim: '#5c5a6a',
} as const

const P = (v: number): number => Math.round(v * 100) / 100
const pad2 = (n: number): string => String(n).padStart(2, '0')
const rad = (deg: number): number => (deg * Math.PI) / 180

// ────────────────────────── #11 质合数螺旋 ──────────────────────────

const d11 = computed(() => (props.id === '11' ? primeCompositeSpiral() : []))
/** 三层圈层参考半径（内 01-09 / 中 10-22 / 外 23-33） */
const d11Rings = [84.25, 143.16, 193]

// ────────────────────────── #12 乌拉姆螺旋 ──────────────────────────

const d12 = computed(() => (props.id === '12' ? ulamSpiral() : []))

// ─────────────────── #13 麒麟四幻图 / #14 蓝球矩阵 ───────────────────

type QilinPos = 'corner' | 'edge' | 'center'
const qilinPos = (row: number, col: number): QilinPos => {
  const cr = row === 0 || row === 3
  const cc = col === 0 || col === 3
  if (cr && cc) return 'corner'
  if (cr || cc) return 'edge'
  return 'center'
}
const posColor: Record<QilinPos, string> = {
  corner: C.gold,
  edge: C.jade,
  center: C.vermillion,
}

interface GridCell {
  value: number
  row: number
  col: number
  x: number
  y: number
  pos: QilinPos
  delay: string
}

const GRID_CELL = 80
const GRID_GAP = 8
const GRID_PITCH = GRID_CELL + GRID_GAP
const GRID_OFFSET = (400 - (4 * GRID_CELL + 3 * GRID_GAP)) / 2 // 28

const toGridCells = (m: number[][]): GridCell[] =>
  m.flatMap((rowArr, row) =>
    rowArr.map((value, col) => ({
      value,
      row,
      col,
      x: GRID_OFFSET + col * GRID_PITCH,
      y: GRID_OFFSET + row * GRID_PITCH,
      pos: qilinPos(row, col),
      delay: `${((row * 4 + col) * 0.06).toFixed(2)}s`,
    })),
  )

const d13 = computed(() => (props.id === '13' ? toGridCells(magicSquare4x4()) : []))
const d14 = computed(() => (props.id === '14' ? toGridCells(matrixBlue4x4()) : []))

// ────────────────────────── #15 攒九图（杨辉幻圆） ──────────────────────────

const D15_RADII = [60, 100, 140, 175]

const d15 = computed(() => {
  if (props.id !== '15') return null
  const yh = yanghui()
  const cells = yh.rings.flatMap((ring, ri) =>
    ring.map((num, a) => {
      const ang = rad(a * 45 - 90)
      return {
        num,
        x: P(200 + Math.cos(ang) * D15_RADII[ri]),
        y: P(200 + Math.sin(ang) * D15_RADII[ri]),
      }
    }),
  )
  // 四条直径轴（天枢/地衡/青龙/白虎）
  const axes = [0, 1, 2, 3].map((a) => {
    const ang = rad(a * 45 - 90)
    return {
      x1: P(200 - Math.cos(ang) * 175),
      y1: P(200 - Math.sin(ang) * 175),
      x2: P(200 + Math.cos(ang) * 175),
      y2: P(200 + Math.sin(ang) * 175),
    }
  })
  return { center: yh.center, radii: D15_RADII, cells, axes }
})

// ────────────────────────── #16 九宫归位 ──────────────────────────

const PALACE_NAMES = ['一宫', '二宫', '三宫', '四宫', '五宫', '六宫', '七宫', '八宫', '九宫']

const d16 = computed(() =>
  props.id === '16'
    ? ninePalaces().map((c, i) => ({
        ...c,
        name: PALACE_NAMES[c.palace - 1],
        numsText: c.nums.map(pad2).join(' '),
        delay: `${(i * 0.09).toFixed(2)}s`,
      }))
    : [],
)

// ────────────────────────── #17 四种幻圆图 ──────────────────────────

const D17_CENTERS = [
  { x: 100, y: 100 },
  { x: 300, y: 100 },
  { x: 100, y: 300 },
  { x: 300, y: 300 },
]
const D17_RADII = [13, 23, 33, 44]

const d17 = computed(() => {
  if (props.id !== '17') return []
  return fourCircles().map((fc, i) => {
    const cp = D17_CENTERS[i]
    const pos = new Map<number, { x: number; y: number }>()
    const dots = fc.rings.flatMap((ring, ri) =>
      ring.map((num, a) => {
        const ang = rad(a * 45 - 90)
        const p = { x: P(cp.x + Math.cos(ang) * D17_RADII[ri]), y: P(cp.y + Math.sin(ang) * D17_RADII[ri]) }
        pos.set(num, p)
        return { num, ...p }
      }),
    )
    // 同环隔圆心对位连线（对位号之和固定）
    const lines = fc.opposite.map(([a, b]) => {
      const pa = pos.get(a)!
      const pb = pos.get(b)!
      return { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y }
    })
    return {
      center: fc.center,
      cx: cp.x,
      cy: cp.y,
      radii: D17_RADII,
      dots,
      lines,
      delay: `${(i * 0.45).toFixed(2)}s`,
    }
  })
})

// ────────────────────────── #23 黄金分割螺线 ──────────────────────────

const d23 = computed(() => {
  if (props.id !== '23') return null
  const g = goldenSpiral()
  const path = g.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  return { path, zones: g.zones }
})

// ────────────────────────── #25 斐波那契圆弧 ──────────────────────────

interface ArcSeg {
  d: string
  n: number
  len: number
  lx: number
  ly: number
  delay: string
  style: string
}

const d25 = computed<ArcSeg[]>(() => {
  if (props.id !== '25') return []
  const arcs = fibonacciArcs()
  // 递推各段圆心：c_{k+1} = c_k + (r_k - r_{k+1})·(cos a1_k, sin a1_k)，保证弧段首尾相切连续
  const centers: { x: number; y: number }[] = [{ x: 0, y: 0 }]
  for (let k = 0; k < arcs.length - 1; k++) {
    centers.push({
      x: centers[k].x + (arcs[k].r - arcs[k + 1].r) * Math.cos(arcs[k].a1),
      y: centers[k].y + (arcs[k].r - arcs[k + 1].r) * Math.sin(arcs[k].a1),
    })
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  arcs.forEach((arc, k) => {
    minX = Math.min(minX, centers[k].x - arc.r)
    maxX = Math.max(maxX, centers[k].x + arc.r)
    minY = Math.min(minY, centers[k].y - arc.r)
    maxY = Math.max(maxY, centers[k].y + arc.r)
  })
  const pad = 24
  const fit = Math.min((400 - pad * 2) / (maxX - minX), (400 - pad * 2) / (maxY - minY))
  const ox = 200 - ((minX + maxX) / 2) * fit
  const oy = 200 - ((minY + maxY) / 2) * fit
  return arcs.map((arc, k) => {
    const c = centers[k]
    const R = P(arc.r * fit)
    const pt = (ang: number) => ({
      x: P(ox + (c.x + arc.r * Math.cos(ang)) * fit),
      y: P(oy + (c.y + arc.r * Math.sin(ang)) * fit),
    })
    const p0 = pt(arc.a0)
    const p1 = pt(arc.a1)
    const pm = pt((arc.a0 + arc.a1) / 2)
    const len = P((R * Math.PI) / 2)
    const delay = `${(k * 0.22).toFixed(2)}s`
    return {
      d: `M ${p0.x} ${p0.y} A ${R} ${R} 0 0 1 ${p1.x} ${p1.y}`,
      n: arc.n,
      len,
      lx: pm.x,
      ly: pm.y,
      delay,
      style: `--md-len:${len};animation-delay:${delay}`,
    }
  })
})

// ────────────────────────── #6 五行七列 ──────────────────────────

const ELEMENT_COLOR: Record<WuxingElement, string> = {
  水: C.blue,
  火: C.vermillion,
  木: C.jade,
  金: C.gold,
  土: C.goldDim,
}
const ELEMENT_ROWS: WuxingElement[] = ['水', '火', '木', '金', '土']

const d6 = computed(() => {
  if (props.id !== '6') return null
  const w = 42
  const h = 44
  const gx = 4
  const gy = 8
  const x0 = (400 - (7 * w + 6 * gx)) / 2 // 41
  const y0 = (400 - (5 * h + 4 * gy)) / 2 // 74
  const cells = wuxingGrid().map((c) => ({
    ...c,
    x: x0 + c.col * (w + gx),
    y: y0 + c.row * (h + gy),
    delay: `${((c.row + c.col) * 0.14).toFixed(2)}s`,
  }))
  const rows = ELEMENT_ROWS.map((label, i) => ({ label, y: y0 + i * (h + gy) + h / 2 }))
  return { cells, rows, w, h }
})

// ────────────────────────── #7 首尾和 34 ──────────────────────────

const d7 = computed(() =>
  props.id === '7'
    ? pairSum34().map((p, i) => ({
        ...p,
        // 成对自中心向外揭示：离 17 轴越近越早出现
        delay: `${((7.5 - Math.abs(i - 7.5)) * 0.12).toFixed(2)}s`,
      }))
    : [],
)

// ────────────────────────── #18 龙头遗传 ──────────────────────────

const D18_ZONE_COLOR = [C.jade, C.gold, C.vermillion]

const d18 = computed(() => {
  if (props.id !== '18') return null
  const zones = dragonInheritance()
  const xs = [80, 200, 320]
  const numPos = new Map<number, { x: number; y: number }>()
  const zoneViews = zones.map((z, zi) => {
    const chips = z.nums.map((n, i) => {
      const p = { x: xs[zi], y: 120 + i * 42 }
      numPos.set(n, p)
      return { n, ...p }
    })
    return { zone: z.zone, color: D18_ZONE_COLOR[zi], x: xs[zi], chips }
  })
  const arrows = zones.flatMap((z) =>
    z.arrows.map(([a, b]) => {
      const pa = numPos.get(a)!
      const pb = numPos.get(b)!
      const dir = pb.x >= pa.x ? 1 : -1
      const sx = pa.x + dir * 17
      const ex = pb.x - dir * 17
      const mx = (sx + ex) / 2
      return {
        d: `M ${sx} ${pa.y} C ${mx} ${pa.y}, ${mx} ${pb.y}, ${ex} ${pb.y}`,
        style: `--md-len:${P(Math.hypot(ex - sx, pb.y - pa.y) * 1.4)}`,
      }
    }),
  )
  return { zoneViews, arrows }
})
</script>

<template>
  <div class="method-diagram" :class="`md-anim-${id}`">
    <svg viewBox="0 0 400 400" role="img" :aria-label="`选号方法图阵 #${id}`" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="400" height="400" rx="10" :fill="C.bg" />

      <!-- #11 质合数螺旋：三层螺旋数字球（质=朱砂，合=青玉） -->
      <template v-if="id === '11'">
        <circle
          v-for="r in d11Rings"
          :key="r"
          cx="200"
          cy="200"
          :r="r"
          fill="none"
          :stroke="C.border"
          stroke-width="1"
          stroke-dasharray="3 5"
        />
        <g class="md-rot">
          <g v-for="c in d11" :key="c.num">
            <circle
              :cx="c.x"
              :cy="c.y"
              r="10"
              :fill="c.kind === 'prime' ? C.vermillion : C.card"
              :stroke="c.kind === 'prime' ? C.vermillion : C.jade"
              stroke-width="1.5"
            />
            <text :x="c.x" :y="c.y" class="md-num" :fill="c.kind === 'prime' ? C.textPrimary : C.jadeLight">
              {{ pad2(c.num) }}
            </text>
          </g>
        </g>
      </template>

      <!-- #12 乌拉姆螺旋：方阵网格（质数格朱砂高亮） -->
      <template v-else-if="id === '12'">
        <g v-for="c in d12" :key="c.num">
          <rect
            :x="c.x - 24"
            :y="c.y - 24"
            width="48"
            height="48"
            rx="7"
            :fill="c.isPrime ? C.vermillionDim : C.card"
            :stroke="c.isPrime ? C.vermillion : C.border"
            stroke-width="1.2"
          />
          <text :x="c.x" :y="c.y" class="md-num" :fill="c.isPrime ? C.textPrimary : C.textSecondary">
            {{ pad2(c.num) }}
          </text>
        </g>
        <g class="md-sweep">
          <line x1="-120" y1="520" x2="520" y2="-120" :stroke="C.jadeLight" stroke-width="72" opacity="0.14" />
        </g>
      </template>

      <!-- #13 麒麟四幻图：4×4 幻阵（角=鎏金 / 边=青玉 / 心=朱砂） -->
      <template v-else-if="id === '13'">
        <g v-for="c in d13" :key="c.value" class="md-cell" :style="{ animationDelay: c.delay }">
          <rect :x="c.x" :y="c.y" :width="GRID_CELL" :height="GRID_CELL" rx="8" :fill="C.card" :stroke="posColor[c.pos]" stroke-width="2" />
          <text :x="c.x + GRID_CELL / 2" :y="c.y + GRID_CELL / 2" class="md-num-lg" :fill="posColor[c.pos]">{{ c.value }}</text>
        </g>
      </template>

      <!-- #14 蓝球矩阵：01-16 顺序 4×4 -->
      <template v-else-if="id === '14'">
        <g v-for="c in d14" :key="c.value" class="md-cell" :style="{ animationDelay: c.delay }">
          <rect :x="c.x" :y="c.y" :width="GRID_CELL" :height="GRID_CELL" rx="8" :fill="C.card" :stroke="C.blue" stroke-width="1.6" />
          <text :x="c.x + GRID_CELL / 2" :y="c.y + GRID_CELL / 2" class="md-num-lg" :fill="C.blueLight">{{ pad2(c.value) }}</text>
        </g>
      </template>

      <!-- #15 攒九图：同心四环 + 四条直径轴，中心 9 -->
      <template v-else-if="id === '15' && d15">
        <circle v-for="r in d15.radii" :key="r" cx="200" cy="200" :r="r" fill="none" :stroke="C.border" stroke-width="1" />
        <line
          v-for="(a, i) in d15.axes"
          :key="i"
          :x1="a.x1"
          :y1="a.y1"
          :x2="a.x2"
          :y2="a.y2"
          :stroke="C.goldDim"
          stroke-width="1"
          stroke-dasharray="4 4"
          opacity="0.6"
        />
        <g class="md-rot">
          <g v-for="c in d15.cells" :key="c.num">
            <circle :cx="c.x" :cy="c.y" r="13" :fill="C.card" :stroke="C.jade" stroke-width="1.4" />
            <text :x="c.x" :y="c.y" class="md-num" :fill="C.textPrimary">{{ c.num }}</text>
          </g>
        </g>
        <circle cx="200" cy="200" r="24" :fill="C.gold" />
        <text x="200" y="200" class="md-num-lg" :fill="C.bg">{{ d15.center }}</text>
      </template>

      <!-- #16 九宫归位：3×3 洛书（五宫居中高亮） -->
      <template v-else-if="id === '16'">
        <g v-for="c in d16" :key="c.palace" class="md-cell" :style="{ animationDelay: c.delay }">
          <rect
            :x="c.x - 52"
            :y="c.y - 52"
            width="104"
            height="104"
            rx="10"
            :fill="c.palace === 5 ? C.goldDim : C.card"
            :stroke="c.palace === 5 ? C.gold : C.border"
            stroke-width="1.6"
          />
          <text :x="c.x" :y="c.y - 32" class="md-label" :fill="c.palace === 5 ? C.gold : C.textSecondary">{{ c.name }}</text>
          <text :x="c.x" :y="c.y + 6" class="md-num" :fill="C.textPrimary">{{ c.numsText }}</text>
        </g>
      </template>

      <!-- #17 四种幻圆图：2×2 迷你幻圆，环位数字 + 对位连线 -->
      <template v-else-if="id === '17'">
        <g v-for="m in d17" :key="m.center" class="md-mini" :style="{ animationDelay: m.delay }">
          <circle v-for="r in m.radii" :key="r" :cx="m.cx" :cy="m.cy" :r="r" fill="none" :stroke="C.border" stroke-width="0.8" />
          <line
            v-for="(l, j) in m.lines"
            :key="j"
            :x1="l.x1"
            :y1="l.y1"
            :x2="l.x2"
            :y2="l.y2"
            :stroke="C.goldDim"
            stroke-width="0.5"
            opacity="0.3"
          />
          <text v-for="p in m.dots" :key="p.num" :x="p.x" :y="p.y" class="md-num-xs" :fill="C.textSecondary">{{ p.num }}</text>
          <circle :cx="m.cx" :cy="m.cy" r="13" :fill="C.vermillion" />
          <text :x="m.cx" :y="m.cy" class="md-num-sm" :fill="C.textPrimary">{{ m.center }}</text>
        </g>
      </template>

      <!-- #23 黄金分割：对数螺线描画 + 0.382/0.618 三区锚点 -->
      <template v-else-if="id === '23' && d23">
        <path class="md-draw" :d="d23.path" fill="none" :stroke="C.gold" stroke-width="2.5" stroke-linecap="round" />
        <g v-for="z in d23.zones" :key="z.label">
          <circle :cx="z.x" :cy="z.y" r="3.5" :fill="C.jade" />
          <text :x="z.x" :y="z.y - 10" class="md-label" :fill="C.textSecondary">{{ z.label }}</text>
        </g>
      </template>

      <!-- #25 斐波那契圆弧：2/3/5/8/13/21/34 四分之一圆弧链 -->
      <template v-else-if="id === '25'">
        <g v-for="a in d25" :key="a.n">
          <path class="md-arc" :d="a.d" fill="none" :stroke="C.jadeLight" stroke-width="3" stroke-linecap="round" :style="a.style" />
          <text :x="a.lx" :y="a.ly" class="md-num-sm" :fill="C.textSecondary">{{ a.n }}</text>
        </g>
      </template>

      <!-- #6 五行七列：5 行（水火木金土）× 7 列（除 7 余数） -->
      <template v-else-if="id === '6' && d6">
        <text v-for="r in d6.rows" :key="r.label" x="17" :y="r.y" class="md-label" :fill="ELEMENT_COLOR[r.label as WuxingElement]">
          {{ r.label }}
        </text>
        <g v-for="c in d6.cells" :key="c.num" class="md-cell" :style="{ animationDelay: c.delay }">
          <rect :x="c.x" :y="c.y" :width="d6.w" :height="d6.h" rx="6" :fill="C.card" :stroke="ELEMENT_COLOR[c.element]" stroke-width="1.4" />
          <text :x="c.x + d6.w / 2" :y="c.y + d6.h / 2" class="md-num" :fill="C.textPrimary">{{ pad2(c.num) }}</text>
        </g>
      </template>

      <!-- #7 首尾和 34：01↔33 … 16↔18 对称配对，17 为中轴 -->
      <template v-else-if="id === '7'">
        <line x1="200" y1="34" x2="200" y2="366" :stroke="C.goldDim" stroke-width="1" stroke-dasharray="4 6" />
        <g v-for="p in d7" :key="p.a" class="md-pair" :style="{ animationDelay: p.delay }">
          <line x1="146" :y1="p.y" x2="254" :y2="p.y" :stroke="C.border" stroke-width="1" />
          <circle cx="130" :cy="p.y" r="12" :fill="C.card" :stroke="C.jade" stroke-width="1.4" />
          <text x="130" :y="p.y" class="md-num" :fill="C.jadeLight">{{ pad2(p.a) }}</text>
          <circle cx="270" :cy="p.y" r="12" :fill="C.card" :stroke="C.vermillion" stroke-width="1.4" />
          <text x="270" :y="p.y" class="md-num" :fill="C.textPrimary">{{ pad2(p.b) }}</text>
        </g>
        <circle cx="200" cy="200" r="17" :fill="C.gold" />
        <text x="200" y="200" class="md-num" :fill="C.bg">17</text>
      </template>

      <!-- #18 龙头遗传：三区号码列 + 区间传承箭头 -->
      <template v-else-if="id === '18' && d18">
        <defs>
          <marker id="md-arrow-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" :fill="C.gold" />
          </marker>
        </defs>
        <g v-for="z in d18.zoneViews" :key="z.zone">
          <rect :x="z.x - 54" y="60" width="108" height="220" rx="10" :fill="C.surface" :stroke="z.color" stroke-width="1.4" />
          <text :x="z.x" y="88" class="md-label" :fill="z.color">{{ z.zone }}</text>
          <g v-for="chip in z.chips" :key="chip.n">
            <rect :x="chip.x - 17" :y="chip.y - 13" width="34" height="26" rx="6" :fill="C.card" :stroke="z.color" stroke-width="1.2" />
            <text :x="chip.x" :y="chip.y" class="md-num" :fill="C.textPrimary">{{ pad2(chip.n) }}</text>
          </g>
        </g>
        <path
          v-for="(a, i) in d18.arrows"
          :key="i"
          class="md-arrow"
          :d="a.d"
          fill="none"
          :stroke="C.gold"
          stroke-width="1.8"
          marker-end="url(#md-arrow-head)"
          :style="a.style"
        />
      </template>
    </svg>
  </div>
</template>

<style scoped>
.method-diagram {
  width: 100%;
}

.method-diagram svg {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 10px;
}

.md-num,
.md-num-lg,
.md-num-sm,
.md-num-xs,
.md-label {
  text-anchor: middle;
  dy: 0.35em;
  user-select: none;
}

.md-num {
  font-size: 10px;
}

.md-num-lg {
  font-size: 22px;
  font-weight: 600;
}

.md-num-sm {
  font-size: 9px;
}

.md-num-xs {
  font-size: 6.5px;
}

.md-label {
  font-size: 13px;
}

/* ───────────── 逐 id 专属动画 ───────────── */

/* #11 / #15：慢速旋转（整环绕圆心） */
@keyframes md-spin {
  to {
    transform: rotate(360deg);
  }
}

.md-anim-11 .md-rot,
.md-anim-15 .md-rot {
  animation: md-spin 48s linear infinite;
  transform-box: fill-box;
  transform-origin: center;
}

.md-anim-15 .md-rot {
  animation-duration: 64s;
  animation-direction: reverse;
}

/* #12：斜线扫过 */
@keyframes md-sweep {
  0% {
    transform: translate(-240px, 240px);
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    transform: translate(240px, -240px);
    opacity: 0;
  }
}

.md-anim-12 .md-sweep {
  animation: md-sweep 3.8s ease-in-out infinite;
}

/* #13 / #16：单元格渐次入场 */
@keyframes md-cell-in {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.md-anim-13 .md-cell,
.md-anim-16 .md-cell {
  animation: md-cell-in 0.7s ease both;
  transform-box: fill-box;
  transform-origin: center;
}

/* #14：单元格脉冲 */
@keyframes md-cell-pulse {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 1;
  }
}

.md-anim-14 .md-cell {
  animation: md-cell-pulse 2.6s ease-in-out infinite;
}

/* #17：迷你幻圆径向脉冲 */
@keyframes md-radial {
  0%,
  100% {
    transform: scale(0.88);
    opacity: 0.55;
  }
  50% {
    transform: scale(1);
    opacity: 1;
  }
}

.md-anim-17 .md-mini {
  animation: md-radial 3.2s ease-in-out infinite;
  transform-box: fill-box;
  transform-origin: center;
}

/* #23：螺线描画（dash 渐绘往复） */
@keyframes md-draw {
  from {
    stroke-dashoffset: 2400;
  }
  to {
    stroke-dashoffset: 0;
  }
}

.md-anim-23 .md-draw {
  stroke-dasharray: 2400;
  animation: md-draw 6s ease-in-out infinite alternate;
}

/* #25：弧段描画（每段长度由内联 --md-len 给出） */
@keyframes md-arc-draw {
  from {
    stroke-dashoffset: var(--md-len, 300);
  }
  to {
    stroke-dashoffset: 0;
  }
}

.md-anim-25 .md-arc {
  stroke-dasharray: var(--md-len, 300);
  animation: md-arc-draw 3.2s ease-in-out infinite alternate;
}

/* #6：按行+列对角扫过 */
.md-anim-6 .md-cell {
  animation: md-cell-pulse 3.4s ease-in-out infinite;
}

/* #7：成对自中心向外揭示 */
@keyframes md-reveal {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.md-anim-7 .md-pair {
  animation: md-reveal 0.6s ease both;
}

/* #18：箭头描画 + 脉冲 */
@keyframes md-arrow-draw {
  from {
    stroke-dashoffset: var(--md-len, 120);
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes md-arrow-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

.md-anim-18 .md-arrow {
  stroke-dasharray: var(--md-len, 120);
  animation:
    md-arrow-draw 1.6s ease-out both,
    md-arrow-pulse 2.4s ease-in-out 1.6s infinite;
}

/* 可访问性：减少动态偏好时停用全部动画 */
@media (prefers-reduced-motion: reduce) {
  .method-diagram,
  .method-diagram * {
    animation: none !important;
  }
}
</style>
