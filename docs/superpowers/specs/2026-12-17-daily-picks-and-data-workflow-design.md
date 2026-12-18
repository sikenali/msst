# 设计：数据每日 Workflow + 「每日一荐」功能

日期：2026-12-17
状态：待审批
仓库：msst（Vue 3 + Vite 前端，Vercel `api/lottery.ts` 生产 API，`server/server.js` 本地开发 API）

## 意图 / 为什么

当前 msst 的开奖历史数据是**每次 API 请求时现场抓取** 500.com HTML（生产 `api/lottery.ts` 和本地 `server/server.js` 各一份重复逻辑），只有 24h 内存缓存（函数实例重启即失效），且只保留最近 30 期。
推荐号码必须**基于历史数据的走势趋势预测**（用户明确要求），而非随机或简单默认规则。

## 部署拓扑（重要约束）

- 远端 `origin/dev` 领先 `origin/main` 19 个提交，日常开发与 **Vercel 部署均走 `dev`**。
- GitHub Actions 的 `schedule` 触发器**只在默认分支 `main` 上运行**。因此：
  - `.github/workflows/daily-update.yml` 提交到 **`main`**（一次性，无需把 dev 领先提交合并进 main——main 只承载 workflow 文件）。
  - workflow 运行时 `actions/checkout` 指定 `ref: dev`，用 dev 的最新脚本与规则引擎执行，数据 commit **push 到 `dev`**（GITHUB_TOKEN `contents: write` 可推任意分支）。
  - `data/*.json` 首次生成提交在 **`dev`**。
  - 手动触发：GitHub Actions 页面 Run workflow（默认分支定义，内部同样 checkout dev）。
  - 运维备注：若日后修改 workflow 文件（在 dev 上改），需重新同步一份到 main 才影响定时任务；文档与代码评审时留意。

目标：
1. **数据侧换"workflow 方式"**（对齐参考项目 gudaoxuri/lottery_history 的每日 GitHub Actions 模式）：msst 仓库每天自动抓取全量历史 → 写入 `data/*.json` 并自动提交；API 改为读这些落盘文件，现场抓取只作为兜底。
2. **新增「每日一荐」功能**：页面右上角新增图标，hover 显示"每日一荐"，点击弹窗，双色球 / 大乐透两个标签页各显示当天推荐的 5 注号码。推荐号码**由 msst 自己的规则引擎（`src/rules`）基于全量历史生成**（不用上游仓库的预测文件——其双色球预测数据格式有误，含 34/35 等非法红球）。

## 目标 / 非目标

**目标**
- `data/ssq.json`、`data/dlt.json`：全量历史（双色球 ~3543 期自 2003，大乐透 ~2964 期自 2007），每日由 GitHub Actions 更新并提交。
- `data/picks.json`：每日一荐（双色球、大乐透各 5 注），由本仓规则引擎每日生成并提交。
- 生产 API 与本地 dev API 读文件服务数据；`/api/picks` 返回每日推荐。
- 前端右上角新图标 + 弹窗（双色球 / 大乐透两标签），展示推荐号码与生成时间。

**非目标**
- 不改前端现有历史数据展示行为（`useHistoryData` 仍 30 期展示，只是数据源变稳）。
- 不依赖上游 lottery_history 仓库的任何文件（其预测文件格式有 bug，弃用）。
- 不做推荐号码的中奖统计/追踪。
- 不改变 `type=refresh` / `type=health` 的现有语义（见下，仅小幅扩展）。

## 约束

- 生产部署在 Vercel（`vercel.json`，functions: `api/lottery.ts`，region hkg1）。工作流每次提交都会触发 Vercel 部署——数据文件必须随部署打包进函数（`includeFiles`）。
- `src/rules` 无浏览器依赖、无 `@/` 别名 import（已验证全部相对路径），可在 Node 脚本中直接运行（经 tsx）。
- 根 `package.json` 已有 `axios`、`cheerio`（依赖里），抓取脚本用 ESM `.mjs` 免新增运行时依赖；生成推荐脚本需要 `tsx`（新增 devDependency）。
- 数据文件格式沿用现有 API 的条目形状，前端零改动：ssq `{issue, red[6], blue}`；dlt `{issue, front[5], back[2]}`。

## 方案（已讨论的取舍）

