# 每日数据 Workflow + 每日一荐 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** msst 仓库每日自动抓取全量双色球/大乐透历史并存入 `data/*.json`（GitHub Actions 自动提交），API 改读文件；新增"每日一荐"：趋势预测器生成双色球/大乐透各 5 注，右上角新图标弹窗展示（双标签）。

**Architecture:** `scripts/fetch-history.mjs`（axios+cheerio，现有依赖）抓取 500.com 全量 → 合并写入 `data/ssq.json`/`data/dlt.json`/`data/manifest.json`；`src/rules/predict/trendPredictor.ts`（纯函数、确定性）基于热号/遗漏/动量打分 + 组合级走势校验生成 5 注 → `scripts/generate-picks.ts`（tsx）写 `data/picks.json`。生产 `api/lottery.ts` 与本地 `server/server.js` 文件优先、现场抓取兜底。workflow 定义提交到 `main`（GitHub 定时任务只在默认分支触发），运行时 checkout `dev`、数据 push 回 `dev`（Vercel 部署 dev）。

**Tech Stack:** Vue 3 + Vite + vitest + Vercel Node Functions + GitHub Actions + Node 22（新增 devDep `tsx`）

**Spec:** `docs/superpowers/specs/2026-12-17-daily-picks-and-data-workflow-design.md`

## Global Constraints

- 工作分支 `dev`（远端 `github.com/sikenali/msst`；Vercel 部署 dev；main 只承载 workflow 文件）。
- 数据文件格式（前端零改动）：`data/ssq.json` 数组新→旧 `{"issue":"26144","red":[6 个 1-33],"blue":1-16}`；`data/dlt.json` `{"issue","front":[5 个 1-35],"back":[2 个 1-12]}`。
- `data/picks.json`：`{"date":"YYYY-MM-DD"(Asia/Shanghai),"generatedAt":"YYYY-MM-DD HH:mm:ss"(Asia/Shanghai),"ssq":{"sets":[{"red":[6],"blue":1}]×5},"dlt":{"sets":[{"front":[5],"back":[2]}]×5}}`。
- 趋势预测确定性：全程无 `Math.random()`，同输入必同输出；参数集中在 `TREND_CONFIG`（hotWindow 30 / momentumWindow 10 / omissionDueRatio 1.5 / 权重 0.35-0.25-0.15 / 候选池 12 / 每彩种 5 注 / minHistory 10）。
- 被站内默认杀号规则（`createDefaultEngine` 的 10 条 kill）剔除的号码在候选池中**软性降权**：候选池排序为 `(综合分降序, 被杀状态 非杀号优先, 号码升序)`，取 Top 12；被杀号只输给同分非杀号，不硬性剔除（控制器裁定：硬性剔除在真实数据上 ssq 仅剩 5 存活号，不可行）。
- 抓取 URL：`https://datachart.500.com/{ssq|dlt}/history/newinc/history.php?limit=5000&sort=1`，解析 `#tablelist`（已实测：ssq 3543 行 / dlt 2964 行）。
- workflow cron 用 UTC：`'30 16 * * *'` ≙ 00:30 Asia/Shanghai（GitHub Actions 不支持 tz 字段）。
- 数据文件读取失败一律兜底（API 现场抓取路径保留；脚本 exit 1 不提交）。
- 时区显示统一 Asia/Shanghai。

## Review Focus

