/**
 * 选号方法面板 —— 方法 1-10 的 three.js 图阵构建器
 *
 * 每个 buildXxx(parent) 将一组 Mesh/Sprite 挂到 parent(THREE.Group) 下。
 * 布局统一铺在 XZ 平面（y=0），颜色取 JADE & INK 主题（THEME）。
 * 现有规则库方法按类别复用 builders.ts 的 11-17 图，或使用简化示意图。
 */
import * as THREE from 'three'
import type { MethodModule } from '@/rules/methodPanel/types'
import { FIVE_ROWS, SEVEN_COLS } from '@/rules/base'
import type { DiagramBuilder } from './scene'
import { THEME } from './theme'
import {
  addPlatform,
  addBall,
  addHalo,
  addGlowRing,
  addBar,
  addFlatLabel,
  buildUlam,
} from './builders'

const GOLD_LABEL = '#e6c979'
const JADE_LABEL = '#8fd6b6'
const RED_LABEL = '#f2a2a2'

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

// ────────────────────────── 方法 1-10 ──────────────────────────

/** #1 首尾合跨杀号：1-33 沿弧排开，龙头/凤尾鎏金，合尾+跨尾同尾号朱砂压暗 */
export function buildHeadTailCross(parent: THREE.Group): void {
  addPlatform(parent, 5.3)
  const head = 2
  const tail = 32
  const sumTail = (head + tail) % 10 // 合尾 4
  const crossTail = (tail - head) % 10 // 跨尾 0
  const radius = 4.15
  const pts: THREE.Vector3[] = []

  for (let n = 1; n <= 33; n++) {
    // 288° 开口弧：底部留缺口，避免龙头/凤尾标签与平台边缘重叠
    const angle = -Math.PI / 2 + ((n - 1) / 32) * Math.PI * 1.6
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    pts.push(v3(x, 0.05, z))

    const t = n % 10
    const isHeadOrTail = n === head || n === tail
    const isKilled = t === sumTail || t === crossTail

    if (isHeadOrTail) {
      addBall(parent, x, z, n, {
        color: THEME.gold,
        emissive: THEME.gold,
        emissiveIntensity: 0.75,
        labelColor: GOLD_LABEL,
        r: 0.4,
      })
      addHalo(parent, x, z, THEME.gold, 0.62, 0.45)
    } else if (isKilled) {
      addBall(parent, x, z, n, {
        color: THEME.vermillionDim,
        emissive: THEME.vermillion,
        emissiveIntensity: 0.2,
        labelColor: RED_LABEL,
        r: 0.26,
        roughness: 0.6,
      })
    } else {
      addBall(parent, x, z, n, { color: THEME.jade, labelColor: JADE_LABEL, r: 0.3 })
    }
  }

  // 弧线引导
  for (let i = 0; i < pts.length - 1; i++) {
    addBar(parent, pts[i], pts[i + 1], THEME.goldDim, 0.018, 0.15)
  }

  addFlatLabel(parent, `龙头 ${head}`, pts[head - 1].x * 0.72, pts[head - 1].z * 0.72, {
    color: GOLD_LABEL,
    size: 44,
  })
  addFlatLabel(parent, `凤尾 ${tail}`, pts[tail - 1].x * 0.72, pts[tail - 1].z * 0.72, {
    color: GOLD_LABEL,
    size: 44,
  })
  addFlatLabel(parent, `合尾 ${sumTail}`, -1.5, 1.9, { color: RED_LABEL, size: 56 })
  addFlatLabel(parent, `跨尾 ${crossTail}`, 1.5, 1.9, { color: RED_LABEL, size: 56 })
  addFlatLabel(parent, '合尾/跨尾同尾号 → 全杀', 0, 3.3, { color: '#9492a0', size: 40 })
}

