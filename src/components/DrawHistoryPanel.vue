<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { RiCloseLine, RiRefreshLine } from '@remixicon/vue'
import { useHistoryData, fetchHistoryData, isLoading } from '@/composables/useHistoryData'
import { computeOmissions } from '@/rules/omission'
import { useEscapeClose } from '@/composables/useEscapeClose'
import FeaturePanelLayout from '@/components/FeaturePanelLayout.vue'

const { ssqHistoryData, dltHistoryData, lastUpdated, dltLastUpdated } = useHistoryData()

interface Props {
  visible: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
}>()

// a11y：按 Esc 关闭弹框
useEscapeClose(() => props.visible, () => emit('close'))

const historyType = ref<'ssq' | 'dlt'>('ssq')
const showAll = ref(false)

function switchTab(type: 'ssq' | 'dlt') {
  historyType.value = type
}

const visibleCount = computed(() => showAll.value ? 50 : 10)

// history[0] = 最近一期；网格顶部行 = 最新开奖，不做反转
// 界面只显示最近 50 期（不显示全部历史），日构建（data/*.json 全量）机制不变
const displayData = computed(() => {
  const data = historyType.value === 'ssq' ? ssqHistoryData.value : dltHistoryData.value
  return data.slice(0, 50)
})

// 号码区范围：ssq 前区 33 / 后区 16；dlt 前区 35 / 后区 12
const frontRange = computed(() => historyType.value === 'ssq' ? 33 : 35)
const backRange = computed(() => historyType.value === 'ssq' ? 16 : 12)

// 前区 / 后区遗漏分别独立计算（一个号码可同属前后区，如 ssq 7）
const frontOmissions = computed(() =>
  computeOmissions(displayData.value.map(d => redBalls(d)), frontRange.value),
)
const backOmissions = computed(() =>
  computeOmissions(displayData.value.map(d => blueBalls(d)), backRange.value),
)

watch(() => props.visible, (val) => {
  if (val) {
    Promise.all([fetchHistoryData('ssq'), fetchHistoryData('dlt')])
  }
}, { immediate: true })

function redBalls(item: any): number[] {
  return 'red' in item ? item.red : item.front
}
function blueBalls(item: any): number[] {
  return 'blue' in item ? [item.blue] : item.back
}
function pad(n: number): string {
  return String(n).padStart(2, '0')
}

const manualRefreshTime = ref<string>('')
const updateTime = computed(() => manualRefreshTime.value || (historyType.value === 'ssq' ? lastUpdated.value : dltLastUpdated.value))

async function handleRefresh() {
  manualRefreshTime.value = new Date().toLocaleString('zh-CN')
  // force：跳过前端 1h 缓存，强制拉取最新数据
  await Promise.all([fetchHistoryData('ssq', { force: true }), fetchHistoryData('dlt', { force: true })])
}

function handleOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) emit('close')
}
</script>

