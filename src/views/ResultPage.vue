<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import {
  RiCloseLine,
  RiDownload2Line,
  RiRefreshLine,
  RiShareForwardFill,
  RiMoneyCnyCircleFill,
  RiFileCopyLine,
  RiArrowLeftLine,
} from '@remixicon/vue'
import RulesCard from '@/components/RulesCard.vue'
import NumberBall from '@/components/NumberBall.vue'
import CopperCoinIcon from '@/components/CopperCoinIcon.vue'
import BaguaFullIcon from '@/components/BaguaFullIcon.vue'
import TicketCard from '@/components/TicketCard.vue'
import Toast, { showToast } from '@/components/Toast.vue'
import { useEscapeClose } from '@/composables/useEscapeClose'
import { generateSSQ, generateDLT, formatTime, getIssueNumber, currentIssuePrefix, currentIssueSuffix, engineNoteCount, engineOverLimit, applyDisplayNoteCount } from '@/composables/useLottery'
import {
  MODE_LABELS,
  calculateNextDrawDate,
  generateTicketCode,
  formatTicketTime,
} from '@/composables/useResultMath'

// 受控弹框：数据源全部来自 props，由父组件（HomePage / ResultPageRoute）驱动
interface Props {
  visible: boolean
  lotteryType: 'ssq' | 'dlt'
  notes: number
  mode: 'single' | 'multiple' | 'dantuo'
  targetRedCount?: number
  targetBlueCount?: number
  // 行内模式：直接在八卦图/按钮区域显示紧凑结果区（不弹框），注数多时内部滚动
  inline?: boolean
  // 分享态：/result?shareId=<id> 深链时由路由包装从 localStorage 读出的完整结果
  sharedResult?: {
    numbers: any[]
    issueNumber: string
    issuePrefix: string
    issueSuffix: string
    metaTime: string
    ticketCode: string
    drawDate: string
    ticketTime: string
  }
}

const props = withDefaults(defineProps<Props>(), {
  inline: false,
})
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'regenerate'): void
}>()

// a11y：按 Esc 关闭确认弹框
useEscapeClose(() => props.visible, () => emit('close'))

// 彩种/注数/模式：prop 派生，全文件统一读取入口
const lotteryType = computed(() => props.lotteryType)
const notes = computed(() => props.notes)
const mode = computed(() => props.mode)

// 背景雨特效
const generateRain = (count: number, type: 'ssq' | 'dlt') => {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 8,
    duration: 8 + Math.random() * 8,
    opacity: 0.1 + Math.random() * 0.25,
    scale: 0.6 + Math.random() * 0.6,
    type: type
  }))
}

const ssqRain = generateRain(20, 'ssq')
const dltRain = generateRain(20, 'dlt')
const currentRain = computed(() => lotteryType.value === 'ssq' ? ssqRain : dltRain)

const resultCardRef = ref<HTMLElement | null>(null)
const numbers = ref<any[]>([])
const issueNumber = ref('')
const issuePrefix = ref('')
const issueSuffix = ref('')
const metaTime = ref('')
const drawDate = ref('')
const metaMode = ref('')
const ticketTime = ref('')
const ticketCode = ref('')

const modeLabels = MODE_LABELS

const isFloatExpanded = ref(false)

const floatIcons = computed(() => [
  { type: 'regenerate', label: '换一批', icon: RiRefreshLine, color: '#10B981' },
  { type: 'copy', label: '复制号码', icon: RiFileCopyLine, color: '#6366F1' },
  { type: 'share', label: '分享', icon: RiShareForwardFill, color: '#3B82F6' },
  { type: 'save', label: '保存图片', icon: RiDownload2Line, color: '#F59E0B' },
])

function toggleFloat() {
  isFloatExpanded.value = !isFloatExpanded.value
}

function handleFloatIconClick(type: string) {
  if (type === 'save') {
    handleSaveImage()
  } else if (type === 'regenerate') {
    emit('regenerate')
  } else if (type === 'share') {
    handleShare()
  } else if (type === 'copy') {
    handleCopyNumbers()
  }
}

