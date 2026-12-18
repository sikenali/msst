/**
 * 选号方法图阵 —— 各方法的 three.js 场景构建器
 *
 * 每个 buildXxx(parent) 将一组 Mesh/Sprite 挂到 parent(THREE.Group) 下。
 * 统一约定：布局铺在 XZ 平面（y=0），球体中心略高于平面，号码标签悬浮球顶。
 * 颜色与项目 JADE & INK 主题一致；质数/重点号用鎏金+自发光（配合 bloom 泛光）。
 */
import * as THREE from 'three'
import {
  THEME,
  PRIMES,
  PRIMES_INCL_ONE,
  qilinPos,
  YANGHUI_RINGS,
  YANGHUI_AXES,
  NINE_PALACES,
  LUOSHU_GRID,
  primeCompositeSpiral,
  ulamSpiral,
} from './theme'
import { makeTextSprite, pad2 } from './labels'

const FONT = '"Noto Sans SC", sans-serif'

// ────────────────────────── 基础辅助 ──────────────────────────

export interface BallOpts {
  r?: number
  color?: number
  emissive?: number
  emissiveIntensity?: number
  labelColor?: string
  label?: string
  labelScale?: number
  metalness?: number
  roughness?: number
}

/** 在 (x,z) 放一个球体 + 头顶号码标签 */
export function addBall(parent: THREE.Group, x: number, z: number, n: number, opts: BallOpts = {}): THREE.Mesh {
  const r = opts.r ?? 0.34
  const color = opts.color ?? THEME.jade
  const emissive = opts.emissive ?? 0x000000
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.25,
    roughness: opts.roughness ?? 0.35,
    emissive,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), mat)
  mesh.position.set(x, r, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)

  const text = opts.label ?? pad2(n)
  const label = makeTextSprite(text, {
    color: opts.labelColor ?? '#f2f0ec',
    size: 96,
    bold: emissive !== 0,
  })
  label.position.set(x, r * 2 + 0.4, z)
  label.scale.multiplyScalar(opts.labelScale ?? 0.6)
  parent.add(label)
  return mesh
}

/** 平面上的光斑（径向渐隐 ShaderMaterial，加色混合）—— 用于高亮号底部辉光 */
export function addHalo(parent: THREE.Group, x: number, z: number, color: number, radius = 0.55, opacity = 0.14): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 40)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity;
      void main(){
        float d = length(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, 0.02, z)
  parent.add(mesh)
  return mesh
}

/** 高斯光环（半径带发光的 ShaderMaterial 圆环）—— 幻圆/轴线用 */
export function addGlowRing(parent: THREE.Group, radius: number, color: number, opts: { width?: number; opacity?: number } = {}): THREE.Mesh {
  const width = opts.width ?? 0.12
  const opacity = opts.opacity ?? 0.55
  const size = radius + width * 2
  const geo = new THREE.CircleGeometry(size, 64)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uRadius: { value: radius / size },
      uWidth: { value: width / size },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uColor; uniform float uRadius; uniform float uWidth; uniform float uOpacity;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float a = exp(-pow((r - uRadius) / uWidth, 2.0)) * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.015
  parent.add(mesh)
  return mesh
}

/** 两点之间的细圆柱（轴线/连线，比 Line 更稳定可见） */
export function addBar(parent: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, color: number, thickness = 0.035, emissive = 0.25): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const geo = new THREE.CylinderGeometry(thickness, thickness, len, 10)
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.3,
    roughness: 0.5,
    emissive: color,
    emissiveIntensity: emissive,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  parent.add(mesh)
  return mesh
}

/** 平面上的文字说明（标题/轴名/和值） */
export function addFlatLabel(parent: THREE.Group, text: string, x: number, z: number, opts: { color?: string; size?: number; y?: number } = {}): THREE.Sprite {
  const s = makeTextSprite(text, { color: opts.color ?? '#9492a0', size: opts.size ?? 64, bold: true })
  s.position.set(x, opts.y ?? 0.5, z)
  s.scale.multiplyScalar(0.72)
  parent.add(s)
  return s
}

/** 底部平台 + 网格 + 中心基准 */
export function addPlatform(parent: THREE.Group, radius = 5.4): void {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color: THEME.surface, metalness: 0.1, roughness: 0.9 }),
  )
  disc.rotation.x = -Math.PI / 2
  disc.position.y = -0.02
  disc.receiveShadow = true
  parent.add(disc)

  const ringGeo = new THREE.RingGeometry(radius - 0.06, radius, 64)
  const rim = new THREE.Mesh(
    ringGeo,
    new THREE.MeshStandardMaterial({ color: THEME.gold, metalness: 0.6, roughness: 0.4, emissive: THEME.gold, emissiveIntensity: 0.25 }),
  )
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 0.001
  parent.add(rim)

  // 参考网格（用细圆柱绘制，避免 LineSegments 在部分渲染器下的线条伪影）
  const step = 1
  const half = Math.floor(radius)
  for (let i = -half; i <= half; i += step) {
    addBar(parent, new THREE.Vector3(i, 0.004, -radius), new THREE.Vector3(i, 0.004, radius), THEME.border, 0.012, 0)
    addBar(parent, new THREE.Vector3(-radius, 0.004, i), new THREE.Vector3(radius, 0.004, i), THEME.border, 0.012, 0)
  }
}

