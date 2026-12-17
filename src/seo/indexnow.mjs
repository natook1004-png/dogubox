// IndexNow 순수 함수.
// 키: 대시보드 변수 INDEXNOW_KEY 가 있으면 그것. 없으면 호출자가 넘긴 공개 키(빌드의 BLOG_IDXN_KEY)로 계속 동작한다. 둘 다 없으면 끈다.
// 전송: 네이버 직접 주소가 우선(운영에서 200). Bing·공용 주소는 한 번에 50개(429를 피하려고). 기록 키 이름은 idxn_site.

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_NAVER = 'https://searchadvisor.naver.com/indexnow';
export const INDEXNOW_BING = 'https://www.bing.com/indexnow';
export const INDEXNOW_ENDS = [
  ['네이버', INDEXNOW_NAVER, 10000],
  ['Bing', INDEXNOW_BING, 50],
  ['공용', INDEXNOW_ENDPOINT, 50],
];
export const INDEXNOW_BATCH = 10000;
export const SITEMAP_INDEX_AT = 45000;
export const SITEMAP_LANG_PREFIXES = ['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi'];

const KEY_RE = /^[A-Za-z0-9-]{8,128}$/;

function indexnowNormalizeKey(raw) {
  const s = raw == null ? '' : String(raw).trim();
  return KEY_RE.test(s) ? s : '';
}

export function indexnowKeyInfo(env, fallback) {
  const fromEnv = indexnowNormalizeKey(env && env.INDEXNOW_KEY);
  if (fromEnv) return {key: fromEnv, source: 'INDEXNOW_KEY'};
  let fb = fallback;
  if (fb == null) {
    try { fb = typeof BLOG_IDXN_KEY !== 'undefined' ? BLOG_IDXN_KEY : ''; } catch (e) { fb = ''; }
  }
  const built = indexnowNormalizeKey(fb);
  if (built) return {key: built, source: '기본 공개 키'};
  return {key: '', source: '없음'};
}

export function indexnowKey(env, fallback) {
  return indexnowKeyInfo(env, fallback).key;
}

export function indexnowKeyBody(env, pathname, fallback) {
  const key = indexnowKey(env, fallback);
  if (!key) return null;
  return pathname === '/' + key + '.txt' ? key : null;
}

export function xmlEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));
}

