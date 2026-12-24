const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const SSQ_URL = 'https://datachart.500.com/ssq/history/history.shtml';
const DLT_URL = 'https://datachart.500.com/dlt/history/history.shtml';
const CWL_SSQ_URL = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=50';

/** 方法面板推导所需的最小历史期数（方法 9「九步组号法」需 ≥40 期冷热温口径）。 */
const METHOD_MIN_PERIODS = 40;

/** 把 cwl 的 7 位期号（2026146）归一为 500.com 的 5 位展示期号（26146），保持下游展示不变。仅用于 cwl 7 位期号（slice(-5) 有意取后 5 位）。 */
function normalizeIssue(code) {
  return code.length > 5 ? code.slice(-5) : code;
}

/** 主源期数不足以支撑方法面板时，是否需拉取 cwl 补充。 */
function needsSupplement(primaryCount) {
  return primaryCount < METHOD_MIN_PERIODS;
}

/** 取期数更多的数据源；并列时保留主源（500.com 为名义主源）。 */
function selectBestData(primary, cwl) {
  return cwl.length > primary.length ? cwl : primary;
}

let ssqCache = { data: [], timestamp: 0 };
let dltCache = { data: [], timestamp: 0 };
const CACHE_DURATION = 86400000;
// 实时源过慢时先回退快照文件，确保响应落在前端 10s 超时之前
const LIVE_BUDGET_MS = 8000;

function withFallback(promise, ms, fallback) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(fallback); }
    );
  });
}

const dataDir = path.join(__dirname, '..', 'data');

// 每请求读一次，无模块级缓存；任何错误（缺文件/坏 JSON）返回 fallback
function loadDataFile(name, fallback) {
  try {
    const raw = fs.readFileSync(path.join(dataDir, name), 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parseSSQHtml(html) {
  const $ = cheerio.load(html);
  const results = [];
  
  $('table tr').each((index, element) => {
    const cells = $(element).find('td');
    if (cells.length < 9) return;
    
    const issue = $(cells[0]).text().trim();
    if (!issue || !/^\d{5,6}$/.test(issue)) return;
    
    const red = [];
    for (let i = 1; i <= 6; i++) {
      const num = parseInt($(cells[i]).text().trim(), 10);
      if (!isNaN(num) && num >= 1 && num <= 33) {
        red.push(num);
      }
    }
    if (red.length !== 6) return;
    
    const blue = parseInt($(cells[7]).text().trim(), 10);
    if (isNaN(blue) || blue < 1 || blue > 16) return;
    
    results.push({
      issue,
      red,
      blue
    });
  });
  
  return results.slice(0, 50);
}

function parseSSQJson(data) {
  try {
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.result) ? data.result : []);
    if (!arr.length) return [];
    return arr
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
      const redStr = item.red || '';
      const red = redStr.split(',').map((n) => parseInt(n, 10)).filter((n) => !isNaN(n) && n >= 1 && n <= 33);
      const blue = parseInt(item.blue || '0', 10);
      return { issue: normalizeIssue(item.code || ''), red: red.length === 6 ? red : [], blue: blue >= 1 && blue <= 16 ? blue : 0 };
    }).filter((e) => e.issue && e.red && e.red.length === 6 && e.blue && e.blue >= 1);
  } catch (error) {
    console.error('parseSSQJson error:', error.message);
    return [];
  }
}

function parseDLTHtml(html) {
  const $ = cheerio.load(html);
  const results = [];
  
  $('table tr').each((index, element) => {
    const cells = $(element).find('td');
    if (cells.length < 9) return;
    
    const issue = $(cells[0]).text().trim();
    if (!issue || !/^\d{5,6}$/.test(issue)) return;
    
    const front = [];
    for (let i = 1; i <= 5; i++) {
      const num = parseInt($(cells[i]).text().trim(), 10);
      if (!isNaN(num) && num >= 1 && num <= 35) {
        front.push(num);
      }
    }
    if (front.length !== 5) return;
    
    const back = [];
    for (let i = 6; i <= 7; i++) {
      const num = parseInt($(cells[i]).text().trim(), 10);
      if (!isNaN(num) && num >= 1 && num <= 12) {
        back.push(num);
      }
    }
    if (back.length !== 2) return;
    
    results.push({
      issue,
      front,
      back
    });
  });
  
  return results.slice(0, 50);
}

async function fetchSSQData() {
  const now = Date.now();
  if (now - ssqCache.timestamp < CACHE_DURATION && ssqCache.data.length > 0) {
    return ssqCache.data;
  }
  
  let data = [];
  try {
    const response = await axios.get(SSQ_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 10000
    });
    
    data = parseSSQHtml(response.data);
  } catch (error) {
    console.error('Failed to fetch SSQ data:', error.message);
  }
  
  // 500.com 单页仅约 30 期，方法 9 需 ≥40 期 → 用 cwl.gov.cn（50 期）补充。
  if (needsSupplement(data.length)) {
    try {
      console.log('Supplementing SSQ with cwl.gov.cn (methods need >= 40 periods)...');
      const cwlResponse = await axios.get(CWL_SSQ_URL, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://www.cwl.gov.cn/' },
        timeout: 10000
      });
      const cwl = parseSSQJson(cwlResponse.data);
      data = selectBestData(data, cwl);
    } catch (error) {
      console.error('SSQ cwl supplement failed:', error.message);
    }
  }
  
  if (data.length > 0) {
    ssqCache = { data, timestamp: now };
  }
  
  return data.length > 0 ? data : ssqCache.data;
}