// ────────────────────────── 各方法构建器 ──────────────────────────

/** #11 质合数螺旋 —— 阿基米德三层螺旋，质数鎏金 / 合数青玉 */
export function buildPrimeComposite(parent: THREE.Group): void {
  addPlatform(parent, 5.9)
  const pts = primeCompositeSpiral()
  const curvePts: THREE.Vector3[] = []
  for (const p of pts) {
    const x = Math.cos(p.angle) * p.radius
    const z = Math.sin(p.angle) * p.radius
    curvePts.push(new THREE.Vector3(x, 0.06, z))
    const isPrime = p.isPrime
    addBall(parent, x, z, p.n, {
      color: isPrime ? THEME.gold : THEME.jade,
      emissive: isPrime ? THEME.gold : 0x000000,
      emissiveIntensity: isPrime ? 0.55 : 0,
      labelColor: isPrime ? '#e6c979' : '#8fd6b6',
      r: isPrime ? 0.38 : 0.32,
    })
    if (isPrime) addHalo(parent, x, z, THEME.gold, 0.5, 0.28)
  }
  // 螺旋引导线
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(curvePts),
    new THREE.LineBasicMaterial({ color: THEME.goldDim, transparent: true, opacity: 0.5 }),
  )
  parent.add(line)
  // 层圈边界环（01-09 / 10-22 / 23-33 的分界半径）
  addGlowRing(parent, 2.5, THEME.jadeDark, { width: 0.05, opacity: 0.5 })
  addGlowRing(parent, 4.1, THEME.jadeDark, { width: 0.05, opacity: 0.5 })
}

/** #12 乌拉姆螺旋 —— 1-33 方阵螺旋，11 个质数鎏金高亮 */
export function buildUlam(parent: THREE.Group): void {
  const pts = ulamSpiral(33)
  const cell = 1.16
  // 网格范围 x:-2..3, y:-2..3
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const w = (maxX - minX + 1) * cell
  const h = (maxY - minY + 1) * cell
  addPlatform(parent, Math.max(w, h) * 0.62)

  // 网格底板
  for (let gx = 0; gx <= maxX - minX + 1; gx++) {
    const x = (minX - 0.5 + gx) * cell
    addBar(parent, new THREE.Vector3(x, 0.02, (minY - 0.5) * cell), new THREE.Vector3(x, 0.02, (maxY + 0.5) * cell), THEME.border, 0.02, 0)
  }
  for (let gy = 0; gy <= maxY - minY + 1; gy++) {
    const z = (minY - 0.5 + gy) * cell
    addBar(parent, new THREE.Vector3((minX - 0.5) * cell, 0.02, z), new THREE.Vector3((maxX + 0.5) * cell, 0.02, z), THEME.border, 0.02, 0)
  }

  for (const p of pts) {
    const x = (p.x - (minX + maxX) / 2) * cell
    const z = (p.y - (minY + maxY) / 2) * cell
    const isPrime = (PRIMES as readonly number[]).includes(p.n)
    addBall(parent, x, z, p.n, {
      color: isPrime ? THEME.gold : THEME.surface,
      emissive: isPrime ? THEME.gold : 0x000000,
      emissiveIntensity: isPrime ? 0.65 : 0,
      labelColor: isPrime ? '#e6c979' : '#9492a0',
      r: isPrime ? 0.4 : 0.3,
      metalness: isPrime ? 0.3 : 0.1,
      roughness: isPrime ? 0.3 : 0.6,
    })
    if (isPrime) addHalo(parent, x, z, THEME.gold, 0.52, 0.3)
  }
  // 对角引导（质数斜线聚集）
  const d1a = new THREE.Vector3((minX - 0.5) * cell, 0.03, (minY - 0.5) * cell)
  const d1b = new THREE.Vector3((maxX + 0.5) * cell, 0.03, (maxY + 0.5) * cell)
  const d2a = new THREE.Vector3((minX - 0.5) * cell, 0.03, (maxY + 0.5) * cell)
  const d2b = new THREE.Vector3((maxX + 0.5) * cell, 0.03, (minY - 0.5) * cell)
  addBar(parent, d1a, d1b, THEME.goldDim, 0.025, 0.3)
  addBar(parent, d2a, d2b, THEME.goldDim, 0.025, 0.3)
}

