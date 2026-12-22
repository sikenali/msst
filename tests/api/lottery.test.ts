import { describe, it, expect, vi, beforeEach } from 'vitest'
import axios from 'axios'
import {
  METHOD_MIN_PERIODS,
  normalizeIssue,
  needsSupplement,
  selectBestData,
  parseSSQJson,
  fetchFallbackSSQ,
} from '../../api/lottery'

vi.mock('axios', () => ({
  default: { get: vi.fn() },
}))

interface Entry {
  issue: string
  red?: number[]
  blue?: number
}

const draw = (issue: string): Entry => ({ issue, red: [1, 2, 3, 4, 5, 6], blue: 7 })

describe('method-panel data layer (cwl supplement)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sets the method history floor at 40 periods (method 9 needs >=40)', () => {
    expect(METHOD_MIN_PERIODS).toBe(40)
  })

  it('normalizes a 7-digit cwl issue code to the 5-digit display form', () => {
    expect(normalizeIssue('2026146')).toBe('26146')
  })

  it('leaves an already-5-digit issue code unchanged', () => {
    expect(normalizeIssue('26146')).toBe('26146')
  })

  it('decides to supplement cwl only when the primary source cannot satisfy methods', () => {
    expect(needsSupplement(30)).toBe(true) // 500.com single page yields 30
    expect(needsSupplement(39)).toBe(true)
    expect(needsSupplement(40)).toBe(false)
    expect(needsSupplement(50)).toBe(false)
  })

  it('prefers cwl when it carries more periods than the primary source', () => {
    const primary = [draw('26146'), draw('26145')]
    const cwl = [draw('2026146'), draw('2026145'), draw('2026144')]
    expect(selectBestData(primary, cwl)).toBe(cwl)
  })

  it('keeps the primary source when cwl is empty or not larger', () => {
    const primary = [draw('26146'), draw('26145')]
    expect(selectBestData(primary, [])).toBe(primary)
    expect(selectBestData(primary, [draw('2026146')])).toBe(primary)
  })

  it('uses cwl when the primary source is completely empty (key supplement path)', () => {
    const cwl = [draw('2026146'), draw('2026145')]
    expect(selectBestData([], cwl)).toBe(cwl)
  })

  it('keeps the primary source on a tie (nominal primary wins)', () => {
    const primary = [draw('26146'), draw('26145')]
    const cwl = [draw('2026146'), draw('2026145')]
    expect(selectBestData(primary, cwl)).toBe(primary)
  })

  it('unwraps the cwl {result} wrapper and normalizes issue codes in SSQ JSON', () => {
    const out = parseSSQJson({
      result: [{ code: '2026146', red: '1,2,3,4,5,6', blue: '7' }],
    })
    expect(out).toEqual([{ issue: '26146', red: [1, 2, 3, 4, 5, 6], blue: 7 }])
  })

  it('accepts a bare JSON array (cwl shape without the {result} wrapper)', () => {
    const out = parseSSQJson([{ code: '2026146', red: '1,2,3,4,5,6', blue: '7' }])
    expect(out).toEqual([{ issue: '26146', red: [1, 2, 3, 4, 5, 6], blue: 7 }])
  })

  it('returns [] for an empty {result} wrapper', () => {
    expect(parseSSQJson({ result: [] })).toEqual([])
  })

  it('rejects malformed SSQ JSON entries (not 6 reds / bad blue)', () => {
    expect(
      parseSSQJson({ result: [{ code: '2026146', red: '1,2,3', blue: '7' }] }),
    ).toEqual([])
  })

  it('skips null/非对象 items instead of dropping the whole cwl batch', () => {
    const out = parseSSQJson({
      result: [null, { code: '2026146', red: '1,2,3,4,5,6', blue: '7' }, 42],
    })
    expect(out).toEqual([{ issue: '26146', red: [1, 2, 3, 4, 5, 6], blue: 7 }])
  })

  it('sends the Referer header when falling back to cwl (production parity with server.js)', async () => {
    ;(axios.get as any).mockResolvedValue({ data: { result: [] } })
    await fetchFallbackSSQ()
    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining('findDrawNotice'),
      expect.objectContaining({
        headers: expect.objectContaining({ Referer: 'https://www.cwl.gov.cn/' }),
      }),
    )
  })
})
