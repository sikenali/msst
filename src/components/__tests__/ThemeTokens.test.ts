import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 直接读 CSS 源文件（vitest 下 ?raw/glob 对 .css 均返回空，故用 fs；本文件已从 vue-tsc typecheck 排除）
const css = readFileSync(resolve(process.cwd(), 'src/assets/styles/main.css'), 'utf-8')

describe('glass tokens', () => {
  it('定义浅色 glass token', () => {
    expect(css).toMatch(/--glass-bg:/)
    expect(css).toMatch(/--glass-text:\s*#78350f/)
    // 背景验收：body 渐变三段 token 均为 #FAF6ED
    expect(css).toMatch(/--msst-bg-start:\s*#faf6ed/i)
    expect(css).toMatch(/--msst-bg-mid:\s*#faf6ed/i)
    expect(css).toMatch(/--msst-bg-end:\s*#faf6ed/i)
  })

  it('不再包含深色主题覆盖', () => {
    expect(css).not.toMatch(/data-theme/)
    expect(css).not.toMatch(/--glass-text:\s*#e8e6e3/)
  })
})
