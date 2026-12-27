<script setup lang="ts">
import { ref, watch, computed, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { RiMoneyCnyCircleFill, RiSparkling2Fill, RiHistoryLine, RiStarLine, RiGridFill, RiCloseLine } from '@remixicon/vue'
import { useUserSelections, setCurrentType } from '@/composables/useUserSelections'
import { setCurrentLotteryType } from '@/composables/useLottery'
import Toast from '@/components/Toast.vue'
import PageHeader from '@/components/PageHeader.vue'
import BaguaDiagram from '@/components/BaguaDiagram.vue'
import NoteCounter from '@/components/NoteCounter.vue'
import CopperCoinIcon from '@/components/CopperCoinIcon.vue'
import WuxingNumberGrid from '@/components/WuxingNumberGrid.vue'
import BackZoneGrid from '@/components/BackZoneGrid.vue'
import ResultPage from '@/views/ResultPage.vue'
import DrawHistoryPanel from '@/components/DrawHistoryPanel.vue'
import TrendPanel from '@/components/TrendPanel.vue'
import TuZhenPanel from '@/components/TuZhenPanel.vue'
import { useEscapeClose } from '@/composables/useEscapeClose'

const router = useRouter()
const route = useRoute()

const mantraChars = ['临', '兵', '斗', '者', '皆', '列', '阵', '前', '行']

const lotteryType = ref<'ssq' | 'dlt'>((route.query.type as 'ssq' | 'dlt') || 'ssq')

// 在顶层解构一次 composable，避免重复调用
const { userNotes, setNotes, userRedNumbers, userBlueNumbers, setMode, userMode, setBlueNumbers, setRedNumbers, clearRedBlueNumbers } = useUserSelections()

// 同步当前彩种类型到全局状态
watch(lotteryType, (newType) => {
  setCurrentType(newType)
  setCurrentLotteryType(newType)
  // 切换彩种时清除旧的号码，避免使用另一个彩种的号码
  clearRedBlueNumbers()
}, { immediate: true })

// 使用 computed 动态获取当前彩种的注数
const redCount = ref(6)
const blueCount = ref(1)
const multiplierCount = ref(5)
watch(lotteryType, (type) => {
  if (type === 'ssq') {
    redCount.value = 6
    blueCount.value = 1
  } else {
    redCount.value = 5
    blueCount.value = 2
  }
}, { immediate: true })

// 监听注数变化，自动切换模式并计算注数
watch([redCount, blueCount, lotteryType], ([newRed, newBlue, newType]) => {
  const currentMode = mode.value
  if (currentMode === 'single') {
    let shouldSwitch = false
    if (newType === 'ssq' && (newRed > 6 || newBlue > 1)) {
      shouldSwitch = true
    } else if (newType === 'dlt' && (newRed > 5 || newBlue > 2)) {
      shouldSwitch = true
    }
    if (shouldSwitch) {
      mode.value = 'multiple'
      counterAutofocus.value = false
      setTimeout(() => {
        counterAutofocus.value = true
        setTimeout(() => {
          const input = document.querySelector('.counter-value-input') as HTMLInputElement
          if (input) {
            input.focus()
            input.select()
          }
        }, 100)
      }, 50)
      if (newType === 'ssq') {
        multiplierCount.value = calculateSSQNotes(newRed, newBlue)
      } else {
        multiplierCount.value = calculateDLTNotes(newRed, newBlue)
      }
    }
  }
})

// 双色球注数计算
function calculateSSQNotes(red: number, blue: number): number {
  const combs = factorial(red) / (factorial(6) * factorial(red - 6))
  return Math.round(combs * blue)
}

// 大乐透注数计算
function calculateDLTNotes(red: number, blue: number): number {
  const redCombs = factorial(red) / (factorial(5) * factorial(red - 5))
  const blueCombs = factorial(blue) / (factorial(2) * factorial(blue - 2))
  return Math.round(redCombs * blueCombs)
}

// 复式/胆拖注数超限提示（选号侧实时）：注数 > 200 时提示减少选号
const homeOverLimit = computed(() => {
  if (mode.value === 'single') return false
  const count = lotteryType.value === 'ssq'
    ? calculateSSQNotes(redCount.value, blueCount.value)
    : calculateDLTNotes(redCount.value, blueCount.value)
  return count > 200
})

function factorial(n: number): number {
  if (n <= 1) return 1
  let result = 1
  for (let i = 2; i <= n; i++) result *= i
  return result
}

const notes = computed({
  get: () => userNotes.value,
  set: (val: number) => {
    userNotes.value = val
  }
})

// 模式：使用全局状态的 userMode，确保运式选择器的修改能生效
const mode = computed({
  get: () => userMode.value,
  set: (val: 'single' | 'multiple' | 'dantuo') => {
    userMode.value = val
  }
})
const showRulesModal = ref(false)
const isSpinning = ref(false)
const counterAutofocus = ref(false)

// 生成结果弹框状态
const showResultModal = ref(false)
const resultModalData = ref({
  notes: 5,
  mode: 'single' as 'single' | 'multiple' | 'dantuo',
})

// 历史趋势 / 每日一荐 / 图阵秘术 弹框状态
const showTrendPanel = ref(false)
const showDailyRecommend = ref(false)
const showTuZhen = ref(false)

function setLotteryType(type: unknown) {
  if (type === 'ssq' || type === 'dlt') {
    lotteryType.value = type
    // 点击顶栏切换彩种时回到主界面（若正显示生成结果，关闭并回到八卦主界面）
    showResultModal.value = false
    isSpinning.value = false
  }
}

function handleTrendClose() {
  showTrendPanel.value = false
}

function handleDailyClose() {
  showDailyRecommend.value = false
}

function handleTuZhenClose() {
  showTuZhen.value = false
}

function openResultModal(notesCount: number, finalMode: 'single' | 'multiple' | 'dantuo') {
  resultModalData.value = { notes: notesCount, mode: finalMode }
  showResultModal.value = true
}

function handleResultClose() {
  showResultModal.value = false
}

async function handleResultRegenerate() {
  // 换一批：先回八卦主界面并旋转，待旋转结束后再重新生成
  showResultModal.value = false
  isSpinning.value = true

  const notesCount = Math.max(1, resultModalData.value.notes)
  // 与 handleGenerate 相同的等待逻辑（与 BaguaDiagram 旋转时间一致）
  let baseDuration = 0
  let extraPerNote = 0
  const maxDuration = 25000

  if (notesCount <= 5) {
    baseDuration = 1500
    extraPerNote = 200
  } else if (notesCount <= 10) {
    baseDuration = 6000
    extraPerNote = 800
  } else {
    baseDuration = 8000
    extraPerNote = 1000
  }

  let waitTime = baseDuration + (notesCount - 1) * extraPerNote

  if (notesCount > 0 && notesCount % 5 === 0) {
    waitTime += 1000
  }

  waitTime = Math.min(waitTime, maxDuration)
  await new Promise(resolve => setTimeout(resolve, waitTime))
  isSpinning.value = false

  // 旋转结束后重开弹框，触发 ResultPage 的 visible watch 重新生成
  openResultModal(resultModalData.value.notes, resultModalData.value.mode)
}

// Mobile tab state
const mobileTabActive = ref(0)
const mobileModalOpen = ref(false)
const mobileModalIndex = ref(0)

function handleHistory() {
  showRulesModal.value = true
}

// 监听类型切换，触发输入框聚焦
watch(lotteryType, () => {
  // 仅在移动端（屏幕宽度小于 768px）自动聚焦
  if (window.innerWidth < 768) {
    counterAutofocus.value = false
    // 等待 Tab 切换动画和组件渲染完成后聚焦
    setTimeout(() => {
      counterAutofocus.value = true
      // 直接通过 DOM 聚焦，确保焦点正确
      setTimeout(() => {
        const input = document.querySelector('.counter-value-input') as HTMLInputElement
        if (input) {
          input.focus()
          input.select()
        }
      }, 150)
    }, 300)
  } else {
    // PC 端不自动聚焦
    counterAutofocus.value = false
  }
})
const generateRain = (count: number, type: 'ssq' | 'dlt') => {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 8,
    duration: 8 + Math.random() * 8, // Slower: 8s to 16s
    opacity: 0.1 + Math.random() * 0.25,
    scale: 0.6 + Math.random() * 0.6,
    type: type
  }))
}

