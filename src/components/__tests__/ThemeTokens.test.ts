import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 直接读 CSS 源文件（vitest 下 ?raw/glob 对 .css 均返回空，故用 fs；本文件已从 vue-tsc typecheck 排除）
const css = readFileSync(resolve(process.cwd(), 'src/assets/styles/main.css'), 'utf-8')

describe('glass tokens', () => {
  it('定义浅色与深色 token', () => {
    expect(css).toMatch(/--glass-bg:/)
    expect(css).toMatch(/html\[data-theme='dark'\]\s*\{[\s\S]*--glass-bg:/)
  })

  it('深色 token 文字为浅色', () => {
    const dark = css.match(/html\[data-theme='dark'\]\s*\{([\s\S]*?)\}/)![1]
    expect(dark).toMatch(/--glass-text:\s*#e8e6e3/)
  })
})