/** #13 麒麟四幻图 —— 4×4 幻阵（每行/列/对角 = 34），按位置类着色 */
export function buildQilin(parent: THREE.Group): void {
  const grid = [
    [4, 9, 5, 16],
    [14, 7, 11, 2],
    [15, 6, 10, 3],
    [1, 12, 8, 13],
  ]
  const cell = 1.3
  const span = 3 * cell
  addPlatform(parent, span * 0.78)

  // 网格
  for (let i = 0; i <= 4; i++) {
    const o = (i - 2) * cell
    addBar(parent, new THREE.Vector3(o, 0.02, -span / 2 - 0.3), new THREE.Vector3(o, 0.02, span / 2 + 0.3), THEME.border, 0.02, 0)
    addBar(parent, new THREE.Vector3(-span / 2 - 0.3, 0.02, o), new THREE.Vector3(span / 2 + 0.3, 0.02, o), THEME.border, 0.02, 0)
  }

  const posColor: Record<string, number> = {
    center: THEME.jade,
    edge: THEME.gold,
    corner: THEME.vermillion,
  }
  const posLabel: Record<string, string> = {
    center: '#8fd6b6',
    edge: '#e6c979',
    corner: '#f2a2a2',
  }

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const n = grid[row][col]
      const x = (col - 1.5) * cell
      const z = (row - 1.5) * cell
      const pos = qilinPos(row, col)
      const color = posColor[pos]
      addBall(parent, x, z, n, {
        color,
        emissive: pos === 'center' ? THEME.jade : pos === 'edge' ? THEME.gold : 0x000000,
        emissiveIntensity: pos === 'center' ? 0.6 : pos === 'edge' ? 0.35 : 0,
        labelColor: posLabel[pos],
        r: pos === 'center' ? 0.42 : 0.36,
      })
      if (pos === 'center') addHalo(parent, x, z, THEME.jade, 0.55, 0.3)
    }
  }

  // 行 / 列 / 对角和值线（34）
  const lineColor = THEME.goldDim
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * cell
    addBar(parent, new THREE.Vector3(-span / 2 - 0.55, 0.03, z), new THREE.Vector3(span / 2 + 0.55, 0.03, z), lineColor, 0.02, 0.2)
    addFlatLabel(parent, '34', span / 2 + 0.62, z, { color: '#8a7535', size: 48 })
    const x = (i - 1.5) * cell
    addBar(parent, new THREE.Vector3(x, 0.03, -span / 2 - 0.55), new THREE.Vector3(x, 0.03, span / 2 + 0.55), lineColor, 0.02, 0.2)
    addFlatLabel(parent, '34', x, span / 2 + 0.62, { color: '#8a7535', size: 48 })
  }
  // 两对角线
  addBar(parent, new THREE.Vector3(-span / 2 - 0.55, 0.03, -span / 2 - 0.55), new THREE.Vector3(span / 2 + 0.55, 0.03, span / 2 + 0.55), THEME.vermillionDim, 0.025, 0.25)
  addBar(parent, new THREE.Vector3(-span / 2 - 0.55, 0.03, span / 2 + 0.55), new THREE.Vector3(span / 2 + 0.55, 0.03, -span / 2 - 0.55), THEME.vermillionDim, 0.025, 0.25)
}

/** #14 4×4 矩阵选蓝 —— 顺序矩阵 + 位置类着色 + 最终 3 候选 */
export function buildMatrixBlue(parent: THREE.Group): void {
  const grid = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
  ]
  const finalCandidates = [6, 10, 14]
  const cell = 1.3
  const span = 3 * cell
  addPlatform(parent, span * 0.78)

  for (let i = 0; i <= 4; i++) {
    const o = (i - 2) * cell
    addBar(parent, new THREE.Vector3(o, 0.02, -span / 2 - 0.3), new THREE.Vector3(o, 0.02, span / 2 + 0.3), THEME.border, 0.02, 0)
    addBar(parent, new THREE.Vector3(-span / 2 - 0.3, 0.02, o), new THREE.Vector3(span / 2 + 0.3, 0.02, o), THEME.border, 0.02, 0)
  }

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const n = grid[row][col]
      const x = (col - 1.5) * cell
      const z = (row - 1.5) * cell
      const pos = qilinPos(row, col)
      const isFinal = finalCandidates.includes(n)
      let color: number = THEME.blue
      if (pos === 'center') color = THEME.jade
      else if (pos === 'corner') color = THEME.vermillion
      if (isFinal) color = THEME.gold
      addBall(parent, x, z, n, {
        color,
        emissive: isFinal ? THEME.gold : 0x000000,
        emissiveIntensity: isFinal ? 0.8 : 0,
        labelColor: isFinal ? '#e6c979' : pos === 'center' ? '#8fd6b6' : pos === 'corner' ? '#f2a2a2' : '#a8c4ec',
        r: isFinal ? 0.46 : 0.34,
      })
      if (isFinal) addHalo(parent, x, z, THEME.gold, 0.6, 0.5)
    }
  }
  // 最终候选光柱
  for (const n of finalCandidates) {
    const row = Math.floor((n - 1) / 4)
    const col = (n - 1) % 4
    const x = (col - 1.5) * cell
    const z = (row - 1.5) * cell
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.6, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: THEME.gold, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    beam.position.set(x, 0.9, z)
    parent.add(beam)
  }
}