const ssqRain = generateRain(20, 'ssq')
const dltRain = generateRain(20, 'dlt')
const currentRain = computed(() => lotteryType.value === 'ssq' ? ssqRain : dltRain)

// 组件销毁时清理（虽然背景雨是静态数据，但保持良好习惯）
onBeforeUnmount(() => {
  // 清理工作（当前无需特殊清理，因为雨滴数据是静态的）
})

watch(() => route.query.type, (newType) => {
  if (newType === 'ssq' || newType === 'dlt') {
    lotteryType.value = newType
  }
})

// Auto generate
const autoGenerate = computed(() => route.query.autoGenerate === '1')

// 监听 autoGenerate，触发八卦图旋转后跳转
watch(autoGenerate, async (shouldAutoGenerate) => {
  if (shouldAutoGenerate) {
    // 使用路由参数中的注数和模式，或默认值
    const notesCount = Number(route.query.notes) || multiplierCount.value
    const currentMode = (route.query.mode as string) || 'single'

    isSpinning.value = true

    let baseDuration = 0
    let extraPerNote = 0
    const maxDuration = 25000

    if (notesCount <= 5) {
      baseDuration = 1500
      extraPerNote = 200
    } else if (notesCount <= 10) {
      baseDuration = 6000
      extraPerNote = 800
    } else {
      baseDuration = 8000
      extraPerNote = 1000
    }

    let waitTime = baseDuration + (notesCount - 1) * extraPerNote

    // 5或10的倍数时增加额外仪式感时间
    if (notesCount > 0 && notesCount % 5 === 0) {
      waitTime += 1000
    }

    waitTime = Math.min(waitTime, maxDuration)
    await new Promise(resolve => setTimeout(resolve, waitTime))
    isSpinning.value = false

    // 生成结果直接弹框展示，不再跳转独立 /result 页
    openResultModal(notesCount, currentMode as 'single' | 'multiple' | 'dantuo')
  }
}, { immediate: true })