/** #2 同位叠加：上上期/上期各 6 红排两行，同列相加取个位，黄金胆尾列鎏金光柱 */
export function buildPositionTailOverlay(parent: THREE.Group): void {
  addPlatform(parent, 5.1)
  const prev = [2, 8, 15, 21, 27, 32]
  const cur = [4, 10, 17, 23, 29, 33]
  const cols = prev.length
  const zPrev = -1.15
  const zCur = 1.15
  const colX = (i: number): number => (i - (cols - 1) / 2) * 1.35

  const tails = prev.map((n, i) => (n + cur[i]) % 10)
  const counts = new Map<number, number>()
  for (const t of tails) counts.set(t, (counts.get(t) ?? 0) + 1)
  let goldenTail = -1
  let best = 0
  for (const [t, c] of counts) {
    if (c > best || (c === best && (goldenTail < 0 || t < goldenTail))) {
      goldenTail = t
      best = c
    }
  }

  for (let i = 0; i < cols; i++) {
    const x = colX(i)
    const isGolden = tails[i] === goldenTail
    addBall(parent, x, zPrev, prev[i], {
      color: THEME.jade,
      labelColor: JADE_LABEL,
      r: 0.3,
    })
    addBall(parent, x, zCur, cur[i], {
      color: isGolden ? THEME.gold : THEME.jade,
      emissive: isGolden ? THEME.gold : 0x000000,
      emissiveIntensity: isGolden ? 0.55 : 0,
      labelColor: isGolden ? GOLD_LABEL : JADE_LABEL,
      r: 0.3,
    })
    // 同位相加细柱
    addBar(parent, v3(x, 0.05, zPrev), v3(x, 0.05, zCur), isGolden ? THEME.gold : THEME.goldDim, isGolden ? 0.035 : 0.02, isGolden ? 0.5 : 0.15)
    // 列下个位尾
    addFlatLabel(parent, String(tails[i]), x, 2.15, {
      color: isGolden ? GOLD_LABEL : '#9492a0',
      size: 46,
    })
    if (isGolden) {
      // 黄金胆尾列光柱
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 1.7, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: THEME.gold,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      beam.position.set(x, 0.9, 0)
      parent.add(beam)
      addHalo(parent, x, 0, THEME.gold, 0.62, 0.35)
    }
  }

  addFlatLabel(parent, '上上期', -4.4, zPrev, { color: '#9492a0', size: 40 })
  addFlatLabel(parent, '上期', -4.4, zCur, { color: '#9492a0', size: 40 })
  addFlatLabel(parent, `同位和取个位 · 黄金胆尾 ${goldenTail}`, 0, -2.55, {
    color: GOLD_LABEL,
    size: 46,
  })
}

/** #3 凤尾÷龙头余数尾：上期 6 红升序一行，余数尾对应号鎏金 */
export function buildTailRemainder(parent: THREE.Group): void {
  addPlatform(parent, 5.0)
  const draw = [2, 9, 15, 21, 27, 32]
  const head = draw[0]
  const tail = draw[draw.length - 1]
  const rem = tail % head
  const focusTail = rem % 10
  const rowZ = -1.7
  const xs = draw.map((_, i) => (i - (draw.length - 1) / 2) * 1.3)

  draw.forEach((n, i) => {
    const isEnd = i === 0 || i === draw.length - 1
    addBall(parent, xs[i], rowZ, n, {
      color: isEnd ? THEME.gold : THEME.jade,
      emissive: isEnd ? THEME.gold : 0x000000,
      emissiveIntensity: isEnd ? 0.55 : 0,
      labelColor: isEnd ? GOLD_LABEL : JADE_LABEL,
      r: isEnd ? 0.38 : 0.32,
    })
    if (isEnd) addHalo(parent, xs[i], rowZ, THEME.gold, 0.58, 0.4)
  })
  addBar(parent, v3(xs[0], 0.05, rowZ), v3(xs[xs.length - 1], 0.05, rowZ), THEME.goldDim, 0.022, 0.2)
  addFlatLabel(parent, '龙头', xs[0], rowZ - 0.9, { color: GOLD_LABEL, size: 38 })
  addFlatLabel(parent, '凤尾', xs[xs.length - 1], rowZ - 0.9, { color: GOLD_LABEL, size: 38 })

  addFlatLabel(parent, `凤尾 ${tail} ÷ 龙头 ${head} = 余 ${rem}`, 0, 0.15, {
    color: '#e8e6e3',
    size: 54,
  })
  addFlatLabel(parent, `重点尾 ${focusTail}`, 0, 0.95, { color: GOLD_LABEL, size: 50 })

  // 余数尾对应号（重点尾号池）
  const picks: number[] = []
  for (let n = 1; n <= 33; n++) if (n % 10 === focusTail) picks.push(n)
  picks.forEach((n, i) => {
    const x = (i - (picks.length - 1) / 2) * 1.35
    addBall(parent, x, 2.5, n, {
      color: THEME.gold,
      emissive: THEME.gold,
      emissiveIntensity: 0.65,
      labelColor: GOLD_LABEL,
      r: 0.36,
    })
    addHalo(parent, x, 2.5, THEME.gold, 0.56, 0.4)
  })
}