/** #15 攒九图（杨辉幻圆）—— 中心 9，4 环 + 四轴，环/轴和值恒 138 */
export function buildYanghui(parent: THREE.Group): void {
  const rings = YANGHUI_RINGS
  const radii = [1.25, 2.05, 2.85, 3.65]
  const center = 9
  addPlatform(parent, 4.9)

  // 中心球
  addBall(parent, 0, 0, center, {
    color: THEME.gold,
    emissive: THEME.gold,
    emissiveIntensity: 0.8,
    labelColor: '#e6c979',
    r: 0.5,
  })
  addHalo(parent, 0, 0, THEME.gold, 0.8, 0.5)

  // 四环
  for (let ring = 0; ring < rings.length; ring++) {
    const r = radii[ring]
    addGlowRing(parent, r, THEME.jadeDark, { width: 0.06, opacity: 0.5 })
    for (let a = 0; a < 8; a++) {
      const angle = (a / 8) * Math.PI * 2
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      const n = rings[ring][a]
      const isPrime = (PRIMES as readonly number[]).includes(n)
      addBall(parent, x, z, n, {
        color: isPrime ? THEME.gold : THEME.jade,
        emissive: isPrime ? THEME.gold : 0x000000,
        emissiveIntensity: isPrime ? 0.55 : 0,
        labelColor: isPrime ? '#e6c979' : '#8fd6b6',
        r: 0.3,
      })
    }
  }

  // 四轴（直径）+ 轴名 + 和值 138
  for (let d = 0; d < 4; d++) {
    const angle = (d / 4) * Math.PI * 2
    const x = Math.cos(angle)
    const z = Math.sin(angle)
    addBar(parent, new THREE.Vector3(-x * 4.4, 0.03, -z * 4.4), new THREE.Vector3(x * 4.4, 0.03, z * 4.4), THEME.goldDim, 0.02, 0.2)
    // 轴线两端：轴名 + 和值（分开放置避免重叠）
    addFlatLabel(parent, '轴138', x * 4.55, z * 4.55, { color: '#8a7535', size: 40 })
    addFlatLabel(parent, YANGHUI_AXES[d], x * 4.55, z * 4.55 + 0.5, { color: '#5ddb92', size: 42 })
  }
}

/** #16 九宫归位 —— 洛书九宫，33 红分 9 宫，示例 6 红分散 */
export function buildNinePalaces(parent: THREE.Group): void {
  const cell = 2.0
  const ext = 1.5 * cell
  const example = [3, 7, 14, 19, 27, 32] // 落在宫 1,2,4,5,8,9
  addPlatform(parent, 4.6)

  // 九宫框（4 条竖 + 4 条横，围出 3×3）
  for (let i = 0; i <= 3; i++) {
    const o = (i - 1.5) * cell
    addBar(parent, new THREE.Vector3(o, 0.03, -ext), new THREE.Vector3(o, 0.03, ext), THEME.border, 0.03, 0)
    addBar(parent, new THREE.Vector3(-ext, 0.03, o), new THREE.Vector3(ext, 0.03, o), THEME.border, 0.03, 0)
  }

  for (const slot of LUOSHU_GRID) {
    const palace = slot.palace
    const def = NINE_PALACES[palace - 1]
    const cx = (slot.col - 1) * cell
    const cz = (slot.row - 1) * cell
    const nums: number[] = []
    for (let n = def.from; n <= def.to; n++) nums.push(n)

    // 宫位名（宫格上方，小字）
    addFlatLabel(parent, `${def.name}`, cx, cz - cell * 0.4, { color: '#7f8aa0', size: 40 })

    // 宫内号码（排成小行）
    const nCount = nums.length
    for (let i = 0; i < nCount; i++) {
      const n = nums[i]
      const x = cx + (i - (nCount - 1) / 2) * 0.44
      const z = cz + 0.12
      const hit = example.includes(n)
      addBall(parent, x, z, n, {
        color: hit ? THEME.gold : THEME.jade,
        emissive: hit ? THEME.gold : 0x000000,
        emissiveIntensity: hit ? 0.75 : 0,
        labelColor: hit ? '#e6c979' : '#8fd6b6',
        r: hit ? 0.24 : 0.2,
        labelScale: 0.3,
      })
      if (hit) addHalo(parent, x, z, THEME.gold, 0.3, 0.5)
    }
  }
}

