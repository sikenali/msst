// 懒猫微锶 · 妙手神透（msst）— Cloudflare Pages Function
// 由 api/lottery.ts（Vercel serverless）移植而来：
//   - handler -> onRequest(context)，返回标准 Response
//   - 静态快照 data/*.json 改用 env.ASSETS.fetch('/data/<name>') 读取（构建时拷入 dist/data/）
//   - axios 显式用 fetch adapter（workerd 无 Node http）
import axios from 'axios';
import { load } from 'cheerio';

const SSQ_URL = 'https://datachart.500.com/ssq/history/history.shtml';
const DLT_URL = 'https://datachart.500.com/dlt/history/history.shtml';
const ALTERNATE_SSQ_URL = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=50';
const ALTERNATE_DLT_URL = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=dlt&issueCount=50';

const CACHE_DURATION = 86400000;
const RETRY_MAX = 2;
const REQUEST_TIMEOUT = 15000;
// 实时源过慢时先回退快照文件，确保响应落在前端 10s 超时之前
const LIVE_BUDGET_MS = 8000;

interface LotteryEntry {
  issue: string;
  red?: number[];
  blue?: number;
  front?: number[];
  back?: number[];
}
interface CacheEntry { data: LotteryEntry[]; timestamp: number; lastUpdated: string; }
interface Manifest { updatedAt?: string; ssqCount?: number; dltCount?: number; }
interface PicksData { generatedAt?: string; ssq?: { sets?: unknown[] }; dlt?: { sets?: unknown[] }; }

/** 限时等待实时数据：超时/出错返回 fallback，避免冷启动拖垮响应。 */
function withFallback<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(fallback); },
    );
  });
}

/**
 * 方法面板推导所需的最小历史期数（方法 9「九步组号法」需 ≥40 期冷热温口径）。
 * 500.com 主源单页解析后仅约 30 期，不足以满足；需用 cwl.gov.cn（50 期）补充。
 */
const METHOD_MIN_PERIODS = 40;

function normalizeIssue(code: string): string {
  return code.length > 5 ? code.slice(-5) : code;
}
function needsSupplement(primaryCount: number): boolean {
  return primaryCount < METHOD_MIN_PERIODS;
}
function selectBestData<T extends { issue: string }>(primary: T[], cwl: T[]): T[] {
  return cwl.length > primary.length ? cwl : primary;
}

// 静态快照通过 Pages ASSETS 读取（data/*.json 随构建拷贝进 dist/data/）
// 注意：env.ASSETS.fetch 需要完整 URL（相对路径会抛 Invalid URL）
async function loadJsonFromAssets<T>(env: any, name: string, fallback: T, baseUrl: string): Promise<T> {
  try {
    const res = await env.ASSETS.fetch(new URL(`/data/${name}`, baseUrl).toString());
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

let ssqCache: CacheEntry = { data: [], timestamp: 0, lastUpdated: '' };
let dltCache: CacheEntry = { data: [], timestamp: 0, lastUpdated: '' };

async function fetchWithRetry(url: string, attempt = 0): Promise<any> {
  try {
    return await axios.get(url, {
      adapter: 'fetch',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      timeout: REQUEST_TIMEOUT,
      maxRedirects: 5,
    });
  } catch (error) {
    if (attempt < RETRY_MAX) {
      console.log(`Retry ${attempt + 1}/${RETRY_MAX} for ${url}`);
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      return fetchWithRetry(url, attempt + 1);
    }
    throw error;
  }
}

function parseSSQHtml(html: string): LotteryEntry[] {
  try {
    const $ = load(html);
    const results: Array<{ issue: string; red: number[]; blue: number }> = [];

    $('tbody tr').each((_index, element) => {
      try {
        const cells = $(element).find('td');
        if (cells.length < 9) return;

        const issueEl = $(cells[0]).find('a').length > 0 ? $(cells[0]).find('a').text().trim() : $(cells[0]).text().trim();
        if (!issueEl || !/^\d{5,6}$/.test(issueEl)) return;

        const red: number[] = [];
        for (let i = 1; i <= 6; i++) {
          const numText = $(cells[i]).text().trim();
          const num = parseInt(numText, 10);
          if (!isNaN(num) && num >= 1 && num <= 33) red.push(num);
        }
        if (red.length !== 6) return;

        const blueText = $(cells[7]).text().trim();
        const blue = parseInt(blueText, 10);
        if (isNaN(blue) || blue < 1 || blue > 16) return;

        results.push({ issue: issueEl, red, blue });
      } catch (_e) {}
    });

    return results.slice(0, 50);
  } catch (error: any) {
    console.error('parseSSQHtml error:', error.message);
    return [];
  }
}

function parseDLTHtml(html: string): LotteryEntry[] {
  try {
    const $ = load(html);
    const results: Array<{ issue: string; front: number[]; back: number[] }> = [];

    $('tbody tr').each((_index, element) => {
      try {
        const cells = $(element).find('td');
        if (cells.length < 9) return;

        const issueEl = $(cells[0]).find('a').length > 0 ? $(cells[0]).find('a').text().trim() : $(cells[0]).text().trim();
        if (!issueEl || !/^\d{5,6}$/.test(issueEl)) return;

        const front: number[] = [];
        for (let i = 1; i <= 5; i++) {
          const num = parseInt($(cells[i]).text().trim(), 10);
          if (!isNaN(num) && num >= 1 && num <= 35) front.push(num);
        }
        if (front.length !== 5) return;

        const back: number[] = [];
        for (let i = 6; i <= 7; i++) {
          const num = parseInt($(cells[i]).text().trim(), 10);
          if (!isNaN(num) && num >= 1 && num <= 12) back.push(num);
        }
        if (back.length !== 2) return;

        results.push({ issue: issueEl, front, back });
      } catch (_e) {}
    });

    return results.slice(0, 50);
  } catch (error: any) {
    console.error('parseDLTHtml error:', error.message);
    return [];
  }
}

function parseSSQJson(data: any): LotteryEntry[] {
  try {
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.result) ? data.result : []);
    if (!arr.length) return [];
    return arr
      .filter((item: any) => item && typeof item === 'object')
      .map((item: any) => {
        const redStr = item.red || '';
        const red = redStr.split(',').map((n: string) => parseInt(n, 10)).filter((n: number) => !isNaN(n) && n >= 1 && n <= 33);
        const blue = parseInt(item.blue || '0', 10);
        return { issue: normalizeIssue(item.code || ''), red: red.length === 6 ? red : [], blue: blue >= 1 && blue <= 16 ? blue : 0 };
      })
      .filter((e: LotteryEntry) => e.issue && e.red?.length === 6 && e.blue && e.blue >= 1);
  } catch {
    return [];
  }
}

