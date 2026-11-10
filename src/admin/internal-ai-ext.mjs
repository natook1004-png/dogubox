import { esc, IAI_MODELS, IAI_TITLE_MAX, IAI_DESC_MAX, iaiClean, iaiJson, iaiFail, iaiUseModel, iaiRun, iaiMsgs, iaiExtractText, iaiParseJson, iaiTake, iaiKstDay, iaiSitemapKeep } from './internal-ai.mjs';

// 운영자 전용 초안 7종. 공개 페이지·블로그 게시·알림 발송·장부(ledger)·USERS 를 건드리지 않는다.
// 모델 아이디는 internal-ai.mjs 의 IAI_MODELS 만 쓴다.

export const IAI_HEALTH_PATHS = ['/', '/pdf-merge/', '/pdf-compress/', '/ledger/', '/quotation/', '/forms/', '/keyword/', '/keyword/rank/', '/keyword/blog-rank/', '/realtime/youtube/', '/resignation-letter/', '/employment-certificate/', '/career-certificate/', '/blog/', '/qna/'];
export const IAI_HEALTH_KEY = 'iai:report:health';
export const IAI_KW_CACHE_PREFIX = 'iai:cache:kwgap:';
/** 고정 채널 목록. 비어 있다. 메일(email)은 IAI_NOTIFIERS 에 넣지 않고 iaiSetNotifyExtra 로만 연결한다. */
export const IAI_NOTIFIERS = Object.freeze({});
const IAI_KW_CATS = ['it', 'life', 'money'];
const iaiNotifyExtra = { email: null };

export function iaiSetNotifyExtra(map) {
  if (!map || typeof map.email !== 'function') return;
  iaiNotifyExtra.email = map.email;
}
export function iaiNotifyConfig(env) {
  return {
    enabled: String(env && env.ADMIN_AI_NOTIFY || '') === '1',
    channel: iaiClean(env && env.ADMIN_AI_NOTIFY_CHANNEL, 40)
  };
}
export async function iaiNotify(env, report) {
  const cfg = iaiNotifyConfig(env);
  const implemented = Object.keys(IAI_NOTIFIERS);
  if (!cfg.enabled) return { sent: false, reason: 'off', channel: '', implemented };
  const extra = cfg.channel === 'email' ? iaiNotifyExtra.email : null;
  const fn = IAI_NOTIFIERS[cfg.channel] || extra;
  if (typeof fn !== 'function') return { sent: false, reason: 'no-channel', channel: cfg.channel, implemented };
  const result = await fn(report, env);
  if (result && result.sent === false) return { sent: false, reason: result.reason || 'skip', channel: cfg.channel, implemented };
  return { sent: true, reason: '', channel: cfg.channel, implemented };
}

function iaiDraft(extra) {
  return Object.assign({ draft: true, published: false, sent: false, applied: false }, extra);
}
function iaiFile(name, obj) {
  return { name, type: 'application/json; charset=utf-8', body: JSON.stringify(obj, null, 2) };
}
async function iaiKvGet(env, key) {
  if (!env || !env.BLOG || !env.BLOG.get || !key) return null;
  try { return await env.BLOG.get(key); } catch (e) { return null; }
}
async function iaiKvPut(env, key, value, ttl) {
  if (!env || !env.BLOG || !env.BLOG.put) return false;
  if (!key.startsWith('iai:report:') && !key.startsWith('iai:cache:')) return false;
  try { await env.BLOG.put(key, typeof value === 'string' ? value : JSON.stringify(value), { expirationTtl: ttl || 14 * 86400 }); return true; } catch (e) { return false; }
}