async function handleShare() {
  // 使用 localStorage 存储完整数据（跨标签页可用），URL 只带短 shareId
  const shareId = `msst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

  const shareData = {
    type: lotteryType.value,
    notes: notes.value,
    mode: mode.value,
    numbers: numbers.value,
    issueNumber: issueNumber.value,
    issuePrefix: issuePrefix.value,
    issueSuffix: issueSuffix.value,
    metaTime: metaTime.value,
    ticketCode: ticketCode.value,
    drawDate: drawDate.value,
    ticketTime: ticketTime.value,
    time: Date.now()
  }

  try {
    localStorage.setItem(shareId, JSON.stringify(shareData))
  } catch (e) {
    // localStorage 满了，清理旧数据
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('msst_')) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k))
    localStorage.setItem(shareId, JSON.stringify(shareData))
  }

  const shareUrl = `${window.location.origin}/result?shareId=${shareId}`

  try {
    await navigator.clipboard.writeText(shareUrl)
    showToast('分享链接已复制到剪贴板！', 'success')
  } catch {
    const input = document.createElement('input')
    input.value = shareUrl
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    showToast('分享链接已复制到剪贴板！', 'success')
  }
}

// 复制生成的号码到剪贴板
async function handleCopyNumbers() {
  if (!numbers.value || numbers.value.length === 0) {
    showToast('暂无号码可复制', 'error')
    return
  }

  // 格式化号码文本
  const lines: string[] = []
  lines.push(`${lotteryType.value === 'ssq' ? '双色球' : '大乐透'} - 第${issueNumber.value}期`)
  lines.push('')

  numbers.value.forEach((note, index) => {
    if (lotteryType.value === 'ssq') {
      const redStr = note.red.map((n: number) => String(n).padStart(2, '0')).join(' ')
      const blueStr = note.blue.map((n: number) => String(n).padStart(2, '0')).join(' ')
      lines.push(`第${index + 1}注: 红球 ${redStr} | 蓝球 ${blueStr}`)
    } else {
      const frontStr = note.front.map((n: number) => String(n).padStart(2, '0')).join(' ')
      const backStr = note.back.map((n: number) => String(n).padStart(2, '0')).join(' ')
      lines.push(`第${index + 1}注: 前区 ${frontStr} | 后区 ${backStr}`)
    }
  })

  lines.push('')
  lines.push(`投注方式: ${modeLabels[mode.value as keyof typeof modeLabels]}`)
  lines.push(`合计: ${calculateTotalAmount()}元`)

  const textToCopy = lines.join('\n')

  try {
    await navigator.clipboard.writeText(textToCopy)
    showToast('号码已复制到剪贴板！', 'success')
  } catch {
    const input = document.createElement('textarea')
    input.value = textToCopy
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    showToast('号码已复制到剪贴板！', 'success')
  }
}

// 响应式计算
const lotteryName = computed(() => lotteryType.value === 'ssq' ? '双色球' : '大乐透')

// 根据注数动态计算卡片缩放比例
const cardScale = computed(() => {
  const n = notes.value
  if (n <= 5) return 1
  if (n <= 10) return 0.9
  if (n <= 20) return 0.8
  if (n <= 30) return 0.7
  return 0.6
})

function refreshData() {
  const currentMode = mode.value as 'single' | 'multiple' | 'dantuo'

  if (lotteryType.value === 'ssq') {
    numbers.value = generateSSQ(notes.value, currentMode, props.targetRedCount, props.targetBlueCount)
  } else {
    numbers.value = generateDLT(notes.value, currentMode, props.targetRedCount, props.targetBlueCount)
  }

  issueNumber.value = getIssueNumber(lotteryType.value)
  issuePrefix.value = currentIssuePrefix.value
  issueSuffix.value = currentIssueSuffix.value
  metaTime.value = formatTime()
  metaMode.value = `注数：${notes.value}注 | 模式：${modeLabels[mode.value as keyof typeof modeLabels]}`
  ticketCode.value = generateTicketCode()
  
  // 计算下一期开奖日期
  drawDate.value = calculateNextDrawDate(lotteryType.value)

  // 设置出票时间为系统当前时间
  ticketTime.value = formatTicketTime()
}

// 组合注数：单式用用户注数，复式/胆拖用引擎组合层 noteCount（选号 → 自动组合 → 实时显示）
const comboNoteCount = computed(() => (mode.value === 'single' ? notes.value : engineNoteCount.value))
const overLimit = computed(() => engineOverLimit.value)

// 计算公益金额（官方规则：双色球/大乐透公益金提取比例为36%，每注2元）
const charityAmount = computed(() => (comboNoteCount.value * 2 * 0.36).toFixed(2))

// 投注类型显示文本
const betTypeText = computed(() => {
  const currentMode = mode.value
  if (currentMode === 'single') return '单式票'
  if (currentMode === 'multiple') return '复式票'
  if (currentMode === 'dantuo') return '胆拖票'
  return '单式票'
})

// 投注类型样式类名（根据mode动态切换颜色）
const betValueClass = computed(() => {
  // 单式票使用主题色（双色球红色/大乐透绿色），复式/胆拖票使用主题色
  return lotteryType.value === 'dlt' ? 'bet-value--dlt' : ''
})

// 弹框打开 / 生成参数变化时重新生成（visible watch 模式）
// 分享态（sharedResult 存在）：种子化存储结果，不重新生成
watch(
  () => [props.visible, props.lotteryType, props.notes, props.mode, props.targetRedCount, props.targetBlueCount, props.sharedResult] as const,
  ([visible]) => {
    if (!visible) return
    isFloatExpanded.value = false
    const shared = props.sharedResult
    if (shared) {
      numbers.value = shared.numbers || []
      issueNumber.value = shared.issueNumber || getIssueNumber(lotteryType.value)
      issuePrefix.value = shared.issuePrefix || currentIssuePrefix.value
      issueSuffix.value = shared.issueSuffix || currentIssueSuffix.value
      metaTime.value = shared.metaTime || formatTime()
      metaMode.value = `注数：${notes.value}注 | 模式：${modeLabels[mode.value as keyof typeof modeLabels]}`
      ticketCode.value = shared.ticketCode || generateTicketCode()
      drawDate.value = shared.drawDate || calculateNextDrawDate(lotteryType.value)
      ticketTime.value = shared.ticketTime || formatTicketTime()
      applyDisplayNoteCount(numbers.value, lotteryType.value)
      return
    }
    refreshData()
  },
  { immediate: true }
)

async function handleSaveImage() {
  if (!resultCardRef.value) return

  try {
    // 延迟加载 html2canvas：仅导出图片时按需拉取，避免 199 kB 进入首屏
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(resultCardRef.value, {
      backgroundColor: '#FEF3C7',
      scale: 2,
      useCORS: true,
      allowTaint: true,
      onclone: (clonedDoc) => {
        // 修复渐变文字导出问题：html2canvas 不支持 background-clip: text
        const isSsq = lotteryType.value === 'ssq'
        
        // 定义需要修复的渐变文字元素选择器
        const ssqSelectors = ['.lottery-title:not(.lottery-title--dlt)', '.issue-num-value:not(.issue-num-value--dlt)', '.bet-value:not(.bet-value--dlt)', '.amount-text:not(.amount-text--dlt)', '.charity-text:not(.charity-text--dlt)', '.charity-label', '.charity-amount']
        const dltSelectors = ['.lottery-title--dlt', '.issue-num-value--dlt', '.bet-value--dlt', '.amount-text--dlt', '.charity-text--dlt']
        
        const ssqColor = '#DC2626'
        const dltColor = '#0E7451'
        
        // 修复双色球渐变文字
        ssqSelectors.forEach(sel => {
          const elements = clonedDoc.querySelectorAll(sel)
          elements.forEach(el => {
            const htmlEl = el as HTMLElement
            htmlEl.style.background = 'none'
            htmlEl.style.webkitBackgroundClip = 'border-box'
            htmlEl.style.backgroundClip = 'border-box'
            htmlEl.style.webkitTextFillColor = ssqColor
            htmlEl.style.color = ssqColor
          })
        })
        
        // 修复大乐透渐变文字
        dltSelectors.forEach(sel => {
          const elements = clonedDoc.querySelectorAll(sel)
          elements.forEach(el => {
            const htmlEl = el as HTMLElement
            htmlEl.style.background = 'none'
            htmlEl.style.webkitBackgroundClip = 'border-box'
            htmlEl.style.backgroundClip = 'border-box'
            htmlEl.style.webkitTextFillColor = dltColor
            htmlEl.style.color = dltColor
          })
        })
      },
    })
    const link = document.createElement('a')
    link.download = `妙手神透-${lotteryName.value}-${Date.now()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    showToast('票面已保存', 'success')
  } catch (e) {
    showToast('保存图片失败，请长按截图', 'error')
  }
}