1. **500.com 返回反爬壳页（~14KB、无 `#tablelist`）** → 解析 0 行 → 脚本 exit 1，旧数据保留、workflow 标红。→ Task 1 测试：壳页 fixture 解析为 `[]`，主流程非空校验 exit 1。
2. **表格行单元格残缺/NaN**（维护页、停售期）→ 该行整行丢弃，不崩不污染。→ Task 1 测试：畸形行 fixture。
3. **重复期号**（两次抓取重叠）→ 合并去重、新数据优先、降序无重复。→ Task 1 测试 `mergeByIssue`。
4. **`picks.json` 缺失**（首次部署/全新 clone）→ `/api/picks` 返回 `success:false`，弹窗显示"今日推荐生成中"占位，不崩。→ Task 4 测试 + Task 7 测试。
5. **历史文件条目 < minHistory(10)** → `buildTrendPicks` 抛错 → generate-picks exit 1 且不写 picks.json。→ Task 3 测试。
6. **Vercel `includeFiles` 漏配** → 数据文件不在函数包 → 静默退回现场抓取。→ Task 9 手动验收：部署后 `?type=health` 看 `servedFrom === 'file'`。

---

### Task 1: 抓取脚本 + 全量数据首次入库

**Files:**
- Create: `scripts/fetch-history.mjs`
- Test: `scripts/__tests__/fetch-history.test.ts`
- Modify: `package.json`（scripts 增加两行）
- Create（产物提交）: `data/ssq.json`、`data/dlt.json`、`data/manifest.json`

**Interfaces:**
- Produces（供 Task 3/4/5）：
  - `parseSsqTable(html: string): Array<{ issue: string; red: number[]; blue: number }>`（DOM 顺序，已范围校验）
  - `parseDltTable(html: string): Array<{ issue: string; front: number[]; back: number[] }>`
  - `mergeByIssue(existing: any[], incoming: any[]): any[]`（按 issue 去重，incoming 优先，按 issue 数字降序）
  - `writeManifest(ssqCount: number, dltCount: number): void` → `data/manifest.json` = `{"updatedAt": ISO-8601 UTC, "ssqCount": n, "dltCount": n}`
  - 主流程：`node scripts/fetch-history.mjs` 抓取双彩种、读旧文件合并、新→旧写出；0 行或请求失败 `process.exit(1)`

- [ ] **Step 1: 写失败测试** `scripts/__tests__/fetch-history.test.ts`

fixture（内联字符串，最小 `#tablelist` 表格）：
```ts
const ssqHtml = `<table id="tablelist"><tr><td>x</td></tr>
<tr><td>2</td><td>26144</td><td>10</td><td>13</td><td>27</td><td>30</td><td>31</td><td>32</td><td>08</td><td>2026-12-15</td></tr>
<tr><td>2</td><td>26143</td><td>7</td><td>15</td><td>17</td><td>21</td><td>27</td><td>30</td><td>14</td><td>2026-12-13</td></tr>
<tr><td>2</td><td>26142</td><td>99</td><td>15</td><td>17</td><td>21</td><td>27</td><td>30</td><td>14</td><td>2026-12-11</td></tr></table>`
// 26142 行红球 99 越界 → 该行必须被丢弃
const shellHtml = `<div>captcha</div>` // 反爬壳页
const dltHtml = `<table id="tablelist"><tr><td>2</td><td>26144</td><td>11</td><td>23</td><td>24</td><td>26</td><td>31</td><td>06</td><td>12</td><td>2026-12-16</td></tr></table>`
```
断言：`parseSsqTable(ssqHtml)` 2 条且 26144 = `{issue:'26144', red:[10,13,27,30,31,32], blue:8}`；`parseSsqTable(shellHtml)` = `[]`；`parseDltTable(dltHtml)` 1 条 `{front:[11,23,24,26,31], back:[6,12]}`；`mergeByIssue([{issue:'100',...},{issue:'99',...}], [{issue:'100',...新值}])` 长度 2、100 取新值、降序。

解析规则（实现依据）：cheerio 遍历 `#tablelist tr > td`；在 td 文本流里找第一个匹配 `/^\d{5,6}$/` 的单元格作为期号起点，ssq 取其后 6 格（1–33）+ 第 7 格（1–16），dlt 取其后 5 格（1–35）+ 2 格（1–12），任一越界/NaN 整行丢弃。

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run scripts/__tests__/fetch-history.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `scripts/fetch-history.mjs`**

