# 设计：选号方法面板（方法 1-10 + 现有规则库）+ 接入主生成流程

日期：2026-12-18
状态：待审批
仓库：msst（Vue 3 + TS + Vite + Three.js，Vercel `api/lottery.ts` 生产 API，`server/server.js` 本地 API）

## 意图 / 为什么

`选号方法总结.md` 整理了 26 种彩票选号方法。当前 `src/views/MethodDiagrams.vue`（路由 `/diagrams`）已用 Three.js 把**第 11-17 种（图阵/幻方矩阵类）**做成"顶部选项卡 + 3D 图 + 右侧信息面板"。

用户希望为**前面的第 1-10 种**（尾数/算术公式类 1-6、首尾结构/和值跨度类 7-10）单独做一个**选号面板**：左侧方法列表，右侧上方对应 3D 图、中间规则文字、下方一个带动画的开关滑块。开关开启后，回到首页点"生财/有道"生成时，号码**按启用方法的规则推荐**；需要历史数据做基准的方法，历史开奖号由后台自动获取后再生成。

用户已确认：
1. **生成结果去向**：开关状态作为"当前推荐方法"接入**首页主生成流程**（面板是选择器，结果在首页/结果页展示）。
2. **入口**：新增**独立路由 `/method-panel`**。
3. **多开策略**：方法**互斥**，一次只启用一种，切到别的方法自动关闭前一个。
4. **范围与复用**：面板**可超过 10 种**；**能复用的就复用现有规则，没有的才新写**；现有规则库里已有的非文档方法（万能13码等）**也一并收入**。

## 现状（已核实）

- 历史数据已就绪：`api/lottery.ts` 从 500.com 抓双色球/大乐透近 30 期（cwl.gov.cn 兜底）；`src/composables/useHistoryData.ts` 自动拉取并缓存 localStorage，`getHistoryDraws(type)` 输出 `number[][]`（ssq `[...red, blue]`、dlt `[...front, ...back]`，新→旧）。**"后台自动获取"已具备，无需新增抓取。**
- 3D 基础设施齐备：`src/three/scene.ts`（`DiagramScene`，`show(builder)` 切换、bloom、OrbitControls）、`theme.ts`（JADE & INK + 坐标/常量）、`builders.ts`（`addBall/addHalo/addGlowRing/addBar/addFlatLabel/addPlatform` + 11-17 构建器）、`labels.ts`。
- 规则库齐备：`src/rules/` 的 `allKillRules`（27 条）、`allSelectRules`（14 条）、`allBoldRules`（11 条）、`allFilters`（7 条）、`allMatrixRules`；`base.ts` 提供 `getMainNums/getBackNums/numFreq/isPrime/getTails/tailFreq/missHistory`、`FIVE_ROWS/SEVEN_COLS`。
- 生成流程：`useLottery.ts` 的 `generateSSQ/generateDLT` 通过 `mergeNumbers(fixed, weightMap, range, target, killed)` 逐级补齐；`getKilledSet(range)` 汇总杀号。`useRuleEngine.ts` 的 `selectRuleNames/killRuleNames/...` 是现有规则开关状态。

**方法 1-10 与现有规则库的重叠（决定了"复用 vs 新写"）**：

| 方法 | 复用点 | 处理 |
|---|---|---|
| 1 首尾合跨杀号 | 现有 `headTailDiffTailKill`（首尾差值取尾杀号）已实现**跨尾**半 | 组合：复用跨尾半 + 新写合尾半 |
| 2 同位叠加 | 无 | 新写 |
| 3 凤尾÷龙头余数 | 无 | 新写 |
| 4 除7余数杀号 | 现有 `remainder012Kill` 是除 3，维度不同 | 新写（除 7 版） |
| 5 替数围红 | 无 | 新写 |
| 6 五行七列 | 现有 `fiveRowSevenColKill` 本体 | **直接复用**（按实际行为写规则文字） |
| 7 首尾和34 | 现有 `headTailSumZoneSelect`（首尾和定区法） | 复用 + 对齐 34 中枢文案 |
| 8 首尾差+首尾和 | 无 | 新写 |
| 9 九步组号法 | 现有 `fiveStepSelect`（五步公式法）思路近但步骤不同 | 新写（九步） |
| 10 分层点杀 | 现有 `fourLayerRedKill` 维度不同 | 新写 |

## 目标 / 非目标 / 反目标

