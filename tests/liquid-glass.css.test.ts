import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// 位于 src 之外：读取文件内容需要 node 内置模块，若放在 src/** 会被
// DOM 应用 tsconfig（vue-tsc --noEmit）检查，引入 node 类型会污染全局
// setTimeout 等 DOM 全局的类型。故放在仓库根 tests/。
const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../src/assets/styles/liquid-glass.css'), 'utf-8')

describe('liquid-glass.css 契约', () => {
  it('跟手光斑 ::after 存在且 pointer-events:none（不遮点击/tooltip）', () => {
    expect(css).toMatch(/\[data-lg\]::after\s*\{[^}]*pointer-events:\s*none/)
  })
  it('before 变体光斑走 ::before', () => {
    expect(css).toMatch(/\[data-lg='before'\]::before/)
  })
  it('hover 抬升 + active 收缩（spotless/disabled 不抬升）', () => {
    // 抬升仅限非 spotless 且非 disabled 的元素
    expect(css).toMatch(/\[data-lg\]:not\(\.lg--spotless\):not\(:disabled\):hover\s*\{[^}]*transform/)
    expect(css).toMatch(/\[data-lg\]:active\s*\{[^}]*transform/)
  })
  it('光斑淡入仅在非 disabled 时（disabled 无光斑）', () => {
    expect(css).toMatch(/\[data-lg\]:not\(:disabled\):hover::after/)
    expect(css).toMatch(/\[data-lg='before'\]:not\(:disabled\):hover::before/)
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