/** #4 除7余数杀号：7 列按余数分组，休眠组整组朱砂压暗 */
export function buildSevenRemainder(parent: THREE.Group): void {
  addPlatform(parent, 5.5)
  const sleeping = 6
  const colX = (g: number): number => (g - 3) * 1.15

  for (let g = 0; g < 7; g++) {
    const nums: number[] = []
    for (let n = 1; n <= 33; n++) if (n % 7 === g) nums.push(n)
    const isSleeping = g === sleeping

    nums.forEach((n, i) => {
      const z = (i - (nums.length - 1) / 2) * 0.82
      addBall(parent, colX(g), z, n, {
        color: isSleeping ? THEME.vermillionDim : THEME.jade,
        emissive: isSleeping ? THEME.vermillion : 0x000000,
        emissiveIntensity: isSleeping ? 0.2 : 0,
        labelColor: isSleeping ? RED_LABEL : JADE_LABEL,
        r: 0.28,
        roughness: isSleeping ? 0.6 : 0.35,
      })
    })
    addFlatLabel(parent, `余${g}`, colX(g), 3.0, {
      color: isSleeping ? RED_LABEL : '#9492a0',
      size: 44,
    })
  }

  addFlatLabel(parent, '除 7 余数', 0, -3.25, { color: '#e8e6e3', size: 52 })
  addFlatLabel(parent, `休眠组 余${sleeping} 整组杀`, 0, 3.75, { color: RED_LABEL, size: 42 })
}

/** #5 替数围红：5 对互替细柱连成组，选中替数尾鎏金；底部三区分界 */
export function buildSubstituteRing(parent: THREE.Group): void {
  addPlatform(parent, 5.2)
  const pairs: [number, number][] = [
    [1, 6],
    [2, 7],
    [3, 8],
    [4, 9],
    [5, 0],
  ]
  const selected = 2

  for (let i = 0; i < pairs.length; i++) {
    const angle = -Math.PI / 2 + (i / pairs.length) * Math.PI * 2
    const [inner, outer] = pairs[i]
    const isSel = i === selected
    const ix = Math.cos(angle) * 2.0
    const iz = Math.sin(angle) * 2.0
    const ox = Math.cos(angle) * 3.3
    const oz = Math.sin(angle) * 3.3

    addBall(parent, ix, iz, 0, {
      label: String(inner),
      color: isSel ? THEME.gold : THEME.jade,
      emissive: isSel ? THEME.gold : 0x000000,
      emissiveIntensity: isSel ? 0.65 : 0,
      labelColor: isSel ? GOLD_LABEL : JADE_LABEL,
      r: 0.34,
    })
    addBall(parent, ox, oz, 0, {
      label: String(outer),
      color: isSel ? THEME.gold : THEME.jade,
      emissive: isSel ? THEME.gold : 0x000000,
      emissiveIntensity: isSel ? 0.65 : 0,
      labelColor: isSel ? GOLD_LABEL : JADE_LABEL,
      r: 0.34,
    })
    addBar(parent, v3(ix, 0.05, iz), v3(ox, 0.05, oz), isSel ? THEME.gold : THEME.goldDim, 0.03, isSel ? 0.5 : 0.2)
    if (isSel) {
      addHalo(parent, ix, iz, THEME.gold, 0.55, 0.4)
      addHalo(parent, ox, oz, THEME.gold, 0.55, 0.4)
    }
    addFlatLabel(parent, `${inner}↔${outer}`, Math.cos(angle) * 4.25, Math.sin(angle) * 4.25, {
      color: isSel ? GOLD_LABEL : '#9492a0',
      size: 40,
    })
  }

  addFlatLabel(parent, '尾数互替 +5', 0, 0, { color: '#e8e6e3', size: 52 })

  // 底部三区分界（1-11 / 12-22 / 23-33）
  addFlatLabel(parent, '一区 1-11', -2.8, 4.5, { color: '#9492a0', size: 36 })
  addFlatLabel(parent, '二区 12-22', 0, 4.5, { color: '#9492a0', size: 36 })
  addFlatLabel(parent, '三区 23-33', 2.8, 4.5, { color: '#9492a0', size: 36 })
  addBar(parent, v3(-1.45, 0.03, 4.1), v3(-1.45, 0.03, 4.95), THEME.border, 0.02, 0)
  addBar(parent, v3(1.45, 0.03, 4.1), v3(1.45, 0.03, 4.95), THEME.border, 0.02, 0)
}