/** #17 四种幻圆图 —— 中心 1/17/33/9 四张幻圆，示例对位码高亮 */
export function buildFourCircles(parent: THREE.Group): void {
  // 四个子图（中心，对位和值）
  const circles: { center: number; pairSum: number; rings: number[][]; note?: string }[] = [
    {
      center: 1,
      pairSum: 35,
      rings: [
        [2, 3, 4, 5, 33, 32, 31, 30],
        [6, 7, 8, 9, 29, 28, 27, 26],
        [10, 11, 12, 13, 25, 24, 23, 22],
        [14, 15, 16, 17, 21, 20, 19, 18],
      ],
    },
    {
      center: 17,
      pairSum: 34,
      rings: [
        [1, 2, 3, 4, 33, 32, 31, 30],
        [5, 6, 7, 8, 29, 28, 27, 26],
        [9, 10, 11, 12, 25, 24, 23, 22],
        [13, 14, 15, 16, 21, 20, 19, 18],
      ],
    },
    {
      center: 33,
      pairSum: 34,
      rings: [
        [2, 3, 4, 5, 32, 31, 30, 29],
        [6, 7, 8, 9, 28, 27, 26, 25],
        [10, 11, 12, 13, 24, 23, 22, 21],
        [14, 15, 16, 1, 20, 19, 18, 17],
      ],
      note: '1、17 为余数特例',
    },
    {
      center: 9,
      pairSum: 138,
      rings: YANGHUI_RINGS,
      note: '攒九图 · 环/轴 138',
    },
  ]

  addPlatform(parent, 6.6)
  const spacing = 6.4
  const radii = [0.7, 1.15, 1.6, 2.05]

  for (let c = 0; c < circles.length; c++) {
    const spec = circles[c]
    const ox = (c % 2 === 0 ? -1 : 1) * (spacing / 2)
    const oz = (c < 2 ? -1 : 1) * (spacing / 2)

    const sub = new THREE.Group()
    sub.position.set(ox, 0, oz)
    parent.add(sub)

    // 中心
    addBall(sub, 0, 0, spec.center, {
      color: THEME.gold,
      emissive: THEME.gold,
      emissiveIntensity: 0.8,
      labelColor: '#e6c979',
      r: 0.38,
    })
    addHalo(sub, 0, 0, THEME.gold, 0.62, 0.45)

    // 环
    for (let ring = 0; ring < spec.rings.length; ring++) {
      const r = radii[ring]
      addGlowRing(sub, r, THEME.jadeDark, { width: 0.04, opacity: 0.4 })
      for (let a = 0; a < 8; a++) {
        const angle = (a / 8) * Math.PI * 2
        const x = Math.cos(angle) * r
        const z = Math.sin(angle) * r
        const n = spec.rings[ring][a]
        const isPrime = (PRIMES as readonly number[]).includes(n)
        addBall(sub, x, z, n, {
          color: isPrime ? THEME.gold : THEME.jade,
          emissive: isPrime ? THEME.gold : 0x000000,
          emissiveIntensity: isPrime ? 0.45 : 0,
          labelColor: isPrime ? '#e6c979' : '#8fd6b6',
          r: 0.2,
          labelScale: 0.32,
        })
      }
    }

    // 示例对位线：环1 位置0 与其对位（位置4），两端球染朱砂
    const exR = radii[1]
    const a1 = 0
    const a2 = 4
    const p1 = new THREE.Vector3(Math.cos((a1 / 8) * Math.PI * 2) * exR, 0.05, Math.sin((a1 / 8) * Math.PI * 2) * exR)
    const p2 = new THREE.Vector3(Math.cos((a2 / 8) * Math.PI * 2) * exR, 0.05, Math.sin((a2 / 8) * Math.PI * 2) * exR)
    addBar(sub, p1, p2, THEME.vermillion, 0.028, 0.55)
    const n1 = spec.rings[1][a1]
    const n2 = spec.rings[1][a2]
    // 高亮对位两端
    addBall(sub, p1.x, p1.z, n1, { color: THEME.vermillion, emissive: THEME.vermillion, emissiveIntensity: 0.7, labelColor: '#f2a2a2', r: 0.26, labelScale: 0.36 })
    addBall(sub, p2.x, p2.z, n2, { color: THEME.vermillion, emissive: THEME.vermillion, emissiveIntensity: 0.7, labelColor: '#f2a2a2', r: 0.26, labelScale: 0.36 })

    // 标题（子圆上方）
    addFlatLabel(sub, `中心 ${spec.center}`, 0, -radii[3] - 0.6, { color: '#e8e6e3', size: 52 })
    addFlatLabel(sub, `对位和 ${spec.pairSum}${spec.note ? ' · ' + spec.note : ''}`, 0, -radii[3] - 1.2, { color: '#9492a0', size: 38 })
  }
}

// ────────────────────────── 螺旋类方法（#23 黄金分割 / #25 斐波那契） ──────────────────────────

/** 沿曲线点列铺设管体（螺旋/弧线用，比 Line 更稳定可见） */
export function addCurve(parent: THREE.Group, pts: THREE.Vector3[], color: number, opts: { radius?: number; emissive?: number } = {}): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts)
  const geo = new THREE.TubeGeometry(curve, Math.min(Math.max(pts.length, 16), 480), opts.radius ?? 0.05, 10, false)
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.35,
    roughness: 0.4,
    emissive: color,
    emissiveIntensity: opts.emissive ?? 0.45,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