**目标**
- 新增 `/method-panel` 独立页，布局 = 左侧方法列表 + 右侧上 3D 图 + 中规则文字 + 下互斥开关滑块（点击有动画）。
- 面板方法列表 = **方法 1-10（文档，复用/新写）+ 现有规则库方法**（文档 11-21 对应的现有规则如质合数螺旋/九宫选号/奇异数定胆/大乐透黄金分割/五步公式/首尾和定区/五行七列/奇异数杀号/蓝球12杀法，以及非文档的万能13码/奖号时钟法/三点合围/横标纵标/后区双子星/红蓝一体/012路/斜连/九维交叉/尾数对码/6点交叉/四重杀红等），全部复用现有实现；**新增仅限方法 1-10 缺失的部分**。总数 > 10，左侧按类别分组。
- 每种方法都有：一张 Three.js 图、规则文字、图例、产号/杀号逻辑（复用现有规则或新写模块）。
- 开关开启 → 全局记录当前启用方法（互斥、localStorage 持久化）；首页生成时号码按该方法规则推荐。
- 历史数据做基准的方法在生成时后台自动用已缓存/已抓取的历史（复用 `useHistoryData`）。

**非目标**
- 不改现有 `/diagrams`（11-17）页与现有规则弹窗（杀号/选号/定胆/过滤/矩阵）行为；面板方法是**独立于**现有规则引擎的新一层，面板复用现有规则**逻辑**但不改动其开关状态机制。
- 不做中奖统计/追踪。
- ~~不改 `api/lottery.ts` 抓取逻辑（历史数据已足够）~~ → **已修订（2026-12-22）**：500.com 主源单页仅约 30 期，不足方法 9「九步组号法」的 ≥40 期需求；已允许 `api/lottery.ts` 与 `server/server.js` 在 SSQ 主源 < 40 期时用 cwl.gov.cn（50 期）补充（`needsSupplement`/`selectBestData`/`normalizeIssue`），保证方法 9 生产可用。DLT 不做补充（无 DLT 方法需 >5 期，且 cwl DLT 接口 404）。
- 方法 22-26（科普/辟谣/验证，不产号）不纳入面板产号/杀号清单。

**反目标（失败定义）**
- 面板开关开启后，首页生成的号码**没有**遵循启用方法的规则（那整个功能就形同虚设）。
- 启用方法为 DLT 专属（方法 6）时，在 SSQ 页生成仍强制套用 → 应明确不适用并回退 + 生成时 toast 提示，而非硬套。
- 面板方法的杀号**泄漏**到非本方法的彩种区（如红球方法杀进蓝球池）。

## 约束

- 方法 1-5、7-10 是**双色球红球**逻辑；方法 6（五行七列图）是**大乐透前区**逻辑 → 面板需区分彩种。
- **彩种通用性**（用户确认）：方法 1-5、7、8、10 两彩种通用（逻辑与彩种无关，范围/对称轴按 `range` 推）；方法 6 仅大乐透（5×7 为 35 前区设计）；方法 9 仅双色球（6 红 + 三区比 + AC 值为 SSQ 专属结构）。
- 3D 图形统一铺在 XZ 平面（y=0），颜色取 `THEME`（墨底/青玉/鎏金/朱砂），与现有 `/diagrams` 视觉一致。
- 规则推导部分为纯函数、可单测、**不含 `Math.random`**（确定性，便于验证"按规则"）；仅当候选池不足需随机补齐时才随机。
- 复用现有 `DiagramScene`、`addBall` 等原语与 `useHistoryData`，不重复造基础设施。
- `useLottery.ts` 的生成签名不变，面板方法作为**候选池/杀号集的补充来源**注入，避免破坏现有多规则叠加。

## 方案（已讨论的取舍）

