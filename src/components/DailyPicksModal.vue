<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { RiCloseLine } from '@remixicon/vue'
import { useDailyPicks } from '@/composables/useDailyPicks'

interface Props {
  visible: boolean
  defaultTab?: 'ssq' | 'dlt'
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
}>()

const { dailyPicks, fetchDailyPicks } = useDailyPicks()

const tab = ref<'ssq' | 'dlt'>(props.defaultTab ?? 'ssq')

watch(() => props.visible, (val) => {
  if (val) {
    tab.value = props.defaultTab ?? 'ssq'
    fetchDailyPicks()
  }
})

function switchTab(type: 'ssq' | 'dlt') {
  tab.value = type
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

const ssqSets = computed(() => dailyPicks.value?.ssq.sets ?? [])
const dltSets = computed(() => dailyPicks.value?.dlt.sets ?? [])
const generatedAt = computed(() => dailyPicks.value?.generatedAt ?? '')

function handleOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) {
    emit('close')
  }
}

function handleClose() {
  emit('close')
}
</script>

<template>
  <Transition name="dpm-modal">
    <div v-if="visible" class="dpm-overlay" @click="handleOverlayClick">
      <div class="dpm-content" :class="{ 'dpm-dlt': tab === 'dlt' }" @click.stop>
        <div class="dpm-header">
          <h3 class="dpm-title">每日一荐</h3>
          <button v-lg class="dpm-close" @click="handleClose" aria-label="关闭">
            <RiCloseLine class="dpm-close-icon" />
          </button>
        </div>
        <div class="dpm-divider"></div>

        <div class="dpm-tabs">
          <button
            v-lg
            class="dpm-tab"
            :class="{ 'dpm-tab--ssq': tab === 'ssq' }"
            @click="switchTab('ssq')"
          >双色球</button>
          <button
            v-lg
            class="dpm-tab"
            :class="{ 'dpm-tab--dlt': tab === 'dlt' }"
            @click="switchTab('dlt')"
          >大乐透</button>
        </div>

        <div class="dpm-body">
          <div v-if="dailyPicks === null" class="dpm-placeholder">
            <p class="dpm-placeholder-text">今日推荐生成中</p>
            <p class="dpm-placeholder-desc">正在分析历史走势，请稍候</p>
          </div>
          <template v-else>
            <template v-if="tab === 'ssq'">
              <div
                v-for="(item, idx) in ssqSets"
                :key="idx"
                class="dpm-row"
              >
                <span class="dpm-issue">第 {{ idx + 1 }} 注</span>
                <span class="dpm-balls">
                  <span class="dpm-nums">
                    <span
                      v-for="n in item.red"
                      :key="n"
                      class="dpm-ball dpm-ball--red"
                    >{{ pad(n) }}</span>
                  </span>
                  <span class="dpm-sep"></span>
                  <span class="dpm-nums">
                    <span class="dpm-ball dpm-ball--blue">{{ pad(item.blue) }}</span>
                  </span>
                </span>
              </div>
            </template>
            <template v-else>
              <div
                v-for="(item, idx) in dltSets"
                :key="idx"
                class="dpm-row"
              >
                <span class="dpm-issue">第 {{ idx + 1 }} 注</span>
                <span class="dpm-balls">
                  <span class="dpm-nums">
                    <span
                      v-for="n in item.front"
                      :key="n"
                      class="dpm-ball dpm-ball--front"
                    >{{ pad(n) }}</span>
                  </span>
                  <span class="dpm-sep"></span>
                  <span class="dpm-nums">
                    <span
                      v-for="n in item.back"
                      :key="n"
                      class="dpm-ball dpm-ball--back"
                    >{{ pad(n) }}</span>
                  </span>
                </span>
              </div>
            </template>
          </template>
        </div>

        <div v-if="dailyPicks !== null" class="dpm-footer">
          <span class="dpm-footer-time">生成于 {{ generatedAt }}</span>
          <span class="dpm-footer-note">由趋势预测引擎基于历史走势生成，仅供娱乐参考</span>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
