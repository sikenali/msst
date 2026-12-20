<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { DiagramScene } from '@/three/scene'
import { methodBuilder } from '@/three/methodBuilders'
import { methodPanelMethods } from '@/rules/methodPanel'
import type { MethodModule } from '@/rules/methodPanel'
import type { LotteryType } from '@/rules/types'
import {
  activeMethodId,
  clearActiveMethod,
  initActiveMethod,
  setActiveMethodId,
} from '@/composables/useMethodPanel'

const lotteryType = ref<LotteryType>('ssq')
const activeCategory = ref<string>('')
const selectedId = ref<string>(methodPanelMethods[0]?.id ?? '')

const canvasHost = ref<HTMLElement | null>(null)
const scene = ref<DiagramScene | null>(null)
const error = ref<string | null>(null)

const selectedMethod = computed<MethodModule>(
  () => methodPanelMethods.find((m) => m.id === selectedId.value) ?? methodPanelMethods[0],
)

/**
 * 类别顺序 = methodPanelMethods 中类别首次出现的顺序（数组顺序即列表顺序）。
 * 用于选项卡；分组则按「数组内连续段」切分，确保左侧列表展平后与数组顺序逐项一致。
 * 注：现有数据中「图阵幻方」出现在方法 6 与 existing-五行七列杀号（数组末尾前）两段，
 * 故该类别会出现两个分组——这是满足“数组顺序即列表顺序”的必然结果。
 */
const categories = computed<string[]>(() => {
  const seen: string[] = []
  for (const method of methodPanelMethods) {
    if (!seen.includes(method.category)) seen.push(method.category)
  }
  return seen
})

/** 当前类别筛选；未选类别时展示全部分组。分组 = 数组内同类别连续段，展平后严格等于数组顺序。 */
const visibleGroups = computed(() => {
  const groups: { category: string; methods: MethodModule[]; showLabel: boolean }[] = []
  for (const method of methodPanelMethods) {
    const last = groups[groups.length - 1]
    if (last && last.category === method.category) {
      last.methods.push(method)
    } else {
      // 类别不连续时（如上文的图阵幻方）另起一段，且不重复显示组名
      const continued = groups.some((g) => g.category === method.category)
      groups.push({ category: method.category, methods: [method], showLabel: !continued })
    }
  }
  return groups.filter((g) => !activeCategory.value || g.category === activeCategory.value)
})

const isApplicable = computed(() => selectedMethod.value.appliesTo.includes(lotteryType.value))
const exclusiveLabel = computed(() =>
  selectedMethod.value.appliesTo.includes('dlt') ? '大乐透专用' : '双色球专用',
)

const isSelectedActive = computed(() => activeMethodId.value === selectedMethod.value.id)
const currentActiveMethod = computed(() =>
  methodPanelMethods.find((m) => m.id === activeMethodId.value),
)
const toggleLabel = computed(() => (isSelectedActive.value ? '已启用' : '设为推荐'))

const statusTitle = computed(() => currentActiveMethod.value?.title ?? '')

onMounted(() => {
  initActiveMethod()
  if (!canvasHost.value) return
  try {
    scene.value = new DiagramScene(canvasHost.value)
    scene.value.show(methodBuilder(selectedMethod.value))
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'WebGL 初始化失败'
  }
})

onBeforeUnmount(() => {
  scene.value?.dispose()
  scene.value = null
})

function selectMethod(method: MethodModule) {
  selectedId.value = method.id
  scene.value?.show(methodBuilder(method))
}

function toggleCategory(category: string) {
  activeCategory.value = activeCategory.value === category ? '' : category
}

function toggleMethod() {
  if (isSelectedActive.value) clearActiveMethod()
  else setActiveMethodId(selectedMethod.value.id)
}

function resetView() {
  scene.value?.resetView()
}
</script>

