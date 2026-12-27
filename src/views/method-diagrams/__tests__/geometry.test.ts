import { describe, it, expect } from 'vitest'
import {
  DIAGRAM_IDS,
  magicSquare4x4,
  pairSum34,
  ulamSpiral,
  wuxingGrid,
  fibonacciArcs,
  primeCompositeSpiral,
  matrixBlue4x4,
  yanghui,
  ninePalaces,
  fourCircles,
  goldenSpiral,
  dragonInheritance,
} from '../geometry'

describe('图阵几何', () => {
  it('magicSquare4x4 每行/列/对角和=34', () => {
    const m = magicSquare4x4()
    expect(m.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
    for (const row of m) expect(row.reduce((a, b) => a + b, 0)).toBe(34)
    for (let c = 0; c < 4; c++) expect(m.reduce((s, r) => s + r[c], 0)).toBe(34)
    expect(m[0][0] + m[1][1] + m[2][2] + m[3][3]).toBe(34)
    expect(m[0][3] + m[1][2] + m[2][1] + m[3][0]).toBe(34)
  })

  it('pairSum34 每对和=34，共 16 对 + 中心 17', () => {
    const p = pairSum34()
    expect(p).toHaveLength(16)
    expect(p.every((x) => x.a + x.b === 34)).toBe(true)
    // 16 对覆盖 01-16 / 18-33，17 为轴心，不落在任何对里
    const nums = p.flatMap((x) => [x.a, x.b]).sort((a, b) => a - b)
    expect(nums).toEqual([...Array.from({ length: 16 }, (_, i) => i + 1), ...Array.from({ length: 16 }, (_, i) => i + 18)])
  })

  it('ulamSpiral 1-33 唯一、质数 11 个', () => {
    const u = ulamSpiral()
    expect(u).toHaveLength(33)
    expect(new Set(u.map((x) => x.num)).size).toBe(33)
    expect(u.filter((x) => x.isPrime)).toHaveLength(11)
    // 01 在标准质数定义下不算质数
    expect(u.find((x) => x.num === 1)?.isPrime).toBe(false)
  })

  it('wuxingGrid 35 格五行各 7', () => {
    const g = wuxingGrid()
    expect(g).toHaveLength(35)
    for (const el of ['水', '火', '木', '金', '土']) expect(g.filter((x) => x.element === el)).toHaveLength(7)
    // 行对应五行，列对应除 7 余数：每行 7 个连续号
    expect(g.filter((x) => x.element === '水').map((x) => x.num).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(g.filter((x) => x.element === '土').map((x) => x.num).sort((a, b) => a - b)).toEqual([29, 30, 31, 32, 33, 34, 35])
  })

  it('primeCompositeSpiral 33 格、质 12 个', () => {
    const s = primeCompositeSpiral()
    expect(s).toHaveLength(33)
    expect(s.filter((x) => x.kind === 'prime')).toHaveLength(12)
    // 内层 01-09 / 中层 10-22 / 外层 23-33
    expect(s.filter((x) => x.layer === 1).map((x) => x.num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(s.filter((x) => x.layer === 2)).toHaveLength(13)
    expect(s.filter((x) => x.layer === 3)).toHaveLength(11)
    // 01 计入质数
    expect(s.find((x) => x.num === 1)?.kind).toBe('prime')
  })

  it('fibonacciArcs 7 段、半径递增', () => {
    const f = fibonacciArcs()
    expect(f).toHaveLength(7)
    expect(f.map((x) => x.r)).toEqual([2, 3, 5, 8, 13, 21, 34])
    expect(f.map((x) => x.n)).toEqual([2, 3, 5, 8, 13, 21, 34])
  })

  it('DIAGRAM_IDS 12 个且顺序与方法页一致', () => {
    expect(DIAGRAM_IDS).toEqual(['11', '12', '13', '14', '15', '16', '17', '23', '25', '6', '7', '18'])
  })

  it('matrixBlue4x4 为 1-16 顺序网格', () => {
    const m = matrixBlue4x4()
    expect(m).toHaveLength(4)
    expect(m.flat()).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
  })

  it('yanghui 中心 9，四环 + 四轴和值恒 138', () => {
    const y = yanghui()
    expect(y.center).toBe(9)
    expect(y.rings).toHaveLength(4)
    for (const ring of y.rings) {
      expect(ring).toHaveLength(8)
      expect(ring.reduce((a, b) => a + b, 0)).toBe(138)
    }
    expect(y.axes).toHaveLength(4)
    for (const axis of y.axes) {
      expect(axis).toHaveLength(8)
      expect(axis.reduce((a, b) => a + b, 0)).toBe(138)
    }
    // 环 + 中心覆盖 1-33
    const nums = y.rings.flat().concat(y.center).sort((a, b) => a - b)
    expect(nums).toEqual(Array.from({ length: 33 }, (_, i) => i + 1))
  })

  it('ninePalaces 九宫、号码覆盖 1-33、洛书方位', () => {
    const p = ninePalaces()
    expect(p).toHaveLength(9)
    expect(p.flatMap((x) => x.nums).sort((a, b) => a - b)).toEqual(Array.from({ length: 33 }, (_, i) => i + 1))
    // 五宫居中，一宫居下中（戴九履一）
    expect(p.find((x) => x.palace === 5)).toMatchObject({ x: 200, y: 200 })
    expect(p.find((x) => x.palace === 9)).toMatchObject({ x: 200, y: 90 })
    expect(p.find((x) => x.palace === 1)).toMatchObject({ x: 200, y: 310 })
  })

  it('fourCircles 四张幻圆，中心 1/17/33/9，前两张对位和 35/34', () => {
    const c = fourCircles()
    expect(c).toHaveLength(4)
    expect(c.map((x) => x.center)).toEqual([1, 17, 33, 9])
    for (const circle of c) {
      expect(circle.rings).toHaveLength(4)
      for (const ring of circle.rings) expect(ring).toHaveLength(8)
      // 每环 4 组对位（隔圆心）
      expect(circle.opposite).toHaveLength(16)
    }
    for (const circle of c.slice(0, 2)) {
      const expected = circle.center === 1 ? 35 : 34
      expect(circle.opposite.every(([a, b]) => a + b === expected)).toBe(true)
    }
  })

  it('goldenSpiral 三区 + 螺线点集', () => {
    const g = goldenSpiral()
    expect(g.zones).toHaveLength(3)
    expect(g.zones.map((z) => z.label)).toEqual(['一区 01-12', '二区 13-20', '三区 21-33'])
    expect(g.points.length).toBeGreaterThan(30)
    expect(g.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
  })

  it('dragonInheritance 三区间 + 传承箭头', () => {
    const d = dragonInheritance()
    expect(d).toHaveLength(3)
    expect(d.map((x) => x.zone)).toEqual(['极小区', '中小区', '偏大区'])
    expect(d.map((x) => x.nums)).toEqual([[1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])
    expect(d.every((x) => x.arrows.length > 0)).toBe(true)
  })
})
