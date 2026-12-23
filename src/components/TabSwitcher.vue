<script setup lang="ts">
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
  <!-- 彩种切换：标签居中、无背景；激活着色 + 底部小指示条 -->
  <div class="tab-container" role="tablist" aria-label="彩种切换">
    <button
      v-for="tab in tabs"
      :key="tab.type"
      v-lg.spotless
      class="tab-btn"
      :class="{ 'is-active': modelValue === tab.type }"
      :style="modelValue === tab.type ? { color: tab.activeColor } : undefined"
      role="tab"
      :aria-label="tab.label"
      :aria-selected="modelValue === tab.type"
      @click="switchTab(tab.type)"
    >
      <span class="tab-label">{{ tab.label }}</span>
      <span
        class="tab-indicator"
        :style="modelValue === tab.type ? { background: tab.activeColor } : undefined"
      ></span>
    </button>
  </div>
</template>

<style scoped>
.tab-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: transparent;
  padding: 0;
  white-space: nowrap;
}

.tab-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px;
  border: none;
  cursor: pointer;
  box-sizing: border-box;
  background: transparent;
  color: var(--glass-text-muted);
  font-family: 'SourceHanSans-Medium';
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition: color 0.25s ease;
}

.tab-btn:hover {
  color: var(--glass-text);
}

.tab-btn.is-active {
  font-weight: 700;
  font-family: 'SourceHanSans-SemiBold';
}

/* 底部指示条（替代背景高亮，满足"不需要背景"） */
.tab-indicator {
  position: absolute;
  bottom: 1px;
  left: 50%;
  transform: translateX(-50%);
  width: 18px;
  height: 3px;
  border-radius: 2px;
  opacity: 0;
  transition: opacity 0.25s ease;
}

.tab-btn.is-active .tab-indicator {
  opacity: 1;
}

/* 小屏手机适配：收紧内边距，避免与 logo/操作区重叠 */
@media screen and (max-width: 375px) {
  .tab-btn {
    padding: 8px 9px;
    font-size: 14px;
  }
}

/* 减少动态效果 */
@media (prefers-reduced-motion: reduce) {
  .tab-btn,
  .tab-indicator {
    transition: none;
  }
}
</style>
