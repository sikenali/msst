<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { RiCloseLine, RiFileCopyLine, RiDownload2Line, RiShareForwardFill, RiRefreshLine } from '@remixicon/vue'
import NumberBall from '@/components/NumberBall.vue'
import Toast, { showToast } from '@/components/Toast.vue'
import { generateSSQ, generateDLT, formatTime, getIssueNumber, currentIssuePrefix, currentIssueSuffix } from '@/composables/useLottery'
import {
  MODE_LABELS,
  calculateComboNotes,
  calculateTotalAmount,
  calculateCharityAmount,
  calculateNextDrawDate,
  generateTicketCode,
  formatTicketTime,
} from '@/composables/useResultMath'
import type { LotteryType, BetMode } from '@/composables/useResultMath'

interface Props {
  visible: boolean
  lotteryType: LotteryType
  notes: number
  mode: BetMode
  targetRedCount?: number
  targetBlueCount?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  regenerate: []
}>()

const resultCardRef = ref<HTMLElement | null>(null)
const numbers = ref<any[]>([])
const issueNumber = ref('')
const issuePrefix = ref('')
const issueSuffix = ref('')
const metaTime = ref('')
const drawDate = ref('')
const ticketCode = ref('')
const ticketTime = ref('')

const ssqLogo = '/ssq.png'
const dltLogo = '/dlt.png'
const sloganImg = '/msst.png'

const lotteryName = computed(() => props.lotteryType === 'ssq' ? '双色球' : '大乐透')

const betTypeText = computed(() => {
  if (props.mode === 'single') return '单式票'
  if (props.mode === 'multiple') return '复式票'
  if (props.mode === 'dantuo') return '胆拖票'
  return '单式票'
})

const betValueClass = computed(() => (props.lotteryType === 'dlt' ? 'bet-value--dlt' : ''))

const totalAmount = computed(() => calculateTotalAmount(numbers.value, props.lotteryType, props.mode))
const charityAmount = computed(() => calculateCharityAmount(numbers.value, props.lotteryType, props.mode))
const comboNotes = computed(() => calculateComboNotes(numbers.value, props.lotteryType, props.mode))

function generate() {
  if (props.lotteryType === 'ssq') {
    numbers.value = generateSSQ(props.notes, props.mode, props.targetRedCount, props.targetBlueCount)
  } else {
    numbers.value = generateDLT(props.notes, props.mode, props.targetRedCount, props.targetBlueCount)
  }

  issueNumber.value = getIssueNumber(props.lotteryType)
  issuePrefix.value = currentIssuePrefix.value
  issueSuffix.value = currentIssueSuffix.value
  metaTime.value = formatTime()
  drawDate.value = calculateNextDrawDate(props.lotteryType)
  ticketCode.value = generateTicketCode()
  ticketTime.value = formatTicketTime()
}

watch(() => props.visible, (v) => {
  if (v) generate()
}, { immediate: true })

function handleClose() {
  emit('close')
}

function handleOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) handleClose()
}

