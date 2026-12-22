import { ref } from 'vue'
import { generateBaguaNumbers } from './useBagua'
import { generateEnhancedNumbers } from './useFortune'
import {
  ssqBlueNumbers,
  ssqRedNumbers,
  ssqBirthday,
  ssqConstellation,
  ssqLuckyNumbers,
  ssqShengchen,
  dltBlueNumbers,
  dltRedNumbers,
  dltBirthday,
  dltConstellation,
  dltLuckyNumbers,
  dltShengchen,
} from './useUserSelections'
import { useWuxingQilie, brokenRowEnabled, brokenColumnEnabled } from './useWuxingQilie'
import { useKillRules } from './useKillRules'
import { computeKilledSet, hasActiveKillRules, killRuleNames, selectRuleNames, boldRuleNames, filterNames, matrixRuleName } from './useRuleEngine'
import { RuleEngine } from '@/rules/engine'
import { MAX_NOTES, countNotes } from '@/rules/combinatorics'
import { allSelectRules } from '@/rules/select/index'
import { allBoldRules, runAllBoldRules, crossValidateBold } from '@/rules/bold/index'
import { allFilters, validateCombination } from '@/rules/filters/index'
import { allMatrixRules } from '@/rules/matrix/index'
import { getHistoryDraws, getFullHistory } from './useHistoryData'
import { getMethodModule } from '@/rules/methodPanel'
import { activeMethodId } from './useMethodPanel'
import { showToast } from '@/components/toast'

// 当前彩种类型（需要外部设置）
let currentLotteryType: 'ssq' | 'dlt' = 'ssq'

export function setCurrentLotteryType(type: 'ssq' | 'dlt') {
  currentLotteryType = type
}

// 引擎组合层输出的注数/超限标记（由 generateSSQ/generateDLT 生成时写入，供 UI 实时展示）
export const engineNoteCount = ref(0)
export const engineOverLimit = ref(false)

// 依据生成的「代表性」单注（复式/胆拖）计算展示用组合注数。
// 复式注数 = C(前区,标准前区数) × 后区数；胆拖注数 = C(拖码,标准前区数-胆码数) × 后区数。
// 以 results[0] 作为用户本次选号的代表（复式票只含一个选择），单式展示走 notes 不在此列。
function computeNoteCountFromNote(note: SSQResult | DLTResult, type: 'ssq' | 'dlt'): number {
  if (!note) return 0
  let count = 0
  if (note.type === 'multiple') {
    const front = (note as SSQResult).red ?? (note as DLTResult).front ?? []
    const back = (note as SSQResult).blue ?? (note as DLTResult).back ?? []
    count = countNotes({ mode: 'multiple', front, back }, type)
  } else if (note.type === 'dantuo') {
    const drag = (note as SSQResult).redDrag ?? (note as DLTResult).frontDrag ?? []
    const banker = (note as SSQResult).redBanker ?? (note as DLTResult).frontBanker ?? []
    const back = (note as SSQResult).blue ?? (note as DLTResult).back ?? []
    count = countNotes({ mode: 'dantuo', front: drag, banker, back }, type)
  } else {
    // single：展示由调用方走 notes，不计入
    return 0
  }
  // 无效组合（如选号不足标准数）按 1 注兜底，避免展示 0 注
  return count > 0 ? count : 1
}

// 以生成的「代表性」单注（results[0]）刷新展示用注数/超限标记。
// generateSSQ/generateDLT 与 ResultPage 的分享/旧URL路径（不经过生成器）共用此真源。
export function applyDisplayNoteCount(numbers: Array<SSQResult | DLTResult>, type: 'ssq' | 'dlt') {
  engineNoteCount.value = computeNoteCountFromNote(numbers[0], type)
  engineOverLimit.value = engineNoteCount.value > MAX_NOTES
}

function getUserBlueNumbers() {
  return currentLotteryType === 'ssq' ? ssqBlueNumbers : dltBlueNumbers
}

function getUserRedNumbers() {
  return currentLotteryType === 'ssq' ? ssqRedNumbers : dltRedNumbers
}

function getUserBirthday() {
  return currentLotteryType === 'ssq' ? ssqBirthday : dltBirthday
}

function getUserConstellation() {
  return currentLotteryType === 'ssq' ? ssqConstellation : dltConstellation
}

function getUserLuckyNumbers() {
  return currentLotteryType === 'ssq' ? ssqLuckyNumbers : dltLuckyNumbers
}

function getUserShengchen() {
  return currentLotteryType === 'ssq' ? ssqShengchen : dltShengchen
}

// 获取生辰幸运数字
const getUserShengchenLuckyNumbers = (): number[] => {
  const shengchen = getUserShengchen().value
  if (!shengchen?.luckyNums) return []
  return shengchen.luckyNums
}

export interface SSQResult {
  type: 'single' | 'multiple' | 'dantuo'
  red: number[]
  blue: number[]
  redBanker?: number[]
  redDrag?: number[]
}

export interface DLTResult {
  type: 'single' | 'multiple' | 'dantuo'
  front: number[]
  back: number[]
  frontBanker?: number[]
  frontDrag?: number[]
}

export interface LotteryMeta {
  type: 'ssq' | 'dlt'
  notes: number
  mode: 'single' | 'multiple' | 'dantuo'
  time: string
}

// 辅助函数：从指定范围内随机获取不重复的排序数字 (使用增强算法)
const getEnhancedNums = (min: number, max: number, count: number): number[] => {
  return generateEnhancedNumbers(min, max, count)
}

// 辅助函数：从池中随机获取数字
const getRandomNumsFromPool = (pool: number[], count: number): number[] => {
  const res: number[] = []
  const p = [...pool]
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * p.length)
    res.push(p[idx])
    p.splice(idx, 1)
  }
  return res.sort((a, b) => a - b)
}

// 辅助函数：加权池生成逻辑
// 将多个来源的数字合并，根据出现次数分配权重，用于优先推荐
const getWeightedPool = (sources: number[][], range: [number, number]): Map<number, number> => {
  const [min, max] = range
  const weightMap = new Map<number, number>()

  // 统计每个号码在不同来源中出现的次数，作为权重
  for (const arr of sources) {
    for (const n of arr) {
      if (n >= min && n <= max) {
        weightMap.set(n, (weightMap.get(n) || 0) + 1)
      }
    }
  }

  return weightMap
}

