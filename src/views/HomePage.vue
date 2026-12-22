<script setup lang="ts">
import { ref, watch, computed, nextTick, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { RiMoneyCnyCircleFill, RiSparkling2Fill, RiScissors2Line, RiNumbersLine, RiCandleLine, RiDropLine, RiGridLine, RiHistoryLine, RiStarLine, RiGridFill } from '@remixicon/vue'
import { useUserSelections, setCurrentType } from '@/composables/useUserSelections'
import { setCurrentLotteryType } from '@/composables/useLottery'
import Toast from '@/components/Toast.vue'
import TabSwitcher from '@/components/TabSwitcher.vue'
import PageHeader from '@/components/PageHeader.vue'
import BaguaDiagram from '@/components/BaguaDiagram.vue'
import NoteCounter from '@/components/NoteCounter.vue'
import CopperCoinIcon from '@/components/CopperCoinIcon.vue'
import WuxingNumberGrid from '@/components/WuxingNumberGrid.vue'
import BackZoneGrid from '@/components/BackZoneGrid.vue'
import RuleDrawer from '@/components/RuleDrawer.vue'
import KillRulesModal from '@/components/KillRulesModal.vue'
import SelectModal from '@/components/SelectModal.vue'
import BoldModal from '@/components/BoldModal.vue'
import FilterModal from '@/components/FilterModal.vue'
import MatrixModal from '@/components/MatrixModal.vue'
import WuxingQilieModal from '@/components/WuxingQilieModal.vue'
import ResultPage from '@/views/ResultPage.vue'
import DrawHistoryPanel from '@/components/DrawHistoryPanel.vue'
import TrendPanel from '@/components/TrendPanel.vue'

const router = useRouter()
const route = useRoute()

const rulesIcons = [
  { type: 'shahao', label: '杀号', icon: RiScissors2Line, color: '#EF4444' },
  { type: 'xuanhao', label: '选号', icon: RiNumbersLine, color: '#F59E0B' },
  { type: 'dingdan', label: '定胆', icon: RiCandleLine, color: '#8B5CF6' },
  { type: 'guolv', label: '过滤', icon: RiDropLine, color: '#3B82F6' },
  { type: 'juzhen', label: '矩阵', icon: RiGridLine, color: '#8B5CF6' },
]

// 九字真言字符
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

// 历史趋势 / 每日一荐 / 图阵秘术 弹框与跳转状态
const showTrendPanel = ref(false)
const showDailyRecommend = ref(false)

function openDiagrams() {
  router.push({ path: '/diagrams', query: { m: '11' } })
}

function setLotteryType(type: unknown) {
  if (type === 'ssq' || type === 'dlt') {
    lotteryType.value = type
  }
}

function handleTrendClose() {
  showTrendPanel.value = false
}

function handleDailyClose() {
  showDailyRecommend.value = false
}

function openResultModal(notesCount: number, finalMode: 'single' | 'multiple' | 'dantuo') {
  resultModalData.value = { notes: notesCount, mode: finalMode }
  showResultModal.value = true
}

function handleResultClose() {
  showResultModal.value = false
}

function handleResultRegenerate() {
  // 换一批：重开弹框，触发 ResultPage 的 visible watch 重新生成
  showResultModal.value = false
  nextTick(() => {
    showResultModal.value = true
  })
}

// Mobile tab state
const mobileTabActive = ref(0)
const mobileModalOpen = ref(false)
const mobileModalIndex = ref(0)

// 侧滑抽屉状态
const showRuleDrawer = ref(false)
const activeRuleType = ref('')

const ruleTitles: Record<string, string> = {
  shahao: '杀号',
  xuanhao: '选号',
  dingdan: '定胆',
  guolv: '过滤',
  juzhen: '矩阵',
}

function handleDrawerClose() {
  showRuleDrawer.value = false
  activeRuleType.value = ''
}

function handleOpenModal(type: string) {
  const titles: Record<string, string> = {
    shahao: '杀号', xuanhao: '选号', dingdan: '定胆',
    guolv: '过滤', juzhen: '矩阵'
  }
  activeRuleType.value = type
  showRuleDrawer.value = true
}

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

function reload() {
  // 使用 router.replace 重置查询参数，避免硬刷新丢失 SPA 状态
  router.replace({ query: {} })
}

const mobileTabs = [
  { label: '红佛女', color: '#EF4444' },
  { label: '蓝若寺', color: '#3B82F6' },
  { label: '运数', color: '#EF4444' },
  { label: '运式', color: '#3B82F6' },
]

function openMobileModal(index: number) {
  mobileModalIndex.value = index
  mobileModalOpen.value = true
}

function closeMobileModal() {
  mobileModalOpen.value = false
}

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
    />

    <!-- 规则弹窗 -->
    <div class="modal-overlay" v-if="showRulesModal" @click="closeRules">
      <div class="modal-content" @click.stop>
        <div class="modal-tip-content">
          <div class="tip-icon-wrapper">
            <svg class="tip-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <!-- 双手作揖 -->
              <path d="M12 2C10 4 8 6 8 9C8 12 10 14 12 16C14 14 16 12 16 9C16 6 14 4 12 2Z" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.2"/>
              <path d="M7 10C5 11 3 14 4 17C5 20 8 21 10 20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>
              <path d="M17 10C19 11 21 14 20 17C19 20 16 21 14 20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>
              <path d="M10 18L12 22L14 18" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            </svg>
          </div>
          <p class="tip-copyright">©2099  彩友所有  主任的机(sui)制(ji)不如机智的我</p>
          <div class="tip-text-wrapper">
            <p class="tip-message">其实你有1000万存款，只不过你忘记了取款密码，每输入一次需要2元，一旦正确，钱就是你的，不着急，不放弃，心若在，梦就在。</p>

            <!-- 九字真言 -->
            <div class="nine-syllable-mantra">
              <div class="mantra-item" v-for="(char, index) in mantraChars" :key="index">
                <RiSparkling2Fill class="mantra-icon" />
                <span class="mantra-char">{{ char }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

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
              <div class="inline-section__title" style="color:#EF4444">红佛女</div>
              <WuxingNumberGrid
                v-model="userRedNumbers"
                :lottery-type="lotteryType"
                :total-numbers="lotteryType === 'ssq' ? 33 : 35"
                :max-count="redCount"
                @select="setRedNumbers"
              />
            </div>
            <div class="inline-section" id="section-backzone">
              <div class="inline-section__title" style="color:#3B82F6">蓝若寺</div>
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
              <div class="inline-section__title" style="color:#EF4444">运数</div>
              <div class="counter-row">
                <div class="counter-item">
                  <span class="counter-item__title" style="color:#EF4444">红佛女</span>
                  <NoteCounter v-model="redCount" :theme="lotteryType" compact />
                </div>
                <div class="counter-item">
                  <span class="counter-item__title" style="color:#3B82F6">蓝若寺</span>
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
              <div class="inline-section__title" style="color:#3B82F6">运式</div>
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
            <BaguaDiagram :theme="lotteryType" :spinning="isSpinning" :notes="notes" />
            <div class="generate-btn-wrapper">
              <button 
                v-lg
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
          </div>
        </div>
      </div>
    </main>

    <!-- 移动端弹窗 -->
    <div class="mobile-modal-overlay" v-if="mobileModalOpen" @click="closeMobileModal">
      <div class="mobile-modal-content" @click.stop>
        <div class="mobile-modal-header">
          <span class="mobile-modal-title" :style="{ color: mobileTabs[mobileModalIndex].color }">{{ mobileTabs[mobileModalIndex].label }}</span>
          <button v-lg class="mobile-modal-close" @click="closeMobileModal">✕</button>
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
                <span class="counter-item__title" style="color:#EF4444">红佛女</span>
                <NoteCounter v-model="redCount" :theme="lotteryType" compact />
              </div>
              <div class="counter-item">
                <span class="counter-item__title" style="color:#3B82F6">蓝若寺</span>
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

    <!-- 侧滑抽屉面板 -->
    <RuleDrawer :visible="showRuleDrawer" :title="ruleTitles[activeRuleType] || '规则设置'" @close="handleDrawerClose">
      <KillRulesModal
        v-if="showRuleDrawer && activeRuleType === 'shahao'"
        :visible="true"
        :lottery-type="lotteryType"
        @close="handleDrawerClose"
        @apply="handleDrawerClose"
      />
      <SelectModal
        v-else-if="showRuleDrawer && activeRuleType === 'xuanhao'"
        :visible="true"
        :lottery-type="lotteryType"
        @close="handleDrawerClose"
        @apply="handleDrawerClose"
      />
      <BoldModal
        v-else-if="showRuleDrawer && activeRuleType === 'dingdan'"
        :visible="true"
        :lottery-type="lotteryType"
        @close="handleDrawerClose"
        @apply="handleDrawerClose"
      />
      <FilterModal
        v-else-if="showRuleDrawer && activeRuleType === 'guolv'"
        :visible="true"
        :lottery-type="lotteryType"
        @close="handleDrawerClose"
        @apply="handleDrawerClose"
      />
      <MatrixModal
        v-else-if="showRuleDrawer && activeRuleType === 'juzhen'"
        :visible="true"
        :lottery-type="lotteryType"
        @close="handleDrawerClose"
        @apply="handleDrawerClose"
      />
    </RuleDrawer>

    <!-- 间距 -->
    <div class="bottom-spacer"></div>

    <!-- 规则入口 -->
    <div class="rule-entry-section">
      <div class="rule-icon-row">
        <!-- 历史趋势 -->
        <button v-lg class="rule-icon" @click="showTrendPanel = true">
          <span class="rule-icon-emoji" style="color:#3B82F6">
            <RiHistoryLine class="rule-icon-svg" />
          </span>
          <span class="rule-icon-label">历史趋势</span>
        </button>
        <!-- 每日一荐 -->
        <button v-lg class="rule-icon" @click="showDailyRecommend = true">
          <span class="rule-icon-emoji" style="color:#F59E0B">
            <RiStarLine class="rule-icon-svg" />
          </span>
          <span class="rule-icon-label">每日一荐</span>
        </button>
        <!-- 图阵秘术（3D 图阵） -->
        <button v-lg class="rule-icon" @click="openDiagrams">
          <span class="rule-icon-emoji" style="color:#8B5CF6">
            <RiGridFill class="rule-icon-svg" />
          </span>
          <span class="rule-icon-label">图阵秘术</span>
        </button>
        <button v-for="r in rulesIcons" :key="r.type" v-lg class="rule-icon" @click="handleOpenModal(r.type)">
          <span class="rule-icon-emoji" :style="{ color: r.color }">
            <component :is="r.icon" class="rule-icon-svg" />
          </span>
          <span class="rule-icon-label">{{ r.label }}</span>
        </button>
      </div>
    </div>

    <!-- 历史趋势弹窗 -->
    <DrawHistoryPanel :visible="showTrendPanel" @close="handleTrendClose" />
    <!-- 每日一荐弹窗 -->
    <TrendPanel :visible="showDailyRecommend" @close="handleDailyClose" />

    <!-- 底部：左 logo+名称 / 中 彩种切换 / 右 版权 -->
    <footer class="home-footer">
      <div class="footer-inner">
        <div class="footer-left">
          <div class="footer-logo-icon">
            <RiMoneyCnyCircleFill class="footer-logo-svg" />
          </div>
          <span class="footer-brand">妙手神透</span>
        </div>
        <div class="footer-center">
          <TabSwitcher :model-value="lotteryType" @update:model-value="setLotteryType" />
        </div>
        <div class="footer-right">
          <p class="footer-text">© 2026 妙手神透 Powered by LightOS</p>
        </div>
      </div>
    </footer>

    <!-- Toast 提示组件 -->
    <Toast />

    <!-- 生成结果弹框 -->
    <ResultPage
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
</template>

<style scoped>
.home-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: transparent;
  position: relative;
}

/* PC 端隐藏移动端标签栏 */
.mobile-tab-bar {
  display: none;
}

/* 背景雨动画 */
.rain-bg {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.rain-drop {
  position: absolute;
  top: -10%;
  animation: rain-fall linear infinite, spin linear infinite;
}

.rain-icon {
  width: 24px;
  height: 24px;
  color: #B45309; /* 双色球金色 */
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));
}