| 决策点 | 备选 | 选择与理由 |
|---|---|---|
| 整体架构 | A) 独立方法模块 + 独立面板页 + 接入主流程 B) 先做可视化、生成逻辑用现有近似规则 C) 塞进现有 RuleEngine 的 SelectRule/KillRule | **A**（用户确认）。方法模块自包含、互不耦合，后续可扩展；C 会把杀号/选号混进通用引擎、把图/文案/产号逻辑拆散。 |
| 面板入口 | 独立路由 `/method-panel` vs 首页区块/弹窗 | **独立路由**（用户确认），与 `/diagrams` 并列。 |
| 多开策略 | 互斥 vs 可多开汇总 | **互斥**（用户确认）。 |
| 生成结果去向 | 面板内显示 vs 接入首页主流程 vs 两者 | **接入首页主流程**（用户确认）。 |
| 面板覆盖范围 | 方法 1-10 vs 1-21 vs 全部 26 | **方法 1-10 为核心**（用户确认）+ 现有规则库方法**一并收入**（用户确认）→ 总数 > 10。 |
| 方法 6/7 实现 | 复用 vs 从零重写 | **复用**（用户确认"能复用的就复用"）：方法 6 用 `fiveRowSevenColKill`，方法 7 用 `headTailSumZoneSelect` 对齐 34 文案；方法 1 组合跨尾 + 新写合尾；其余新写。 |
| 面板方法 vs 现有引擎规则叠加 | 面板方法完全覆盖 vs 面板方法作为主候选源、现有杀号仍叠加 | **面板方法为主候选源 + 现有杀号仍叠加**（union killed）：无面板方法时行为完全不变；有面板方法时其候选池优先，现有杀号规则仍作为一致性过滤保留。 |
| 杀号作用域 | 并入红球+蓝球 vs 仅并入主区（红球/前区） | **仅并入主区**：面板方法 1-10 都是红球/前区方法，其 `killed` 只并入 `range=33/35` 的主区调用，**不**并入蓝球/后区（`range=16/12`），避免泄漏。 |

## 详细设计

### 1. 方法模块（新 `src/rules/methodPanel/`）

统一接口，每种方法一个文件，汇总在 `index.ts` 导出 `methodPanelMethods: MethodModule[]` 与 `getMethodModule(id)`。

```ts
import type { LotteryType } from '@/rules/types'
import type { DiagramBuilder } from '@/three/scene'

export type MethodKind = 'select' | 'kill'
export interface LegendItem { label: string; color: string }

export interface MethodResult {
  candidates?: number[]      // select 类：推荐候选池（升序、去重、在范围内）
  killed?: Set<number>       // kill 类：杀号集（仅主区/红球/前区）
  blueCandidates?: number[]  // 可选：蓝球/后区候选（方法 9 用）
  blueKilled?: Set<number>   // 可选：蓝球/后区杀号
  note: string               // 本次推导说明
}

export interface MethodModule {
  id: string
  no: number                 // 文档编号（现有规则复用可用其原编号）
  title: string
  category: string           // '尾数算术' | '首尾结构' | '图阵幻方' | '统计数据' | '现有规则'
  kind: MethodKind
  appliesTo: LotteryType[]
  source: 'doc' | 'existing' // doc=方法1-10新写/复用；existing=直接挂现有规则库
  existingRuleName?: string  // 若为现有规则，其 name（复用其 apply）
  principle: string          // 面板"规则文字"
  legend: LegendItem[]
  note: string               // 面板图下方小字
  builder: DiagramBuilder
  apply(history: number[][], type: LotteryType): MethodResult
}
```

各方法要点（规则推导严格按 `选号方法总结.md`；`history` 新→旧，`getMainNums` 取前区/红球；`type='dlt'` 时取前 5）。`appliesTo` 明确彩种适用范围：**1-5、7、8、10 两彩种通用**（逻辑与彩种无关，范围/对称轴按 `range` 推）；**6 仅大乐透**（5×7 专为 35 前区）；**9 仅双色球**（6 红 + 三区比 + AC 值为 SSQ 专属结构）。