// 根据权重从池中选取号码
const selectFromWeightedPool = (
  weightMap: Map<number, number>,
  exclude: number[],
  count: number
): number[] => {
  if (count <= 0) return []

  // 过滤已排除的号码，并按权重排序
  const candidates = Array.from(weightMap.entries())
    .filter(([num]) => !exclude.includes(num))
    .sort((a, b) => b[1] - a[1]) // 按权重降序

  const selected: number[] = []

  // 优先选择权重大于1的号码（多个来源共同推荐的号码）
  for (const [num, weight] of candidates) {
    if (selected.length >= count) break
    if (weight > 1) {
      selected.push(num)
    }
  }

  // 如果还有剩余名额，从权重为1的号码中随机选择
  if (selected.length < count) {
    const singleWeightCandidates = candidates
      .filter(([num]) => !selected.includes(num) && weightMap.get(num) === 1)
      .map(([num]) => num)

    const remaining = count - selected.length
    const shuffled = [...singleWeightCandidates].sort(() => Math.random() - 0.5)
    selected.push(...shuffled.slice(0, remaining))
  }

  return selected.sort((a, b) => a - b)
}

/** 当前激活的面板方法推导出的注入层（选号/杀号候选，纯推导，不含随机）。 */
export interface MethodPanelSource {
  candidates?: number[]
  killed?: Set<number>
  blueCandidates?: number[]
  blueKilled?: Set<number>
  notApplicable?: boolean
  note?: string
}

/**
 * 取当前激活方法对指定彩种的推导结果。
 * - 未激活 / 方法不存在 → null（不注入任何东西）
 * - 方法不适用当前彩种 → { notApplicable: true }，生成时 toast 并回退默认/现有规则
 * - history 缺省用未裁剪全量历史（方法 9 等需要 ≥40 期；展示层仍用 getHistoryDraws 的 30 期上限）
 */
export function getMethodPanelSource(type: 'ssq' | 'dlt', history?: number[][]): MethodPanelSource | null {
  if (!activeMethodId.value) return null
  const mod = getMethodModule(activeMethodId.value)
  if (!mod) return null
  if (!mod.appliesTo.includes(type)) return { notApplicable: true, note: '当前彩种不适用' }
  const h = history ?? getFullHistory(type)
  const r = mod.apply(h, type)
  return {
    candidates: r.candidates,
    killed: r.killed,
    blueCandidates: r.blueCandidates,
    blueKilled: r.blueKilled,
    note: r.note,
  }
}

/**
 * 面板方法主区候选优先注入：仅主区（33/35）生效，按顺序去重补入，最多补到 target。
 * 设计 line 80：现有杀号规则仍作为一致性过滤保留 → 候选若在 killed 中则跳过。
 */
function injectPanelMainCandidates(
  unique: Set<number>,
  panelSource: MethodPanelSource | null | undefined,
  range: number,
  target: number,
  killed: Set<number>
): void {
  if (range !== 33 && range !== 35) return
  const candidates = panelSource?.candidates
  if (!candidates || candidates.length === 0) return
  for (const n of candidates) {
    if (unique.size >= target) break
    if (n >= 1 && n <= range && !unique.has(n) && !killed.has(n)) unique.add(n)
  }
}

/**
 * 面板蓝/后区候选优先：放入固定号后按顺序补入面板候选（去重、限区间），返回已选号。
 * 无面板蓝/后区候选时返回 null，交由既有路径处理；返回长度不足 count 表示候选不够，需回落补齐。
 */
function pickFromPanelBlue(
  panelSource: MethodPanelSource | null | undefined,
  fixed: number[],
  count: number,
  range: number
): number[] | null {
  const candidates = panelSource?.blueCandidates
  if (!candidates || candidates.length === 0) return null
  const picked = new Set<number>(fixed)
  for (const n of candidates) {
    if (picked.size >= count) break
    if (n >= 1 && n <= range) picked.add(n)
  }
  return Array.from(picked).slice(0, count).sort((a, b) => a - b)
}

/** 从整个区间随机补齐到 count（用于面板蓝/后区候选不足且五行七列开启时）。 */
function fillRemainingFromRange(picked: Set<number>, count: number, range: number): number[] {
  const pool = Array.from({ length: range }, (_, i) => i + 1).filter(n => !picked.has(n))
  getRandomNumsFromPool(pool, count - picked.size).forEach(n => picked.add(n))
  return Array.from(picked).sort((a, b) => a - b)
}

/**
 * 汇总杀号集合。
 * 面板方法杀号只并入对应区域：主区（33/35）并入 killed，蓝/后区（16/12）并入 blueKilled，
 * 二者绝不交叉（面板 killed 不会漏到蓝球/后区，blueKilled 也不会漏到主区）。
 * panelSource 缺省时按当前彩种即时计算，传入已算好的结果可避免重复推导。
 */
export function getKilledSet(range: number, panelSource?: MethodPanelSource | null): Set<number> {
  const killed = new Set<number>()
  const panel = panelSource === undefined ? getMethodPanelSource(currentLotteryType) : panelSource

  const panelKilled = range === 33 || range === 35 ? panel?.killed : panel?.blueKilled
  if (panelKilled) {
    for (const n of panelKilled) killed.add(n)
  }

  const historyDraws = getHistoryDraws(currentLotteryType)
  if (historyDraws.length === 0) return killed
  const allNums = Array.from({ length: range }, (_, i) => i + 1)

  // 应用引擎杀号规则 (来自 new KillRulesModal)
  if (hasActiveKillRules()) {
    const engineKilled = computeKilledSet(historyDraws, range, currentLotteryType)
    for (const n of engineKilled) killed.add(n)
  } else {
    // 兼容旧版 useKillRules
    const { applyKillRules } = useKillRules()
    const survivedFromKillRules = applyKillRules([...allNums], historyDraws, range)
    const survivedSet = new Set(survivedFromKillRules)
    for (const n of allNums) {
      if (!survivedSet.has(n)) killed.add(n)
    }
  }

  if (brokenRowEnabled.value || brokenColumnEnabled.value) {
    const { analyzeAndKill } = useWuxingQilie()
    const survivors = analyzeAndKill(historyDraws, range)
    const survivorSet = new Set(survivors)
    for (const n of allNums) {
      if (!survivorSet.has(n)) killed.add(n)
    }
  }

  return killed
}

