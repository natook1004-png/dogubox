import { iaiExtraHtml, iaiExtraScript, iaiRouteExtra, iaiReadHealth } from './internal-ai-ext.mjs';
import { iaiWorkflowHtml, iaiWorkflowScript, iaiRouteWorkflows, iaiWorkflowStatus } from './internal-workflows.mjs';
// 운영자 전용 Workers AI 초안 (2026-11-10).
// 공개 페이지·블로그 게시·Q&A 등록·삭제를 하지 않는다. 장부(ledger)·구글 시트·USERS 는 읽지도 쓰지도 않는다.
// 모델 아이디는 이 파일의 IAI_MODELS 만 본다.
// 요금·한도(2026-10-20 문서): https://developers.cloudflare.com/workers-ai/platform/pricing/
//   무료 할당 10,000 뉴런/일, 매일 00:00 UTC 초기화. 그 이상은 Workers Paid 에서 1,000 뉴런당 $0.011.
//   호출 상한(기본 40회/UTC일)은 그 무료 할당을 넘기지 않게 두는 우리 쪽 제한이다.
// llama-3.2-3b-instruct 는 2026-11-20 폐기 예정이라 쓰지 않는다.

export const IAI_NEURON_FREE_PER_DAY = 10000;
export const IAI_NEURON_RESET = '00:00 UTC';
export const IAI_DAY_CAP_DEFAULT = 40;
export const IAI_LOCALES = ['en', 'es', 'hi', 'id', 'ja', 'pt', 'zh-cn', 'zh-tw'];
export const IAI_MODELS = {
  fast: '@cf/ibm-granite/granite-4.0-h-micro',
  draft: '@cf/mistralai/mistral-small-3.1-24b-instruct',
  // 대체 텍스트용. 2026-11-05 폐기 목록에 없는 비전 모델. llava-1.5 는 그 목록에 있어 쓰지 않는다.
  vision: '@cf/meta/llama-3.2-11b-vision-instruct'
};
const IAI_CHAIN = {
  fast: [IAI_MODELS.fast, IAI_MODELS.draft],
  draft: [IAI_MODELS.draft, IAI_MODELS.fast]
};
export const IAI_TITLE_MAX = 60;
export const IAI_DESC_MAX = 160;
export const IAI_KNOWN_PDF_MERGE = '끌어서 또는 ↑↓ 버튼으로 순서를 바꿀 수 있습니다. 쪽 칸에 "1-3, 5"처럼 쓰면 그 쪽만 넣습니다.';
// i18n/lang_head.py L10N_SLUGS 와 같은 목록. hreflang 이 있어야 하는 한국어 경로.
export const IAI_L10N_SLUGS = ['pdf-merge', 'pdf-split', 'pdf-organize', 'pdf-compress', 'pdf-sign', 'pdf-watermark', 'image-to-pdf', 'pdf-to-image', 'pdf-to-text', 'pdf-unlock', 'pdf-protect', 'pdf-to-word', 'word-to-pdf', 'pdf-to-ppt', 'pdf-to-excel', 'excel-to-pdf', 'heic-to-jpg', 'image-compress', 'image-resize', 'image-convert', 'image-crop', 'stamp-transparent', 'remove-background-color', 'image-watermark', 'exif-remove', 'image-dpi', 'svg-to-png', 'gif-maker', 'image-viewer'];
export const IAI_HREFLANG_PATHS = ['/'].concat(IAI_L10N_SLUGS.map(s => '/' + s + '/'));
const IAI_QNA_CATS = ['pdf', 'image', 'convert', 'stamp', 'write', 'keyword', 'etc'];
const IAI_QNA_BAN = /(카지노|바카라|토토|슬롯|도박|먹튀|대출|급전|성인|출장|조건만남|비아그라|코인\s*리딩|리딩방|텔레그램\s*@|홀덤|폰테크|작업대출)/i;
const IAI_OFFICIAL = ['gov.kr', 'go.kr', 'nhis.or.kr', 'nps.or.kr', 'safedriving.or.kr', 'kca.go.kr', 'help.naver.com', 'sell.smartstore.naver.com', 'searchad.naver.com', 'datalab.naver.com', 'wing.coupang.com', 'support.google.com', 'support.apple.com', 'helpx.adobe.com', 'hancom.com', 'support.microsoft.com', 'hometax.go.kr'];
const IAI_H = {
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY'
};

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function iaiUtcDay(now) { return new Date(now == null ? Date.now() : now).toISOString().slice(0, 10); }
export function iaiKstDay(now) { return new Date((now == null ? Date.now() : now) + 9 * 3600e3).toISOString().slice(0, 10); }

const iaiUse = new Map();
export function iaiResetForTests() { iaiUse.clear(); }

function iaiSecret(env) {
  const t = env && typeof env.ADMIN_TOKEN === 'string' ? env.ADMIN_TOKEN.trim() : '';
  return t.length >= 16 && t.length <= 200 ? t : '';
}
function iaiCap(env) {
  const n = parseInt(env && env.ADMIN_AI_DAY_CAP, 10);
  if (!n || n < 1) return IAI_DAY_CAP_DEFAULT;
  return Math.min(n, 200);
}
export function iaiClean(s, n) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
}
function iaiSlug(s) {
  const t = String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(t) ? t : 'draft';
}
export function iaiJson(data, status, extra) {
  const body = JSON.stringify(data).replace(/</g, '\\u003c');
  return new Response(body, { status: status || 200, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, IAI_H, extra || {}) });
}
function iaiHtml(body, status) {
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>없는 페이지</title></head><body>' + body + '</body></html>';
  return new Response(html, { status: status || 200, headers: Object.assign({ 'content-type': 'text/html; charset=utf-8' }, IAI_H) });
}
async function iaiBearerOk(request, secret) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S+)\s*$/i.exec(h);
  const given = m ? m[1] : '';
  if (given.length > 200) return false;
  const enc = new TextEncoder();
  const a = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('dgb-iai-v1:' + given)));
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('dgb-iai-v1:' + secret)));
  let r = given ? 0 : 1;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}
export async function iaiTake(env) {
  const cap = iaiCap(env);
  const day = iaiUtcDay();
  const key = 'iai:calls:' + day;
  const memKey = iaiSecret(env) + '|' + key;
  let n = iaiUse.get(memKey) || 0;
  if (env && env.BLOG && env.BLOG.get) {
    try { n = Math.max(n, parseInt(await env.BLOG.get(key), 10) || 0); } catch (e) {}
  }
  if (n >= cap) return { ok: false, n, cap, day };
  n += 1;
  iaiUse.set(memKey, n);
  if (env && env.BLOG && env.BLOG.put) {
    try { await env.BLOG.put(key, String(n), { expirationTtl: 172800 }); } catch (e) {}
  }
  return { ok: true, n, cap, day };
}
async function iaiUsage(env) {
  const cap = iaiCap(env);
  const day = iaiUtcDay();
  const key = 'iai:calls:' + day;
  let n = iaiUse.get(iaiSecret(env) + '|' + key) || 0;
  if (env && env.BLOG && env.BLOG.get) {
    try { n = Math.max(n, parseInt(await env.BLOG.get(key), 10) || 0); } catch (e) {}
  }
  return {
    day, cap, used: n, neuronFreePerDay: IAI_NEURON_FREE_PER_DAY, reset: IAI_NEURON_RESET,
    cron: String(env && env.ADMIN_AI_CRON || '') === '1',
    healthCron: String(env && env.ADMIN_AI_HEALTH_CRON || '') === '1',
    notify: String(env && env.ADMIN_AI_NOTIFY || '') === '1',
    models: IAI_MODELS
  };
}

