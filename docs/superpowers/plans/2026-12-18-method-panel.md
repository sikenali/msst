# 选号方法面板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增 `/method-panel` 选号方法面板（方法 1-10 + 现有规则库），开关互斥接入首页主生成流程，使生成的号码按启用方法规则推荐。

**Architecture:** 新建独立方法模块层 `src/rules/methodPanel/`（每种方法一个纯函数模块，复用现有 `headTailDiffTailKill`/`fiveRowSevenColKill`/`headTailSumZoneSelect` 或新写）+ 新建 `src/three/methodBuilders.ts`（10 个 3D 构建器复用现有 `DiagramScene` 原语）+ 新建 `src/views/MethodPanel.vue`（左侧列表/右侧图+规则+互斥开关）+ 新建 `src/composables/useMethodPanel.ts`（全局 activeMethodId，localStorage 持久化）+ 改 `src/composables/useLottery.ts`（面板方法作为候选源/杀号源注入主生成）。

**Tech Stack:** Vue 3 + TypeScript + Vite + Three.js + Vitest + @vue/test-utils(jsdom)。

**Spec:** `docs/superpowers/specs/2026-12-18-method-panel-design.md`

## Global Constraints

- 规则推导部分为纯函数、可单测、**不含 `Math.random`**（确定性）；仅候选池不足随机补齐时才随机。
- 面板方法 `killed` **只并入主区（红球/前区 range 33/35）**，不并入蓝球/后区（16/12），避免泄漏。
- 彩种适用范围：方法 1-5、7、8、10 `appliesTo:['ssq','dlt']`（对称轴/区间带按 `range` 推导）；方法 6 `['dlt']`；方法 9 `['ssq']`。
- 3D 图形统一铺 XZ 平面（y=0），颜色取 `THEME`（`@/three/theme`），复用 `addBall/addHalo/addGlowRing/addBar/addFlatLabel/addPlatform`（`@/three/builders`）。
- 复用 `getHistoryDraws`（`@/composables/useHistoryData`）、`getMainNums`（`@/rules/base`）、`Toast` 组件；不重复造基础设施。
- `useLottery.ts` 的 `generateSSQ/generateDLT` 签名不变；面板方法作为额外层注入，不覆盖 `selectRuleNames/killRuleNames`。
- 方法模块 `id` 唯一；`methodPanelMethods` 数组顺序即面板左侧列表顺序（按类别分组）。

## Review Focus

1. **杀号不泄漏到蓝球/后区**：方法 1-10 都是主区方法，其 `killed` 只并入主区调用；`generateSSQ/generateDLT` 对蓝球/后区 `getKilledSet(16/12)` 不得包含面板方法的 killed。→ Task 16 断言蓝球池不受面板 killed 影响。
2. **彩种不适用回退 + 提示**：DLT 专属方法 6 在 SSQ 页启用，生成时 `getMethodPanelSource('ssq')` 返回 `notApplicable:true` 且不改变候选/杀号，触发 toast。→ Task 16 测试。
3. **互斥 + 持久化**：设 A 再设 B → 仅 B 生效；刷新（重新初始化）从 localStorage 恢复；清空为 ''。→ Task 14 测试。
4. **候选池优先于引擎/随机**：面板方法为 select 时，其 `candidates` 作为主候选源，生成号码尽量取自该池。→ Task 16 测试。
5. **现有规则库方法复用而非重写**：`existingRuleName` 的方法 `apply` 转发到现有规则，不重复实现。→ Task 12 测试。

---

### Task 1: 方法模块类型与注册表骨架

**Files:**
- Create: `src/rules/methodPanel/types.ts`
- Create: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/registry.test.ts`

**Interfaces:**
- Produces: `MethodKind`, `MethodResult`, `MethodModule`, `LegendItem`（types.ts）；`methodPanelMethods: MethodModule[]`、`getMethodModule(id: string): MethodModule | undefined`（index.ts）

- [ ] **Step 1: Write the failing test**

```ts
// src/rules/methodPanel/__tests__/registry.test.ts
import { describe, it, expect } from 'vitest'
import { methodPanelMethods, getMethodModule } from '../index'