| 决策点 | 备选 | 选择与理由 |
|---|---|---|
| 数据来源 | A) msst 自建 workflow 抓取落盘（本方案） B) 运行时读上游仓库 raw 文件 C) 维持现状运行时抓 HTML | **A**（用户确认）。自包含、数据全量、API 稳定；B 依赖他人仓库健康度与格式；C 即现状的缺点。 |
| 推荐号码来源 | A) 本仓规则引擎在 workflow 里生成 B) 上游 predict/*.txt C) 前端现场算 | **A**（用户最终决定"都用本项目的规则生成"）。B 的 ssq 文件实测是 5+2 大乐透格式且含 34/35，不可用；C 不是"每日一荐"且历史短。 |
| 抓取 URL | `history.php`（无参数）vs `history.php?limit=5000&sort=1` | 已实测：无参数只回 14KB 壳页；`limit=5000&sort=1` 一次返回全量（ssq 3543 行 / dlt 2964 行，`#tablelist` 表格）。用后者。 |
| 抓取失败处理 | 覆盖写 vs 与现有数据合并 | 与现有文件按期号**合并去重**（参考上游 BaseLottery.mergeData 思路）：即使某次抓取截断，历史不丢。 |

## 详细设计

### 1. 数据文件（新目录 `data/`，首次由本地运行脚本生成并提交）

- `data/ssq.json`：数组，**新→旧**排序。条目：`{"issue":"26144","red":[10,13,27,30,31,32],"blue":8}`
- `data/dlt.json`：数组，新→旧。条目：`{"issue":"26144","front":[11,23,24,26,31],"back":[6,12]}`
- `data/picks.json`：
  ```json
  {
    "date": "2026-12-17",
    "generatedAt": "2026-12-17T00:31:00+08:00",
    "ssq": { "sets": [ {"red": [1,2,3,4,5,6], "blue": 7} } ],  // 5 注
    "dlt": { "sets": [ {"front": [1,2,3,4,5], "back": [6,7]} } ] // 5 注
  }
  ```

### 2. `scripts/fetch-history.mjs`（ESM，Node 22，零新依赖）

- 对 ssq/dlt 各请求 `https://datachart.500.com/{ssq|dlt}/history/newinc/history.php?limit=5000&sort=1`（带浏览器 UA）。
- 解析 `#tablelist`：逐行取 td；找到形如 `^\d{5,6}$` 的期号单元格，其后 ssq 取 6 格红球 + 第 7 格蓝球；dlt 取 5 格前区 + 2 格后区；按范围校验（ssq 红 1–33 蓝 1–16；dlt 前 1–35 后 1–12），不合格行丢弃。
- 读现有 `data/*.json`（不存在则空），按期号 Map 合并，新数据优先，按 issueNumber 数字降序写出。
- 抓取到 0 条或请求失败 → `process.exit(1)`（workflow 因此不提交、保持旧数据，任务标红可见）。

### 3. `src/rules/predict/trendPredictor.ts`（新增，纯函数、可单测、**确定性**）

趋势预测器：基于全量历史的走势信号为每个号码打分，再经组合级校验取 5 注。

```ts
export interface TrendPicks {
  ssq: { sets: { red: number[]; blue: number }[] }   // 5 注
  dlt: { sets: { front: number[]; back: number[] }[] } // 5 注
}
export function buildTrendPicks(history: { ssq: number[][]; dlt: number[][] }): TrendPicks
// 入参每条形如 getHistoryDraws() 输出：ssq [...red, blue]、dlt [...front, ...back]，新→旧
```

**号码级打分（前区/红球）**，对每个号码 n 计算综合分（0–100 归一）：

| 因子 | 窗口 | 说明 | 权重 |
|---|---|---|---|
| 热号分 | 近 30 期 | 出现频次越高得分越高（走势"热"） | 0.35 |
| 遗漏回补分 | 当前遗漏 vs 历史平均遗漏 | 当前遗漏 ≥ 平均遗漏 × 1.5 时线性加分（"该出了"） | 0.25 |
| 动量分 | 近 10 期 | 最近 10 期出现次数（短期走势延续） | 0.15 |
| 蓝球/后区同理 | 近 30 期 + 平均遗漏 | 同模型，后区取 2 个互补（一热一冷优先） | — |

**杀号联动**（与站内体系一致，软性）：先用 `createDefaultEngine(type)` 的杀号规则算出 killed 集。候选池按 `(综合分降序, 被杀状态 非杀号优先, 号码升序)` 排序后取 Top 12 —— 被杀号**同分时被降权**而非硬性剔除。**控制器裁定（2026-12-17 运行时验证）**：默认 10 条杀号规则实测在真实数据上杀死 ssq 28/33、dlt 22/35（ssq 仅剩 5 个存活号，无法凑出 5 注），"硬性剔除"不可行；改为软性降权既保留趋势优先（用户主诉求），又保证候选池恒满、可产出 5 注，杀号一致性降为次要偏好。

**组合级**：候选池取综合分 Top 12（并列按号码升序）→ 生成 C(12,6)（ssq）/ C(12,5)（dlt）组合 → 组合打分：
- 三区（1-11/12-22/23-33 或前区 1-12/13-24/25-35）覆盖度
- 和值落在近 10 期实际和值区间内（走势连续性）
- 奇偶比 / 大小比平衡（与现有过滤器口径一致）
- 连号 ≤ 1 组

取组合分 Top 5（不重复合并）作为 5 注；蓝球/后区取打分 Top 3（ssq）/ Top 6 对（dlt，按对分排序），与 5 注**循环配对**（`[i % len]`，保证恒 5 注）。

**确定性要求**：全程无 `Math.random()`，同输入必同输出（同日重跑 workflow 结果不变，利于排查）。输出校验同 §1（范围/不重复/升序），非法即抛错。

### 4. `scripts/generate-picks.ts`（经 `npx tsx` 运行，新增 devDependency `tsx`）

- 读 `data/ssq.json` / `data/dlt.json`（缺失/空 → exit 1，提示先跑 fetch）。
- 调 `buildTrendPicks`，写 `data/picks.json`（§1 格式，`generatedAt` 东八区）。
- 打印摘要（5 注号码 + 打分 Top5 号码列表），成功 exit 0。

### 5. `.github/workflows/daily-update.yml`（提交到 **`main`**，见"部署拓扑"）

- 触发：`schedule: cron '30 0 * * *'`（`tz: Asia/Shanghai`，每日 00:30 针对当天奖期生成）+ `workflow_dispatch` 手动。
- `permissions: contents: write`。
- 步骤：`actions/checkout`（**`ref: dev`**，拿 dev 最新脚本/引擎）→ setup-node 22 → `npm ci` → `node scripts/fetch-history.mjs` → `npx tsx scripts/generate-picks.ts` → `git add data/` 并 commit（`|| echo "No changes"`）→ push 到 **dev**。
- 抓取/生成任一步失败即终止，不提交（dev 上数据保持上一版）。
- workflow 文件变更需同步回 main 才影响定时任务（运维备注，见"部署拓扑"）。

### 6. `api/lottery.ts`（Vercel）

- 模块加载时用 `fs` 读 `data/ssq.json`、`data/dlt.json`、`data/picks.json`（`path.join(process.cwd(), 'data')`；读失败按空处理）。
- `type=ssq|dlt`：文件有数据 → 直接返回文件内容（响应形状不变：`{success, data, count, lastUpdated, cached}`，`lastUpdated` 用文件内数据推导或读 picks 的 generatedAt；`cached: true`）。文件为空 → 走**现有**现场抓取 + cwl.gov.cn 兜底逻辑（原代码保留）。
- `type=picks`（新）：返回 `{ success: true, data: picks }`；picks.json 缺失 → `success:false, error: '每日一荐暂未生成'`。
- `type=health`：追加 `picks: { generatedAt, ssqSets, dltSets }` 与 `servedFrom: 'file' | 'live'`（数据源标识，部署后核对用，见风险备注）。`type=refresh` 语义不变（清内存缓存并触发一次现场抓取，作为文件缺失时的自愈路径）。

### 7. `server/server.js`（本地开发）

- 同样模块级读 `../data/*.json`；`/api/ssq`、`/api/dlt` 文件优先、空则走现有抓取逻辑；新增 `/api/picks`。
- 本地可用 `node scripts/fetch-history.mjs && npx tsx scripts/generate-picks.ts` 手动更新（等价于 workflow）。

### 8. `vercel.json`

- `rewrites` 增加：`{ "source": "/api/picks", "destination": "/api/lottery?type=picks" }`。
- `functions["api/lottery.ts"]` 增加 `"includeFiles": "data/**/*.json"`（保证数据文件打进函数包）。