export function iaiExtractText(out) {
  if (out == null) return '';
  if (typeof out === 'string') return out;
  if (typeof out.response === 'string') return out.response;
  if (out.result && typeof out.result.response === 'string') return out.result.response;
  const ch = out.choices && out.choices[0];
  if (ch && ch.message && typeof ch.message.content === 'string') return ch.message.content;
  if (ch && typeof ch.text === 'string') return ch.text;
  return '';
}
export function iaiParseJson(text) {
  let s = String(text || '').trim().replace(/^\uFEFF/, '');
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  const c = s.indexOf('['), d = s.lastIndexOf(']');
  let raw = s;
  if (a >= 0 && b > a && (c < 0 || a <= c)) raw = s.slice(a, b + 1);
  else if (c >= 0 && d > c) raw = s.slice(c, d + 1);
  return JSON.parse(raw);
}
function iaiMustJson(text) {
  try { return iaiParseJson(text); } catch (e) { const err = new Error('JSON'); err.code = 'MODEL'; throw err; }
}
function iaiQuota(msg) { return /quota|neuron|insufficient|rate limit|429/i.test(String(msg || '')); }
export async function iaiRun(env, tier, messages, maxTokens) {
  if (!env || !env.AI || typeof env.AI.run !== 'function') { const e = new Error('AI_NOT_CONFIGURED'); e.code = 'AI_NOT_CONFIGURED'; throw e; }
  const models = IAI_CHAIN[tier] || IAI_CHAIN.fast;
  let last = '빈 응답';
  for (const model of models) {
    try {
      const out = await env.AI.run(model, { messages, max_tokens: maxTokens || 800, temperature: 0.2 });
      if (out && (out.error || out.errors)) {
        const msg = typeof out.error === 'string' ? out.error : JSON.stringify(out.error || out.errors);
        if (iaiQuota(msg)) { const e = new Error('QUOTA'); e.code = 'QUOTA'; throw e; }
        last = model; continue;
      }
      const text = iaiExtractText(out);
      if (text) return { text, model };
      last = model;
    } catch (err) {
      if (err && err.code === 'QUOTA') throw err;
      const msg = String(err && err.message || err);
      if (iaiQuota(msg)) { const e = new Error('QUOTA'); e.code = 'QUOTA'; throw e; }
      last = model;
    }
  }
  const e = new Error(last); e.code = 'MODEL'; throw e;
}
export function iaiFail(e) {
  if (e && e.code === 'BAD') return iaiJson({ error: 'BAD_REQUEST', message: e.message || '요청을 확인해 주세요.' }, 400);
  if (e && e.code === 'QUOTA') return iaiJson({ error: 'QUOTA', message: '오늘 Workers AI 무료 한도(하루 ' + IAI_NEURON_FREE_PER_DAY + ' 뉴런, ' + IAI_NEURON_RESET + ' 초기화)에 닿았습니다. 내일 다시 시도하세요.' }, 429);
  if (e && e.code === 'AI_NOT_CONFIGURED') return iaiJson({ error: 'AI_NOT_CONFIGURED', message: 'Workers AI 바인딩(AI)이 없습니다. wrangler.toml 의 [ai] binding 이 배포에 들어갔는지 확인하세요.' }, 503);
  return iaiJson({ error: 'MODEL', message: '모델을 부르지 못했습니다. 잠시 뒤 다시 시도하세요. 초안은 저장하지 않았습니다.' }, 502);
}
export async function iaiUseModel(env) {
  if (!env || !env.AI || typeof env.AI.run !== 'function') return { error: iaiFail({ code: 'AI_NOT_CONFIGURED' }) };
  const cap = await iaiTake(env);
  if (!cap.ok) return { error: iaiJson({ error: 'DAY_CAP', message: '오늘 내부 AI 호출 상한(' + cap.cap + '회)에 닿았습니다. ' + IAI_NEURON_RESET + ' 에 초기화됩니다.', used: cap.n, cap: cap.cap }, 429) };
  return { cap };
}
async function iaiBody(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const t = await request.text();
  if (t.length > 120000) { const e = new Error('본문이 너무 깁니다.'); e.code = 'BAD'; throw e; }
  if (!t.trim()) return {};
  try { return JSON.parse(t); } catch (err) { const e = new Error('JSON 형식이 아닙니다.'); e.code = 'BAD'; throw e; }
}
export function iaiMsgs(system, user) { return [{ role: 'system', content: system }, { role: 'user', content: user }]; }

function iaiOneUrl(u, slugs) {
  try {
    const x = new URL(String(u), 'https://dogubox.kr');
    const host = x.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'dogubox.kr') return '';
    const m = x.pathname.match(/^\/([a-z0-9-]+)\/$/);
    if (m && slugs.has(m[1])) return 'https://dogubox.kr/' + m[1] + '/';
    return '';
  } catch (e) { return ''; }
}
export function iaiKeepLinks(text, slugs) {
  const set = slugs instanceof Set ? slugs : new Set(slugs || []);
  let s = String(text || '');
  s = s.replace(/\[([^\]]*)\]\(([^)]+)\)/g, (m, label, url) => { const k = iaiOneUrl(url, set); return (label || '') + (k ? ' ' + k : ''); });
  s = s.replace(/https?:\/\/[^\s)<]+/g, u => iaiOneUrl(u, set));
  s = s.replace(/(^|[\s(])(\/[a-z0-9-]+\/)/g, (m, pre, path) => { const slug = path.slice(1, -1); return set.has(slug) ? pre + 'https://dogubox.kr' + path : pre; });
  return s.replace(/[ \t]{2,}/g, ' ').replace(/ +([.,])/g, '$1').trim();
}
function iaiOfficial(u) {
  try {
    const x = new URL(String(u));
    if (x.protocol !== 'https:' && x.protocol !== 'http:') return '';
    const h = x.hostname.toLowerCase().replace(/^www\./, '');
    if (!IAI_OFFICIAL.some(d => h === d || h.endsWith('.' + d))) return '';
    return 'https://' + h + '/';
  } catch (e) { return ''; }
}

export function iaiHangulLiterals(fileText) {
  const out = [];
  const re = /'(?:\\.|[^'\\])*'/g;
  let m;
  while ((m = re.exec(String(fileText || '')))) {
    const inner = m[0].slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    if (/[가-힣]/.test(inner)) out.push(inner);
  }
  return out;
}
function iaiSrcInner(tok) {
  let s = String(tok == null ? '' : tok);
  if (s.length >= 2 && s[0] === "'" && s[s.length - 1] === "'") s = s.slice(1, -1);
  return s.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}