// 同步路由参数到本地状态
watch(() => route.query.notes, (val) => {
  const notesNum = Number(val) || 5
  setNotes(notesNum)
}, { immediate: true })

watch(() => route.query.mode, (val) => {
  if (val === 'single' || val === 'multiple' || val === 'dantuo') {
    setMode(val)
  }
}, { immediate: true })

async function handleGenerate() {
  const finalNotes = Math.max(1, multiplierCount.value)
  const finalMode = mode.value


  isSpinning.value = true
  // 根据注数动态计算等待时间（与BaguaDiagram旋转时间一致）
  const notesCount = finalNotes
  let baseDuration = 0
  let extraPerNote = 0
  const maxDuration = 25000

  if (notesCount <= 5) {
    baseDuration = 1500
    extraPerNote = 200
  } else if (notesCount <= 10) {
    baseDuration = 6000
    extraPerNote = 800
  } else {
    baseDuration = 8000
    extraPerNote = 1000
  }

  let waitTime = baseDuration + (notesCount - 1) * extraPerNote

  // 5或10的倍数时增加额外仪式感时间
  if (notesCount > 0 && notesCount % 5 === 0) {
    waitTime += 1000
  }

  waitTime = Math.min(waitTime, maxDuration)
  await new Promise(resolve => setTimeout(resolve, waitTime))
  isSpinning.value = false

  // 生成结果直接弹框展示，不再跳转独立 /result 页
  openResultModal(finalNotes, finalMode)
}

const buttonText = computed(() => lotteryType.value === 'ssq' ? '生财' : '有道')
const buttonGradient = computed(() => lotteryType.value === 'ssq'
  ? 'linear-gradient(180deg, rgba(220,38,38,1) 0%, rgba(180,83,9,1) 100%)'
  : 'linear-gradient(180deg, rgba(37,99,235,1) 0%, rgba(79,70,229,1) 100%)'
)

function openRules() {
  showRulesModal.value = true
}

function closeRules() {
  showRulesModal.value = false
}

// a11y：按 Esc 关闭关于弹窗 / 移动端弹窗
useEscapeClose(() => showRulesModal.value, closeRules)

function reload() {
  // 使用 router.replace 重置查询参数，避免硬刷新丢失 SPA 状态
  router.replace({ query: {} })
}

const mobileTabs = [
  { label: '红佛女', color: '#DC2626' },
  { label: '蓝若寺', color: '#2563EB' },
  { label: '运数', color: '#DC2626' },
  { label: '运式', color: '#2563EB' },
]

function openMobileModal(index: number) {
  mobileModalIndex.value = index
  mobileModalOpen.value = true
}

function closeMobileModal() {
  mobileModalOpen.value = false
}

// a11y：按 Esc 关闭移动端弹窗
useEscapeClose(() => mobileModalOpen.value, closeMobileModal)

function getTabContent(index: number) {
  if (index === 0) return 'wuxing'
  if (index === 1) return 'backzone'
  if (index === 2) return 'params'
  return 'mode'
}
</script>