### 9. 前端

**`src/composables/useDailyPicks.ts`**
- `fetch(${API_BASE_URL}/picks)`，localStorage 缓存键 `msst_daily_picks`，存 `{date, payload, timestamp}`；**仅当缓存的 date ≠ 今天（东八区）才发起请求**（对应"每日一荐"，当天反复打开不重复请求）。
- 返回 `picks`（`DailyPicks` 或 null）、`isLoading`、`fetchDailyPicks()`。

**`src/components/DailyPicksModal.vue`**（新组件，样式对齐 DrawHistoryPanel / IconModal 的弹窗范式）
- Props `visible`、emit `close`。
- 内部两个胶囊标签：双色球（红橙渐变主题）/ 大乐透（蓝紫渐变主题），默认按当前全局 tab（`modelValue` 由 PageHeader 传入）。
- 每个标签：5 注号码，球体样式复用 `DrawHistoryPanel` 的 `dhp-ball` 视觉（红球 / 蓝球、大乐透前区 / 后区），每注一行"第 N 注"。
- 底部：`generatedAt` 显示 + 免责文案（"规则引擎生成，仅供娱乐参考"，我的决定）。
- 数据为 null 时显示"今日推荐生成中"占位。

**`src/components/PageHeader.vue`**
- 在"往期"按钮与"关于"按钮**之间**插入第三个按钮：`RiSparkleLine`（金色 #F59E0B；若该导出在 @remixicon/vue 中缺失则换 `RiFlashLine`，实现时验证），32×32 与现有按钮同规格，hover 提示文案"每日一荐"（复用 `.header-tooltip` 机制）。
- 点击 → 打开 `DailyPicksModal`，传入当前 `modelValue` 作为默认标签。
- 因 HomePage 与 ResultPage 都使用 PageHeader，两页自动获得该入口。