/* 弹窗动画 - 对齐 IconModal 范式 */
.dpm-modal-enter-active {
  transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.dpm-modal-leave-active {
  transition: opacity 0.25s cubic-bezier(0.4, 0, 1, 1);
}

.dpm-modal-enter-active .dpm-content {
  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1),
              opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.dpm-modal-leave-active .dpm-content {
  transition: transform 0.25s cubic-bezier(0.4, 0, 1, 1),
              opacity 0.25s cubic-bezier(0.4, 0, 1, 1);
}

.dpm-modal-enter-from,
.dpm-modal-leave-to {
  opacity: 0;
}

.dpm-modal-enter-from .dpm-content {
  transform: scale(0.88) translateY(30px);
  opacity: 0;
}

.dpm-modal-leave-to .dpm-content {
  transform: scale(0.92) translateY(15px);
  opacity: 0;
}

/* 遮罩层 */
.dpm-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;
}

/* 弹窗内容 - 液态玻璃风格 */
.dpm-content {
  width: 520px;
  max-height: 85vh;
  overflow: hidden;
  border-radius: 18px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--glass-border);
  box-shadow:
    0 20px 40px rgba(0, 0, 0, 0.08),
    0 8px 16px rgba(0, 0, 0, 0.06),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.6);
  display: flex;
  flex-direction: column;
}

/* 头部 */
.dpm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 0 16px;
}

.dpm-title {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--glass-text);
  font-family: 'SourceHanSans-Bold';
  margin: 0;
}

.dpm-close {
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
}

.dpm-close:hover {
  background: rgba(0, 0, 0, 0.05);
}

.dpm-close-icon {
  width: 18px;
  height: 18px;
  color: var(--glass-text);
}

.dpm-divider {
  margin: 10px 16px 0 16px;
  height: 1px;
  background: var(--glass-divider);
}

/* 双胶囊标签 - 与 PageHeader 主题色一致 */
.dpm-tabs {
  display: flex;
  gap: 8px;
  margin: 12px 16px 0 16px;
}

