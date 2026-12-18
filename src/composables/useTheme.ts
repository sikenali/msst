import { ref, watch } from 'vue'

export type ThemeMode = 'light' | 'dark'

const STORAGE_KEY = 'msst_theme'

// 支持 ?theme=dark 查询参数覆盖（便于深链/测试），否则读 localStorage
function initialTheme(): ThemeMode {
  const url = new URL(window.location.href)
  const q = url.searchParams.get('theme')
  if (q === 'dark' || q === 'light') return q
  return (localStorage.getItem(STORAGE_KEY) as ThemeMode) || 'light'
}

// 模块级响应式（跨组件共享）
export const themeMode = ref<ThemeMode>(initialTheme())

function applyTheme(mode: ThemeMode) {
  document.documentElement.setAttribute('data-theme', mode)
}

// 初始化时立即应用（模块被 import 即执行）
applyTheme(themeMode.value)

export function useTheme() {
  function toggle() {
    themeMode.value = themeMode.value === 'light' ? 'dark' : 'light'
    applyTheme(themeMode.value)
    localStorage.setItem(STORAGE_KEY, themeMode.value)
  }

  function setMode(mode: ThemeMode) {
    themeMode.value = mode
    applyTheme(mode)
    localStorage.setItem(STORAGE_KEY, mode)
  }

  // 监听同步（供多个消费点保持一致）
  watch(themeMode, applyTheme)

  return {
    themeMode,
    toggle,
    setMode,
    isDark: () => themeMode.value === 'dark',
  }
}