<template>
  <div class="method-panel-page">
    <!-- 顶栏 -->
    <header class="top-bar">
      <div class="top-inner">
        <a href="/" class="top-logo">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
            />
          </svg>
          <span class="top-logo-text">妙手神透</span>
        </a>

        <div class="top-actions">
          <div class="type-switch" aria-label="彩种切换">
            <button
              :class="['type-btn', { active: lotteryType === 'ssq' }]"
              @click="lotteryType = 'ssq'"
            >
              双色球
            </button>
            <button
              :class="['type-btn', { active: lotteryType === 'dlt' }]"
              @click="lotteryType = 'dlt'"
            >
              大乐透
            </button>
          </div>
          <span class="top-divider" aria-hidden="true" />
          <span class="top-title">选号方法面板</span>
          <a href="/analysis" class="top-back">返回分析</a>
        </div>
      </div>
    </header>

    <!-- 类别选项卡：点击过滤左侧方法列表 -->
    <nav class="category-tabs" aria-label="方法类别">
      <button
        v-for="category in categories"
        :key="category"
        :class="['tab', { active: activeCategory === category }]"
        @click="toggleCategory(category)"
      >
        {{ category }}
      </button>
    </nav>

    <!-- 主区：左列表 + 右图/规则/开关 -->
    <main class="main-area">
      <aside class="method-list" aria-label="方法列表">
        <section
          v-for="group in visibleGroups"
          :key="`${group.category}-${group.methods[0].id}`"
          class="method-group"
        >
          <h3 v-if="group.showLabel" class="group-head">▸{{ group.category }}类</h3>
          <button
            v-for="method in group.methods"
            :key="method.id"
            :class="[
              'method-item',
              { active: method.id === selectedMethod.id, enabled: method.id === activeMethodId },
            ]"
            @click="selectMethod(method)"
          >
            <span class="method-no">#{{ method.no }}</span>
            <span class="method-title">{{ method.title }}</span>
            <span
              v-if="!method.appliesTo.includes(lotteryType)"
              class="method-badge"
            >
              {{ method.appliesTo.includes('dlt') ? '大乐透专用' : '双色球专用' }}
            </span>
          </button>
        </section>
        <p v-if="!visibleGroups.length" class="empty-hint">该类别暂无方法</p>
      </aside>

      <section class="panel-main">
        <!-- 上：3D 图阵 -->
        <div class="canvas-wrap">
          <div ref="canvasHost" class="canvas-host" />
          <div v-if="error" class="error-box">{{ error }}</div>
          <div class="hint">拖拽旋转 · 滚轮缩放 · 选号方法图阵 · {{ selectedMethod.note }}</div>
          <button class="reset-btn" @click="resetView">重置视角</button>
        </div>

        <!-- 中：规则文字 + 图例；下：互斥开关 -->
        <div class="info-panel">
          <div class="panel-head">
            <span class="panel-no">#{{ selectedMethod.no }}</span>
            <h2 class="panel-title">{{ selectedMethod.title }}</h2>
            <span class="kind-tag">{{ selectedMethod.kind === 'select' ? '选号' : '杀号' }}</span>
            <span v-if="!isApplicable" class="exclusive-badge">{{ exclusiveLabel }}</span>
          </div>

          <div class="rule-text">
            <p class="principle">{{ selectedMethod.principle }}</p>
            <ul v-if="selectedMethod.legend.length" class="legend">
              <li
                v-for="item in selectedMethod.legend"
                :key="item.label"
                class="legend-item"
              >
                <span class="legend-dot" :style="{ background: item.color }" />
                <span class="legend-label">{{ item.label }}</span>
              </li>
            </ul>
          </div>

          <p class="panel-note">{{ selectedMethod.note }}</p>

          <div class="toggle-row">
            <button
              :class="['toggle-switch', { on: isSelectedActive }]"
              role="switch"
              :aria-checked="isSelectedActive"
              :aria-label="`${toggleLabel}《${selectedMethod.title}》`"
              @click="toggleMethod"
            >
              <span class="track"><span class="knob" /></span>
              <span class="toggle-text">{{ toggleLabel }}</span>
            </button>
            <p class="toggle-hint">
              开启后首页生成将按该方法推荐；方法互斥，一次只启用一种。
            </p>
          </div>

          <p class="status-line">
            当前推荐：
            <strong v-if="currentActiveMethod" class="status-active">已启用《{{ statusTitle }}》</strong>
            <span v-else class="status-idle">未启用</span>
          </p>

          <p v-if="currentActiveMethod && !currentActiveMethod.appliesTo.includes(lotteryType)" class="status-warn">
            当前推荐方法不适用于{{ lotteryType === 'ssq' ? '双色球' : '大乐透' }}，生成时会回退默认/现有规则。
          </p>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.method-panel-page {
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

  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--ink-bg);
  color: var(--text-primary);
  font-family: var(--font-body);
  overflow: hidden;
}

/* 顶栏 */
.top-bar {
  flex-shrink: 0;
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
  gap: 16px;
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

.top-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.type-switch {
  display: flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--ink-border);
  border-radius: 10px;
  background: rgba(17, 20, 34, 0.9);
}

.type-btn {
  padding: 6px 14px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.18s;
}

.type-btn:hover {
  color: var(--text-primary);
}

.type-btn.active {
  background: var(--jade);
  color: #06210f;
  font-weight: 600;
}

.top-divider {
  width: 1px;
  height: 20px;
  background: var(--ink-border);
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

/* 类别选项卡 */
.category-tabs {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 10px 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--ink-border);
  background: rgba(17, 20, 34, 0.6);
  scrollbar-width: thin;
}

.tab {
  flex-shrink: 0;
  padding: 7px 14px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.02);
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s;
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

