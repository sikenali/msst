import { ref } from 'vue'

// 使用环境变量配置 API 基础 URL，生产环境可配置实际后端地址
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const PICKS_API_URL = `${API_BASE_URL}/picks`
const PICKS_CACHE_KEY = 'msst_daily_picks'

export interface DailyPicksData {
  date: string
  generatedAt: string
  ssq: {
    sets: { red: number[]; blue: number }[]
  }
  dlt: {
    sets: { front: number[]; back: number[] }[]
  }
}

export const dailyPicks = ref<DailyPicksData | null>(null)
export const picksLoading = ref(false)

/** 上海时区的今天，'YYYY-MM-DD' */
export function todayShanghai(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' })
}

async function fetchWithTimeout(url: string, timeout: number): Promise<Response> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('请求超时'))
    }, timeout)

    fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    })
      .then((response) => {
        clearTimeout(timer)
        resolve(response)
      })
      .catch((error) => {
        clearTimeout(timer)
        reject(error)
      })
  })
}

function readCachedPicks(): { date: string; data: DailyPicksData } | null {
  try {
    const cached = localStorage.getItem(PICKS_CACHE_KEY)
    if (!cached) return null
    const parsed = JSON.parse(cached)
    if (parsed && typeof parsed === 'object' && parsed.date && parsed.data) {
      return { date: parsed.date, data: parsed.data }
    }
    return null
  } catch (error) {
    console.error('Failed to read daily picks cache:', error)
    return null
  }
}

export async function fetchDailyPicks(force: boolean = false): Promise<void> {
  if (picksLoading.value) return

  // 同日缓存命中且非 force → 直接采用缓存，不发请求
  if (!force) {
    const cached = readCachedPicks()
    if (cached && cached.date === todayShanghai()) {
      dailyPicks.value = cached.data
      return
    }
  }

  picksLoading.value = true

  try {
    const response = await fetchWithTimeout(PICKS_API_URL, 10000)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const result = await response.json()

    if (result.success && result.data) {
      dailyPicks.value = result.data
      localStorage.setItem(
        PICKS_CACHE_KEY,
        JSON.stringify({
          date: todayShanghai(),
          data: result.data,
          timestamp: Date.now(),
        }),
      )
    } else {
      // 业务失败：不覆盖已有缓存，保留 dailyPicks 原值
      console.error('fetchDailyPicks: unsuccessful response:', result)
    }
  } catch (err) {
    console.error('Failed to fetch daily picks:', err)
  } finally {
    picksLoading.value = false
  }
}

export function useDailyPicks() {
  return {
    dailyPicks,
    picksLoading,
    fetchDailyPicks,
  }
}
