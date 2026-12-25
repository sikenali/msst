<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { RiCloseLine } from '@remixicon/vue'
import { getHistoryData, getCachedTrend, normalizeIssue } from '@/composables/useTrendData'
import { useDailyPicks } from '@/composables/useDailyPicks'
import { useEscapeClose } from '@/composables/useEscapeClose'
import FeaturePanelLayout from '@/components/FeaturePanelLayout.vue'

interface Props {
  visible: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

// a11y：按 Esc 关闭弹框
useEscapeClose(() => props.visible, () => emit('close'))

type TabType = '10' | '30' | '50'
type LotteryType = 'ssq' | 'dlt'

const activeTab = ref<TabType>('10')
const activeLottery = ref<LotteryType>('ssq')
const loading = ref(false)
const records = ref<any[]>([])
const refreshTime = ref('')

const tabs = [
  { key: '10' as TabType, label: '近10期' },
  { key: '30' as TabType, label: '近30期' },
  { key: '50' as TabType, label: '近50期' },
]

async function loadData() {
  // 命中内存缓存：同步返回，不切换 loading，避免“加载中”闪烁
  const cached = getCachedTrend(activeLottery.value, Number(activeTab.value))
  if (cached && cached.length > 0) {
    records.value = cached.map((r: any, i: number) => ({ ...r, idx: i }))
    refreshTime.value = new Date().toLocaleTimeString('zh-CN')
    return
  }
  loading.value = true
  try {
    const data = await getHistoryData(activeLottery.value, Number(activeTab.value))
    records.value = data.map((r: any, i: number) => ({ ...r, idx: i }))
    refreshTime.value = new Date().toLocaleTimeString('zh-CN')
  } catch {
    refreshTime.value = '数据获取失败'
  } finally {
    loading.value = false
  }
}

watch([activeLottery, activeTab], () => loadData(), { immediate: true })

// 每日推荐: 基于趋势分析取众数/热号
const recommendation = computed(() => {
  if (!records.value.length) return { red: [] as number[], blue: [] as number[] }
  const count = records.value.length
  // 统计每个红球出现频率
  const freq = new Map<number, number>()
  for (let i = 1; i <= (activeLottery.value === 'ssq' ? 33 : 35); i++) freq.set(i, 0)
  for (const r of records.value) {
    for (const n of r.reds) {
      if (freq.has(n)) freq.set(n, freq.get(n)! + 1)
    }
  }
  // 取频率最高的6个(或5个)作为红球
  const sorted = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(e => e[0])
  const redCount = activeLottery.value === 'ssq' ? 6 : 5
  const reds = sorted.slice(0, redCount)

  // 蓝球取出现频率最高
  const bfreq = new Map<number, number>()
  for (let i = 1; i <= (activeLottery.value === 'ssq' ? 16 : 12); i++) bfreq.set(i, 0)
  for (const r of records.value) {
    for (const n of r.blues) {
      if (bfreq.has(n)) bfreq.set(n, bfreq.get(n)! + 1)
    }
  }
  const blueSorted = Array.from(bfreq.entries()).sort((a, b) => b[1] - a[1])
  const blueCount = activeLottery.value === 'ssq' ? 1 : 2
  const blues = blueSorted.map(e => e[0]).slice(0, blueCount)

  return { red: reds.sort((a, b) => a - b), blue: blues.sort((a, b) => a - b) }
})

// 每日推荐：优先用后端 /api/picks（每日自动生成的 5 注），无数据则回退客户端众数/热号单注
const { dailyPicks, fetchDailyPicks } = useDailyPicks()

// 后端每日一荐按彩种映射为统一 { red[], blue[] }（ssq: red/blue，dlt: front/back → red/blue）
const backendSets = computed<{ red: number[]; blue: number[] }[]>(() => {
  const data = dailyPicks.value
  if (!data) return []
  if (activeLottery.value === 'ssq') {
    return (data.ssq?.sets ?? []).map(s => ({
      red: [...s.red].sort((a, b) => a - b),
      blue: [s.blue],
    }))
  }
  return (data.dlt?.sets ?? []).map(s => ({
    red: [...s.front].sort((a, b) => a - b),
    blue: [...s.back].sort((a, b) => a - b),
  }))
})

// 展示的推荐集合：后端 5 注优先，否则客户端单注
const recSets = computed(() => backendSets.value.length ? backendSets.value : [recommendation.value])
const recFromBackend = computed(() => backendSets.value.length > 0)

onMounted(() => {
  // 后端每日一荐（同日内幂等，有缓存则不重复请求）
  fetchDailyPicks()
})

function handleOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) emit('close')
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatIssue(issue: string): string {
  return normalizeIssue(issue)
}
</script>

