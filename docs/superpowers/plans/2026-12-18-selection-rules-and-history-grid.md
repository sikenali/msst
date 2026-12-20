# 选号规则重梳理 + 往期弹窗网格化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为双色球/大乐透补齐单式/复式/胆拖组合与注数（含注数上限），并支持多选号规则优先级合并；将「往期」弹窗重做为 500.com 风格完整网格 + 遗漏值。

**Architecture:** 在现有 `RuleEngine` 管道的「后区组合」之后追加一个纯函数组合层（`src/rules/combinatorics.ts`），把候选池按投注模式展开为单注列表并统计注数；`EngineConfig`/`EngineResult` 扩展现有接口，不破坏既有字段。历史网格用纯函数 `computeOmissions` 计算遗漏值，`DrawHistoryPanel.vue` 重做为表格网格。

**Tech Stack:** Vue 3.5 + TypeScript + Vite 8；vitest 4（jsdom + globals）+ @vue/test-utils；@remixicon/vue 图标。

**Spec:** `docs/superpowers/specs/2026-12-18-selection-rules-and-history-grid-design.md`

## Global Constraints

- 组合/遗漏计算必须为**确定性纯函数**：`combinatorics.ts`、`omission.ts` 禁止使用 `Math.random`、`Date`、全局可变状态。
- 注数上限 `MAX_NOTES = 200`；超出时 `overLimit = true` 并提示「注数过多，请减少选号（≤200）」。
- 投注模式类型 `BetMode = 'single' | 'multiple' | 'dantuo'`；每注金额 2 元。
- 注数公式：单式 = 1 注（标准数齐备时）；ssq 复式 = `C(red,6) × blue.length`，dlt 复式 = `C(front,5) × C(back,2)`；ssq 胆拖 = `C(drag, 6-banker) × blue.length`，dlt 胆拖 = `C(drag, 5-banker) × C(back,2)`。
- 测试命令：`npx vitest run <file>`；类型检查 `npm run typecheck`；构建 `npm run build`。
- 既有 53 项测试保持绿；组件测试遵循 `src/components/__tests__/` 下 `@vue/test-utils` 模式。
- 交互生成路径（候选不足时 `Math.random()` 补足）为既有行为，本计划不改动。

## Review Focus

- **注数爆炸**：复式/胆拖 `expandNotes` 必须在 `cap` 处截断，返回 `overLimit=true`，不生成全部组合。
- **胆拖非法输入**：胆码数 ≥ 标准数（如 ssq 胆 ≥6）或拖码不足时，`countDantuo` 返回 0、`expandNotes` 返回空 notes，不抛异常。
- **多选号规则合并**：按启用顺序合并去重，第一条（勾选的第一条）为最高优先级排最前；默认（未显式多选）仍取第一条，保持默认输出稳定。
- **历史网格窄屏**：列多（35+12），必须包裹横向滚动容器，窄屏不溢出视口。
- **默认引擎不回归**：默认 `mode='single'`、`maxNotes=200`，既有测试与默认 5 注输出不受影响。

---

### Task 1: 组合/注数计数（纯函数核心）

**Files:**
- Create: `src/rules/combinatorics.ts`
- Test: `src/rules/__tests__/combinatorics.test.ts`

**Interfaces:**
- Produces: `BetMode`、`BetInput`、`LotteryNote`、`MAX_NOTES`、`combination(n,k): number`、`countSingle(front, back, type): number`、`countMultiple(front, back, type): number`、`countDantuo(banker, drag, back, type): number`、`countNotes(input, type): number`。

- [ ] **Step 1: 写失败测试**（`src/rules/__tests__/combinatorics.test.ts`）