async function fetchDLTData() {
  const now = Date.now();
  if (now - dltCache.timestamp < CACHE_DURATION && dltCache.data.length > 0) {
    return dltCache.data;
  }
  
  try {
    const response = await axios.get(DLT_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 10000
    });
    
    const data = parseDLTHtml(response.data);
    if (data.length > 0) {
      dltCache = { data, timestamp: now };
    }
    
    return data;
  } catch (error) {
    console.error('Failed to fetch DLT data:', error.message);
    return dltCache.data.length > 0 ? dltCache.data : [];
  }
}

app.get('/api/ssq', async (req, res) => {
  try {
    // 实时优先（服务端 24h 内存缓存内秒回），确保展示最新开奖；不可用再回退快照文件
    const data = await withFallback(fetchSSQData(), LIVE_BUDGET_MS, []);
    if (data.length > 0) {
      return res.json({
        success: true,
        data,
        count: data.length,
        lastUpdated: new Date(ssqCache.timestamp).toLocaleString('zh-CN'),
        servedFrom: 'live'
      });
    }
    const fileData = loadDataFile('ssq.json', []);
    if (Array.isArray(fileData) && fileData.length > 0) {
      const manifest = loadDataFile('manifest.json', {});
      return res.json({
        success: true,
        data: fileData,
        count: fileData.length,
        lastUpdated: manifest.updatedAt ?? '',
        cached: true,
        servedFrom: 'file'
      });
    }
    res.json({ success: true, data: [], count: 0, lastUpdated: '', servedFrom: 'none' });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.get('/api/dlt', async (req, res) => {
  try {
    // 实时优先（服务端 24h 内存缓存内秒回），确保展示最新开奖；不可用再回退快照文件
    const data = await withFallback(fetchDLTData(), LIVE_BUDGET_MS, []);
    if (data.length > 0) {
      return res.json({
        success: true,
        data,
        count: data.length,
        lastUpdated: new Date(dltCache.timestamp).toLocaleString('zh-CN'),
        servedFrom: 'live'
      });
    }
    const fileData = loadDataFile('dlt.json', []);
    if (Array.isArray(fileData) && fileData.length > 0) {
      const manifest = loadDataFile('manifest.json', {});
      return res.json({
        success: true,
        data: fileData,
        count: fileData.length,
        lastUpdated: manifest.updatedAt ?? '',
        cached: true,
        servedFrom: 'file'
      });
    }
    res.json({ success: true, data: [], count: 0, lastUpdated: '', servedFrom: 'none' });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.get('/api/picks', (req, res) => {
  // 只读 data/picks.json，不读 ssq/dlt，也不走网络
  const picks = loadDataFile('picks.json', null);
  if (picks && typeof picks === 'object') {
    return res.json({ success: true, data: picks });
  }
  res.json({ success: false, error: '每日一荐暂未生成' });
});

app.get('/api/refresh', async (req, res) => {
  try {
    ssqCache = { data: [], timestamp: 0 };
    dltCache = { data: [], timestamp: 0 };
    
    await Promise.all([fetchSSQData(), fetchDLTData()]);
    
    res.json({
      success: true,
      message: '数据已刷新'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.get('/api/health', (req, res) => {
  const picks = loadDataFile('picks.json', null);
  const hasPicks = picks !== null && typeof picks === 'object';
  const ssqFile = loadDataFile('ssq.json', []);
  const dltFile = loadDataFile('dlt.json', []);
  const manifest = loadDataFile('manifest.json', {});
  const ssqFrom = Array.isArray(ssqFile) && ssqFile.length > 0;
  const dltFrom = Array.isArray(dltFile) && dltFile.length > 0;
  res.json({
    success: true,
    ssq: {
      entries: ssqFrom ? ssqFile.length : ssqCache.data.length,
      lastUpdated: ssqFrom ? (manifest.updatedAt ?? '') : new Date(ssqCache.timestamp).toLocaleString('zh-CN')
    },
    dlt: {
      entries: dltFrom ? dltFile.length : dltCache.data.length,
      lastUpdated: dltFrom ? (manifest.updatedAt ?? '') : new Date(dltCache.timestamp).toLocaleString('zh-CN')
    },
    picks: {
      generatedAt: hasPicks ? picks.generatedAt ?? null : null,
      ssqSets: hasPicks ? picks.ssq?.sets?.length ?? 0 : 0,
      dltSets: hasPicks ? picks.dlt?.sets?.length ?? 0 : 0
    },
    servedFrom: hasPicks ? 'file' : 'live'
  });
});

async function refreshAllData() {
  console.log('[调度] 开始刷新所有数据...');
  ssqCache = { data: [], timestamp: 0 };
  dltCache = { data: [], timestamp: 0 };
  await Promise.all([fetchSSQData(), fetchDLTData()]);
  console.log('[调度] 数据刷新完成');
}

function scheduleMidnightRefresh() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setDate(midnight.getDate() + 1);
  midnight.setHours(0, 0, 0, 0);
  const delay = midnight.getTime() - now.getTime();

  console.log(`[调度] 距下次自动更新还有 ${Math.round(delay / 1000 / 60)} 分钟`);
  setTimeout(async () => {
    await refreshAllData();
    setInterval(refreshAllData, 86400000);
  }, delay);
}

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
  scheduleMidnightRefresh();
});

module.exports = app;