export function iaiScanSourceGaps(fileName, fileText, srcTokens) {
  const srcInners = (srcTokens || []).map(iaiSrcInner).filter(Boolean);
  const srcSet = new Set(srcInners);
  const gaps = [];
  for (const inner of iaiHangulLiterals(fileText)) {
    if (srcSet.has(inner)) continue;
    let prefix = '';
    for (const s of srcInners) if (inner.startsWith(s) && inner.length > s.length && s.length > prefix.length) prefix = s;
    if (prefix) {
      const leftover = inner.slice(prefix.length).trim();
      if (!/[가-힣]/.test(leftover)) continue;
      const known = inner.indexOf('끌어서 또는') >= 0 || leftover.indexOf('쪽 칸에') >= 0;
      gaps.push({
        kind: 'partial', file: fileName, ko: inner, mapped: prefix, leftover,
        locales: IAI_LOCALES.slice(),
        pages: known ? IAI_LOCALES.map(l => '/' + l + '/pdf-merge/') : [],
        issue: known ? 62 : 0,
        note: known ? '이 문구는 pdf-tools.js 교체가 앞부분만 되므로 8개 언어 PDF 합치기 화면에 한국어가 남습니다.' : '번역 원문보다 길어진 문구라 앞부분만 바뀌고 뒤가 한국어로 남습니다.'
      });
      continue;
    }
    if (inner.replace(/[^가-힣]/g, '').length >= 4) gaps.push({ kind: 'unmapped', file: fileName, ko: inner.slice(0, 220), locales: IAI_LOCALES.slice(), pages: [], issue: 0, note: '번역 목록(edits_src)에 없는 한국어 문구입니다.' });
  }
  gaps.sort((a, b) => (a.issue === 62 ? 0 : 1) - (b.issue === 62 ? 0 : 1) || (a.kind === 'partial' ? 0 : 1) - (b.kind === 'partial' ? 0 : 1));
  return gaps;
}
export function iaiScanLocalePages(pages) {
  const hits = [];
  const keys = Object.keys(pages || {});
  for (const path of keys) {
    const seg = String(path).split('/')[1];
    if (!IAI_LOCALES.includes(seg)) continue;
    const visible = String(pages[path]).slice(0, 20000).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
    if (!/[가-힣]/.test(visible)) continue;
    const samples = [];
    const re = /[가-힣][^\n<]{0,90}/g;
    let m;
    while ((m = re.exec(visible)) && samples.length < 3) samples.push(m[0].trim().slice(0, 90));
    hits.push({ path, kind: 'html-hangul', samples, known: samples.some(s => s.indexOf('끌어서 또는') >= 0 || s.indexOf('쪽 칸에') >= 0) });
  }
  return hits;
}
function iaiAssetText(assets, name) {
  const a = assets && assets['/assets/' + name];
  if (!a) return '';
  return Array.isArray(a) ? String(a[1] || '') : String(a);
}
export function iaiCollectGaps(d, body) {
  const files = [];
  if (body && Array.isArray(body.files)) {
    for (const f of body.files.slice(0, 6)) files.push({ name: iaiClean(f.name, 80) || 'file.js', text: String(f.text || '').slice(0, 400000), src: Array.isArray(f.src) ? f.src : [] });
  } else {
    const src = (d && d.editSrc) || (typeof IAI_EDIT_SRC !== 'undefined' ? IAI_EDIT_SRC : {});
    const assets = (d && d.assets) || (typeof ASSETS !== 'undefined' ? ASSETS : {});
    for (const name of Object.keys(src)) {
      const text = iaiAssetText(assets, name);
      if (text) files.push({ name, text, src: src[name] });
    }
  }
  let gaps = [];
  for (const f of files) gaps = gaps.concat(iaiScanSourceGaps(f.name, f.text, f.src));
  const pageMap = body && body.pages ? body.pages : ((d && d.pages) || (typeof PAGES !== 'undefined' ? PAGES : {}));
  const htmlHits = iaiScanLocalePages(pageMap);
  return { draft: true, published: false, applied: false, js: gaps.slice(0, 80), html: htmlHits.slice(0, 80), jsCount: gaps.length, htmlCount: htmlHits.length };
}

export function iaiTranslationDraft(items, modelJson) {
  const tr = modelJson && modelJson.translations || {};
  const locales = {};
  const patch = ['# DRAFT — 자동 반영하지 않음. 검토 후 사람이 i18n 파일에 넣습니다.', '# published: false'];
  for (const loc of IAI_LOCALES) {
    locales[loc] = [];
    patch.push('', '--- a/i18n/edits.' + loc + '.json', '+++ b/i18n/edits.' + loc + '.json');
    const bag = tr[loc] && typeof tr[loc] === 'object' ? tr[loc] : {};
    for (const item of items) {
      const text = iaiClean(bag[item.id], 800);
      const row = { id: item.id, ko: item.ko, text, hangulLeft: /[가-힣]/.test(text) };
      locales[loc].push(row);
      patch.push('@@ ' + item.id, '-' + String(item.ko).replace(/\n/g, ' '), '+' + text.replace(/\n/g, ' '));
    }
  }
  const data = { draft: true, published: false, applied: false, locales, patch: patch.join('\n') };
  data.file = { name: 'i18n-draft.json', type: 'application/json; charset=utf-8', body: JSON.stringify({ draft: true, published: false, locales, patch: data.patch }, null, 2) };
  data.patchFile = { name: 'i18n-draft.patch', type: 'text/plain; charset=utf-8', body: data.patch };
  return data;
}

export function iaiBlogText(art) {
  const L = ['# 초안 (자동 게시 안 함)', '제목: ' + art.title, '설명: ' + art.desc, '요약:'].concat((art.summary || []).map(x => '- ' + x));
  for (const s of art.sections || []) {
    L.push('', '## ' + s.h2);
    (s.p || []).forEach((x, i) => { if (i) L.push(''); L.push(x); });
    (s.steps || []).forEach((x, i) => L.push((i + 1) + '. ' + x));
    if (s.tip) L.push('팁: ' + s.tip);
    if (s.tool) L.push('도구: ' + s.tool);
  }
  L.push('', '## 자주 묻는 질문');
  (art.faq || []).forEach(f => L.push('Q: ' + f.q, 'A: ' + f.a));
  L.push('', '## 출처');
  (art.sources || []).forEach(x => L.push('- ' + x.name + ' | ' + x.url));
  return L.join('\n');
}
export function iaiBlogDraftFromModel(raw, tools, meta) {
  const list = tools || [];
  const slugs = new Set(list.map(t => t.slug));
  const a = raw || {};
  const art = {
    title: iaiClean(a.title, 70),
    desc: iaiClean(a.desc, 170),
    slug: iaiSlug(a.slug || (meta && meta.keyword)),
    summary: (a.summary || []).map(x => iaiClean(x, 90)).filter(Boolean).slice(0, 4),
    sections: (a.sections || []).slice(0, 8).map(s => ({
      h2: iaiClean(s && s.h2, 60),
      p: (s && s.p || []).map(x => iaiKeepLinks(iaiClean(x, 400), slugs)).filter(Boolean).slice(0, 4),
      steps: (s && s.steps || []).map(x => iaiKeepLinks(iaiClean(x, 160), slugs)).filter(Boolean).slice(0, 8),
      tip: iaiKeepLinks(iaiClean(s && s.tip, 200), slugs),
      tool: s && slugs.has(s.tool) ? s.tool : ''
    })).filter(s => s.h2 && s.p.length),
    faq: (a.faq || []).map(f => ({ q: iaiClean(f && f.q, 120), a: iaiKeepLinks(iaiClean(f && f.a, 320), slugs) })).filter(f => f.q && f.a).slice(0, 6),
    tools: [...new Set((a.tools || []).concat(meta && meta.tool ? [meta.tool] : []).filter(s => slugs.has(s)))].slice(0, 3),
    sources: []
  };
  const seen = new Set();
  for (const s of a.sources || []) {
    const u = iaiOfficial(s && s.url);
    if (u && !seen.has(u)) { seen.add(u); art.sources.push({ name: iaiClean(s.name, 40) || u, url: u }); }
  }
  const notes = ['초안입니다. 블로그에 넣거나 공개하지 않았습니다.'];
  if (art.sections.length < 4) notes.push('섹션이 4개 미만입니다. 게시 검증을 그대로 쓰면 보류됩니다.');
  const text = iaiBlogText(art);
  const slug = art.tools[0] || art.slug || 'draft';
  return {
    draft: true, published: false, saved: false, keyword: meta && meta.keyword || '', volume: meta && meta.volume != null ? meta.volume : null,
    art, notes, text,
    file: { name: 'blog-draft-' + slug + '.txt', type: 'text/plain; charset=utf-8', body: text }
  };
}

