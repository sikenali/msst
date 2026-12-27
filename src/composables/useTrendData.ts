import { SSQ_HISTORY_FALLBACK, DLT_HISTORY_FALLBACK } from '@/data/historyFallback'

export interface DrawRecord {
  issue: string
  reds: number[]
  blues: number[]
  date: string
}

// 与历史趋势/后端接口保持同源：/api/ssq、/api/dlt（可被 VITE_API_BASE_URL 覆盖）
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const cacheKey = (type: 'ssq' | 'dlt', count: number) => `msst_trend_v2_${type}_${count}`

// 模块级内存缓存：避免切换彩种/期数时反复请求与“加载中”闪烁
const memCache = new Map<string, DrawRecord[]>()

/** 同步读取内存缓存（命中则切换无需等待、无闪烁） */
export function getCachedTrend(type: 'ssq' | 'dlt', count: number): DrawRecord[] | null {
  const safeCount = Math.max(1, Math.min(50, Number(count) || 10))
  return memCache.get(cacheKey(type, safeCount)) ?? null
}

/** 统一期号为 5 位展示格式（cwl 7 位 2026146 → 26146；已是 5 位则原样返回） */
export function normalizeIssue(issue: string): string {
  const s = String(issue || '').trim()
  return s.length > 5 ? s.slice(-5) : s
}

function toRecord(type: 'ssq' | 'dlt', item: any): DrawRecord | null {
  if (!item || typeof item !== 'object') return null
  const issue = normalizeIssue(item.issue)
  if (!issue) return null
  if (type === 'ssq') {
    const reds = Array.isArray(item.red) ? item.red : Array.isArray(item.reds) ? item.reds : []
    const blues = Array.isArray(item.blue)
      ? item.blue
      : Array.isArray(item.blues)
        ? item.blues
        : typeof item.blue === 'number'
          ? [item.blue]
          : []
    if (reds.length < 6 || blues.length < 1) return null
    return { issue, reds: reds.slice(0, 6), blues: blues.slice(0, 1), date: item.date || '' }
  }
  const reds = Array.isArray(item.front) ? item.front : Array.isArray(item.reds) ? item.reds : []
  const blues = Array.isArray(item.back) ? item.back : Array.isArray(item.blues) ? item.blues : []
  if (reds.length < 5 || blues.length < 2) return null
  return { issue, reds: reds.slice(0, 5), blues: blues.slice(0, 2), date: item.date || '' }
}

function getFallbackData(type: 'ssq' | 'dlt', count: number): DrawRecord[] {
  if (type === 'ssq') {
    return SSQ_HISTORY_FALLBACK.map(item => ({
      issue: normalizeIssue(item.issue),
      reds: [...item.red],
      blues: [item.blue],
      date: '',
    })).slice(0, count)
  }
  return DLT_HISTORY_FALLBACK.map(item => ({
    issue: normalizeIssue(item.issue),
    reds: [...item.front],
    blues: [...item.back],
    date: '',
  })).slice(0, count)
}

async function fetchFromApi(type: 'ssq' | 'dlt'): Promise<DrawRecord[]> {
  const res = await fetch(`${API_BASE_URL}/${type}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const result = await res.json()
  if (!result || !result.success || !Array.isArray(result.data)) {
    throw new Error('Invalid history payload')
  }
  return result.data.map((item: any) => toRecord(type, item)).filter(Boolean) as DrawRecord[]
}

export async function getHistoryData(type: 'ssq' | 'dlt', count: number): Promise<DrawRecord[]> {
  const safeCount = Math.max(1, Math.min(50, Number(count) || 10))
  const key = cacheKey(type, safeCount)

  // 1. 内存缓存（同步命中，切换最顺滑）
  const mem = memCache.get(key)
  if (mem && mem.length > 0) return mem

  // 2. localStorage
  try {
    const cached = localStorage.getItem(key)
    if (cached) {
      const parsed = JSON.parse(cached)
      if (Array.isArray(parsed) && parsed.length > 0) {
        const records = parsed
          .map((item: any) => toRecord(type, item))
          .filter(Boolean) as DrawRecord[]
        if (records.length > 0) {
          const sliced = records.slice(0, safeCount)
          memCache.set(key, sliced)
          return sliced
        }
      }
    }
  } catch {
    /* 坏缓存/隐私模式：忽略，走网络或兜底 */
  }

  // 3. 网络
  try {
    const records = await fetchFromApi(type)
    if (records.length > 0) {
      const sliced = records.slice(0, safeCount)
      memCache.set(key, sliced)
      try {
        localStorage.setItem(key, JSON.stringify(sliced))
      } catch {
        /* 仅跳过本地缓存 */
      }
      return sliced
    }
  } catch {
    /* 网络/接口不可用：使用内置最近 50 期历史，期号保持 26 开头 */
  }

  // 4. 内置兜底
  const fallback = getFallbackData(type, safeCount)
  memCache.set(key, fallback)
  return fallback
}
