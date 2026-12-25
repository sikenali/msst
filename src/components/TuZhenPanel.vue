<script setup lang="ts">
import { ref, computed } from 'vue'
import { RiCloseLine, RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/vue'
import MethodDiagram from '@/views/method-diagrams/MethodDiagram.vue'
import { methods } from '@/views/method-diagrams/methods'
import { useEscapeClose } from '@/composables/useEscapeClose'
import FeaturePanelLayout from '@/components/FeaturePanelLayout.vue'

interface Props {
  visible: boolean
  /** 初始方法编号（如 11），缺省选第一个 */
  initialMethod?: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
}>()

// a11y：按 Esc 关闭弹框
useEscapeClose(() => props.visible, () => emit('close'))

const activeIndex = ref(0)

// 深链定位：initialMethod 传入方法编号（no），如 '11'
if (props.initialMethod) {
  const idx = methods.findIndex((x) => x.no === props.initialMethod)
  if (idx >= 0) activeIndex.value = idx
}

const current = computed(() => methods[activeIndex.value])

function selectMethod(i: number) {
  activeIndex.value = i
}

function prev() {
  if (activeIndex.value > 0) activeIndex.value--
}
function next() {
  if (activeIndex.value < methods.length - 1) activeIndex.value++
}

function handleOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) emit('close')
}
</script>

<template>
  <Transition name="tz-modal">
    <div v-if="visible" class="tz-overlay" @click="handleOverlayClick" aria-label="关闭弹窗">
      <div class="tz-content" role="dialog" aria-modal="true" aria-labelledby="tz-title">
        <div class="tz-header">
          <h3 class="tz-title" id="tz-title">图阵秘术</h3>
          <div class="tz-header-actions">
            <span class="tz-count">{{ activeIndex + 1 }} / {{ methods.length }}</span>
            <button v-lg class="tz-close" @click="emit('close')" aria-label="关闭">
              <RiCloseLine class="tz-close-icon" />
            </button>
          </div>
        </div>

        <FeaturePanelLayout class="tz-layout">
          <template #left>
            <div class="tz-methods">
              <span class="tz-left-title">选号方法 · 图阵矩阵类</span>
              <button
                v-for="(m, i) in methods"
                :key="m.no"
                v-lg
                :class="['tz-method', { active: activeIndex === i }]"
                @click="selectMethod(i)"
              >
                <span class="tz-method-no">#{{ m.no }}</span>
                <span class="tz-method-title">{{ m.title }}</span>
              </button>
            </div>
          </template>

          <template #graphic>
            <div class="tz-graphic">
              <div class="tz-diagram-wrap">
                <MethodDiagram :id="current.no" />
                <div class="hint">{{ current.note }}</div>
              </div>
            </div>
          </template>

          <template #desc>
            <div class="tz-desc">
              <div class="tz-desc-head">
                <span class="tz-desc-no">#{{ current.no }}</span>
                <h4 class="tz-desc-title">{{ current.title }}</h4>
              </div>
              <p class="tz-principle">{{ current.principle }}</p>
              <ul class="tz-legend">
                <li v-for="item in current.legend" :key="item.label" class="tz-legend-item">
                  <span class="tz-legend-dot" :style="{ background: item.color }" />
                  <span class="tz-legend-label">{{ item.label }}</span>
                </li>
              </ul>
            </div>
          </template>

          <template #footer>
            <button v-lg class="tz-nav" :disabled="activeIndex === 0" @click="prev">
              <RiArrowLeftSLine class="tz-nav-icon" /> 上一法
            </button>
            <span class="tz-nav-hint">仅作结构演示，不构成投注建议</span>
            <button v-lg class="tz-nav" :disabled="activeIndex === methods.length - 1" @click="next">
              下一法 <RiArrowRightSLine class="tz-nav-icon" />
            </button>
          </template>
        </FeaturePanelLayout>
      </div>
    </div>
  </Transition>
</template>

