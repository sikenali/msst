import { ref, computed, onMounted, onUnmounted } from 'vue'
import { SSQ_HISTORY_FALLBACK, DLT_HISTORY_FALLBACK } from '@/data/historyFallback'

// 使用环境变量配置 API 基础 URL，生产环境可配置实际后端地址
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const SSQ_API_URL = `${API_BASE_URL}/ssq`
const DLT_API_URL = `${API_BASE_URL}/dlt`
const SSQ_CACHE_KEY = 'msst_ssq_history_v2'
const DLT_CACHE_KEY = 'msst_dlt_history_v2'
const DEFAULT_DISPLAY_COUNT = 30

export interface SSQHistoryEntry {
  issue: string
  red: number[]
  blue: number
}

export interface DLTHistoryEntry {
  issue: string
  front: number[]
  back: number[]
}

export const ssqHistoryData = ref<SSQHistoryEntry[]>([])
export const dltHistoryData = ref<DLTHistoryEntry[]>([])
// 按彩种分别跟踪加载态：ssq 与 dlt 可并发请求，互不阻塞
export const ssqLoading = ref(false)
export const dltLoading = ref(false)
export const isLoading = computed(() => ssqLoading.value || dltLoading.value)
export const lastUpdated = ref<string>('')
export const dltLastUpdated = ref<string>('')

let timer: number | undefined = undefined

function setupAutoUpdate() {
  if (timer) clearInterval(timer)
  
  const now = new Date()
  const targetTime = new Date()
  targetTime.setHours(24, 0, 0, 0)
  
  let delay = targetTime.getTime() - now.getTime()
  if (delay < 0) {
    delay += 24 * 60 * 60 * 1000
  }
  
  setTimeout(() => {
    fetchHistoryData('ssq')
    fetchHistoryData('dlt')
    
    timer = setInterval(() => {
      fetchHistoryData('ssq')
      fetchHistoryData('dlt')
    }, 24 * 60 * 60 * 1000)
  }, delay)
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
    .then(response => {
      clearTimeout(timer)
      resolve(response)
    })
    .catch(error => {
      clearTimeout(timer)
      reject(error)
    })
  })
}

export async function fetchHistoryData(type: 'ssq' | 'dlt' = 'ssq'): Promise<void> {
  // 按类型独立守卫：仅阻止同类型的重复并发，ssq 与 dlt 可并行
  const loading = type === 'ssq' ? ssqLoading : dltLoading
  if (loading.value) return
  loading.value = true
  
  try {
    const url = type === 'ssq' ? SSQ_API_URL : DLT_API_URL
    const cacheKey = type === 'ssq' ? SSQ_CACHE_KEY : DLT_CACHE_KEY
    const cache = (() => {
      try {
        const raw = localStorage.getItem(cacheKey)
        if (!raw) return null
        return JSON.parse(raw)
      } catch {
        // 坏缓存：忽略，走网络重新拉取
        return null
      }
    })()

    if (cache && isValidHistoryData(cache.data)) {
      const age = Date.now() - (cache.timestamp || 0)
      if (age < 3600000) {
        if (type === 'ssq') {
          ssqHistoryData.value = cache.data
        } else {
          dltHistoryData.value = cache.data
        }
        const updatedStr = new Date(cache.timestamp).toLocaleString('zh-CN')
        if (type === 'ssq') lastUpdated.value = updatedStr
        else dltLastUpdated.value = updatedStr
        loading.value = false
        return
      }
    }

    const response = await fetchWithTimeout(url, 10000)


    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const result = await response.json()


    if (result.success && result.data && result.data.length > 0) {
      const now = Date.now()
      // 隐私模式/存储受限时 setItem 会抛错：不能因此中断内存赋值
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ data: result.data, timestamp: now }))
      } catch {
        /* 仅跳过本地缓存，内存照常展示 */
      }

      if (type === 'ssq') {
        ssqHistoryData.value = result.data
        lastUpdated.value = result.lastUpdated || new Date(now).toLocaleString('zh-CN')
      } else {
        dltHistoryData.value = result.data
        dltLastUpdated.value = result.lastUpdated || new Date(now).toLocaleString('zh-CN')
      }
    } else if (type === 'ssq' && ssqHistoryData.value.length === 0) {
      applyFallback('ssq')
    } else if (type === 'dlt' && dltHistoryData.value.length === 0) {
      applyFallback('dlt')
    }
  } catch (err) {
    console.error(`Failed to fetch ${type} history data:`, err)
    // 网络失败时回退到已缓存的（即使过期）数据，避免面板空白；无缓存则用内置最近 50 期
    if (type === 'ssq' && ssqHistoryData.value.length === 0) {
      try {
        const raw = localStorage.getItem(SSQ_CACHE_KEY)
        if (raw) {
          const { data, timestamp } = JSON.parse(raw)
          if (data && data.length > 0) {
            ssqHistoryData.value = data
            lastUpdated.value = new Date(timestamp || Date.now()).toLocaleString('zh-CN')
          }
        }
      } catch { /* ignore */ }
      if (ssqHistoryData.value.length === 0) applyFallback('ssq')
    }
    if (type === 'dlt' && dltHistoryData.value.length === 0) {
      try {
        const raw = localStorage.getItem(DLT_CACHE_KEY)
        if (raw) {
          const { data, timestamp } = JSON.parse(raw)
          if (data && data.length > 0) {
            dltHistoryData.value = data
            dltLastUpdated.value = new Date(timestamp || Date.now()).toLocaleString('zh-CN')
          }
        }
      } catch { /* ignore */ }
      if (dltHistoryData.value.length === 0) applyFallback('dlt')
    }
  } finally {
    loading.value = false
  }
}