// 复制生成的号码到剪贴板
async function handleCopyNumbers() {
  if (!numbers.value || numbers.value.length === 0) {
    showToast('暂无号码可复制', 'error')
    return
  }

  const lines: string[] = []
  lines.push(`${props.lotteryType === 'ssq' ? '双色球' : '大乐透'} - 第${issueNumber.value}期`)
  lines.push('')

  numbers.value.forEach((note, index) => {
    if (props.lotteryType === 'ssq') {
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
  lines.push(`投注方式: ${MODE_LABELS[props.mode]}`)
  lines.push(`合计: ${totalAmount.value}元`)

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

// 分享：localStorage 存完整数据，URL 带短 shareId，指向 /result 落地页
async function handleShare() {
  const shareId = `msst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

  const shareData = {
    type: props.lotteryType,
    notes: props.notes,
    mode: props.mode,
    numbers: numbers.value,
    issueNumber: issueNumber.value,
    issuePrefix: issuePrefix.value,
    issueSuffix: issueSuffix.value,
    metaTime: metaTime.value,
    ticketCode: ticketCode.value,
    drawDate: drawDate.value,
    ticketTime: ticketTime.value,
    time: Date.now(),
  }

  try {
    localStorage.setItem(shareId, JSON.stringify(shareData))
  } catch {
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

// 保存票面为图片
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
        // 修复渐变文字导出：html2canvas 不支持 background-clip: text
        const isSsq = props.lotteryType === 'ssq'
        const ssqSelectors = ['.rc-lottery-title', '.rc-issue-value', '.rc-bet-value', '.rc-amount-text', '.rc-charity-amount']
        const dltSelectors = ['.rc-lottery-title--dlt', '.rc-issue-value--dlt', '.rc-bet-value--dlt', '.rc-amount-text--dlt']
        const ssqColor = '#DC2626'
        const dltColor = '#0E7451'

        ssqSelectors.forEach(sel => {
          if (!isSsq) return
          clonedDoc.querySelectorAll(sel).forEach(el => {
            const htmlEl = el as HTMLElement
            htmlEl.style.background = 'none'
            htmlEl.style.webkitBackgroundClip = 'border-box'
            htmlEl.style.backgroundClip = 'border-box'
            htmlEl.style.webkitTextFillColor = ssqColor
            htmlEl.style.color = ssqColor
          })
        })

        dltSelectors.forEach(sel => {
          if (isSsq) return
          clonedDoc.querySelectorAll(sel).forEach(el => {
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
  } catch {
    showToast('保存图片失败，请长按截图', 'error')
  }
}

function handleRegenerate() {
  emit('regenerate')
}
</script>

<template>
  <Transition name="rc-modal">
    <div v-if="visible" class="rc-overlay" @click="handleOverlayClick" role="dialog" aria-modal="true" aria-label="生成结果">
      <div class="rc-content" :class="{ 'rc-content--dlt': lotteryType === 'dlt' }" @click.stop>
        <div class="rc-header">
          <h3 class="rc-title">生成结果 · {{ lotteryName }}</h3>
          <button class="rc-close" @click="handleClose" aria-label="关闭">
            <RiCloseLine class="rc-close-icon" />
          </button>
        </div>
        <div class="rc-divider"></div>

        <div class="rc-body">
          <!-- 票面 -->
          <div class="rc-ticket" ref="resultCardRef">
            <div class="ticket-container">
              <!-- 顶部品牌区 -->
              <div class="brand-header">
                <div class="ticket-logo-area">
                  <img :src="lotteryType === 'ssq' ? ssqLogo : dltLogo" alt="彩票Logo" class="logo-img" crossorigin="anonymous" />
                </div>
                <div class="title-area">
                  <h3 class="rc-lottery-title" :class="lotteryType === 'dlt' ? 'rc-lottery-title--dlt' : ''">{{ lotteryType === 'ssq' ? '中国福利彩票' : '中国体育彩票' }}</h3>
                </div>
                <div class="slogan-area">
                  <img :src="sloganImg" alt="宣传标语" class="slogan-img" />
                </div>
              </div>

              <div class="spacer-h16"></div>
              <div class="divider"></div>
              <div class="spacer-h12"></div>

              <!-- 期次开奖信息区 -->
              <div class="issue-section">
                <div class="issue-row">
                  <div class="issue-info">
                    <span class="issue-num">第 <span class="rc-issue-value" :class="{ 'rc-issue-value--dlt': lotteryType === 'dlt' }">{{ issueNumber }}</span> 期</span>
                  </div>
                  <div class="date-info">
                    <span class="date-text"><span class="date-label">开奖时间：</span><span class="date-value">{{ drawDate }}</span></span>
                  </div>
                </div>
                <div class="spacer-h8"></div>
                <div class="code-row">
                  <span class="code-text">{{ ticketCode }}</span>
                </div>
              </div>

              <div class="spacer-h16"></div>
              <div class="divider"></div>
              <div class="spacer-h12"></div>

              <!-- 投注信息区 -->
              <div class="betting-section">
                <div class="bet-row">
                  <div class="bet-type-group">
                    <span class="bet-label">投注类型：</span>
                    <span class="bet-mode-icon" v-if="mode === 'single'">✓</span>
                    <span class="bet-mode-icon" v-else-if="mode === 'multiple'">⚡</span>
                    <span class="bet-mode-icon" v-else>🎯</span>
                    <span class="rc-bet-value" :class="betValueClass">{{ betTypeText }}</span>
                  </div>
                  <div class="multiplier-group">
                    <span class="bet-label">倍数：</span>
                    <span class="rc-bet-value" :class="betValueClass">1 倍</span>
                  </div>
                </div>
                <div class="bet-row bet-combo-row" v-if="mode !== 'single'">
                  <span class="bet-label">
                    <template v-if="mode === 'dantuo'">胆拖组数：</template>
                    <template v-else>组合注数：</template>
                  </span>
                  <span class="bet-combo-count">{{ notes }} 组</span>
                  <template v-if="mode === 'dantuo'">
                    <span class="bet-label bet-combo-separator">组合注数：</span>
                    <span class="bet-combo-count bet-combo-total">{{ comboNotes }} 注</span>
                  </template>
                </div>
                <div class="spacer-h8"></div>
                <div class="amount-row">
                  <span class="rc-amount-text" :class="lotteryType === 'dlt' ? 'rc-amount-text--dlt' : ''">合计 {{ totalAmount }} 元</span>
                </div>
              </div>

              <div class="spacer-h16"></div>
              <div class="divider"></div>
              <div class="spacer-h12"></div>

              <!-- 号码展示区 -->
              <div class="numbers-section">
                <div v-for="(note, index) in numbers" :key="index" class="note-row">
                  <template v-if="lotteryType === 'ssq'">
                    <NumberBall v-for="(num, i) in note.red" :key="`r-${i}`" :number="String(num).padStart(2, '0')" color="red" size="small" />
                    <span class="note-separator">+</span>
                    <NumberBall v-for="(num, i) in note.blue" :key="`b-${i}`" :number="String(num).padStart(2, '0')" color="blue" size="small" />
                  </template>
                  <template v-else>
                    <NumberBall v-for="(num, i) in note.front" :key="`f-${i}`" :number="String(num).padStart(2, '0')" color="red" size="small" />
                    <span class="note-separator">+</span>
                    <NumberBall v-for="(num, i) in note.back" :key="`bk-${i}`" :number="String(num).padStart(2, '0')" color="blue" size="small" />
                  </template>
                </div>
              </div>

              <div class="spacer-h24"></div>
              <div class="divider"></div>
              <div class="spacer-h12"></div>

              <!-- 公益销售信息区 -->
              <div class="public-info">
                <div class="charity-row">
                  <span class="rc-charity-text" :class="lotteryType === 'dlt' ? 'rc-charity-text--dlt' : ''">
                    <span class="charity-label">感谢您为社会公益事业贡献</span>
                    <span class="rc-charity-amount">{{ charityAmount }} 元</span>
                  </span>
                </div>
                <div class="spacer-h8"></div>
                <div class="time-row">
                  <span class="time-text">出票时间：{{ ticketTime }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 操作区 -->
        <div class="rc-actions">
          <button class="rc-btn rc-btn--copy" @click="handleCopyNumbers">
            <RiFileCopyLine class="rc-btn-icon" /><span>复制</span>
          </button>
          <button class="rc-btn rc-btn--save" @click="handleSaveImage">
            <RiDownload2Line class="rc-btn-icon" /><span>保存</span>
          </button>
          <button class="rc-btn rc-btn--share" @click="handleShare">
            <RiShareForwardFill class="rc-btn-icon" /><span>分享</span>
          </button>
          <button class="rc-btn rc-btn--regen" @click="handleRegenerate">
            <RiRefreshLine class="rc-btn-icon" /><span>换一批</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>

  <Toast />
</template>

<style scoped>
/* 弹框骨架 —— 复用 FilterModal 的弹框语言 */
.rc-modal-enter-active { transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); }
.rc-modal-leave-active { transition: opacity 0.25s cubic-bezier(0.4, 0, 1, 1); }
.rc-modal-enter-active .rc-content { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1); }
.rc-modal-leave-active .rc-content { transition: transform 0.25s cubic-bezier(0.4, 0, 1, 1), opacity 0.25s cubic-bezier(0.4, 0, 1, 1); }
.rc-modal-enter-from, .rc-modal-leave-to { opacity: 0; }
.rc-modal-enter-from .rc-content { transform: scale(0.88) translateY(30px); opacity: 0; }
.rc-modal-enter-to .rc-content { transform: scale(1) translateY(0); opacity: 1; }
.rc-modal-leave-to .rc-content { transform: scale(0.92) translateY(15px); opacity: 0; }

.rc-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
  padding: 24px;
}

.rc-content {
  width: 560px;
  max-width: 100%;
  max-height: 86vh;
  overflow: hidden;
  border-radius: 18px;
  background: rgba(255, 251, 235, 0.82);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.08), 0 8px 16px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
}

.rc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 0 16px;
}

.rc-title {
  font-size: 16px;
  font-weight: 700;
  color: #92400E;
  font-family: 'SourceHanSans-Bold';
  margin: 0;
}

.rc-close {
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
}

.rc-close:hover { background: rgba(0, 0, 0, 0.05); }

.rc-close-icon { width: 18px; height: 18px; color: #92400E; }

.rc-divider {
  margin: 10px 16px 0 16px;
  height: 1px;
  background: rgba(253, 230, 138, 0.6);
}

.rc-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px 16px 16px;
}

/* 票面 —— 复用 ResultPage 的票面视觉 */
.rc-ticket {
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(14px) saturate(180%);
  -webkit-backdrop-filter: blur(14px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
  overflow: hidden;
}

.ticket-container {
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

/* 顶部品牌区 */
.brand-header {
  width: 100%;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ticket-logo-area { width: 52px; height: 52px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.logo-img { width: 100%; height: 100%; object-fit: contain; }
.title-area { flex: 1; display: flex; align-items: center; justify-content: center; }

.rc-lottery-title {
  font-size: 24px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: 'SourceHanSans-Black';
  line-height: 1.2;
  margin: 0;
}

.rc-lottery-title--dlt {
  background: linear-gradient(90deg, rgba(59, 130, 246, 1) 0%, rgba(99, 102, 241, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.slogan-area { width: 48px; height: 48px; flex-shrink: 0; }
.slogan-img { width: 100%; height: 100%; object-fit: contain; }

/* 分隔线和间距 */
.divider { width: 100%; height: 1px; background: #D1D5DB; }
.spacer-h4 { height: 4px; width: 100%; }
.spacer-h8 { height: 8px; width: 100%; }
.spacer-h12 { height: 12px; width: 100%; }
.spacer-h16 { height: 16px; width: 100%; }
.spacer-h24 { height: 24px; width: 100%; }

/* 期次开奖信息区 */
.issue-section { width: 100%; }
.issue-row { display: flex; align-items: center; justify-content: space-between; }
.issue-num { font-size: 14px; font-weight: 500; color: #1F2937; font-family: 'SourceHanSans-Medium'; }

.rc-issue-value {
  font-size: 16px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: 'SourceHanSans-Black';
}

.rc-issue-value--dlt {
  background: linear-gradient(90deg, rgba(59, 130, 246, 1) 0%, rgba(99, 102, 241, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.date-text { font-size: 12px; color: #4B5563; font-family: 'SourceHanSans-Regular'; display: flex; align-items: center; gap: 4px; }
.date-label { font-weight: 500; color: #6B7280; }
.date-value { font-weight: 700; color: #1F2937; font-family: 'SourceHanSans-Bold'; }
.code-text { font-size: 12px; color: #6B7280; font-family: 'SourceHanSans-Regular'; }

/* 投注信息区 */
.betting-section { width: 100%; }
.bet-row { display: flex; align-items: center; justify-content: space-between; }
.bet-type-group, .multiplier-group { display: flex; align-items: center; }
.bet-label { font-size: 14px; font-weight: 500; color: #1F2937; font-family: 'SourceHanSans-Medium'; }

.rc-bet-value {
  font-size: 14px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: 'SourceHanSans-Black';
}

.rc-bet-value--dlt {
  background: linear-gradient(90deg, rgba(59, 130, 246, 1) 0%, rgba(99, 102, 241, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.bet-mode-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  font-size: 12px;
  margin-right: 4px;
  border-radius: 50%;
  background: #10B981;
  color: #FFFFFF;
  font-weight: 700;
}

.bet-type-group:has(.bet-mode-icon:nth-child(2)) .bet-mode-icon { background: #F59E0B; }
.bet-type-group:has(.bet-mode-icon:nth-child(3)) .bet-mode-icon { background: #EF4444; }

.bet-combo-row { margin-top: 4px; flex-wrap: wrap; gap: 4px 8px; }
.bet-combo-count { font-size: 14px; font-weight: 700; color: #D97706; font-family: 'SourceHanSans-Bold'; }
.bet-combo-total { color: #DC2626; }
.bet-combo-separator { margin-left: 8px; }

.rc-amount-text {
  font-size: 16px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: 'SourceHanSans-Black';
}

.rc-amount-text--dlt {
  background: linear-gradient(90deg, rgba(59, 130, 246, 1) 0%, rgba(99, 102, 241, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

/* 号码展示区 */
.numbers-section { width: 100%; display: flex; flex-direction: column; gap: 8px; }
.note-row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.note-separator { font-size: 16px; font-weight: 700; color: #6B7280; margin: 0 2px; }

/* 公益销售信息区 */
.public-info { width: 100%; }
.charity-row { display: flex; align-items: center; }
.rc-charity-text {
  font-size: 14px;
  font-weight: 500;
  background: linear-gradient(90deg, rgba(239, 68, 68, 1) 0%, rgba(245, 158, 11, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: 'SourceHanSans-Medium';
}

.rc-charity-text--dlt {
  background: linear-gradient(90deg, rgba(59, 130, 246, 1) 0%, rgba(99, 102, 241, 1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.charity-label { font-weight: 500; }
.rc-charity-amount { font-weight: 900; font-family: 'SourceHanSans-Black'; }
.time-text { font-size: 12px; color: #6B7280; font-family: 'SourceHanSans-Regular'; }

/* 操作区 */
.rc-actions {
  display: flex;
  gap: 8px;
  padding: 12px 16px 16px 16px;
}

.rc-btn {
  flex: 1;
  height: 38px;
  border-radius: 8px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  font-family: 'SourceHanSans-SemiBold';
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.rc-btn:active { transform: scale(0.96); }
.rc-btn-icon { width: 15px; height: 15px; }

.rc-btn--copy { background: #F3F4F6; color: #6B7280; }
.rc-btn--copy:hover { background: #E5E7EB; }

.rc-btn--save { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); color: #FFF; box-shadow: 0 4px 12px rgba(217, 119, 6, 0.25); }
.rc-btn--save:hover { filter: brightness(1.05); }

.rc-btn--share { background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%); color: #FFF; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25); }
.rc-btn--share:hover { filter: brightness(1.05); }

.rc-btn--regen { background: linear-gradient(135deg, #10B981 0%, #059669 100%); color: #FFF; box-shadow: 0 4px 12px rgba(5, 150, 105, 0.25); }
.rc-btn--regen:hover { filter: brightness(1.05); }

@media screen and (max-width: 480px) {
  .rc-overlay { padding: 12px; }
  .rc-content { max-height: 90vh; }
  .rc-actions { flex-wrap: wrap; }
  .rc-btn { min-width: 40%; }
}
</style>
