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
        el.style.setProperty('--lg-x', `${e.clientX - rect.left}px`)
        el.style.setProperty('--lg-y', `${e.clientY - rect.top}px`)
      })
    }
    const onLeave = () => {
      cancelAnimationFrame(frame)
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