export function iaiQnaDraftFromModel(raw, tools, post) {
  const list = tools || [];
  const by = new Map(list.map(t => [t.slug, t]));
  const slugs = new Set(by.keys());
  const a = raw || {};
  let category = IAI_QNA_CATS.includes(a.category) ? a.category : (IAI_QNA_CATS.includes(post && post.cat) ? post.cat : 'etc');
  const blob = String((post && post.title) || '') + '\n' + String((post && post.body) || '');
  let spam = a.spam === true || a.spam === 'true' || a.spam === 1;
  let reason = iaiClean(a.reason, 180);
  if (IAI_QNA_BAN.test(blob)) { spam = true; if (!reason) reason = '광고·도박·성인 등으로 보이는 단어'; }
  let answer = spam ? '' : iaiKeepLinks(iaiClean(a.answer, 1500), slugs);
  const picked = spam ? [] : [...new Set((a.tools || []).map(s => String(s)).filter(s => by.has(s)))].slice(0, 3);
  if (!spam) {
    for (const s of picked) {
      const href = 'https://dogubox.kr/' + s + '/';
      if (answer.indexOf(href) >= 0) continue;
      answer = (answer ? answer + '\n\n' : '') + '관련 도구: ' + by.get(s).short + ' → ' + href;
    }
  }
  return { draft: true, published: false, posted: false, deleted: false, id: post && post.id || null, category, spam, reason, answer, tools: picked };
}

export function iaiRankItems(snap) {
  if (!snap) return [];
  const board = Array.isArray(snap.all) ? snap.all : (Array.isArray(snap.daily) ? snap.daily : (Array.isArray(snap.items) ? snap.items : []));
  return board.slice(0, 12).map((x, i) => {
    if (Array.isArray(x)) {
      const kw = String(x[0] || '');
      return { rank: i + 1, kw, idx: x[1], vids: x[2] || 0, nv: snap.nv && snap.nv[kw] != null ? snap.nv[kw] : null };
    }
    const kw = String(x && x.kw || '');
    return { rank: x && x.rank || i + 1, kw, idx: x && x.idx, vids: x && (x.vids || x.n) || 0, nv: x && x.nv != null ? x.nv : (x && x.total != null ? x.total : null) };
  }).filter(x => x.kw);
}
export function iaiRealtimeDraftFromModel(raw, items, source) {
  const a = raw || {};
  const tags = (a.tags || []).map(t => iaiClean(t, 24)).filter(Boolean).slice(0, 8);
  const summary = iaiClean(a.summary, 800);
  const lines = ['# 초안 — 공개 페이지에 넣지 않음', '요약: ' + summary, '태그: ' + tags.join(', '), '', '근거 키워드:'];
  items.slice(0, 10).forEach(x => lines.push('- ' + x.rank + '. ' + x.kw + (x.nv != null ? ' (월 검색수 ' + x.nv + ')' : '')));
  const text = lines.join('\n');
  return { draft: true, published: false, posted: false, summary, tags, source: source || '', items: items.slice(0, 12), text, file: { name: 'realtime-draft.txt', type: 'text/plain; charset=utf-8', body: text } };
}

