<script setup lang="ts">
import { RiMoneyCnyCircleFill } from '@remixicon/vue'
import CopperCoinIcon from './CopperCoinIcon.vue'

const modelValue = defineModel<'ssq' | 'dlt'>({ default: 'ssq' })

const tabs = [
  { type: 'ssq', label: '双色球', activeColor: '#DC2626' },
  { type: 'dlt', label: '大乐透', activeColor: '#2563EB' },
] as const

function switchTab(type: 'ssq' | 'dlt') {
  // defineModel 赋值时已自动 emit('update:modelValue', type)
  modelValue.value = type
}
</script>

<template>
  <!-- 彩种切换：仅 2 个图标居中，hover 显示文字 -->
  <div class="tab-container" role="tablist" aria-label="彩种切换">
    <button
      v-for="tab in tabs"
      :key="tab.type"
      v-lg.spotless.nofocus
      class="tab-btn"
      :class="{ 'is-active': modelValue === tab.type }"
      role="tab"
      :aria-label="tab.label"
      :aria-selected="modelValue === tab.type"
      @click="switchTab(tab.type)"
    >
      <RiMoneyCnyCircleFill
        v-if="tab.type === 'ssq'"
        class="tab-icon"
        :style="modelValue === tab.type ? { color: tab.activeColor } : undefined"
      />
      <CopperCoinIcon
        v-else
        class="tab-icon"
        :style="modelValue === tab.type ? { color: tab.activeColor } : undefined"
      />
      <span
        class="tab-indicator"
        :style="modelValue === tab.type ? { background: tab.activeColor } : undefined"
      ></span>
      <span class="tab-tooltip">{{ tab.label }}</span>
    </button>
  </div>
</template>

<style scoped>.tab-container {

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: transparent;
  padding: 0;
  white-space: nowrap;

}/* 仅图标：无背景、无边框，激活时图标着色 + 底部小指示条 */
.tab-btn {

  position: relative;
  width: 36px;
  height: 36px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 2px 8px rgba(0, 0, 0, 0.12);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  transition: transform 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;

}@media (hover: hover) and (pointer: fine) {
  .tab-btn:hover {

  transform: translateY(-1px);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.24));

  }
}.tab-icon {

  width: 20px;
  height: 20px;
  color: var(--glass-text-muted);

}/* 底部指示条（激活色） */
.tab-indicator {

  position: absolute;
  bottom: -5px;
  left: 50%;
  transform: translateX(-50%);
  width: 14px;
  height: 3px;
  border-radius: 2px;
  opacity: 0;
  transition: opacity 0.25s ease;

}.tab-btn.is-active .tab-indicator {

  opacity: 1;

}/* hover 显示文字 tooltip（下方） */
.tab-tooltip {

  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s, visibility 0.2s;
  pointer-events: none;
  font-family: var(--font-cn);
  z-index: 3;

}.tab-tooltip::before {

  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .tab-btn:hover .tab-tooltip,
.tab-btn:focus-visible .tab-tooltip {

  opacity: 1;
  visibility: visible;

  }
}/* 小屏手机适配：收紧间距，避免与 logo/操作区重叠 */
@media screen and (max-width: 375px) {

  .tab-container {
    gap: 8px;
  }

  .tab-btn {
    width: 32px;
    height: 32px;
  }

  .tab-icon {
    width: 18px;
    height: 18px;
  }

}/* 减少动态效果 */
@media (prefers-reduced-motion: reduce) {

  .tab-btn,
  .tab-indicator,
  .tab-tooltip {
    transition: none;
  }

}
</style>