| # | id | 类别 | 对象/kind | appliesTo | 规则推导与确定性读法 |
|---|---|---|---|---|---|
| 1 | head-tail-cross | 尾数算术 | 主区 / kill | ssq,dlt | 上期龙头+凤尾→合尾=(和)%10、跨尾=(差)%10；两尾全部号入 killed；合尾=跨尾则单尾全杀。**复用** `headTailDiffTailKill` 求跨尾半，新写合尾半。示例 02/32→杀 04,10,14,20,24,30。 |
| 2 | position-tail-overlay | 尾数算术 | 主区 / select | ssq,dlt | 上上期+上期主区升序，同位相加取个位得 N 尾（SSQ 6 / DLT 5）；**确定读法**：出现次数最多尾=黄金胆尾；并列取近 3 期该尾更热者；candidates=该尾对应号；某尾连续 3 期未露面则剔除。 |
| 3 | tail-remainder | 尾数算术 | 主区 / select | ssq,dlt | 凤尾÷龙头取余数个位=重点尾；candidates=该尾对应号；龙头=01 时余数恒 0 只作防守（note 提示）。 |
| 4 | seven-remainder | 尾数算术 | 主区 / kill | ssq,dlt | 按除 7 余数分 7 组；**确定读法**：近 10 期每组出号次数，取最少组为"休眠组"（并列取组号小者）整组入 killed；若近 3 期仍零出则再取次冷一组（最多 2 组）。 |
| 5 | substitute-ring | 尾数算术 | 主区 / select | ssq,dlt | 尾数互替 1↔6…5↔0；上期主区尾数对照替数表→替补尾；**确定读法**：按近 10 期冷热对替补尾排序取前 4 枚核心替数胆码，分散 1-11/12-22/23-33 三区，叠加 1~2 枚上期重号/邻号；candidates=这些号。 |
| 6 | five-row-seven-col | 图阵幻方 | 前区 / kill | dlt | **直接复用** `fiveRowSevenColKill`：近 3 期 ≤1 次出号的行/列整组杀（规则文字按实际行为描述）。 |
| 7 | head-tail-sum-34 | 首尾结构 | 主区 / select | ssq,dlt | **复用** `headTailSumZoneSelect` 思路：对称轴=(range+1)/2（SSQ 17/和 34；DLT 18/和 36）；轴−龙头=凤尾观察号；首尾和允许 ±4 浮动；candidates=龙头、凤尾±及中间号。 |
| 8 | span-sum-cross | 首尾结构 | 主区 / select | ssq,dlt | 首尾差 SSQ 87% 落 18~26（核心 21~25，DLT 按同原理推 ~15~24）；首尾和围绕中枢（SSQ 34 / DLT 36，黄金段 ±6）；**确定读法**：取核心中点（差 SSQ 23 / DLT 20；和中枢）解 B−A=差、A+B=和→龙头/凤尾小范围（±1），中间按区间 2:2:2 + 奇偶 3:3 填充；candidates=这些号。 |
| 9 | nine-step-flow | 首尾结构 | 主区+蓝 / select | ssq | 九步校验链：三区比→二区取号段→小号枚数 2~4→冷热温配比（热2/温2-3/冷0-1）→关系码（1 重号+1 连号+1-2 边号、同尾≤3）→奇偶 2:4/3:3/4:2 + 和值 90~120 + 跨度 22~30→AC 值 3~10→蓝球独立筛 3 候选；**确定读法**：逐步构造候选号并逐条校验，失败回退放宽（放宽=上一档阈值外扩 1），不穷举 C(33,6)；candidates=通过链的号，blueCandidates=蓝球 3 候选。 |
| 10 | layer-point-kill | 首尾结构 | 主区 / kill | ssq,dlt | 区间层（近 3-5 期休眠区间热透支+长冷批量标，每区间留 1-2）+ 冷热层（过热≥3 期、超冷遗漏大两头杀）+ 尾数层（走冷尾全杀）；**确定读法**：各层按近 5/10/20 期频次定冷热，控制总量 6~12；killed=这些号。 |

`apply` 内对不足历史的方法返回空候选/killed 并给 `note`（如"需要至少 X 期历史"），上层据此提示。

**现有规则库方法**（`source:'existing'`）：面板额外收入 `allKillRules`（五行七列杀号、奇异数杀号、蓝球12杀法、012路、斜连、九维交叉、尾数对码、6点交叉、四重杀红等）+ `allSelectRules`（质合数螺旋选号法、九宫选号法、奇异数定胆选号、大乐透黄金分割法、五步公式法、首尾和定区法、万能13码/新版、奖号时钟法、三点合围、横标纵标法、后区双子星、红蓝一体等）+ `allBoldRules`（可作"定胆"类面板项）。每条生成一个 `MethodModule`（`existingRuleName` 指向其 `name`，`apply` 转发到对应规则并转成 `MethodResult`）。这些方法共用通用 3D 图（可按类别复用 11-17 的图或简化示意），不逐一新画。

### 2. Three.js 构建器（新 `src/three/methodBuilders.ts`）

方法 1-10 各一个 `buildXxx(parent: THREE.Group)`，复用 `addPlatform/addBall/addHalo/addGlowRing/addBar/addFlatLabel`，主题色取 `THEME`。要点：