ESM；axios+cheerio（已在 dependencies）。导出上面 4 个纯函数 + `fetchHistory(type: 'ssq'|'dlt')`（带浏览器 UA 请求 `limit=5000&sort=1`，解析；0 行 throw）。主入口用 `if (import.meta.url === pathToFileURL(process.argv[1]).href)` 守卫：读旧 `data/*.json`（缺失=空数组）→ 抓取 → `mergeByIssue` → 写出 + `writeManifest` → 成功 exit 0；任何 throw → `console.error` + exit 1。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run scripts/__tests__/fetch-history.test.ts`
Expected: PASS

- [ ] **Step 5: 加 npm scripts 并首次生成数据**

`package.json` scripts 增加：`"fetch-history": "node scripts/fetch-history.mjs"`。
Run: `npm run fetch-history`
Expected: 控制台 ssq ≈ 3500+、dlt ≈ 2900+ 条；`data/ssq.json` 最新一期为当前期号；`data/manifest.json` 存在。

- [ ] **Step 6: 提交**

```bash
git add scripts/ package.json data/ssq.json data/dlt.json data/manifest.json
git commit -m "feat: 全量历史抓取脚本 + data 首次入库"
```

---

### Task 2: 趋势预测器 `trendPredictor`

**Files:**
- Create: `src/rules/predict/trendPredictor.ts`
- Test: `src/rules/predict/__tests__/trendPredictor.test.ts`

**Interfaces:**
- Consumes（现有）：`createDefaultEngine`、`applyAllKillRules`（`src/rules/engine.ts` 导出）、`LotteryType`（`src/rules/types.ts`）
- Produces（Task 3/7 依赖）：
  ```ts
  export interface SsqSet { red: number[]; blue: number }
  export interface DltSet { front: number[]; back: number[] }
  export interface TrendPicks { ssq: { sets: SsqSet[] }; dlt: { sets: DltSet[] } }
  export const TREND_CONFIG: { hotWindow: 30; momentumWindow: 10; omissionDueRatio: 1.5;
    weightHot: 0.35; weightOmission: 0.25; weightMomentum: 0.15;
    candidatePool: 12; setCount: 5; minHistory: 10 }
  export function scoreFrontNumbers(history: number[][], type: 'ssq' | 'dlt'): Array<{ n: number; score: number; killed: boolean }>
  // 全号码打分并标注被杀状态；排序在 buildTrendPicks 内为 (score 降序, killed 非杀号优先, n 升序)；窗口取 min(hotWindow, history.length)
  export function buildTrendPicks(history: { ssq: number[][]; dlt: number[][] }): TrendPicks
  ```

- [ ] **Step 1: 写失败测试**

history 约定：`number[][]` 每行 ssq 为 `[...6红, 蓝]`、dlt 为 `[...5前, 2后]`，新→旧。
```ts
// fixture：30 行 ssq，红球高频放 7（25/30 行出现），33 仅 1 次；蓝列同构
test('shape: 各 5 注、范围/不重复/升序', ...)   // red 6 个 1-33 互异升序、blue 1-16；dlt front 5 个 1-35、back 2 个 1-12
test('deterministic', ...)                       // 同输入两次 buildTrendPicks 深度相等
test('hot bias: 热号进前 5 注', ...)              // scoreFrontNumbers 返回的 Top3 全在 5 注 red 并集里
test('killed soft-preference', ...)             // 构造使某号被默认杀号规则杀掉的 history，断言该号在同分时排在被杀号之前；且候选池恒满 12（含被杀号也能满池）
test('throws when history < 10', ...)            // 5 行 → expect(() => buildTrendPicks).toThrow()
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/rules/predict/__tests__/trendPredictor.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `trendPredictor.ts`**

