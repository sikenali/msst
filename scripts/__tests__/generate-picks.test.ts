import { describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generate } from '../generate-picks'

const ssq5 = Array.from({ length: 5 }, (_, i) => ({
  issue: `26${144 - i}`,
  red: [3, 8, 15, 21, 27, 30],
  blue: 8,
}))
const dlt5 = Array.from({ length: 5 }, (_, i) => ({
  issue: `26${144 - i}`,
  front: [11, 23, 24, 26, 31],
  back: [6, 12],
}))

describe('generate()', () => {
  it('rejects when history has fewer than 10 rows and does not write picks.json', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'generate-picks-test-'))
    try {
      writeFileSync(join(dir, 'ssq.json'), JSON.stringify(ssq5))
      writeFileSync(join(dir, 'dlt.json'), JSON.stringify(dlt5))
      await expect(generate(dir)).rejects.toThrow(/10/)
      expect(existsSync(join(dir, 'picks.json'))).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
