import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import axios from 'axios'
import handler from '../lottery'

const manifest = { updatedAt: '2026-12-17T09:51:56.264Z', ssqCount: 2, dltCount: 2 }
const ssqData = [
  { issue: '26144', red: [10, 13, 27, 30, 31, 32], blue: 8 },
  { issue: '26143', red: [7, 15, 17, 23, 28, 31], blue: 5 },
]
const dltData = [
  { issue: '26144', front: [3, 11, 23, 24, 31], back: [6, 12] },
  { issue: '26143', front: [1, 8, 19, 25, 33], back: [3, 10] },
]
const picks = {
  date: '2026-12-18',
  generatedAt: '2026-12-18 03:08:45',
  ssq: { sets: Array.from({ length: 5 }, (_, i) => ({ red: [2, 4, 9, 11, 14, 24], blue: i + 1 })) },
  dlt: { sets: Array.from({ length: 5 }, (_, i) => ({ front: [3, 11, 23, 24, 31], back: [i + 1, 12] })) },
}

interface FakeRes {
  statusCode: number
  headers?: Record<string, string>
  bodies: unknown[]
  setHeader(key: string, value: string): void
  status(code: number): FakeRes
  json(body: unknown): FakeRes
  end(): FakeRes
}

function makeRes(): FakeRes {
  return {
    statusCode: 0,
    bodies: [],
    setHeader(key, value) {
      this.headers = this.headers || {}
      this.headers[key] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.bodies.push(body)
      return this
    },
    end() {
      return this
    },
  }
}

function makeReq(type: string) {
  return { method: 'GET', query: { type } } as any
}

function tempDir(withPicks: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'lottery-api-test-'))
  mkdirSync(join(dir, 'data'))
  writeFileSync(join(dir, 'data', 'ssq.json'), JSON.stringify(ssqData))
  writeFileSync(join(dir, 'data', 'dlt.json'), JSON.stringify(dltData))
  writeFileSync(join(dir, 'data', 'manifest.json'), JSON.stringify(manifest))
  if (withPicks) writeFileSync(join(dir, 'data', 'picks.json'), JSON.stringify(picks))
  return dir
}

describe('GET /api/lottery?type=ssq (file-first)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('serves data/ssq.json when present, with servedFrom=file', async () => {
    const dir = tempDir(true)
    try {
      vi.spyOn(process, 'cwd').mockReturnValue(dir)
      const res = makeRes()
      await handler(makeReq('ssq'), res as any)
      const body = res.bodies[0] as any
      expect(res.statusCode).toBe(200)
      expect(body.success).toBe(true)
      expect(body.data).toEqual(ssqData)
      expect(body.count).toBe(2)
      expect(body.lastUpdated).toBe(manifest.updatedAt)
      expect(body.cached).toBe(true)
      expect(body.servedFrom).toBe('file')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('GET /api/lottery?type=picks', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('serves data/picks.json when present (5 sets each, no network, no ssq read)', async () => {
    const dir = tempDir(true)
    try {
      const axiosSpy = vi.spyOn(axios, 'get').mockImplementation(() => {
        throw new Error('picks 路径不得触网')
      })
      vi.spyOn(process, 'cwd').mockReturnValue(dir)
      const res = makeRes()
      await handler(makeReq('picks'), res as any)
      const body = res.bodies[0] as any
      expect(body.success).toBe(true)
      expect(body.data).toEqual(picks)
      expect(body.data.ssq.sets.length).toBe(5)
      expect(axiosSpy).not.toHaveBeenCalled()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('returns success:false + 每日一荐暂未生成 when picks.json is absent', async () => {
    const dir = tempDir(false)
    try {
      vi.spyOn(process, 'cwd').mockReturnValue(dir)
      const res = makeRes()
      await handler(makeReq('picks'), res as any)
      const body = res.bodies[0] as any
      expect(body.success).toBe(false)
      expect(body.error).toBe('每日一荐暂未生成')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('GET /api/lottery?type=health', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('includes picks summary and servedFrom', async () => {
    const dir = tempDir(true)
    try {
      vi.spyOn(process, 'cwd').mockReturnValue(dir)
      const res = makeRes()
      await handler(makeReq('health'), res as any)
      const body = res.bodies[0] as any
      expect(body.success).toBe(true)
      expect(body.picks).toEqual({
        generatedAt: picks.generatedAt,
        ssqSets: 5,
        dltSets: 5,
      })
      expect(body.servedFrom).toBe('file')
      // existing entries stay
      expect(body.ssq).toBeDefined()
      expect(body.dlt).toBeDefined()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
