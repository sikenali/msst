// 每日一荐生成脚本：读 data/ssq.json + data/dlt.json（新→旧），
// 经 buildTrendPicks（Task 2）生成 5+5 注，写 data/picks.json。
// 任何失败（数据缺失/过短、候选池不足）→ console.error + exit 1，不写 picks.json。
// 用法：npm run generate-picks（tsx）
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildTrendPicks, scoreFrontNumbers } from '../src/rules/predict/trendPredictor'

interface SsqRow { issue: string; red: number[]; blue: number }
interface DltRow { issue: string; front: number[]; back: number[] }

const MIN_HISTORY = 10

function readHistoryRows(file: string): Array<SsqRow | DltRow> {
  let raw: string
  try {
    raw = readFileSync(file, 'utf8')
  } catch (err) {
    throw new Error(`无法读取 ${file}（${err instanceof Error ? err.message : String(err)}）`)
  }
  if (!raw.trim()) throw new Error(`${file} 为空`)
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows)) throw new Error(`${file} 不是 JSON 数组`)
  return rows
}

function fmt(nums: number[]): string {
  return nums.map(n => String(n).padStart(2, '0')).join(' ')
}

/**
 * 核心生成逻辑（供测试直接调用）：
 * 读 dataDir 下 ssq.json/dlt.json → 校验 ≥10 行 → buildTrendPicks → 写 dataDir/picks.json。
 * 失败时抛出异常（由调用方决定 exit 码），且保证不写 picks.json。
 */
export async function generate(dataDir: string): Promise<void> {
  const ssqRows = readHistoryRows(join(dataDir, 'ssq.json')) as SsqRow[]
  const dltRows = readHistoryRows(join(dataDir, 'dlt.json')) as DltRow[]

  if (ssqRows.length < MIN_HISTORY) {
    throw new Error(`data/ssq.json 仅 ${ssqRows.length} 行，需 ≥ ${MIN_HISTORY}`)
  }
  if (dltRows.length < MIN_HISTORY) {
    throw new Error(`data/dlt.json 仅 ${dltRows.length} 行，需 ≥ ${MIN_HISTORY}`)
  }

  const history = {
    ssq: ssqRows.map(r => [...r.red, r.blue]),
    dlt: dltRows.map(r => [...r.front, ...r.back]),
  }

  const picks = buildTrendPicks(history)

  const now = new Date()
  const out = {
    date: now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }),
    generatedAt: now.toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai', hour12: false }),
    ...picks,
  }
  const outFile = join(dataDir, 'picks.json')
  writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n')

  // 摘要：每彩种 5 注 + 各自 Top5 候选号
  const ssqTop5 = scoreFrontNumbers(history.ssq, 'ssq').slice(0, 5).map(x => x.n)
  const dltTop5 = scoreFrontNumbers(history.dlt, 'dlt').slice(0, 5).map(x => x.n)
  console.log(`[generate-picks] ${out.date} ssq Top5 候选: ${fmt(ssqTop5)}`)
  picks.ssq.sets.forEach((s, i) => {
    console.log(`  ${i + 1}. 红 ${fmt(s.red)} + 蓝 ${String(s.blue).padStart(2, '0')}`)
  })
  console.log(`[generate-picks] ${out.date} dlt Top5 候选: ${fmt(dltTop5)}`)
  picks.dlt.sets.forEach((s, i) => {
    console.log(`  ${i + 1}. 前 ${fmt(s.front)} + 后 ${fmt(s.back)}`)
  })
  console.log(`[generate-picks] 已写入 ${outFile}`)
}

async function main(): Promise<void> {
  // 路径相对脚本自身，不依赖 process.cwd()
  const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
  try {
    await generate(dataDir)
  } catch (err) {
    console.error(`[generate-picks] 失败: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}

// 仅当 tsx 直接运行本脚本时执行（被 import 时，如 vitest，不触发）
if (process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url) {
  void main()
}