/** #23 0.618 黄金分割选号法 —— 黄金对数螺线，按 0.382/0.618 切红球三区 */
export function buildGoldenSpiral(parent: THREE.Group): void {
  addPlatform(parent, 5.3)
  const PHI = 1.618
  const b = Math.log(PHI) / (Math.PI / 2) // ≈0.30635
  const T = Math.PI * 4 // 2 圈
  const rMax = 4.7
  const a = rMax / Math.exp(b * T)
  const N = 520
  const raw: THREE.Vector3[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * T
    const r = a * Math.exp(b * t)
    raw.push(new THREE.Vector3(Math.cos(t) * r, 0.02, Math.sin(t) * r))
  }

  // 弧长归一化，按 0.382 / 0.618 切三段
  const cum = [0]
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + raw[i].distanceTo(raw[i - 1]))
  const total = cum[cum.length - 1]
  const idxAt = (f: number) => { let i = 0; while (i < cum.length - 1 && cum[i] < total * f) i++; return i }
  const c1 = idxAt(0.382)
  const c2 = idxAt(0.618)
  const seg = (i0: number, i1: number, color: number) => addCurve(parent, raw.slice(i0, i1 + 1), color, { radius: 0.055, emissive: 0.5 })
  seg(0, c1, THEME.jade)          // 一区 01-12
  seg(c1, c2, THEME.gold)         // 二区 13-20
  seg(c2, raw.length - 1, THEME.vermillion) // 三区 21-33

  // 黄金分割点标记
  addBall(parent, raw[c1].x, raw[c1].z, 0, { label: '0.382', color: THEME.gold, emissive: THEME.gold, emissiveIntensity: 0.7, labelColor: '#e6c979', r: 0.26, labelScale: 0.42 })
  addBall(parent, raw[c2].x, raw[c2].z, 0, { label: '0.618', color: THEME.gold, emissive: THEME.gold, emissiveIntensity: 0.7, labelColor: '#e6c979', r: 0.26, labelScale: 0.42 })

  // 三区说明
  addFlatLabel(parent, '一区 01-12（≈36%）', 0, 3.35, { color: '#5ddb92', size: 44 })
  addFlatLabel(parent, '二区 13-20（≈24%）', 0, 3.9, { color: '#e6c979', size: 44 })
  addFlatLabel(parent, '三区 21-33（≈40%）', 0, 4.45, { color: '#f2a2a2', size: 44 })
  addFlatLabel(parent, 'φ ≈ 1.618 · 33×0.618 ≈ 20 · 33×0.382 ≈ 13', 0, -4.5, { color: '#9492a0', size: 38 })
}

/** #25 斐波那契数列选号法 —— 斐波那契四分之一圆弧螺旋（2/3/5/8/13/21/34） */
export function buildFibonacci(parent: THREE.Group): void {
  addPlatform(parent, 5.3)
  const sizes = [2, 3, 5, 8, 13, 21, 34]
  // 各弧中心与起始角（度），手工推导保证首尾相切连续
  const centers: [number, number][] = [[0, 0], [0, -1], [2, -1], [2, 2], [-3, 2], [-3, -6], [10, -6]]
  const starts = [0, 90, 180, 270, 360, 450, 540]

  const all: THREE.Vector3[] = []
  const junctions: { p: THREE.Vector3; k: number }[] = []
  const rawArcs: THREE.Vector3[][] = []
  for (let k = 0; k < sizes.length; k++) {
    const r = sizes[k]
    const [cx, cz] = centers[k]
    const a0 = (starts[k] * Math.PI) / 180
    const pts: THREE.Vector3[] = []
    for (let s = 0; s <= 26; s++) {
      const a = a0 + (s / 26) * (Math.PI / 2)
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0.02, cz + Math.sin(a) * r))
    }
    rawArcs.push(pts)
    all.push(...pts)
    junctions.push({ p: pts[pts.length - 1].clone(), k })
  }

  // 居中 + 缩放到平台内
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const p of all) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z) }
  const cx0 = (minX + maxX) / 2, cz0 = (minZ + maxZ) / 2
  const span = Math.max(maxX - minX, maxZ - minZ)
  const scale = 9.0 / span
  const T = (p: THREE.Vector3) => new THREE.Vector3((p.x - cx0) * scale, 0.02, (p.z - cz0) * scale)

  const zoneColor = (k: number) => (k < 3 ? THEME.jade : k < 5 ? THEME.gold : THEME.vermillion)
  for (let k = 0; k < rawArcs.length; k++) {
    addCurve(parent, rawArcs[k].map(T), zoneColor(k), { radius: 0.05, emissive: 0.45 })
  }

  // 斐波那契数球（大小随值递增）
  for (let k = 0; k < sizes.length; k++) {
    const p = T(junctions[k].p)
    const v = sizes[k]
    addBall(parent, p.x, p.z, v, {
      color: zoneColor(k),
      emissive: zoneColor(k),
      emissiveIntensity: 0.6,
      labelColor: '#e8e6e3',
      r: 0.13 + v * 0.012,
      labelScale: 0.4,
    })
  }

  addFlatLabel(parent, '斐波那契 2·3·5·8·13·21·34 · 球径 ∝ 数值', 0, -4.7, { color: '#9492a0', size: 38 })
}

// ────────────────────────── 剩余图阵（#6 五行七列 / #7 首尾和 34 / #18 龙头遗传） ──────────────────────────

