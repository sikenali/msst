import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import axios from 'axios'
import { load } from 'cheerio'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'data')

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const HISTORY_URLS = {
  ssq: 'https://datachart.500.com/ssq/history/newinc/history.php?limit=5000&sort=1',
  dlt: 'https://datachart.500.com/dlt/history/newinc/history.php?limit=5000&sort=1',
}

function rowStartIndex(tdTexts) {
  // 第一个形如 5~6 位数字的单元格（排除 "0"、"x" 等）作为期号起点
  for (let i = 0; i < tdTexts.length; i++) {
    if (/^\d{5,6}$/.test(tdTexts[i])) return i
  }
  return -1
}

function inRange(n, min, max) {
  return Number.isInteger(n) && n >= min && n <= max
}

/** 遍历 #tablelist 行，期号起点后取 6 格红球(1-33) + 1 格蓝球(1-16)，任一越界整行丢弃，DOM 顺序 */
export function parseSsqTable(html) {
  const $ = load(html)
  const results = []
  $('#tablelist tr').each((_i, el) => {
    const texts = $(el).find('td').map((_j, td) => $(td).text().trim()).get()
    const start = rowStartIndex(texts)
    if (start === -1) return
    const red = [start + 1, start + 2, start + 3, start + 4, start + 5, start + 6].map((k) =>
      parseInt(texts[k], 10),
    )
    const blue = parseInt(texts[start + 7], 10)
    if (red.some((n) => !inRange(n, 1, 33)) || !inRange(blue, 1, 16)) return
    results.push({ issue: texts[start], red, blue })
  })
  return results
}

/** 遍历 #tablelist 行，期号起点后取 5 格前区(1-35) + 2 格后区(1-12)，任一越界整行丢弃，DOM 顺序 */
export function parseDltTable(html) {
  const $ = load(html)
  const results = []
  $('#tablelist tr').each((_i, el) => {
    const texts = $(el).find('td').map((_j, td) => $(td).text().trim()).get()
    const start = rowStartIndex(texts)
    if (start === -1) return
    const front = [start + 1, start + 2, start + 3, start + 4, start + 5].map((k) =>
      parseInt(texts[k], 10),
    )
    const back = [start + 6, start + 7].map((k) => parseInt(texts[k], 10))
    if (front.some((n) => !inRange(n, 1, 35)) || back.some((n) => !inRange(n, 1, 12))) return
    results.push({ issue: texts[start], front, back })
  })
  return results
}

/** 按 issue 去重（incoming 覆盖 existing），结果按期号数值降序 */
export function mergeByIssue(existing, incoming) {
  const map = new Map()
  for (const item of existing) map.set(String(item.issue), item)
  for (const item of incoming) map.set(String(item.issue), item)
  return [...map.values()].sort((a, b) => Number(b.issue) - Number(a.issue))
}

/** 写 data/manifest.json = { updatedAt, ssqCount, dltCount } */
export function writeManifest(ssqCount, dltCount) {
  mkdirSync(DATA_DIR, { recursive: true })
  const manifest = {
    updatedAt: new Date().toISOString(),
    ssqCount,
    dltCount,
  }
  writeFileSync(join(DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
}

/** 抓取单个彩种全量历史（浏览器 UA，失败重试 2 次）；0 行或请求失败时抛错 */
export async function fetchHistory(type, attempt = 0) {
  let res
  try {
    res = await axios.get(HISTORY_URLS[type], {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      timeout: 30000,
      maxRedirects: 5,
    })
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)))
      return fetchHistory(type, attempt + 1)
    }
    throw err
  }
  const rows = type === 'ssq' ? parseSsqTable(res.data) : parseDltTable(res.data)
  if (rows.length === 0) {
    throw new Error(`${type}: parsed 0 rows (response ${String(res.data).length} bytes)`)
  }
  return rows
}

function readDataFile(name) {
  mkdirSync(DATA_DIR, { recursive: true })
  try {
    const parsed = JSON.parse(readFileSync(join(DATA_DIR, name), 'utf8'))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function main() {
  const [ssq, dlt] = await Promise.all(['ssq', 'dlt'].map((t) => fetchHistory(t)))
  const mergedSsq = mergeByIssue(readDataFile('ssq.json'), ssq)
  const mergedDlt = mergeByIssue(readDataFile('dlt.json'), dlt)
  writeFileSync(join(DATA_DIR, 'ssq.json'), JSON.stringify(mergedSsq, null, 2) + '\n')
  writeFileSync(join(DATA_DIR, 'dlt.json'), JSON.stringify(mergedDlt, null, 2) + '\n')
  writeManifest(mergedSsq.length, mergedDlt.length)
  console.log(`ssq: ${mergedSsq.length} (fetched ${ssq.length})`)
  console.log(`dlt: ${mergedDlt.length} (fetched ${dlt.length})`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
