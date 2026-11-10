// IndexNow 순수 함수. 키는 env.INDEXNOW_KEY 만 사용한다. 없으면 기능은 꺼지고 호출자는 아무것도 보내지 않는다.
// 제출 주소는 하나다. https://api.indexnow.org/indexnow 가 Bing·네이버·Yandex·Seznam 에 나눠 준다.

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_BATCH = 10000;
export const SITEMAP_INDEX_AT = 45000;

const KEY_RE = /^[A-Za-z0-9-]{8,128}$/;

export function indexnowKey(env) {
  const raw = env && env.INDEXNOW_KEY != null ? String(env.INDEXNOW_KEY).trim() : '';
  return KEY_RE.test(raw) ? raw : '';
}

export function indexnowKeyBody(env, pathname) {
  const key = indexnowKey(env);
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
  const urlList = indexnowDedupe((opts && opts.urlList) || []).slice(0, INDEXNOW_BATCH);
  if (!key || !urlList.length) return {status: 0, ok: false, skipped: true, count: 0, reason: !key ? 'off' : 'empty'};
  const host = opts.host;
  const body = JSON.stringify({
    host,
    key,
    keyLocation: opts.keyLocation || ('https://' + host + '/' + key + '.txt'),
    urlList,
  });
  try {
    const r = await fetchFn(INDEXNOW_ENDPOINT, {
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

export function sitemapIncludeStatic(path, html) {
  if (!path || typeof path !== 'string') return false;
  if (path.includes('?') || path.includes('#')) return false;
  if (/demo/i.test(path)) return false;
  if (path.startsWith('/admin') || path.startsWith('/api') || path.startsWith('/auth')) return false;
  if (path.startsWith('/blog/draft') || path.startsWith('/blog/_review')) return false;
  if (html && /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(html)) return false;
  return true;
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(a) && /^\d{4}-\d{2}-\d{2}$/.test(b)) return a > b ? a : b;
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
