import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { liquidGlass } from '../liquidGlass'

const Host = defineComponent({
  directives: { lg: liquidGlass },
  template: `<button v-lg data-testid="btn">go</button>`,
})
const HostBefore = defineComponent({
  directives: { lg: liquidGlass },
  template: `<button v-lg.before data-testid="btn">go</button>`,
})
const HostSpotless = defineComponent({
  directives: { lg: liquidGlass },
  template: `<button v-lg.spotless data-testid="btn">go</button>`,
})

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
}

function pointerMove(el: HTMLElement, x: number, y: number) {
  const ev = new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true })
  el.dispatchEvent(ev)
}

describe('v-lg 指令', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('默认挂 data-lg 并响应 pointermove 写入 CSS 变量（rAF 后）', async () => {
    stubMatchMedia(false)
    const w = mount(Host)
    const btn = w.get('[data-testid="btn"]').element as HTMLElement
    expect(btn.getAttribute('data-lg')).toBe('')
    pointerMove(btn, 40, 20)
    await new Promise(r => requestAnimationFrame(() => r(null)))
    expect(btn.style.getPropertyValue('--lg-x')).toBe('40px')
    expect(btn.style.getPropertyValue('--lg-y')).toBe('20px')
    expect(btn.style.getPropertyValue('--mouse-x')).toBe('40px')
    expect(btn.style.getPropertyValue('--mouse-y')).toBe('20px')
    w.unmount()
  })

  it('pointerleave 清空 CSS 变量', async () => {
    stubMatchMedia(false)
    const w = mount(Host)
    const btn = w.get('[data-testid="btn"]').element as HTMLElement
    pointerMove(btn, 40, 20)
    await new Promise(r => requestAnimationFrame(() => r(null)))
    btn.dispatchEvent(new MouseEvent('pointerleave'))
    expect(btn.style.getPropertyValue('--lg-x')).toBe('')
    expect(btn.style.getPropertyValue('--lg-y')).toBe('')
    expect(btn.style.getPropertyValue('--mouse-x')).toBe('')
    expect(btn.style.getPropertyValue('--mouse-y')).toBe('')
    w.unmount()
  })

  it('v-lg.before → data-lg="before"', () => {
    stubMatchMedia(false)
    const w = mount(HostBefore)
    expect(w.get('[data-testid="btn"]').attributes('data-lg')).toBe('before')
    w.unmount()
  })

  it('v-lg.spotless → lg--spotless，不挂监听', () => {
    stubMatchMedia(false)
    const w = mount(HostSpotless)
    const btn = w.get('[data-testid="btn"]').element as HTMLElement
    expect(btn.classList.contains('lg--spotless')).toBe(true)
    expect(btn.getAttribute('data-lg')).toBe('')
    pointerMove(btn, 40, 20)
    expect(btn.style.getPropertyValue('--lg-x')).toBe('')
    w.unmount()
  })

  it('prefers-reduced-motion → lg--static，不写变量', async () => {
    stubMatchMedia(true)
    const w = mount(Host)
    const btn = w.get('[data-testid="btn"]').element as HTMLElement
    expect(btn.classList.contains('lg--static')).toBe(true)
    pointerMove(btn, 40, 20)
    await new Promise(r => requestAnimationFrame(() => r(null)))
    expect(btn.style.getPropertyValue('--lg-x')).toBe('')
    w.unmount()
  })

  it('unmounted 解绑监听，不再写变量', async () => {
    stubMatchMedia(false)
    const w = mount(Host)
    const btn = w.get('[data-testid="btn"]').element as HTMLElement
    w.unmount()
    pointerMove(btn, 40, 20)
    await new Promise(r => requestAnimationFrame(() => r(null)))
    expect(btn.style.getPropertyValue('--lg-x')).toBe('')
  })
})