### 10. 测试与验收（TDD 执行）

- vitest 新增：
  - `src/rules/predict/__tests__/trendPredictor.test.ts`：构造带已知热号/冷号/遗漏特征的固定 history，断言：打分排序符合预期因子（热号入 Top、被杀号被剔除）；输出形状（各 5 注）、号码范围/不重复/升序；**确定性**（同输入两次调用结果完全一致）；异常输入（history 过短）抛错。
  - `src/components/__tests__/DailyPicksModal.test.ts`：注入静态 picks 数据，断言两标签切换、ssq 显示 6+1 球、dlt 显示 5+2 球。
- 现有测试与 `npm run build`（vue-tsc）保持绿。
- 手动验收：本地跑两个脚本生成 data/；`node server/server.js` 下 `/api/ssq`、`/api/picks` 正确；`npm run dev` 打开页面看图标/弹窗/标签。

## 我的决定（未被明确讨论过的点，供审阅）

1. 每彩种 **5 注**（上游为 6 注；无特殊含义，5 注展示紧凑）。
2. workflow 时间 **00:30 北京时间**（对齐上游 ~08:30 的"当日生成"节奏，取早间）。
3. 蓝球/后区 Top 组合不足 5 个时**循环配对**（`[i % len]`），保证恒 5 注。
4. 保留现有现场抓取作为**文件为空时的兜底**（而非删除），`type=refresh` 语义不变。
5. picks 弹窗默认标签 = 当前页面彩种 tab（与 TabSwitcher 联动）。
6. 免责文案放弹窗底部（合规性考虑）。
7. 趋势因子权重与窗口：热 30 期 0.35 / 遗漏回补 0.25 / 动量 10 期 0.15（§3）；候选池 Top 12；被杀号剔除（与站内杀号体系一致）。参数集中在 trendPredictor 顶部常量，后续可调。
8. 跨分支拓扑：workflow 定义在 main、执行 checkout dev、数据 push dev（§部署拓扑）；数据文件首次提交在 dev。

## 风险备注

- **分支错配 = 静默失败**（审查者提示，最高风险）：若数据文件没进 Vercel 函数包（如 push 错分支 / includeFiles 漏配），API 会静默退回现场抓取，页面"看起来正常"但每日数据未生效。缓解：`/api/lottery?type=health` 增加 `servedFrom: 'file' | 'live'` 与 `picks.generatedAt` 字段，部署后核对；首个 workflow 跑完后人工确认 dev 上出现 data 提交且 Vercel 部署成功。
- 500.com 对 GitHub Actions（美国机房）可达性与上游仓库相同（上游同样方式每日跑通）；失败时 workflow 标红且数据保持旧版，无脏写。
- 每日一次数据提交触发 Vercel 部署（含 vue 构建），成本可忽略；若 Vercel 部署失败，线上仍是上一版数据文件，功能不挂。
- 推荐号基于统计走势，非中奖保证；弹窗免责文案兜底。确定性生成（无随机）意味着同日重跑结果一致，结果可追溯。