/** #6 五行七列图（大乐透前区）—— 35 号按五行分 5 行，7 列对应除 7 余数 */
export function buildWuxingQilie(parent: THREE.Group): void {
  // 五行行：水 01-07、火 08-14、木 15-21、金 22-28、土 29-35
  const rows: { name: string; from: number; color: number; label: string }[] = [
    { name: '水', from: 1, color: THEME.blue, label: '#a8c4ec' },
    { name: '火', from: 8, color: THEME.vermillion, label: '#f2a2a2' },
    { name: '木', from: 15, color: THEME.jade, label: '#8fd6b6' },
    { name: '金', from: 22, color: THEME.gold, label: '#e6c979' },
    { name: '土', from: 29, color: 0xc9a84c, label: '#e6c979' },
  ]
  // 示例：土行（29-35）连续 3 期哑火 → 空行断龙整行杀；热列摘冷号
  const killedRow = 4 // 土行整行杀（空行断龙）
  const coldPicks = [11, 25, 32] // 热列遗漏最长的冷号摘出
  const cell = 1.05
  const span = 6 * cell
  const rowGap = 1.15
  addPlatform(parent, 5.0)

  // 网格（5 行 7 列）
  for (let c = 0; c <= 7; c++) {
    const x = (c - 3.5) * cell
    addBar(parent, new THREE.Vector3(x, 0.02, -span / 2 - 0.55), new THREE.Vector3(x, 0.02, span / 2 + 0.55), THEME.border, 0.02, 0)
  }
  for (let r = 0; r <= 5; r++) {
    const z = (r - 2.5) * rowGap
    addBar(parent, new THREE.Vector3(-span / 2 - 0.55, 0.02, z), new THREE.Vector3(span / 2 + 0.55, 0.02, z), THEME.border, 0.02, 0)
  }

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    const z = (r - 2) * rowGap
    // 行名 + 行标签（行首左侧，避开首列球）
    addFlatLabel(parent, `${row.name}`, -span / 2 - 1.15, z - 0.3, { color: row.label, size: 44 })
    addFlatLabel(parent, `${String(row.from).padStart(2, '0')}-${String(row.from + 6).padStart(2, '0')}`, -span / 2 - 1.15, z + 0.25, { color: '#7f8aa0', size: 30 })
    for (let c = 0; c < 7; c++) {
      const n = row.from + c
      const x = (c - 3) * cell
      const killed = r === killedRow
      const cold = coldPicks.includes(n)
      addBall(parent, x, z, n, {
        color: killed ? THEME.surface : cold ? THEME.gold : row.color,
        emissive: cold ? THEME.gold : 0x000000,
        emissiveIntensity: cold ? 0.7 : 0,
        labelColor: killed ? '#5c5a6a' : cold ? '#e6c979' : row.label,
        r: cold ? 0.4 : 0.3,
        metalness: killed ? 0.1 : 0.25,
      })
      if (cold) addHalo(parent, x, z, THEME.gold, 0.5, 0.4)
    }
    // 整行杀标记线
    if (r === killedRow) {
      addBar(parent, new THREE.Vector3(-span / 2 - 0.8, 0.03, z), new THREE.Vector3(span / 2 + 0.8, 0.03, z), THEME.vermillionDim, 0.03, 0.4)
    }
  }

  // 列标签（除 7 余数）
  for (let c = 0; c < 7; c++) {
    const x = (c - 3) * cell
    addFlatLabel(parent, `余${c + 1}`, x, span / 2 + 0.8, { color: '#7f8aa0', size: 36 })
  }

  addFlatLabel(parent, '空行断龙：土行连 3 期哑火 → 整行杀 · 热列摘冷号（鎏金）', 0, -4.5, { color: '#9492a0', size: 36 })
}

