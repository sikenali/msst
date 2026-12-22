import { ref } from 'vue'

export interface ToastMessage {
  id: number
  text: string
  type: 'success' | 'error' | 'info'
}

/** 全局 toast 队列。放在纯 TS 模块里，避免非 SFC 代码导入 Toast.vue 时触发样式管线。 */
export const toasts = ref<ToastMessage[]>([])
let nextId = 0

export function showToast(text: string, type: 'success' | 'error' | 'info' = 'info') {
  const id = nextId++
  toasts.value.push({ id, text, type })
  setTimeout(() => {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }, 3000)
}

export function hideToast(id: number) {
  toasts.value = toasts.value.filter(t => t.id !== id)
}