function parseDLTJson(data: any): LotteryEntry[] {
  try {
    if (!data || !Array.isArray(data)) return [];
    return data
      .map((item: any) => {
        const frontStr = item.front || '';
        const backStr = item.back || '';
        const front = frontStr.split(',').map((n: string) => parseInt(n, 10)).filter((n: number) => !isNaN(n) && n >= 1 && n <= 35);
        const back = backStr.split(',').map((n: string) => parseInt(n, 10)).filter((n: number) => !isNaN(n) && n >= 1 && n <= 12);
        return { issue: item.code || '', front: front.length === 5 ? front : [], back: back.length === 2 ? back : [] };
      })
      .filter((e: LotteryEntry) => e.issue && e.front?.length === 5 && e.back?.length === 2);
  } catch {
    return [];
  }
}

function fetchFallbackSSQ(): Promise<LotteryEntry[]> {
  return axios
    .get(ALTERNATE_SSQ_URL, {
      adapter: 'fetch',
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://www.cwl.gov.cn/' },
      timeout: 10000,
    })
    .then((res) => parseSSQJson(res.data));
}

function fetchFallbackDLT(): Promise<LotteryEntry[]> {
  return axios
    .get(ALTERNATE_DLT_URL, {
      adapter: 'fetch',
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
      timeout: 10000,
    })
    .then((res) => parseDLTJson(res.data));
}

async function fetchSSQData(): Promise<LotteryEntry[]> {
  const now = Date.now();
  if (now - ssqCache.timestamp < CACHE_DURATION && ssqCache.data.length > 0) {
    return ssqCache.data;
  }

  let data: LotteryEntry[] = [];
  try {
    const response = await fetchWithRetry(SSQ_URL);
    data = parseSSQHtml(response.data);
    if (data.length === 0) throw new Error('Parsed 0 entries');
  } catch (error: any) {
    console.error('SSQ primary source failed:', error.message);
  }

  if (needsSupplement(data.length)) {
    try {
      console.log('Supplementing SSQ with cwl.gov.cn (methods need >= 40 periods)...');
      const cwl = await fetchFallbackSSQ();
      data = selectBestData(data, cwl);
    } catch (error2: any) {
      console.error('SSQ cwl supplement failed:', error2.message);
    }
  }

  if (data.length > 0) {
    ssqCache = { data, timestamp: now, lastUpdated: new Date(now).toLocaleString('zh-CN') };
  }

  return data.length > 0 ? data : ssqCache.data;
}