/** #7 首尾和 34（中轴线法）—— 红球 01-33 以 17 为对称轴，01+33=…=16+18=34 */
export function buildAxis34(parent: THREE.Group): void {
  addPlatform(parent, 7.0)
  // 配对：1↔33 … 16↔18，中间 17 为轴心
  const pairs: [number, number][] = []
  for (let i = 1; i <= 16; i++) pairs.push([i, 34 - i])

  // 以轴为中线，左右排两列；行距加大避免垂直堆叠
  const colGap = 1.55
  const rowGap = 0.92
  const rows = pairs.length
  const midZ = (rows - 1) / 2 * rowGap

  // 示例：预判龙头 06 → 凤尾观察 28（34-06），中间 4 红在 06-28 间
  const exampleHead = 6
  const exampleTail = 28
  const exampleMids = [11, 16, 22, 27]

  // 中央对称轴线（17 为轴心）
  addBar(parent, new THREE.Vector3(0, 0.02, -midZ - 1.1), new THREE.Vector3(0, 0.02, midZ + 1.1), THEME.gold, 0.03, 0.4)
  addFlatLabel(parent, '对称轴 17', 0, midZ + 1.4, { color: '#e6c979', size: 42 })

  for (let i = 0; i < rows; i++) {
    const [low, high] = pairs[i]
    const z = midZ - i * rowGap
    // 低号（左侧）
    const isHead = low === exampleHead
    const isTail = high === exampleTail
    const isMidL = exampleMids.includes(low)
    const isMidH = exampleMids.includes(high)
    addBall(parent, -colGap, z, low, {
      color: isHead ? THEME.vermillion : isMidL ? THEME.jade : THEME.surface,
      emissive: isHead ? THEME.vermillion : isMidL ? THEME.jade : 0x000000,
      emissiveIntensity: isHead ? 0.8 : isMidL ? 0.5 : 0,
      labelColor: isHead ? '#f2a2a2' : isMidL ? '#8fd6b6' : '#9492a0',
      r: isHead ? 0.42 : isMidL ? 0.36 : 0.28,
    })
    // 高号（右侧）
    addBall(parent, colGap, z, high, {
      color: isTail ? THEME.vermillion : isMidH ? THEME.jade : THEME.surface,
      emissive: isTail ? THEME.vermillion : isMidH ? THEME.jade : 0x000000,
      emissiveIntensity: isTail ? 0.8 : isMidH ? 0.5 : 0,
      labelColor: isTail ? '#f2a2a2' : isMidH ? '#8fd6b6' : '#9492a0',
      r: isTail ? 0.42 : isMidH ? 0.36 : 0.28,
    })
    // 配对和值线（两端）
    addBar(parent, new THREE.Vector3(-colGap, 0.025, z), new THREE.Vector3(colGap, 0.025, z), THEME.border, 0.012, 0)
  }

  // 示例连线：龙头 06 → 凤尾 28
  const headRow = 6 - 1
  const tailRow = 28 - 1
  const headZ = midZ - headRow * rowGap
  const tailZ = midZ - tailRow * rowGap
  addCurve(parent, [
    new THREE.Vector3(-colGap, 0.04, headZ),
    new THREE.Vector3(0, 0.04, (headZ + tailZ) / 2),
    new THREE.Vector3(colGap, 0.04, tailZ),
  ], THEME.gold, { radius: 0.045, emissive: 0.6 })

  addFlatLabel(parent, '示例：龙头 06 → 凤尾 34-06=28 · 中间 11/16/22/27', 0, -6.2, { color: '#9492a0', size: 36 })
}

/** #18 龙头遗传图（走势惯性统计）—— 近 50 期龙头区间传承规律 */
export function buildDragonInheritance(parent: THREE.Group): void {
  addPlatform(parent, 5.6)
  // 三区间：极小区 01-03、中小区 04-07、偏大区 08-11（80%+ 龙头落在 01-09）
  const zones: { name: string; nums: number[]; color: number; label: string; rule: string }[] = [
    { name: '极小区', nums: [1, 2, 3], color: THEME.jade, label: '#8fd6b6', rule: '下期约 78% 仍落 01-05' },
    { name: '中小区', nums: [4, 5, 6, 7], color: THEME.gold, label: '#e6c979', rule: '下期在上期 ±1~2 内波动' },
    { name: '偏大区', nums: [8, 9, 10, 11], color: THEME.vermillion, label: '#f2a2a2', rule: '下期大概率回落小号' },
  ]
  // 示例：上期龙头 06（中小区）→ 下期重点 04-08（盯 05/06/07）
  const lastHead = 6
  const nextFocus = [4, 5, 6, 7, 8]
  const cell = 1.2
  const x0 = -(2) * cell

  // 每区间一行
  const rowGap = 1.7
  for (let z = 0; z < zones.length; z++) {
    const zone = zones[z]
    const rowZ = (z - 1) * rowGap
    // 区间名 + 规则（行首左侧，避开球）
    addFlatLabel(parent, `${zone.name}`, x0 - 1.0, rowZ, { color: zone.label, size: 40 })
    addFlatLabel(parent, zone.rule, x0 - 1.0, rowZ + 0.55, { color: '#7f8aa0', size: 30 })
    for (let i = 0; i < zone.nums.length; i++) {
      const n = zone.nums[i]
      const x = x0 + i * cell
      const isLast = n === lastHead
      const isNext = nextFocus.includes(n)
      addBall(parent, x, rowZ, n, {
        color: isLast ? THEME.vermillion : isNext ? zone.color : THEME.surface,
        emissive: isLast ? THEME.vermillion : isNext ? zone.color : 0x000000,
        emissiveIntensity: isLast ? 0.85 : isNext ? 0.6 : 0,
        labelColor: isLast ? '#f2a2a2' : isNext ? zone.label : '#9492a0',
        r: isLast ? 0.46 : isNext ? 0.38 : 0.3,
      })
      if (isLast || isNext) addHalo(parent, x, rowZ, isLast ? THEME.vermillion : zone.color, 0.55, 0.4)
    }
  }

  // 传承箭头：上期龙头 06（中小区）→ 下期重点 04-08（区间箭头）
  const fromX = x0 + (lastHead - 4) * cell // 06 在全区第 3 位（nums 4..7 里）
  const toX = x0 + (5 - 4) * cell // 指向 05
  addCurve(parent, [
    new THREE.Vector3(fromX, 0.05, rowGap * 0.5),
    new THREE.Vector3(toX, 0.05, -rowGap * 0.5),
  ], THEME.gold, { radius: 0.045, emissive: 0.6 })

  addFlatLabel(parent, '示例：上期龙头 06（中小区）→ 下期重点 04-08 · 盯 05/06/07', 0, -4.7, { color: '#9492a0', size: 38 })
}
