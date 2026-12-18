<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { DiagramScene, type DiagramBuilder } from '@/three/scene'
import {
  buildPrimeComposite,
  buildUlam,
  buildQilin,
  buildMatrixBlue,
  buildYanghui,
  buildNinePalaces,
  buildFourCircles,
  buildGoldenSpiral,
  buildFibonacci,
  buildWuxingQilie,
  buildAxis34,
  buildDragonInheritance,
} from '@/three/builders'

interface LegendItem {
  label: string
  color: string
}

interface MethodDef {
  no: string
  title: string
  builder: DiagramBuilder
  principle: string
  legend: LegendItem[]
  note: string
}

const methods: MethodDef[] = [
  {
    no: '11',
    title: '质合数螺旋选号法',
    builder: buildPrimeComposite,
    principle:
      '以 01 为中心画三层顺时针螺旋（内层 01-09 / 中层 10-22 / 外层 23-33），标注每号质/合。质数 12 个（01 计入），常见质合比 2:4、3:3、4:2。三层圈层均衡分配，每层至少 1 枚，剔除全奇全偶、连号超 3 组等极端组合。',
    legend: [
      { label: '质数（01/02/03/05/07/11/13/17/19/23/29/31）', color: '#c9a84c' },
      { label: '合数', color: '#3ba873' },
      { label: '内/中/外层圈层', color: '#2d8a5e' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 高亮球为质数',
  },
  {
    no: '12',
    title: '乌拉姆螺旋选号法',
    builder: buildUlam,
    principle:
      '把 1-33 从中心起顺时针排成方阵，质数大量聚集在斜对角线上。跨斜线初选 6 红，分散到不同斜线（质数斜线 2~3 个、合数斜线 3~4 个），内圈小号、外圈大号兼顾，再校验大小/奇偶/质合比。6 号全挤一条斜线占比 <8%。',
    legend: [
      { label: '质数（11 个）', color: '#c9a84c' },
      { label: '合数（暗淡）', color: '#111422' },
      { label: '对角聚集引导线', color: '#8a7535' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 鎏金球为 11 个质数',
  },
  {
    no: '13',
    title: '麒麟四幻图（4×4 幻阵选蓝）',
    builder: buildQilin,
    principle:
      '蓝球 01-16 按"自上而下、从右向左"填 4×4 表，翻转两条对角线首尾号，得每行、每列、两对角线和均为 34 的幻阵。看上期蓝球位置类定下期备选：中心号取上下左右 4 邻位；边号跳过整行整列取对称；角号取周边 3 号 + 对角防。',
    legend: [
      { label: '中心号 06/07/10/11', color: '#3ba873' },
      { label: '边号 02/03/05/08/09/12/14/15', color: '#c9a84c' },
      { label: '角号 01/04/13/16', color: '#d94f4f' },
      { label: '行/列/对角和 = 34', color: '#8a7535' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 每行/列/对角恒 34',
  },
  {
    no: '14',
    title: '4×4 矩阵选蓝法',
    builder: buildMatrixBlue,
    principle:
      '蓝球 01-16 排成 4 行 4 列，四轮层层筛选：①行列定位（角/边/中心互不连期）②冷热遗漏（重点 6-11 期温号，上期蓝直接排除）③奇偶大小反转 ④两套公式取交集，最终锁 3 枚。',
    legend: [
      { label: '角号 01/04/13/16', color: '#d94f4f' },
      { label: '边号（8 个）', color: '#3b82f6' },
      { label: '中心号 06/07/10/11', color: '#3ba873' },
      { label: '最终候选（示例 06/10/14）', color: '#c9a84c' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 鎏金光柱 = 最终候选',
  },
  {
    no: '15',
    title: '攒九图杀号（杨辉幻圆）',
    builder: buildYanghui,
    principle:
      '南宋杨辉《续古摘奇算法》幻圆，1-33 以 9 为中心摊成同心圆 + 四轴（天枢/地衡/青龙/白虎），每个圆环/轴线 8 数之和恒为 138。按"轴线轮空、圆环轮空"原理挑杀号名单，剩余号再按 34 对称配对（1↔33…16↔18）每对至多取 1 个砍半。',
    legend: [
      { label: '中心 9（鎏金）', color: '#c9a84c' },
      { label: '质数', color: '#c9a84c' },
      { label: '合数', color: '#3ba873' },
      { label: '环/轴和值 = 138', color: '#8a7535' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 四环 + 四轴，和值恒 138',
  },
  {
    no: '16',
    title: '九宫归位选号法',
    builder: buildNinePalaces,
    principle:
      '33 红划 9 宫：一宫 01-04…九宫 31-33。每期 6 红常态分布在 4~6 宫；宫位连出 1~2 期大概率轮空，连空 2~3 期补号。挑 4~5 主攻宫 + 1~2 防守冷宫，只在选定宫内挑号，组完复核分散 4~6 宫、每宫默认 1 枚。',
    legend: [
      { label: '示例 6 红（03/07/14/19/27/32）', color: '#c9a84c' },
      { label: '未出号', color: '#3ba873' },
      { label: '洛书九宫方位', color: '#9492a0' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 鎏金球 = 示例命中 6 宫',
  },
  {
    no: '17',
    title: '四种幻圆图对位码法',
    builder: buildFourCircles,
    principle:
      '以 1、17、33 为中心和攒九图（9 为中心）共四张幻圆，把红球排成同心圆 + 放射径线。"对位码" = 与某红球同环线/径线上、隔圆心遥遥相对之号。前三张对位号之和固定（中心 1 为 35，中心 17/33 为 34），攒九图单独对照。',
    legend: [
      { label: '中心号（1/17/33/9）', color: '#c9a84c' },
      { label: '对位码示例（红线）', color: '#d94f4f' },
      { label: '环线', color: '#2d8a5e' },
      { label: '对位和：35 / 34 / 34 / 138', color: '#9492a0' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 红线 = 隔圆心对位关系',
  },
  {
    no: '23',
    title: '0.618 黄金分割选号法',
    builder: buildGoldenSpiral,
    principle:
      '黄金对数螺线（φ≈1.618）。红球 33×0.618≈20、33×0.382≈13 切三区：一区 01-12、二区 13-20、三区 21-33，二区固定放 2~3 个、一三区分剩余。蓝球黄金点 16×0.618≈10 → 蓝球重点 06-10。黄金胆码由上期和值均值×0.618/0.382 得出，冷热按 61.8:38.2 分配，成型后过滤全奇全偶、全挤一区、4~5 连号等垃圾组合。',
    legend: [
      { label: '一区 01-12（≈36%）', color: '#3ba873' },
      { label: '二区 13-20（≈24%）', color: '#c9a84c' },
      { label: '三区 21-33（≈40%）', color: '#d94f4f' },
      { label: '0.382 / 0.618 黄金分割点', color: '#e6c979' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 螺线按 φ 等比生长',
  },
  {
    no: '25',
    title: '斐波那契数列选号法',
    builder: buildFibonacci,
    principle:
      '斐波那契四分之一圆弧螺旋，数列 2/3/5/8/13/21/34 每段 90° 相切连续。民间把区间分"黄金段（数列内号高频）/过渡段/冷门段"优先选数列内号，再按数列递增节奏追号。文章结论：三步均属心理暗示，号码每期概率均等（6/33），守号倍投长期必亏——可视化用于理解概率本质。',
    legend: [
      { label: '黄金段 2/3/5', color: '#3ba873' },
      { label: '过渡段 8/13', color: '#c9a84c' },
      { label: '冷门段 21/34', color: '#d94f4f' },
      { label: '数列号（球径∝数值）', color: '#e8e6e3' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 球径随斐波那契值递增',
  },
  {
    no: '6',
    title: '五行七列图（大乐透前区）',
    builder: buildWuxingQilie,
    principle:
      '大乐透前区 01-35 按 7 个一组排 5 行（水 01-07、火 08-14、木 15-21、金 22-28、土 29-35），列对应除 7 余数，每期开 5 号必有整行哑火。横向"空行断龙"：某行连续 3 期以上没出号 → 下期该整行 7 个号全部杀掉（一次只砍一行）；纵向"热列断点"：近 5 期出号 3 个以上的列是热列，把该列遗漏最长的 2~3 个冷号摘出。两刀下来 35 → 约 25 个再组号。',
    legend: [
      { label: '水行 01-07', color: '#3b82f6' },
      { label: '火行 08-14', color: '#d94f4f' },
      { label: '木行 15-21', color: '#3ba873' },
      { label: '金行 22-28', color: '#c9a84c' },
      { label: '土行 29-35（空行断龙整行杀）', color: '#111422' },
      { label: '热列摘冷号（鎏金）', color: '#e6c979' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 土行整行杀 + 热列冷号高亮',
  },
  {
    no: '7',
    title: '首尾和 34（中轴线法）',
    builder: buildAxis34,
    principle:
      '红球 01-33 以 17 为对称轴，01+33=02+32=…=16+18=34；首尾和（龙头+凤尾）取值 7~61，高频段 31~40，34 为中枢。先预判龙头（如近期小号走势定在 06 附近），34−龙头=凤尾观察号（34−06=28），中间 4 红在龙头凤尾之间挑，允许首尾和在 30~38 浮动，不机械卡死 34。',
    legend: [
      { label: '对称轴 17（鎏金）', color: '#c9a84c' },
      { label: '龙头 06 / 凤尾 28（朱砂）', color: '#d94f4f' },
      { label: '中间 4 红 11/16/22/27（青玉）', color: '#3ba873' },
      { label: '其余配对（暗淡）', color: '#111422' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 每对红球和恒 34',
  },
  {
    no: '18',
    title: '龙头遗传图（走势惯性统计）',
    builder: buildDragonInheritance,
    principle:
      '龙头=上期最小红球。统计近 50 期"惯性"：80%+ 期龙头落在 01-09，分三区间有传承规律（整体符合率约 65%~70%）。极小区 01-03→下期约 78% 仍在 01-05；中小区 04-07→下期在上期 ±1~2 号内波动；偏大区 08-11→下期大概率回落小号。示例上期龙头 06，下期重点 04-08，盯 05/06/07。',
    legend: [
      { label: '极小区 01-03（→78% 落 01-05）', color: '#3ba873' },
      { label: '中小区 04-07（±1~2 波动）', color: '#c9a84c' },
      { label: '偏大区 08-11（回落小号）', color: '#d94f4f' },
      { label: '上期龙头 06（朱砂）', color: '#d94f4f' },
      { label: '下期重点 04-08（高亮）', color: '#e6c979' },
    ],
    note: '拖拽旋转 · 滚轮缩放 · 区间惯性传承箭头',
  },
]

const activeIndex = ref(0)
const canvasHost = ref<HTMLElement | null>(null)
const scene = ref<DiagramScene | null>(null)
const error = ref<string | null>(null)

onMounted(() => {
  if (!canvasHost.value) return
  // 支持 ?m=11..17 深链定位方法
  const route = useRoute()
  const m = Number(route.query.m)
  if (Number.isFinite(m)) {
    const idx = methods.findIndex((x) => Number(x.no) === m)
    if (idx >= 0) activeIndex.value = idx
  }
  try {
    scene.value = new DiagramScene(canvasHost.value)
    scene.value.show(methods[activeIndex.value].builder)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'WebGL 初始化失败'
  }
})

onBeforeUnmount(() => {
  scene.value?.dispose()
  scene.value = null
})

function selectMethod(i: number) {
  activeIndex.value = i
  scene.value?.show(methods[i].builder)
}

function resetView() {
  scene.value?.resetView()
}
</script>

<template>
  <div class="diagram-page">
    <!-- 顶栏 -->
    <header class="top-bar">
      <div class="top-inner">
        <a href="/" class="top-logo">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
          <span class="top-logo-text">妙手神透</span>
        </a>
        <div class="top-right">
          <span class="top-title">选号方法图阵 · 幻方矩阵类</span>
          <a href="/analysis" class="top-back">返回分析</a>
        </div>
      </div>
    </header>

    <!-- 方法选择 -->
    <nav class="method-tabs" aria-label="方法选择">
      <button
        v-for="(m, i) in methods"
        :key="m.no"
        :class="['tab', { active: activeIndex === i }]"
        @click="selectMethod(i)"
      >
        <span class="tab-no">#{{ m.no }}</span>
        <span class="tab-title">{{ m.title }}</span>
      </button>
    </nav>

    <!-- 主区 -->
    <main class="main-area">
      <div class="canvas-wrap">
        <div ref="canvasHost" class="canvas-host" />
        <div v-if="error" class="error-box">{{ error }}</div>
        <div class="hint">拖拽旋转 · 滚轮缩放 · {{ methods[activeIndex].note }}</div>
      </div>

      <aside class="info-panel">
        <div class="panel-head">
          <span class="panel-no">#{{ methods[activeIndex].no }}</span>
          <h2 class="panel-title">{{ methods[activeIndex].title }}</h2>
        </div>
        <p class="panel-principle">{{ methods[activeIndex].principle }}</p>
        <div class="panel-section">
          <h3 class="panel-sub">图例</h3>
          <ul class="legend">
            <li v-for="item in methods[activeIndex].legend" :key="item.label" class="legend-item">
              <span class="legend-dot" :style="{ background: item.color }" />
              <span class="legend-label">{{ item.label }}</span>
            </li>
          </ul>
        </div>
        <div class="panel-section">
          <h3 class="panel-sub">说明</h3>
          <p class="panel-note">
            本图为 <code>选号方法总结.md</code> 第三类「图阵 / 幻方矩阵类」的可视化。
            所有方法仅作结构演示，不构成投注建议；彩票每期开奖独立随机，方法只能缩小范围、优化结构。
          </p>
        </div>
        <button class="reset-btn" @click="resetView">重置视角</button>
      </aside>
    </main>
  </div>
</template>

<style scoped>
:root {
  --ink-bg: #0a0c15;
  --ink-surface: #111422;
  --ink-card: #161a2e;
  --ink-border: #1e2440;
  --jade: #3ba873;
  --jade-light: #5ddb92;
  --gold: #c9a84c;
  --gold-dim: #8a7535;
  --vermillion: #d94f4f;
  --text-primary: #e8e6e3;
  --text-secondary: #9492a0;
  --text-dim: #5c5a6a;
  --font-display: 'Noto Serif SC', 'SourceHanSerifSC', serif;
  --font-body: 'Noto Sans SC', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
}

.diagram-page {
  min-height: 100vh;
  background: var(--ink-bg);
  color: var(--text-primary);
  font-family: var(--font-body);
  display: flex;
  flex-direction: column;
}

/* 顶栏 */
.top-bar {
  border-bottom: 1px solid var(--ink-border);
  background: rgba(10, 12, 21, 0.85);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  position: sticky;
  top: 0;
  z-index: 20;
}

.top-inner {
  max-width: 1500px;
  margin: 0 auto;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.top-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--jade-light);
  text-decoration: none;
}

.top-logo-text {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.05em;
  background: linear-gradient(135deg, var(--jade-light), var(--gold));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.top-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.top-title {
  font-size: 13px;
  color: var(--text-secondary);
}

.top-back {
  font-size: 13px;
  color: var(--jade-light);
  text-decoration: none;
  padding: 6px 12px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  transition: all 0.2s;
}

.top-back:hover {
  background: rgba(59, 168, 115, 0.1);
}

/* 方法选择 */
.method-tabs {
  display: flex;
  gap: 6px;
  padding: 12px 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--ink-border);
  background: rgba(17, 20, 34, 0.6);
  scrollbar-width: thin;
}

.tab {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 14px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.02);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.18s;
  font-family: var(--font-body);
  text-align: left;
}

.tab:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
}

.tab.active {
  background: rgba(59, 168, 115, 0.12);
  border-color: rgba(59, 168, 115, 0.45);
  color: var(--jade-light);
}

.tab-no {
  font-size: 10px;
  font-family: var(--font-mono);
  color: var(--gold);
}

.tab-title {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

/* 主区 */
.main-area {
  flex: 1;
  display: flex;
  min-height: 0;
}

.canvas-wrap {
  position: relative;
  flex: 1;
  min-height: 420px;
}

.canvas-host {
  position: absolute;
  inset: 0;
}

.canvas-host canvas {
  display: block;
  outline: none;
}

.hint {
  position: absolute;
  left: 16px;
  bottom: 14px;
  font-size: 11px;
  color: var(--text-dim);
  background: rgba(10, 12, 21, 0.7);
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid var(--ink-border);
  pointer-events: none;
}

.error-box {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--vermillion);
  font-size: 14px;
}

/* 信息面板 */
.info-panel {
  width: 340px;
  flex-shrink: 0;
  border-left: 1px solid var(--ink-border);
  background: rgba(17, 20, 34, 0.7);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  padding: 22px 22px 28px;
  overflow-y: auto;
}

.panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.panel-no {
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--gold);
  padding: 3px 8px;
  border: 1px solid rgba(201, 168, 76, 0.4);
  border-radius: 6px;
  background: rgba(201, 168, 76, 0.08);
}

.panel-title {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  line-height: 1.3;
}

.panel-principle {
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-secondary);
  margin: 0 0 18px;
}

.panel-section {
  margin-bottom: 18px;
}

.panel-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-dim);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin: 0 0 10px;
}

.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.4);
}

.legend-label {
  line-height: 1.4;
}

.panel-note {
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-dim);
  margin: 0;
}

.panel-note code {
  font-family: var(--font-mono);
  color: var(--text-secondary);
  background: rgba(255, 255, 255, 0.05);
  padding: 1px 4px;
  border-radius: 4px;
}

.reset-btn {
  width: 100%;
  padding: 10px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.18s;
}

.reset-btn:hover {
  background: rgba(59, 168, 115, 0.1);
  color: var(--jade-light);
  border-color: rgba(59, 168, 115, 0.4);
}

@media (max-width: 900px) {
  .main-area {
    flex-direction: column;
  }
  .info-panel {
    width: 100%;
    border-left: none;
    border-top: 1px solid var(--ink-border);
    max-height: 45vh;
  }
  .canvas-wrap {
    min-height: 380px;
  }
}
</style>