<template>
  <Transition name="trend-modal">
    <div v-if="visible" class="trend-overlay" @click="handleOverlayClick" aria-label="关闭弹窗">
      <div class="trend-content" :class="{ 'trend-dlt': activeLottery === 'dlt' }" role="dialog" aria-modal="true" aria-labelledby="trend-title">
        <div class="trend-header">
          <h3 class="trend-title" id="trend-title">每日推荐</h3>
          <div class="trend-actions">
            <button v-lg class="trend-close" @click="emit('close')" aria-label="关闭">
              <RiCloseLine />
            </button>
          </div>
        </div>

        <FeaturePanelLayout class="trend-layout">
          <template #left>
            <div class="trend-type">
              <span class="trend-type-title">彩种</span>
              <button
                v-for="t in [{key:'ssq' as LotteryType, label:'双色球'}, {key:'dlt' as LotteryType, label:'大乐透'}]"
                :key="t.key"
                v-lg
                class="lottery-tab"
                :class="{ active: activeLottery === t.key }"
                @click="activeLottery = t.key"
              >{{ t.label }}</button>
            </div>
          </template>

          <template #graphic>
            <div class="trend-graphic">
              <!-- 推荐号码 -->
              <div class="recommendation">
                <div class="rec-label">今日推荐{{ recFromBackend ? ' · 5 注' : '' }}</div>
                <div class="rec-balls">
                  <div v-for="(set, i) in recSets" :key="i" class="rec-set">
                    <span
                      v-for="n in set.red"
                      :key="'r' + n"
                      class="rec-ball rec-ball--red"
                    >{{ pad(n) }}</span>
                    <span
                      v-for="n in set.blue"
                      :key="'b' + n"
                      class="rec-ball rec-ball--blue"
                    >{{ pad(n) }}</span>
                  </div>
                </div>
                <div class="rec-source">{{ recFromBackend ? '每日自动生成 · 基于 data/picks.json' : '基于近 ' + activeTab + ' 期走势分析' }}</div>
              </div>

              <!-- 走势表格 -->
              <div class="trend-analysis">
                <div class="analysis-title">
                  走势分析 · 近 {{ activeTab }} 期
                  <span v-if="refreshTime" class="refresh-time">更新: {{ refreshTime }}</span>
                  <a href="/analysis" class="analysis-more">查看详情 →</a>
                </div>

                <div v-if="loading" class="loading-state">加载中...</div>
                <div v-else-if="!records.length" class="empty-state">暂无数据</div>

                <table v-else class="trend-table">
                  <thead>
                    <tr>
                      <th>期号</th>
                      <th v-for="i in (activeLottery === 'ssq' ? 6 : 5)" :key="'h1'+i" class="red-h">#{{i}}</th>
                      <template v-if="activeLottery === 'ssq'">
                        <th class="blue-h">蓝</th>
                      </template>
                      <template v-else>
                        <th v-for="i in 2" :key="'h2'+i" class="blue-h">蓝{{i}}</th>
                      </template>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(r, ri) in records" :key="r.issue" :class="{ 'row-first': ri === 0 }">
                      <td class="issue-cell">{{ formatIssue(r.issue) }}</td>
                      <td v-for="n in r.reds" :key="'r'+n" class="num-cell">
                        <span class="num-ball num-ball--red">{{ pad(n) }}</span>
                      </td>
                      <template v-if="activeLottery === 'ssq'">
                        <td v-for="n in r.blues" :key="'b'+n" class="num-cell">
                          <span class="num-ball num-ball--blue">{{ pad(n) }}</span>
                        </td>
                      </template>
                      <template v-else>
                        <td v-for="n in r.blues" :key="'bl'+n" class="num-cell">
                          <span class="num-ball num-ball--blue">{{ pad(n) }}</span>
                        </td>
                      </template>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>

          <template #desc>
            <div class="trend-rule-desc">
              {{ recFromBackend ? '每日推荐由后端每日自动生成（data/picks.json，每彩种 5 注），基于历史走势与组合规则。' : '生成规则：统计近 ' + activeTab + ' 期各号码出现频率，取红球/前区热号（双色球 6 枚、大乐透 5 枚）与蓝球/后区最高频号组成推荐。号码概率每期均等，推荐仅供结构参考。' }}
            </div>
          </template>

          <template #footer>
            <div class="period-tabs">
              <button
                v-for="tab in tabs"
                :key="tab.key"
                v-lg
                class="period-tab"
                :class="{ active: activeTab === tab.key }"
                @click="activeTab = tab.key"
              >{{ tab.label }}</button>
            </div>
          </template>
        </FeaturePanelLayout>
      </div>
    </div>
  </Transition>
