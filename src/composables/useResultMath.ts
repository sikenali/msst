// 结果票面共享的纯计算函数（ResultPage 与 ResultCard 弹框共用，避免重复）
// 仅包含无副作用计算，不依赖组件状态

export type LotteryType = 'ssq' | 'dlt'
export type BetMode = 'single' | 'multiple' | 'dantuo'

export const MODE_LABELS: Record<BetMode, string> = {
  single: '单式',
  multiple: '复式',
  dantuo: '胆拖',
}

// 计算组合数 C(n, k)
export function combination(n: number, k: number): number {
  if (k > n) return 0
  if (k === 0 || k === n) return 1
  if (k > n / 2) k = n - k

  let result = 1
  for (let i = 0; i < k; i++) {
    result = result * (n - i) / (i + 1)
  }
  return Math.round(result)
}

// 根据彩种动态计算组合注数（复式/胆拖）
export function calculateComboNotes(
  numbers: any[],
  lotteryType: LotteryType,
  mode: BetMode,
): number {
  if (mode === 'single') return numbers.length

  let total = 0
  for (const note of numbers) {
    if (lotteryType === 'ssq') {
      if (note.type === 'dantuo' && note.redBanker && note.redDrag) {
        const bankerCount = note.redBanker.length
        const dragCount = note.redDrag.length
        const needCount = 6 - bankerCount
        if (needCount > 0 && dragCount >= needCount) {
          total += combination(dragCount, needCount) * (note.blue ? note.blue.length : 1)
        } else {
          total += 1
        }
      } else if (note.red && note.red.length > 6) {
        total += combination(note.red.length, 6) * (note.blue ? note.blue.length : 1)
      } else {
        total += 1
      }
    } else {
      if (note.type === 'dantuo' && note.frontBanker && note.frontDrag) {
        const bankerCount = note.frontBanker.length
        const dragCount = note.frontDrag.length
        const needCount = 5 - bankerCount
        if (needCount > 0 && dragCount >= needCount) {
          total += combination(dragCount, needCount) * (note.back ? note.back.length : 1)
        } else {
          total += 1
        }
      } else if (note.front && note.front.length > 5) {
        total += combination(note.front.length, 5) * (note.back ? note.back.length : 1)
      } else {
        total += 1
      }
    }
  }
  return total || numbers.length
}

// 计算总金额（每注 2 元）
export function calculateTotalAmount(
  numbers: any[],
  lotteryType: LotteryType,
  mode: BetMode,
): number {
  return calculateComboNotes(numbers, lotteryType, mode) * 2
}

// 计算公益金额（官方规则：公益金提取比例 36%，每注 2 元）
export function calculateCharityAmount(
  numbers: any[],
  lotteryType: LotteryType,
  mode: BetMode,
): string {
  const actualNotes = mode === 'single' ? numbers.length : calculateComboNotes(numbers, lotteryType, mode)
  return (actualNotes * 2 * 0.36).toFixed(2)
}

// 计算下一期开奖日期
export function calculateNextDrawDate(type: LotteryType): string {
  const now = new Date()
  const currentDay = now.getDay() // 0=周日, 1=周一, ..., 6=周六
  const currentHour = now.getHours()

  // 开奖日：双色球(0,2,4=周日,周二,周四), 大乐透(1,3,6=周一,周三,周六)
  const drawDays = type === 'ssq' ? [0, 2, 4] : [1, 3, 6]

  let daysUntilDraw = 7
  for (const drawDay of drawDays) {
    let diff = (drawDay - currentDay + 7) % 7
    if (diff === 0 && currentHour >= 21) {
      // 今天就是开奖日且已过21点，找下一个
      diff = 7
    }
    if (diff < daysUntilDraw) {
      daysUntilDraw = diff
    }
  }

  const nextDraw = new Date(now)
  nextDraw.setDate(now.getDate() + daysUntilDraw)

  const year = nextDraw.getFullYear()
  const month = String(nextDraw.getMonth() + 1).padStart(2, '0')
  const day = String(nextDraw.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// 生成防伪随机票号
export function generateTicketCode(): string {
  const numPart = () => String(Math.floor(Math.random() * 1000000)).padStart(6, '0')
  const nums = `${numPart()}-${numPart()}-${numPart()}-${numPart()}`

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789+/'
  let suffix = ''
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length))
  }

  return `票号：${nums} ${suffix}`
}

// 格式化出票时间（当前系统时间）
export function formatTicketTime(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  const seconds = String(now.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}