算法（按此实现，无随机）：
1. `killed = applyAllKillRules(createDefaultEngine(type).getKillRules(), history, range, type)`；蓝/后区用 `createDefaultEngine` 同规则的 backKilled 无配置时置空（前区杀号即够）。
2. 每个号 n 的分数（n ∈ 1..range，含被杀号；被杀状态仅用于软性排序）：
   - `hot = 近 min(30, len) 行前区中出现次数 / 窗口`（0–1）
   - `omission`：currentOmission = 距上次出现的行数（未出现=len）；avgOmission = (len-1)/总次数（总次数=0 → omission 分固定 0.5）；`omission = avgOmission>0 ? Math.min(currentOmission / (avgOmission * 1.5), 1) : 0.5`
   - `momentum = 近 10 行出现次数 / 10`
   - `score = (0.35*hot + 0.25*omission + 0.15*momentum) / 0.75`（权重归一，满分为 1）
3. 候选池 = 全部号码按 `(综合分降序, 被杀状态 非杀号优先, n 升序)` 排序取 Top 12（软性降权；被杀号只输给同分非杀号，候选池恒满 12）。
4. 组合：DFS 升序枚举 C(12, 前区个数)，组合分 = 0.4×三区覆盖度（ssq 区 [1-11,12-22,23-33]；dlt [1-12,13-24,25-35]）+ 0.4×和值落在近 10 期前区和值 [min,max] 区间内（区间外记 0.2）+ 0.2×奇偶平衡（ssq 奇数 2–4 / dlt 2–3）− 0.4×每出现一组连号。按 (分降序, 组合字典序升) 取 Top 5。
5. 蓝球/后区：同 2 的模型作用于蓝列/后区列（后区每行 2 个，计数除以 2×窗口归一），取 Top 3（ssq）；dlt 后区：Top 8 单号里 i<j 枚举、按 (a.score+b.score 降序, i 升, j 升) 取 6 对。
6. 配对：`set[i].blue = blues[i % blues.length]`、`set[i].back = backs[i % backs.length]`。
7. 输出前自校验（范围/互异/升序），不满足 throw。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/rules/predict/__tests__/trendPredictor.test.ts`
Expected: PASS（若"hot bias"用例因组合分竞争不稳，改断言为"Top3 热号并集 ⊆ 前 5 注 red 并集 ∪ 候选池"，保持确定性断言即可）

- [ ] **Step 5: 提交**

```bash
git add src/rules/predict/
git commit -m "feat: 趋势预测器（热号/遗漏/动量 + 组合走势校验，确定性）"
```

---

### Task 3: 生成脚本 `generate-picks.ts`

**Files:**
- Create: `scripts/generate-picks.ts`
- Modify: `package.json`（devDependencies 加 `tsx`，scripts 加 `"generate-picks": "tsx scripts/generate-picks.ts"`）
- Create（产物提交）: `data/picks.json`

**Interfaces:**
- Consumes：`buildTrendPicks`（Task 2）；`data/ssq.json`/`data/dlt.json`（Task 1 产物，新→旧）
- Produces：`data/picks.json`（Global Constraints 格式）；`npx tsx scripts/generate-picks.ts` 成功 exit 0 / 失败 exit 1 且不写文件

- [ ] **Step 1: 加依赖**

Run: `npm i -D tsx`；`package.json` scripts 加 `"generate-picks": "tsx scripts/generate-picks.ts"`

- [ ] **Step 2: 实现脚本**

```ts
// scripts/generate-picks.ts
// - 路径相对脚本自身：const dataDir = path.join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
// - 读 data/ssq.json / data/dlt.json；缺失或 length < 10 → console.error + exit 1（不写 picks）
// - history = { ssq: rows.map(r => [...r.red, r.blue]), dlt: rows.map(r => [...r.front, ...r.back]) }
// - picks = buildTrendPicks(history)
// - 写 data/picks.json = { date, generatedAt, ...picks }；date/generatedAt 用
//   new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
//   new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai', hour12: false })
// - console.log 摘要：每彩种 5 注 + 各自 Top5 候选号；exit 0
// - 任何 throw → catch → console.error + exit 1
```

- [ ] **Step 3: 生成并校验产物**

Run: `npm run generate-picks`
Expected: exit 0；`data/picks.json` 中 ssq.sets 与 dlt.sets 各 5 条、`date` 为今天（北京时间）；重复运行两次 `git diff data/picks.json` 为空（确定性）。

- [ ] **Step 4: 补"历史过短"边界测试**（Review Focus #5）

Test: `scripts/__tests__/generate-picks.test.ts`（或并入 Task 2 测试文件）：写临时目录放 5 条 ssq/dlt json，mock fs 路径或直接调脚本导出的 `main(tmpDataDir)` —— 实现时把脚本核心抽成 `export async function generate(dataDir: string)`，测试断言 exit code 1 且该目录无 picks.json。

- [ ] **Step 5: 提交**

```bash
git add scripts/generate-picks.ts package.json package-lock.json data/picks.json
git commit -m "feat: 每日一荐生成脚本 + tsx 依赖"
```

---

### Task 4: 生产 API 读数据文件 + `/api/picks`

**Files:**
- Modify: `api/lottery.ts`
- Modify: `vercel.json`
- Test: `api/__tests__/lottery.test.ts`

**Interfaces:**
- Consumes：`data/ssq.json`、`data/dlt.json`、`data/picks.json`、`data/manifest.json`（文件缺失 = 空）
- Produces：`GET /api/lottery?type=picks` → `{success:true, data: picks.json 内容}` 或 `{success:false, error:'每日一荐暂未生成'}`；`type=ssq|dlt` 响应新增 `servedFrom: 'file'|'live'`，`lastUpdated` 取 `manifest.updatedAt`（file 时）；`type=health` 增加 `picks:{generatedAt,ssqSets,dltSets}` 与 `servedFrom`

- [ ] **Step 1: 写失败测试** `api/__tests__/lottery.test.ts`

```ts
// fake req/res（Vercel handler 签名 (req, res)）：
// - vi.spyOn(process, 'cwd').mockResolvedPath? → mockReturnValue(临时目录含 data/ssq.json|dlt.json|picks.json|manifest.json)
// - type=ssq：res.json 被调用时 success===true、data 为文件内容、servedFrom==='file'
// - type=picks：存在 picks 时 success===true 且 data.ssq.sets.length===5
// - type=picks：临时目录无 picks.json → success===false、error==='每日一荐暂未生成'（不触网：该路径不读 ssq）
// 注意：读文件改为每次请求调用 loadJson（而非模块级缓存），保证 cwd mock 生效
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run api/__tests__/lottery.test.ts`
Expected: FAIL（无 servedFrom / 无 picks 分支）

- [ ] **Step 3: 改 `api/lottery.ts`**

- 顶部 `import fs from 'fs'; import path from 'path';`；`const dataDir = () => path.join(process.cwd(), 'data')`；`function loadJson<T>(name: string, fallback: T): T`（读+parse，异常返回 fallback）。
- `type=ssq|dlt`：`const fileData = loadJson('ssq.json', [])`；`fileData.length > 0` → 直接返回（`count`、`lastUpdated: manifest.updatedAt ?? ''`、`cached: true`、`servedFrom: 'file'`）；否则走**现有** `fetchSSQData`/`fetchDLTData` 原逻辑，响应加 `servedFrom: 'live'`。
- 新增 `type=picks`；`type=health` 扩展；`refresh` 语义不变。

- [ ] **Step 4: 改 `vercel.json`**

rewrites 加 `{ "source": "/api/picks", "destination": "/api/lottery?type=picks" }`；`functions["api/lottery.ts"]` 加 `"includeFiles": "data/**/*.json"`。

- [ ] **Step 5: 跑测试 + 类型检查**

Run: `npx vitest run api/__tests__/lottery.test.ts && npx vue-tsc --noEmit`
Expected: PASS / 无错

- [ ] **Step 6: 提交**

```bash
git add api/ vercel.json
git commit -m "feat(api): 文件优先服务历史数据 + /api/picks + servedFrom 诊断"
```

---

### Task 5: 本地 dev server 同步改法

**Files:**
- Modify: `server/server.js`

**Interfaces:**
- Produces（本地）：`GET :3001/api/ssq|dlt` 文件优先（`path.join(__dirname, '..', 'data', ...)`，`servedFrom` 同 Task 4）；`GET :3001/api/picks`；`/api/health` 扩展。现有刷新/抓取逻辑保留为兜底。

- [ ] **Step 1: 改 `server/server.js`**

CJS `fs.readFileSync` 封装 `loadDataFile(name, fallback)`（每请求读）；`/api/ssq`、`/api/dlt` 文件有数据 → 直接返回（形状与 Task 4 一致）；新增 `app.get('/api/picks')`（缺文件 → `{success:false, error:'每日一荐暂未生成'}`）；`/api/health` 加 picks 与 servedFrom。

- [ ] **Step 2: 冒烟验证**

Run: `node server/server.js &`（后台）→ `curl -s localhost:3001/api/picks | head -c 200`、`curl -s localhost:3001/api/ssq | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['success'], d['servedFrom'], len(d['data']))"`
Expected: picks success=true；ssq success=true、servedFrom=file、len≈3500