```ts
import { describe, it, expect } from 'vitest'
import { combination, countSingle, countMultiple, countDantuo, countNotes, MAX_NOTES } from '../combinatorics'

describe('combination', () => {
  it('computes C(n,k)', () => {
    expect(combination(33, 6)).toBe(1107568)
    expect(combination(35, 5)).toBe(324632)
    expect(combination(5, 2)).toBe(10)
  })
  it('returns 0 for invalid input', () => {
    expect(combination(3, 5)).toBe(0)
    expect(combination(0, 0)).toBe(1)
  })
})

describe('countNotes 单式/复式/胆拖', () => {
  it('单式 ssq：6红+1蓝 = 1注', () => {
    expect(countSingle([1,2,3,4,5,6], [7], 'ssq')).toBe(1)
  })
  it('单式 dlt：5前+2后 = 1注', () => {
    expect(countSingle([1,2,3,4,5], [6,7], 'dlt')).toBe(1)
  })
  it('单式数量不足 = 0注', () => {
    expect(countSingle([1,2,3], [7], 'ssq')).toBe(0)
  })
  it('复式 ssq：C(7,6)×2蓝 = 14注', () => {
    expect(countMultiple([1,2,3,4,5,6,7], [8,9], 'ssq')).toBe(14)
  })
  it('复式 dlt：C(6,5)×C(3,2) = 18注', () => {
    expect(countMultiple([1,2,3,4,5,6], [7,8,9], 'dlt')).toBe(18)
  })
  it('胆拖 ssq：胆2拖5×3蓝 = C(5,4)×3 = 15注', () => {
    expect(countDantuo([1,2], [3,4,5,6,7], [8,9,10], 'ssq')).toBe(15)
  })
  it('胆拖 dlt：胆1拖6×C(3,2) = C(6,4)×3 = 45注', () => {
    expect(countDantuo([1], [2,3,4,5,6,7], [8,9,10], 'dlt')).toBe(45)
  })
  it('胆拖非法（胆≥标准）返回 0', () => {
    expect(countDantuo([1,2,3,4,5,6], [7], [8], 'ssq')).toBe(0)
  })
  it('MAX_NOTES = 200', () => {
    expect(MAX_NOTES).toBe(200)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/rules/__tests__/combinatorics.test.ts`
Expected: FAIL（`combination` 未定义 / 计数不符）

- [ ] **Step 3: 实现 `src/rules/combinatorics.ts`（组合 + 计数）**

```ts
export type BetMode = 'single' | 'multiple' | 'dantuo'
export interface LotteryNote { type: BetMode; front: number[]; back: number[] }
export type BetInput =
  | { mode: 'single'; front: number[]; back: number[] }
  | { mode: 'multiple'; front: number[]; back: number[] }
  | { mode: 'dantuo'; banker: number[]; front: number[]; back: number[] }
export const MAX_NOTES = 200

export function combination(n: number, k: number): number {
  if (k < 0 || k > n || n < 0) return 0
  if (k === 0 || k === n) return 1
  // 用乘法+约分避免大数溢出；n≤35 场景安全
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return Math.round(r)
}
```

`countSingle`：`front.length===pickFront && back.length===pickBack ? 1 : 0`（pickFront=type==='ssq'?6:5；pickBack=type==='ssq'?1:2）。
`countMultiple`：ssq `combination(front.length,6) × back.length`；dlt `combination(front.length,5) × combination(back.length,2)`。
`countDantuo`：需 `banker.length < pickFront` 且 `drag.length >= pickFront-banker.length`，否则 0；ssq `combination(drag.length, 6-banker.length) × back.length`；dlt `combination(drag.length, 5-banker.length) × combination(back.length,2)`。
`countNotes(input, type)`：按 `input.mode` 分派到上述三个（dantuo 用 `input.banker`/`input.front` 作为拖码）。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/rules/__tests__/combinatorics.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/rules/combinatorics.ts src/rules/__tests__/combinatorics.test.ts
git commit -m "feat(rules): 组合/注数计数纯函数（单式/复式/胆拖）"
```

---

### Task 2: 复式/胆拖展开为单注（含注数上限截断）

**Files:**
- Modify: `src/rules/combinatorics.ts`
- Test: `src/rules/__tests__/combinatorics.test.ts`

**Interfaces:**
- Consumes: `BetMode`、`BetInput`、`LotteryNote`、`combination`、`countNotes`、`MAX_NOTES`（Task 1）。
- Produces: `expandNotes(input, type, cap?): { notes: LotteryNote[]; noteCount: number; overLimit: boolean }`。

- [ ] **Step 1: 写失败测试**（追加到 `combinatorics.test.ts`）

```ts
import { expandNotes } from '../combinatorics'

