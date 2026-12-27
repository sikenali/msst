<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import MethodDiagram from './method-diagrams/MethodDiagram.vue'
import { methods } from './method-diagrams/methods'
const activeIndex = ref(0)

// 支持 ?m=<方法编号> 深链定位（编号见 methods[].no，如 6/7/11..18/23/25）
const route = useRoute()
const m = Number(route.query.m)
if (Number.isFinite(m)) {
  const idx = methods.findIndex((x) => Number(x.no) === m)
  if (idx >= 0) activeIndex.value = idx
}

function selectMethod(i: number) {
  activeIndex.value = i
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
        v-lg
        :class="['tab', { active: activeIndex === i }]"
        @click="selectMethod(i)"
      >
        <span class="tab-no">#{{ m.no }}</span>
        <span class="tab-title">{{ m.title }}</span>
      </button>
    </nav>

    <!-- 主区 -->
    <main class="main-area">
      <div class="diagram-wrap">
        <MethodDiagram :id="methods[activeIndex].no" />
        <div class="hint">{{ methods[activeIndex].note }}</div>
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
      </aside>
    </main>
  </div>
</template>

<style scoped>/* 变量全局定义于 main.css（固定浅色宣纸主题） */
.diagram-page {

  min-height: 100vh;
  background: var(--ink-bg);
  color: var(--text-primary);
  font-family: var(--font-body);
  display: flex;
  flex-direction: column;

}/* 顶栏 */
.top-bar {

  border-bottom: 1px solid var(--ink-border);
  background: var(--ink-surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  position: sticky;
  top: 0;
  z-index: 20;

}.top-inner {

  max-width: 1500px;
  margin: 0 auto;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;

}.top-logo {

  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--jade-light);
  text-decoration: none;

}.top-logo-text {

  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.05em;
  background: linear-gradient(135deg, var(--jade-light), var(--gold));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;

}.top-right {

  display: flex;
  align-items: center;
  gap: 16px;

}.top-title {

  font-size: 14px;
  color: var(--text-secondary);

}.top-back {

  font-size: 14px;
  color: var(--jade-light);
  text-decoration: none;
  padding: 6px 12px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  transition: all 0.2s;

}@media (hover: hover) and (pointer: fine) {
  .top-back:hover {

  background: rgba(59, 168, 115, 0.1);

  }
}/* 方法选择 */
.method-tabs {

  display: flex;
  gap: 6px;
  padding: 12px 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--ink-border);
  background: var(--ink-surface);
  scrollbar-width: thin;

}.tab {

  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 14px;
  border: 1px solid var(--ink-border);
  border-radius: 8px;
  background: var(--ink-soft-2);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.18s;
  font-family: var(--font-body);
  text-align: left;

}@media (hover: hover) and (pointer: fine) {
  .tab:hover {

  background: var(--ink-soft-5);
  color: var(--text-primary);

  }
}.tab.active {

  background: rgba(59, 168, 115, 0.12);
  border-color: rgba(59, 168, 115, 0.45);
  color: var(--jade-light);

}.tab-no {

  font-size: 10px;
  font-family: var(--font-mono);
  color: var(--gold);

}.tab-title {

  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;

}/* 主区 */
.main-area {

  flex: 1;
  display: flex;
  min-height: 0;

}/* SVG 图阵容器：居中展示，最大边长随视口收缩 */
.diagram-wrap {

  position: relative;
  flex: 1;
  min-height: 420px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  /* 图阵固定墨色底（图形按深色设计），不随主题切换 */
  background: #0a0c15;

}.diagram-wrap :deep(.method-diagram) {

  width: min(100%, 72vh, 640px);
  flex-shrink: 0;

}.hint {

  position: absolute;
  left: 16px;
  bottom: 14px;
  font-size: 11px;
  color: var(--text-dim);
  background: var(--ink-overlay);
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid var(--ink-border);
  pointer-events: none;

}/* 信息面板 */
.info-panel {

  width: 340px;
  flex-shrink: 0;
  border-left: 1px solid var(--ink-border);
  background: var(--ink-overlay);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  padding: 22px 22px 28px;
  overflow-y: auto;
  overscroll-behavior: contain;

}.panel-head {

  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;

}.panel-no {

  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--gold);
  padding: 3px 8px;
  border: 1px solid rgba(201, 168, 76, 0.4);
  border-radius: 6px;
  background: rgba(201, 168, 76, 0.08);

}.panel-title {

  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  line-height: 1.3;

}.panel-principle {

  font-size: 14px;
  line-height: 1.75;
  color: var(--text-secondary);
  margin: 0 0 18px;

}.panel-section {

  margin-bottom: 18px;

}.panel-sub {

  font-size: 12px;
  font-weight: 600;
  color: var(--text-dim);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin: 0 0 10px;

}.legend {

  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;

}.legend-item {

  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);

}.legend-dot {

  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.4);

}.legend-label {

  line-height: 1.4;

}.panel-note {

  font-size: 12px;
  line-height: 1.7;
  color: var(--text-dim);
  margin: 0;

}.panel-note code {

  font-family: var(--font-mono);
  color: var(--text-secondary);
  background: var(--ink-soft-5);
  padding: 1px 4px;
  border-radius: 6px;

}@media (max-width: 900px) {
.main-area {

    flex-direction: column;
  
}.info-panel {

    width: 100%;
    border-left: none;
    border-top: 1px solid var(--ink-border);
    max-height: 45vh;
  
}.diagram-wrap {

    min-height: 380px;
  
}

}
</style>