export function iaiNormPath(raw) {
  let p = String(raw || '').trim();
  if (!p.startsWith('/') || p.length > 80 || !/^\/[a-z0-9./-]*$/.test(p) || p.includes('..')) return '';
  if (p !== '/' && !p.endsWith('/')) p += '/';
  if (!iaiSitemapKeep(p)) return '';
  return p;
}
export function iaiResolveHealthPaths(body, env, override) {
  let list = IAI_HEALTH_PATHS;
  const fromEnv = env && typeof env.ADMIN_AI_HEALTH_PATHS === 'string' ? env.ADMIN_AI_HEALTH_PATHS : '';
  if (fromEnv.trim()) list = fromEnv.split(',');
  if (override && override.length) list = override;
  if (body && Array.isArray(body.paths) && body.paths.length) list = body.paths;
  const out = [];
  for (const raw of list) {
    const p = iaiNormPath(raw);
    if (!p || out.includes(p)) continue;
    out.push(p);
    if (out.length >= 16) break;
  }
  return out;
}
export function iaiHealthOrigin(pageUrl, body) {
  const allow = (o) => {
    try {
      const u = new URL(String(o || ''));
      if (u.protocol !== 'https:') return '';
      const h = u.hostname.toLowerCase();
      if (h === 'dogubox.kr' || h === 'www.dogubox.kr' || (h.endsWith('.workers.dev') && h.includes('dogubox'))) return u.origin;
      return '';
    } catch (e) { return ''; }
  };
  return allow(body && body.origin) || allow(pageUrl && pageUrl.origin) || 'https://dogubox.kr';
}
export function iaiInspectPage(path, status, html) {
  const head = String(html || '').slice(0, 30000);
  const title = ((head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
  const h1 = /<h1[\s>]/i.test(head);
  const main = /<main[\s>]/i.test(head);
  const findings = [];
  if (status !== 200) findings.push({ path, kind: 'status', detail: 'HTTP ' + status });
  if (status === 200 && !title) findings.push({ path, kind: 'title-missing', detail: 'title이 없습니다.' });
  if (status === 200 && !h1) findings.push({ path, kind: 'h1-missing', detail: 'h1이 없습니다.' });
  if (status === 200 && !main) findings.push({ path, kind: 'main-missing', detail: 'main이 없습니다.' });
  return { path, status, title: title.slice(0, 120), h1, main, findings };
}
export function iaiYoutubeSkeleton(html) {
  const m = String(html || '').match(/<ol[^>]*id=["']yt-o["'][^>]*>([\s\S]*?)<\/ol>/i);
  if (!m) return { present: false, skeletonOnly: false, skeletons: 0, links: 0 };
  const sk = (m[1].match(/hm-rsk/g) || []).length;
  const links = (m[1].match(/<a\b/gi) || []).length;
  return { present: true, skeletonOnly: sk >= 5 && links === 0, skeletons: sk, links };
}
export function iaiYoutubeFinding(skel, snap, seenEmpty) {
  if (!skel || !skel.present) return { kind: 'youtube-missing', severity: 'fail', issue: 62, detail: '홈에 유튜브 TOP 5 목록(id=yt-o)이 없습니다.' };
  const known = snap && snap.count != null;
  const count = known ? Number(snap.count) || 0 : null;
  if (skel.skeletonOnly && seenEmpty) return { kind: 'skeleton-stuck', severity: 'fail', issue: 62, detail: '운영자가 홈 유튜브 TOP 5가 빈 칸으로 남았다고 표시했습니다. 이슈 #62. 스냅샷 ' + (count == null ? '미확인' : count + '건') + '.' };
  if (skel.skeletonOnly && known && count <= 0) return { kind: 'skeleton-empty', severity: 'fail', issue: 62, detail: '홈 유튜브 TOP 5가 빈 스켈레톤(hm-rsk)이고 오늘 스냅샷이 비어 있습니다. 이슈 #62.' };
  if (skel.skeletonOnly) return { kind: 'skeleton-source-ok', severity: 'watch', issue: 62, detail: '홈 HTML의 유튜브 TOP 5는 스켈레톤으로 시작합니다. 오늘 스냅샷은 ' + (count == null ? '확인하지 못했습니다' : count + '건') + '입니다. 화면이 빈 칸으로 남으면 이슈 #62입니다. 이 점검은 브라우저를 실행하지 않습니다.' };
  return null;
}
async function iaiYtSnapCount(env) {
  const key = 'yt:snap:0:' + iaiKstDay();
  const raw = await iaiKvGet(env, key);
  if (raw == null) return { count: env && env.BLOG && env.BLOG.get ? 0 : null, key };
  try {
    const snap = JSON.parse(raw);
    const board = Array.isArray(snap.all) ? snap.all : [];
    return { count: board.length, key };
  } catch (e) { return { count: 0, key }; }
}
async function iaiGetPage(fetcher, origin, path, pages) {
  if (fetcher) {
    try {
      const res = await fetcher(origin + path, { redirect: 'manual', headers: { 'user-agent': 'dogubox-admin-health', accept: 'text/html' } });
      const text = typeof res.text === 'function' ? await res.text() : '';
      return { status: res.status, html: String(text).slice(0, 250000), via: 'fetch' };
    } catch (e) {
      if (pages && pages[path] != null) return { status: 0, html: String(pages[path]), via: 'fetch-error' };
      return { status: 0, html: '', via: 'fetch-error' };
    }
  }
  if (pages && pages[path] != null) return { status: 200, html: String(pages[path]), via: 'built' };
  return { status: 0, html: '', via: 'missing' };
}
export async function iaiRunHealth(env, opt) {
  const o = opt || {};
  const paths = iaiResolveHealthPaths(o.body || {}, env, o.paths);
  const origin = o.origin || 'https://dogubox.kr';
  const checks = [];
  const findings = [];
  let homeHtml = '';
  for (const path of paths) {
    const got = await iaiGetPage(o.fetch || null, origin, path, o.pages || {});
    const row = iaiInspectPage(path, got.status, got.html);
    checks.push({ path, status: row.status, title: row.title, h1: row.h1, main: row.main, via: got.via });
    findings.push.apply(findings, row.findings);
    if (path === '/') homeHtml = got.html;
  }
  const skel = paths.includes('/') ? iaiYoutubeSkeleton(homeHtml) : { present: false, skeletonOnly: false, skeletons: 0, links: 0 };
  const snap = paths.includes('/') ? await iaiYtSnapCount(env) : { count: null, key: '' };
  if (paths.includes('/')) {
    const yf = iaiYoutubeFinding(skel, snap, !!(o.body && o.body.seenEmpty));
    if (yf) findings.push(Object.assign({ path: '/' }, yf));
  }
  let summary = '';
  let model = '';
  let summaryError = '';
  if (env && env.AI && typeof env.AI.run === 'function') {
    const cap = await iaiTake(env);
    if (!cap.ok) summaryError = 'DAY_CAP';
    else {
      try {
        const ran = await iaiRun(env, 'fast', iaiMsgs('너는 운영자용 사이트 점검 요약만 한국어로 쓴다. 페이지를 고치거나 알림을 보내지 않는다. 없는 증상은 만들지 않는다. JSON만: {"summary":"4~8문장"}', '점검:\n' + JSON.stringify({ origin, checks, findings }).slice(0, 7000)), 700);
        try { summary = iaiClean(iaiParseJson(ran.text).summary, 800); } catch (e) { summary = iaiClean(ran.text, 800); }
        model = ran.model;
      } catch (e) { summaryError = (e && e.code) || 'MODEL'; }
    }
  } else summaryError = 'AI_NOT_CONFIGURED';
  const body = iaiDraft({
    kind: 'health', day: iaiKstDay(), origin, checks, findings,
    youtube: { present: skel.present, skeletonOnly: skel.skeletonOnly, snapCount: snap.count, snapKey: snap.key, issue: paths.includes('/') ? 62 : 0 },
    summary, model, summaryError
  });
  body.notify = await iaiNotify(env, { kind: 'health', summary, findings });
  body.sent = body.notify.sent === true;
  body.file = iaiFile('health-draft.json', { draft: true, published: false, sent: false, summary, findings, checks });
  await iaiKvPut(env, IAI_HEALTH_KEY, body, 14 * 86400);
  return body;
}
export async function iaiReadHealth(env) {
  const raw = await iaiKvGet(env, IAI_HEALTH_KEY);
  if (!raw) return iaiDraft({ kind: 'health', saved: null, note: '저장된 점검 보고서가 없습니다. 점검 크론(ADMIN_AI_HEALTH_CRON)은 기본적으로 꺼져 있습니다.' });
  try {
    const saved = JSON.parse(raw);
    return iaiDraft({ kind: 'health', saved, note: '' });
  } catch (e) { return iaiDraft({ kind: 'health', saved: null, note: '저장된 보고서를 읽지 못했습니다.' }); }
}
export async function iaiHealthScheduled(env, deps) {
  if (String(env && env.ADMIN_AI_HEALTH_CRON || '') !== '1') return { ran: false, reason: 'off', notified: false, sent: false };
  const d = deps || {};
  const report = await iaiRunHealth(env, { fetch: d.fetch || fetch, pages: d.pages || (typeof PAGES !== 'undefined' ? PAGES : {}), paths: d.paths, body: {}, origin: 'https://dogubox.kr' });
  return { ran: true, summarized: !!report.summary, key: IAI_HEALTH_KEY, notified: report.notify ? report.notify.sent === true : false, sent: false, reason: report.summaryError || '' };
}

const IAI_FILE_RE = /(?:(?:src|assets|tools|tests|i18n|legal)\/[\w./-]+\.(?:js|mjs|py|html|css)|build\.py)/g;
export function iaiGroupLogs(input) {
  let chunks = [];
  if (Array.isArray(input)) chunks = input.slice(0, 200);
  else if (input && typeof input === 'object') chunks = (Array.isArray(input.events) ? input.events : Array.isArray(input.logs) ? input.logs : [input]).slice(0, 200);
  else {
    const text = String(input || '').trim();
    if (!text) return [];
    if (text.startsWith('{') || text.startsWith('[')) {
      try { return iaiGroupLogs(JSON.parse(text)); } catch (e) { chunks = [text]; }
    } else chunks = text.split(/\n{2,}/).slice(0, 200);
  }
  const groups = new Map();
  for (const chunk of chunks) {
    const raw = typeof chunk === 'string' ? chunk.trim() : [chunk && (chunk.message || chunk.msg || chunk.error), chunk && chunk.scriptName, chunk && (chunk.stack || chunk.exceptions)].filter(Boolean).join('\n');
    if (!raw) continue;
    const msg = (String(raw).match(/(?:Error|Exception|TypeError|ReferenceError|message)[:\s]+([^\n]{6,180})/i) || [])[1] || String(raw).split('\n')[0].slice(0, 180);
    const sig = msg.replace(/[0-9a-f]{8,}/gi, '#').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 140) || '빈 메시지';
    const files = [];
    const found = String(raw).match(IAI_FILE_RE) || [];
    for (const f of found) if (!files.includes(f) && files.length < 8) files.push(f);
    const g = groups.get(sig) || { signature: sig, count: 0, sample: String(raw).slice(0, 300), files: [] };
    g.count += 1;
    for (const f of files) if (!g.files.includes(f)) g.files.push(f);
    groups.set(sig, g);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 12);
}
export function iaiErrorDraftFromModel(groups, raw) {
  const by = new Map(groups.map(g => [g.signature, g]));
  const causes = [];
  for (const c of (raw && raw.causes) || []) {
    const g = by.get(String(c && c.signature || ''));
    if (!g) continue;
    const cause = iaiClean(c.cause, 240);
    if (!cause) continue;
    causes.push({ signature: g.signature, count: g.count, cause, files: g.files.slice(), sample: g.sample, applied: false });
    if (causes.length >= 12) break;
  }
  return iaiDraft({ kind: 'errors', groups, causes, externalApi: false });
}

function iaiNum(v) { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function iaiStageValue(stats, id) {
  const stages = stats && stats.funnel && stats.funnel.stages;
  if (!Array.isArray(stages)) return null;
  const s = stages.find(x => x && x.id === id);
  const w = s && s.values && s.values.week;
  return w && (w.status === 'OBSERVED' || w.status === 'PARTIAL') ? iaiNum(w.value) : null;
}
export function iaiWeeklyBrief(stats) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const weekTools = (s.toolViews && s.toolViews.week && s.toolViews.week.tools) || {};
  const monthTools = (s.toolViews && s.toolViews.month && s.toolViews.month.tools) || {};
  const slugs = [...new Set(Object.keys(weekTools).concat(Object.keys(monthTools)))];
  const tools = [];
  for (const slug of slugs) {
    const week = iaiNum(weekTools[slug]);
    const month = iaiNum(monthTools[slug]);
    const prior = week != null && month != null && month >= week ? month - week : null;
    const weekRate = week == null ? null : week / 7;
    const priorRate = prior == null ? null : prior / 23;
    let delta = null;
    if (weekRate != null && priorRate != null && priorRate > 0) delta = Math.round((weekRate - priorRate) / priorRate * 1000) / 1000;
    tools.push({ slug, week, month, prior, delta });
  }
  const rising = tools.filter(t => t.delta != null && t.delta >= 0.15 && t.week >= 5).sort((a, b) => b.delta - a.delta).slice(0, 5);
  const falling = tools.filter(t => t.delta != null && t.delta <= -0.15 && (t.prior || 0) >= 5).sort((a, b) => a.delta - b.delta).slice(0, 5);
  const order = [['visits', '방문'], ['toolViews', '도구 조회'], ['select', '파일 선택'], ['start', '시작'], ['success', '성공'], ['download', '다운로드']];
  const stages = order.map(([id, label]) => ({ id, label, week: id === 'visits' ? (iaiNum(s.summary && s.summary.week && s.summary.week.visits) || iaiStageValue(s, id)) : id === 'toolViews' ? (iaiNum(s.toolViews && s.toolViews.week && s.toolViews.week.value) || iaiStageValue(s, id)) : iaiStageValue(s, id) }));
  const dropoffs = [];
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1], cur = stages[i];
    if (prev.week == null || cur.week == null || prev.week < 20) continue;
    const ratio = cur.week / prev.week;
    if (ratio < 0.6) dropoffs.push({ from: prev.label, to: cur.label, fromValue: prev.week, toValue: cur.week, ratio: Math.round(ratio * 1000) / 1000, note: '횟수 비교입니다. 단위가 달라 전환율로 쓰지 않습니다.' });
  }
  return {
    status: iaiClean(s.status, 40),
    message: iaiClean(s.message, 180),
    visitsWeek: iaiNum(s.summary && s.summary.week && s.summary.week.visits),
    tools: tools.filter(t => t.week != null).sort((a, b) => (b.week || 0) - (a.week || 0)).slice(0, 12),
    rising, falling, stages, dropoffs,
    warning: Array.isArray(s.funnel && s.funnel.warnings) ? s.funnel.warnings.slice(0, 3).map(w => iaiClean(w, 180)) : []
  };
}
export function iaiStatsDraftFromModel(brief, raw) {
  const report = iaiClean(raw && raw.report, 1800);
  return iaiDraft({ kind: 'stats', brief, report, note: '주간 초안입니다. 공개하거나 알림을 보내지 않습니다.' });
}

function iaiFold(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
export function iaiCoveredBlob(pages, tools) {
  const parts = [];
  const map = pages || {};
  for (const p of Object.keys(map)) {
    if (!iaiSitemapKeep(p)) continue;
    parts.push(p);
    const head = String(map[p] || '').slice(0, 2000);
    const title = ((head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '');
    if (title) parts.push(title);
  }
  for (const t of tools || []) parts.push(t && t.slug, t && t.short, t && t.title, t && t.desc, t && t.card);
  return iaiFold(parts.filter(Boolean).join('\n'));
}
export function iaiKeywordGaps(keywords, blob) {
  const covered = [];
  const gaps = [];
  const seen = new Set();
  for (const row of keywords || []) {
    const kw = iaiClean(row && row.kw, 40);
    const demand = Number(row && (row.demand != null ? row.demand : row.total != null ? row.total : row.nv));
    const key = iaiFold(kw);
    if (!kw || key.length < 2 || seen.has(key) || !Number.isFinite(demand) || demand < 100) continue;
    seen.add(key);
    const item = { kw, demand: Math.round(demand), source: iaiClean(row && row.source, 40) };
    if (blob && blob.includes(key)) covered.push(item);
    else gaps.push(item);
  }
  gaps.sort((a, b) => b.demand - a.demand);
  covered.sort((a, b) => b.demand - a.demand);
  return { gaps: gaps.slice(0, 15), covered: covered.length };
}
function iaiKstDays() {
  const now = Date.now();
  return [0, 1].map(d => new Date(now + 9 * 3600e3 - d * 86400000).toISOString().slice(0, 10));
}
export async function iaiLoadKeywordRows(env) {
  const rows = [];
  if (!env || !env.BLOG || !env.BLOG.get) return rows;
  const days = iaiKstDays();
  for (const cat of IAI_KW_CATS) {
    for (const day of days) {
      const raw = await iaiKvGet(env, 'br2:snap:' + cat + ':' + day);
      if (!raw) continue;
      try {
        const snap = JSON.parse(raw);
        for (const r of (snap.rows || []).slice(0, 30)) rows.push({ kw: r.kw, total: r.total, source: 'br2:' + cat });
      } catch (e) {}
      break;
    }
  }
  for (const day of days) {
    const raw = await iaiKvGet(env, 'yt:snap:0:' + day);
    if (!raw) continue;
    try {
      const snap = JSON.parse(raw);
      const nv = snap.nv || {};
      for (const kw of Object.keys(nv)) if (typeof nv[kw] === 'number' && nv[kw] >= 0) rows.push({ kw, nv: nv[kw], source: 'yt:snap:0' });
    } catch (e) {}
    break;
  }
  return rows;
}
export function iaiKeywordDraftFromModel(gaps, raw) {
  const allow = new Map(gaps.map(g => [iaiFold(g.kw), g]));
  const topics = [];
  for (const t of (raw && raw.topics) || []) {
    const g = allow.get(iaiFold(t && t.keyword));
    if (!g) continue;
    const kind = t.kind === 'tool' ? 'tool' : 'blog';
    const title = iaiClean(t.title, 70);
    const why = iaiClean(t.why, 180);
    if (!title) continue;
    topics.push({ keyword: g.kw, demand: g.demand, source: g.source, kind, title, why, draft: true });
    if (topics.length >= 12) break;
  }
  return iaiDraft({ kind: 'keywords', topics, externalApi: false, note: '이미 모아 둔 스냅샷만 비교했습니다. 네이버 API를 새로 호출하지 않았고, 글을 올리지 않았습니다.' });
}

export function iaiToolCopyFromModel(raw, meta) {
  const name = iaiClean(meta && meta.name, 40);
  const a = raw || {};
  const title = iaiClean(a.title || name, 80);
  const description = iaiClean(a.description || (meta && meta.description), IAI_DESC_MAX + 40);
  const lead = iaiClean(a.lead || (meta && meta.description), 240);
  const steps = (Array.isArray(a.steps) ? a.steps : []).slice(0, 6).map(s => ({ name: iaiClean(s && (s.name || s.h), 40), text: iaiClean(s && (s.text || s.p), 180) })).filter(s => s.name && s.text);
  const faq = (Array.isArray(a.faq) ? a.faq : []).slice(0, 6).map(f => ({ q: iaiClean(f && f.q, 80), a: iaiClean(f && f.a, 240) })).filter(f => f.q && f.a);
  const howto = steps.map(s => '<li><b>' + esc(s.name) + '</b>: ' + esc(s.text) + '</li>').join('\n');
  const faqHtml = faq.map(f => '<p><b>' + esc(f.q) + '</b><br>' + esc(f.a) + '</p>').join('\n');
  const afterHtml = '<div class="g-art">\n<h2 id="howto">' + esc(name) + ' 쓰는 법 ' + steps.length + '단계</h2>\n<div class="g-sum">\n<ol>\n' + howto + '\n</ol>\n</div>\n<h2 id="faq">자주 묻는 질문</h2>\n' + faqHtml + '\n</div>\n';
  const text = ['# 초안 (파일에 넣지 않음. published: false)', 'title: ' + title, 'desc: ' + description, 'lead: ' + lead, '', '--- tools/<slug>.after.html 초안 ---', afterHtml].join('\n');
  return iaiDraft({
    kind: 'tool-copy', saved: false, name, title, description, lead, steps, faq, afterHtml,
    titleLong: [...title].length > IAI_TITLE_MAX, descLong: [...description].length > IAI_DESC_MAX,
    file: { name: 'tool-draft.txt', type: 'text/plain; charset=utf-8', body: text }
  });
}

export function iaiFormLines(files) {
  const out = [];
  const names = Object.keys(files || {}).sort();
  for (const file of names) {
    if (!/^[\w./-]+$/.test(file) || file.includes('..')) continue;
    const lines = String(files[file] || '').split(/\n/);
    for (let i = 0; i < lines.length; i++) {
      const text = lines[i].replace(/\s+/g, ' ').trim().slice(0, 240);
      if (text.replace(/[^가-힣]/g, '').length < 4) continue;
      out.push({ file, line: i + 1, text });
      if (out.length >= 80) return out;
    }
  }
  return out;
}
export function iaiFormSources(d) {
  if (d && d.formSrc && Object.keys(d.formSrc).length) return d.formSrc;
  const out = {};
  if (typeof ASSETS !== 'undefined' && ASSETS['/assets/docsimple.js']) {
    const a = ASSETS['/assets/docsimple.js'];
    out['assets/docsimple.js'] = Array.isArray(a) ? String(a[1] || '') : String(a);
  }
  if (typeof IAI_FORM_SRC !== 'undefined' && IAI_FORM_SRC) {
    for (const k of Object.keys(IAI_FORM_SRC)) out[k] = IAI_FORM_SRC[k];
  }
  return out;
}
export function iaiFormDraftFromModel(lines, raw) {
  const by = new Map(lines.map(x => [x.file + ':' + x.line, x]));
  const suggestions = [];
  for (const s of (raw && raw.suggestions) || []) {
    const file = String(s && s.file || '');
    const line = parseInt(s && s.line, 10);
    const src = by.get(file + ':' + line);
    if (!src) continue;
    const suggestion = iaiClean(s.suggestion || s.after, 200);
    const why = iaiClean(s.why, 160);
    if (!suggestion) continue;
    suggestions.push({ file, line, text: src.text, suggestion, why, applied: false });
    if (suggestions.length >= 30) break;
  }
  return iaiDraft({ kind: 'forms', saved: false, scanned: lines.length, suggestions, note: '파일을 고치지 않았습니다.' });
}

export function iaiMissingAlts(pages) {
  const out = [];
  const keys = Object.keys(pages || {});
  for (const path of keys) {
    if (String(path).startsWith('/admin')) continue;
    const html = String(pages[path] || '');
    const re = /<img\b[^>]*>/gi;
    let m;
    while ((m = re.exec(html))) {
      const tag = m[0];
      const altM = tag.match(/\balt\s*=\s*(['"])([\s\S]*?)\1/i);
      const alt = altM ? altM[2].replace(/\s+/g, ' ').trim() : '';
      if (alt) continue;
      const srcM = tag.match(/\bsrc\s*=\s*(['"])([^'"]+)\1/i);
      const src = srcM ? srcM[2].slice(0, 200) : '';
      const before = html.slice(Math.max(0, m.index - 500), m.index);
      const heads = before.match(/<h[1-3][^>]*>[^<]{1,80}<\/h[1-3]>/gi);
      const context = heads ? heads[heads.length - 1].replace(/<[^>]+>/g, '').trim() : '';
      const line = html.slice(0, m.index).split('\n').length;
      out.push({ path, src, line, context: context.slice(0, 80), where: 'page', decorative: /aria-hidden\s*=\s*["']true["']/i.test(tag) });
      if (out.length >= 20) return out;
    }
  }
  return out;
}
export function iaiBlogAltGaps(index, posts) {
  const out = [];
  for (const row of (index || []).slice(0, 30)) {
    const src = String(row && row.img || '').slice(0, 200);
    if (!src) continue;
    out.push({ path: '/blog/' + iaiClean(row.slug, 80) + '/', src, line: 0, context: iaiClean(row.title, 80), where: 'blog-thumb', decorative: false });
    if (out.length >= 12) break;
  }
  for (const post of (posts || []).slice(0, 6)) {
    const title = iaiClean(post && (post.title || (post.meta && post.meta.title) || (post.art && post.art.title)), 80);
    const slug = iaiClean(post && (post.slug || (post.meta && post.meta.slug)), 80);
    const photos = (post && (post.photos || (post.art && post.art.photos))) || [];
    photos.slice(0, 4).forEach((ph, i) => {
      const src = String(ph && (ph.src || ph.tiny) || '').slice(0, 200);
      const alt = iaiClean(ph && ph.alt, 120);
      if (!src || alt) return;
      out.push({ path: '/blog/' + slug + '/', src, line: i + 1, context: title, where: 'blog-photo', decorative: false });
    });
  }
  return out.slice(0, 16);
}
async function iaiLoadBlogAlts(env) {
  if (!env || !env.BLOG || !env.BLOG.get) return [];
  let idx = [];
  try { idx = JSON.parse(await env.BLOG.get('idx') || '[]'); } catch (e) { idx = []; }
  if (!Array.isArray(idx)) idx = [];
  const posts = [];
  for (const row of idx.filter(x => x && x.status === 'pub' && x.id).slice(0, 6)) {
    const raw = await iaiKvGet(env, 'post:' + String(row.id).replace(/[^\w-]/g, '').slice(0, 40));
    if (!raw) continue;
    try { posts.push(JSON.parse(raw)); } catch (e) {}
  }
  return iaiBlogAltGaps(idx.filter(x => x && x.status === 'pub'), posts);
}
export function iaiAltDraftFromModel(items, raw, via) {
  const bag = new Map();
  for (const s of (raw && (raw.alts || raw.items)) || []) {
    bag.set(String(s && s.path || '') + '|' + String(s && s.src || ''), iaiClean(s && s.alt, 120));
  }
  const alts = items.map(it => {
    const alt = bag.get(it.path + '|' + it.src) || (it.context ? iaiClean(it.context + ' 관련 이미지', 120) : '');
    return { path: it.path, src: it.src, line: it.line, where: it.where, context: it.context, alt, draft: true, applied: false };
  });
  return iaiDraft({ kind: 'alt', saved: false, via: via || 'text', alts, note: '대체 텍스트 초안입니다. 페이지에 넣지 않았습니다.' });
}
function iaiImageData(input) {
  const t = String(input || '').trim();
  if (!t || t.length > 200000) return '';
  if (t.startsWith('data:image/')) return t;
  if (/^[A-Za-z0-9+/=\s]+$/.test(t) && t.replace(/\s/g, '').length >= 16) return 'data:image/png;base64,' + t.replace(/\s/g, '');
  return '';
}

async function iaiNeedModel(env) {
  const gate = await iaiUseModel(env);
  if (gate.error) return gate;
  return { cap: gate.cap };
}

export async function iaiRouteExtra(ctx) {
  const path = ctx.path;
  const env = ctx.env || {};
  const body = ctx.body || {};
  const d = ctx.d || {};
  if (path === '/api/admin/ai/health') {
    const origin = iaiHealthOrigin(ctx.url, body);
    const data = await iaiRunHealth(env, { fetch: d.fetch || fetch, pages: d.pages || {}, body, origin });
    if (data.summaryError === 'DAY_CAP' && !data.summary) return { response: iaiJson({ error: 'DAY_CAP', message: '오늘 내부 AI 호출 상한에 닿았습니다. 점검 결과만 저장했을 수 있습니다.', findings: data.findings }, 429) };
    return { data };
  }
  if (path === '/api/admin/ai/errors') {
    const groups = iaiGroupLogs(body.events || body.logs || body.text || '');
    if (!groups.length) return { response: iaiJson({ error: 'BAD_REQUEST', message: '붙여 넣을 로그가 없습니다. Cloudflare API는 호출하지 않습니다.' }, 400) };
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const ran = await iaiRun(env, 'fast', iaiMsgs('너는 오류 로그의 원인 후보만 한국어로 적는다. 고치거나 배포하지 않는다. 로그에 없는 파일은 만들지 않는다. JSON만: {"causes":[{"signature":"","cause":""}]}', '묶음:\n' + JSON.stringify(groups.map(g => ({ signature: g.signature, count: g.count, files: g.files, sample: g.sample })))), 900);
    const data = iaiErrorDraftFromModel(groups, iaiParseJson(ran.text));
    data.model = ran.model;
    data.file = iaiFile('errors-draft.json', { draft: true, published: false, causes: data.causes });
    return { data };
  }
  if (path === '/api/admin/ai/stats') {
    let stats = body.stats && typeof body.stats === 'object' ? body.stats : null;
    if (!stats && typeof d.readStats === 'function') stats = await d.readStats(env);
    else if (!stats && typeof read === 'function') {
      try { stats = await read(env); } catch (e) { stats = { status: 'PROVIDER_ERROR', message: '통계를 읽지 못했습니다.' }; }
    }
    if (!stats) return { response: iaiJson({ error: 'NO_DATA', message: '통계가 없습니다. 관리 화면과 같은 값을 붙여 넣거나, 통계 비밀값이 연결된 환경에서 다시 시도하세요. 외부 토큰은 이 요청에 적지 마세요.' }, 400) };
    const brief = iaiWeeklyBrief(stats);
    if (brief.status === 'NOT_CONFIGURED' || brief.status === 'AUTH_REQUIRED') return { data: iaiDraft({ kind: 'stats', brief, report: '', note: brief.message || '통계를 읽지 못했습니다. 모델을 부르지 않았습니다.' }) };
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const ran = await iaiRun(env, 'fast', iaiMsgs('너는 운영자용 주간 이용 해석만 한국어로 쓴다. 숫자는 입력에 있는 것만 쓰고, 전환율이라고 단정하지 않는다. 오르고 내린 도구와 숫자가 줄어든 지점을 적는다. JSON만: {"report":""}', JSON.stringify(brief)), 1000);
    let parsed = {};
    try { parsed = iaiParseJson(ran.text); } catch (e) { parsed = { report: ran.text }; }
    const data = iaiStatsDraftFromModel(brief, parsed);
    data.model = ran.model;
    data.file = iaiFile('stats-draft.json', { draft: true, published: false, brief, report: data.report });
    return { data };
  }
  if (path === '/api/admin/ai/keywords') {
    const day = iaiKstDay();
    const cacheKey = IAI_KW_CACHE_PREFIX + day;
    if (!Array.isArray(body.keywords) && body.refresh !== true) {
      const hit = await iaiKvGet(env, cacheKey);
      if (hit) {
        try { const cached = JSON.parse(hit); cached.cache = 'HIT'; return { data: cached }; } catch (e) {}
      }
    }
    const rows = Array.isArray(body.keywords) ? body.keywords.map(k => Object.assign({ source: 'request' }, k)) : await iaiLoadKeywordRows(env);
    if (!rows.length) return { data: iaiDraft({ kind: 'keywords', topics: [], externalApi: false, cache: 'MISS', note: '비교할 키워드 스냅샷이 없고, 요청에도 키워드가 없습니다. 네이버 API는 호출하지 않았습니다.' }) };
    const blob = iaiCoveredBlob(body.pages || d.pages, d.tools);
    const gap = iaiKeywordGaps(rows, blob);
    if (!gap.gaps.length) return { data: iaiDraft({ kind: 'keywords', topics: [], covered: gap.covered, externalApi: false, note: '검색 수요가 있는 말은 사이트맵·도구 문구에 이미 있습니다. 모델을 부르지 않았습니다.' }) };
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const ran = await iaiRun(env, 'fast', iaiMsgs('너는 도구박스에 아직 없는 주제만 한국어로 제안한다. 글을 올리지 않는다. 검색수는 입력값을 바꾸지 않는다. kind는 tool 또는 blog. JSON만: {"topics":[{"keyword":"","kind":"blog","title":"","why":""}]}', JSON.stringify(gap.gaps)), 900);
    const data = iaiKeywordDraftFromModel(gap.gaps, iaiParseJson(ran.text));
    data.model = ran.model;
    data.covered = gap.covered;
    data.cache = 'MISS';
    data.file = iaiFile('keyword-draft.json', { draft: true, published: false, topics: data.topics });
    if (!Array.isArray(body.keywords)) await iaiKvPut(env, cacheKey, data, 86400);
    return { data };
  }
  if (path === '/api/admin/ai/tool-copy') {
    const name = iaiClean(body.name, 40);
    const description = iaiClean(body.description, 300);
    if (!name || !description) return { response: iaiJson({ error: 'BAD_REQUEST', message: '도구 이름과 설명을 넣어 주세요.' }, 400) };
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const ran = await iaiRun(env, 'draft', iaiMsgs('너는 도구박스 도구 페이지 초안만 한국어 존댓말로 쓴다. 파일을 만들지 않는다. title은 60자 안, description은 160자 안을 목표로 한다. JSON만: {"title":"","description":"","lead":"","steps":[{"name":"","text":""}],"faq":[{"q":"","a":""}]}', '도구 이름: ' + name + '\n설명: ' + description), 1200);
    const data = iaiToolCopyFromModel(iaiParseJson(ran.text), { name, description });
    data.model = ran.model;
    return { data };
  }
  if (path === '/api/admin/ai/forms') {
    const files = (body.files && typeof body.files === 'object') ? body.files : iaiFormSources(d);
    const lines = iaiFormLines(files).slice(0, 40);
    if (!lines.length) return { data: iaiDraft({ kind: 'forms', saved: false, scanned: 0, suggestions: [], note: '검수할 한국어 서식 문구가 없습니다. 파일을 고치지 않았습니다.' }) };
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const ran = await iaiRun(env, 'fast', iaiMsgs('너는 한국어 서식 문구의 맞춤법·어색한 표현만 고친다. 법률 결론을 바꾸지 않는다. 파일을 수정하지 않는다. 입력에 있는 file·line만 쓴다. JSON만: {"suggestions":[{"file":"","line":1,"suggestion":"","why":""}]}', JSON.stringify(lines)), 1200);
    const data = iaiFormDraftFromModel(lines, iaiParseJson(ran.text));
    data.model = ran.model;
    data.file = iaiFile('forms-draft.json', { draft: true, published: false, applied: false, suggestions: data.suggestions });
    return { data };
  }
  if (path === '/api/admin/ai/alt') {
    const pages = body.pages || d.pages || {};
    let items = iaiMissingAlts(pages);
    if (body.html) items = items.concat(iaiMissingAlts({ '/pasted/': String(body.html).slice(0, 200000) }));
    if (!body.pages && !body.html) items = items.concat(await iaiLoadBlogAlts(env));
    items = items.slice(0, 16);
    if (!items.length) return { data: iaiDraft({ kind: 'alt', saved: false, alts: [], note: 'alt가 비어 있는 img를 찾지 못했습니다. 페이지를 고치지 않았습니다.' }) };
    const image = iaiImageData(body.image);
    const gate = await iaiNeedModel(env);
    if (gate.error) return { response: gate.error };
    const prompt = '빠진 alt 초안만 한국어로. 장식 이미지면 "장식"이라고만. 40자 안. JSON만: {"alts":[{"path":"","src":"","alt":""}]}\n' + JSON.stringify(items.map(it => ({ path: it.path, src: it.src, context: it.context, where: it.where, decorative: it.decorative })));
    let ran = null;
    let via = 'text';
    if (image) {
      try {
        const out = await env.AI.run(IAI_MODELS.vision, { messages: iaiMsgs('너는 이미지 대체 텍스트 초안만 만든다. 페이지에 넣지 않는다.', prompt), image });
        const text = iaiExtractText(out);
        if (text) { ran = { text, model: IAI_MODELS.vision }; via = 'vision'; }
      } catch (e) { ran = null; }
    }
    if (!ran) {
      ran = await iaiRun(env, 'fast', iaiMsgs('너는 주변 문장으로 이미지 대체 텍스트 초안만 만든다. 보이지 않는 내용은 꾸미지 않는다. 페이지에 넣지 않는다.', prompt), 800);
      via = 'text';
    }
    let parsed = {};
    try { parsed = iaiParseJson(ran.text); } catch (e) { const err = new Error('JSON'); err.code = 'MODEL'; throw err; }
    const data = iaiAltDraftFromModel(items, parsed, via);
    data.model = ran.model;
    data.file = iaiFile('alt-draft.json', { draft: true, published: false, applied: false, alts: data.alts });
    return { data };
  }
  return null;
}

export function iaiExtraHtml() {
  return '<section data-panel="hl" hidden><h2>사이트 자동 점검</h2><p class="note">사이트맵에 있는 주요 주소를 읽어 HTTP 상태와 title·h1·main, 홈 유튜브 TOP 5 스켈레톤(이슈 #62)을 봅니다. 브라우저는 실행하지 않습니다. 결과는 KV에 남습니다. 메일은 자동화의 매일 점검이 켜져 있거나, ADMIN_AI_NOTIFY=1 이고 채널이 email 일 때만 운영자에게 갑니다. 점검 크론 ADMIN_AI_HEALTH_CRON 은 기본 꺼짐입니다.</p><label for="hl-paths">주소 (비우면 기본 목록, 쉼표·줄바꿈)</label><textarea id="hl-paths" placeholder="/ 와 /pdf-merge/"></textarea><label class="ck"><input id="hl-seen" type="checkbox"> 화면에서 유튜브 TOP 5가 빈 칸으로 남았습니다</label><button id="hl-go" type="button">점검하고 요약</button><button id="hl-saved" class="alt" type="button">저장된 보고서</button><div id="hl-out"></div></section>'
    + '<section data-panel="er" hidden><h2>오류 로그 분석</h2><p class="note">Cloudflare 오류 로그나 JSON을 붙여 넣으면 원인 후보와 고칠 파일을 묶습니다. Cloudflare API는 호출하지 않고, 저장소의 오류 전용 저장소도 없습니다.</p><label for="er-text">로그</label><textarea id="er-text" placeholder="붙여 넣은 로그"></textarea><button id="er-go" type="button">원인 후보</button><div id="er-out"></div></section>'
    + '<section data-panel="st" hidden><h2>이용 통계 해석</h2><p class="note">관리 화면이 모으는 방문·도구·퍼널 숫자로 주간 초안을 씁니다. 비우면 그 통계를 읽습니다. 숫자를 새로 만들지 않고, 전환율로 단정하지 않습니다.</p><label for="st-json">통계 JSON (선택)</label><textarea id="st-json" placeholder="비우면 관리 통계"></textarea><button id="st-go" type="button">주간 해석</button><div id="st-out"></div></section>'
    + '<section data-panel="kw" hidden><h2>키워드 기회</h2><p class="note">이미 저장한 블로그·유튜브 스냅샷과 사이트맵을 비교합니다. 네이버 API를 새로 부르지 않고, 하루 동안 결과를 캐시합니다. 글을 올리지 않습니다.</p><label for="kw-json">키워드 JSON (선택)</label><textarea id="kw-json" placeholder="[{&quot;kw&quot;:&quot;주민등록등본&quot;,&quot;total&quot;:12000}]"></textarea><button id="kw-go" type="button">기회 찾기</button><div id="kw-out"></div></section>'
    + '<section data-panel="tc" hidden><h2>새 도구 페이지 문구</h2><p class="note">이름과 설명으로 제목, 메타 설명, 도입, 사용 단계, FAQ 초안을 만듭니다. 파일로 저장하지 않습니다.</p><label for="tc-name">도구 이름</label><input id="tc-name" maxlength="40"><label for="tc-desc">설명</label><textarea id="tc-desc"></textarea><button id="tc-go" type="button">문구 초안</button><div id="tc-out"></div></section>'
    + '<section data-panel="fm" hidden><h2>서식 문구 검수</h2><p class="note">사직서·증명서 등 서식 문구의 맞춤법과 어색한 표현을 파일·줄과 함께 제안합니다. 원본은 그대로 둡니다.</p><button id="fm-go" type="button">서식 검수</button><div id="fm-out"></div></section>'
    + '<section data-panel="al" hidden><h2>이미지 대체 텍스트</h2><p class="note">빌드된 페이지와 블로그에서 alt가 없는 img를 찾고 초안을 만듭니다. 이미지 바이트를 넣으면 비전 모델을 쓰고, 없으면 주변 문장으로 씁니다. 페이지에 넣지 않습니다.</p><label for="al-b64">이미지 base64 (선택, 한 장)</label><textarea id="al-b64" placeholder="data:image/png;base64,..."></textarea><button id="al-go" type="button">대체 텍스트 초안</button><div id="al-out"></div></section>';
}
export function iaiExtraScript() {
  return "function tabGo(id){var bs=document.querySelectorAll('[data-tab]');for(var i=0;i<bs.length;i++){var on=bs[i].getAttribute('data-tab')===id;bs[i].className=on?'tab on':'tab';bs[i].setAttribute('aria-selected',on?'true':'false');}var ps=document.querySelectorAll('[data-panel]');for(var j=0;j<ps.length;j++){var pid=ps[j].getAttribute('data-panel'),tabbed=false;for(var k=0;k<bs.length;k++)if(bs[k].getAttribute('data-tab')===pid)tabbed=true;if(!tabbed)continue;ps[j].hidden=pid!==id;}}"
    + "var tbs=document.querySelectorAll('[data-tab]');for(var ti=0;ti<tbs.length;ti++){tbs[ti].onclick=function(){tabGo(this.getAttribute('data-tab'));};}"
    + "function linesOf(id){var el=document.getElementById(id);return el?el.value.split(/[\\s,]+/).map(function(s){return s.trim();}).filter(Boolean):[];}"
    + "function readJson(id){var raw=document.getElementById(id).value.trim();if(!raw)return {ok:true,value:null};try{return {ok:true,value:JSON.parse(raw)};}catch(e){say('JSON을 확인해 주세요.','err');return {ok:false};}}"
    + "document.getElementById('hl-go').onclick=function(){api('/api/admin/ai/health',{paths:linesOf('hl-paths'),seenEmpty:document.getElementById('hl-seen').checked}).then(function(j){if(j)show('hl-out',j);});};"
    + "document.getElementById('hl-saved').onclick=function(){api('/api/admin/ai/health').then(function(j){if(j)show('hl-out',j);});};"
    + "document.getElementById('er-go').onclick=function(){api('/api/admin/ai/errors',{text:document.getElementById('er-text').value}).then(function(j){if(j)show('er-out',j);});};"
    + "document.getElementById('st-go').onclick=function(){var p=readJson('st-json');if(!p.ok)return;api('/api/admin/ai/stats',p.value?{stats:p.value}:{}).then(function(j){if(j)show('st-out',j);});};"
    + "document.getElementById('kw-go').onclick=function(){var p=readJson('kw-json');if(!p.ok)return;var body={};if(Array.isArray(p.value))body.keywords=p.value;else if(p.value&&typeof p.value==='object')body=p.value;api('/api/admin/ai/keywords',body).then(function(j){if(j)show('kw-out',j);});};"
    + "document.getElementById('tc-go').onclick=function(){api('/api/admin/ai/tool-copy',{name:document.getElementById('tc-name').value,description:document.getElementById('tc-desc').value}).then(function(j){if(j)show('tc-out',j);});};"
    + "document.getElementById('fm-go').onclick=function(){api('/api/admin/ai/forms',{}).then(function(j){if(j)show('fm-out',j);});};"
    + "document.getElementById('al-go').onclick=function(){var b64=document.getElementById('al-b64').value.trim();api('/api/admin/ai/alt',b64?{image:b64}:{}).then(function(j){if(j)show('al-out',j);});};";
}