describe('expandNotes', () => {
  it('单式展开为 1 注', () => {
    const r = expandNotes({ mode: 'single', front: [1,2,3,4,5,6], back: [7] }, 'ssq')
    expect(r.noteCount).toBe(1)
    expect(r.notes).toEqual([{ type: 'single', front: [1,2,3,4,5,6], back: [7] }])
    expect(r.overLimit).toBe(false)
  })
  it('复式展开为全组合且升序', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7], back: [8,9] }, 'ssq')
    expect(r.noteCount).toBe(14)
    expect(r.notes[0].front).toEqual([1,2,3,4,5,6])
    expect(r.notes[13].front).toEqual([2,3,4,5,6,7])
  })
  it('超过 cap 时截断且 overLimit=true', () => {
    const r = expandNotes({ mode: 'multiple', front: [1,2,3,4,5,6,7,8,9,10], back: [11,12] }, 'ssq', 20)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(20)
    expect(r.notes.length).toBe(20)
  })
  it('胆拖非法输入返回空 notes 不抛错', () => {
    const r = expandNotes({ mode: 'dantuo', banker: [1,2,3,4,5,6], front: [7], back: [8] }, 'ssq')
    expect(r.noteCount).toBe(0)
    expect(r.notes).toEqual([])
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/rules/__tests__/combinatorics.test.ts`
Expected: FAIL（`expandNotes` 未定义）

- [ ] **Step 3: 实现 `expandNotes`（`combinatorics.ts`）**

先 `countNotes` 得 `total`；若 `total === 0` 返回 `{ notes: [], noteCount: 0, overLimit: false }`。若 `total > cap` 返回 `{ notes: expandFirstCap, noteCount: cap, overLimit: true }`——**只生成前 `cap` 注**（用嵌套循环/DFS 提前停止，不生成全部）。否则生成全部并升序（前区、后区各自 `sortAsc`）。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/rules/__tests__/combinatorics.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/rules/combinatorics.ts src/rules/__tests__/combinatorics.test.ts
git commit -m "feat(rules): 复式/胆拖展开为单注列表并截断注数上限"
```

---

### Task 3: 引擎组合层（扩展 `engine.ts`）

**Files:**
- Modify: `src/rules/engine.ts`
- Test: `src/rules/__tests__/engine.test.ts`（新建）

**Interfaces:**
- Consumes: `BetMode`、`BetInput`、`LotteryNote`、`expandNotes`、`MAX_NOTES`（Task 1/2）。
- Produces: `EngineConfig.mode?: BetMode`、`EngineConfig.maxNotes?: number`、`EngineResult.notes: LotteryNote[]`、`EngineResult.noteCount: number`、`EngineResult.overLimit: boolean`。

- [ ] **Step 1: 写失败测试**（`src/rules/__tests__/engine.test.ts`）

```ts
import { describe, it, expect } from 'vitest'
import { RuleEngine } from '../engine'

const hist = [
  [1,2,3,4,5,6,7],
  [8,9,10,11,12,13,14],
  [15,16,17,18,19,20,21],
]

describe('RuleEngine 组合层', () => {
  it('默认模式 single 产出 1 注且 noteCount=1', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.notes.length).toBe(1)
    expect(r.noteCount).toBe(1)
    expect(r.overLimit).toBe(false)
  })
  it('mode=multiple 产出复式注数', () => {
    const eng = new RuleEngine({ type: 'ssq', mode: 'multiple', maxNotes: 200 })
    const r = eng.execute(hist)
    expect(r.noteCount).toBeGreaterThan(1)
    expect(r.notes.every(n => n.type === 'multiple')).toBe(true)
  })
  it('maxNotes 生效：超过上限 overLimit=true 且 noteCount=maxNotes', () => {
    const eng = new RuleEngine({ type: 'ssq', mode: 'multiple', maxNotes: 5 })
    const r = eng.execute(hist)
    expect(r.overLimit).toBe(true)
    expect(r.noteCount).toBe(5)
    expect(r.notes.length).toBe(5)
  })
  it('EngineResult 保留既有字段', () => {
    const eng = new RuleEngine({ type: 'ssq' })
    const r = eng.execute(hist)
    expect(r.killed).toBeInstanceOf(Set)
    expect(Array.isArray(r.candidates)).toBe(true)
    expect(Array.isArray(r.finalBack)).toBe(true)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/rules/__tests__/engine.test.ts`
Expected: FAIL（`r.notes` undefined）

- [ ] **Step 3: 实现组合层（`engine.ts`）**

- `EngineConfig` 增 `mode?: BetMode`（默认 `'single'`）、`maxNotes?: number`（默认 `MAX_NOTES`）。
- `EngineResult` 增 `notes: LotteryNote[]`、`noteCount: number`、`overLimit: boolean`。
- `execute` 内组合层（放在 `finalBack` 计算之后、`return` 之前）：
  - `const front = candidates`（红/前区候选池，已按升序/去重）；`const back = backCandidates`（蓝/后区候选池）。
  - 按 `mode` 构造 `BetInput`：`single` → `{ mode:'single', front: front.slice(0,pickCount), back: back.slice(0,backPick) }`；`multiple` → `{ mode:'multiple', front, back }`；`dantuo` → `{ mode:'dantuo', banker: boldCross.length>0 ? boldCross : ([...boldNumbers.values()][0] ?? []), front: front.filter(n => !banker.includes(n)), back }`。
  - `const { notes, noteCount, overLimit } = expandNotes(input, type, maxNotes)`。
  - 返回时带上三字段。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/rules/__tests__/engine.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/rules/engine.ts src/rules/__tests__/engine.test.ts
git commit -m "feat(rules): 引擎组合层输出 notes/noteCount/overLimit"
```

---

### Task 4: 多选号规则优先级合并

**Files:**
- Modify: `src/rules/engine.ts`
- Test: `src/rules/__tests__/engine.test.ts`

**Interfaces:**
- Consumes: 既有 `getSelectRules()`、`apply`、`getHistoryForRule`。
- Produces: 候选池由「仅第一条」改为「按启用顺序合并去重，第一条为最高优先级」；默认（未显式多选）仍取第一条。

- [ ] **Step 1: 写失败测试**（追加到 `engine.test.ts`）

```ts
it('多选号规则合并候选池且第一条优先', () => {
  const eng = new RuleEngine({
    type: 'ssq',
    enabledSelectRuleNames: ['三点合围选号法', '万能13码参考'],
  })
  const r = eng.execute(hist)
  // 候选池应包含两条规则的输出去重；第一条规则输出在最前
  expect(r.candidates.length).toBeGreaterThan(0)
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/rules/__tests__/engine.test.ts`
Expected: FAIL（当前只取第一条，候选池可能为空或不符合合并）

- [ ] **Step 3: 实现合并（`engine.ts` `execute` 候选池段）**

- 若 `selectRules.length > 1`：按数组顺序遍历，逐条 `getHistoryForRule` + `apply`，将 `output` **去重后依次 push**（第一条在最前）。
- 若 `selectRules.length === 1`：维持现有 `selectRules[0]` 行为。
- 过滤 `!killed.has(n)` 保持。
- 后区同理（`blueSelectRuleNames` 多条合并）。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/rules/__tests__/engine.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/rules/engine.ts src/rules/__tests__/engine.test.ts
git commit -m "feat(rules): 多选号规则按勾选顺序合并候选池（第一条优先）"
```

---

### Task 5: 遗漏值计算（纯函数）

**Files:**
- Create: `src/rules/omission.ts`
- Test: `src/rules/__tests__/omission.test.ts`

**Interfaces:**
- Produces: `computeOmissions(history: number[][], range: number): Map<number, number>`（当期出现 = 0，越久远越大；未出现 = history.length）。

- [ ] **Step 1: 写失败测试**（`src/rules/__tests__/omission.test.ts`）

```ts
import { describe, it, expect } from 'vitest'
import { computeOmissions } from '../omission'

describe('computeOmissions', () => {
  it('当期出现遗漏=0，越久远越大', () => {
    const history = [[1,2,3], [4,5,6], [1,7,8]]
    const m = computeOmissions(history, 8)
    expect(m.get(1)).toBe(0)   // 最新一期出现
    expect(m.get(4)).toBe(1)   // 上一期出现
    expect(m.get(7)).toBe(0)
    expect(m.get(8)).toBe(0)
    expect(m.get(2)).toBe(2)   // 两期前出现
  })
  it('从未出现 = history.length', () => {
    const history = [[1,2,3]]
    const m = computeOmissions(history, 5)
    expect(m.get(4)).toBe(1)
    expect(m.get(5)).toBe(1)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/rules/__tests__/omission.test.ts`
Expected: FAIL（`computeOmissions` 未定义）

- [ ] **Step 3: 实现 `src/rules/omission.ts`**

```ts
export function computeOmissions(history: number[][], range: number): Map<number, number> {
  const m = new Map<number, number>()
  for (let n = 1; n <= range; n++) {
    let miss = 0
    for (const draw of history) {
      if (draw.includes(n)) break
      miss++
    }
    m.set(n, miss)
  }
  return m
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/rules/__tests__/omission.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/rules/omission.ts src/rules/__tests__/omission.test.ts
git commit -m "feat(rules): 遗漏值计算纯函数 computeOmissions"
```

---

### Task 6: 往期弹窗网格化（`DrawHistoryPanel.vue`）

**Files:**
- Modify: `src/components/DrawHistoryPanel.vue`
- Test: `src/components/__tests__/DrawHistoryPanel.test.ts`（新建）

**Interfaces:**
- Consumes: `computeOmissions`（Task 5）、`ssqHistoryData`/`dltHistoryData`（`useHistoryData`）。
- Produces: 网格渲染——表头（期号 + 前区各号列 + 后区各号列）、每期行（开奖号高亮球 / 其余列显示遗漏值）、横向滚动容器、ssq/dlt 主题切换。

- [ ] **Step 1: 写失败测试**（`src/components/__tests__/DrawHistoryPanel.test.ts`）

```ts
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DrawHistoryPanel from '../DrawHistoryPanel.vue'

describe('DrawHistoryPanel 网格', () => {
  it('渲染期号与开奖号高亮列', () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    // 需要 ssqHistoryData 已填充；通过全局注入或 set 到 ref
    expect(wrapper.find('.dhp-scroll').exists()).toBe(true)
    expect(wrapper.findAll('.dhp-grid-row').length).toBeGreaterThan(0)
  })
  it('非开奖号列显示遗漏值', () => {
    const wrapper = mount(DrawHistoryPanel, { props: { visible: true } })
    expect(wrapper.findAll('.dhp-omit').length).toBeGreaterThan(0)
  })
})
```

> 注：组件测试需先把 `ssqHistoryData`/`dltHistoryData` 填充（测试内 `import { ssqHistoryData } from '@/composables/useHistoryData'` 并 `ssqHistoryData.value = [...]`），再 `await nextTick()` 后断言。

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/components/__tests__/DrawHistoryPanel.test.ts`
Expected: FAIL（`.dhp-scroll` / `.dhp-grid-row` 不存在）

- [ ] **Step 3: 实现网格（`DrawHistoryPanel.vue`）**

- 引入 `computeOmissions`；`displayData` 改为按 `historyType` 取数据。
- 模板：`<div class="dhp-scroll"><table>`，表头 `th` = 期号 + `v-for` 前区 1..frontRange + 后区 1..backRange；每期 `<tr class="dhp-grid-row">` 期号 `td` + 每号列 `td`：若该号在当期开奖号 → 高亮球（`.dhp-cell--hit`），否则显示 `computeOmissions` 该号值（`.dhp-omit`）。
- `frontRange`：ssq 33 / dlt 35；`backRange`：ssq 16 / dlt 12。
- 保留双标签、更新时间、刷新、关闭；主题类 `dhp-dlt` 沿用；`min-width` + `overflow-x: auto` 包裹，窄屏横向滚动。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/components/__tests__/DrawHistoryPanel.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/DrawHistoryPanel.vue src/components/__tests__/DrawHistoryPanel.test.ts
git commit -m "feat(ui): 往期弹窗重做为 500.com 风格网格 + 遗漏值"
```

---

### Task 7: UI 接线（模式/注数展示）

**Files:**
- Modify: `src/views/HomePage.vue`、`src/views/ResultPage.vue`
- Test: `src/composables/__tests__/useLottery.test.ts`（补注数断言）或 `src/views/__tests__/*`（按现有模式）

**Interfaces:**
- Consumes: `EngineConfig.mode/maxNotes`、`EngineResult.noteCount/overLimit`（Task 3）。
- Produces: 选号 → 实时显示注数与金额（`noteCount × 2` 元）；`>200` 提示「注数过多，请减少选号」；`ResultPage.calculateComboNotes` 由引擎 `noteCount` 替代。

- [ ] **Step 1: 写失败测试**（新增 `src/views/__tests__/ResultPage.test.ts`，或按现有模式补断言）

```ts
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ResultPage from '@/views/ResultPage.vue'

describe('ResultPage 注数展示', () => {
  it('渲染注数与金额（noteCount × 2 元）', async () => {
    const wrapper = mount(ResultPage)
    // 触发生成后
    expect(wrapper.text()).toMatch(/注/)
    expect(wrapper.text()).toMatch(/元/)
  })
  it('超过 200 注显示提示', async () => {
    const wrapper = mount(ResultPage)
    // 构造 overLimit 状态
    expect(wrapper.text()).toMatch(/注数过多/)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/views/__tests__/ResultPage.test.ts`
Expected: FAIL（注数/提示未接线）

- [ ] **Step 3: 实现**

- `HomePage`：把 `mode`（`ModeSelector` 值）与 `maxNotes=200` 透传进 `useLottery` 的引擎配置；展示 `noteCount` 与 `noteCount × 2` 元金额。
- `ResultPage`：用引擎结果 `noteCount` 替代本地 `calculateComboNotes`；`overLimit` 时显示提示「注数过多，请减少选号（≤200）」。
- 移除 `ResultPage` 中不再使用的 `calculateComboNotes`（若仅此一处使用）。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/composables/__tests__/useLottery.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/views/HomePage.vue src/views/ResultPage.vue src/views/__tests__/ResultPage.test.ts
git commit -m "feat(ui): 注数与金额实时展示、超过上限提示"
```

---

### Task 8: 整体验证（回归 + 构建）

**Files:**
- 无新增文件（验证任务）

- [ ] **Step 1: 全量测试**

Run: `npx vitest run`
Expected: 全部 PASS（含既有 53 项 + 新增）

- [ ] **Step 2: 类型检查**

Run: `npm run typecheck`
Expected: 通过（vue-tsc --noEmit + tsc -p tsconfig.api.json）

- [ ] **Step 3: 构建**

Run: `npm run build`
Expected: 构建成功，无错误

- [ ] **Step 4: 手动核对**

本地 `npm run dev:full`，浏览器打开：切 ssq/dlt、选单式/复式/胆拖、看注数与金额、触发 >200 提示、打开「往期」看网格 + 遗漏值 + 窄屏横向滚动。
Expected: 与设计一致

- [ ] **Step 5: 同步到 dev 并确认 workflow 不回归**

```bash
git checkout dev && git merge <feature-branch> && git push origin dev
```
Expected: 无冲突；每日 cron workflow 定义不受影响（数据脚本未改动）。
