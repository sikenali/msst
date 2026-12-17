import { describe, expect, it } from 'vitest'
import { parseSsqTable, parseDltTable, mergeByIssue } from '../fetch-history.mjs'

const ssqHtml = `<table id="tablelist"><tr><td>x</td></tr>
<tr><td>2</td><td>26144</td><td>10</td><td>13</td><td>27</td><td>30</td><td>31</td><td>32</td><td>08</td><td>2026-12-15</td></tr>
<tr><td>2</td><td>26143</td><td>7</td><td>15</td><td>17</td><td>21</td><td>27</td><td>30</td><td>14</td><td>2026-12-13</td></tr>
<tr><td>2</td><td>26142</td><td>99</td><td>15</td><td>17</td><td>21</td><td>27</td><td>30</td><td>14</td><td>2026-12-11</td></tr></table>`
// 26142 行红球 99 越界 → 该行必须被丢弃
const shellHtml = `<div>captcha</div>` // 反爬壳页
const dltHtml = `<table id="tablelist"><tr><td>2</td><td>26144</td><td>11</td><td>23</td><td>24</td><td>26</td><td>31</td><td>06</td><td>12</td><td>2026-12-16</td></tr></table>`

describe('parseSsqTable', () => {
  it('parses valid rows in DOM order, dropping out-of-range rows', () => {
    expect(parseSsqTable(ssqHtml)).toEqual([
      { issue: '26144', red: [10, 13, 27, 30, 31, 32], blue: 8 },
      { issue: '26143', red: [7, 15, 17, 21, 27, 30], blue: 14 },
    ])
  })

  it('returns [] for a shell/captcha page with no table', () => {
    expect(parseSsqTable(shellHtml)).toEqual([])
  })

  it('drops the whole row when a red-ball cell is non-numeric', () => {
    const nanHtml = `<table id="tablelist"><tr><td>2</td><td>26144</td><td>10</td><td>abc</td><td>27</td><td>30</td><td>31</td><td>32</td><td>08</td><td>2026-12-15</td></tr></table>`
    expect(parseSsqTable(nanHtml)).toEqual([])
  })
})

describe('parseDltTable', () => {
  it('parses front 5 + back 2 in DOM order', () => {
    expect(parseDltTable(dltHtml)).toEqual([
      { issue: '26144', front: [11, 23, 24, 26, 31], back: [6, 12] },
    ])
  })

  it('returns [] for a shell page', () => {
    expect(parseDltTable(shellHtml)).toEqual([])
  })
})

describe('mergeByIssue', () => {
  it('dedupes by issue (incoming wins), sorted by issue number descending', () => {
    const merged = mergeByIssue(
      [
        { issue: '100', red: [1], blue: 1 },
        { issue: '99', red: [2], blue: 2 },
      ],
      [{ issue: '100', red: [3], blue: 3 }],
    )
    expect(merged).toHaveLength(2)
    expect(merged[0]).toEqual({ issue: '100', red: [3], blue: 3 })
    expect(merged[1]).toEqual({ issue: '99', red: [2], blue: 2 })
  })
})
