import { describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generate } from '../generate-history-fallback.mjs'

function makeSsq(n: number, start = 26147) {
  return Array.from({ length: n }, (_, i) => {
    const issue = String(start - i)
    return { issue, red: [1, 2, 3, 4, 5, 6], blue: 7 }
  })
}

function makeDlt(n: number, start = 26147) {
  return Array.from({ length: n }, (_, i) => {
    const issue = String(start - i)
    return { issue, front: [1, 2, 3, 4, 5], back: [6, 12] }
  })
}

/** 从生成的 .ts 源码里提取某个数组常量并 JSON.parse */
function extractArray(src: string, name: string): any[] {
  const m = src.match(new RegExp(`${name}[^=]*=\\s*(\\[[\\s\\S]*?\\]);`))
  if (!m) throw new Error(`cannot extract ${name}`)
  return JSON.parse(m[1])
}

describe('generate-history-fallback generate()', () => {
  it('写最近 50 期、最新期号在数组头部', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ghf-test-'))
    const outFile = join(dir, 'historyFallback.ts')
    try {
      writeFileSync(join(dir, 'ssq.json'), JSON.stringify(makeSsq(60)))
      writeFileSync(join(dir, 'dlt.json'), JSON.stringify(makeDlt(60)))
      generate(dir, outFile)

      const src = readFileSync(outFile, 'utf8')
      const ssq = extractArray(src, 'SSQ_HISTORY_FALLBACK')
      const dlt = extractArray(src, 'DLT_HISTORY_FALLBACK')

      expect(ssq.length).toBe(50)
      expect(dlt.length).toBe(50)
      // 最新一期（26147）必须排在首位——回归用例：曾因兜底未同步导致 26147 不显示
      expect(ssq[0].issue).toBe('26147')
      expect(dlt[0].issue).toBe('26147')
      expect(dlt.some(x => x.issue === '26147')).toBe(true)
      expect(dlt[0].front).toEqual([1, 2, 3, 4, 5])
      expect(dlt[0].back).toEqual([6, 12])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('数据文件缺失时抛错且不写兜底文件', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ghf-test-'))
    const outFile = join(dir, 'historyFallback.ts')
    try {
      expect(() => generate(dir, outFile)).toThrow()
      expect(existsSync(outFile)).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('某彩种无合法行时抛错且不写兜底文件', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ghf-test-'))
    const outFile = join(dir, 'historyFallback.ts')
    try {
      writeFileSync(join(dir, 'ssq.json'), JSON.stringify(makeSsq(3)))
      writeFileSync(join(dir, 'dlt.json'), JSON.stringify([{ issue: '26147' }]))
      expect(() => generate(dir, outFile)).toThrow(/dlt/)
      expect(existsSync(outFile)).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('数据乱序时按期号降序重排，保证最新在头部', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ghf-test-'))
    const outFile = join(dir, 'historyFallback.ts')
    try {
      // 故意乱序：旧在前、新在后
      writeFileSync(join(dir, 'ssq.json'), JSON.stringify(makeSsq(3).reverse()))
      writeFileSync(join(dir, 'dlt.json'), JSON.stringify(makeDlt(3).reverse()))
      generate(dir, outFile)

      const src = readFileSync(outFile, 'utf8')
      const dlt = extractArray(src, 'DLT_HISTORY_FALLBACK')
      expect(dlt[0].issue).toBe('26147')
      expect(dlt[1].issue).toBe('26146')
      expect(dlt[2].issue).toBe('26145')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