export function indexnowDedupe(urls) {
  const out = [];
  const seen = new Set();
  for (const raw of urls || []) {
    let url;
    try { url = new URL(String(raw || '').trim()); } catch (e) { continue; }
    if (url.protocol !== 'https:') continue;
    if (url.search || url.hash) continue;
    const path = url.pathname || '/';
    if (path.startsWith('/admin') || path.startsWith('/api') || path.startsWith('/auth')) continue;
    if (path.startsWith('/blog/draft') || path.startsWith('/blog/_review')) continue;
    if (/demo/i.test(path)) continue;
    const last = path.split('/').filter(Boolean).pop() || '';
    const slash = path === '/' || path.endsWith('/') || last.includes('.') ? path : path + '/';
    const norm = url.origin + slash;
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function indexnowDiff(current, previous) {
  const prev = previous || {};
  const urls = [];
  for (const row of current || []) {
    if (!row || !row.url) continue;
    if (String(prev[row.url] == null ? '' : prev[row.url]) !== String(row.lastmod || '')) urls.push(row.url);
  }
  return indexnowDedupe(urls);
}

export function indexnowBatches(urls, size) {
  const n = Math.max(1, Math.min(Number(size) || INDEXNOW_BATCH, INDEXNOW_BATCH));
  const list = indexnowDedupe(urls);
  const batches = [];
  for (let i = 0; i < list.length; i += n) batches.push(list.slice(i, i + n));
  return batches;
}

export function indexnowShouldSend(state, now, opt) {
  const o = opt || {};
  if (o.force) return true;
  const at = state && state.at ? Date.parse(state.at) : 0;
  if (!at || Number.isNaN(at)) return true;
  const wait = state && state.status === 429 ? 30 * 60 * 1000 : 15 * 60 * 1000;
  if (o.cron) return !(state && state.status === 429) || (now - at) >= wait;
  return (now - at) >= wait;
}

export function indexnowExpandLocales(urls, altByPath) {
  const out = [];
  for (const u of urls || []) {
    let path = '';
    try { path = new URL(u).pathname || '/'; } catch (e) { continue; }
    if (path !== '/' && !path.endsWith('/') && !path.split('/').pop().includes('.')) path += '/';
    const alts = altByPath && altByPath[path];
    if (alts && alts.length) {
      for (const pair of alts) out.push(Array.isArray(pair) ? pair[1] : pair);
    } else out.push(u);
  }
  return indexnowDedupe(out);
}

export function indexnowResponseText(result) {
  if (!result) return '';
  if (result.skipped && result.reason) return String(result.reason);
  const bits = [String(result.status || 0)];
  if (result.ok) bits.push('접수');
  else if (result.status === 429) bits.push('잠시 뒤 다시');
  else if (result.status >= 400) bits.push('거절');
  else if (!result.status) bits.push('실패');
  if (result.count) bits.push(String(result.count) + '개');
  if (result.error) bits.push(String(result.error).slice(0, 120));
  else if (result.body) bits.push(String(result.body).slice(0, 120));
  return bits.join(' ');
}

export function indexnowRecord(state, submitted, lastmods, result, nowIso) {
  const prev = state && typeof state === 'object' ? state : {};
  const next = {
    urls: Object.assign({}, prev.urls || {}),
    at: nowIso,
    count: result && result.count || 0,
    status: result && result.status || 0,
    response: indexnowResponseText(result),
  };
  if (result && result.ok) {
    const day = String(nowIso || '').slice(0, 10);
    for (const u of submitted || []) next.urls[u] = (lastmods && lastmods[u]) || day;
  }
  return next;
}

export async function indexnowPost(fetchImpl, opts) {
  const fetchFn = fetchImpl || fetch;
  const key = String((opts && opts.key) || '');
  const limit = Math.max(1, Math.min(Number(opts && opts.limit) || INDEXNOW_BATCH, INDEXNOW_BATCH));
  const urlList = indexnowDedupe((opts && opts.urlList) || []).slice(0, limit);
  if (!key || !urlList.length) return {status: 0, ok: false, skipped: true, count: 0, reason: !key ? 'off' : 'empty'};
  const host = opts.host;
  const endpoint = (opts && opts.endpoint) || INDEXNOW_ENDPOINT;
  const body = JSON.stringify({
    host,
    key,
    keyLocation: opts.keyLocation || ('https://' + host + '/' + key + '.txt'),
    urlList,
  });
  try {
    const r = await fetchFn(endpoint, {
      method: 'POST',
      headers: {'content-type': 'application/json; charset=utf-8'},
      body,
    });
    let text = '';
    try { text = await r.text(); } catch (e) { text = ''; }
    if (key) text = text.split(key).join('[key]');
    text = text.slice(0, 180);
    const status = r.status;
    return {status, ok: status === 200 || status === 202, retry: status === 429, count: urlList.length, body: text};
  } catch (e) {
    return {status: 0, ok: false, retry: true, count: urlList.length, error: String((e && e.message) || e).slice(0, 160)};
  }
}

// 사용법·FAQ 없이 입력 폼만 있는 ERP 위성·mock 페이지: 채워지기 전까지 사이트맵에서 제외(페이지는 그대로 둠)
export const SITEMAP_THIN_PATHS = ['/slack-webhook/', '/crm-erp-sync/', '/schema-validator/'];
// 중복 블로그 주제: 옛 글 -> 대표 글(더 길고 최근 글). 옛 글은 삭제하지 않고 canonical·내부 링크로 대표 글을 가리키며 사이트맵에서만 뺀다.
export const BLOG_CANONICAL = {
  '/blog/labor-contract-2027-guide/': '/blog/labor-contract-2027-guide-457/',
  '/blog/write-incident-report-guide/': '/blog/write-incident-report-guide-0af/',
  '/blog/merge-resident-registration-pdf/': '/blog/merge-resident-registration-pdf-975/',
};

export function sitemapIncludeStatic(path, html, langCodes) {
  if (!path || typeof path !== 'string') return false;
  if (path.includes('?') || path.includes('#')) return false;
  if (/demo/i.test(path)) return false;
  if (path.startsWith('/admin') || path.startsWith('/api') || path.startsWith('/auth')) return false;
  if (path.startsWith('/blog/draft') || path.startsWith('/blog/_review')) return false;
  if (SITEMAP_THIN_PATHS.indexOf(path) >= 0) return false;
  const codes = langCodes || SITEMAP_LANG_PREFIXES;
  const first = path.split('/').filter(Boolean)[0] || '';
  if (codes.indexOf(first) >= 0) return false;
  if (html && /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(html)) return false;
  return true;
}

export function indexnowPath(url) {
  try {
    const u = new URL(String(url || ''));
    const path = u.pathname || '/';
    if (path === '/' || path.endsWith('/')) return path;
    const last = path.split('/').pop() || '';
    return last.includes('.') ? path : path + '/';
  } catch (e) { return ''; }
}

export function indexnowNormalizeState(raw) {
  const state = raw && typeof raw === 'object' ? raw : {};
  const eng = Object.assign({}, state.eng || {});
  if (!Array.isArray(eng['네이버']) && Array.isArray(state.sent)) eng['네이버'] = state.sent.slice();
  for (const name of ['네이버', 'Bing', '공용']) if (!Array.isArray(eng[name])) eng[name] = [];
  return {
    eng,
    lastmod: Object.assign({}, state.lastmod || {}),
    at: state.at || '',
    last: state.last || state.response || '',
    response: state.response || state.last || '',
    count: state.count || 0,
  };
}

export function indexnowRows(entries) {
  return (entries || []).map(e => {
    const url = e.url || e.loc || '';
    return {url, path: e.path || indexnowPath(url), lastmod: String(e.lastmod || '')};
  }).filter(e => e.url && e.path);
}

export function indexnowPlan(entries, state, opt) {
  const st = indexnowNormalizeState(state);
  const rows = indexnowRows(entries);
  const o = opt || {};
  const only = o.only ? new Set(indexnowDedupe(o.only)) : null;
  const plans = [];
  for (const [name, endpoint, cap] of INDEXNOW_ENDS) {
    const done = new Set(o.all ? [] : (st.eng[name] || []));
    const urls = [];
    for (const e of rows) {
      if (only && !only.has(e.url)) continue;
      const prev = Object.prototype.hasOwnProperty.call(st.lastmod, e.path) ? st.lastmod[e.path] : null;
      const changed = prev != null && String(prev) !== e.lastmod;
      if (only || o.all || !done.has(e.path) || changed) urls.push(e.url);
    }
    plans.push({name, endpoint, cap, urls: indexnowDedupe(urls).slice(0, cap)});
  }
  return plans;
}

export function indexnowRemember(state, engine, sentUrls, entries, keepPaths, replace) {
  const st = indexnowNormalizeState(state);
  const byUrl = {};
  for (const e of indexnowRows(entries)) byUrl[e.url] = e;
  const have = new Set(replace ? [] : (st.eng[engine] || []));
  for (const u of sentUrls || []) {
    const e = byUrl[u];
    if (!e) continue;
    have.add(e.path);
    st.lastmod[e.path] = e.lastmod;
  }
  const keep = keepPaths ? new Set(keepPaths) : null;
  st.eng[engine] = [...have].filter(p => !keep || keep.has(p));
  return st;
}

export function sitemapKoPath(path, langCodes) {
  const codes = langCodes || ['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi'];
  const parts = String(path || '/').split('/').filter(Boolean);
  if (parts.length && codes.indexOf(parts[0]) >= 0) {
    const rest = parts.slice(1).join('/');
    return rest ? '/' + rest + '/' : '/';
  }
  if (!path || path === '/') return '/';
  return path.endsWith('/') ? path : path + '/';
}

export function pickLastmod(gitDate, kvDate, fallback) {
  const a = String(gitDate || '').slice(0, 10);
  const b = String(kvDate || '').slice(0, 10);
  const f = String(fallback || '').slice(0, 10);
  // git 실제 변경일이 있으면 그것을 쓴다. KV 날짜는 전역 템플릿 변경 때 전 페이지가 오늘로 오염될 수 있어 git이 없을 때만 쓴다.
  if (/^\d{4}-\d{2}-\d{2}$/.test(a)) return a;
  if (/^\d{4}-\d{2}-\d{2}$/.test(b)) return b;
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : '';
}

export function sitemapUrlset(entries) {
  const body = (entries || []).map(e => {
    let x = '<url><loc>' + xmlEsc(e.loc) + '</loc>';
    const lm = String(e.lastmod || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(lm)) x += '<lastmod>' + xmlEsc(lm) + '</lastmod>';
    for (const pair of e.alternates || []) {
      const hl = Array.isArray(pair) ? pair[0] : '';
      const href = Array.isArray(pair) ? pair[1] : '';
      if (!hl || !href) continue;
      x += '<xhtml:link rel="alternate" hreflang="' + xmlEsc(hl) + '" href="' + xmlEsc(href) + '"/>';
    }
    return x + '</url>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + body + '</urlset>';
}

export function sitemapIndex(origin, parts) {
  const o = String(origin || '').replace(/\/$/, '');
  const body = (parts || []).map(p => '<sitemap><loc>' + xmlEsc(o + '/' + p.name) + '</loc>' + (p.lastmod ? '<lastmod>' + xmlEsc(p.lastmod) + '</lastmod>' : '') + '</sitemap>').join('');
  return '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + body + '</sitemapindex>';
}

export function sitemapDocument(origin, entries) {
  const list = entries || [];
  if (list.length <= SITEMAP_INDEX_AT) return {index: false, xml: sitemapUrlset(list), parts: []};
  const parts = [];
  const meta = [];
  for (let i = 0; i < list.length; i += SITEMAP_INDEX_AT) {
    const chunk = list.slice(i, i + SITEMAP_INDEX_AT);
    parts.push(sitemapUrlset(chunk));
    const lm = chunk.map(e => e.lastmod || '').filter(Boolean).sort().pop() || '';
    meta.push({name: 'sitemap-' + parts.length + '.xml', lastmod: lm});
  }
  return {index: true, xml: sitemapIndex(origin, meta), parts};
}

export function parseSitemapXml(xml) {
  const entries = [];
  const re = /<url>([\s\S]*?)<\/url>/gi;
  let m;
  const s = String(xml || '');
  while ((m = re.exec(s))) {
    const block = m[1];
    const loc = ((block.match(/<loc>([\s\S]*?)<\/loc>/i) || [])[1] || '').replace(/&amp;/g, '&').trim();
    const lastmod = ((block.match(/<lastmod>([\s\S]*?)<\/lastmod>/i) || [])[1] || '').trim().slice(0, 10);
    if (loc) entries.push({url: loc, lastmod});
  }
  return entries;
}

export const AI_BOTS = [
  'OAI-SearchBot', 'GPTBot', 'ChatGPT-User',
  'PerplexityBot', 'Perplexity-User',
  'ClaudeBot', 'Claude-SearchBot',
  'Google-Extended', 'Applebot-Extended',
  'Bingbot', 'Yeti', 'NaverBot', 'Daumoa',
];

export function robotsTxt(origin) {
  const o = String(origin || 'https://dogubox.kr').replace(/\/$/, '');
  const rules = [
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /auth/',
    'Disallow: /blog/draft/',
    'Disallow: /blog/_review/',
    'Disallow: /*?demo=',
  ];
  const star = ['User-agent: *'].concat(rules).join('\n');
  const ai = AI_BOTS.map(b => 'User-agent: ' + b).concat(rules).join('\n');
  return star + '\n\n' + ai + '\n\nSitemap: ' + o + '/sitemap.xml\n\n#DaumWebMasterTool:da7d966be04ad9ef85cc54b327536e12e63670ef762ba3b03a69c77a66e83285:rxMAIPpDJGq/yeiwYrtIMA==\n';
}