- [ ] **Step 3: 提交**

```bash
git add server/server.js
git commit -m "feat(dev): 本地 server 文件优先 + /api/picks"
```

---

### Task 6: 前端 `useDailyPicks` composable

**Files:**
- Create: `src/composables/useDailyPicks.ts`
- Test: `src/composables/__tests__/useDailyPicks.test.ts`

**Interfaces:**
- Consumes：`/api/picks`（GET，`{success, data|error}`）；`VITE_API_BASE_URL`（同 useHistoryData 的 `API_BASE_URL` 模式）
- Produces（Task 7 依赖）：
  ```ts
  export interface DailyPicksData { date: string; generatedAt: string;
    ssq: { sets: { red: number[]; blue: number }[] }
    dlt: { sets: { front: number[]; back: number[] }[] } }
  export const dailyPicks: Ref<DailyPicksData | null>
  export const picksLoading: Ref<boolean>
  export function todayShanghai(): string            // 'YYYY-MM-DD'
  export async function fetchDailyPicks(force?: boolean): Promise<void>
  export function useDailyPicks(): { dailyPicks, picksLoading, fetchDailyPicks }
  ```
  localStorage 键 `msst_daily_picks` = `{date, data, timestamp}`；`date === todayShanghai()` 且非 force 时直接采用缓存不发请求。