.rain-icon.dlt-rain {
  color: #1D4ED8; /* 大乐透蓝色 */
}

@keyframes rain-fall {
  0% { top: -10%; }
  100% { top: 110%; }
}

@keyframes spin {
  0% { transform: rotate(0deg) scale(var(--rain-scale, 1)); }
  50% { transform: rotate(180deg) scale(var(--rain-scale, 1)); }
  100% { transform: rotate(360deg) scale(var(--rain-scale, 1)); }
}

/* 规则弹窗 */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;
}

.modal-content {
  width: 500px;
  height: 320px;
  overflow: hidden;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px) saturate(200%);
  -webkit-backdrop-filter: blur(20px) saturate(200%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15), 0 10px 20px rgba(0, 0, 0, 0.1);
  padding: 16px;
}

.modal-tip-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.tip-icon-wrapper {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(254,243,199,1) 0%, rgba(255,251,235,1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #FCD34D;
  box-shadow: 0 4px 12px rgba(251, 191, 36, 0.2);
}

.tip-icon-svg {
  width: 32px;
  height: 32px;
  color: #D97706;
}

.tip-message {
  font-size: 15px;
  line-height: 1.8;
  color: var(--glass-text);
  font-family: 'SourceHanSans-Medium';
  margin: 0;
  text-align: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, rgba(254,243,199,0.5) 0%, rgba(255,251,235,0.8) 50%, rgba(254,243,199,0.5) 100%);
  border-radius: 12px;
  border: 1px solid var(--glass-divider);
  box-shadow: inset 0 1px 3px rgba(180, 83, 9, 0.08);
  letter-spacing: 0.3px;
}