<style scoped>.tz-modal-enter-active {
 transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.tz-modal-leave-active {
 transition: opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.tz-modal-enter-active .tz-content {
 transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.tz-modal-leave-active .tz-content {
 transition: transform 0.25s cubic-bezier(0.4, 0, 1, 1), opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.tz-modal-enter-from, .tz-modal-leave-to {
 opacity: 0; 
}.tz-modal-enter-from .tz-content {
 transform: scale(0.9) translateY(24px); opacity: 0; 
}.tz-modal-leave-to .tz-content {
 transform: scale(0.94) translateY(12px); opacity: 0; 
}.tz-overlay {

  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;

}.tz-content {

  width: 1000px;
  max-width: 96vw;
  max-height: 90vh;
  border-radius: 18px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.08), 0 8px 16px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;

}.tz-layout {

  flex: 1;
  min-height: 0;
  border-radius: 0 0 18px 18px;
  border: none;
  border-top: 1px solid var(--glass-divider);
  background: transparent;

}.tz-header {

  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 0 16px;

}.tz-title {

  font-size: 16px;
  font-weight: 700;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;

}.tz-header-actions {

  display: flex;
  align-items: center;
  gap: 8px;

}.tz-count {

  font-size: 11px;
  color: var(--glass-text-muted);

}.tz-close {

  width: 28px;
  height: 28px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  padding: 0;
  background: transparent;
  transition: background 0.2s;

}@media (hover: hover) and (pointer: fine) {
  .tz-close:hover {
 background: rgba(0, 0, 0, 0.05); 
  }
}.tz-close-icon {
 width: 18px; height: 18px; color: var(--glass-text); 
}/* 左列：方法列表 */
.tz-methods {

  display: flex;
  flex-direction: column;
  gap: 4px;

}.tz-left-title {

  font-size: 11px;
  color: var(--glass-text-muted);
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: 4px;

}.tz-method {

  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--glass-text-muted);
  cursor: pointer;
  text-align: left;
  transition: all 0.18s;
  font-family: var(--font-cn);

}@media (hover: hover) and (pointer: fine) {
  .tz-method:hover {

  background: var(--glass-bg-soft);
  color: var(--glass-text);

  }
}.tz-method.active {

  background: rgba(59, 168, 115, 0.12);
  border-color: rgba(59, 168, 115, 0.45);
  color: var(--glass-text);

}.tz-method-no {

  font-size: 10px;
  font-family: monospace;
  color: #c9a84c;
  flex-shrink: 0;

}.tz-method-title {

  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

}/* 图形区 */
.tz-graphic {

  width: 100%;
  height: 100%;
  min-height: 0;

}.tz-diagram-wrap {

  position: relative;
  width: 100%;
  height: 100%;
  min-height: 360px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.2));
  border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.35));
  border-radius: 12px;
  overflow: hidden;
  padding: 16px;
  box-sizing: border-box;

}.tz-diagram-wrap :deep(.method-diagram) {

  width: min(100%, 56vh, 520px);
  flex-shrink: 0;

}.hint {

  position: absolute;
  left: 12px;
  bottom: 10px;
  font-size: 11px;
  color: var(--glass-text-muted);
  background: var(--glass-bg);
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--glass-divider);
  pointer-events: none;

}/* desc 区 */
.tz-desc-head {

  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;

}.tz-desc-no {

  font-size: 12px;
  font-family: monospace;
  color: #c9a84c;
  padding: 2px 8px;
  border: 1px solid rgba(201, 168, 76, 0.4);
  border-radius: 6px;
  background: rgba(201, 168, 76, 0.08);

}.tz-desc-title {

  font-size: 16px;
  font-weight: 700;
  color: var(--glass-text);
  margin: 0;

}.tz-principle {

  font-size: 14px;
  line-height: 1.75;
  color: var(--glass-text-muted);
  margin: 0 0 12px;

}.tz-legend {

  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;

}.tz-legend-item {

  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--glass-text-muted);

}.tz-legend-dot {

  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.4);

}/* footer：上一法/下一法 */
.tz-nav {

  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 18px;
  border: 1px solid var(--glass-divider);
  border-radius: 9999px;
  background: transparent;
  color: var(--glass-text);
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  font-family: var(--font-cn);
  transition: all 0.2s;

}@media (hover: hover) and (pointer: fine) {
  .tz-nav:hover:not(:disabled) {

  background: var(--glass-bg-soft);
  border-color: rgba(59, 168, 115, 0.45);

  }
}.tz-nav:disabled {

  opacity: 0.4;
  cursor: not-allowed;

}.tz-nav-icon {
 width: 16px; height: 16px; 
}.tz-nav-hint {

  font-size: 11px;
  color: var(--glass-text-muted);
  opacity: 0.7;

}@media screen and (max-width: 640px) {
.tz-overlay {
 padding: 12px; 
}.tz-content {
 width: 100%; max-height: 90vh; 
}.tz-diagram-wrap {
 min-height: 300px; 
}

}
</style>