<template>
  <div class="home-page">
    <!-- 背景动画层 -->
    <div class="rain-bg">
      <div
        v-for="drop in currentRain"
        :key="drop.id"
        class="rain-drop"
        :style="{
          left: `${drop.left}%`,
          animationDelay: `${drop.delay}s`,
          animationDuration: `${drop.duration}s`,
          opacity: drop.opacity,
          '--rain-scale': drop.scale
        }"
      >
        <RiMoneyCnyCircleFill v-if="drop.type === 'ssq'" class="rain-icon" />
        <CopperCoinIcon v-else class="rain-icon dlt-rain" />
      </div>
    </div>

    <!-- 顶部导航栏 -->
    <PageHeader
      @logo-click="reload"
      @history="handleHistory"
      :lottery-type="lotteryType"
      @update:lottery-type="setLotteryType"
    />

    <!-- 关于弹窗（与其他功能弹框统一） -->
    <Transition name="about-modal">
      <div class="modal-overlay" v-if="showRulesModal" @click="closeRules" aria-label="关闭弹窗">
        <div class="modal-content" @click.stop role="dialog" aria-modal="true" aria-labelledby="about-title">
          <div class="about-header">
            <h3 class="about-title" id="about-title">关于</h3>
            <button v-lg class="about-close" @click="closeRules" aria-label="关闭">
              <RiCloseLine class="about-close-icon" />
            </button>
          </div>
          <div class="about-body">
            <!-- 顶部：统一 Logo（羊角符号） -->
            <div class="about-logo">
              <div class="about-logo-icon">
                <RiMoneyCnyCircleFill class="about-logo-svg" />
              </div>
              <span class="about-logo-text">妙手神透</span>
            </div>

            <!-- 中间：九字真言 -->
            <div class="nine-syllable-mantra">
              <div class="mantra-item" v-for="(char, index) in mantraChars" :key="index">
                <RiSparkling2Fill class="mantra-icon" />
                <span class="mantra-char">{{ char }}</span>
              </div>
            </div>

            <!-- 文案 -->
            <p class="tip-message">其实你有1000万存款，只不过你忘记了取款密码，每输入一次需要2元，一旦正确，钱就是你的，不着急，不放弃，心若在，梦就在。</p>

            <!-- 底部：版权 -->
            <p class="tip-copyright">©2099  彩友所有  主任的机(sui)制(ji)不如机智的我</p>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 移动端顶部横排标签栏（纯CSS控制显隐） -->
    <div class="mobile-tab-bar">
      <button
        v-for="(tab, index) in mobileTabs"
        :key="index"
        v-lg
        class="mobile-tab-btn"
        :class="{ active: mobileTabActive === index }"
        :style="{ color: mobileTabActive === index ? tab.color : undefined }"
        @click="() => { mobileTabActive = index; openMobileModal(index); }"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 主内容区：两栏布局（40% / 60%） -->
    <main class="home-main">
      <div class="main-inner" :class="'theme-' + lotteryType">
        <!-- 左栏：选号 + 参数 -->
        <div class="layout-col layout-col--left">
          <!-- 选号面板 -->
          <div class="panel section--selection" id="section-selection">
            <div class="inline-section" id="section-wuxing">
              <div class="inline-section__title" style="color:var(--color-red-500)">红佛女</div>
              <WuxingNumberGrid
                v-model="userRedNumbers"
                :lottery-type="lotteryType"
                :total-numbers="lotteryType === 'ssq' ? 33 : 35"
                :max-count="redCount"
                @select="setRedNumbers"
              />
            </div>
            <div class="inline-section" id="section-backzone">
              <div class="inline-section__title" style="color:var(--color-blue-500)">蓝若寺</div>
              <BackZoneGrid
                v-model="userBlueNumbers"
                :lottery-type="lotteryType"
                :total-numbers="lotteryType === 'ssq' ? 16 : 12"
                :max-count="blueCount"
                @select="setBlueNumbers"
              />
            </div>
          </div>
          <!-- 参数面板 -->
          <div class="panel section--params" id="section-params">
            <div class="inline-section" id="section-counter">
              <div class="inline-section__title" style="color:var(--color-red-500)">运数</div>
              <div class="counter-row">
                <div class="counter-item">
                  <span class="counter-item__title" style="color:var(--color-red-500)">红佛女</span>
                  <NoteCounter v-model="redCount" :theme="lotteryType" compact />
                </div>
                <div class="counter-item">
                  <span class="counter-item__title" style="color:var(--color-blue-500)">蓝若寺</span>
                  <NoteCounter v-model="blueCount" :theme="lotteryType" compact />
                </div>
                <div class="counter-item">
                  <span class="counter-item__title">注数</span>
                  <NoteCounter v-model="multiplierCount" :theme="lotteryType" compact />
                </div>
              </div>
              <span v-if="homeOverLimit" class="overlimit-hint">注数过多，请减少选号（≤200）</span>
            </div>
            <div class="inline-section" id="section-mode">
              <div class="inline-section__title" style="color:var(--color-blue-500)">运式</div>
              <div class="mode-row">
                <div class="mode-item">
                  <span class="mode-item__label">单式</span>
                  <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'single' }" @click="mode = 'single'">
                    <span class="die die--1">⚀</span>
                  </button>
                </div>
                <div class="mode-item">
                  <span class="mode-item__label">复式</span>
                  <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'multiple' }" @click="mode = 'multiple'">
                    <span class="die die--2">⚁</span>
                  </button>
                </div>
                <div class="mode-item">
                  <span class="mode-item__label">胆拖</span>
                  <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'dantuo' }" @click="mode = 'dantuo'">
                    <span class="die die--3">⚂</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 中栏：八卦图 + 规则入口 -->
        <div class="layout-col layout-col--center">
          <div class="bagua-card-wrapper">
            <template v-if="!showResultModal">
              <BaguaDiagram :theme="lotteryType" :spinning="isSpinning" :notes="notes" />
              <div class="generate-btn-wrapper">
                <button 
                  v-lg.nofocus
                  class="generate-btn theme-btn" 
                  :style="{ background: buttonGradient }" 
                  @click="handleGenerate"
                  :aria-label="lotteryType === 'ssq' ? '生成双色球号码' : '生成大乐透号码'"
                >
                  <RiMoneyCnyCircleFill v-if="lotteryType === 'ssq'" class="generate-icon" />
                  <CopperCoinIcon v-else class="generate-icon" />
                  <div class="generate-spacer"></div>
                  <span class="generate-text">{{ buttonText }}</span>
                </button>
              </div>
            </template>
            <!-- 生成结果：显示弹框全部内容（八卦图/文字/生财有道按钮隐藏），注数多时内部滚动 -->
            <ResultPage
              inline
              :visible="showResultModal"
              :lottery-type="lotteryType"
              :notes="resultModalData.notes"
              :mode="resultModalData.mode"
              :target-red-count="redCount"
              :target-blue-count="blueCount"
              @close="handleResultClose"
              @regenerate="handleResultRegenerate"
            />
          </div>
        </div>
      </div>
    </main>

    <!-- 移动端弹窗 -->
    <div class="mobile-modal-overlay" v-if="mobileModalOpen" @click="closeMobileModal" aria-label="关闭弹窗">
      <div class="mobile-modal-content" @click.stop role="dialog" aria-modal="true" aria-label="选号">
        <div class="mobile-modal-header">
          <span class="mobile-modal-title" :style="{ color: mobileTabs[mobileModalIndex].color }">{{ mobileTabs[mobileModalIndex].label }}</span>
          <button v-lg class="mobile-modal-close" @click="closeMobileModal" aria-label="关闭">✕</button>
        </div>
        <div class="mobile-modal-body" :class="getTabContent(mobileModalIndex)">
          <!-- 红佛女 (wuxing) -->
          <template v-if="mobileModalIndex === 0">
            <WuxingNumberGrid
              v-model="userRedNumbers"
              :lottery-type="lotteryType"
              :total-numbers="lotteryType === 'ssq' ? 33 : 35"
              :max-count="redCount"
              @select="setRedNumbers"
            />
          </template>
          <!-- 蓝若寺 (backzone) -->
          <template v-else-if="mobileModalIndex === 1">
            <BackZoneGrid
              v-model="userBlueNumbers"
              :lottery-type="lotteryType"
              :total-numbers="lotteryType === 'ssq' ? 16 : 12"
              :max-count="blueCount"
              @select="setBlueNumbers"
            />
          </template>
          <!-- 运数 (params/counter) -->
          <template v-else-if="mobileModalIndex === 2">
            <div class="counter-row">
              <div class="counter-item">
                <span class="counter-item__title" style="color:var(--color-red-500)">红佛女</span>
                <NoteCounter v-model="redCount" :theme="lotteryType" compact />
              </div>
              <div class="counter-item">
                <span class="counter-item__title" style="color:var(--color-blue-500)">蓝若寺</span>
                <NoteCounter v-model="blueCount" :theme="lotteryType" compact />
              </div>
              <div class="counter-item">
                <span class="counter-item__title">注数</span>
                <NoteCounter v-model="multiplierCount" :theme="lotteryType" compact />
              </div>
            </div>
          </template>
          <!-- 运式 (mode) -->
          <template v-else>
            <div class="mode-row">
              <div class="mode-item">
                <span class="mode-item__label">单式</span>
                <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'single' }" @click="() => { mode = 'single'; closeMobileModal(); }">
                  <span class="die die--1">⚀</span>
                </button>
              </div>
              <div class="mode-item">
                <span class="mode-item__label">复式</span>
                <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'multiple' }" @click="() => { mode = 'multiple'; closeMobileModal(); }">
                  <span class="die die--2">⚁</span>
                </button>
              </div>
              <div class="mode-item">
                <span class="mode-item__label">胆拖</span>
                <button v-lg class="mode-selector-btn theme-btn" :class="{ active: mode === 'dantuo' }" @click="() => { mode = 'dantuo'; closeMobileModal(); }">
                  <span class="die die--3">⚂</span>
                </button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- 历史趋势弹窗 -->
    <DrawHistoryPanel :visible="showTrendPanel" @close="handleTrendClose" />
    <!-- 每日一荐弹窗 -->
    <TrendPanel :visible="showDailyRecommend" @close="handleDailyClose" />
    <!-- 图阵秘术弹窗 -->
    <TuZhenPanel :visible="showTuZhen" initial-method="11" @close="handleTuZhenClose" />

    <!-- 底部：左 logo+名称 / 中 三大功能图标 / 右 版权 -->
    <footer class="home-footer">
      <div class="footer-inner">
        <div class="footer-left">
          <div class="footer-logo-icon">
            <RiMoneyCnyCircleFill class="footer-logo-svg" />
          </div>
          <span class="footer-brand">妙手神透</span>
        </div>
        <div class="footer-center">
          <!-- 三大功能：仅图标，hover 显示文字 -->
          <div class="rule-icon-row">
            <!-- 历史趋势 -->
            <button v-lg.nofocus.spotless class="rule-icon" @click="showTrendPanel = true">
              <span class="rule-icon-emoji" style="color:var(--color-blue-500)">
                <RiHistoryLine class="rule-icon-svg" />
              </span>
              <span class="rule-icon-label">历史趋势</span>
            </button>
            <!-- 每日一荐 -->
            <button v-lg.nofocus.spotless class="rule-icon" @click="showDailyRecommend = true">
              <span class="rule-icon-emoji" style="color:var(--color-amber-500)">
                <RiStarLine class="rule-icon-svg" />
              </span>
              <span class="rule-icon-label">每日一荐</span>
            </button>
            <!-- 图阵秘术（3D 图阵） -->
            <button v-lg.nofocus.spotless class="rule-icon" @click="showTuZhen = true">
              <span class="rule-icon-emoji" style="color:var(--color-violet-500)">
                <RiGridFill class="rule-icon-svg" />
              </span>
              <span class="rule-icon-label">图阵秘术</span>
            </button>
          </div>
        </div>
        <div class="footer-right">
          <p class="footer-text">© 2026 妙手神透 Powered by LightOS</p>
        </div>
      </div>
    </footer>

    <!-- Toast 提示组件 -->
    <Toast />
  </div>