/* 主区 */
.main-area {
  flex: 1;
  min-height: 0;
  display: flex;
}

/* 左侧列表 */
.method-list {
  width: 300px;
  flex-shrink: 0;
  border-right: 1px solid var(--ink-border);
  background: rgba(17, 20, 34, 0.7);
  overflow-y: auto;
  padding: 14px 10px 24px;
}

.method-group {
  margin-bottom: 14px;
}

.group-head {
  margin: 0 0 8px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--gold);
  letter-spacing: 0.04em;
}

.method-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  margin-bottom: 3px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: all 0.16s;
}

.method-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
}

.method-item.active {
  background: rgba(59, 168, 115, 0.12);
  border-color: rgba(59, 168, 115, 0.45);
  color: var(--jade-light);
}

.method-item.enabled {
  border-color: rgba(201, 168, 76, 0.5);
  box-shadow: inset 0 0 0 1px rgba(201, 168, 76, 0.15);
}

.method-no {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold);
}

.method-title {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.method-badge {
  flex-shrink: 0;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 5px;
  border: 1px solid rgba(217, 79, 79, 0.45);
  color: var(--vermillion);
  background: rgba(217, 79, 79, 0.08);
}

.empty-hint {
  margin: 12px 8px;
  font-size: 12px;
  color: var(--text-dim);
}

/* 右侧面板 */
.panel-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.canvas-wrap {
  position: relative;
  flex: 1;
  min-height: 300px;
}

.canvas-host {
  position: absolute;
  inset: 0;
}

.canvas-host :deep(canvas) {
  display: block;
  outline: none;
}

.hint {
  position: absolute;
  left: 16px;
  bottom: 14px;
  max-width: calc(100% - 140px);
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

.reset-btn {
  position: absolute;
  right: 16px;
  bottom: 14px;
  padding: 6px 12px;
  border: 1px solid var(--ink-border);
  border-radius: 7px;
  background: rgba(17, 20, 34, 0.8);
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.18s;
}

.reset-btn:hover {
  color: var(--jade-light);
  border-color: rgba(59, 168, 115, 0.4);
}

.info-panel {
  flex-shrink: 0;
  max-height: 44%;
  overflow-y: auto;
  border-top: 1px solid var(--ink-border);
  background: rgba(17, 20, 34, 0.8);
  padding: 18px 24px 22px;
}

.panel-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}

.panel-no {
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--gold);
  padding: 2px 8px;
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

.kind-tag {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 5px;
  border: 1px solid rgba(59, 168, 115, 0.45);
  color: var(--jade-light);
  background: rgba(59, 168, 115, 0.08);
}

.exclusive-badge {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 5px;
  border: 1px solid rgba(217, 79, 79, 0.45);
  color: var(--vermillion);
  background: rgba(217, 79, 79, 0.08);
}

.rule-text {
  margin-bottom: 12px;
}

.principle {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-secondary);
}

.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-secondary);
}

.legend-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.4);
}

.panel-note {
  margin: 0 0 14px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-dim);
}

/* 开关滑块 */
.toggle-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 14px;
  margin-bottom: 10px;
  border: 1px solid var(--ink-border);
  border-radius: 10px;
  background: rgba(10, 12, 21, 0.5);
}

.toggle-switch {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: 13px;
  cursor: pointer;
}

.track {
  position: relative;
  width: 46px;
  height: 24px;
  border-radius: 999px;
  background: #262b45;
  border: 1px solid var(--ink-border);
  transition: background 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #8c8aa0;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.25s ease;
}

.toggle-switch.on .track {
  background: rgba(59, 168, 115, 0.35);
  border-color: rgba(93, 219, 146, 0.6);
  box-shadow: 0 0 14px rgba(59, 168, 115, 0.45);
}

.toggle-switch.on .knob {
  transform: translateX(22px);
  background: var(--jade-light);
}

.toggle-switch.on .toggle-text {
  color: var(--jade-light);
  font-weight: 600;
}

.toggle-hint {
  margin: 0;
  flex: 1;
  min-width: 180px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-dim);
}

.status-line {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.status-active {
  color: var(--gold);
  font-weight: 600;
}

.status-idle {
  color: var(--text-dim);
}

.status-warn {
  margin: 6px 0 0;
  font-size: 11px;
  color: var(--vermillion);
}

@media (max-width: 900px) {
  .method-panel-page {
    height: auto;
    overflow: visible;
  }
  .main-area {
    flex-direction: column;
  }
  .method-list {
    width: 100%;
    max-height: 34vh;
    border-right: none;
    border-bottom: 1px solid var(--ink-border);
  }
  .canvas-wrap {
    min-height: 340px;
  }
  .info-panel {
    max-height: none;
  }
  .top-title {
    display: none;
  }
}
</style>
