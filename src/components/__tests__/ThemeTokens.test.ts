import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 直接读 CSS 源文件（vitest 下 ?raw 对 .css 返回空串，故用 fs）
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
