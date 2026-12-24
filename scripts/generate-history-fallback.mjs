// 内置离线兜底数据生成脚本：读 data/ssq.json + data/dlt.json（新→旧），
// 取各自最近 50 期，写 src/data/historyFallback.ts。
// 任何失败（缺文件/坏 JSON/数据不足）→ console.error + exit 1，不写文件。
// 用法：node scripts/generate-history-fallback.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'data')
const OUT_FILE = join(ROOT, 'src', 'data', 'historyFallback.ts')
const MAX_PERIODS = 50

function readRows(file) {
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch (err) {
    throw new Error(`无法读取 ${file}（${err instanceof Error ? err.message : String(err)}）`)
  }
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`${file} 为空或非 JSON 数组`)
  }
  return rows
}

/** 期号须为纯数字（data 文件里是 5 位），号码形状符合对应彩种才保留 */
function isSsqRow(r) {
  return (
    r && /^\d+$/.test(String(r.issue)) &&
    Array.isArray(r.red) && r.red.length === 6 &&
    typeof r.blue === 'number'
  )
}

function isDltRow(r) {
  return (
    r && /^\d+$/.test(String(r.issue)) &&
    Array.isArray(r.front) && r.front.length === 5 &&
    Array.isArray(r.back) && r.back.length === 2
  )
}

/** 取最近 MAX_PERIODS 期（源已按期号降序，仍防御性重排一次），期号统一为字符串 */
function compact(rows) {
  const sorted = [...rows].sort((a, b) => Number(b.issue) - Number(a.issue))
  return sorted.slice(0, MAX_PERIODS).map(({ issue, ...rest }) => ({ issue: String(issue), ...rest }))
}

/**
 * 核心生成逻辑（供测试直接调用）：
 * 读 dataDir 下 ssq.json/dlt.json → 校验 → 各取最近 50 期 → 写 outFile。
 * 失败时抛出异常（由调用方决定 exit 码），且保证不写 outFile。
 */
export function generate(dataDir = DATA_DIR, outFile = OUT_FILE) {
  const ssq = compact(readRows(join(dataDir, 'ssq.json')).filter(isSsqRow))
  const dlt = compact(readRows(join(dataDir, 'dlt.json')).filter(isDltRow))
  if (ssq.length === 0) throw new Error('data/ssq.json 无合法行（需 red[6]+blue）')
  if (dlt.length === 0) throw new Error('data/dlt.json 无合法行（需 front[5]+back[2]）')

  const lines = [
    '// 内置离线兜底数据：取 data/*.json 最近 50 期，供历史趋势/每日一荐在无网络或 API 不可用时展示',
    '// 由 data/ssq.json 与 data/dlt.json 生成（期号 5 位，如 26147）',
    'import type { SSQHistoryEntry, DLTHistoryEntry } from "@/composables/useHistoryData";',
    '',
    `export const SSQ_HISTORY_FALLBACK: SSQHistoryEntry[] = ${JSON.stringify(ssq)};`,
    '',
    `export const DLT_HISTORY_FALLBACK: DLTHistoryEntry[] = ${JSON.stringify(dlt)};`,
    '',
  ]
  writeFileSync(outFile, lines.join('\n'))

  console.log(
    `[generate-history-fallback] ssq ${ssq.length} 期（最新 ${ssq[0].issue}）| ` +
      `dlt ${dlt.length} 期（最新 ${dlt[0].issue}）| 已写入 ${outFile}`,
  )
}

function main() {
  try {
    generate()
  } catch (err) {
    console.error(`[generate-history-fallback] 失败: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}

// 仅当 node 直接运行本脚本时执行（被 import 时，如 vitest，不触发）
if (process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main()
}
