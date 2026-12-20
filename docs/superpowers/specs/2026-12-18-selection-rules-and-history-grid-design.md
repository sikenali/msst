# 选号规则重梳理 + 往期弹窗网格化 — 设计文档

> 日期：2026-12-18
> 范围：双色球 (ssq) / 大乐透 (dlt)
> 状态：**待用户批准（HARD-GATE）** — 批准前不得构建

---

## 1. 背景与问题

当前项目已有 28 条杀号 + 14 条选号 + 13 条定胆 + 7 条过滤 + 5 套矩阵 + 趋势预测器（`src/rules/`），但存在两个缺口：

### 1.1 组合投注 / 注数缺口
- `src/rules/engine.ts` 的 `RuleEngine.execute(history, notes=5)` 是「杀号 → 候选池 → 全组合 → 过滤 → 后区组合」管道，**`notes` 参数实际不限制注数**。
- 引擎层**没有**单式 / 复式 / 胆拖 / 指定注数的独立模式；注数只在 UI 侧由 `ResultPage.vue` 的 `calculateComboNotes()` 单独计算，与引擎输出脱节。
- 多选号规则启用时，引擎**只取 `selectRules[0]`**，其余被忽略（`engine.ts:81`、`:127`）。
- `ModeSelector.vue` 已有 单式/复式/胆拖 三档 UI；README「模式自动判断」表已存在，但引擎未落地。

### 1.2 历史弹窗缺口
- `src/components/DrawHistoryPanel.vue` 目前是**列表式**（期号 + 开奖号球），无网格、无遗漏值。
- 参考 `https://datachart.500.com/dlt/`、`https://datachart.500.com/ssq/`：每期一行，列 = 期号 + 前区各号列 + 后区各号列，开奖号在对应列高亮球，其余列显示遗漏值。

### 1.3 需求（用户原文要点）
1. 单式组合 + 注数；
2. 复式组合（红球 + 蓝球）+ 注数；
3. 胆拖情况；
4. 指定红球 / 蓝球注数的组合；
5. **最主要**：选择杀号、选号对应方法后优先级最高、根据历史开奖数据；
6. 往期弹窗按 500.com 网格模式优化，做好看、与当前项目设计风格一致。

---

## 2. 决策（用户已确认）