describe('methodPanel registry', () => {
  it('starts empty and returns undefined for unknown id', () => {
    expect(methodPanelMethods).toEqual([])
    expect(getMethodModule('nope')).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/registry.test.ts`
Expected: FAIL（index.ts 不存在）

- [ ] **Step 3: Create `src/rules/methodPanel/types.ts`**

```ts
import type { LotteryType } from '@/rules/types'
import type { DiagramBuilder } from '@/three/scene'

export type MethodKind = 'select' | 'kill'
export interface LegendItem { label: string; color: string }
export interface MethodResult {
  candidates?: number[]
  killed?: Set<number>
  blueCandidates?: number[]
  blueKilled?: Set<number>
  note: string
}
export interface MethodModule {
  id: string
  no: number
  title: string
  category: string
  kind: MethodKind
  appliesTo: LotteryType[]
  source: 'doc' | 'existing'
  existingRuleName?: string
  principle: string
  legend: LegendItem[]
  note: string
  apply(history: number[][], type: LotteryType): MethodResult
}
```

- [ ] **Step 4: Create `src/rules/methodPanel/index.ts`**

```ts
import type { MethodModule } from './types'

export * from './types'
export const methodPanelMethods: MethodModule[] = []
export function getMethodModule(id: string): MethodModule | undefined {
  return methodPanelMethods.find(m => m.id === id)
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/registry.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method module types + registry"
```

---

### Task 2: 方法 1 首尾合跨杀号（复用跨尾半）

**Files:**
- Create: `src/rules/methodPanel/headTailCrossKill.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/headTailCrossKill.test.ts`

**Interfaces:**
- Consumes: `MethodModule`, `MethodResult`（Task 1）；`getMainNums`（`@/rules/base`）；`headTailDiffTailKill`（`@/rules/kill/headTailKill`）
- Produces: `headTailCrossKill: MethodModule`（id `'head-tail-cross'`，no 1，appliesTo `['ssq','dlt']`，kind kill）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { headTailCrossKill } from '../headTailCrossKill'

describe('method 1 head-tail-cross kill', () => {
  it('kills 合尾 and 跨尾 whole tails for SSQ example 02/32', () => {
    // history[0] 最新一期：主区升序后龙头 02、凤尾 32
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = headTailCrossKill.apply(history, 'ssq')
    // 合尾=(2+32)%10=4，跨尾=(32-2)%10=0 → 杀尾 4 和 0 全部号
    expect(r.killed).toContain(4)
    expect(r.killed).toContain(14)
    expect(r.killed).toContain(24)
    expect(r.killed).toContain(10)
    expect(r.killed).toContain(20)
    expect(r.killed).toContain(30)
    expect(r.killed!.size).toBe(6)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/headTailCrossKill.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: Implement `headTailCrossKill.ts`**

`apply(history, type)`: `const main = getMainNums(history[0], type).sort(...)`；`head=main[0]`, `tail=main[last]`；`合尾=(head+tail)%10`, `跨尾=(tail-head)%10`；`killed = all n in 1..range where n%10===合尾 || n%10===跨尾`。若 `history.length===0` 返回空 killed + note。**复用**：可调用 `headTailDiffTailKill.apply(history, range, type)` 求跨尾半，再并入合尾半（新写）。`note` 形如 `合尾 X + 跨尾 Y → 杀 Z 码`。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/headTailCrossKill.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**

```ts
import { headTailCrossKill } from './headTailCrossKill'
export const methodPanelMethods: MethodModule[] = [headTailCrossKill]
```

- [ ] **Step 6: Run registry test + commit**

Run: `npx vitest run src/rules/methodPanel/__tests__/registry.test.ts src/rules/methodPanel/__tests__/headTailCrossKill.test.ts`
Expected: PASS

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 1 head-tail cross kill"
```

---

### Task 3: 方法 2 同位叠加（黄金胆尾）

**Files:**
- Create: `src/rules/methodPanel/positionTailOverlay.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/positionTailOverlay.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`（`@/rules/base`）
- Produces: `positionTailOverlay: MethodModule`（id `'position-tail-overlay'`，no 2，appliesTo `['ssq','dlt']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { positionTailOverlay } from '../positionTailOverlay'

describe('method 2 position-tail overlay', () => {
  it('picks the most-frequent position-sum tail as golden tail candidates', () => {
    // 需要 >=3 期。上上期、上期 6 红升序同位相加取个位。
    const history = [
      [2, 8, 14, 20, 26, 32, 5],   // 最新
      [1, 7, 13, 19, 25, 31, 6],   // 上期
      [3, 9, 15, 21, 27, 33, 7],   // 上上期（供连续 3 期检查）
    ]
    const r = positionTailOverlay.apply(history, 'ssq')
    // 同位和：1+2=3,7+8=15,13+14=27,19+20=39,25+26=51,31+32=63 → 尾 3,5,7,9,1,3；3 出现 2 次最多
    expect(r.candidates).toEqual([3, 13, 23, 33])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/positionTailOverlay.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `positionTailOverlay.ts`**

`apply`: 需 `history.length>=2`，否则空 candidates + note。取 `a=getMainNums(history[1],type)`、`b=getMainNums(history[0],type)`，各升序，`picks=Math.min(a.length,b.length)`。对 `i in 0..picks-1`：`tail=(a[i]+b[i])%10`，计数。黄金胆尾 = 计数最大者；**并列取近 3 期该尾更热（近 3 期各期该尾出现次数总和更大，仍并列取尾小者）**。`candidates = 1..range 中 n%10===goldenTail`。若 `history.length>=4`：对某尾连续 3 期未露面则剔除（candidates 过滤）。`note` 含黄金胆尾。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/positionTailOverlay.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**（追加到数组）
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 2 position-tail overlay"
```

---

### Task 4: 方法 3 凤尾÷龙头余数尾

**Files:**
- Create: `src/rules/methodPanel/tailRemainder.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/tailRemainder.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`（`@/rules/base`）
- Produces: `tailRemainder: MethodModule`（id `'tail-remainder'`，no 3，appliesTo `['ssq','dlt']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { tailRemainder } from '../tailRemainder'

describe('method 3 tail remainder', () => {
  it('candidates are the remainder-tail numbers (32÷2=16 rem 0 → tail 0)', () => {
    const history = [[2, 8, 12, 20, 26, 32, 5]]
    const r = tailRemainder.apply(history, 'ssq')
    expect(r.candidates).toEqual([10, 20, 30])
  })
  it('head=01 时余数恒 0，note 提示防守', () => {
    const history = [[1, 8, 12, 20, 26, 32, 5]]
    const r = tailRemainder.apply(history, 'ssq')
    expect(r.note).toContain('防守')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/tailRemainder.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `tailRemainder.ts`**

`apply`: 需 `history.length>=1`，否则空 + note。`main` 升序，`head=main[0]`, `tail=main[last]`。`rem = tail % head`（若 head 为 0 不可能，min=1）；`focusTail = rem % 10`。`candidates = 1..range 中 n%10===focusTail`。若 `head===1`（rem 恒 0）`note` 加"龙头为 01，余数恒 0，只作防守"。`note` 含 `凤尾 X ÷ 龙头 Y = 余 Z → 重点尾 T`。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/tailRemainder.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 3 tail remainder"
```

---

### Task 5: 方法 4 除7余数杀号

**Files:**
- Create: `src/rules/methodPanel/sevenRemainderKill.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/sevenRemainderKill.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`（`@/rules/base`）
- Produces: `sevenRemainderKill: MethodModule`（id `'seven-remainder'`，no 4，appliesTo `['ssq','dlt']`，kind kill）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { sevenRemainderKill } from '../sevenRemainderKill'

describe('method 4 seven-remainder kill', () => {
  it('kills the least-frequent remainder group (7,14,21,28) when it never appears', () => {
    // 10 期全避开除7余0组（7/14/21/28）
    const history = Array.from({ length: 10 }, () => [1, 2, 3, 4, 5, 6, 8])
    const r = sevenRemainderKill.apply(history, 'ssq')
    expect(r.killed).toContain(7)
    expect(r.killed).toContain(14)
    expect(r.killed).toContain(21)
    expect(r.killed).toContain(28)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/sevenRemainderKill.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `sevenRemainderKill.ts`**

`apply`: 需 `history.length>=3`，否则空 + note。`groups[0..6]`：`g[n%7].push(n)`（n in 1..range）。近 10 期（`history.slice(0,10)`）每组出号次数 `counts[g]`。休眠组 = `counts` 最小者（并列取组号小者）。`killed = groups[休眠组]`。若该组近 3 期出号数为 0 且次冷组近 3 期也为 0 → 并入次冷组（最多 2 组）。`note` 含"休眠组 = 余 X"。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/sevenRemainderKill.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 4 seven-remainder kill"
```

---

### Task 6: 方法 5 替数围红

**Files:**
- Create: `src/rules/methodPanel/substituteRing.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/substituteRing.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`, `numFreq`（`@/rules/base`）
- Produces: `substituteRing: MethodModule`（id `'substitute-ring'`，no 5，appliesTo `['ssq','dlt']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { substituteRing } from '../substituteRing'

describe('method 5 substitute-ring', () => {
  it('picks 4 core substitute-tail numbers + 1 repeat + 1 neighbor, all in range', () => {
    const history = [
      [2, 8, 14, 20, 26, 32, 5],
      [1, 7, 13, 19, 25, 31, 6],
      [3, 9, 15, 21, 27, 33, 7],
    ]
    const r = substituteRing.apply(history, 'ssq')
    // 上期尾 2,8,4,0,6,2 → 替尾 7,3,9,5,1,7 → 替尾集 {7,3,9,5,1}
    const subTails = new Set([7, 3, 9, 5, 1])
    expect(r.candidates!.length).toBeGreaterThanOrEqual(4)
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    // 至少 4 个来自替尾号
    const fromSub = r.candidates!.filter(n => subTails.has(n % 10))
    expect(fromSub.length).toBeGreaterThanOrEqual(4)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/substituteRing.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `substituteRing.ts`**

`apply`: 需 `history.length>=1`，否则空 + note。上期主区尾数 `tails`；替尾集 `sub = new Set(tails.map(t => (t + 5) % 10))`。候选号 = `1..range 中 n%10 ∈ sub`，按近 10 期 `numFreq` 降序（热替优先），取前 4 为核心。再叠加上期重号（近 10 期频次最高的 1 个上期号）+ 邻号（上期某号 ±1，范围合法且未选，取 1 个）。`candidates = unique(core ∪ 重号 ∪ 邻号)` 升序，若不足 6 从剩余替尾号补齐。`note` 含替尾集。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/substituteRing.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 5 substitute ring"
```

---

### Task 7: 方法 6 五行七列（复用现有）

**Files:**
- Create: `src/rules/methodPanel/fiveRowSevenCol.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/fiveRowSevenCol.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`fiveRowSevenColKill`（`@/rules/kill/fiveRowSevenColKill`）
- Produces: `fiveRowSevenCol: MethodModule`（id `'five-row-seven-col'`，no 6，appliesTo `['dlt']`，kind kill）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { fiveRowSevenCol } from '../fiveRowSevenCol'

describe('method 6 five-row-seven-col (DLT only)', () => {
  it('delegates to existing fiveRowSevenColKill and only applies to dlt', () => {
    expect(fiveRowSevenCol.appliesTo).toEqual(['dlt'])
    const history = [[1, 8, 15, 22, 29, 3, 9], [2, 9, 16, 23, 30, 4, 10], [3, 10, 17, 24, 31, 5, 11]]
    const r = fiveRowSevenCol.apply(history, 'dlt')
    // 现有规则杀近 3 期 ≤1 次出号的行/列
    expect(r.killed!.size).toBeGreaterThan(0)
    expect(r.note.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/fiveRowSevenCol.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `fiveRowSevenCol.ts`**

`apply(history, type)`: 若 `type!=='dlt'` 返回空 + note"仅适用大乐透"。否则 `killed = fiveRowSevenColKill.apply(history, 35, 'dlt')`，`note` 描述"近 3 期 ≤1 次出号行/列整组杀（复用现有五行七列规则）"。`appliesTo:['dlt']`。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/fiveRowSevenCol.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 6 five-row-seven-col (reuse)"
```

---

### Task 8: 方法 7 首尾和（复用思路）

**Files:**
- Create: `src/rules/methodPanel/headTailSum34.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/headTailSum34.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`（`@/rules/base`）
- Produces: `headTailSum34: MethodModule`（id `'head-tail-sum-34'`，no 7，appliesTo `['ssq','dlt']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { headTailSum34 } from '../headTailSum34'

describe('method 7 head-tail sum 34', () => {
  it('uses axis (range+1)/2 and returns head+tail around it for SSQ', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    const r = headTailSum34.apply(history, 'ssq')
    // 轴 17，和 34；候选含头尾，和允许 ±4
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/headTailSum34.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `headTailSum34.ts`**

`apply`: 需 `history.length>=5`，否则空 + note。`axis = (range+1)/2`（SSQ 17、DLT 18）；`targetSum = range+1`（34/36）。近 10 期首尾和均值 `avg` 定方向（>targetSum+4→down，<targetSum-4→up，否则 stable）。龙头候选 = 近 5 期龙头均值附近 ±2；凤尾 = targetSum − 龙头（允许 ±4 浮动）。`candidates` = 龙头、凤尾及二者之间号，取满足和 30~38 浮动。`note` 含轴/和。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/headTailSum34.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 7 head-tail sum 34"
```

---

### Task 9: 方法 8 首尾差+首尾和交叉

**Files:**
- Create: `src/rules/methodPanel/spanSumCross.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/spanSumCross.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`（`@/rules/base`）
- Produces: `spanSumCross: MethodModule`（id `'span-sum-cross'`，no 8，appliesTo `['ssq','dlt']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { spanSumCross } from '../spanSumCross'

describe('method 8 span+sum cross', () => {
  it('solves B-A=span, A+B=sum from core midpoints, in-range candidates', () => {
    const history = [
      [3, 9, 15, 21, 27, 33, 5],
      [2, 8, 14, 20, 26, 32, 6],
      [4, 10, 16, 22, 28, 30, 7],
      [1, 7, 13, 19, 25, 31, 8],
      [5, 11, 17, 23, 29, 33, 9],
    ]
    const r = spanSumCross.apply(history, 'ssq')
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.candidates!.length).toBeGreaterThanOrEqual(2)
    expect(r.note).toContain('差')
    expect(r.note).toContain('和')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/spanSumCross.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `spanSumCross.ts`**

`apply`: 需 `history.length>=5`，否则空 + note。`centerSum = range+1`（34/36）；`coreSpan = type==='ssq' ? 23 : 20`（差核心中点）。近 5 期首尾差均值 `avgSpan` 定方向（>26→降，<18→升，否则稳）并微调 `targetSpan`；`targetSum = centerSum`（±4 浮动）。解 `A=(targetSum-targetSpan)/2`、`B=(targetSum+targetSpan)/2`（取整 ±1 为范围）。`candidates` = A/B 范围 + 中间号按区间 2:2:2 + 奇偶 3:3 填充（取满足的号）。`note` 含差/和。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/spanSumCross.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 8 span-sum cross"
```

---

### Task 10: 方法 9 九步组号法

**Files:**
- Create: `src/rules/methodPanel/nineStepFlow.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/nineStepFlow.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`, `numFreq`, `isPrime`（`@/rules/base`）
- Produces: `nineStepFlow: MethodModule`（id `'nine-step-flow'`，no 9，appliesTo `['ssq']`，kind select）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { nineStepFlow } from '../nineStepFlow'

describe('method 9 nine-step flow (SSQ only)', () => {
  it('applies only to ssq and produces candidates + 3 blue candidates', () => {
    expect(nineStepFlow.appliesTo).toEqual(['ssq'])
    const history = Array.from({ length: 50 }, (_, i) => [1 + i % 10, 4 + i % 10, 7 + i % 10, 11 + i % 6, 17 + i % 6, 23 + i % 6, 1 + i % 9])
    const r = nineStepFlow.apply(history, 'ssq')
    expect(r.candidates!.every(n => n >= 1 && n <= 33)).toBe(true)
    expect(r.blueCandidates!.length).toBeGreaterThanOrEqual(3)
    expect(r.note).toContain('九步')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/nineStepFlow.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `nineStepFlow.ts`**

`apply`: 需 `type==='ssq' && history.length>=40`（覆盖近 40 期冷热温），否则空 + note。逐步构造：定三区比（近 10 期主流，7 种之一）→ 二区取号段 → 校验小号枚数 2~4（01-16 口径）→ 冷热温配比（近 40 期热≥9 取 2、温 5-8 取 2-3、冷≤4 取 0-1）→ 配关系码（1 重号+1 连号+1-2 边号，同尾≤3）→ 校验奇偶 2:4/3:3/4:2 + 和值 90~120 + 跨度 22~30 → AC 值 3~10 → 蓝球独立筛（近 50 期频次 ≥7 剔、遗漏>45 降权，出 3 候选）。**确定读法**：逐条校验，失败回退放宽 1 档（阈值外扩 1）；candidates=通过链的号，blueCandidates=蓝 3 候选。`note` 含"九步"与各步结论。AC 值辅助函数模块内实现（无重复元素去重差值计数）。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/nineStepFlow.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 9 nine-step flow"
```

---

### Task 11: 方法 10 分层点杀

**Files:**
- Create: `src/rules/methodPanel/layerPointKill.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/layerPointKill.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`getMainNums`, `numFreq`, `missHistory`（`@/rules/base`）
- Produces: `layerPointKill: MethodModule`（id `'layer-point-kill'`，no 10，appliesTo `['ssq','dlt']`，kind kill）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { layerPointKill } from '../layerPointKill'

describe('method 10 layer-point kill', () => {
  it('kills hot-overdue + deep-cold + cold-tail numbers, capped 6-12', () => {
    const history = Array.from({ length: 20 }, (_, i) => [1 + i % 8, 9 + i % 8, 17 + i % 8, 25 + i % 8, 2 + i % 5, 29 + i % 4, 3 + i % 12])
    const r = layerPointKill.apply(history, 'ssq')
    expect(r.killed!.size).toBeGreaterThanOrEqual(6)
    expect(r.killed!.size).toBeLessThanOrEqual(12)
    expect([...r.killed!].every(n => n >= 1 && n <= 33)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/layerPointKill.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `layerPointKill.ts`**

`apply`: 需 `history.length>=5`，否则空 + note。三层：区间层（近 5 期休眠区间，热透支号=近 10 期频次高、长冷号=遗漏大，各区间留 1-2 不杀）→ 冷热层（过热=连续 ≥3 期落地、超冷=遗漏 >15 且无回补，两头杀，温号保留）→ 尾数层（近 10 期走冷尾全杀）。**控制总量**：killed 数量 <6 则从尾数层补，>12 则按（区间→冷热→尾数）优先级截到 12。`note` 含各层杀数。`missHistory` 用现有函数。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/layerPointKill.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**
- [ ] **Step 6: Run tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): method 10 layer-point kill"
```

---

### Task 12: 现有规则库方法包装（复用）

**Files:**
- Create: `src/rules/methodPanel/existingRules.ts`
- Modify: `src/rules/methodPanel/index.ts`
- Test: `src/rules/methodPanel/__tests__/existingRules.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1）；`allKillRules`（`@/rules/kill/index`）；`allSelectRules`（`@/rules/select/index`）；`allBoldRules`（`@/rules/bold/index`）
- Produces: `existingRuleMethods: MethodModule[]`（每条 `source:'existing'`、`existingRuleName` 指向其 name、`apply` 转发到对应规则的 apply 并转成 `MethodResult`）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { existingRuleMethods } from '../existingRules'

describe('existing rule wrappers', () => {
  it('wraps all select rules as select methods that forward apply', () => {
    expect(existingRuleMethods.length).toBeGreaterThan(0)
    const prime = existingRuleMethods.find(m => m.existingRuleName === '质合数螺旋选号法')
    expect(prime).toBeDefined()
    expect(prime!.kind).toBe('select')
    const r = prime!.apply([[2, 3, 5, 7, 11, 13, 4], [1, 4, 9, 16, 25, 33, 2]], 'ssq')
    expect(Array.isArray(r.candidates)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules/methodPanel/__tests__/existingRules.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `existingRules.ts`**

导出 `existingRuleMethods`：遍历 `allSelectRules`（kind select）+ `allKillRules`（kind kill）+ `allBoldRules`（kind select，作为"定胆"类，`candidates`=bold 输出），各生成 `MethodModule`：`id='existing-'+rule.name`、`no` 用其索引或原编号（无法映射则 `no=100+idx`）、`category` 按规则名归类（含"五行/七列"→图阵幻方、含"蓝球"→现有规则、否则"现有规则"）、`appliesTo=rule.appliesTo ?? ['ssq','dlt']`、`existingRuleName=rule.name`、`apply` 转发 `rule.apply(history, range, type)`（select 输出→`candidates=output`；kill 输出→`killed`；bold 输出→`candidates=output`）。`principle=rule.description`。（`builder` 不在接口中，图由 Task 13 `methodBuilder(module)` 按 category 提供。）

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules/methodPanel/__tests__/existingRules.test.ts`
Expected: PASS

- [ ] **Step 5: Register in `index.ts`**（`methodPanelMethods = [...docMethods, ...existingRuleMethods]`）
- [ ] **Step 6: Run all methodPanel tests + commit**

```bash
git add src/rules/methodPanel
git commit -m "feat(method-panel): wrap existing rule library as methods"
```

---

### Task 13: Three.js 构建器

**Files:**
- Create: `src/three/methodBuilders.ts`
- Test: `src/three/__tests__/methodBuilders.test.ts`

**Interfaces:**
- Consumes: `MethodModule`（Task 1-12）；`addPlatform/addBall/addHalo/addGlowRing/addBar/addFlatLabel`（`@/three/builders`）；`THEME, FIVE_ROWS, SEVEN_COLS`（`@/three/theme`）；`DiagramBuilder`（`@/three/scene`）
- Produces: `methodBuilder(module: MethodModule): DiagramBuilder`（doc 方法按 `module.id` 取对应 buildXxx；existing 方法按 `module.category` 走 `existingCategoryBuilder`）、`existingCategoryBuilder(category: string): DiagramBuilder`

- [ ] **Step 1: Write the failing test（smoke：每组能挂到 Group 不抛错）**

```ts
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { methodBuilder } from '../methodBuilders'
import { methodPanelMethods } from '@/rules/methodPanel'

describe('method builders smoke', () => {
  it('builds every registered method into a THREE.Group without throwing', () => {
    for (const m of methodPanelMethods) {
      const g = new THREE.Group()
      expect(() => methodBuilder(m)(g)).not.toThrow()
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/three/__tests__/methodBuilders.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: Implement `methodBuilders.ts`**

每个方法一个 `buildXxx(parent)`，复用原语，布局按设计文档 §2 表格（方法 1 弧轴/2 两行六列同位/3 龙头凤尾除余/4 七组扇区/5 五对互替/6 5×7 矩阵/7 中轴对称/8 二维十字/9 九步节点/10 三同心环）。`methodBuilder(module)`：`module.source==='existing'` → `existingCategoryBuilder(module.category)`；否则用 `module.id` 查 `docBuilders` 映射（未知 id → `(g)=>{}`）。`existingCategoryBuilder(category)` 按类别复用 `builders.ts` 的 11-17（图阵幻方→`buildPrimeComposite`/`buildUlam`/`buildYanghui`/`buildNinePalaces` 之一）或简化平台+中心球；未匹配类别→简化图。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/three/__tests__/methodBuilders.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/three/methodBuilders.ts src/three/__tests__/methodBuilders.test.ts
git commit -m "feat(method-panel): three.js builders for methods 1-10"
```

---

### Task 14: useMethodPanel 全局状态

**Files:**
- Create: `src/composables/useMethodPanel.ts`
- Test: `src/composables/__tests__/useMethodPanel.test.ts`

**Interfaces:**
- Produces: `activeMethodId: Ref<string>`、`useMethodPanel()`、`setActiveMethodId(id: string)`、`clearActiveMethod()`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { activeMethodId, setActiveMethodId, clearActiveMethod, initActiveMethod } from '../useMethodPanel'

describe('useMethodPanel', () => {
  beforeEach(() => { localStorage.clear(); clearActiveMethod() })
  it('is mutually exclusive: set A then B keeps only B', () => {
    setActiveMethodId('a'); setActiveMethodId('b')
    expect(activeMethodId.value).toBe('b')
  })
  it('persists to localStorage and restores on init', () => {
    setActiveMethodId('head-tail-cross')
    expect(localStorage.getItem('msst_active_method')).toBe('head-tail-cross')
    initActiveMethod()
    expect(activeMethodId.value).toBe('head-tail-cross')
  })
  it('clears', () => { setActiveMethodId('a'); clearActiveMethod(); expect(activeMethodId.value).toBe('') })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/composables/__tests__/useMethodPanel.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `useMethodPanel.ts`**

```ts
import { ref } from 'vue'
const KEY = 'msst_active_method'
export const activeMethodId = ref<string>('')
export function initActiveMethod() { const v = localStorage.getItem(KEY); activeMethodId.value = v ?? '' }
export function setActiveMethodId(id: string) { activeMethodId.value = id; localStorage.setItem(KEY, id) }
export function clearActiveMethod() { activeMethodId.value = ''; localStorage.removeItem(KEY) }
export function useMethodPanel() { return { activeMethodId } }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/composables/__tests__/useMethodPanel.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/composables/useMethodPanel.ts src/composables/__tests__/useMethodPanel.test.ts
git commit -m "feat(method-panel): active method composable with localStorage"
```

---

### Task 15: MethodPanel 页面 + 路由

**Files:**
- Create: `src/views/MethodPanel.vue`
- Modify: `src/router/index.ts`
- Test: `src/views/__tests__/MethodPanel.test.ts`

**Interfaces:**
- Consumes: `methodPanelMethods`（Task 1-12）；`methodBuilder`（Task 13）；`DiagramScene`（`@/three/scene`）；`activeMethodId/setActiveMethodId/clearActiveMethod/initActiveMethod`（Task 14）；`Toast`（`@/components/Toast.vue`）
- Produces: 路由 `/method-panel`（component MethodPanel.vue）

- [ ] **Step 1: Write the failing test（@vue/test-utils + jsdom，mock three 模块）**

```ts
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
// jsdom 无 WebGL，mock 掉 three 场景与构建器
vi.mock('@/three/scene', () => ({ DiagramScene: class { show() {} dispose() {} } }))
vi.mock('@/three/methodBuilders', () => ({ methodBuilder: () => (g: unknown) => {} }))
import MethodPanel from '../MethodPanel.vue'
import { methodPanelMethods } from '@/rules/methodPanel'
import { activeMethodId } from '@/composables/useMethodPanel'

describe('MethodPanel', () => {
  it('renders method list on the left and rule text on the right', () => {
    const w = mount(MethodPanel)
    expect(w.find('.method-list').exists()).toBe(true)
    expect(w.findAll('.method-item').length).toBe(methodPanelMethods.length)
    expect(w.find('.rule-text').text()).toContain(methodPanelMethods[0].title)
  })
  it('toggle enables the current method and is mutually exclusive', async () => {
    const w = mount(MethodPanel)
    const first = methodPanelMethods[0].id
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(first)
    await w.findAll('.method-item')[1].trigger('click')
    await w.find('.toggle-switch').trigger('click')
    expect(activeMethodId.value).toBe(methodPanelMethods[1].id)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/views/__tests__/MethodPanel.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `MethodPanel.vue`**

布局：顶栏（妙手神透 + 选号方法面板 + 返回分析 `/analysis`）→ 左 `.method-list`（按 `category` 分组，`.method-item` 每项 no+title，点击 `selectMethod(i)`，当前高亮）→ 右：`.canvas-host`（onMounted 建 `DiagramScene` 并**包 try/catch**（WebGL 失败显示错误占位，与 MethodDiagrams 一致）、`show(methodBuilder(activeMethod))`，onBeforeUnmount `dispose`）+ `.rule-text`（`principle` + `legend`）+ `.toggle-switch`（点击 `toggleMethod`：若 active===当前 → `clearActiveMethod()`；否则 `setActiveMethodId(当前)`；CSS 滑块位移/发光动画 class `.on`）+ 当前推荐说明（`activeMethodId ? 已启用《X》` : 未启用）。`onMounted` 调 `initActiveMethod()`；方法 6 若当前彩种不匹配显示"大乐透专用"角标。顶部彩种切换（ssq/dlt）复用 `TabSwitcher` 或简化胶囊按钮，仅影响展示（appliesTo 过滤/角标）。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/views/__tests__/MethodPanel.test.ts`
Expected: PASS

- [ ] **Step 5: Add route in `src/router/index.ts`**

```ts
{ path: '/method-panel', name: 'method-panel', component: () => import('@/views/MethodPanel.vue') }
```

- [ ] **Step 6: Run build (vue-tsc) + commit**

Run: `npm run build`
Expected: 通过

```bash
git add src/views/MethodPanel.vue src/router/index.ts src/views/__tests__/MethodPanel.test.ts
git commit -m "feat(method-panel): /method-panel page with list, figure, rule text, toggle"
```

---

### Task 16: 接入主生成流程

**Files:**
- Modify: `src/composables/useLottery.ts`
- Test: `src/composables/__tests__/useLotteryMethodPanel.test.ts`

**Interfaces:**
- Consumes: `getMethodModule`（Task 1-12）；`getHistoryDraws`（`@/composables/useHistoryData`）；`activeMethodId`（Task 14）
- Produces: `getMethodPanelSource(type: 'ssq'|'dlt', history?: number[][]): { candidates?: number[]; killed?: Set<number>; blueCandidates?: number[]; blueKilled?: Set<number>; notApplicable?: boolean; note?: string } | null`（导出可测；`history` 缺省用 `getHistoryDraws(type)`）

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { getMethodPanelSource } from '../useLottery'
import { setActiveMethodId, clearActiveMethod } from '../useMethodPanel'

const H = [[2, 8, 12, 20, 26, 32, 5]] // 一期：龙头 02 凤尾 32

describe('useLottery method panel integration', () => {
  beforeEach(() => clearActiveMethod())
  it('returns candidates for a select method (tail-remainder → 10/20/30)', () => {
    setActiveMethodId('tail-remainder') // 方法3
    const src = getMethodPanelSource('ssq', H)
    expect(src!.candidates).toEqual([10, 20, 30])
  })
  it('returns killed for a kill method, never blueKilled (no leak to blue)', () => {
    setActiveMethodId('head-tail-cross') // 方法1
    const src = getMethodPanelSource('ssq', H)
    expect(src!.killed!.size).toBeGreaterThan(0)
    expect(src!.killed!.every(n => n <= 33)).toBe(true)
    expect(src!.blueKilled).toBeUndefined() // 不泄漏到蓝球/后区
  })
  it('returns notApplicable when method appliesTo excludes current type', () => {
    setActiveMethodId('five-row-seven-col') // 方法6 仅 dlt
    const src = getMethodPanelSource('ssq', H)
    expect(src!.notApplicable).toBe(true)
    expect(src!.candidates).toBeUndefined()
    expect(src!.killed).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/composables/__tests__/useLotteryMethodPanel.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `getMethodPanelSource(type, history?)` in `useLottery.ts`**

```ts
export function getMethodPanelSource(type: 'ssq' | 'dlt', history?: number[][]) {
  if (!activeMethodId.value) return null
  const mod = getMethodModule(activeMethodId.value)
  if (!mod) return null
  if (!mod.appliesTo.includes(type)) return { notApplicable: true, note: '当前彩种不适用' }
  const h = history ?? getHistoryDraws(type)
  const r = mod.apply(h, type)
  return { candidates: r.candidates, killed: r.killed, blueCandidates: r.blueCandidates, blueKilled: r.blueKilled, note: r.note }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/composables/__tests__/useLotteryMethodPanel.test.ts`
Expected: PASS

- [ ] **Step 5: Wire into `getKilledSet` and `mergeNumbers`（生成流程）**

在 `getKilledSet(range)`：仅当 `range` 为主区（`33/35`）时 union `panelSource.killed`；蓝球/后区调用（`16/12`）不并入面板 killed，但并入 `panelSource.blueKilled`。在 `mergeNumbers`：候选池填充顺序改为"面板 `candidates`（若存在且非空，优先）→ 现有引擎 select candidates → 加权池 → 随机"。在 `generateSSQ/generateDLT` 蓝球/后区 `generateBlue/Back`：若 `panelSource.blueCandidates` 存在则优先从其取。生成时若 `panelSource.notApplicable` → `toast('当前彩种不适用该方法，已回退默认/现有规则')`。

- [ ] **Step 6: Run tests + build**

Run: `npx vitest run src/composables/__tests__/useLotteryMethodPanel.test.ts && npm run build`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/composables/useLottery.ts src/composables/__tests__/useLotteryMethodPanel.test.ts
git commit -m "feat(method-panel): integrate active method into generation flow"
```

---

### Task 17: 入口链接

**Files:**
- Modify: `src/views/RuleAnalysis.vue`（或 `src/views/HomePage.vue`）
- Test: `src/views/__tests__/MethodPanelEntry.test.ts`

**Interfaces:**
- Consumes: 无新接口；在分析页/首页加入口 `<router-link to="/method-panel">`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import RuleAnalysis from '../RuleAnalysis.vue'

describe('method panel entry', () => {
  it('links to /method-panel from analysis page', () => {
    const w = mount(RuleAnalysis, { global: { stubs: { routerLink: true } } })
    const link = w.findAll('a, .entry-link').find(el => el.text().includes('选号方法面板'))
    expect(link).toBeDefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/views/__tests__/MethodPanelEntry.test.ts`
Expected: FAIL

- [ ] **Step 3: Add entry link in `RuleAnalysis.vue`**

在现有 `/diagrams` 入口旁新增"选号方法面板"链接（`/method-panel`），复用同一样式。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/views/__tests__/MethodPanelEntry.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/views/RuleAnalysis.vue src/views/__tests__/MethodPanelEntry.test.ts
git commit -m "feat(method-panel): entry link from analysis page"
```

---

## 后续手工验收

- `npm run dev` → `/method-panel`：左侧按类别分组列出全部方法，切换看右侧 3D 图 + 规则文字 + 图例 + 开关。
- 开启某方法（如方法 1）→ 回首页点"生财"生成 → 结果页号码不含被杀尾号（方法 1 杀尾 4/0）。
- 开启方法 6 后在 SSQ 页生成 → toast"当前彩种不适用该方法，已回退"。
- 开关点击有滑块位移/发光动画；刷新页面启用状态保留（localStorage）。
- `npm run build`（vue-tsc）通过；`npm run test` 全绿。