.tip-text-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
}

.tip-copyright {
  font-size: 13px;
  color: var(--glass-text-muted);
  font-family: 'SourceHanSans-Medium';
  text-align: center;
  margin: 0;
  opacity: 0.85;
  letter-spacing: 0.5px;
}

/* 九字真言 */
.nine-syllable-mantra {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 12px;
  margin-top: 8px;
  padding: 12px 0 4px 0;
}

.mantra-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.mantra-icon {
  width: 16px;
  height: 16px;
  color: #D97706;
  opacity: 0.7;
}

.mantra-char {
  font-size: 20px;
  font-weight: 900;
  color: var(--glass-text);
  font-family: 'SourceHanSans-Black';
  line-height: 1;
}

/* 主内容区 */
.home-main {
  flex: 1;
  position: relative;
  z-index: 1;
}

.main-inner {
  padding: 12px 16px;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  justify-content: center;
  max-width: 960px;
  margin: 0 auto;
  gap: 16px;
  position: relative;
}

.layout-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.layout-col--left {
  flex: 0.4;
  align-items: stretch;
}

.layout-col--center {
  flex: 0.6;
  align-items: center;
  justify-content: center;
}

.panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section--selection {
  flex-shrink: 0;
}

.section--params {
  flex-shrink: 0;
  max-width: 100%;
}
.inline-section__title {
  font-size: 12px;
  font-weight: 700;
  font-family: 'SourceHanSans-Bold';
  margin-bottom: 4px;
  text-align: left;
}
.inline-section {
  width: 100%;
}
.counter-row {
  display: flex;
  flex-direction: row;
  gap: 0;
  width: 100%;
  justify-content: space-around;
}
.counter-item {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.overlimit-hint {
  display: block;
  width: 100%;
  text-align: center;
  color: #DC2626;
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;
}
.counter-item__title {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SourceHanSans-Bold';
  white-space: nowrap;
  text-align: center;
  width: 100%;
}
.note-counter.compact .counter-input {
  height: 30px;
  border-radius: 6px;
}
.note-counter.compact .counter-btn {
  flex: 0 0 28px;
  min-width: 28px;
  width: 28px;
}
.note-counter.compact .counter-icon {
  width: 12px;
  height: 12px;
}
.note-counter.compact .counter-value-input {
  font-size: 12px;
}
.note-counter {
  flex: 1;
  min-width: 0;
}
.note-counter :deep(.counter-input) {
  border: none !important;
  background: transparent !important;
}
.note-counter :deep(.counter-btn) {
  flex: 0 0 28px !important;
  min-width: 28px !important;
  width: 28px !important;
}
.note-counter :deep(.counter-icon) {
  width: 12px !important;
  height: 12px !important;
}
.note-counter :deep(.counter-value-input) {
  font-size: 12px !important;
}
.mode-row {
  display: flex;
  gap: 0;
  width: 100%;
  justify-content: space-around;
}
.mode-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.mode-item__label {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SourceHanSans-Bold';
  white-space: nowrap;
  text-align: center;
}
.mode-selector-btn {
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
}
.mode-selector-btn:hover {
  background: rgba(255, 255, 255, 0.6);
}
.mode-selector-btn.active {
  border: 1px solid transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.mode-icon-emoji {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}
.die {
  font-size: 24px;
  line-height: 1;
  color: #DC2626;
}
.die--1 { color: #EF4444; }
.die--2 { color: #F59E0B; }
.die--3 { color: #8B5CF6; }
.rule-icon-row {
  display: flex;
  gap: 6px;
  width: 100%;
}
.rule-icon {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: 8px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 4px 20px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  outline: none;
  user-select: none;
  -webkit-user-select: none;
  color: var(--glass-text);
  font-family: 'SourceHanSans-Medium';
}
.rule-icon:hover {
  background: rgba(255, 255, 255, 0.6);
}
.rule-icon-emoji {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}
.rule-icon-svg {
  width: 18px;
  height: 18px;
}
.rule-icon-label {
  font-size: 11px;
  white-space: nowrap;
  line-height: 1;
}
.rule-entry-section {
  width: 100%;
}
.bagua-card-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

/* 生财按钮 */
.generate-btn-wrapper {
  position: relative;
  display: flex;
  justify-content: center;
  margin-top: 8px;
}

.generate-btn {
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
}

.generate-icon {
  width: 30px;
  height: 26px;
  color: #FFFFFF;
}

.generate-spacer {
  height: 2px;
}

.generate-text {
  font-size: 18px;
  font-weight: 800;
  line-height: 1.2;
  color: #FFFFFF;
  font-family: 'SourceHanSans-ExtraBold';
}

/* 底部间距 */
.bottom-spacer {
  height: 16px;
}

/* 规则入口 */
.rule-entry-section {
  width: 100%;
  padding: 4px 0;
  position: relative;
  z-index: 10;
}

.rule-icon-row {
  display: flex;
  justify-content: space-around;
  align-items: center;
  gap: 8px;
  max-width: 640px;
  margin: 0 auto;
}

.rule-icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 4px 20px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  flex: 1;
}

.rule-icon:hover {
  background: rgba(255, 255, 255, 0.5);
}

.rule-icon-emoji {
  width: 24px;
  height: 24px;
}

.rule-icon-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--glass-text-muted);
  text-align: center;
}

.home-footer {
  width: 100%;
  background: transparent;
  padding: 8px 0;
  position: relative;
  z-index: 10;
}

.footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 1158px;
  margin: 0 auto;
  padding: 0 48px;
  background: transparent;
}

/* 左：logo + 名称 */
.footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.footer-logo-icon {
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  background: linear-gradient(180deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.footer-logo-svg {
  width: 13px;
  height: 17px;
  color: #FFFFFF;
}

.footer-brand {
  font-size: 15px;
  font-weight: 800;
  color: var(--glass-text);
  font-family: 'SourceHanSans-ExtraBold';
  white-space: nowrap;
}

/* 中：彩种切换 tab-container */
.footer-center {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 右：版权 */
.footer-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
}

.footer-text {
  font-size: 12px;
  line-height: 1.4;
  text-align: right;
  color: var(--glass-text-muted);
  font-family: 'SourceHanSans-Regular';
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* 平板适配：调整两栏比例 */
@media screen and (min-width: 768px) and (max-width: 1023px) {
  .layout-col--left { flex: 0.4; }
  .layout-col--center { flex: 0.6; }
}

/* 桌面端适配 */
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

  .rule-entry-section {
    padding: 16px 0;
  }

  .footer-inner {
    max-width: 100%;
    margin: 0 auto;
    padding: 0 16px;
    gap: 10px;
  }

  .footer-brand {
    font-size: 13px;
  }

  .footer-text {
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

  .bottom-spacer {
    height: 12px;
  }
}

/* 移动端适配 */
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
    padding: 12px 16px;
  }

  /* 主内容区内边距调整 */
  .main-inner {
    padding: 12px 12px;
  }

  /* 规则弹窗移动端适配 */
  .modal-overlay {
    padding: 12px;
  }

  .modal-content {
    width: 500px;
    height: 400px;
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
    background: rgba(255, 251, 235, 0.95);
    backdrop-filter: blur(12px) saturate(180%);
    -webkit-backdrop-filter: blur(12px) saturate(180%);
    border-bottom: 1px solid rgba(251, 191, 36, 0.2);
  }

  .mobile-tab-btn {
    flex: 1;
    padding: 8px 4px;
    font-size: 14px;
    font-weight: 700;
    font-family: 'SourceHanSans-Bold';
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
    font-family: 'SourceHanSans-Bold';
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

  .mobile-modal-body {
    padding: 16px;
    overflow-y: auto;
    flex: 1;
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
}
</style>