export function getHistoryDraws(type: 'ssq' | 'dlt'): number[][] {
  if (type === 'dlt') {
    return dltHistoryData.value.slice(0, DEFAULT_DISPLAY_COUNT).map(e => [...e.front, ...e.back])
  }
  return ssqHistoryData.value.slice(0, DEFAULT_DISPLAY_COUNT).map(e => [...e.red, e.blue])
}

/**
 * 未裁剪的全量历史：供方法面板推导使用（如方法 9 需 ≥40 期）。
 * 应用展示/规则仍用 getHistoryDraws（默认 30 期上限），不受影响。
 */
export function getFullHistory(type: 'ssq' | 'dlt'): number[][] {
  if (type === 'dlt') {
    return dltHistoryData.value.map(e => [...e.front, ...e.back])
  }
  return ssqHistoryData.value.map(e => [...e.red, e.blue])
}

export function useHistoryData() {
  onMounted(() => {
    loadCachedData()
    setupAutoUpdate()
    // 挂载即取数：ssq 与 dlt 并行，打开面板即有数据，无需切换
    fetchHistoryData('ssq')
    fetchHistoryData('dlt')
  })
  
  onUnmounted(() => {
    if (timer) {
      clearInterval(timer)
      timer = undefined
    }
  })
  
  return {
    ssqHistoryData,
    dltHistoryData,
    isLoading,
    lastUpdated,
    dltLastUpdated,
    fetchHistoryData,
    getHistoryDraws,
    getFullHistory,
    setupAutoUpdate,
  }
}

function applyFallback(type: 'ssq' | 'dlt') {
  if (type === 'ssq') {
    ssqHistoryData.value = SSQ_HISTORY_FALLBACK.slice(0, 50)
    if (!lastUpdated.value) lastUpdated.value = '内置数据'
  } else {
    dltHistoryData.value = DLT_HISTORY_FALLBACK.slice(0, 50)
    if (!dltLastUpdated.value) dltLastUpdated.value = '内置数据'
  }
}

// 防御：拒绝期号全部相同的坏缓存（避免历史趋势整列显示同一期）
function isValidHistoryData(data: any): boolean {
  if (!Array.isArray(data) || data.length === 0) return false
  const issues = new Set(data.map((d: any) => String(d?.issue ?? '')))
  return issues.size > 1
}

function loadCachedData() {
  try {
    const ssqCached = localStorage.getItem(SSQ_CACHE_KEY)
    const dltCached = localStorage.getItem(DLT_CACHE_KEY)
    
    if (ssqCached) {
      const { data, timestamp } = JSON.parse(ssqCached)
      if (isValidHistoryData(data)) {
        ssqHistoryData.value = data
        lastUpdated.value = new Date(timestamp).toLocaleString('zh-CN')
      }
    }
    
    if (dltCached) {
      const { data, timestamp } = JSON.parse(dltCached)
      if (isValidHistoryData(data)) {
        dltHistoryData.value = data
        dltLastUpdated.value = new Date(timestamp).toLocaleString('zh-CN')
      }
    }
  } catch (error) {
    console.error('Failed to load cached data:', error)
  }
  // 无缓存时先展示内置最近 50 期，网络返回后自动覆盖，避免弹框空白
  if (ssqHistoryData.value.length === 0) applyFallback('ssq')
  if (dltHistoryData.value.length === 0) applyFallback('dlt')
}