- [ ] **Step 1: 写失败测试**

```ts
// - todayShanghai(): 固定 new Date('2026-12-17T01:00:00+08:00') 用 vi.useFakeTimers，断言 '2026-12-17'
//   （跨 UTC 日界场景：'2026-12-16T23:30:00+08:00' → 仍 '2026-12-16'）
// - fetchDailyPicks: 同日期缓存命中 → global fetch 不被调用；缓存过期（date 不同）→ fetch 被调用且写回新缓存
//   （global fetch 用 vi.fn 返回 Response-like {ok:true, json:async()=>({success:true,data:FIXED})}）
```

- [ ] **Step 2: 跑测试确认失败** → **Step 3: 实现**（照 Interfaces；实现 `todayShanghai` 用 `new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' })`）→ **Step 4: 跑测试通过**

Run: `npx vitest run src/composables/__tests__/useDailyPicks.test.ts`

- [ ] **Step 5: 提交**

```bash
git add src/composables/useDailyPicks.ts src/composables/__tests__/useDailyPicks.test.ts
git commit -m "feat: useDailyPicks（/api/picks + 按日 localStorage 缓存）"
```

---

### Task 7: `DailyPicksModal` 组件

**Files:**
- Create: `src/components/DailyPicksModal.vue`
- Test: `src/components/__tests__/DailyPicksModal.test.ts`