</template>

<style scoped>.trend-overlay {

  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;

}.trend-content {

  width: 100%;
  max-width: 760px;
  border-radius: 16px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(200%);
  -webkit-backdrop-filter: blur(24px) saturate(200%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  max-height: 90vh;
  display: flex;
  flex-direction: column;

}.trend-layout {

  flex: 1;
  min-height: 0;
  border-radius: 0 0 16px 16px;
  border: none;
  border-top: 1px solid var(--glass-divider);
  background: transparent;

}.trend-header {

  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 8px;

}.trend-title {

  font-size: 18px;
  font-weight: 700;
  color: var(--glass-text);
  margin: 0;
  font-family: var(--font-cn);

}.trend-actions {

  display: flex;
  gap: 4px;
  align-items: center;

}.trend-close {

  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--glass-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  transition: all 0.2s;

}@media (hover: hover) and (pointer: fine) {
  .trend-close:hover {

  background: rgba(217, 119, 6, 0.1);

  }
}.trend-close svg {

  width: 20px;
  height: 20px;

}/* 左列：彩种切换（纵向） */
.trend-type {

  display: flex;
  flex-direction: column;
  gap: 8px;

}.trend-type-title {

  font-size: 11px;
  color: var(--glass-text-muted);
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;

}/* 与历史趋势彩种标签保持同款样式/尺寸/切换动画 */
.lottery-tab {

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

}.lottery-tab.active {

  color: var(--glass-text);
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.5);

}.trend-dlt .lottery-tab.active {

  background: rgba(59, 130, 246, 0.12);
  border-color: rgba(59, 130, 246, 0.5);

}.trend-graphic {

  width: 100%;
  min-height: 0;

}.recommendation {

  padding: 14px 16px;
  border-radius: 12px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-divider);
  text-align: center;
  margin-bottom: 12px;

}.rec-label {

  font-size: 12px;
  color: var(--glass-text-muted);
  margin-bottom: 8px;
  font-weight: 600;

}.rec-balls {

  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;

}.rec-set {

  display: flex;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;

}.rec-ball {

  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  color: white;

}.rec-ball--red {

  background: linear-gradient(135deg, var(--color-red-600) 0%, #B91C1C 100%);
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.3);

}.rec-ball--blue {

  background: linear-gradient(135deg, var(--color-blue-600) 0%, #1D4ED8 100%);
  box-shadow: 0 2px 6px rgba(59, 130, 246, 0.3);

}.rec-source {

  font-size: 11px;
  color: var(--glass-text-muted);
  margin-top: 8px;
  opacity: 0.7;

}.trend-analysis {

  overflow-y: auto;
  max-height: 40vh;
  overscroll-behavior: contain;

}.analysis-title {

  font-size: 14px;
  font-weight: 700;
  color: var(--glass-text);
  margin-bottom: 10px;
  font-family: var(--font-cn);

}.refresh-time {

  font-size: 11px;
  color: var(--glass-text-muted);
  font-weight: 400;
  opacity: 0.7;
  font-family: inherit;

}.analysis-more {

  float: right;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-blue-600);
  text-decoration: none;
  cursor: pointer;
  font-family: var(--font-cn);

}@media (hover: hover) and (pointer: fine) {

  .analysis-more:hover {

    text-decoration: underline;

  }

}.loading-state, .empty-state {

  text-align: center;
  padding: 40px 0;
  color: var(--glass-text);
  opacity: 0.6;

}.trend-table {

  width: 100%;
  border-collapse: collapse;
  font-size: 14px;

}.trend-table th {

  padding: 6px 2px;
  color: var(--glass-text);
  font-weight: 600;
  font-size: 11px;
  border-bottom: 1px solid rgba(217, 119, 6, 0.2);
  text-align: center;
  vertical-align: middle;
  position: sticky;
  top: 0;
  background: var(--glass-bg-soft);

}.trend-table td {

  padding: 5px 2px;
  text-align: center;
  vertical-align: middle;
  font-size: 12px;
  font-weight: 700;
  font-family: var(--font-cn);
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);

}/* 号码列统一宽度：表头与数据格同宽，号码球/文字严格对齐成一列 */
.trend-table th.red-h,
.trend-table th.blue-h {

  min-width: 40px;
  width: 40px;

}.trend-table th.blue-h {

  color: var(--color-blue-600);

}.row-first td {

  background: rgba(254, 243, 199, 0.3);

}.issue-cell {

  font-size: 11px !important;
  color: var(--glass-text-muted);
  /* 期号列宽度 = 5 位数字宽度，显示更窄 */
  min-width: 40px;
  max-width: 40px;
  white-space: nowrap;

}.num-cell {

  /* 与表头号码列同宽，保证表头/号码严格对齐；加宽让球之间不那么拥挤 */
  min-width: 40px;
  text-align: center;

}/* 号码球：内联元素，td 保持 table-cell，保证一行横向排列 */
.num-ball {

  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 700;
  font-family: var(--font-cn);
  line-height: 1;

}.num-ball--red {

  color: var(--color-red-600);
  background: rgba(239, 68, 68, 0.08);

}.num-ball--blue {

  color: var(--color-blue-600);
  background: rgba(59, 130, 246, 0.08);

}.trend-rule-desc {

  font-size: 13px;
  line-height: 1.7;

}/* 底部：期数切换 */
.period-tabs {

  display: flex;
  gap: 6px;

}.period-tab {

  padding: 7px 18px;
  border: 1px solid var(--glass-divider);
  border-radius: 9999px;
  background: transparent;
  color: var(--glass-text-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  font-family: var(--font-cn);
  transition: all 0.2s;

}.period-tab.active {

  background: var(--color-amber-500);
  color: white;
  border-color: var(--color-amber-500);

}.trend-modal-enter-active,
.trend-modal-leave-active {

  transition: opacity 0.3s ease;

}.trend-modal-enter-from,
.trend-modal-leave-to {

  opacity: 0;

}@media screen and (max-width: 480px) {
.trend-overlay {

    padding: 12px;
  
}.trend-content {

    max-width: 100%;
    max-height: 90vh;
  
}.rec-ball {

    width: 32px;
    height: 32px;
    font-size: 14px;
  
}.trend-table {

    font-size: 11px;
  
}.num-ball {

    width: 22px;
    height: 22px;
    font-size: 10px;
  
}

}
</style>