| 决策点 | 结论 |
|---|---|
| 优先级语义 (#5) | **选中方法自身规则即为最高优先级**：按其规则生成；方法规则需参考历史数据走向时，读取历史数据结合生成。**不新建**按历史命中率排序的评分引擎。 |
| 组合边界 (#2/#3) | 复式/胆拖**自动组合** + **注数上限 200 注**，超出提示「注数过多，请减少选号」。 |
| 指定注数 (#4) | 用户选号 → 引擎自动组合 → **实时显示注数**（注数 = 组合数），随选号变化；不反向求解。 |
| 架构位置 | **扩展现有 `engine.ts`**（组合层作为引擎管道一部分）。 |
| 历史网格 (#6) | **完整网格 + 遗漏值**：每期一行，期号 + 前区各号列 + 后区各号列，开奖号主题色高亮球，其余列显示遗漏值；保留项目玻璃拟态 / 主题配色 / SourceHanSans。 |

---

## 3. 设计

### 3.1 组合投注层（扩展现有 `engine.ts`）

#### 新增 `src/rules/combinatorics.ts`（纯函数，确定性，无 `Math.random`/`Date`）

```ts
export type BetMode = 'single' | 'multiple' | 'dantuo'

export interface LotteryNote {
  type: BetMode
  front: number[]   // 红球(ssq 6) / 前区(dlt 5)，升序
  back: number[]    // 蓝球(ssq 1) / 后区(dlt 2)，升序
}

export const MAX_NOTES = 200

// C(n,k)，非法输入返回 0
export function combination(n: number, k: number): number

// 单式注数：front 恰为标准数且 back 恰为标准数 → 1 注，否则 0（不足时由调用方补足）
export function countSingle(front: number[], back: number[], type: LotteryType): number

// 复式注数：ssq = C(red,6) × blue.length；dlt = C(front,5) × C(back,2)
export function countMultiple(front: number[], back: number[], type: LotteryType): number

// 胆拖注数：ssq = C(drag, 6-banker) × blue.length；dlt = C(drag, 5-banker) × C(back,2)
export function countDantuo(banker: number[], drag: number[], back: number[], type: LotteryType): number

// 统一入口：按 mode 计算注数
export function countNotes(input: BetInput, type: LotteryType): number

// 实际展开为单注列表（≤ cap，防止注数爆炸）；overLimit=true 表示超过 cap
export function expandNotes(input: BetInput, type: LotteryType, cap?: number): {
  notes: LotteryNote[]
  noteCount: number
  overLimit: boolean
}
```

`BetInput` 为判别联合，覆盖单式/复式/胆拖：
```ts
export type BetInput =
  | { mode: 'single'; front: number[]; back: number[] }
  | { mode: 'multiple'; front: number[]; back: number[] }
  | { mode: 'dantuo'; front: number[] /* 拖码 */; banker: number[] /* 胆码 */; back: number[] }
```

#### 扩展 `src/rules/engine.ts`

```ts
export interface EngineConfig {
  // ...现有字段不变...
  mode?: BetMode                 // 投注模式，默认 'single'
  maxNotes?: number              // 注数上限，默认 200
}

export interface EngineResult {
  // ...现有字段不变...
  notes: LotteryNote[]           // 组合展开后的单注列表（≤ maxNotes）
  noteCount: number              // 实际注数
  overLimit: boolean             // 注数是否超过上限
}
```

`RuleEngine.execute` 管道在「后区组合生成」之后追加**组合层**：
- 用 `candidates`（前区/红球候选池）× `backCandidates` 或 `finalBack`（后区/蓝球）构造 `BetInput`；
- 依据 `config.mode` 调用 `expandNotes(...)`，得到 `notes`、`noteCount`、`overLimit`；
- `notes` 作为最终产物返回（供 UI 直接渲染票据与统计）。

> 注：现有引擎在候选不足时会用 `Math.random()` 补足（`engine.ts:91`），这是**交互生成路径**的既有行为，本设计不改变；`combinatorics.ts` 本身保持纯函数与确定性。

### 3.2 优先级语义（#5）

- 引擎已把用户勾选的杀号/选号规则名透传（`enabledKillRuleNames` / `enabledSelectRuleNames`），且 `apply(history, range, type)` 已接收历史，`getHistoryForRule` 按 `RULE_PERIODS` 截取对应窗口。
- **改进**：支持**多个选号规则**——按启用集合的勾选顺序，将各 select 规则输出**合并去重**为候选池，`selectRules[0]`（优先级最高，即用户勾选的第一条）排最前，体现「优先级最高」；不再只取第一条。
- 明确：**不新增**按历史命中率自动排序的评分引擎（用户决策）；「依据历史数据」指方法自身规则读取历史（如趋势/遗漏类方法），锚点类方法（如黄金分割）按自身规则生成、无需历史。

### 3.3 指定注数（#4）

- 选号 → 自动组合 → `noteCount = countNotes(...)` **实时显示**，随选号数量变化；
- 注数 = 组合数（用户通过增减选号控制到目标注数）；
- `noteCount > maxNotes` 时提示「注数过多，请减少选号（≤200）」，并展示当前注数与预计金额（2 元/注）；
- UI：`NoteCounter` / `HomePage` 侧展示注数与金额；`ResultPage.calculateComboNotes` 由引擎 `noteCount` 替代（消除双份计算）。

### 3.4 历史网格（#6）— `DrawHistoryPanel.vue` 重做

#### 新增 `src/rules/omission.ts`（纯函数）

```ts
// 每个号码从最近一期往前的遗漏期数（当期出现 = 0，越久远遗漏越大）
export function computeOmissions(history: number[][], range: number): Map<number, number>
```

#### 模板改造为 500.com 网格
- **表头行**：期号 | 前区 1..frontRange 各号列 | 后区 1..backRange 各号列（ssq：1..33 红 + 1..16 蓝；dlt：1..35 前 + 1..12 后）。
- **每期行**：
  - 前区列：若该号在该期前区开奖号中 → 主题色高亮球；否则显示该号的**遗漏值**（灰色小字）。
  - 后区列：同上，用蓝/紫色系。
- **布局**：表格 + 横向滚动容器（列数多，窄屏 `min-width` + `overflow-x: auto`）；默认展示 30 期，可展开全部（沿用现有 `showAll` 逻辑）。
- **主题**：`theme-ssq` 红→amber 渐变、`theme-dlt` 蓝→indigo 渐变；玻璃拟态（`backdrop-filter: blur`）、圆角、`SourceHanSans` 字体、现有 `dhp-*` 类复用/重构。
- 保留：双标签（ssq/dlt）、更新时间、刷新按钮、关闭。

---

## 4. 数据流

```
选号(红/蓝) + 模式(单式/复式/胆拖)
   → useLottery / HomePage（组装 EngineConfig: type + mode + enabledKill/Select/Bold/Filter/Matrix + maxNotes）
   → RuleEngine.execute(history)
   → EngineResult { killed, candidates, notes, noteCount, overLimit, ... }
   → ResultCard / NoteCounter（渲染票据 + 注数 + 金额）

DrawHistoryPanel
   → useHistoryData（已有 ssq/dlt 历史，文件优先 API）
   → computeOmissions(history, range)
   → 网格渲染（期号 + 各号列：高亮球 / 遗漏值）
```

---

## 5. 涉及文件

**新增**
- `src/rules/combinatorics.ts`（组合/注数/复式/胆拖/展开，纯函数）
- `src/rules/omission.ts`（遗漏值计算，纯函数）

**修改**
- `src/rules/engine.ts`（`EngineConfig.mode/maxNotes`、`EngineResult.notes/noteCount/overLimit`、组合层管道、多选号规则合并）
- `src/rules/types.ts`（若 `BetMode`/`LotteryNote` 需要被规则层引用则导出）
- `src/components/DrawHistoryPanel.vue`（网格化重做）
- `src/views/HomePage.vue`（注数/金额展示、模式透传）
- `src/views/ResultPage.vue`（用引擎 `noteCount` 替代 `calculateComboNotes`）

**测试**
- `src/rules/__tests__/combinatorics.test.ts`
- `src/rules/__tests__/omission.test.ts`
- `src/components/__tests__/DrawHistoryPanel.test.ts`
- 既有 53 项测试保持绿

---

## 6. 测试策略

| 模块 | 断言 |
|---|---|
| `combinatorics` | `combination` 边界（n<k→0、n=k→1、C(33,6)=1107568）；单式/复式/胆拖注数公式；`expandNotes` 截断（≤cap）与 `overLimit` 标志；判别联合各分支 |
| `omission` | 已知开奖序列的逐号遗漏值（当期=0、越久远越大、未出现=history 长度） |
| `DrawHistoryPanel` | 渲染期号 + 前/后区列；开奖号高亮、非开奖号显示遗漏值；ssq/dlt 切换与主题类；横向滚动容器存在 |
| 引擎回归 | 既有 `src/rules/**/__tests__`、`src/composables/__tests__`、`src/components/__tests__` 全绿；默认引擎 `notes` 不回归 |

---

## 7. 风险与开放问题

1. **复式展开量**：`expandNotes` 必须按 `cap` 截断，避免 `C(15,6)≈5005` 注等爆炸导致内存/渲染问题（cap=200 兜底）。
2. **窄屏网格**：35+12 列横向滚动在移动端体验需实测；表头吸顶/粘性列可作为后续增强（本期不做，避免过度设计）。
3. **多选号规则合并**：当前默认引擎只取第一条 select 规则，改为合并后**默认引擎行为可能变化**（候选池更大）——需回归确认默认 5 注输出稳定、既有测试不破坏；若不稳，默认仍取第一条、仅用户显式多选时合并。
4. **生产验收**：上一 feature 的 Vercel 生产运行时验收仍被认证保护阻断（需用户浏览器核对或 `VERCEL_TOKEN`），本设计不阻塞，但上线后建议用户浏览器核对网格与新注数展示。

---

## 8. 验收标准（DoD）

- [ ] `combinatorics.ts`：单式/复式/胆拖/指定注数组合与注数公式正确，确定性（无随机/时间）。
- [ ] `engine.ts`：`execute` 返回 `notes`/`noteCount`/`overLimit`；`mode`/`maxNotes` 生效；注数 ≤ 上限。
- [ ] 多选号规则：按勾选顺序合并候选池，第一条为最高优先级。
- [ ] `DrawHistoryPanel.vue`：500.com 完整网格 + 遗漏值，主题配色与项目一致，窄屏可横向滚动。
- [ ] 指定注数：选号 → 实时显示注数与金额；>200 提示。
- [ ] 全部既有测试 + 新增测试通过，`build` 绿。
- [ ] 同步到 `dev` 并触发每日 workflow 不回归（数据脚本不受影响）。