| # | 图形 |
|---|---|
| 1 | 1-33 排成弧/轴，龙头/凤尾鎏金高亮，合尾+跨尾整组号朱砂压暗（被杀），加"合尾/跨尾"标签。 |
| 2 | 两期（N-1、N）各 6 红排两行 6 列，同列画"同位相加"细柱，列下显个位尾，黄金胆尾列鎏金光柱。 |
| 3 | 上期 6 红升序一行，龙头/凤尾两端球，中央"凤尾÷龙头"示意，余数尾对应号鎏金高亮。 |
| 4 | 7 组（余 0~6）各成列/扇区，休眠组整组朱砂压暗，其余青玉；中心"除 7 余数"。 |
| 5 | 5 对互替（1↔6…5↔0）细柱连成组，选中替数尾两球鎏金，其余青玉；底部三区分界线。 |
| 6 | 5×7 矩阵（水/火/木/金/土行标签，列=除 7 余数），空行整行朱砂压暗，热列冷号摘出；复用 `FIVE_ROWS/SEVEN_COLS`。 |
| 7 | 1-33 沿中轴 17 对称排两列/弧，17 鎏金，龙头+凤尾=34 配对高亮（01↔33…16↔18）。 |
| 8 | 2D 平面：x=首尾和、y=首尾差，核心区（和 31~40 × 差 21~25）金框 + 十字准星，落点朱砂。 |
| 9 | 9 步流程：9 节点围环/蛇形，1→9 鎏金渐亮，当前校验位高亮；蓝球独立节点。 |
| 10 | 三同心环（区间层/冷热层/尾数层），被杀号朱砂标记，存活青玉，中心"分层点杀"。 |

`methodBuilders.ts` 导出 `methodBuilder(id): DiagramBuilder`。现有规则库方法复用类别图或简化图（`builders.ts` 已含 11-17，可直接引用）。

### 3. 面板页（新 `src/views/MethodPanel.vue`，路由 `/method-panel`）

布局（沿用 `/diagrams` 的 INK 深色视觉与顶栏）：

```
┌──────────────────────────────────────────────┐
│ 顶栏：妙手神透  选号方法面板  返回分析          │
├──────────────┬───────────────────────────────┤
│ 方法列表(分组) │  Three.js canvas（上）          │
│ ▸尾数算术类    │───────────────────────────────│
│   #1 首尾合跨  │  规则文字 + 图例（中）           │
│   #2 同位叠加  │───────────────────────────────│
│ ▸首尾结构类    │  开关滑块（动画）+ 当前推荐说明    │
│ ▸现有规则库    │                                │
└──────────────┴───────────────────────────────┘
```

- 左侧列表按 `category` 分组折叠；当前项高亮；点击切换（仅切换查看，不自动开/关）。
- 右侧上：`DiagramScene` 实例（onMounted 建、onBeforeUnmount 销毁），`scene.show(builder)`。
- 右侧中：`principle` 规则文字 + `legend` 图例 + `note` 小字。
- 右侧下：互斥开关滑块（CSS 滑块，点击有位移/发光动画）。开启时若已有启用方法且不同 → 自动关闭旧的、启用当前；再次点击关闭。开启后显示"当前已启用：将按《X》推荐（回到首页生成生效）"。
- 无启用方法时：滑块下方显示"未启用任何方法，首页生成将使用默认/现有规则"。
- 面板对 `appliesTo` 不含当前彩种的方法显示"XX 专用"角标。

### 4. 全局状态（新 `src/composables/useMethodPanel.ts`）

```ts
export const activeMethodId = ref<string>('')   // '' = 未启用；互斥
// 初始化：从 localStorage 读 'msst_active_method'，页面刷新不丢
export function useMethodPanel() { return { activeMethodId } }
export function setActiveMethodId(id: string)   // 互斥：清旧的；写 localStorage
export function clearActiveMethod()             // 清空；写 localStorage
```

### 5. 接入主生成流程（改 `src/composables/useLottery.ts`）

- 新增 `getMethodPanelSource(type)`：若 `activeMethodId` 非空 → 取模块 `apply(getHistoryDraws(type), type)`；若模块 `appliesTo` 不含当前 `type` → 返回 `{ notApplicable: true }`（不适用，触发 toast）。
- `getKilledSet(range)`：现有 killed 基础上，**仅当 `range` 为主区（33/35）时** union 面板方法的 `killed`；蓝球/后区调用（range 16/12）**不**并入面板 killed（避免泄漏）。面板方法若有 `blueKilled` 则并入蓝球调用。
- `mergeNumbers(...)`：候选池填充顺序改为 **面板方法 `candidates`（若存在，优先）→ 引擎 select candidates → 加权池 → 随机**。
- 面板方法为 `kill` 时无候选池，仅 union killed（缩范围而非指定号码）。
- 面板方法有 `blueCandidates`（方法 9）时，蓝球/后区 `generateBlue/Back` 优先从其取。
- 生成时若 `notApplicable` → `toast('当前彩种不适用该方法，已回退默认/现有规则')`（复用 `Toast` 组件）。