function getEngineEnrichedData(type: 'ssq' | 'dlt', mode: 'single' | 'multiple' | 'dantuo' = 'single') {
  const history = getHistoryDraws(type)
  const range = type === 'ssq' ? 33 : 35
  const pickCount = type === 'ssq' ? 6 : 5

  const engine = new RuleEngine({
    type,
    mode,
    maxNotes: MAX_NOTES,
    enabledKillRuleNames: killRuleNames.value.length > 0 ? killRuleNames.value : undefined,
    enabledSelectRuleNames: selectRuleNames.value.length > 0 ? selectRuleNames.value : undefined,
    enabledBoldRuleNames: boldRuleNames.value.length > 0 ? boldRuleNames.value : undefined,
    enabledFilterNames: filterNames.value.length > 0 ? filterNames.value : undefined,
    enabledMatrixRuleNames: matrixRuleName.value ? [matrixRuleName.value] : undefined,
  })

  const result = engine.execute(history, 1)

  return {
    engine,
    result,
    hasSelect: selectRuleNames.value.length > 0,
    hasBold: boldRuleNames.value.length > 0,
    hasFilter: filterNames.value.length > 0,
    hasMatrix: !!matrixRuleName.value,
    candidates: selectRuleNames.value.length > 0
      ? result.candidates
      : Array.from({ length: range }, (_, i) => i + 1).filter(n => !result.killed.has(n)),
    boldCross: boldRuleNames.value.length > 0 ? result.boldCross : [],
    pickCount,
    range,
  }
}

/**
 * 获取生日幸运数字 (简易算法)
 */
const getBirthdayLuckyNumbers = (): number[] => {
  const { year, month, day } = getUserBirthday().value || {}
  if (!year || !month || !day) return []

  // 简单的数字拆解和相加
  const nums = new Set<number>()
  const str = `${year}${month}${day}`
  for (let i = 0; i < str.length; i++) {
    const d = parseInt(str[i], 10)
    if (d > 0) nums.add(d)
  }
  
  // 组合数
  nums.add((month + day) % 35 || 35)
  nums.add((year % 100 + month) % 35 || 35)
  
  return Array.from(nums)
}

/**
 * 获取星座幸运数字 (映射表)
 */
const getConstellationLuckyNumbers = (): number[] => {
  const map: Record<string, number[]> = {
    '白羊座': [1, 9, 18, 24], '金牛座': [4, 6, 12, 20], '双子座': [3, 7, 15, 22],
    '巨蟹座': [2, 8, 11, 26], '狮子座': [5, 10, 19, 30], '处女座': [6, 14, 25, 32],
    '天秤座': [1, 13, 17, 28], '天蝎座': [3, 8, 27, 33], '射手座': [9, 16, 21, 34],
    '摩羯座': [5, 12, 18, 35], '水瓶座': [2, 7, 23, 29], '双鱼座': [4, 11, 14, 31]
  }
  return map[getUserConstellation().value] || []
}

/**
 * 获取所有法号/道号相关的加权池
 * 包含：生日、星座、幸运数、生辰
 */
const getDivineNumberPools = (maxRange: number, isRed: boolean = true) => {
  const birthNums = getBirthdayLuckyNumbers().filter(n => n <= maxRange)
  const constNums = getConstellationLuckyNumbers().filter(n => n <= maxRange)
  const luckyNums = getUserLuckyNumbers().value.filter(n => n <= maxRange)
  const shengchenNums = getUserShengchenLuckyNumbers().filter(n => n <= maxRange)

  // 热号权重 +3，温号权重 +2，冷号权重 +1（已移除热温冷号逻辑）
  const weightMap = new Map<number, number>()
  const sources = [
    { nums: birthNums, weight: 1 },
    { nums: constNums, weight: 1 },
    { nums: luckyNums, weight: 1 },
    { nums: shengchenNums, weight: 1 },
  ]

  for (const { nums, weight } of sources) {
    for (const n of nums) {
      if (n >= 1 && n <= maxRange) {
        weightMap.set(n, (weightMap.get(n) || 0) + weight)
      }
    }
  }

  return weightMap
}

/**
 * 生成双色球号码 (融合所有"法号"数据)
 * 根据用户选择的红球/蓝球数量自动判断模式
 */
/**
 * 双色球规则判断与目标数量计算
 * 根据用户固定号码和外部传入的目标数量自动判断模式
 */
