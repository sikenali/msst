import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../liquid-glass.css'), 'utf-8')

describe('liquid-glass.css 契约', () => {
  it('跟手光斑 ::after 存在且 pointer-events:none（不遮点击/tooltip）', () => {
    expect(css).toMatch(/\[data-lg\]::after\s*\{[^}]*pointer-events:\s*none/)
  })
  it('before 变体光斑走 ::before', () => {
    expect(css).toMatch(/\[data-lg='before'\]::before/)
  })
  it('hover 抬升 + active 收缩', () => {
    expect(css).toMatch(/\[data-lg\]:hover\s*\{[^}]*transform/)
    expect(css).toMatch(/\[data-lg\]:active\s*\{[^}]*transform/)
  })
  it('focus-visible 焦点环', () => {
    expect(css).toMatch(/\[data-lg\]:focus-visible\s*\{[^}]*outline/)
  })
  it('disabled 置灰', () => {
    expect(css).toMatch(/\[data-lg\]:disabled\s*\{[^}]*cursor:\s*not-allowed/)
  })
  it('backdrop 不支持时回退', () => {
    expect(css).toMatch(/@supports\s+not\s*\(backdrop-filter:\s*blur\(1px\)\)/)
  })
  it('prefers-reduced-motion 关闭过渡与光斑', () => {
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  })
})
