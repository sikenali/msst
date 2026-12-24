import type { Directive } from 'vue'

const REDUCE = '(prefers-reduced-motion: reduce)'

export const liquidGlass: Directive<HTMLElement> = {
  mounted(el, binding) {
    const before = !!binding.modifiers?.before
    const spotless = !!binding.modifiers?.spotless
    const nofocus = !!binding.modifiers?.nofocus
    el.setAttribute('data-lg', before ? 'before' : '')
    if (nofocus) {
      el.classList.add('lg--no-focus')
    }
    if (spotless) {
      el.classList.add('lg--spotless')
      return
    }
    if (window.matchMedia?.(REDUCE).matches) {
      el.classList.add('lg--static')
      return
    }
    let frame = 0
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect()
        const x = `${e.clientX - rect.left}px`
        const y = `${e.clientY - rect.top}px`
        el.style.setProperty('--mouse-x', x)
        el.style.setProperty('--mouse-y', y)
        // 保留旧变量名兼容既有样式/消费者
        el.style.setProperty('--lg-x', x)
        el.style.setProperty('--lg-y', y)
      })
    }
    const onLeave = () => {
      cancelAnimationFrame(frame)
      el.style.removeProperty('--mouse-x')
      el.style.removeProperty('--mouse-y')
      el.style.removeProperty('--lg-x')
      el.style.removeProperty('--lg-y')
    }
    el.addEventListener('pointermove', onMove as EventListener)
    el.addEventListener('pointerleave', onLeave)
    ;(el as unknown as { __lgCleanup?: () => void }).__lgCleanup = () => {
      el.removeEventListener('pointermove', onMove as EventListener)
      el.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(frame)
    }
  },
  unmounted(el) {
    ;(el as unknown as { __lgCleanup?: () => void }).__lgCleanup?.()
    delete (el as unknown as { __lgCleanup?: () => void }).__lgCleanup
  },
}