// 计算总金额（单式：注数×2；复式/胆拖：引擎组合注数×2）
function calculateTotalAmount(): number {
  return comboNoteCount.value * 2
}
</script>

<template>
  <!-- 行内模式：固定 650px 高，左上角返回图标，底部中间 3 个透明操作图标 -->
  <div
    v-if="inline && visible"
    class="result-inline"
    :class="{ 'result-inline--dlt': lotteryType === 'dlt' }"
    ref="resultCardRef"
  >
    <div class="ri-topbar">
      <button v-lg.nofocus class="ri-back" @click="emit('close')" aria-label="返回">
        <RiArrowLeftLine class="ri-back-icon" />
      </button>
      <!-- 右侧：福/财 主按钮，点击展开 4 个玻璃操作图标（换一批/复制/分享/保存） -->
      <div class="ri-actions">
        <div class="ri-float" :class="{ 'ri-float--open': isFloatExpanded }">
          <div class="ri-float-icons" :class="{ show: isFloatExpanded }">
            <div
              v-for="(icon, index) in floatIcons"
              :key="icon.type"
              v-lg.nofocus
              class="ri-float-icon"
              :class="{ show: isFloatExpanded }"
              :style="{ transitionDelay: isFloatExpanded ? `${(index + 1) * 0.06}s` : '0s' }"
              @click="handleFloatIconClick(icon.type)"
              role="button"
              :aria-label="icon.label"
              tabindex="0"
              @keydown.enter="handleFloatIconClick(icon.type)"
            >
              <component :is="icon.icon" class="ri-float-icon-svg" :style="{ color: icon.color }" />
              <span class="ri-float-icon-tooltip">{{ icon.label }}</span>
            </div>
          </div>
          <button
            v-lg.nofocus
            class="ri-float-main"
            @click="toggleFloat"
            :aria-label="isFloatExpanded ? '收起操作菜单' : '展开操作菜单'"
            :aria-expanded="isFloatExpanded"
          >
            <span class="ri-float-main-text" :class="lotteryType === 'dlt' ? 'ri-float-main-text--dlt' : ''">
              {{ lotteryType === 'ssq' ? '福' : '财' }}
            </span>
          </button>
        </div>
      </div>
    </div>
    <div class="ri-scroll">
      <TicketCard
        :lottery-type="lotteryType"
        :issue-number="issueNumber"
        :draw-date="drawDate"
        :ticket-code="ticketCode"
        :bet-type-text="betTypeText"
        :mode="mode"
        :notes="notes"
        :combo-note-count="comboNoteCount"
        :over-limit="overLimit"
        :charity-amount="charityAmount"
        :ticket-time="ticketTime"
        :numbers="numbers"
        :bet-value-class="betValueClass"
        :total-amount="calculateTotalAmount()"
        @copy="handleCopyNumbers"
      />
    </div>
  </div>

  <!-- 弹框模式（默认）：/result 深链等全屏弹框 -->
  <div
    v-else-if="visible"
    class="result-overlay"
    @click="emit('close')"
    role="dialog"
    aria-modal="true"
    :aria-label="`生成结果 · ${lotteryName}`"
  >
    <div class="result-panel" @click.stop>
      <!-- 标题栏 -->
      <div class="result-title-bar">
        <h2 class="result-dialog-title">生成结果 · {{ lotteryName }}</h2>
        <button v-lg class="result-close" @click="emit('close')" aria-label="关闭">
          <RiCloseLine class="result-close-icon" />
        </button>
      </div>

      <div class="result-page">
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

    <!-- 主内容区 -->
    <main class="result-main">
      <div class="main-inner">
        <!-- 结果卡片 -->
        <div class="result-card-wrapper">
          <div ref="resultCardRef">
          <TicketCard
            :lottery-type="lotteryType"
            :issue-number="issueNumber"
            :draw-date="drawDate"
            :ticket-code="ticketCode"
            :bet-type-text="betTypeText"
            :mode="mode"
            :notes="notes"
            :combo-note-count="comboNoteCount"
            :over-limit="overLimit"
            :charity-amount="charityAmount"
            :ticket-time="ticketTime"
            :numbers="numbers"
            :bet-value-class="betValueClass"
            :total-amount="calculateTotalAmount()"
            @copy="handleCopyNumbers"
          />
          </div>
        </div>

        <!-- 浮动按钮（action-buttons 上方） -->
      <div class="result-float-widget" :class="lotteryType === 'ssq' ? 'expand-left' : 'expand-right'">
        <div class="result-icon-list-horizontal" :class="{ show: isFloatExpanded }">
          <div
            v-for="(icon, index) in floatIcons"
            :key="icon.type"
            v-lg
            class="result-icon-item-h"
            :class="{ show: isFloatExpanded }"
            :style="{ transitionDelay: isFloatExpanded ? `${(index + 1) * 0.08}s` : '0s' }"
            @click="handleFloatIconClick(icon.type)"
            role="button"
            :aria-label="icon.label"
            tabindex="0"
            @keydown.enter="handleFloatIconClick(icon.type)"
          >
            <span class="result-icon-emoji-h" :style="{ color: icon.color }">
              <component :is="icon.icon" class="result-icon-svg-h" />
            </span>
            <span class="result-icon-item-tooltip-h">{{ icon.label }}</span>
          </div>
        </div>
        <button
          v-lg
          class="result-main-btn"
          @click="toggleFloat"
          :aria-label="isFloatExpanded ? '收起操作菜单' : '展开操作菜单'"
          :aria-expanded="isFloatExpanded"
        >
          <span class="result-btn-text" :class="lotteryType === 'dlt' ? 'result-btn-text--dlt' : ''">
            {{ lotteryType === 'ssq' ? '福' : '财' }}
          </span>
          <span class="result-main-btn-tooltip">
            {{ lotteryType === 'ssq' ? '福气满满' : '财气满满' }}
          </span>
        </button>
      </div>

      </div>
    </main>

    <!-- 底部间距 -->
    <div class="bottom-spacer"></div>

    <!-- 底部版权 -->
    <footer class="result-footer">
      <div class="footer-inner">
        <p class="footer-text">© 2026 妙手神透 Powered by LightOS</p>
      </div>
    </footer>

    <!-- Toast 提示组件 -->
    <Toast />
      </div>
    </div>
  </div>