**Interfaces:**
- Consumes：`useDailyPicks`（Task 6）；视觉参考 `DrawHistoryPanel.vue` 的 `dhp-ball` 球体样式（scoped CSS 复制改名 `dpm-ball*`）
- Produces（Task 8 依赖）：Props `visible: boolean`、`defaultTab?: 'ssq' | 'dlt'`；Emits `close`

- [ ] **Step 1: 写失败测试**

```ts
// vi.mock('.../useDailyPicks') 注入固定 picks（ssq 5 注 / dlt 5 注）
// - 渲染 ssq 标签：球数 = 5×(6+1)=35 个（red 类 30 + blue 类 5）
// - 切到 dlt 标签：球数 = 5×(5+2)=35 个（front 类 25 + back 类 10）
// - dailyPicks 为 null：出现"今日推荐生成中"文案
// - 点击关闭按钮：emit close
// - footer 出现 generatedAt 文案
```

- [ ] **Step 2: 跑测试确认失败** → **Step 3: 实现组件**

结构：overlay + `modal-content`（对齐 IconModal 范式：`modal-header` 标题"每日一荐" + 关闭按钮）→ 双胶囊标签（双色球：红橙渐变 `#EF4444→#F59E0B`；大乐透：蓝紫渐变 `#3B82F6→#6366F1`，取色与 PageHeader 主题一致）→ 当前标签 5 注，每注一行：`第 N 注` + 球体（前区 6/5 球 + 蓝/后区球，前区后加竖线分隔）→ footer：`generatedAt` + "由趋势预测引擎基于历史走势生成，仅供娱乐参考"。`watch(visible)` 打开时初始化 `tab = defaultTab ?? 'ssq'` 并 `fetchDailyPicks()`。
- [ ] **Step 4: 跑测试通过 + `npx vue-tsc --noEmit`**

- [ ] **Step 5: 提交**

```bash
git add src/components/DailyPicksModal.vue src/components/__tests__/DailyPicksModal.test.ts
git commit -m "feat: DailyPicksModal（双色球/大乐透双标签每日一荐弹窗）"
```

---

### Task 8: PageHeader 集成新图标

**Files:**
- Modify: `src/components/PageHeader.vue`

**Interfaces:**
- Consumes：`DailyPicksModal`（Task 7）；图标 `RiSparkleLine`（金色 `#F59E0B`；**若 @remixicon/vue 无此导出改用 `RiFlashLine`**，实现前 grep `node_modules/@remixicon/vue` 验证）

- [ ] **Step 1: 修改 `PageHeader.vue`**

在 `.header-actions` 内"往期"（trend-btn）与"关于"（history-btn）之间插入：
```html
<button class="pick-btn" @click="showPicks = true">
  <RiSparkleLine class="pick-icon-svg" />
  <span class="header-tooltip">每日一荐</span>
</button>
```
`const showPicks = ref(false)`；模板末尾（DrawHistoryPanel 旁）加 `<DailyPicksModal :visible="showPicks" :default-tab="modelValue" @close="showPicks = false" />`。CSS：`.pick-btn` 并入现有 `.history-btn, .trend-btn` 的样式与 hover 规则组；`.pick-icon-svg { color: #F59E0B }`；移动端 media query 同规格（16px 图标）。

- [ ] **Step 2: 验证**

Run: `npx vue-tsc --noEmit && npx vitest run && npm run build`
Expected: 全绿。`npm run dev` 目视：三按钮顺序 = 往期 / ★(金) / 关于；hover 出"每日一荐"；点击弹窗、两标签可切、球体渲染、生成时间与免责文案可见。

- [ ] **Step 3: 提交**

```bash
git add src/components/PageHeader.vue
git commit -m "feat: 页头新增每日一荐入口图标（往期与关于之间）"
```

---

### Task 9: GitHub Actions workflow + main 同步 + 端到端验收