function resolveSSQTargets(
  fixedRedLen: number,
  fixedBlueLen: number,
  mode: 'single' | 'multiple' | 'dantuo',
  externalRedCount?: number,
  externalBlueCount?: number
): {
  finalMode: 'single' | 'multiple' | 'dantuo'
  targetRedCount: number
  targetBlueCount: number
  useFixedRed: boolean
  useFixedBlue: boolean
} {
  let finalMode = mode
  let useFixedRed = fixedRedLen > 0
  let useFixedBlue = fixedBlueLen > 0

  // 有外部传入目标数量时，优先使用外部值
  if (externalRedCount !== undefined || externalBlueCount !== undefined) {
    const redTarget = externalRedCount ?? (fixedRedLen > 0 ? Math.max(6, fixedRedLen) : 6)
    const blueTarget = externalBlueCount ?? (fixedBlueLen > 0 ? Math.max(1, fixedBlueLen) : 1)

    if (redTarget > 6 || blueTarget > 1) {
      return { finalMode: 'multiple', targetRedCount: redTarget, targetBlueCount: blueTarget, useFixedRed: fixedRedLen > 0, useFixedBlue: fixedBlueLen > 0 }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetRedCount: 6, targetBlueCount: 1, useFixedRed: fixedRedLen > 0, useFixedBlue: fixedBlueLen > 0 }
    }
    return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: fixedRedLen > 0, useFixedBlue: fixedBlueLen > 0 }
  }

  // ====== 原有规则判断（向后兼容） ======
  if (fixedRedLen === 0 && fixedBlueLen === 0) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetRedCount: 7 + Math.floor(Math.random() * 3), targetBlueCount: 2 + Math.floor(Math.random() * 2), useFixedRed: false, useFixedBlue: false }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetRedCount: 6, targetBlueCount: 1, useFixedRed: false, useFixedBlue: false }
    }
    return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: false, useFixedBlue: false }
  }

  if (fixedRedLen > 0 && fixedRedLen < 6 && fixedBlueLen === 0) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetRedCount: 7 + Math.floor(Math.random() * 3), targetBlueCount: 1, useFixedRed: true, useFixedBlue: false }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetRedCount: 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: false }
    }
    return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: false }
  }

  if (fixedRedLen >= 6 && fixedBlueLen === 0) {
    return { finalMode: 'multiple', targetRedCount: Math.max(6, fixedRedLen), targetBlueCount: 1, useFixedRed: true, useFixedBlue: false }
  }

  if (fixedRedLen === 0 && fixedBlueLen === 1) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetRedCount: 7 + Math.floor(Math.random() * 3), targetBlueCount: 1, useFixedRed: false, useFixedBlue: true }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetRedCount: 6, targetBlueCount: 1, useFixedRed: false, useFixedBlue: true }
    }
    return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: false, useFixedBlue: true }
  }

  if (fixedRedLen === 0 && fixedBlueLen > 1) {
    return { finalMode: 'multiple', targetRedCount: 7 + Math.floor(Math.random() * 3), targetBlueCount: fixedBlueLen, useFixedRed: false, useFixedBlue: true }
  }

  if (fixedRedLen > 0 && fixedBlueLen === 1 && fixedRedLen < 6) {
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetRedCount: 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: true }
    }
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetRedCount: 7 + Math.floor(Math.random() * 3), targetBlueCount: 1, useFixedRed: true, useFixedBlue: true }
    }
    return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: true }
  }

  if (fixedRedLen > 0 && fixedBlueLen > 0) {
    if (fixedRedLen === 6 && fixedBlueLen === 1) {
      return { finalMode: 'single', targetRedCount: 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: true }
    }
    if (fixedRedLen < 6 && fixedBlueLen === 1) {
      const fm = mode === 'dantuo' ? 'dantuo' : (mode === 'multiple' ? 'multiple' : 'single')
      return { finalMode: fm, targetRedCount: mode === 'multiple' ? 7 + Math.floor(Math.random() * 3) : 6, targetBlueCount: 1, useFixedRed: true, useFixedBlue: true }
    }
    return { finalMode: 'multiple', targetRedCount: Math.max(6, fixedRedLen), targetBlueCount: Math.max(1, fixedBlueLen), useFixedRed: true, useFixedBlue: true }
  }

  return { finalMode: mode, targetRedCount: 6, targetBlueCount: 1, useFixedRed: fixedRedLen > 0, useFixedBlue: fixedBlueLen > 0 }
}