.dpm-tab {
  flex: 1;
  height: 34px;
  border-radius: 9999px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  font-family: 'SourceHanSans-SemiBold';
  color: var(--glass-text);
  background: rgba(255, 251, 235, 0.5);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.dpm-tab:hover {
  background: rgba(255, 251, 235, 0.9);
}

.dpm-tab--ssq {
  background: linear-gradient(90deg, #EF4444 0%, #F59E0B 100%);
  color: #FFFFFF;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1), 0 4px 6px rgba(0, 0, 0, 0.1);
}

.dpm-tab--ssq:hover {
  background: linear-gradient(90deg, #EF4444 0%, #F59E0B 100%);
}

.dpm-tab--dlt {
  background: linear-gradient(90deg, #3B82F6 0%, #6366F1 100%);
  color: #FFFFFF;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1), 0 4px 6px rgba(0, 0, 0, 0.1);
}

.dpm-tab--dlt:hover {
  background: linear-gradient(90deg, #3B82F6 0%, #6366F1 100%);
}

/* 内容区 */
.dpm-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px 16px 16px;
}

.dpm-body::-webkit-scrollbar {
  width: 4px;
}

.dpm-body::-webkit-scrollbar-thumb {
  background: #FCD34D;
  border-radius: 2px;
}

/* 生成中占位 */
.dpm-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  text-align: center;
}

.dpm-placeholder-text {
  font-size: 16px;
  font-weight: 600;
  color: var(--glass-text);
  margin: 0 0 8px 0;
  font-family: 'SourceHanSans-SemiBold';
}

.dpm-placeholder-desc {
  font-size: 13px;
  color: var(--glass-text-muted);
  margin: 0;
  font-family: 'SourceHanSans-Regular';
}

/* 注行 */
.dpm-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.dpm-row:nth-child(odd) {
  background: rgba(255, 251, 235, 0.4);
  border-color: rgba(253, 230, 138, 0.25);
}

.dpm-row:hover {
  background: rgba(255, 251, 235, 0.7);
  border-color: rgba(253, 230, 138, 0.5);
  transform: translateX(2px);
}

.dpm-row + .dpm-row {
  margin-top: 6px;
}

.dpm-issue {
  font-size: 12px;
  font-weight: 700;
  font-family: 'SourceHanSans-Bold';
  color: var(--glass-text);
  flex-shrink: 0;
  width: 52px;
}

/* 球体 - 复制 DrawHistoryPanel dhp-ball 样式改名 */
.dpm-balls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.dpm-nums {
  display: flex;
  align-items: center;
  gap: 4px;
}

.dpm-sep {
  width: 1px;
  height: 20px;
  background: rgba(253, 230, 138, 0.5);
  flex-shrink: 0;
  margin: 0 2px;
}

.dpm-ball {
  width: 36px;
  height: 30px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  font-family: 'SourceHanSans-Bold';
  border: 1px solid;
  transition: all 0.15s;
  line-height: 1;
}

.dpm-ball:hover {
  transform: scale(1.08);
}

.dpm-ball--red {
  background-color: rgba(239, 68, 68, 0.094);
  border-color: rgba(239, 68, 68, 0.25);
  color: rgb(239, 68, 68);
}

.dpm-ball--blue {
  background-color: rgba(59, 130, 246, 0.094);
  border-color: rgba(59, 130, 246, 0.25);
  color: rgb(59, 130, 246);
}

/* 大乐透：前区用双色球红球风格，后区用蓝紫 */
.dpm-ball--front {
  background-color: rgba(239, 68, 68, 0.094);
  border-color: rgba(239, 68, 68, 0.25);
  color: rgb(239, 68, 68);
}

.dpm-ball--back {
  background-color: rgba(139, 92, 246, 0.094);
  border-color: rgba(139, 92, 246, 0.25);
  color: rgb(139, 92, 246);
}

/* 大乐透主题下的行与标题色 */
.dpm-dlt .dpm-row:nth-child(odd) {
  background: rgba(239, 246, 255, 0.4);
  border-color: rgba(147, 197, 253, 0.25);
}

.dpm-dlt .dpm-row:hover {
  background: rgba(239, 246, 255, 0.7);
  border-color: rgba(147, 197, 253, 0.5);
}

.dpm-dlt .dpm-issue {
  color: #1E40AF;
}

.dpm-dlt .dpm-title {
  color: #1E40AF;
}

.dpm-dlt .dpm-close-icon {
  color: #1E40AF;
}

.dpm-dlt .dpm-placeholder-text {
  color: #1E40AF;
}

.dpm-dlt .dpm-placeholder-desc {
  color: #3B82F6;
}

/* footer */
.dpm-footer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 16px 14px 16px;
  border-top: 1px solid rgba(253, 230, 138, 0.4);
}

.dpm-footer-time {
  font-size: 11px;
  color: var(--glass-text-muted);
  font-family: 'SourceHanSans-Regular';
}

.dpm-footer-note {
  font-size: 11px;
  color: var(--glass-text-muted);
  font-family: 'SourceHanSans-Regular';
}

.dpm-dlt .dpm-footer {
  border-top-color: rgba(147, 197, 253, 0.4);
}

.dpm-dlt .dpm-footer-time {
  color: #3B82F6;
}

.dpm-dlt .dpm-footer-note {
  color: rgba(30, 64, 175, 0.5);
}

/* 移动端适配 */
@media screen and (max-width: 480px) {
  .dpm-overlay {
    padding: 12px;
  }

  .dpm-content {
    width: 100%;
    max-width: 400px;
  }

  .dpm-ball {
    width: 30px;
    height: 26px;
    font-size: 11px;
  }

  .dpm-issue {
    font-size: 11px;
    width: 46px;
  }

  .dpm-row {
    padding: 6px 10px;
    gap: 6px;
  }
}
</style>
