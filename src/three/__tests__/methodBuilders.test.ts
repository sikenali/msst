import { describe, it, expect, beforeAll } from 'vitest'
import * as THREE from 'three'
import { methodBuilder, existingCategoryBuilder } from '../methodBuilders'
import { methodPanelMethods } from '@/rules/methodPanel'

// jsdom 默认没有 canvas 2d 上下文（未安装 canvas 包），标签精灵会取到 null。
// 这里提供最小 stub，让构建器逻辑本身可以被冒烟测试。
beforeAll(() => {
  const proto = window.HTMLCanvasElement.prototype as unknown as {
    getContext: (id: string) => unknown
  }
  proto.getContext = () => ({
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillStyle: '',
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillRect: () => {},
    fillText: () => {},
  })
})

describe('method builders smoke', () => {
  it('builds every registered method into a THREE.Group without throwing', () => {
    for (const m of methodPanelMethods) {
      const g = new THREE.Group()
      expect(() => methodBuilder(m)(g)).not.toThrow()
      expect(g.children.length).toBeGreaterThan(0)
    }
  })

  it('produces finite coordinates for every method', () => {
    for (const m of methodPanelMethods) {
      const g = new THREE.Group()
      methodBuilder(m)(g)
      let finite = true
      g.traverse(o => {
        const { x, y, z } = o.position
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) finite = false
      })
      expect(finite).toBe(true)
    }
  })

  it('adds geometry for doc methods and existing categories', () => {
    const doc = methodPanelMethods.find(m => m.source === 'doc')!
    const docGroup = new THREE.Group()
    methodBuilder(doc)(docGroup)
    expect(docGroup.children.length).toBeGreaterThan(0)

    for (const category of ['图阵幻方', '现有规则', '未知类别']) {
      const g = new THREE.Group()
      expect(() => existingCategoryBuilder(category)(g)).not.toThrow()
      expect(g.children.length).toBeGreaterThan(0)
    }
  })

  it('returns a no-op builder for an unknown doc id', () => {
    const g = new THREE.Group()
    const fake = { ...methodPanelMethods[0], id: 'not-a-real-method', source: 'doc' as const }
    methodBuilder(fake)(g)
    expect(g.children.length).toBe(0)
  })
})