export function iaiKoPath(path) {
  const seg = String(path || '').split('/')[1];
  if (!IAI_LOCALES.includes(seg)) return path;
  const rest = String(path).replace(new RegExp('^/' + seg), '') || '/';
  return rest.startsWith('/') ? rest : '/' + rest;
}
export function iaiSeoScan(pages, hreflangPaths) {
  const need = new Set(hreflangPaths || []);
  const rows = [];
  for (const path of Object.keys(pages || {})) {
    if (String(path).startsWith('/admin')) continue;
    const head = String(pages[path]).slice(0, 12000);
    const title = ((head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
    let desc = '';
    const dm = head.match(/<meta\s+[^>]*name=["']description["'][^>]*>/i) || head.match(/<meta\s+[^>]*content=["'][^"']*["'][^>]*name=["']description["'][^>]*>/i);
    if (dm) {
      const cm = dm[0].match(/content=["']([^"']*)["']/i);
      desc = cm ? cm[1].replace(/\s+/g, ' ').trim() : '';
    }
    const h1 = /<h1[\s>]/i.test(head);
    const hreflang = /hreflang=/i.test(head);
    const ko = iaiKoPath(path);
    rows.push({ path, title, desc, h1, hreflang, wantHref: need.has(path) || need.has(ko) });
  }
  const titleCount = {}, descCount = {};
  for (const r of rows) {
    if (r.title) titleCount[r.title] = (titleCount[r.title] || 0) + 1;
    if (r.desc) descCount[r.desc] = (descCount[r.desc] || 0) + 1;
  }
  const issues = [];
  for (const r of rows) {
    if (!r.title) issues.push({ path: r.path, kind: 'title-missing', detail: 'title이 없습니다.' });
    else if ([...r.title].length > IAI_TITLE_MAX) issues.push({ path: r.path, kind: 'title-long', detail: 'title ' + [...r.title].length + '자 (기준 ' + IAI_TITLE_MAX + '자)', title: r.title });
    if (!r.desc) issues.push({ path: r.path, kind: 'desc-missing', detail: 'meta description이 없습니다.' });
    else if ([...r.desc].length > IAI_DESC_MAX) issues.push({ path: r.path, kind: 'desc-long', detail: 'description ' + [...r.desc].length + '자 (기준 ' + IAI_DESC_MAX + '자)', description: r.desc });
    if (!r.h1) issues.push({ path: r.path, kind: 'h1-missing', detail: 'h1이 없습니다.' });
    if (r.wantHref && !r.hreflang) issues.push({ path: r.path, kind: 'hreflang-missing', detail: 'hreflang이 없습니다.' });
    if (r.title && titleCount[r.title] > 1) issues.push({ path: r.path, kind: 'title-dup', detail: '같은 title이 ' + titleCount[r.title] + '곳에 있습니다.', title: r.title });
    if (r.desc && descCount[r.desc] > 1) issues.push({ path: r.path, kind: 'desc-dup', detail: '같은 description이 ' + descCount[r.desc] + '곳에 있습니다.', description: r.desc });
  }
  return { draft: true, published: false, applied: false, pages: rows.length, issues };
}
export function iaiSeoMerge(scan, raw) {
  const allow = new Set((scan.issues || []).map(x => x.path));
  const suggestions = [];
  for (const s of (raw && raw.suggestions) || []) {
    const path = String(s && s.path || '');
    if (!allow.has(path)) continue;
    const title = iaiClean(s.title, 80);
    const description = iaiClean(s.description, 200);
    if (!title && !description) continue;
    suggestions.push({ path, title, description, draft: true, titleLong: [...title].length > IAI_TITLE_MAX, descLong: [...description].length > IAI_DESC_MAX });
    if (suggestions.length >= 8) break;
  }
  return Object.assign({}, scan, { suggestions, published: false, applied: false });
}

export function iaiSitemapKeep(path) {
  const seg = String(path || '').split('/')[1];
  if (IAI_LOCALES.includes(seg)) return false;
  if (String(path || '').startsWith('/admin')) return false;
  return true;
}

function iaiDeps(over) {
  return Object.assign({
    pages: typeof PAGES !== 'undefined' ? PAGES : {},
    tools: typeof BLOG_TOOLS !== 'undefined' ? BLOG_TOOLS : [],
    assets: typeof ASSETS !== 'undefined' ? ASSETS : {},
    editSrc: typeof IAI_EDIT_SRC !== 'undefined' ? IAI_EDIT_SRC : {},
    hreflangPaths: IAI_HREFLANG_PATHS,
    fetch: null,
    formSrc: null,
    readStats: null
  }, over || {});
}

export function iaiAdminPage(tools) {
  const opts = (tools || []).map(t => '<option value="' + esc(t.slug) + '">' + esc(t.short || t.slug) + '</option>').join('');
  const css = 'body{margin:0;background:#f6f7f8;color:#1f2328;font-family:-apple-system,BlinkMacSystemFont,Apple SD Gothic Neo,Malgun Gothic,sans-serif;line-height:1.5}main{max-width:880px;margin:0 auto;padding:20px 16px 48px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:22px 0 8px}section{background:#fff;border:1px solid #e3e6ea;border-radius:14px;padding:14px 16px;margin:12px 0}section[hidden]{display:none}label{display:block;font-weight:700;font-size:14px;margin:10px 0 4px}input,textarea,select,button{font:inherit}input,textarea,select{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #d0d5dd;border-radius:8px}textarea{min-height:90px}button{background:#193e3a;color:#fff;border:0;border-radius:8px;padding:8px 12px;cursor:pointer;margin:8px 8px 0 0}button.alt{background:#5b6f6c}.tabbar{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}button.tab{background:#e6eeec;color:#193e3a;margin:0}button.tab.on{background:#193e3a;color:#fff}.note{color:#5d6570;font-size:13px}.err{color:#b42318}.out{white-space:pre-wrap;background:#f8fafc;border-radius:8px;padding:10px;font-size:13px}code{font-size:12px}label.ck{font-weight:500}';
  const script = "(function(){var KEY='dgb-admin-ai-token';function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c];});}"
    + "var tokenEl=document.getElementById('tok');function token(){return sessionStorage.getItem(KEY)||'';}function remember(){sessionStorage.setItem(KEY,tokenEl.value.trim());tokenEl.value='';say('이 탭의 sessionStorage에만 저장했습니다.','');}"
    + "function say(msg,kind){var p=document.getElementById('status');p.className=kind==='err'?'err':'note';p.innerHTML=esc(msg);}"
    + "function show(id,data){var el=document.getElementById(id);var file=data&&data.file;var patch=data&&data.patchFile;var head='';if(file)head+='<p><button type=\"button\" data-dl=\"file\">'+esc(file.name)+' 받기</button></p>';if(patch)head+='<p><button type=\"button\" data-dl=\"patch\">'+esc(patch.name)+' 받기</button></p>';el.innerHTML=head+'<div class=\"out\">'+esc(JSON.stringify(data,null,2))+'</div>';el.onclick=function(ev){var b=ev.target;if(!b||!b.getAttribute)return;var k=b.getAttribute('data-dl');var f=k==='patch'?patch:file;if(!f)return;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f.body],{type:f.type||'text/plain'}));a.download=f.name;a.click();};}"
    + "function api(path,body){var t=token();var h={'content-type':'application/json'};if(t){h.authorization='Bearer '+t;}else{path=path.replace('/api/admin/ai','/admin/ai/api');}return fetch(path,{method:body?'POST':'GET',credentials:'same-origin',headers:h,body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().then(function(j){return {status:r.status,json:j};});}).then(function(x){if(x.status>=400){say((x.json&&x.json.message)||('오류 '+x.status),'err');return null;}say('초안을 만들었습니다. 자동으로 게시하지 않습니다.','');return x.json;}).catch(function(){say('요청에 실패했습니다.','err');return null;});}"
    + "document.getElementById('save').onclick=remember;if(token())say('이 탭에 토큰이 있습니다.','');"
    + "document.getElementById('tr-go').onclick=function(){var raw=document.getElementById('tr-json').value.trim();var items;try{items=raw?JSON.parse(raw):[];}catch(e){say('문구 JSON을 확인해 주세요.','err');return;}api('/api/admin/ai/translate',{items:items}).then(function(j){if(j)show('tr-out',j);});};"
    + "document.getElementById('tr-scan').onclick=function(){api('/api/admin/ai/translate/scan',{}).then(function(j){if(j)show('tr-out',j);});};"
    + "document.getElementById('bl-go').onclick=function(){var volume=document.getElementById('bl-vol').value.trim();api('/api/admin/ai/blog',{keyword:document.getElementById('bl-kw').value.trim(),tool:document.getElementById('bl-tool').value.trim(),volume:volume===''?null:Number(volume)}).then(function(j){if(j)show('bl-out',j);});};"
    + "document.getElementById('qn-go').onclick=function(){var id=document.getElementById('qn-id').value.trim();api('/api/admin/ai/qna',{id:id?Number(id):null,title:document.getElementById('qn-title').value,body:document.getElementById('qn-body').value,cat:document.getElementById('qn-cat').value}).then(function(j){if(j)show('qn-out',j);});};"
    + "document.getElementById('rt-go').onclick=function(){var raw=document.getElementById('rt-json').value.trim();var body={};if(raw){try{body=JSON.parse(raw);}catch(e){say('순위 JSON을 확인해 주세요.','err');return;}}api('/api/admin/ai/realtime',body).then(function(j){if(j)show('rt-out',j);});};"
    + "document.getElementById('rt-saved').onclick=function(){api('/api/admin/ai/realtime').then(function(j){if(j)show('rt-out',j);});};"
    + "document.getElementById('seo-go').onclick=function(){api('/api/admin/ai/seo',{suggest:true}).then(function(j){if(j)show('seo-out',j);});};"
    + "document.getElementById('use').onclick=function(){api('/api/admin/ai/usage').then(function(j){if(j)show('use-out',j);});};"
    + iaiExtraScript()
    + iaiWorkflowScript()
    + "})();";
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>내부 AI 초안 · 도구박스 운영자</title><style>' + css + '</style></head><body><main>'
    + '<p><a href="/admin/">← 방문 통계</a></p><h1>내부 AI 초안</h1>'
    + '<p class="note">운영자만 씁니다. 번역·블로그·Q&amp;A·점검 결과는 초안이며 블로그 게시, Q&amp;A 등록·삭제, 번역 반영, 공개 페이지 수정은 하지 않습니다. 자동화 탭은 대시보드에서 켠 뒤에만 운영자 메일로 알리고, 승인해도 올리지 않습니다. 장부 데이터는 읽지 않습니다. 토큰은 이 탭의 sessionStorage에만 둡니다.</p>'
    + '<div class="tabbar" role="tablist">'
    + '<button type="button" class="tab on" data-tab="tr" role="tab" aria-selected="true">번역</button>'
    + '<button type="button" class="tab" data-tab="bl" role="tab" aria-selected="false">블로그</button>'
    + '<button type="button" class="tab" data-tab="qn" role="tab" aria-selected="false">Q&amp;A</button>'
    + '<button type="button" class="tab" data-tab="rt" role="tab" aria-selected="false">실시간</button>'
    + '<button type="button" class="tab" data-tab="seo" role="tab" aria-selected="false">SEO</button>'
    + '<button type="button" class="tab" data-tab="hl" role="tab" aria-selected="false">사이트 점검</button>'
    + '<button type="button" class="tab" data-tab="er" role="tab" aria-selected="false">오류 로그</button>'
    + '<button type="button" class="tab" data-tab="st" role="tab" aria-selected="false">이용 통계</button>'
    + '<button type="button" class="tab" data-tab="kw" role="tab" aria-selected="false">키워드 기회</button>'
    + '<button type="button" class="tab" data-tab="tc" role="tab" aria-selected="false">도구 문구</button>'
    + '<button type="button" class="tab" data-tab="fm" role="tab" aria-selected="false">서식 검수</button>'
    + '<button type="button" class="tab" data-tab="al" role="tab" aria-selected="false">대체 텍스트</button>'
    + '<button type="button" class="tab" data-tab="wf" role="tab" aria-selected="false">자동화</button>'
    + '</div>'
    + '<section data-panel="tok"><h2>토큰 (선택)</h2><p class="note">관리자 로그인 상태면 비워 두세요. 로그인 없이 쓸 때만 필요합니다.</p><label for="tok">ADMIN_TOKEN</label><input id="tok" type="password" autocomplete="off" data-store="sessionStorage"><button id="save" type="button">이 탭에만 기억</button><p id="status" class="note" role="status"></p><button id="use" class="alt" type="button">오늘 호출 횟수</button><div id="use-out"></div></section>'
    + '<section data-panel="tr"><h2>다국어 번역 초안</h2><p class="note">i18n 원문 형식의 JSON 배열입니다. 예: [{"id":"pdf-merge.order","ko":"끌어서 순서를 바꿉니다"}]</p><label for="tr-json">한국어 문구</label><textarea id="tr-json" placeholder=\'[{"id":"pdf-merge.order","ko":"..."}]\'></textarea><button id="tr-go" type="button">번역 초안</button><button id="tr-scan" class="alt" type="button">남은 한국어 검사</button><div id="tr-out"></div></section>'
    + '<section data-panel="bl" hidden><h2>블로그 초안</h2><label for="bl-kw">키워드</label><input id="bl-kw" maxlength="40"><label for="bl-vol">월간 검색수 (있으면)</label><input id="bl-vol" inputmode="numeric"><label for="bl-tool">도구 슬러그</label><input id="bl-tool" list="tool-list" placeholder="pdf-merge"><datalist id="tool-list">' + opts + '</datalist><button id="bl-go" type="button">블로그 초안</button><div id="bl-out"></div></section>'
    + '<section data-panel="qn" hidden><h2>Q&amp;A 분류·답변 초안</h2><p class="note">번호가 있으면 질문만 읽습니다. 답변을 올리지 않고 지우지도 않습니다.</p><label for="qn-id">질문 번호 (선택)</label><input id="qn-id" inputmode="numeric"><label for="qn-cat">분류</label><select id="qn-cat"><option value="pdf">PDF</option><option value="image">이미지</option><option value="convert">변환</option><option value="stamp">도장·서명</option><option value="write">글쓰기</option><option value="keyword">키워드</option><option value="etc">기타</option></select><label for="qn-title">제목</label><input id="qn-title"><label for="qn-body">내용</label><textarea id="qn-body"></textarea><button id="qn-go" type="button">분류·답변 초안</button><div id="qn-out"></div></section>'
    + '<section data-panel="rt" hidden><h2>실시간·유튜브 요약 초안</h2><p class="note">비우면 오늘 유튜브 스냅샷을 읽습니다. 크론 요약은 ADMIN_AI_CRON=1 일 때만 저장되며 기본은 꺼져 있습니다. 공개 페이지는 바꾸지 않습니다.</p><label for="rt-json">순위 JSON (선택)</label><textarea id="rt-json" placeholder="items 배열. 비우면 오늘 스냅샷"></textarea><button id="rt-go" type="button">요약 초안</button><button id="rt-saved" class="alt" type="button">저장된 크론 초안</button><div id="rt-out"></div></section>'
    + '<section data-panel="seo" hidden><h2>SEO 점검</h2><p class="note">사이트맵에 해당하는 페이지의 title, description, h1, hreflang을 보고 고칠 초안만 제안합니다.</p><button id="seo-go" type="button">점검하고 초안 받기</button><div id="seo-out"></div></section>'
    + iaiExtraHtml()
    + iaiWorkflowHtml()
    + '</main><script>' + script + '</script></body></html>';
}

// 관리자 로그인(dgb_admin 쿠키, ADMIN_PASSWORD)이 되어 있으면 토큰 없이 쓸 수 있다.
// 쿠키는 Path=/admin, SameSite=Strict 이므로 API도 /admin/ai/api/* 로 받는다(다른 사이트에서 보낸 요청에는 쿠키가 실리지 않음).
async function iaiAdminSession(request, env, d) {
  const pw = env && typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD : '';
  if (pw.length < 12) return false;
  const fn = d && d.adminSessionOk ? d.adminSessionOk : (typeof admSessionOk === 'function' ? admSessionOk : null);
  if (!fn) return false;
  try { return !!(await fn(request, pw)); } catch (e) { return false; }
}
async function iaiGate(request, env, api, d, viaCookiePath) {
  if (!api || viaCookiePath) {
    if (await iaiAdminSession(request, env, d)) return { ok: true };
  }
  const secret = iaiSecret(env);
  const pwSet = !!(env && typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.length >= 12);
  if (!secret) {
    if (api) return { fail: iaiJson(pwSet ? { error: 'UNAUTHORIZED', message: '관리자 로그인이 필요합니다. /admin/ 에서 로그인하세요.' } : { error: 'NOT_FOUND' }, pwSet ? 401 : 404) };
    if (pwSet) return { fail: new Response(null, { status: 303, headers: Object.assign({ location: '/admin/' }, IAI_H) }) };
    return { fail: iaiHtml('<p>없는 페이지입니다.</p>', 404) };
  }
  if (!api) return { ok: true };
  if (!(await iaiBearerOk(request, secret))) return { fail: iaiJson({ error: 'UNAUTHORIZED', message: '인증이 필요합니다.' }, 401) };
  return { ok: true };
}
function iaiDownload(url, result) {
  if (!result) return null;
  const kind = url.searchParams.get('download');
  const file = kind === 'patch' ? result.patchFile : (kind === '1' || kind === 'file' ? result.file : null);
  if (!file) return null;
  const name = String(file.name || 'draft.txt').replace(/[^a-zA-Z0-9._-]/g, '') || 'draft.txt';
  return new Response(file.body || '', { headers: Object.assign({ 'content-type': file.type || 'text/plain; charset=utf-8', 'content-disposition': 'attachment; filename="' + name + '"' }, IAI_H) });
}
async function iaiLoadQna(env, id) {
  if (!env || !env.QNA || !env.QNA.prepare) return null;
  const sql = 'SELECT id, cat, title, body, nick, hidden FROM q WHERE id = ?';
  const row = await env.QNA.prepare(sql).bind(id).first();
  return row || null;
}
async function iaiLoadSnap(env) {
  if (!env || !env.BLOG || !env.BLOG.get) return null;
  const day = iaiKstDay();
  try {
    const raw = await env.BLOG.get('yt:snap:0:' + day);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

export async function handleInternalAi(request, env, url, deps) {
  const d = iaiDeps(deps);
  // /admin/ai/api/* 는 관리자 로그인 쿠키로 부르는 같은 API다.
  const viaCookiePath = url.pathname.startsWith('/admin/ai/api/');
  if (viaCookiePath) { url = new URL(url.href); url.pathname = '/api/admin/ai/' + url.pathname.slice('/admin/ai/api/'.length); }
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const api = path.startsWith('/api/admin/ai');
  if (path === '/admin/ai' && url.pathname !== '/admin/ai/') {
    const gate0 = await iaiGate(request, env, false, d, false);
    if (gate0.fail) return gate0.fail;
    return new Response(null, { status: 301, headers: Object.assign({ location: '/admin/ai/' }, IAI_H) });
  }
  if (!api && path !== '/admin/ai') return iaiHtml('<p>없는 페이지입니다.</p>', 404);
  const gate = await iaiGate(request, env || {}, api, d, viaCookiePath);
  if (gate.fail) return gate.fail;
  if (!api) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return iaiHtml('<p>없는 페이지입니다.</p>', 405);
    const page = iaiAdminPage(d.tools);
    return new Response(page, { headers: Object.assign({ 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" }, IAI_H) });
  }
  try {
    if (request.method === 'GET' && path === '/api/admin/ai/usage') return iaiJson(await iaiUsage(env || {}));
    if (request.method === 'GET' && path === '/api/admin/ai/workflows') return iaiJson(await iaiWorkflowStatus(env || {}));
    if (request.method === 'GET' && path === '/api/admin/ai/health') {
      const saved = await iaiReadHealth(env || {});
      const dl = iaiDownload(url, saved && saved.saved);
      return dl || iaiJson(saved);
    }
    if (request.method === 'GET' && path === '/api/admin/ai/realtime') {
      let saved = null;
      if (env && env.BLOG && env.BLOG.get) {
        try { const raw = await env.BLOG.get('iai:draft:yt:' + iaiKstDay()); saved = raw ? JSON.parse(raw) : null; } catch (e) { saved = null; }
      }
      return iaiJson({ draft: true, published: false, saved: saved || null, note: saved ? '' : '저장된 크론 초안이 없습니다. 크론은 기본적으로 꺼져 있습니다.' });
    }
    if (request.method !== 'POST') return iaiJson({ error: 'NOT_FOUND' }, 404);
    const body = await iaiBody(request);
    if (path === '/api/admin/ai/translate/scan') {
      const report = iaiCollectGaps(d, body);
      const dl = iaiDownload(url, { file: { name: 'i18n-leftover.json', type: 'application/json; charset=utf-8', body: JSON.stringify(report, null, 2) } });
      return dl || iaiJson(report);
    }
    if (path === '/api/admin/ai/translate') {
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length || items.length > 24) return iaiJson({ error: 'BAD_REQUEST', message: '문구는 1~24개로 넣어 주세요.' }, 400);
      const clean = [];
      for (const it of items) {
        const id = iaiClean(it && it.id, 80).replace(/[^a-zA-Z0-9._-]/g, '');
        const ko = iaiClean(it && (it.ko || it.text), 500);
        if (!id || !ko) return iaiJson({ error: 'BAD_REQUEST', message: '각 문구에 id와 ko가 필요합니다.' }, 400);
        clean.push({ id, ko });
      }
      const gateM = await iaiUseModel(env || {});
      if (gateM.error) return gateM.error;
      const ran = await iaiRun(env, 'fast', iaiMsgs('너는 번역 초안만 JSON으로 만든다. 파일을 고치지 않는다.', '한국어 문구를 en, es, hi, id, ja, pt, zh-cn, zh-tw 로 번역하라. URL·숫자·예시는 유지하고 도구박스는 DoguBox로 쓴다. JSON만: {"translations":{"en":{"아이디":"..."},"es":{},"hi":{},"id":{},"ja":{},"pt":{},"zh-cn":{},"zh-tw":{}}}\n' + JSON.stringify(clean)), 1800);
      const draft = iaiTranslationDraft(clean, iaiMustJson(ran.text));
      draft.model = ran.model;
      const dl = iaiDownload(url, draft);
      return dl || iaiJson(draft);
    }
    if (path === '/api/admin/ai/blog') {
      const keyword = iaiClean(body.keyword, 40);
      const toolSlug = iaiClean(body.tool, 60);
      if (!keyword) return iaiJson({ error: 'BAD_REQUEST', message: '키워드를 넣어 주세요.' }, 400);
      const tool = (d.tools || []).find(t => t.slug === toolSlug);
      if (!tool) return iaiJson({ error: 'BAD_TOOL', message: '있는 도구 페이지만 연결할 수 있습니다.' }, 400);
      const volume = body.volume == null || body.volume === '' ? null : (Number.isFinite(Number(body.volume)) ? Math.max(0, Math.round(Number(body.volume))) : null);
      const gateM = await iaiUseModel(env || {});
      if (gateM.error) return gateM.error;
      const prompt = ['키워드: ' + keyword, volume == null ? '월간 검색수: 없음. 검색수 숫자를 만들지 마라.' : '월간 검색수(주어진 값만 사용): ' + volume, '도구: ' + tool.slug + ' / ' + tool.short + ' / ' + (tool.desc || ''), '링크는 https://dogubox.kr/' + tool.slug + '/ 만.', 'JSON만. {"title":"","desc":"","slug":"","summary":[],"sections":[{"h2":"","p":[],"steps":[],"tip":"","tool":"' + tool.slug + '"}],"faq":[{"q":"","a":""}],"tools":["' + tool.slug + '"],"sources":[{"name":"","url":""}]}'].join('\n');
      const ran = await iaiRun(env, 'draft', iaiMsgs('너는 도구박스 블로그 초안만 쓴다. 게시하지 않는다. 한국어 존댓말. 다른 사이트 주소를 쓰지 않는다.', prompt), 1800);
      const draft = iaiBlogDraftFromModel(iaiMustJson(ran.text), d.tools, { keyword, volume, tool: tool.slug });
      draft.model = ran.model;
      const dl = iaiDownload(url, draft);
      return dl || iaiJson(draft);
    }
    if (path === '/api/admin/ai/qna') {
      let post = { id: null, cat: iaiClean(body.cat, 20), title: iaiClean(body.title, 80), body: iaiClean(body.body, 3000) };
      if (body.id) {
        const id = parseInt(body.id, 10);
        if (!id) return iaiJson({ error: 'BAD_REQUEST', message: '질문 번호가 올바르지 않습니다.' }, 400);
        const row = await iaiLoadQna(env || {}, id);
        if (!row) return iaiJson({ error: 'NOT_FOUND', message: '질문을 찾지 못했습니다. 본문을 직접 넣을 수도 있습니다.' }, 404);
        post = { id: row.id, cat: row.cat, title: iaiClean(row.title, 80), body: iaiClean(row.body, 3000), hidden: row.hidden };
      }
      if (!post.title || !post.body) return iaiJson({ error: 'BAD_REQUEST', message: '질문 제목과 내용이 필요합니다.' }, 400);
      const gateM = await iaiUseModel(env || {});
      if (gateM.error) return gateM.error;
      const lines = (d.tools || []).slice(0, 60).map(t => t.slug + ': ' + t.short).join('\n');
      const prompt = '분류는 pdf, image, convert, stamp, write, keyword, etc 중 하나. 광고·스팸이면 spam true와 빈 answer. 도구는 목록의 slug만. JSON만: {"category":"pdf","spam":false,"reason":"","answer":"","tools":[]}\n도구 목록:\n' + lines + '\n제목: ' + post.title + '\n내용: ' + post.body;
      const ran = await iaiRun(env, 'draft', iaiMsgs('너는 Q&A 초안만 만든다. 글을 올리거나 지우지 않는다. 한국어로 답하고 도구 링크는 목록에 있는 것만 쓴다.', prompt), 900);
      const draft = iaiQnaDraftFromModel(iaiMustJson(ran.text), d.tools, post);
      draft.model = ran.model;
      draft.file = { name: 'qna-draft.json', type: 'application/json; charset=utf-8', body: JSON.stringify({ draft: true, published: false, posted: false, deleted: false, category: draft.category, spam: draft.spam, reason: draft.reason, answer: draft.answer, tools: draft.tools }, null, 2) };
      const dl = iaiDownload(url, draft);
      return dl || iaiJson(draft);
    }
    if (path === '/api/admin/ai/realtime') {
      let items = [];
      let source = '';
      if (Array.isArray(body.items) && body.items.length) {
        items = iaiRankItems({ items: body.items });
        source = 'request';
      } else {
        const snap = await iaiLoadSnap(env || {});
        items = iaiRankItems(snap);
        source = snap ? 'yt:snap:0:' + iaiKstDay() : '';
      }
      if (!items.length) return iaiJson({ draft: true, published: false, summary: '', tags: [], note: '오늘 유튜브 스냅샷이 없고, 요청에도 순위가 없습니다. 모델을 부르지 않았습니다.', file: { name: 'realtime-draft.txt', type: 'text/plain; charset=utf-8', body: '# 초안\n요약할 순위가 없습니다.\n' } });
      const gateM = await iaiUseModel(env || {});
      if (gateM.error) return gateM.error;
      const ran = await iaiRun(env, 'fast', iaiMsgs('너는 운영자용 한국어 일일 요약 초안만 쓴다. 공개 페이지에 올리지 않는다. 없는 숫자는 만들지 않는다.', 'JSON만: {"summary":"5~8문장","tags":["태그"]}\n순위:\n' + JSON.stringify(items)), 700);
      const draft = iaiRealtimeDraftFromModel(iaiMustJson(ran.text), items, source);
      draft.model = ran.model;
      const dl = iaiDownload(url, draft);
      return dl || iaiJson(draft);
    }
    if (path === '/api/admin/ai/seo') {
      const pages = body.pages || d.pages || {};
      const paths = body.hreflangPaths || d.hreflangPaths;
      const scan = iaiSeoScan(pages, paths);
      if (body.suggest === false) {
        const file = { name: 'seo-draft.json', type: 'application/json; charset=utf-8', body: JSON.stringify(scan, null, 2) };
        const dl = iaiDownload(url, { file });
        return dl || iaiJson(Object.assign({ file }, scan));
      }
      const brief = [];
      const seen = new Set();
      for (const issue of scan.issues) {
        if (seen.has(issue.path)) continue;
        seen.add(issue.path);
        brief.push({ path: issue.path, kind: issue.kind, title: issue.title || '', description: issue.description || '', detail: issue.detail });
        if (brief.length >= 8) break;
      }
      if (!brief.length) {
        const empty = Object.assign({ suggestions: [], file: { name: 'seo-draft.json', type: 'application/json; charset=utf-8', body: JSON.stringify(scan, null, 2) } }, scan);
        return iaiJson(empty);
      }
      const gateM = await iaiUseModel(env || {});
      if (gateM.error) return gateM.error;
      const ran = await iaiRun(env, 'fast', iaiMsgs('너는 SEO 초안만 제안한다. 페이지를 고치지 않는다. title은 60자 이내, description은 160자 이내. 한국어 페이지는 한국어로, 다른 언어 경로는 그 언어로.', 'JSON만: {"suggestions":[{"path":"/","title":"","description":""}]}\n문제:\n' + JSON.stringify(brief)), 900);
      const merged = iaiSeoMerge(scan, iaiMustJson(ran.text));
      merged.model = ran.model;
      merged.file = { name: 'seo-draft.json', type: 'application/json; charset=utf-8', body: JSON.stringify({ draft: true, published: false, issues: merged.issues, suggestions: merged.suggestions }, null, 2) };
      const dl = iaiDownload(url, merged);
      return dl || iaiJson(merged);
    }
    const wf = await iaiRouteWorkflows({ path, env: env || {}, url, body, d, request });
    if (wf) {
      if (wf.response) return wf.response;
      return iaiJson(wf.data);
    }
    const extra = await iaiRouteExtra({ path, env: env || {}, url, body, d, request });
    if (extra) {
      if (extra.response) return extra.response;
      const dl = iaiDownload(url, extra.data);
      return dl || iaiJson(extra.data);
    }
    return iaiJson({ error: 'NOT_FOUND' }, 404);
  } catch (e) { return iaiFail(e); }
}

export async function iaiScheduled(env, deps) {
  const d = deps || {};
  if (String(env && env.ADMIN_AI_CRON || '') !== '1') return { ran: false, reason: 'off' };
  const before = d.pages ? JSON.stringify(d.pages) : '';
  const day = iaiKstDay();
  const snap = await iaiLoadSnap(env || {});
  const items = iaiRankItems(snap);
  if (!items.length) return { ran: false, reason: 'no-data' };
  if (!env.AI || typeof env.AI.run !== 'function') return { ran: false, reason: 'AI_NOT_CONFIGURED' };
  const cap = await iaiTake(env);
  if (!cap.ok) return { ran: false, reason: 'DAY_CAP' };
  try {
    const ran = await iaiRun(env, 'fast', iaiMsgs('너는 운영자용 한국어 일일 요약 초안만 쓴다. 공개하지 않는다. 없는 숫자는 만들지 않는다.', 'JSON만: {"summary":"","tags":[]}\n' + JSON.stringify(items)), 700);
    const draft = iaiRealtimeDraftFromModel(iaiMustJson(ran.text), items, 'yt:snap:0:' + day);
    draft.model = ran.model;
    draft.day = day;
    draft.published = false;
    if (env.BLOG && env.BLOG.put) await env.BLOG.put('iai:draft:yt:' + day, JSON.stringify(draft), { expirationTtl: 14 * 86400 });
    if (before && JSON.stringify(d.pages) !== before) throw new Error('pages mutated');
    return { ran: true, key: 'iai:draft:yt:' + day };
  } catch (e) {
    return { ran: false, reason: (e && e.code) || 'MODEL' };
  }
}