</template>

<style scoped>.home-page {

  height: 100vh;
  height: 100dvh; /* 移动端动态视口，避免 100vh 超出可视区产生滚动条 */
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: transparent;
  position: relative;

}/* PC 端隐藏移动端标签栏 */
.mobile-tab-bar {

  display: none;

}/* 背景雨动画 */
.rain-bg {

  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;

}.rain-drop {

  position: absolute;
  top: -10%;
  animation: rain-fall linear infinite, spin linear infinite;

}.rain-icon {

  width: 24px;
  height: 24px;
  color: var(--color-amber-700); /* 双色球金色 */
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));

}.rain-icon.dlt-rain {

  color: #1D4ED8; /* 大乐透蓝色 */

}@keyframes rain-fall {
0% {
 top: -10%; 
}100% {
 top: 110%; 
}

}@keyframes spin {
0% {
 transform: rotate(0deg) scale(var(--rain-scale, 1)); 
}50% {
 transform: rotate(180deg) scale(var(--rain-scale, 1)); 
}100% {
 transform: rotate(360deg) scale(var(--rain-scale, 1)); 
}

}/* 关于弹窗（与其他功能弹框统一） */
.about-modal-enter-active {
 transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.about-modal-leave-active {
 transition: opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.about-modal-enter-active .modal-content {
 transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); 
}.about-modal-leave-active .modal-content {
 transition: transform 0.25s cubic-bezier(0.4, 0, 1, 1), opacity 0.25s cubic-bezier(0.4, 0, 1, 1); 
}.about-modal-enter-from,
.about-modal-leave-to {
 opacity: 0; 
}.about-modal-enter-from .modal-content {
 transform: scale(0.88) translateY(30px); opacity: 0; 
}.about-modal-leave-to .modal-content {
 transform: scale(0.92) translateY(15px); opacity: 0; 
}.modal-overlay {

  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;

}.modal-content {

  width: 500px;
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

}.about-header {

  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 0 16px;

}.about-title {

  font-size: 16px;
  font-weight: 700;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;

}.about-close {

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
  .about-close:hover {

  background: rgba(0, 0, 0, 0.05);

  }
}.about-close-icon {

  width: 18px;
  height: 18px;
  color: var(--glass-text);

}.about-body {

  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 16px 20px 18px;
  margin-top: 12px;
  border-top: 1px solid var(--glass-divider);
  overscroll-behavior: contain;

}/* 顶部：统一 Logo（羊角符号） */
.about-logo {

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;

}.about-logo-icon {

  width: 56px;
  height: 56px;
  border-radius: 9999px;
  background: linear-gradient(180deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.25);

}.about-logo-svg {

  width: 30px;
  height: 30px;
  color: #FFFFFF;

}.about-logo-text {

  font-size: 16px;
  font-weight: 800;
  color: var(--glass-text);
  font-family: var(--font-cn);
  letter-spacing: 0.5px;

}.tip-message {

  width: 100%;
  box-sizing: border-box;
  font-size: 16px;
  line-height: 1.8;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;
  text-align: center;
  padding: 12px 16px;
  background: var(--glass-bg-soft);
  border-radius: 12px;
  border: 1px solid var(--glass-divider);
  box-shadow: inset 0 1px 3px rgba(180, 83, 9, 0.08);
  letter-spacing: 0.3px;

}.tip-copyright {

  font-size: 14px;
  color: var(--glass-text-muted);
  font-family: var(--font-cn);
  text-align: center;
  margin: 0;
  opacity: 0.85;
  letter-spacing: 0.5px;

}/* 九字真言（居中显示） */
.nine-syllable-mantra {

  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 12px;
  width: 100%;
  padding: 4px 0;

}.mantra-item {

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;

}.mantra-icon {

  width: 16px;
  height: 16px;
  color: var(--color-amber-600);
  opacity: 0.7;

}.mantra-char {

  font-size: 20px;
  font-weight: 900;
  color: var(--glass-text);
  font-family: var(--font-cn);
  line-height: 1;

}/* 主内容区 */
.home-main {

  flex: 1;
  min-height: 0;
  position: relative;
  z-index: 1;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;

}.main-inner {

  padding: 8px 16px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  max-width: 960px;
  margin: 0 auto;
  gap: 16px;
  position: relative;
  width: 100%;

}.layout-col {

  display: flex;
  flex-direction: column;
  gap: 10px;

}.layout-col--left {

  flex: 0.4;
  align-items: stretch;

}.layout-col--center {

  flex: 0.6;
  align-items: center;
  justify-content: center;

}.panel {

  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;

}.section--selection {

  flex-shrink: 0;

}.section--params {

  flex-shrink: 0;
  max-width: 100%;

}.inline-section__title {

  font-size: 12px;
  font-weight: 700;
  font-family: var(--font-cn);
  margin-bottom: 4px;
  text-align: left;

}.inline-section {

  width: 100%;

}.counter-row {

  display: flex;
  flex-direction: row;
  gap: 0;
  width: 100%;
  justify-content: space-around;

}.counter-item {

  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;

}.overlimit-hint {

  display: block;
  width: 100%;
  text-align: center;
  color: var(--color-red-600);
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;

}.counter-item__title {

  font-size: 11px;
  font-weight: 700;
  font-family: var(--font-cn);
  white-space: nowrap;
  text-align: center;
  width: 100%;

}.note-counter.compact .counter-input {

  height: 30px;
  border-radius: 6px;

}.note-counter.compact .counter-btn {

  flex: 0 0 28px;
  min-width: 28px;
  width: 28px;

}.note-counter.compact .counter-icon {

  width: 12px;
  height: 12px;

}.note-counter.compact .counter-value-input {

  font-size: 12px;

}.note-counter {

  flex: 1;
  min-width: 0;

}.note-counter :deep(.counter-input) {

  border: none !important;
  background: transparent !important;

}.note-counter :deep(.counter-btn) {

  flex: 0 0 28px !important;
  min-width: 28px !important;
  width: 28px !important;

}.note-counter :deep(.counter-icon) {

  width: 12px !important;
  height: 12px !important;

}.note-counter :deep(.counter-value-input) {

  font-size: 12px !important;

}.mode-row {

  display: flex;
  gap: 0;
  width: 100%;
  justify-content: space-around;

}.mode-item {

  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;

}.mode-item__label {

  font-size: 11px;
  font-weight: 700;
  font-family: var(--font-cn);
  white-space: nowrap;
  text-align: center;

}.mode-selector-btn {

  width: 100%;
  padding: 8px 4px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 4px 20px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  outline: none;
  user-select: none;
  -webkit-user-select: none;

}@media (hover: hover) and (pointer: fine) {
  .mode-selector-btn:hover {

  background: rgba(255, 255, 255, 0.6);

  }
}.mode-selector-btn.active {

  border: 1px solid transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);

}.mode-icon-emoji {

  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;

}.die {

  font-size: 24px;
  line-height: 1;
  color: var(--color-red-600);

}.die--1 {
 color: var(--color-red-500); 
}.die--2 {
 color: var(--color-amber-500); 
}.die--3 {
 color: var(--color-violet-500); 
}.bagua-card-wrapper {

  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;

}/* 生财按钮 */
.generate-btn-wrapper {

  position: relative;
  display: flex;
  justify-content: center;
  margin-top: 8px;

}.generate-btn {

  width: 96px;
  height: 96px;
  border-radius: 9999px;
  border: 3px solid #FFFFFF;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.15), 0 12px 25px rgba(0,0,0,0.2), 0 4px 10px rgba(0,0,0,0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;

}.generate-icon {

  width: 30px;
  height: 26px;
  color: #FFFFFF;

}.generate-spacer {

  height: 2px;

}.generate-text {

  font-size: 18px;
  font-weight: 800;
  line-height: 1.2;
  color: #FFFFFF;
  font-family: var(--font-cn);

}/* 三大功能图标行（footer 居中，仅图标，hover 显示文字） */
.rule-icon-row {

  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;

}/* 底部三组件：仅图标（无背景/无边框），hover 上方显示文字；三图标统一 48×48 高度一致 */
.rule-icon {

  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 48px;
  height: 48px;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  flex: 0 0 auto;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);

}@media (hover: hover) and (pointer: fine) {
  .rule-icon:hover {

  transform: translateY(-2px) scale(1.06);

  }
}.rule-icon-emoji {

  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;

}.rule-icon-svg {

  width: 20px;
  height: 20px;

}.rule-icon-label {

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
  font-family: var(--font-cn);
  line-height: 1.4;

}.rule-icon-label::before {

  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .rule-icon:hover .rule-icon-label,
.rule-icon:focus-visible .rule-icon-label {

  opacity: 1;
  visibility: visible;

  }
}.home-footer {

  width: 100%;
  /* width:100% + 水平 padding 在 content-box 下会把底栏撑出视口，版权文字与右端图标被裁切 */
  box-sizing: border-box;
  background: transparent;
  padding: 8px 0;
  position: relative;
  z-index: 10;

}.footer-inner {

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 1158px;
  margin: 0 auto;
  padding: 0 48px;
  background: transparent;

}/* 左：logo + 名称 */
.footer-left {

  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

}.footer-logo-icon {

  width: 24px;
  height: 24px;
  border-radius: 9999px;
  background: linear-gradient(180deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

}.footer-logo-svg {

  width: 13px;
  height: 17px;
  color: #FFFFFF;

}.footer-brand {

  font-size: 16px;
  font-weight: 800;
  color: var(--glass-text);
  font-family: var(--font-cn);
  white-space: nowrap;

}/* 中：彩种切换 tab-container */
.footer-center {

  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;

}/* 右：版权 */
.footer-right {

  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;

}.footer-text {

  font-size: 14px;
  line-height: 1.4;
  text-align: right;
  /* 版权文字：muted 在浅黄底上对比度临界，加深一档保证可读 */
  color: #78350f;
  font-family: var(--font-cn);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;

}/* 平板适配：调整两栏比例 */
@media screen and (min-width: 768px) and (max-width: 1023px) {

  .layout-col--left { flex: 0.4; }
  .layout-col--center { flex: 0.6; }

}/* 桌面端适配 */
@media screen and (min-width: 1024px) {

  .main-inner {
    padding: 12px 80px;
    max-width: 1000px;
  }

  .generate-btn-wrapper {
    margin-top: 8px;
  }

  .generate-btn {
    width: 100px;
    height: 100px;
  }

  .generate-icon {
    width: 32px;
    height: 28px;
  }

  .generate-spacer {
    height: 2px;
  }

  .generate-text {
    font-size: 18px;
  }

  .home-footer {
    padding: 6px 0;
  }

  .footer-inner {
    max-width: 100%;
    margin: 0 auto;
    padding: 0 16px;
    gap: 10px;
  }

  .footer-brand {
    font-size: 14px;
  }

  .footer-text {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

}/* 移动端适配 */
@media screen and (max-width: 767px) {

  .main-inner {
    flex-direction: column;
    gap: 12px;
  }

  .layout-col--left,
  .layout-col--center {
    flex: none;
    width: 100%;
  }

  .home-footer {
    padding: 8px 12px calc(max(env(safe-area-inset-bottom, 0px), 24px));
    flex-shrink: 0;
    /* 偏上显示：整体轻微上移 */
    transform: translateY(-6px);
  }

  /* 主内容区内边距调整 */
  .main-inner {
    padding: 12px 12px;
  }

  /* 关于弹窗移动端适配 */
  .modal-overlay {
    padding: 12px;
  }

  .modal-content {
    width: 100%;
  }

  .about-body {
    padding: 12px 16px 16px;
  }

  /* 隐藏左栏实际内容，移动端显示 tab 标签+弹窗 */
  .layout-col--left {
    display: none;
  }

  /* 移动端顶部横排标签栏 */
  .mobile-tab-bar {
    display: flex !important;
    position: sticky;
    top: 0;
    z-index: 100;
    flex-direction: row;
    gap: 0;
    padding: 8px 12px;
    background: var(--glass-bg);
    backdrop-filter: blur(12px) saturate(180%);
    -webkit-backdrop-filter: blur(12px) saturate(180%);
    border-bottom: 1px solid rgba(251, 191, 36, 0.2);
  }

  .mobile-tab-btn {
    flex: 1;
    padding: 8px 4px;
    font-size: 14px;
    font-weight: 700;
    font-family: var(--font-cn);
    border: none;
    background: transparent;
    cursor: pointer;
    transition: all 0.2s ease;
    border-radius: 8px;
    color: var(--glass-text);
    opacity: 0.6;
  }

  .mobile-tab-btn.active {
    opacity: 1;
    background: rgba(255, 255, 255, 0.5);
  }

  .mobile-tab-btn:not(.active):hover {
    opacity: 0.8;
  }

  /* 移动端弹窗 */
  .mobile-modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 300;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    padding: 16px;
    animation: modal-fade-in 0.2s ease;
  }

  @keyframes modal-fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .mobile-modal-content {
    width: 100%;
    max-width: 400px;
    max-height: 80vh;
    overflow: hidden;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(20px) saturate(200%);
    -webkit-backdrop-filter: blur(20px) saturate(200%);
    border: 1px solid rgba(255, 255, 255, 0.5);
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.2);
    display: flex;
    flex-direction: column;
    animation: modal-scale-in 0.2s ease;
  }

  @keyframes modal-scale-in {
    from {
      transform: scale(0.9);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }

  .mobile-modal-header {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    flex-shrink: 0;
  }

  .mobile-modal-title {
    font-size: 16px;
    font-weight: 700;
    font-family: var(--font-cn);
  }

  .mobile-modal-close {
    width: 28px;
    height: 28px;
    border: none;
    background: rgba(0, 0, 0, 0.05);
    border-radius: 50%;
    color: var(--glass-text);
    font-size: 16px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s;
  }

  .mobile-modal-close:hover {
    background: rgba(0, 0, 0, 0.1);
  }

  .mobile-modal-body  {
    padding: 16px;
    overflow-y: auto;
    flex: 1;
  overscroll-behavior: contain;
}

  .mobile-modal-body.wuxing {
    max-height: 60vh;
  }

  .mobile-modal-body.backzone {
    max-height: 60vh;
  }

  .mobile-modal-body.params {
    max-height: 40vh;
  }

  .mobile-modal-body.mode {
    max-height: 40vh;
  }

}/* R7：移动端 footer——三大功能图标居中行 + 品牌/版权行，safe-area、≥44px 目标、一屏不溢出 */
@media screen and (max-width: 767px) {

  .footer-inner {
    flex-wrap: wrap;
    gap: 4px 8px;
    padding: 0;
  }

  /* 图标行置顶居中 */
  .footer-center {
    order: -1;
    flex: 1 1 100%;
  }

  .footer-right {
    flex: 1;
    min-width: 0;
  }

  .footer-text {
    font-size: 12px;
    white-space: normal;
    line-height: 1.3;
  }

  .rule-icon-row {
    gap: 16px;
    flex-wrap: nowrap;
    justify-content: space-between;
    width: 100%;
    max-width: none;
    margin: 0;
    padding: 0 20px;
    /* content-box 时 width:100% + padding 会溢出视口 40px，最后一枚图标被裁切 */
    box-sizing: border-box;
  }

  .rule-icon {
    box-sizing: border-box;
    width: 48px;
    height: 48px;
    justify-content: center;
    padding: 0;
    flex: 0 0 auto;
  }

  .rule-icon-label {
    font-size: 12px;
  }

}
</style>