面板方法不覆盖现有 `selectRuleNames`/`killRuleNames` 状态，仅作为**额外一层**注入（叠加语义见方案表）。

### 6. 入口链接

- `MethodPanel.vue` 顶栏"返回分析"→ `/analysis`。
- `RuleAnalysis.vue`（或首页）加"选号方法面板"入口链接 → `/method-panel`（对齐现有 `/diagrams` 入口样式）。`/diagrams` 现有入口保持不变。

### 7. 测试与验收（TDD）

- `src/rules/methodPanel/__tests__/`：对方法 1-10 用构造的固定 history 断言推导结果（如方法 1 输入 02/32 → killed 含 04,10,14,20,24,30；方法 4 锁休眠组整组入 killed；方法 6 仅适用于 dlt 且整行入 killed）。
- `src/composables/__tests__/useMethodPanel.test.ts`：互斥（设 A 再设 B → 仅 B）；localStorage 持久化；清空为 ''。
- 现有测试与 `npm run build`（vue-tsc）保持绿。
- 手动验收：`npm run dev` → `/method-panel` 切换 10 种看图与规则文字；开启某方法 → 首页点生成 → 结果页号码符合该方法；方法 6 在 SSQ 页生成不适用并 toast；开关动画正常；刷新页面启用状态保留。

## 我的决定（未被明确讨论过的点，供审阅）

1. 面板方法作为**独立新层**，不塞进现有 `selectRuleNames/killRuleNames`。
2. 面板方法候选池**优先**，现有杀号仍 union 叠加（仅主区），无面板方法时行为完全不变。
3. 面板方法 `killed` **只并入主区（红球/前区）**，不并入蓝球/后区（正确性修复，避免泄漏）。
4. 方法 6（DLT）在 SSQ 页启用时**不适用回退** + 生成时 toast 提示，不强制切换彩种。
5. 每种方法 `builder` 图形固定为"示意 + 示例高亮"，不随真实开奖号动态重算；真实规则只用于产号/杀号。
6. 规则推导不含 `Math.random`（确定性、可测）；仅候选池不足随机补齐时随机。
7. 方法 2 并列最多尾取近 3 期更热者；方法 4 取近 10 期频次最少组（并列取组号小），最多 2 组；方法 5 取前 4 枚替补胆码分散三区；方法 8 取核心中点（差 23、和 34）±1；方法 9 逐步构造、失败放宽 1 档；方法 10 按近 5/10/20 期定冷热控量 6~12。
8. 面板页不内嵌"生成按钮"，只做方法选择与开关；生成动作始终在首页完成。
9. `activeMethodId` **持久化 localStorage**（'msst_active_method'），刷新不丢。
10. 现有规则库方法共用类别通用图或复用 11-17 图，不逐一新画 3D 图（工程可控）。
11. **彩种通用性**：方法 1-5、7、8、10 设 `appliesTo:['ssq','dlt']`，对称轴/区间带按 `range` 推导（SSQ 34/18-26，DLT 36/15-24，为我的决定）；方法 6 `['dlt']`；方法 9 `['ssq']`。

## 风险备注

- **面板方法与现有规则冲突**：用户同时开面板方法（杀号类）与现有杀号/选号规则 → "union 杀号 + 面板候选优先"。缓解：面板开启时滑块下明确提示"将叠加现有已启用规则"。
- **历史数据不足**：冷启动首次抓取失败/为空 → `apply` 返回空候选 + note；`getHistoryDraws` 有本地缓存，无数据时生成回落现有随机流程，不报错。
- **方法 9 复杂度**：九步校验链较长 → 逐步实现为纯函数 + 单测，失败放宽 1 档，不引入随机捷径。
- **DLT 方法误用**：方法 6 在 SSQ 页启用被忽略 + toast 提示 + 面板"大乐透专用"角标。
- **面板方法数量膨胀**：收入现有规则库后条目多 → 左侧按类别分组折叠，避免列表过长难找。
