import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  todayShanghai,
  fetchDailyPicks,
  dailyPicks,
  picksLoading,
  useDailyPicks,
  type DailyPicksData,
} from '../useDailyPicks'

const PICKS_CACHE_KEY = 'msst_daily_picks'

const FIXED: DailyPicksData = {
  date: '2026-12-17',
  generatedAt: '2026-12-17T01:00:00+08:00',
  ssq: {
    sets: [{ red: [1, 2, 3, 4, 5, 6], blue: 7 }],
  },
  dlt: {
    sets: [{ front: [1, 2, 3, 4, 5], back: [1, 2] }],
  },
}

describe('todayShanghai', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns 2026-12-17 at Shanghai local 01:00', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T01:00:00+08:00'))
    expect(todayShanghai()).toBe('2026-12-17')
  })

  it('still returns 2026-12-16 at 2026-12-16T23:30:00+08:00 (cross-UTC-boundary case)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T23:30:00+08:00'))
    expect(todayShanghai()).toBe('2026-12-16')
  })
})

describe('fetchDailyPicks', () => {
  beforeEach(() => {
    localStorage.clear()
    dailyPicks.value = null
    picksLoading.value = false
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('same-date cache hit: fetch is NOT called and cache is adopted', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: FIXED }),
    })
    vi.stubGlobal('fetch', mockFetch)

    localStorage.setItem(
      PICKS_CACHE_KEY,
      JSON.stringify({ date: todayShanghai(), data: FIXED, timestamp: Date.now() }),
    )

    await fetchDailyPicks()

    expect(mockFetch).not.toHaveBeenCalled()
    expect(dailyPicks.value).toEqual(FIXED)
  })

  it('expired cache (different date): fetch IS called and new cache is written back', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: FIXED }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const stale: DailyPicksData = { ...FIXED, date: '2026-12-16' }
    localStorage.setItem(
      PICKS_CACHE_KEY,
      JSON.stringify({ date: '2026-12-16', data: stale, timestamp: Date.now() - 86400000 }),
    )

    await fetchDailyPicks()

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const written = JSON.parse(localStorage.getItem(PICKS_CACHE_KEY)!)
    expect(written.date).toBe(todayShanghai())
    expect(written.data).toEqual(FIXED)
    expect(written.timestamp).toBeTypeOf('number')
    expect(dailyPicks.value).toEqual(FIXED)
  })

  it('force=true bypasses same-date cache', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: FIXED }),
    })
    vi.stubGlobal('fetch', mockFetch)

    localStorage.setItem(
      PICKS_CACHE_KEY,
      JSON.stringify({ date: todayShanghai(), data: FIXED, timestamp: Date.now() }),
    )

    await fetchDailyPicks(true)

    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(dailyPicks.value).toEqual(FIXED)
  })

  it('fetch failure (success:false) does not clobber existing cached data', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: false, error: 'backend failed' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const cachedOld: DailyPicksData = { ...FIXED, date: '2026-12-16' }
    localStorage.setItem(
      PICKS_CACHE_KEY,
      JSON.stringify({ date: '2026-12-16', data: cachedOld, timestamp: Date.now() - 86400000 }),
    )

    await fetchDailyPicks()

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const written = JSON.parse(localStorage.getItem(PICKS_CACHE_KEY)!)
    expect(written.date).toBe('2026-12-16')
    expect(written.data).toEqual(cachedOld)
    expect(dailyPicks.value).toBeNull()
  })
})

describe('useDailyPicks', () => {
  it('exposes the composable API without auto-fetching', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: FIXED }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const { dailyPicks: dp, picksLoading: loading, fetchDailyPicks: fetchPicks } = useDailyPicks()

    expect(dp).toBe(dailyPicks)
    expect(loading).toBe(picksLoading)
    expect(typeof fetchPicks).toBe('function')
    expect(mockFetch).not.toHaveBeenCalled()

    await fetchPicks()
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})