</template>

<style scoped>/* 行内结果区：固定 650px 高，顶部返回栏 + 中部票面滚动 + 底部 3 操作图标 */
.result-inline {

  width: 100%;
  max-width: 460px;
  height: auto;
  max-height: calc(100vh - 130px);
  margin-top: 10px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 4px 20px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  animation: result-inline-in 0.25s cubic-bezier(0.22, 1, 0.36, 1);

}@keyframes result-inline-in {
from {
 opacity: 0; transform: translateY(8px); 
}to {
 opacity: 1; transform: none; 
}

}/* 顶部返回栏：左上角返回图标 + 右侧操作浮标 */
.ri-topbar {

  height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 10px;
  border-bottom: 1px solid rgba(253, 230, 138, 0.35);
  flex-shrink: 0;

}.ri-back {

  width: 30px;
  height: 30px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 2px 8px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  transition: transform 0.18s ease;

}@media (hover: hover) and (pointer: fine) {
  .ri-back:hover {

  transform: scale(1.08);

  }
}.ri-back-icon {

  width: 16px;
  height: 16px;
  color: var(--glass-text);

}/* 右侧操作浮标：福/财 主按钮 + 水平展开 4 个玻璃图标 */
.ri-actions {

  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;

}.ri-float {

  display: flex;
  align-items: center;
  flex-direction: row-reverse;
  gap: 6px;

}.ri-float-main {

  width: 30px;
  height: 30px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  flex-shrink: 0;
  transition: transform 0.18s ease;

}@media (hover: hover) and (pointer: fine) {
  .ri-float-main:hover {

  transform: scale(1.08);

  }
}.ri-float-main-text {

  font-size: 16px;
  font-weight: 900;
  background: linear-gradient(135deg, var(--color-red-600) 0%, var(--color-amber-500) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);
  line-height: 1;

}.ri-float-main-text--dlt {

  background: linear-gradient(135deg, var(--color-blue-600) 0%, #1D4ED8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}.ri-float-icons {

  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 0;
  overflow: visible;
  opacity: 0;
  transition: max-width 0.32s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.24s cubic-bezier(0.4, 0, 0.2, 1);

}.ri-float-icons.show {

  max-width: 160px;
  opacity: 1;

}.ri-float-icon {

  position: relative;
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 2px 8px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transform: scale(0.5);
  transition: all 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
  flex-shrink: 0;

}.ri-float-icon.show {

  opacity: 1;
  transform: scale(1);

}@media (hover: hover) and (pointer: fine) {
  .ri-float-icon:hover {

  transform: scale(1.12);
  background: rgba(255, 255, 255, 0.7);

  }
}.ri-float-icon-svg {

  width: 14px;
  height: 14px;

}/* hover 显示文字（气泡）：用真实 span（伪元素 ::after 在动效容器内 Chromium 不绘制文字） */
.ri-float-icon-tooltip {

  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  color: #FFFFFF;
  font-size: 11px;
  font-weight: 500;
  font-family: var(--font-cn);
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s, visibility 0.2s;
  pointer-events: none;
  z-index: 5;

}/* 指向图标的小箭头 */
.ri-float-icon-tooltip::before {

  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 4px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .ri-float-icon:hover .ri-float-icon-tooltip,
.ri-float-icon:focus-visible .ri-float-icon-tooltip {

  opacity: 1;
  visibility: visible;

  }
}/* 票面滚动区：填满中部，注数多时出现纵向滚动条 */
.ri-scroll {

  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;

}.ri-scroll::-webkit-scrollbar {

  width: 6px;

}.ri-scroll::-webkit-scrollbar-thumb {

  background: #FCD34D;
  border-radius: 3px;

}@media (prefers-reduced-motion: reduce) {
.result-inline {

    animation: none;
  
}

}/* 弹框遮罩 */
.result-overlay {

  position: fixed;
  inset: 0;
  z-index: 160;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-bg);
  padding: 24px;
  animation: result-fade-in 0.2s ease;

}/* 弹框面板 */
.result-panel {

  position: relative;
  width: 100%;
  max-width: 768px;
  max-height: calc(100vh - 48px);
  overflow: hidden;
  border-radius: 18px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15), 0 10px 20px rgba(0, 0, 0, 0.1);
  animation: result-panel-in 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;

}@keyframes result-fade-in {
from {
 opacity: 0; 
}to {
 opacity: 1; 
}

}@keyframes result-panel-in {
from {
 opacity: 0; transform: scale(0.92) translateY(20px); 
}to {
 opacity: 1; transform: scale(1) translateY(0); 
}

}/* 标题栏（吸顶） */
.result-title-bar {

  position: sticky;
  top: 0;
  z-index: 20;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--glass-bg);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border-bottom: 1px solid var(--glass-divider);

}.result-dialog-title {

  font-size: 16px;
  font-weight: 700;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;

}.result-close {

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
  flex-shrink: 0;

}@media (hover: hover) and (pointer: fine) {
  .result-close:hover {

  background: rgba(0, 0, 0, 0.05);

  }
}.result-close-icon {

  width: 18px;
  height: 18px;
  color: var(--glass-text);

}/* 内容区（原 .result-page 页面容器，改为弹框内容容器） */
.result-page {

  width: 100%;
  display: flex;
  flex-direction: column;
  background: transparent;
  position: relative;
  flex: 1;
  min-height: 0;

}@media (prefers-reduced-motion: reduce) {
.result-overlay,
  .result-panel,
  .result-close {

    animation: none;
    transition: none;
  
}.rain-drop {

    animation: none;
    top: 20%;
  
}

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

}/* 主内容区 */
.result-main {

  flex: 1;
  min-height: 0;
  position: relative;
  z-index: 1;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;

}.main-inner {

  padding: 24px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 768px;
  margin: 0 auto;
  gap: 16px;

}/* 成功提示区 */
.success-section {

  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 32px;

}.success-icon {

  width: 80px;
  height: 80px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  background: linear-gradient(180deg, rgba(34,197,94,1) 0%, rgba(16,185,129,1) 100%);

}.success-svg {

  width: 40px;
  height: 40px;
  color: #FFFFFF;

}.success-text {

  font-size: 16px;
  line-height: 1.2;
  color: #78350F;
  font-family: var(--font-cn);
  margin: 0;
  text-align: center;

}/* 结果页浮动按钮（水平排列） */
.result-float-widget {

  position: relative;
  z-index: 100;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-bottom: 16px;

}/* 双色球：图标在主按钮左侧，向左展开 */
.result-float-widget.expand-left {

  flex-direction: row;

}.result-float-widget.expand-left .result-main-btn {

  order: 2;

}.result-float-widget.expand-left .result-icon-list-horizontal {

  order: 1;

}/* 大乐透：图标在主按钮右侧，向右展开 */
.result-float-widget.expand-right {

  flex-direction: row;

}.result-float-widget.expand-right .result-main-btn {

  order: 1;

}.result-float-widget.expand-right .result-icon-list-horizontal {

  order: 2;

}/* 结果页液态玻璃主按钮 */
.result-main-btn {

  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  color: var(--glass-text);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 8px 32px rgba(0, 0, 0, 0.08);
  padding: 0;
  outline: none;
  flex-shrink: 0;

}@media (hover: hover) and (pointer: fine) {
  .result-main-btn:hover {

  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.24));
  transform: scale(1.06);
  box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.6), inset 0 -1px 1px rgba(255, 255, 255, 0.12), 0 12px 40px rgba(0, 0, 0, 0.12);

  }
}.result-btn-icon {

  width: 32px;
  height: 32px;
  color: var(--glass-text);

}/* 结果页主按钮文字（福/财） */
.result-btn-text {

  font-size: 28px;
  font-weight: 900;
  background: linear-gradient(135deg, var(--color-red-600) 0%, var(--color-amber-500) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);
  line-height: 1;

}.result-btn-text--dlt {

  background: linear-gradient(135deg, var(--color-blue-600) 0%, #1D4ED8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}/* 结果页主按钮 Tooltip - 显示在下方 */
.result-main-btn-tooltip {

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

}.result-main-btn-tooltip::before {

  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .result-main-btn:hover .result-main-btn-tooltip {

  opacity: 1;
  visibility: visible;

  }
}/* 结果页水平图标列表容器 */
.result-icon-list-horizontal {

  display: flex;
  flex-direction: row;
  gap: 12px;
  max-width: 0;
  overflow: visible;
  opacity: 0;
  transition: max-width 0.4s cubic-bezier(0.4, 0, 0.2, 1),
              opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);

}.result-icon-list-horizontal.show {

  max-width: 300px;
  opacity: 1;

}/* 结果页水平排列子图标 */
.result-icon-item-h {

  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 4px 20px rgba(0, 0, 0, 0.06);
  color: var(--glass-text);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transform: scale(0.5);
  transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  flex-shrink: 0;

}.result-icon-item-h.show {

  opacity: 1;
  transform: scale(1);

}.result-icon-item-h:nth-child(1) {
 transition-delay: 0.05s; 
}.result-icon-item-h:nth-child(2) {
 transition-delay: 0.1s; 
}.result-icon-item-h:nth-child(3) {
 transition-delay: 0.15s; 
}.result-icon-item-h:nth-child(4) {
 transition-delay: 0.2s; 
}@media (hover: hover) and (pointer: fine) {
  /* 确保 hover 时显示 tooltip */
.result-icon-item-h:hover {

  background: rgba(255, 255, 255, 0.6);
  transform: scale(1.08);
  transition: transform 0.2s ease;

  }
}@media (hover: hover) and (pointer: fine) {
  .result-icon-item-h:hover .result-icon-item-tooltip-h {

  opacity: 1;
  visibility: visible;

  }
}.result-icon-emoji-h {

  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  line-height: 1;

}.result-icon-svg-h {

  width: 22px;
  height: 22px;

}/* 结果页水平 Tooltip - 显示在下方（与财富自由一致） */
.result-icon-item-tooltip-h {

  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #FFFFFF;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s ease, visibility 0.2s ease;
  pointer-events: none;
  z-index: 150;
  font-family: var(--font-cn);

}.result-icon-item-tooltip-h::before {

  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 4px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .result-icon-item-h:hover .result-icon-item-tooltip-h {

  opacity: 1;
  visibility: visible;

  }
}/* 底部操作栏 */
.action-buttons {

  width: 100%;
  max-width: 448px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 32px;

}.action-btn {

  flex: 1;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #FFFFFF;
  transition: transform 0.15s;
  cursor: pointer;
  border: none;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1), 0 10px 15px rgba(0,0,0,0.1);

}.action-btn:active {

  transform: scale(0.95);

}.action-btn--save {

  background: linear-gradient(90deg, rgba(245,158,11,1) 0%, rgba(234,88,12,1) 100%);
  margin-right: 12px;
  position: relative;

}.action-btn--save .action-tooltip {

  position: absolute;
  top: -36px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.8);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s, visibility 0.2s;
  pointer-events: none;

}.action-btn--save .action-tooltip::after {

  content: '';
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-top: 6px solid rgba(0, 0, 0, 0.8);

}@media (hover: hover) and (pointer: fine) {
  .action-btn--save:hover .action-tooltip {

  opacity: 1;
  visibility: visible;

  }
}.action-btn--back {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(79,70,229,1) 100%);
  margin-left: 12px;
  position: relative;

}.action-btn--back .action-tooltip {

  position: absolute;
  top: -36px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.8);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s, visibility 0.2s;
  pointer-events: none;

}.action-btn--back .action-tooltip::after {

  content: '';
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-top: 6px solid rgba(0, 0, 0, 0.8);

}@media (hover: hover) and (pointer: fine) {
  .action-btn--back:hover .action-tooltip {

  opacity: 1;
  visibility: visible;

  }
}.action-icon {

  width: 22px;
  height: 28px;
  color: #FFFFFF;
  margin-right: 6px;

}.action-text {

  font-size: 17px;
  font-weight: 600;
  line-height: 1.2;
  color: #FFFFFF;
  font-family: var(--font-cn);

}/* 底部间距 */
.bottom-spacer {

  height: 24px;
  flex-shrink: 0;

}/* 底部版权 - 悬浮透明背景 */
.result-footer {

  width: 100%;
  background: transparent;
  padding: 12px 0;
  position: relative;
  z-index: 10;
  flex-shrink: 0;

}.footer-inner {

  padding: 0;
  margin: 0 auto;
  max-width: 640px;
  background: transparent;

}.footer-text {

  width: 100%;
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  color: var(--glass-text-muted);
  font-family: var(--font-cn);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

}.footer-center {

  font-family: inherit;
  font-size: inherit;
  color: inherit;

}/* 移动端适配 */
@media screen and (max-width: 767px) {

  /* 弹框移动端适配 */
  .result-overlay {
    padding: 12px;
  }

  .result-panel {
    max-width: 100%;
    max-height: calc(100vh - 24px);
    border-radius: 16px;
  }

  /* 浮动按钮移动端适配 - 居中显示 */
  .result-float-widget {
    position: relative;
    top: auto;
    right: auto;
    transform: none;
    margin-bottom: 12px;
  }

  .result-main-btn {
    width: 50px;
    height: 50px;
  }

  .result-btn-text {
    font-size: 24px !important;
  }

  .result-icon-item-h {
    width: 42px;
    height: 42px;
  }

  .result-icon-emoji-h {
    width: 20px;
    height: 20px;
  }

  .result-icon-svg-h {
    width: 20px;
    height: 20px;
  }

  .result-icon-item-tooltip-h {
    display: none;
  }

  .result-main-btn-tooltip {
    display: none;
  }

  /* 结果页主内容区移动端适配 */
  .result-page {
    width: 100%;
    overflow-x: hidden;
  }
  
  .result-main {
    flex: 1;
    width: 100%;
    overflow-x: hidden;
    margin: 0 auto;
    padding: 0;
  }

  .main-inner {
    padding: 16px 12px;
    width: 100%;
    max-width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
    overflow-x: hidden;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .result-card-wrapper {
    width: 100%;
    max-width: 100%;
    margin: 0 auto;
  }

  .result-float-widget {
    position: relative;
    top: auto;
    right: auto;
    transform: none;
    margin: 12px auto;
    justify-content: center;
    width: fit-content;
    left: 0;
    right: 0;
  }

  .result-card {
    padding: 0;
    width: 100%;
    box-sizing: border-box;
    margin: 0 auto;
  }

  .ticket-container {
    padding: 12px;
    width: 100%;
    box-sizing: border-box;
    align-items: center;
    margin: 0 auto;
  }

  .brand-header {
    height: 64px;
  }

  .lottery-title {
    font-size: 24px;
  }

  .note-row {
    overflow-x: hidden;
    flex-wrap: wrap;
    justify-content: flex-start; /* 左对齐 */
    width: 100%;
    padding: 4px 0;
    gap: 0;
  }

  .numbers-section {
    overflow-x: hidden;
    width: 100%;
    padding-bottom: 0;
  }

  .red-balls,
  .blue-balls {
    gap: 0;
    flex-wrap: wrap;
    justify-content: flex-start;
  }

  .ball {
    width: 24px !important;
    height: 24px !important;
    flex-shrink: 0;
  }

  .ball-text {
    font-size: 11px !important;
    line-height: 1;
  }

  .ball-spacer {
    width: 3px !important;
  }

  .ball-tag {
    top: 1px;
    right: 1px;
    font-size: 7px;
    padding: 0px 2px;
  }

  .note-separator {
    font-size: 14px;
    margin: 0 4px !important;
    flex-shrink: 0;
  }

  .spacer-w8 {
    width: 6px;
    flex-shrink: 0;
  }

  /* 多球行进一步缩小（复式/胆拖） */
  .note-row:has(.ball:nth-child(n+12)) .ball {
    width: 20px !important;
    height: 20px !important;
  }
  .note-row:has(.ball:nth-child(n+12)) .ball-text {
    font-size: 10px !important;
  }
  .note-row:has(.ball:nth-child(n+12)) .ball-spacer {
    width: 2px !important;
  }
  .note-row:has(.ball:nth-child(n+12)) .ball-tag {
    font-size: 6px;
    padding: 0px 1px;
  }

  .action-btn {
    height: 48px;
  }

  .action-icon {
    width: 18px;
    height: 24px;
    margin-right: 4px;
  }

  .action-text {
    font-size: 16px;
  }

  .action-buttons {
    max-width: 360px;
  }

  .action-btn--save {
    margin-right: 8px;
  }

  .action-btn--back {
    margin-left: 8px;
  }

}/* 小屏手机适配 (375px 以下) */
@media screen and (max-width: 375px) {

  .ball-spacer {
    width: 2px;
  }

  .result-title {
    font-size: 18px;
  }


}/* 中等手机适配 (376px - 480px) */
@media screen and (min-width: 376px) and (max-width: 480px) {

  .ball-spacer {
    width: 6px;
  }

}/* 平板适配 */
@media screen and (min-width: 768px) {

  .result-card {
    padding: 0;
  }

  .action-btn {
    height: 60px;
  }

  .action-icon {
    width: 24px;
    height: 30px;
  }

  .action-text {
    font-size: 18px;
  }

}/* 桌面端适配 */
@media screen and (min-width: 1024px) {

  .main-inner {
    padding: 12px 168px;
    max-width: 768px;
    gap: 8px;
  }

  .success-icon {
    width: 60px;
    height: 60px;
    margin-bottom: 8px;
  }

  .success-svg {
    width: 30px;
    height: 30px;
  }

  .success-text {
    font-size: 14px;
  }

  .result-card {
    padding: 20px;
  }

  .result-title {
    font-size: 20px;
  }

  .section-title {
    font-size: 16px;
  }

  .section-spacer {
    height: 10px;
  }

  .ball-spacer {
    width: 12px;
  }

  .number-section--mt {
    margin-top: 20px;
  }

  .meta-section {
    padding-top: 16px;
    margin-top: 16px;
  }

  .meta-icon {
    width: 16px;
    height: 22px;
  }

  .meta-text {
    font-size: 12px;
  }

  .meta-mode {
    font-size: 11px;
  }

  .action-buttons {
    max-width: 320px;
  }

  .action-btn {
    height: 48px;
  }

  .action-icon {
    width: 20px;
    height: 26px;
  }

  .action-text {
    font-size: 16px;
  }

  .bottom-spacer {
    height: 12px;
  }

  .result-footer {
    padding: 10px 0;
  }

  .footer-inner {
    padding: 0 32px;
    max-width: 1158px;
    margin: 0 auto;
    width: 100%;
    box-sizing: border-box;
    border-radius: 18px;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .footer-text {
    font-size: 12px;
  }


}

</style>
