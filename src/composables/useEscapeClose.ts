import { onMounted, onUnmounted } from 'vue'

/**
 * 按 Esc 关闭弹框（a11y）：窗口级监听，不依赖弹框内焦点。
 * @param shouldClose 是否应关闭（通常返回 props.visible）
 * @param close       关闭回调（emit('close')）
 */
export function useEscapeClose(shouldClose: () => boolean, close: () => void) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && shouldClose()) close()
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onUnmounted(() => window.removeEventListener('keydown', onKey))
}