/** #6 五行七列：5×7 矩阵，冷行整行朱砂压暗，热列冷号摘出 */
export function buildFiveRowSevenCol(parent: THREE.Group): void {
  addPlatform(parent, 5.9)
  const cell = 1.12
  const rowNames = ['水', '火', '木', '金', '土']
  const coldRow = 2
  const hotCol = 4

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 7; c++) {
      const n = FIVE_ROWS[r][c]
      const x = (c - 3) * cell
      const z = (r - 2) * cell
      const inColdRow = r === coldRow
      const inHotCol = c === hotCol
      let color: number = THEME.jade
      if (inColdRow) color = THEME.vermillionDim
      else if (inHotCol) color = THEME.gold
      addBall(parent, x, z, n, {
        color,
        emissive: inHotCol && !inColdRow ? THEME.gold : 0x000000,
        emissiveIntensity: inHotCol && !inColdRow ? 0.5 : 0,
        labelColor: inColdRow ? RED_LABEL : inHotCol ? GOLD_LABEL : JADE_LABEL,
        r: 0.3,
        labelScale: 0.38,
        roughness: inColdRow ? 0.6 : 0.35,
      })
      if (inHotCol && !inColdRow) addHalo(parent, x, z, THEME.gold, 0.42, 0.3)
    }
    addFlatLabel(parent, rowNames[r], -4.55, (r - 2) * cell, { color: '#9492a0', size: 40 })
  }

  // 列 = 除 7 余数（SEVEN_COLS 每列同余）
  for (let c = 0; c < 7; c++) {
    addFlatLabel(parent, `余${SEVEN_COLS[c][0] % 7}`, (c - 3) * cell, -3.25, {
      color: c === hotCol ? GOLD_LABEL : '#9492a0',
      size: 36,
    })
  }

  addFlatLabel(parent, '冷行整行杀', -3.4, 3.3, { color: RED_LABEL, size: 38 })
  addFlatLabel(parent, '热列摘出', 3.4, 3.3, { color: GOLD_LABEL, size: 38 })
}