**Files:**
- Create: `dev` 分支上 `.github/workflows/daily-update.yml`（提交到 dev，再同步到 main）

**Interfaces:**
- Consumes：Task 1/3 脚本、Task 4 `includeFiles`、`npm ci`（dev 的 package-lock 含 tsx）
- Produces：每日 00:30（北京时间）dev 上自动出现 data 提交；`?type=health` 的 `servedFrom==='file'`

- [ ] **Step 1: 写 workflow（dev 分支）**

```yaml
name: Daily Lottery Data & Picks
on:
  schedule:
    - cron: '30 16 * * *'   # UTC ≙ 00:30 Asia/Shanghai；GitHub Actions 不支持 tz 字段
  workflow_dispatch: {}
permissions:
  contents: write
jobs:
  daily-update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { ref: dev, fetch-depth: 1 }
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - run: npm ci
      - run: node scripts/fetch-history.mjs
      - run: npx tsx scripts/generate-picks.ts
      - name: Commit data
        run: |
          git config user.name "GitHub Action"
          git config user.email "action@github.com"
          git add data/
          git commit -m "chore: daily lottery data & picks" || echo "No changes to commit"
          git push
        env: { GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }} }
```
提交：`git commit -m "ci: 每日数据+推荐 workflow（定义在 main 触发，执行 dev 脚本）"`

- [ ] **Step 2: 同步 workflow 文件到 main（不合并 dev 的 19 个提交）**

```bash
git fetch origin
git checkout -B ci-daily-main origin/main
git checkout dev -- .github/workflows/daily-update.yml
git add .github/workflows/daily-update.yml
git commit -m "ci: daily data & picks workflow"
git push origin ci-daily-main:main
git checkout dev
```
（若 main 已存在 `.github/workflows/` 旧文件则整目录覆盖为同一份；push 前 `git log origin/main -1` 确认无冲突。）

- [ ] **Step 3: 手动触发验证 workflow**

GitHub 仓库 Actions 页 → Daily Lottery Data & Picks → Run workflow（选 main）→ 观察：fetch 成功、picks 生成、dev 出现 `chore: daily lottery data & picks` 提交。失败常见点：500.com 在 Actions 运行器可达性、`npm ci` 锁文件一致性。

- [ ] **Step 4: 部署后验收（Vercel 自动部署 dev）**

等 Vercel 部署完成 → `curl "https://<msst 域名>/api/lottery?type=health"`：`servedFrom === 'file'`、`picks.ssqSets === 5`；`/api/picks` 返回 success=true。若 servedFrom='live' → 检查 `includeFiles` 是否生效（Review Focus #6）。

- [ ] **Step 5: 全量回归 + 提交说明**

Run: `npm run build && npx vitest run`（全绿）；`git log --oneline -12` 复核提交序列；在 `dev` 推送全部剩余提交（Task 1–8 的提交此时应都在 dev 本地，最后统一 `git push origin dev`）。

---

## Self-Review Notes（写计划时自查结论）

- Spec 覆盖：§1 数据文件→T1/T3；§2 抓取→T1；§3 预测器→T2；§4 生成→T3；§5 workflow→T9；§6 API→T4；§7 dev server→T5；§8 vercel.json→T4；§9 前端→T6/T7/T8；§10 测试→各任务内；部署拓扑→T9。无缺口。
- 类型一致性：`picks.json` 结构在 T3/T4/T5/T6 间同一形状（`data.picks` 即该 JSON）；`servedFrom` 仅出现在 API/health 响应；`DailyPicksData`（T6）= picks.json 内容类型。
- cron 换算已核对：00:30 Asia/Shanghai = 16:30 UTC（前一日）。
- `sv-SE` locale 输出 `YYYY-MM-DD HH:mm:ss`（无 T、无时区后缀）——T3 摘要与 T6 比对用的 `date` 字段均为 Asia/Shanghai 日历日。