async function fetchDLTData(): Promise<LotteryEntry[]> {
  const now = Date.now();
  if (now - dltCache.timestamp < CACHE_DURATION && dltCache.data.length > 0) {
    return dltCache.data;
  }

  let data: LotteryEntry[] = [];
  try {
    const response = await fetchWithRetry(DLT_URL);
    data = parseDLTHtml(response.data);
    if (data.length === 0) throw new Error('Parsed 0 entries');
  } catch (error: any) {
    console.error('DLT primary source failed:', error.message);
  }

  if (data.length === 0) {
    try {
      console.log('Falling back to cwl.gov.cn for DLT...');
      data = await fetchFallbackDLT();
    } catch (error2: any) {
      console.error('DLT fallback also failed:', error2.message);
    }
  }

  if (data.length > 0) {
    dltCache = { data, timestamp: now, lastUpdated: new Date(now).toLocaleString('zh-CN') };
  }

  return data.length > 0 ? data : dltCache.data;
}

export const onRequest: PagesFunction = async (context) => {
  const { request, env, params } = context;
  const url = new URL(request.url);

  const corsHeaders = {
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': '*',
  };
  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders },
    });

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed' }, 405);
  }

  // 路由：/api/ssq -> type=ssq；兼容旧 /api/lottery?type=x
  let type = ((params as any).type as string) || '';
  if (type === 'lottery') type = url.searchParams.get('type') || '';

  try {
    if (type === 'ssq') {
      const live = await withFallback(fetchSSQData(), LIVE_BUDGET_MS, [] as LotteryEntry[]);
      if (live.length > 0) {
        return json({
          success: true,
          data: live,
          count: live.length,
          lastUpdated: ssqCache.lastUpdated,
          cached: Date.now() - ssqCache.timestamp < CACHE_DURATION,
          servedFrom: 'live',
        });
      }
      const fileData = await loadJsonFromAssets<LotteryEntry[]>(env, 'ssq.json', [], url.origin);
      if (fileData.length > 0) {
        const manifest = await loadJsonFromAssets<Manifest>(env, 'manifest.json', {}, url.origin);
        return json({
          success: true,
          data: fileData,
          count: fileData.length,
          lastUpdated: manifest.updatedAt ?? '',
          cached: true,
          servedFrom: 'file',
        });
      }
      return json({ success: true, data: [], count: 0, lastUpdated: '', servedFrom: 'none' });
    }

    if (type === 'dlt') {
      const live = await withFallback(fetchDLTData(), LIVE_BUDGET_MS, [] as LotteryEntry[]);
      if (live.length > 0) {
        return json({
          success: true,
          data: live,
          count: live.length,
          lastUpdated: dltCache.lastUpdated,
          cached: Date.now() - dltCache.timestamp < CACHE_DURATION,
          servedFrom: 'live',
        });
      }
      const fileData = await loadJsonFromAssets<LotteryEntry[]>(env, 'dlt.json', [], url.origin);
      if (fileData.length > 0) {
        const manifest = await loadJsonFromAssets<Manifest>(env, 'manifest.json', {}, url.origin);
        return json({
          success: true,
          data: fileData,
          count: fileData.length,
          lastUpdated: manifest.updatedAt ?? '',
          cached: true,
          servedFrom: 'file',
        });
      }
      return json({ success: true, data: [], count: 0, lastUpdated: '', servedFrom: 'none' });
    }

    if (type === 'picks') {
      const picks = await loadJsonFromAssets<PicksData | null>(env, 'picks.json', null, url.origin);
      if (picks && typeof picks === 'object') {
        return json({ success: true, data: picks });
      }
      return json({ success: false, error: '每日一荐暂未生成' });
    }

    if (type === 'refresh') {
      ssqCache = { data: [], timestamp: 0, lastUpdated: '' };
      dltCache = { data: [], timestamp: 0, lastUpdated: '' };
      await Promise.all([fetchSSQData(), fetchDLTData()]);
      return json({ success: true, message: '数据已刷新' });
    }

    if (type === 'health') {
      const picks = await loadJsonFromAssets<PicksData | null>(env, 'picks.json', null, url.origin);
      const hasPicks = picks !== null && typeof picks === 'object';
      return json({
        success: true,
        ssq: { entries: ssqCache.data.length, lastUpdated: ssqCache.lastUpdated },
        dlt: { entries: dltCache.data.length, lastUpdated: dltCache.lastUpdated },
        picks: {
          generatedAt: hasPicks ? picks.generatedAt ?? null : null,
          ssqSets: hasPicks ? picks.ssq?.sets?.length ?? 0 : 0,
          dltSets: hasPicks ? picks.dlt?.sets?.length ?? 0 : 0,
        },
        servedFrom: hasPicks ? 'file' : 'live',
      });
    }

    return json({ success: false, error: 'Invalid type. Use "ssq", "dlt", "picks", "refresh", or "health"' }, 400);
  } catch (error: any) {
    console.error('API error:', error.message);
    return json({ success: false, error: '获取数据失败，请稍后重试' }, 500);
  }
};