/** #7 首尾和 34：1-33 沿中轴 17 对称两列，01↔33 配对鎏金 */
export function buildHeadTailSum34(parent: THREE.Group): void {
  addPlatform(parent, 5.6)
  const axis = 17
  const pairSum = 34

  addBall(parent, 0, 0, axis, {
    color: THEME.gold,
    emissive: THEME.gold,
    emissiveIntensity: 0.8,
    labelColor: GOLD_LABEL,
    r: 0.48,
  })
  addHalo(parent, 0, 0, THEME.gold, 0.78, 0.45)

  for (let i = 1; i <= 16; i++) {
    const z = (i - 8.5) * 0.62
    const left = i
    const right = pairSum - i
    const isPair = i === 1
    addBall(parent, -1.5, z, left, {
      color: isPair ? THEME.gold : THEME.jade,
      emissive: isPair ? THEME.gold : 0x000000,
      emissiveIntensity: isPair ? 0.6 : 0,
      labelColor: isPair ? GOLD_LABEL : JADE_LABEL,
      r: isPair ? 0.36 : 0.28,
      labelScale: 0.44,
    })
    addBall(parent, 1.5, z, right, {
      color: isPair ? THEME.gold : THEME.jade,
      emissive: isPair ? THEME.gold : 0x000000,
      emissiveIntensity: isPair ? 0.6 : 0,
      labelColor: isPair ? GOLD_LABEL : JADE_LABEL,
      r: isPair ? 0.36 : 0.28,
      labelScale: 0.44,
    })
    addBar(parent, v3(-1.5, 0.05, z), v3(1.5, 0.05, z), isPair ? THEME.gold : THEME.goldDim, isPair ? 0.032 : 0.016, isPair ? 0.5 : 0.12)
    if (isPair) {
      addHalo(parent, -1.5, z, THEME.gold, 0.56, 0.4)
      addHalo(parent, 1.5, z, THEME.gold, 0.56, 0.4)
    }
  }

  addFlatLabel(parent, `对称轴 ${axis}`, 0, -5.35, { color: GOLD_LABEL, size: 44 })
  addFlatLabel(parent, `首尾和 = ${pairSum}（01↔33 … 16↔18）`, 0, 5.25, {
    color: '#9492a0',
    size: 40,
  })
}

/** #8 首尾差+首尾和交叉：2D 平面核心区金框 + 十字准星，落点朱砂 */
export function buildSpanSumCross(parent: THREE.Group): void {
  addPlatform(parent, 5.4)
  const w = 4.6
  const h = 2.8
  const xOf = (sum: number): number => ((sum - 31) / 9 - 0.5) * w
  const zOf = (span: number): number => ((span - 21) / 4 - 0.5) * h

  // 核心区金框（和 31~40 × 差 21~25）
  const corners: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ]
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i]
    const [bx, bz] = corners[(i + 1) % 4]
    addBar(parent, v3(ax, 0.03, az), v3(bx, 0.03, bz), THEME.gold, 0.03, 0.35)
  }

  // 十字准星
  addBar(parent, v3(0, 0.04, -h / 2 - 0.55), v3(0, 0.04, h / 2 + 0.55), THEME.goldDim, 0.022, 0.2)
  addBar(parent, v3(-w / 2 - 0.55, 0.04, 0), v3(w / 2 + 0.55, 0.04, 0), THEME.goldDim, 0.022, 0.2)

  // 轴刻度
  addFlatLabel(parent, '和31', -w / 2, -h / 2 - 0.62, { color: '#9492a0', size: 34 })
  addFlatLabel(parent, '和40', w / 2, -h / 2 - 0.62, { color: '#9492a0', size: 34 })
  addFlatLabel(parent, '差21', -w / 2 - 0.85, -h / 2, { color: '#9492a0', size: 34 })
  addFlatLabel(parent, '差25', -w / 2 - 0.85, h / 2, { color: '#9492a0', size: 34 })

  // 近期落点（示意）
  const samples: [number, number][] = [
    [31, 21],
    [39, 21],
    [31, 25],
    [39, 25],
    [37, 23],
  ]
  for (const [sum, span] of samples) {
    const x = xOf(sum)
    const z = zOf(span)
    addBall(parent, x, z, 0, {
      label: `${sum}·${span}`,
      color: THEME.jade,
      labelColor: JADE_LABEL,
      r: 0.22,
      labelScale: 0.26,
    })
  }

  // 交叉落点（核心中点 34·23）
  addBall(parent, xOf(34), zOf(23), 0, {
    label: '落点',
    color: THEME.vermillion,
    emissive: THEME.vermillion,
    emissiveIntensity: 0.65,
    labelColor: RED_LABEL,
    r: 0.4,
    labelScale: 0.4,
  })
  addHalo(parent, xOf(34), zOf(23), THEME.vermillion, 0.66, 0.45)
  addFlatLabel(parent, '和 34 · 差 23 交叉', 0, -h / 2 - 1.15, {
    color: RED_LABEL,
    size: 40,
  })

  addFlatLabel(parent, '首尾和 × 首尾差 核心区', 0, h / 2 + 0.95, {
    color: GOLD_LABEL,
    size: 46,
  })
}