export function generateSSQ(notes: number, mode: 'single' | 'multiple' | 'dantuo' = 'single', targetRedCount?: number, targetBlueCount?: number): SSQResult[] {
  const fixedRed = getUserRedNumbers().value.filter(n => n >= 1 && n <= 33)
  const fixedBlue = getUserBlueNumbers().value.filter(n => n >= 1 && n <= 16)

  const redWeightMap = getDivineNumberPools(33, true)
  const blueWeightMap = getDivineNumberPools(16, false)

  // 面板方法注入层：每次生成只推导一次
  const panelSource = getMethodPanelSource('ssq')
  if (panelSource?.notApplicable) {
    showToast('当前彩种不适用该方法，已回退默认/现有规则')
  }

  const killedRed = getKilledSet(33, panelSource)
  const killedBlue = getKilledSet(16, panelSource)

  // 检查用户固定号码与杀号规则的冲突（用于 console 提示）
  if (killedRed.size > 0) {
    const overlappingReds = fixedRed.filter(n => killedRed.has(n))
    if (overlappingReds.length > 0) {
      console.warn('[SSQ] 您的选号中以下号码被杀号规则标记：', overlappingReds, '以您的选择为准，规则已忽略')
    }
  }
  if (killedBlue.size > 0) {
    const overlappingBlues = fixedBlue.filter(n => killedBlue.has(n))
    if (overlappingBlues.length > 0) {
      console.warn('[SSQ] 您的蓝球选号被杀号规则标记：', overlappingBlues, '以您的选择为准')
    }
  }

  // 先解析目标模式/数量（决定引擎组合层的模式与注数）
  const targets = resolveSSQTargets(fixedRed.length, fixedBlue.length, mode, targetRedCount, targetBlueCount)

  // 引擎组合层始终运行：提供 candidates/boldCross（仅在启用对应规则时参与合并）
  const engineData = getEngineEnrichedData('ssq', targets.finalMode)

  const mergeNumbers = (fixed: number[], weightMap: Map<number, number>, range: number, target: number, killed: Set<number> = new Set()): number[] => {
    const unique = new Set<number>(fixed)

    // 面板方法候选优先（仅主区 33/35；蓝/后区走 blueCandidates，不注入主区候选）
    injectPanelMainCandidates(unique, panelSource, range, target, killed)

    if (engineData?.hasSelect && engineData.candidates.length > 0) {
      const needFromCandidates = target - unique.size
      if (needFromCandidates > 0) {
        const available = engineData.candidates.filter(n => !unique.has(n))
        for (const n of available) {
          if (unique.size >= target) break
          unique.add(n)
        }
      }
    }

    if (engineData?.hasBold && engineData.boldCross.length > 0) {
      for (const n of engineData.boldCross) {
        if (unique.size >= target) break
        if (n >= 1 && n <= range) unique.add(n)
      }
    }

    if (unique.size < target) {
      const needed = target - unique.size
      const weightedSelection = selectFromWeightedPool(weightMap, [...fixed, ...Array.from(killed)], needed)
      weightedSelection.forEach(n => unique.add(n))
    }

    if (unique.size < target) {
      const remaining = Array.from({ length: range }, (_, i) => i + 1).filter(n => !unique.has(n) && !killed.has(n))
      if (remaining.length > 0) {
        const randomPick = getRandomNumsFromPool(remaining, Math.min(target - unique.size, remaining.length))
        randomPick.forEach(n => unique.add(n))
      }
    }

    if (unique.size < target) {
      const remaining = Array.from({ length: range }, (_, i) => i + 1).filter(n => !unique.has(n))
      const randomPick = getRandomNumsFromPool(remaining, target - unique.size)
      randomPick.forEach(n => unique.add(n))
    }

    return Array.from(unique).sort((a, b) => a - b)
  }

  const generateRed = (count: number, useFixed: boolean) => {
    if (!useFixed || fixedRed.length === 0) {
      return mergeNumbers([], redWeightMap, 33, count, killedRed)
    }
    if (fixedRed.length >= count) {
      return [...fixedRed].slice(0, count).sort((a, b) => a - b)
    }
    return mergeNumbers(fixedRed, redWeightMap, 33, count, killedRed)
  }

  const wuxingActive = brokenRowEnabled.value || brokenColumnEnabled.value

  const generateBlue = (count: number, useFixed: boolean) => {
    // 面板蓝球候选优先；不足时回落既有路径补齐（固定蓝球不重复）
    const panelPick = pickFromPanelBlue(panelSource, useFixed ? fixedBlue : [], count, 16)
    if (panelPick) {
      if (panelPick.length >= count) return panelPick
      if (wuxingActive) return fillRemainingFromRange(new Set(panelPick), count, 16)
      return mergeNumbers(panelPick, blueWeightMap, 16, count, killedBlue)
    }
    if (wuxingActive) {
      if (useFixed && fixedBlue.length > 0) {
        if (fixedBlue.length >= count) return [...fixedBlue].slice(0, count).sort((a, b) => a - b)
        const result = new Set(fixedBlue)
        const pool = Array.from({ length: 16 }, (_, i) => i + 1).filter(n => !result.has(n))
        const extra = getRandomNumsFromPool(pool, count - result.size)
        extra.forEach(n => result.add(n))
        return Array.from(result).sort((a, b) => a - b)
      }
      const pool = Array.from({ length: 16 }, (_, i) => i + 1)
      return getRandomNumsFromPool(pool, count)
    }
    if (!useFixed || fixedBlue.length === 0) {
      return mergeNumbers([], blueWeightMap, 16, count, killedBlue)
    }
    if (fixedBlue.length >= count) {
      return [...fixedBlue].slice(0, count).sort((a, b) => a - b)
    }
    return mergeNumbers(fixedBlue, blueWeightMap, 16, count, killedBlue)
  }

  let finalMode = targets.finalMode
  let targetRedCount_ = targets.targetRedCount
  let targetBlueCount_ = targets.targetBlueCount
  let useFixedRed = targets.useFixedRed
  let useFixedBlue = targets.useFixedBlue

  let results: SSQResult[]

  if (finalMode === 'single') {
    results = Array.from({ length: notes }, () => ({
      type: 'single' as const,
      red: generateRed(targetRedCount_, useFixedRed),
      blue: generateBlue(targetBlueCount_, useFixedBlue),
    }))
  } else if (finalMode === 'multiple') {
    results = Array.from({ length: notes }, () => ({
      type: 'multiple' as const,
      red: generateRed(targetRedCount_, useFixedRed),
      blue: generateBlue(targetBlueCount_, useFixedBlue),
    }))
  } else {
    results = Array.from({ length: notes }, () => {
      const bankerCount = 1 + Math.floor(Math.random() * 3)
      const dragCount = 2 + Math.floor(Math.random() * 3)

      const bankers = useFixedRed && fixedRed.length > 0
        ? fixedRed.slice(0, Math.min(bankerCount, fixedRed.length))
        : mergeNumbers([], redWeightMap, 33, bankerCount, killedRed)

      let drags: number[]
      if (useFixedRed && fixedRed.length > bankers.length) {
        drags = fixedRed.slice(bankers.length, bankers.length + dragCount)
        if (drags.length < dragCount) {
          const need = dragCount - drags.length
          const pool = Array.from({ length: 33 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !drags.includes(n) && !killedRed.has(n))
          drags.push(...getRandomNumsFromPool(pool.length > 0 ? pool : Array.from({ length: 33 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !drags.includes(n)), need))
        }
      } else {
        const pool = Array.from({ length: 33 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !killedRed.has(n))
        drags = getRandomNumsFromPool(pool.length > 0 ? pool : Array.from({ length: 33 }, (_, i) => i + 1).filter(n => !bankers.includes(n)), dragCount)
      }

      const blues = wuxingActive
        ? [Math.floor(Math.random() * 16) + 1]
        : (useFixedBlue && fixedBlue.length > 0
          ? [...fixedBlue].sort((a, b) => a - b)
          : mergeNumbers([], blueWeightMap, 16, 1, killedBlue))

      return {
        type: 'dantuo' as const,
        red: [...bankers, ...drags].sort((a, b) => a - b),
        blue: blues,
        redBanker: bankers.sort((a, b) => a - b),
        redDrag: drags.sort((a, b) => a - b),
      }
    })
  }

  // 引擎过滤: 验证每个组合是否通过过滤规则
  if (engineData?.hasFilter && filterNames.value.length > 0) {
    const history = getHistoryDraws('ssq')
    const activeFilters = allFilters.filter(f => filterNames.value.includes(f.name))
    results = results.filter(r => {
      for (const f of activeFilters) {
        if (!f.check(r.red, 'ssq')) return false
      }
      return true
    })
    if (results.length === 0) {
      results = Array.from({ length: notes }, () => ({
        type: 'single' as const,
        red: generateRed(6, false),
        blue: generateBlue(1, false),
      }))
    }
  }

  // 引擎矩阵: 当注数匹配时使用矩阵输出
  if (engineData?.hasMatrix && engineData.result.matrices.size > 0) {
    const matrixCombos = engineData.result.matrices.values().next().value as number[][] | undefined
    if (matrixCombos && matrixCombos.length > 0) {
      const matrixNotes = matrixCombos.slice(0, notes).map(combo => ({
        type: 'single' as const,
        red: combo,
        blue: useFixedBlue && fixedBlue.length > 0
          ? [...fixedBlue].sort((a, b) => a - b)
          : [Math.floor(Math.random() * 16) + 1],
      }))
      engineNoteCount.value = matrixNotes.length
      engineOverLimit.value = false
      return matrixNotes
    }
  }

  // 展示用组合注数：以 results[0] 为本次选号代表（复式/胆拖票的注数）
  applyDisplayNoteCount(results, 'ssq')

  return results
}

/**
 * 生成大乐透号码 (融合所有"道号"数据)
 * 根据用户选择的前区/后区数量自动判断模式
 * 规则参考双色球，前区对应红球(5个)，后区对应蓝球(2个)
 */
/**
 * 大乐透规则判断与目标数量计算
 */
function resolveDLTTargets(
  fixedFrontLen: number,
  fixedBackLen: number,
  mode: 'single' | 'multiple' | 'dantuo',
  externalFrontCount?: number,
  externalBackCount?: number
): {
  finalMode: 'single' | 'multiple' | 'dantuo'
  targetFrontCount: number
  targetBackCount: number
  useFixedFront: boolean
  useFixedBack: boolean
} {
  let finalMode = mode
  let useFixedFront = fixedFrontLen > 0
  let useFixedBack = fixedBackLen > 0

  if (externalFrontCount !== undefined || externalBackCount !== undefined) {
    const frontTarget = externalFrontCount ?? (fixedFrontLen > 0 ? Math.max(5, fixedFrontLen) : 5)
    const backTarget = externalBackCount ?? (fixedBackLen > 0 ? Math.max(2, fixedBackLen) : 2)

    if (frontTarget > 5 || backTarget > 2) {
      return { finalMode: 'multiple', targetFrontCount: frontTarget, targetBackCount: backTarget, useFixedFront: fixedFrontLen > 0, useFixedBack: fixedBackLen > 0 }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetFrontCount: 5, targetBackCount: 2, useFixedFront: fixedFrontLen > 0, useFixedBack: fixedBackLen > 0 }
    }
    return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: fixedFrontLen > 0, useFixedBack: fixedBackLen > 0 }
  }

  if (fixedFrontLen === 0 && fixedBackLen === 0) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetFrontCount: 6 + Math.floor(Math.random() * 4), targetBackCount: 3 + Math.floor(Math.random() * 2), useFixedFront: false, useFixedBack: false }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetFrontCount: 5, targetBackCount: 2, useFixedFront: false, useFixedBack: false }
    }
    return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: false, useFixedBack: false }
  }

  if (fixedFrontLen > 0 && fixedFrontLen < 5 && fixedBackLen === 0) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetFrontCount: 6 + Math.floor(Math.random() * 4), targetBackCount: 2, useFixedFront: true, useFixedBack: false }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetFrontCount: 5, targetBackCount: 2, useFixedFront: true, useFixedBack: false }
    }
    return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: true, useFixedBack: false }
  }

  if (fixedFrontLen >= 5 && fixedBackLen === 0) {
    return { finalMode: 'multiple', targetFrontCount: Math.max(5, fixedFrontLen), targetBackCount: 2, useFixedFront: true, useFixedBack: false }
  }

  if (fixedFrontLen === 0 && fixedBackLen === 2) {
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetFrontCount: 6 + Math.floor(Math.random() * 4), targetBackCount: 2, useFixedFront: false, useFixedBack: true }
    }
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetFrontCount: 5, targetBackCount: 2, useFixedFront: false, useFixedBack: true }
    }
    return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: false, useFixedBack: true }
  }

  if (fixedFrontLen === 0 && fixedBackLen > 2) {
    return { finalMode: 'multiple', targetFrontCount: 6 + Math.floor(Math.random() * 4), targetBackCount: fixedBackLen, useFixedFront: false, useFixedBack: true }
  }

  if (fixedFrontLen > 0 && fixedBackLen === 2 && fixedFrontLen < 5) {
    if (mode === 'dantuo') {
      return { finalMode: 'dantuo', targetFrontCount: 5, targetBackCount: 2, useFixedFront: true, useFixedBack: true }
    }
    if (mode === 'multiple') {
      return { finalMode: 'multiple', targetFrontCount: 6 + Math.floor(Math.random() * 4), targetBackCount: 2, useFixedFront: true, useFixedBack: true }
    }
    return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: true, useFixedBack: true }
  }

  if (fixedFrontLen > 0 && fixedBackLen > 0) {
    if (fixedFrontLen === 5 && fixedBackLen === 2) {
      return { finalMode: 'single', targetFrontCount: 5, targetBackCount: 2, useFixedFront: true, useFixedBack: true }
    }
    if (fixedFrontLen < 5 && fixedBackLen === 2) {
      const fm = mode === 'dantuo' ? 'dantuo' : (mode === 'multiple' ? 'multiple' : 'single')
      return { finalMode: fm, targetFrontCount: mode === 'multiple' ? 6 + Math.floor(Math.random() * 4) : 5, targetBackCount: 2, useFixedFront: true, useFixedBack: true }
    }
    return { finalMode: 'multiple', targetFrontCount: Math.max(5, fixedFrontLen), targetBackCount: Math.max(2, fixedBackLen), useFixedFront: true, useFixedBack: true }
  }

  return { finalMode: mode, targetFrontCount: 5, targetBackCount: 2, useFixedFront: fixedFrontLen > 0, useFixedBack: fixedBackLen > 0 }
}

