<script setup lang="ts">
const modelValue = defineModel<'ssq' | 'dlt'>({ default: 'ssq' })

const props = defineProps<{
  /** icon 模式：只显示图标，hover 用 tooltip 显示全名，无原生 title */
  variant?: 'icon' | 'default'
}>()

const tabs = [
  { type: 'ssq', label: '双色球', short: '双色' },
  { type: 'dlt', label: '大乐透', short: '大乐' },
] as const

function switchTab(type: 'ssq' | 'dlt') {
  // defineModel 赋值时已自动 emit('update:modelValue', type)
  modelValue.value = type
}
</script>

<template>
  <!-- 选项卡容器 -->
  <div class="tab-container">
    <!-- 图标 + 短标签按钮，hover 显示全名 -->
    <button
      v-for="tab in tabs"
      :key="tab.type"
      v-lg
      class="tab-btn"
      :class="modelValue === tab.type ? 'tab-btn--active-' + tab.type : ''"
      :title="variant === 'icon' ? undefined : tab.label"
      :aria-label="tab.label"
      :aria-pressed="modelValue === tab.type"
      @click="switchTab(tab.type)"
    >
      <span class="tab-icon" :class="'tab-icon--' + tab.type" aria-hidden="true">
        <svg
          v-if="tab.type === 'ssq'"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
        >
          <circle cx="10" cy="13" r="6" fill="#EF4444" />
          <circle cx="17" cy="9" r="4.5" fill="#3B82F6" />
        </svg>
        <svg v-else viewBox="0 0 24 24" width="24" height="24" fill="none">
          <circle cx="9" cy="8.5" r="5" fill="#EF4444" />
          <circle cx="16" cy="12.5" r="5" fill="#3B82F6" />
          <circle cx="10" cy="17" r="4.5" fill="#F59E0B" />
        </svg>
      </span>
      <span v-if="variant !== 'icon'" class="tab-label">{{ tab.short }}</span>
      <span class="tab-tooltip" aria-hidden="true">{{ tab.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.tab-container {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  border-radius: 8px;
  background: var(--glass-bg-soft);
  padding: 0;
  white-space: nowrap;
}

.tab-btn {
  position: relative;
  height: 40px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.2;
  padding: 8px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  cursor: pointer;
  box-sizing: border-box;
  background: transparent;
  color: #92400E;
  font-family: 'SourceHanSans-Medium';
  white-space: nowrap;
  transition: color 0.4s cubic-bezier(0.4, 0, 0.2, 1), transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  z-index: 0;
}

.tab-btn::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 8px;
  opacity: 0;
  transition: opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: -1;
  pointer-events: none;
}

.tab-btn--active-ssq {
  color: #FFFFFF;
  font-family: 'SourceHanSans-SemiBold';
}
.tab-btn--active-ssq::before {
  opacity: 1;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  box-shadow: 0 2px 4px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.1);
}

.tab-btn--active-dlt {
  color: #FFFFFF;
  font-family: 'SourceHanSans-SemiBold';
}
.tab-btn--active-dlt::before {
  opacity: 1;
  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  box-shadow: 0 2px 4px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.1);
}

/* 图标 */
.tab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tab-icon svg {
  display: block;
}

/* hover 显示全名 tooltip */
.tab-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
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
  font-family: 'SourceHanSans-Medium';
  z-index: 2;
}

.tab-tooltip::before {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: rgba(0, 0, 0, 0.75);
}

.tab-btn:hover .tab-tooltip,
.tab-btn:focus-visible .tab-tooltip {
  opacity: 1;
  visibility: visible;
}

/* 移动端适配 - 缩小选项卡 */
@media screen and (max-width: 480px) {
  .tab-container {
    height: 40px;
    padding: 0;
  }

  .tab-btn {
    height: 38px;
    font-size: 13px;
    padding: 8px 12px;
  }
}

/* 小屏手机适配 */
@media screen and (max-width: 375px) {
  .tab-container {
    height: 40px;
    padding: 3px;
  }

  .tab-btn {
    height: 34px;
    font-size: 12px;
    padding: 6px 10px;
  }
}

/* 平板适配 */
@media screen and (min-width: 481px) and (max-width: 767px) {
  .tab-container {
    height: 50px;
    padding: 4px;
  }

  .tab-btn {
    height: 42px;
    font-size: 14px;
    padding: 10px 24px;
  }
}

/* 减少动态效果 */
@media (prefers-reduced-motion: reduce) {
  .tab-btn,
  .tab-btn::before,
  .tab-tooltip {
    transition: none;
  }
}
</style>