const NINE_STEPS = ['三区比', '二区段', '小号', '冷热温', '关系码', '奇偶和跨', 'AC值', '蓝球', '终检']

/** #9 九步校验链：9 节点围环 1→9 鎏金渐亮，当前校验位高亮，蓝球独立节点 */
export function buildNineStepFlow(parent: THREE.Group): void {
  addPlatform(parent, 5.6)
  const radius = 3.5
  const current = 5
  const jade = new THREE.Color(THEME.jadeDark)
  const gold = new THREE.Color(THEME.gold)

  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI / 2 + (i / 9) * Math.PI * 2
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const isCurrent = i === current
    const color = jade.clone().lerp(gold, i / 8)

    addBall(parent, x, z, 0, {
      label: String(i + 1),
      color: color.getHex(),
      emissive: isCurrent ? THEME.gold : 0x000000,
      emissiveIntensity: isCurrent ? 0.85 : 0,
      labelColor: isCurrent ? '#fff2c4' : '#e8e6e3',
      r: isCurrent ? 0.46 : 0.36,
    })
    if (isCurrent) addHalo(parent, x, z, THEME.gold, 0.66, 0.5)

    addFlatLabel(parent, NINE_STEPS[i], Math.cos(angle) * (radius + 1.05), Math.sin(angle) * (radius + 1.05), {
      color: isCurrent ? GOLD_LABEL : '#9492a0',
      size: 34,
    })

    if (i < 8) {
      const nextAngle = -Math.PI / 2 + ((i + 1) / 9) * Math.PI * 2
      addBar(
        parent,
        v3(x, 0.06, z),
        v3(Math.cos(nextAngle) * radius, 0.06, Math.sin(nextAngle) * radius),
        THEME.goldDim,
        0.02,
        0.2,
      )
    }
  }

  // 蓝球独立节点（独立于 9 步主链）
  addBall(parent, 0, 4.45, 0, {
    label: '蓝',
    color: THEME.blue,
    emissive: THEME.blue,
    emissiveIntensity: 0.65,
    labelColor: '#a8c4ec',
    r: 0.36,
  })
  addHalo(parent, 0, 4.45, THEME.blue, 0.6, 0.4)
  addFlatLabel(parent, '蓝球独立', 0, 5.15, { color: '#a8c4ec', size: 34 })

  addFlatLabel(parent, '九步校验链', 0, 0, { color: '#e8e6e3', size: 54 })
  addFlatLabel(parent, `当前校验 ⑥ ${NINE_STEPS[current]}`, 0, -1.05, {
    color: GOLD_LABEL,
    size: 40,
  })
}