export function generateDLT(notes: number, mode: 'single' | 'multiple' | 'dantuo' = 'single', targetFrontCount?: number, targetBackCount?: number): DLTResult[] {
  // 获取用户固定的前区(红)和后区(蓝)
  const fixedFront = getUserRedNumbers().value.filter(n => n >= 1 && n <= 35)
  const fixedBack = getUserBlueNumbers().value.filter(n => n >= 1 && n <= 12)

  // 获取加权池
  const frontWeightMap = getDivineNumberPools(35, true)
  const backWeightMap = getDivineNumberPools(12, false)

  // 面板方法注入层：每次生成只推导一次
  const panelSource = getMethodPanelSource('dlt')
  if (panelSource?.notApplicable) {
    showToast('当前彩种不适用该方法，已回退默认/现有规则')
  }

  const killedFront = getKilledSet(35, panelSource)
  const killedBack = getKilledSet(12, panelSource)

  // 检查用户固定号码与杀号规则的冲突（用于 console 提示）
  if (killedFront.size > 0) {
    const overlappingFronts = fixedFront.filter(n => killedFront.has(n))
    if (overlappingFronts.length > 0) {
      console.warn('[DLT] 您的选号中以下号码被杀号规则标记：', overlappingFronts, '以您的选择为准，规则已忽略')
    }
  }
  if (killedBack.size > 0) {
    const overlappingBacks = fixedBack.filter(n => killedBack.has(n))
    if (overlappingBacks.length > 0) {
      console.warn('[DLT] 您的后区选号被杀号规则标记：', overlappingBacks, '以您的选择为准')
    }
  }

  // 先解析目标模式/数量（决定引擎组合层的模式与注数）
  const targets = resolveDLTTargets(fixedFront.length, fixedBack.length, mode, targetFrontCount, targetBackCount)

  // 引擎组合层始终运行：提供 candidates/boldCross（仅在启用对应规则时参与合并）
  const engineDLT = getEngineEnrichedData('dlt', targets.finalMode)

  const mergeNumbers = (fixed: number[], weightMap: Map<number, number>, range: number, target: number, killed: Set<number> = new Set()): number[] => {
    const unique = new Set<number>(fixed)

    // 面板方法候选优先（仅主区 33/35；后区走 blueCandidates，不注入主区候选）
    injectPanelMainCandidates(unique, panelSource, range, target, killed)

    if (engineDLT?.hasSelect && engineDLT.candidates.length > 0) {
      const needFromCandidates = target - unique.size
      if (needFromCandidates > 0) {
        const available = engineDLT.candidates.filter(n => !unique.has(n))
        for (const n of available) {
          if (unique.size >= target) break
          unique.add(n)
        }
      }
    }

    if (engineDLT?.hasBold && engineDLT.boldCross.length > 0) {
      for (const n of engineDLT.boldCross) {
        if (unique.size >= target) break
        if (n >= 1 && n <= range) unique.add(n)
      }
    }

    if (unique.size < target) {
      const needed = target - unique.size
      const weightedSelection = selectFromWeightedPool(weightMap, [...fixed, ...Array.from(killed)], needed)
      weightedSelection.forEach(n => unique.add(n))
    }

    if (unique.size < target) {
      const remaining = Array.from({ length: range }, (_, i) => i + 1).filter(n => !unique.has(n) && !killed.has(n))
      if (remaining.length > 0) {
        const randomPick = getRandomNumsFromPool(remaining, Math.min(target - unique.size, remaining.length))
        randomPick.forEach(n => unique.add(n))
      }
    }

    if (unique.size < target) {
      const remaining = Array.from({ length: range }, (_, i) => i + 1).filter(n => !unique.has(n))
      const randomPick = getRandomNumsFromPool(remaining, target - unique.size)
      randomPick.forEach(n => unique.add(n))
    }

    return Array.from(unique).sort((a, b) => a - b)
  }

  // 辅助生成函数
  const generateFront = (count: number, useFixed: boolean) => {
    if (!useFixed || fixedFront.length === 0) {
      return mergeNumbers([], frontWeightMap, 35, count, killedFront)
    }
    if (fixedFront.length >= count) {
      return [...fixedFront].slice(0, count).sort((a, b) => a - b)
    }
    return mergeNumbers(fixedFront, frontWeightMap, 35, count, killedFront)
  }

  const wuxingActive = brokenRowEnabled.value || brokenColumnEnabled.value

  const generateBack = (count: number, useFixed: boolean) => {
    // 面板后区候选优先；不足时回落既有路径补齐（固定后区不重复）
    const panelPick = pickFromPanelBlue(panelSource, useFixed ? fixedBack : [], count, 12)
    if (panelPick) {
      if (panelPick.length >= count) return panelPick
      if (wuxingActive) return fillRemainingFromRange(new Set(panelPick), count, 12)
      return mergeNumbers(panelPick, backWeightMap, 12, count, killedBack)
    }
    if (wuxingActive) {
      if (useFixed && fixedBack.length > 0) {
        if (fixedBack.length >= count) return [...fixedBack].slice(0, count).sort((a, b) => a - b)
        const result = new Set(fixedBack)
        const pool = Array.from({ length: 12 }, (_, i) => i + 1).filter(n => !result.has(n))
        const extra = getRandomNumsFromPool(pool, count - result.size)
        extra.forEach(n => result.add(n))
        return Array.from(result).sort((a, b) => a - b)
      }
      const pool = Array.from({ length: 12 }, (_, i) => i + 1)
      return getRandomNumsFromPool(pool, count)
    }
    if (!useFixed || fixedBack.length === 0) {
      return mergeNumbers([], backWeightMap, 12, count, killedBack)
    }
    if (fixedBack.length >= count) {
      return [...fixedBack].slice(0, count).sort((a, b) => a - b)
    }
    return mergeNumbers(fixedBack, backWeightMap, 12, count, killedBack)
  }

  let finalMode = targets.finalMode
  let targetFrontCount_ = targets.targetFrontCount
  let targetBackCount_ = targets.targetBackCount
  let useFixedFront = targets.useFixedFront
  let useFixedBack = targets.useFixedBack

  let dltResults: DLTResult[]

  if (finalMode === 'single') {
    dltResults = Array.from({ length: notes }, () => ({
      type: 'single' as const,
      front: generateFront(targetFrontCount_, useFixedFront),
      back: generateBack(targetBackCount_, useFixedBack),
    }))
  } else if (finalMode === 'multiple') {
    dltResults = Array.from({ length: notes }, () => ({
      type: 'multiple' as const,
      front: generateFront(targetFrontCount_, useFixedFront),
      back: generateBack(targetBackCount_, useFixedBack),
    }))
  } else {
    dltResults = Array.from({ length: notes }, () => {
      const bankerCount = 1 + Math.floor(Math.random() * 2)
      const dragCount = 2 + Math.floor(Math.random() * 2)

      const bankers = useFixedFront && fixedFront.length > 0
        ? fixedFront.slice(0, Math.min(bankerCount, fixedFront.length))
        : mergeNumbers([], frontWeightMap, 35, bankerCount, killedFront)

      let drags: number[]
      if (useFixedFront && fixedFront.length > bankers.length) {
        drags = fixedFront.slice(bankers.length, bankers.length + dragCount)
        if (drags.length < dragCount) {
          const need = dragCount - drags.length
          const pool = Array.from({ length: 35 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !drags.includes(n) && !killedFront.has(n))
          drags.push(...getRandomNumsFromPool(pool.length > 0 ? pool : Array.from({ length: 35 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !drags.includes(n)), need))
        }
      } else {
        const pool = Array.from({ length: 35 }, (_, i) => i + 1).filter(n => !bankers.includes(n) && !killedFront.has(n))
        drags = getRandomNumsFromPool(pool.length > 0 ? pool : Array.from({ length: 35 }, (_, i) => i + 1).filter(n => !bankers.includes(n)), dragCount)
      }

      const backs = wuxingActive
        ? getRandomNumsFromPool(Array.from({ length: 12 }, (_, i) => i + 1), 2)
        : (useFixedBack && fixedBack.length > 0
          ? [...fixedBack].sort((a, b) => a - b)
          : mergeNumbers([], backWeightMap, 12, 2, killedBack))

      return {
        type: 'dantuo' as const,
        front: [...bankers, ...drags].sort((a, b) => a - b),
        back: backs,
        frontBanker: bankers.sort((a, b) => a - b),
        frontDrag: drags.sort((a, b) => a - b),
      }
    })
  }

  if (engineDLT?.hasFilter && filterNames.value.length > 0) {
    const history = getHistoryDraws('dlt')
    const activeFilters = allFilters.filter(f => filterNames.value.includes(f.name))
    dltResults = dltResults.filter(r => {
      for (const f of activeFilters) {
        if (!f.check(r.front, 'dlt')) return false
      }
      return true
    })
    if (dltResults.length === 0) {
      dltResults = Array.from({ length: notes }, () => ({
        type: 'single' as const,
        front: generateFront(5, false),
        back: generateBack(2, false),
      }))
    }
  }

  if (engineDLT?.hasMatrix && engineDLT.result.matrices.size > 0) {
    const matrixCombos = engineDLT.result.matrices.values().next().value as number[][] | undefined
    if (matrixCombos && matrixCombos.length > 0) {
      const matrixNotes = matrixCombos.slice(0, notes).map(combo => ({
        type: 'single' as const,
        front: combo,
        back: useFixedBack && fixedBack.length > 0
          ? [...fixedBack].sort((a, b) => a - b)
          : getRandomNumsFromPool(Array.from({ length: 12 }, (_, i) => i + 1), 2),
      }))
      engineNoteCount.value = matrixNotes.length
      engineOverLimit.value = false
      return matrixNotes
    }
  }

  // 展示用组合注数：以 dltResults[0] 为本次选号代表（复式/胆拖票的注数）
  applyDisplayNoteCount(dltResults, 'dlt')

  return dltResults
}

/**
 * 格式化当前时间
 */
export function formatTime(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

/**
 * 期号变量（可动态修改）
 */
export const currentIssueNumber = ref<string>('')

/**
 * 期号前缀变量（例如：260）
 */
export const currentIssuePrefix = ref<string>('')

/**
 * 期号后缀变量（例如：038）
 */
export const currentIssueSuffix = ref<string>('')

/**
 * 已知开奖锚点（2026-12-18 周五）：
 * - 双色球已开奖 26145
 * - 大乐透已开奖 26144
 * 锚点必须为"已开奖"状态，getIssueNumber 返回的是"下一期（未开）"。
 * 从锚点日逐日推进到今天，每跨过一个开奖日（当日 21:00 后）期数 +1。
 */
const ISSUE_ANCHOR = {
  date: new Date(2026, 11, 18), // 2026-12-18 周五
  ssq: 26145,
  dlt: 26144,
}

/** 各彩种开奖日（0=周日…6=周六）；双色球周二/四/日，大乐透周一/三/六 */
const SSQ_DRAW_DAYS = [0, 2, 4]
const DLT_DRAW_DAYS = [1, 3, 6]

/**
 * 获取推荐期号（下一期）
 * 双色球：每周二、四、日 21:00 开奖；大乐透：每周一、三、六 21:00 开奖。
 * 返回"下一期"期号：锚点已知已开奖期数，跨过每个开奖日 21:00 后 +1。
 */
export function getIssueNumber(type: 'ssq' | 'dlt'): string {
  const now = new Date()

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const currentHour = now.getHours()

  const drawDays = type === 'ssq' ? SSQ_DRAW_DAYS : DLT_DRAW_DAYS
  const anchor = type === 'ssq' ? ISSUE_ANCHOR.ssq : ISSUE_ANCHOR.dlt

  // 从锚点日期逐日推进到今天，累计已开的期数增量
  let issueNum = anchor
  const dayMs = 86400000
  const anchorDay = new Date(ISSUE_ANCHOR.date.getFullYear(), ISSUE_ANCHOR.date.getMonth(), ISSUE_ANCHOR.date.getDate())
  const totalDays = Math.floor((today.getTime() - anchorDay.getTime()) / dayMs)

  if (totalDays > 0) {
    // 逐日检查锚点次日 ~ 今天每个开奖日
    for (let d = 1; d <= totalDays; d++) {
      const cursor = new Date(anchorDay.getTime() + d * dayMs)
      const cursorDay = cursor.getDay()
      if (drawDays.includes(cursorDay)) {
        // 开奖日：当天 21:00 后才开奖；若 cursor 就是今天且未过 21 点，则这期还没开
        const isToday = d === totalDays
        if (!isToday || currentHour >= 21) {
          issueNum += 1
        }
      }
    }
  }

  // 返回下一期（未开奖） = 已开期数 + 1
  issueNum += 1

  // 拆分年份 + 年内序号：期数形如 26###（前2位年份，后3位年内序号）
  const issueFull = String(issueNum)
  const issueYear = issueFull.slice(0, 2)
  const issueSeq = issueFull.slice(2)

  const issueStr = `${issueYear}${issueSeq}`
  currentIssuePrefix.value = issueStr.slice(0, 3)
  currentIssueSuffix.value = issueStr.slice(3)

  return issueStr
}

/**
 * 手动设置期号
 */
export function setIssueNumber(issue: string) {
  currentIssueNumber.value = issue
}