<template>
  <Transition name="dhp-modal">
    <div v-if="visible" class="dhp-overlay" @click="handleOverlayClick" aria-label="关闭弹窗">
      <div class="dhp-content" :class="{ 'dhp-dlt': historyType === 'dlt' }" role="dialog" aria-modal="true" aria-labelledby="dhp-title">
        <div class="dhp-header">
          <h3 class="dhp-title" id="dhp-title">开奖历史</h3>
          <div class="dhp-header-actions">
            <span v-if="updateTime" class="dhp-update-time">更新: {{ updateTime }}</span>
            <button v-lg class="dhp-refresh" :class="{ loading: isLoading }" @click="handleRefresh" title="刷新数据">
              <RiRefreshLine class="dhp-refresh-icon" />
            </button>
            <button v-lg class="dhp-close" @click="emit('close')" aria-label="关闭">
              <RiCloseLine class="dhp-close-icon" />
            </button>
          </div>
        </div>
        <div class="dhp-divider"></div>

        <FeaturePanelLayout class="dhp-layout">
          <template #left>
            <div class="dhp-type">
              <span class="dhp-type-title">彩种</span>
              <button
                v-lg
                class="dhp-tab"
                :class="{ active: historyType === 'ssq' }"
                @click="switchTab('ssq')"
              >双色球 <em class="dhp-tab-count">({{ ssqHistoryData.length }})</em></button>
              <button
                v-lg
                class="dhp-tab"
                :class="{ active: historyType === 'dlt' }"
                @click="switchTab('dlt')"
              >大乐透 <em class="dhp-tab-count">({{ dltHistoryData.length }})</em></button>
            </div>
          </template>

          <template #graphic>
            <div class="dhp-graphic">
              <div v-if="isLoading && displayData.length === 0" class="dhp-empty">加载中...</div>
              <div v-else-if="displayData.length === 0" class="dhp-empty">暂无开奖数据，请点击右上角刷新重试</div>
              <div v-else class="dhp-scroll">
                <table class="dhp-grid">
                  <thead>
                    <tr class="dhp-grid-row dhp-grid-header">
                      <th class="dhp-cell dhp-cell--head dhp-cell--head-issue">期号</th>
                      <th v-for="n in frontRange" :key="'f' + n" class="dhp-cell dhp-cell--head dhp-cell--head-front">{{ pad(n) }}</th>
                      <th v-for="n in backRange" :key="'b' + n" class="dhp-cell dhp-cell--head dhp-cell--head-back">{{ pad(n) }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in displayData.slice(0, visibleCount)" :key="item.issue" class="dhp-grid-row">
                      <td class="dhp-cell dhp-cell--issue">{{ item.issue }}</td>
                      <td v-for="n in frontRange" :key="'f' + n" class="dhp-cell dhp-cell--front">
                        <span v-if="redBalls(item).includes(n)" class="dhp-cell--hit dhp-hit--front">{{ pad(n) }}</span>
                        <span v-else class="dhp-omit">{{ frontOmissions.get(n) }}</span>
                      </td>
                      <td v-for="n in backRange" :key="'b' + n" class="dhp-cell dhp-cell--back">
                        <span v-if="blueBalls(item).includes(n)" class="dhp-cell--hit dhp-hit--back">{{ pad(n) }}</span>
                        <span v-else class="dhp-omit">{{ backOmissions.get(n) }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>

          <template #desc>
            <div class="dhp-rule-desc">
              走势规则：横列为历史期次（最新一期在顶），纵列为号码；命中号码以高亮球呈现，其余显示该号当前遗漏值（号码最近未出期数）。遗漏越大越冷，可据此剔除冷号、捕捉回补。
            </div>
          </template>

          <template #footer>
            <button v-if="displayData.length > 10" v-lg class="dhp-more" @click="showAll = !showAll">
              {{ showAll ? '收起' : '展开全部' }}
              <span class="dhp-more-arrow">{{ showAll ? '↑' : '↓' }}</span>
            </button>
            <span v-else class="dhp-footer-hint">当前显示最近 {{ displayData.length }} 期</span>
          </template>
        </FeaturePanelLayout>
      </div>
    </div>
  </Transition>
</template>

<style scoped>.dhp-modal-enter-active {
 transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.dhp-modal-leave-active {
 transition: opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.dhp-modal-enter-active .dhp-content {
 transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.dhp-modal-leave-active .dhp-content {
 transition: transform 0.25s cubic-bezier(0.4, 0, 1, 1), opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.dhp-modal-enter-from,
.dhp-modal-leave-to {
 opacity: 0; 
}.dhp-modal-enter-from .dhp-content {
 transform: scale(0.88) translateY(30px); opacity: 0; 
}.dhp-modal-leave-to .dhp-content {
 transform: scale(0.92) translateY(15px); opacity: 0; 
}.dhp-overlay {

  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;

}/* R5：历史趋势更宽更高 */
.dhp-content {

  width: 900px;
  max-width: 96vw;
  max-height: 90vh;
  overflow: hidden;
  border-radius: 18px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.08), 0 8px 16px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;

}.dhp-layout {

  flex: 1;
  min-height: 0;
  border-radius: 0 0 18px 18px;
  border: none;
  border-top: 1px solid var(--glass-divider);
  background: transparent;

}.dhp-header {

  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 0 16px;

}.dhp-title {

  font-size: 16px;
  font-weight: 700;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;

}.dhp-close {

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
  transition: background 0.2s, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);

}@media (hover: hover) and (pointer: fine) {
  .dhp-close:hover {

  background: rgba(0, 0, 0, 0.05);

  }
}.dhp-close-icon {

  width: 18px;
  height: 18px;
  color: var(--glass-text);

}.dhp-header-actions {

  display: flex;
  align-items: center;
  gap: 4px;

}.dhp-refresh {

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
  transition: background 0.2s, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);

}@media (hover: hover) and (pointer: fine) {
  .dhp-refresh:hover {

  background: rgba(0, 0, 0, 0.05);

  }
}.dhp-refresh.loading .dhp-refresh-icon {

  animation: dhp-spin 0.8s linear infinite;

}.dhp-refresh-icon {

  width: 16px;
  height: 16px;
  color: var(--glass-text-muted);

}.dhp-update-time {

  font-size: 11px;
  color: var(--glass-text-muted);
  font-family: var(--font-cn);
  white-space: nowrap;

}@keyframes dhp-spin {
from {
 transform: rotate(0deg); 
}to {
 transform: rotate(360deg); 
}

}.dhp-divider {

  margin: 6px 16px 0 16px;
  height: 1px;
  background: var(--glass-divider);

}/* 左列：彩种切换（纵向） */
.dhp-type {

  display: flex;
  flex-direction: column;
  gap: 8px;

}.dhp-type-title {

  font-size: 11px;
  color: var(--glass-text-muted);
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;

}.dhp-tab {

  padding: 10px 12px;
  border: 1px solid var(--glass-divider);
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: var(--glass-text-muted);
  background: transparent;
  font-family: var(--font-cn);
  transition: color 0.25s, background 0.2s, border-color 0.2s;
  text-align: left;

}.dhp-tab.active {

  color: var(--glass-text);
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.5);

}.dhp-dlt .dhp-tab.active {

  background: rgba(59, 130, 246, 0.12);
  border-color: rgba(59, 130, 246, 0.5);

}.dhp-tab-count {

  font-style: normal;
  font-size: 11px;
  opacity: 0.7;

}.dhp-graphic {

  width: 100%;
  min-height: 0;
  /* 撑满 fpl-graphic 内容高度，使 .dhp-scroll 的 max-height 能按可视高度解析 */
  align-self: stretch;

}.dhp-scroll {

  /* 横向+纵向都在本容器内滚动，横线拉条固定在可视区底部，始终可见 */
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  max-height: 100%;
  overscroll-behavior: contain;

}.dhp-scroll::-webkit-scrollbar {

  height: 6px;

}.dhp-scroll::-webkit-scrollbar-thumb {

  background: #FCD34D;
  border-radius: 3px;

}.dhp-grid {

  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  font-family: var(--font-cn);

}.dhp-grid-row {

  border-bottom: 1px solid rgba(253, 230, 138, 0.25);

}.dhp-grid-row:nth-child(even) {

  background: rgba(255, 251, 235, 0.35);

}.dhp-grid-header th {

  position: sticky;
  top: 0;
  z-index: 2;
  background: var(--glass-bg);
  backdrop-filter: blur(8px);

}.dhp-cell {

  text-align: center;
  padding: 5px 2px;
  font-size: 11px;
  color: var(--glass-text-muted);
  white-space: nowrap;

}.dhp-cell--head {

  font-family: var(--font-cn);
  font-weight: 600;
  color: var(--glass-text);
  border-bottom: 1px solid var(--glass-divider);

}.dhp-cell--head-front {
 color: #B91C1C; 
}.dhp-cell--head-back {
 color: #1D4ED8; 
}.dhp-cell--issue {

  font-family: var(--font-cn);
  font-weight: 700;
  color: var(--glass-text);
  text-align: left;
  padding-left: 6px;
  /* 期号列宽度 = 5 位数字宽度 */
  min-width: 44px;

}.dhp-cell--front {
 border-right: 1px dashed rgba(253, 230, 138, 0.4); 
}.dhp-cell--back {
 background: rgba(239, 246, 255, 0.4); 
}.dhp-omit {

  display: inline-block;
  min-width: 20px;
  color: var(--color-amber-600);
  font-family: var(--font-cn);

}.dhp-cell--hit {

  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  font-family: var(--font-cn);
  line-height: 1;
  transition: transform 0.15s;

}@media (hover: hover) and (pointer: fine) {
  .dhp-cell--hit:hover {
 transform: scale(1.12); 
  }
}.dhp-hit--front {

  background: linear-gradient(135deg, #F87171, var(--color-red-600));
  color: #fff;
  box-shadow: 0 1px 3px rgba(220, 38, 38, 0.35);

}.dhp-hit--back {

  background: linear-gradient(135deg, #60A5FA, var(--color-blue-600));
  color: #fff;
  box-shadow: 0 1px 3px rgba(37, 99, 235, 0.35);

}.dhp-rule-desc {

  font-size: 13px;
  line-height: 1.7;

}.dhp-more {

  padding: 8px 24px;
  border: 1px dashed rgba(253, 230, 138, 0.5);
  border-radius: 9999px;
  background: rgba(255, 251, 235, 0.3);
  cursor: pointer;
  font-size: 14px; font-weight: 600;
  font-family: var(--font-cn);
  color: var(--glass-text-muted);
  transition: all 0.2s;

}@media (hover: hover) and (pointer: fine) {
  .dhp-more:hover {

  background: rgba(255, 251, 235, 0.7);
  border-color: rgba(253, 230, 138, 0.7);

  }
}.dhp-more-arrow {
 font-size: 12px; 
}.dhp-footer-hint {

  font-size: 12px;
  color: var(--glass-text-muted);

}.dhp-empty {

  text-align: center; padding: 30px 0;
  font-size: 14px; color: var(--glass-text-muted);
  font-family: var(--font-cn);

}/* 大乐透主题：后区高亮转紫 */
.dhp-dlt .dhp-hit--back {

  background: linear-gradient(135deg, #A78BFA, #7C3AED);
  box-shadow: 0 1px 3px rgba(124, 58, 237, 0.35);

}.dhp-dlt .dhp-cell--head-back {
 color: #6D28D9; 
}.dhp-dlt .dhp-cell--back {
 background: rgba(245, 243, 255, 0.5); 
}.dhp-dlt .dhp-cell--head-front {
 color: #B91C1C; 
}@media screen and (max-width: 480px) {
.dhp-overlay {
 padding: 12px; 
}.dhp-content {
 width: 100%; max-height: 90vh; 
}.dhp-grid {
 min-width: 640px; 
}.dhp-cell {
 font-size: 10px; padding: 4px 1px; 
}.dhp-cell--hit {
 width: 20px; height: 20px; 
}.dhp-cell--issue {
 font-size: 10px; min-width: 56px; 
}

}
</style>