/** #10 分层点杀：三同心环（区间层/冷热层/尾数层），被杀号朱砂，存活青玉 */
export function buildLayerPointKill(parent: THREE.Group): void {
  addPlatform(parent, 5.4)
  const layers = [
    { name: '区间层', r: 2.15, nums: [2, 9, 17, 24, 31] },
    { name: '冷热层', r: 3.1, nums: [4, 12, 20, 28] },
    { name: '尾数层', r: 4.05, nums: [6, 16, 26] },
  ]

  layers.forEach((layer, li) => {
    addGlowRing(parent, layer.r, THEME.jadeDark, { width: 0.05, opacity: 0.45 })
    layer.nums.forEach((n, i) => {
      const angle = -Math.PI / 2 + (i / layer.nums.length) * Math.PI * 2 + li * 0.35
      const x = Math.cos(angle) * layer.r
      const z = Math.sin(angle) * layer.r
      addBall(parent, x, z, n, {
        color: THEME.vermillionDim,
        emissive: THEME.vermillion,
        emissiveIntensity: 0.35,
        labelColor: RED_LABEL,
        r: 0.26,
        labelScale: 0.34,
        roughness: 0.55,
      })
      addHalo(parent, x, z, THEME.vermillion, 0.38, 0.3)
    })
    addFlatLabel(parent, layer.name, -4.95, (li - 1) * 1.5, {
      color: '#9492a0',
      size: 36,
    })
  })

  // 中心：分层点杀
  addBall(parent, 0, 0, 0, {
    label: '分层点杀',
    color: THEME.gold,
    emissive: THEME.gold,
    emissiveIntensity: 0.75,
    labelColor: GOLD_LABEL,
    r: 0.46,
    labelScale: 0.5,
  })
  addHalo(parent, 0, 0, THEME.gold, 0.75, 0.4)

  // 存活号（青玉）
  const survivors = [1, 8, 13, 19, 23, 30]
  survivors.forEach((n, i) => {
    const angle = (i / survivors.length) * Math.PI * 2
    const x = Math.cos(angle) * 1.25
    const z = Math.sin(angle) * 1.25
    addBall(parent, x, z, n, {
      color: THEME.jade,
      labelColor: JADE_LABEL,
      r: 0.22,
      labelScale: 0.3,
    })
  })

  addFlatLabel(parent, '区间层 + 冷热层 + 尾数层', 0, 5.0, { color: '#9492a0', size: 40 })
}

// ────────────────────────── 现有规则库：类别复用 / 简化示意 ──────────────────────────

/** 现有规则库通用简化图：平台 + 中心球 + 一圈示意号 */
function buildGenericExisting(parent: THREE.Group): void {
  addPlatform(parent, 5.2)
  addGlowRing(parent, 3.0, THEME.jadeDark, { width: 0.06, opacity: 0.45 })
  addBall(parent, 0, 0, 0, {
    label: '规',
    color: THEME.gold,
    emissive: THEME.gold,
    emissiveIntensity: 0.7,
    labelColor: GOLD_LABEL,
    r: 0.5,
  })
  addHalo(parent, 0, 0, THEME.gold, 0.85, 0.4)
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    addBall(parent, Math.cos(angle) * 3.0, Math.sin(angle) * 3.0, i + 1, {
      color: THEME.jade,
      labelColor: JADE_LABEL,
      r: 0.3,
    })
  }
  addFlatLabel(parent, '现有规则 · 通用示意', 0, 4.0, { color: '#9492a0', size: 40 })
}

/** 现有规则库按类别复用：图阵幻方 → builders.ts 的 11-17；其余 → 简化示意 */
export function existingCategoryBuilder(category: string): DiagramBuilder {
  if (category === '图阵幻方') return buildUlam
  return buildGenericExisting
}

// ────────────────────────── 路由 ──────────────────────────

const docBuilders: Record<string, DiagramBuilder> = {
  'head-tail-cross': buildHeadTailCross,
  'position-tail-overlay': buildPositionTailOverlay,
  'tail-remainder': buildTailRemainder,
  'seven-remainder': buildSevenRemainder,
  'substitute-ring': buildSubstituteRing,
  'five-row-seven-col': buildFiveRowSevenCol,
  'head-tail-sum-34': buildHeadTailSum34,
  'span-sum-cross': buildSpanSumCross,
  'nine-step-flow': buildNineStepFlow,
  'layer-point-kill': buildLayerPointKill,
}

/** 方法 → 3D 图构建器：existing 走类别图，doc 按 id 查表，未知 id 为空操作 */
export function methodBuilder(module: MethodModule): DiagramBuilder {
  if (module.source === 'existing') return existingCategoryBuilder(module.category)
  return docBuilders[module.id] ?? (() => {})
}
