import { ref } from 'vue'

const KEY = 'msst_active_method'

export const activeMethodId = ref<string>('')

export function initActiveMethod() {
  const v = localStorage.getItem(KEY)
  activeMethodId.value = v ?? ''
}

export function setActiveMethodId(id: string) {
  activeMethodId.value = id
  localStorage.setItem(KEY, id)
}

export function clearActiveMethod() {
  activeMethodId.value = ''
  localStorage.removeItem(KEY)
}

export function useMethodPanel() {
  return { activeMethodId }
}
