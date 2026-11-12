import { esc, IAI_LOCALES, iaiClean, iaiJson, iaiUseModel, iaiRun, iaiMsgs, iaiParseJson, iaiQnaDraftFromModel, iaiTranslationDraft, iaiSeoScan, iaiSeoMerge } from './internal-ai.mjs';
import { iaiSetNotifyExtra, iaiRunHealth, iaiGroupLogs, iaiErrorDraftFromModel, iaiWeeklyBrief, iaiStatsDraftFromModel, iaiLoadKeywordRows, iaiKeywordGaps, iaiCoveredBlob, iaiKeywordDraftFromModel, iaiBlogAltGaps, iaiAltDraftFromModel } from './internal-ai-ext.mjs';

// 운영자 전용 자동화. 트리거 → 기존 Workers AI 초안 → 운영자 메일 → /admin/ai/ 에서 승인.
// 공개 글·Q&A 답변·번역 파일을 바꾸지 않는다. 장부·회원(USERS)은 읽지 않는다.
// 전체 스위치 ADMIN_WORKFLOWS 와 워크플로별 스위치는 기본 꺼짐. 주소는 환경 변수만 쓴다.

export const IWF_LIST = [
  { id: 'daily-health', flag: 'ADMIN_WF_HEALTH', name: '매일 사이트 점검', detail: '문제가 있으면 원인 요약을 메일로 보냅니다.' },
  { id: 'new-qna', flag: 'ADMIN_WF_QNA', name: '새 질문 답변 초안', detail: '질문을 분류하고 답변 초안을 메일로 보냅니다. 승인해도 올리지 않습니다.' },
  { id: 'error-spike', flag: 'ADMIN_WF_ERRORS', name: '오류 급증', detail: '같은 오류가 기준을 넘으면 고칠 요약을 메일로 보냅니다.' },
  { id: 'weekly-report', flag: 'ADMIN_WF_WEEKLY', name: '월요일 주간 보고', detail: '월요일 오전(KST)에 이용 통계와 키워드 기회를 메일로 보냅니다.' },
  { id: 'new-blog-post', flag: 'ADMIN_WF_BLOG', name: '새 블로그 글 초안', detail: '8개 언어 번역, 대체 텍스트, SEO 초안을 만들고 준비되었다고 알립니다.' }
];
export const IWF_QNA_MAX_SQL = 'SELECT id FROM q WHERE hidden = 0 ORDER BY id DESC LIMIT 1';
export const IWF_QNA_SQL = 'SELECT id, cat, title, body, created, ncom FROM q WHERE hidden = 0 AND id > ? ORDER BY id ASC LIMIT 5';
export const IWF_ERROR_LIMIT = '오류 전용 저장소는 없습니다. Analytics Engine EV(익명 사용 횟수)와 Cloudflare API는 읽지 않습니다. 크론은 블로그 운영 로그(KV log)의 오류 문구만 보고, 지금 실행에 붙인 글만 추가로 분석합니다.';
export const IWF_QNA_LIMIT = 'Q&A D1 바인딩(QNA)이 없어 새 질문을 찾지 못했습니다. 질문 표가 연결된 Worker에서만 감지합니다.';
const IWF_STATE_KEY = 'iai:wf:state';
const IWF_ADMIN_URL = 'https://dogubox.kr/admin/ai/';
const IWF_COOL_SHORT = 60000;
const iaiWfMem = { state: null };

export function iaiWfResetForTests() { iaiWfMem.state = null; }

export function iaiKstParts(now) {
  const t = new Date((now == null ? Date.now() : now) + 9 * 3600e3);
  return { day: t.toISOString().slice(0, 10), hour: t.getUTCHours(), weekday: t.getUTCDay() };
}
export function iaiWeeklyDue(now, manual) {
  if (manual) return true;
  const p = iaiKstParts(now);
  return p.weekday === 1 && p.hour < 12;
}
export function iaiWfEnabled(env, id) {
  const row = IWF_LIST.find(x => x.id === id);
  if (!row) return false;
  return String(env && env.ADMIN_WORKFLOWS || '') === '1' && String(env[row.flag] || '') === '1';
}
export function iaiWfProblems(findings) {
  return (findings || []).filter(f => f && f.severity !== 'watch');
}
export function iaiWfErrorThreshold(env) {
  const n = parseInt(env && env.ADMIN_WF_ERROR_THRESHOLD, 10);
  if (!n || n < 2) return 5;
  return Math.min(n, 100);
}

function iaiWfBlank() {
  return { v: 1, cursor: { qna: 0, qnaBoot: false, blog: [], blogBoot: false }, last: {}, cool: {}, queue: [] };
}
function iaiWfNormalize(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const cursor = s.cursor && typeof s.cursor === 'object' ? s.cursor : {};
  return {
    v: 1,
    cursor: {
      qna: Number(cursor.qna) || 0,
      qnaBoot: !!cursor.qnaBoot,
      blog: Array.isArray(cursor.blog) ? cursor.blog.map(x => String(x).slice(0, 40)).filter(Boolean).slice(-400) : [],
      blogBoot: !!cursor.blogBoot
    },
    last: s.last && typeof s.last === 'object' ? s.last : {},
    cool: s.cool && typeof s.cool === 'object' ? s.cool : {},
    queue: Array.isArray(s.queue) ? s.queue.slice(0, 30) : []
  };
}
function iaiWfKv(env) {
  if (env && env.WORKFLOWS && env.WORKFLOWS.get && env.WORKFLOWS.put) {
    return { kind: 'workflows', get: (k) => env.WORKFLOWS.get(k), put: (k, v) => env.WORKFLOWS.put(k, v) };
  }
  if (env && env.BLOG && env.BLOG.get && env.BLOG.put) {
    return { kind: 'blog', get: (k) => env.BLOG.get(k), put: (k, v) => env.BLOG.put(k, v) };
  }
  return null;
}
async function iaiWfLoad(env) {
  const kv = iaiWfKv(env);
  if (!kv) {
    if (!iaiWfMem.state) iaiWfMem.state = iaiWfBlank();
    return { state: iaiWfMem.state, storage: 'memory', save: async (s) => { iaiWfMem.state = s; } };
  }
  let state = iaiWfBlank();
  try {
    const raw = await kv.get(IWF_STATE_KEY);
    if (raw) state = iaiWfNormalize(typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch (e) { state = iaiWfBlank(); }
  return {
    state,
    storage: kv.kind,
    save: async (s) => { try { await kv.put(IWF_STATE_KEY, JSON.stringify(s)); } catch (err) {} }
  };
}
function iaiWfPrune(state, now) {
  const cool = {};
  const bag = state.cool || {};
  for (const k of Object.keys(bag)) {
    if (typeof bag[k] === 'number' && now - bag[k] < 21 * 86400000) cool[k] = bag[k];
  }
  state.cool = cool;
  state.queue = (state.queue || []).slice(0, 30);
}
function iaiWfHash(s) {
  let h = 0;
  const t = String(s || '');
  for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) + t.charCodeAt(i)) >>> 0;
  return h.toString(16);
}
function iaiWfStrip(s, env) {
  let t = String(s == null ? '' : s);
  const secrets = [env && env.ADMIN_TOKEN, env && env.RESEND_API_KEY, env && env.CF_ANALYTICS_TOKEN, env && env.GEMINI_API_KEY];
  for (const sec of secrets) {
    if (typeof sec === 'string' && sec.length >= 8) t = t.split(sec).join('[secret]');
  }
  return t;
}
function iaiWfRid() {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  let s = '';
  for (const x of a) s += x.toString(16).padStart(2, '0');
  return s;
}
function iaiWfEnqueue(state, item, env) {
  const key = String(item && item.key || '');
  if (key) {
    const prev = (state.queue || []).find(x => x && x.key === key && x.status === 'pending');
    if (prev) return prev;
  }
  const row = {
    id: iaiWfRid(), key, status: 'pending', posted: false, published: false, applied: false,
    at: Date.now(), workflow: iaiClean(item && item.workflow, 40),
    title: iaiClean(item && item.title, 120),
    copy: iaiWfStrip(item && item.copy, env).slice(0, 6000)
  };
  state.queue = [row].concat(state.queue || []).slice(0, 30);
  return row;
}
function iaiEmailAddr(s) {
  const t = String(s || '').trim();
  if (t.length < 6 || t.length > 120) return '';
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(t)) return '';
  return t;
}
export function iaiEmailReady(env) {
  const to = iaiEmailAddr(env && env.ADMIN_NOTIFY_EMAIL);
  const from = iaiEmailAddr(env && env.ADMIN_NOTIFY_FROM);
  const via = env && env.EMAIL && typeof env.EMAIL.send === 'function' ? 'send_email' : (env && typeof env.RESEND_API_KEY === 'string' && env.RESEND_API_KEY.trim() ? 'resend' : '');
  return { to, from, via, ready: !!(to && from && via) };
}
function iaiB64(s) {
  const bytes = new TextEncoder().encode(String(s == null ? '' : s));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function iaiEncodedHeader(s) {
  const clean = String(s || '').replace(/[\r\n]/g, ' ').slice(0, 120);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  return '=?UTF-8?B?' + iaiB64(clean) + '?=';
}
function iaiMime(from, to, subject, text, html) {
  const boundary = 'dgb' + iaiWfHash(subject + ':' + String(text || '').length);
  const enc = (s) => iaiB64(s).replace(/.{1,76}/g, '$&\r\n').replace(/\r\n$/, '');
  return [
    'From: ' + from, 'To: ' + to, 'Subject: ' + iaiEncodedHeader(subject), 'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + boundary + '"', '',
    '--' + boundary, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', enc(text),
    '--' + boundary, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', enc(html),
    '--' + boundary + '--', ''
  ].join('\r\n');
}
async function iaiToEmailMessage(from, to, raw, extra) {
  const plain = { from, to, raw, subject: extra.subject, text: extra.text, html: extra.html };
  try {
    const mod = await import('cloudflare:email');
    if (mod && typeof mod.EmailMessage === 'function') {
      const message = new mod.EmailMessage(from, to, raw);
      try { message.subject = extra.subject; message.text = extra.text; message.html = extra.html; } catch (e) {}
      return message;
    }
  } catch (e) {}
  return plain;
}
export function iaiMailDocument(title, lines, pre, env) {
  const cleanTitle = iaiWfStrip(title, env).replace(/[\r\n]/g, ' ').slice(0, 120) || '도구박스 알림';
  const cleanLines = (lines || []).map(x => iaiWfStrip(x, env).slice(0, 500)).slice(0, 30);
  const cleanPre = iaiWfStrip(pre || '', env).slice(0, 6000);
  const html = '<!doctype html><html lang="ko"><body>'
    + '<h1>' + esc(cleanTitle) + '</h1>'
    + cleanLines.map(x => '<p>' + esc(x) + '</p>').join('')
    + (cleanPre ? '<pre>' + esc(cleanPre) + '</pre>' : '')
    + '<p><a href="' + IWF_ADMIN_URL + '">운영 화면에서 확인</a></p>'
    + '<p>초안 알림입니다. 공개 게시와 자동 답변은 하지 않습니다.</p></body></html>';
  const text = [cleanTitle, ''].concat(cleanLines, cleanPre ? ['', cleanPre] : [], '', IWF_ADMIN_URL, '초안 알림입니다. 공개 게시와 자동 답변은 하지 않습니다.').join('\n');
  return { title: cleanTitle, html, text };
}
export async function iaiDeliverEmail(env, mail) {
  const ready = iaiEmailReady(env);
  if (!ready.to || !ready.from) return { sent: false, reason: 'no-address', via: '' };
  if (!ready.via) return { sent: false, reason: 'no-transport', via: '' };
  const subject = iaiClean(iaiWfStrip(mail && mail.subject, env), 120) || '도구박스 알림';
  const text = iaiWfStrip(mail && mail.text, env);
  const html = iaiWfStrip(mail && mail.html, env);
  if ((env && env.ADMIN_TOKEN && (text.includes(env.ADMIN_TOKEN) || html.includes(env.ADMIN_TOKEN)))) {
    return { sent: false, reason: 'secret', via: '' };
  }
  try {
    if (ready.via === 'send_email') {
      const raw = iaiMime(ready.from, ready.to, subject, text, html);
      const message = await iaiToEmailMessage(ready.from, ready.to, raw, { subject, text, html });
      await env.EMAIL.send(message);
      return { sent: true, reason: '', via: 'send_email' };
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + String(env.RESEND_API_KEY).trim(), 'content-type': 'application/json' },
      body: JSON.stringify({ from: ready.from, to: [ready.to], subject, text, html })
    });
    if (!res || !res.ok) return { sent: false, reason: 'resend', via: 'resend' };
    return { sent: true, reason: '', via: 'resend' };
  } catch (e) {
    return { sent: false, reason: 'send-failed', via: ready.via };
  }
}
function iaiWfCooling(state, key, now, ms, force) {
  if (!key || !state.cool || typeof state.cool[key] !== 'number') return false;
  const delta = now - state.cool[key];
  if (delta >= 0 && delta < IWF_COOL_SHORT) return true;
  if (!force && ms && delta >= 0 && delta < ms) return true;
  return false;
}
async function iaiWfMail(env, bag, opt) {
  const now = opt.now == null ? Date.now() : opt.now;
  const key = opt.dedupeKey || '';
  if (iaiWfCooling(bag.state, key, now, opt.cooldownMs || 0, !!opt.force)) {
    return { sent: false, reason: 'cooldown', via: '' };
  }
  const doc = iaiMailDocument(opt.title, opt.lines, opt.pre, env);
  const delivered = await iaiDeliverEmail(env, { subject: doc.title, text: doc.text, html: doc.html });
  if (key && (delivered.sent || opt.queue)) bag.state.cool[key] = now;
  if (opt.queue) iaiWfEnqueue(bag.state, { key: opt.queueKey || key, workflow: opt.workflow, title: doc.title, copy: opt.copy || doc.text }, env);
  await bag.save(bag.state);
  return delivered;
}
async function iaiWfClose(bag, id, info) {
  const now = info.now == null ? Date.now() : info.now;
  bag.state.last[id] = {
    at: now,
    summary: String(info.summary || '').slice(0, 400),
    emailed: !!info.emailed,
    reason: String(info.reason || '').slice(0, 80)
  };
  iaiWfPrune(bag.state, now);
  await bag.save(bag.state);
  return {
    id, ran: info.ran !== false, reason: info.reason || '', emailed: !!info.emailed,
    summary: bag.state.last[id].summary, storage: bag.storage, posted: false, published: false
  };
}
async function iaiWfAsk(env, tier, system, user, max) {
  const gate = await iaiUseModel(env);
  if (gate.error) {
    const status = gate.error.status;
    return { ok: false, reason: status === 429 ? 'DAY_CAP' : status === 503 ? 'AI_NOT_CONFIGURED' : 'MODEL' };
  }
  try {
    const ran = await iaiRun(env, tier, iaiMsgs(system, user), max || 800);
    try { return { ok: true, json: iaiParseJson(ran.text), model: ran.model }; }
    catch (e) { return { ok: false, reason: 'MODEL' }; }
  } catch (e) {
    return { ok: false, reason: (e && e.code) || 'MODEL' };
  }
}
function iaiWfTools(deps) {
  if (deps && Array.isArray(deps.tools) && deps.tools.length) return deps.tools;
  try { if (typeof BLOG_TOOLS !== 'undefined' && Array.isArray(BLOG_TOOLS)) return BLOG_TOOLS; } catch (e) {}
  return [];
}
function iaiWfPages(deps) {
  if (deps && deps.pages && typeof deps.pages === 'object') return deps.pages;
  try { if (typeof PAGES !== 'undefined') return PAGES; } catch (e) {}
  return {};
}
async function iaiWfReadStats(env, deps) {
  if (deps && typeof deps.readStats === 'function') {
    try { return await deps.readStats(env); } catch (e) { return { status: 'PROVIDER_ERROR', message: '통계를 읽지 못했습니다.' }; }
  }
  let reader = null;
  try { reader = typeof read === 'function' ? read : null; } catch (e) { reader = null; }
  if (!reader) return null;
  try { return await reader(env); } catch (e) { return { status: 'PROVIDER_ERROR', message: '통계를 읽지 못했습니다.' }; }
}

async function iaiEmailChannel(report, env) {
  try {
    const kind = report && report.kind || 'notify';
    const problems = kind === 'health' ? iaiWfProblems(report && report.findings) : (report && report.findings) || [];
    if (kind === 'health' && !problems.length) return { sent: false, reason: 'clean' };
    const lines = [];
    if (report && report.summary) lines.push(String(report.summary));
    for (const f of (problems || []).slice(0, 12)) lines.push([f && f.path, f && f.kind, f && f.detail].filter(Boolean).join(' '));
    const fp = (kind === 'health' ? problems : []).map(f => (f.path || '') + ':' + (f.kind || '')).sort().join('|') || iaiWfHash(lines.join('\n'));
    const bag = await iaiWfLoad(env);
    const mailed = await iaiWfMail(env, bag, {
      now: Date.now(), force: false, dedupeKey: kind + ':' + fp, cooldownMs: 20 * 3600e3,
      title: '도구박스 알림', lines, workflow: kind, queue: true, copy: lines.join('\n')
    });
    return mailed.sent ? { sent: true, reason: '' } : { sent: false, reason: mailed.reason || 'skip' };
  } catch (e) {
    return { sent: false, reason: 'send-failed' };
  }
}

async function iaiWfDailyHealth(env, o) {
  const deps = o.deps || {};
  const now = o.now == null ? Date.now() : o.now;
  let report;
  try {
    report = await iaiRunHealth(env, {
      fetch: deps.fetch || fetch, pages: iaiWfPages(deps), paths: deps.paths, body: {}, origin: 'https://dogubox.kr'
    });
  } catch (e) {
    const bag = await iaiWfLoad(env);
    return iaiWfClose(bag, 'daily-health', { now, summary: '점검을 끝내지 못했습니다.', reason: 'error', emailed: false, ran: false });
  }
  const problems = iaiWfProblems(report.findings);
  const bag = await iaiWfLoad(env);
  if (!problems.length) return iaiWfClose(bag, 'daily-health', { now, summary: report.summary || '문제 없음', reason: 'clean', emailed: false, ran: true });
  const fp = problems.map(f => (f.path || '') + ':' + (f.kind || '')).sort().join('|');
  const lines = [];
  if (report.summary) lines.push(report.summary);
  if (report.summaryError) lines.push('모델: ' + report.summaryError);
  for (const f of problems.slice(0, 12)) lines.push([f.path, f.kind, f.detail].filter(Boolean).join(' '));
  if (report.notify && report.notify.sent === true) {
    iaiWfEnqueue(bag.state, { key: 'health:' + fp, workflow: 'daily-health', title: '사이트 점검: 문제가 있습니다', copy: lines.join('\n') }, env);
    return iaiWfClose(bag, 'daily-health', { now, summary: lines[0] || '문제', reason: '', emailed: true, ran: true });
  }
  const mailed = await iaiWfMail(env, bag, {
    now, force: !!o.manual, dedupeKey: 'health:' + fp, cooldownMs: 20 * 3600e3,
    title: '사이트 점검: 문제가 있습니다', lines, workflow: 'daily-health', queue: true, copy: lines.join('\n')
  });
  return iaiWfClose(bag, 'daily-health', { now, summary: lines[0] || '문제', reason: mailed.sent ? '' : (mailed.reason || ''), emailed: !!mailed.sent, ran: true });
}

async function iaiWfQnaMax(env) {
  if (!env || !env.QNA || typeof env.QNA.prepare !== 'function') return { ok: false, id: 0 };
  try {
    const row = await env.QNA.prepare(IWF_QNA_MAX_SQL).bind().first();
    return { ok: true, id: row && row.id ? Number(row.id) || 0 : 0 };
  } catch (e) { return { ok: false, id: 0 }; }
}
async function iaiWfQnaNew(env, since) {
  if (!env || !env.QNA || typeof env.QNA.prepare !== 'function') return { ok: false, rows: [] };
  try {
    const out = await env.QNA.prepare(IWF_QNA_SQL).bind(since || 0).all();
    const rows = ((out && out.results) || []).filter(r => r && !r.hidden && Number(r.id) > (since || 0)).slice(0, 5);
    return { ok: true, rows };
  } catch (e) { return { ok: false, rows: [] }; }
}
async function iaiWfNewQna(env, o) {
  const now = o.now == null ? Date.now() : o.now;
  const bag = await iaiWfLoad(env);
  const tools = iaiWfTools(o.deps);
  if (!env || !env.QNA || typeof env.QNA.prepare !== 'function') {
    return iaiWfClose(bag, 'new-qna', { now, summary: IWF_QNA_LIMIT, reason: 'no-source', emailed: false, ran: true });
  }
  if (!bag.state.cursor.qnaBoot) {
    const max = await iaiWfQnaMax(env);
    if (!max.ok) return iaiWfClose(bag, 'new-qna', { now, summary: IWF_QNA_LIMIT, reason: 'no-source', emailed: false, ran: true });
    bag.state.cursor.qna = max.id;
    bag.state.cursor.qnaBoot = true;
    return iaiWfClose(bag, 'new-qna', { now, summary: '현재 질문까지 기록했습니다. 이후 새 질문만 초안을 만듭니다.', reason: 'bootstrap', emailed: false, ran: true });
  }
  const found = await iaiWfQnaNew(env, bag.state.cursor.qna);
  if (!found.ok) return iaiWfClose(bag, 'new-qna', { now, summary: IWF_QNA_LIMIT, reason: 'no-source', emailed: false, ran: true });
  if (!found.rows.length) return iaiWfClose(bag, 'new-qna', { now, summary: '새 질문이 없습니다.', reason: 'quiet', emailed: false, ran: true });
  let emailed = false;
  let reason = '';
  let summary = '';
  for (const row of found.rows) {
    const title = iaiClean(row.title, 80);
    const body = iaiClean(row.body, 3000);
    if (!title || !body) { bag.state.cursor.qna = Number(row.id) || bag.state.cursor.qna; continue; }
    const lines = tools.slice(0, 60).map(t => t.slug + ': ' + (t.short || '')).join('\n');
    const asked = await iaiWfAsk(env, 'draft', '너는 Q&A 초안만 만든다. 글을 올리거나 지우지 않는다. 한국어로 답하고 도구 링크는 목록에 있는 것만 쓴다.', 'IWF_QNA\n분류는 pdf, image, convert, stamp, write, keyword, etc 중 하나. 광고·스팸이면 spam true와 빈 answer. JSON만: {"category":"pdf","spam":false,"reason":"","answer":"","tools":[]}\n도구:\n' + lines + '\n제목: ' + title + '\n내용: ' + body, 900);
    if (!asked.ok) { reason = asked.reason; summary = '질문 ' + row.id + ' 초안을 만들지 못했습니다.'; break; }
    const draft = iaiQnaDraftFromModel(asked.json, tools, { id: row.id, cat: row.cat, title, body });
    const copy = ['# Q&A 초안', '번호: ' + row.id, '분류: ' + draft.category, draft.spam ? '스팸으로 보여 답변을 비웠습니다.' : '', draft.reason || '', draft.answer || '(답변 없음)', '이 글을 승인해도 질문에 올리지 않습니다.'].filter(Boolean).join('\n');
    const mailLines = ['새 질문 초안입니다. 번호 ' + row.id, '제목: ' + title, draft.spam ? '스팸으로 보여 답변을 비웠습니다.' : '답변 초안이 준비되었습니다.', '승인해도 올리지 않습니다. 화면에서 복사하세요.'];
    const mailed = await iaiWfMail(env, bag, {
      now, force: !!o.manual, dedupeKey: 'qna:' + row.id, cooldownMs: 365 * 86400000,
      title: '새 질문 초안 ' + row.id, lines: mailLines, pre: copy, workflow: 'new-qna', queue: true, copy
    });
    bag.state.cursor.qna = Number(row.id) || bag.state.cursor.qna;
    if (mailed.sent) emailed = true;
    else if (!reason) reason = mailed.reason || '';
    summary = mailLines[2];
  }
  return iaiWfClose(bag, 'new-qna', { now, summary: summary || '새 질문을 확인했습니다.', reason, emailed, ran: true });
}

export function iaiWfErrorText(blogLog, extra) {
  const chunks = [];
  for (const row of Array.isArray(blogLog) ? blogLog : []) {
    const bits = [row && row.msg, ...(Array.isArray(row && row.log) ? row.log : [])].filter(Boolean);
    const blob = bits.join('\n');
    if (!blob) continue;
    if ((row && row.state === 'ERROR') || /error|exception|typeerror|referenceerror|실패/i.test(blob)) chunks.push(blob.slice(0, 500));
  }
  if (extra && String(extra).trim()) chunks.push(String(extra).slice(0, 20000));
  return chunks.slice(0, 80).join('\n\n');
}
async function iaiWfErrorSpike(env, o) {
  const now = o.now == null ? Date.now() : o.now;
  const bag = await iaiWfLoad(env);
  const hasBlog = !!(env && env.BLOG && env.BLOG.get);
  if (!hasBlog && !(o.logs && String(o.logs).trim())) {
    return iaiWfClose(bag, 'error-spike', { now, summary: IWF_ERROR_LIMIT, reason: 'no-source', emailed: false, ran: true });
  }
  let blogLog = [];
  if (hasBlog) {
    try {
      const raw = await env.BLOG.get('log');
      const parsed = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : [];
      blogLog = Array.isArray(parsed) ? parsed : [];
    } catch (e) { blogLog = []; }
  }
  const text = iaiWfErrorText(blogLog, o.logs);
  const groups = iaiGroupLogs(text);
  const top = groups[0];
  const threshold = iaiWfErrorThreshold(env);
  if (!top || top.count < threshold) {
    return iaiWfClose(bag, 'error-spike', { now, summary: top ? ('가장 많은 묶음 ' + top.count + '건, 기준 ' + threshold + '건') : '기준을 넘는 오류가 없습니다.', reason: 'quiet', emailed: false, ran: true });
  }
  const errKey = 'errors:' + top.signature.slice(0, 80);
  if (iaiWfCooling(bag.state, errKey, now, 12 * 3600e3, !!o.manual)) {
    return iaiWfClose(bag, 'error-spike', { now, summary: '같은 오류 알림은 잠시 멈춥니다.', reason: 'cooldown', emailed: false, ran: true });
  }
  const asked = await iaiWfAsk(env, 'fast', '너는 오류 로그의 원인 후보만 한국어로 적는다. 고치거나 배포하지 않는다. 로그에 없는 파일은 만들지 않는다. JSON만: {"causes":[{"signature":"","cause":""}]}', 'IWF_ERRORS\n묶음:\n' + JSON.stringify(groups.map(g => ({ signature: g.signature, count: g.count, files: g.files, sample: g.sample }))), 900);
  let causes = [];
  if (asked.ok) causes = iaiErrorDraftFromModel(groups, asked.json).causes || [];
  const lines = ['같은 오류가 ' + top.count + '건입니다. 기준은 ' + threshold + '건입니다.'];
  if (!asked.ok) lines.push('모델 요약: ' + asked.reason);
  for (const c of causes.slice(0, 8)) lines.push(c.signature + ' — ' + c.cause + (c.files && c.files.length ? ' (' + c.files.join(', ') + ')' : ''));
  if (!causes.length) lines.push(top.signature + ' ' + top.count + '건');
  const mailed = await iaiWfMail(env, bag, {
    now, force: !!o.manual, dedupeKey: errKey, cooldownMs: 12 * 3600e3,
    title: '오류 급증 요약', lines, workflow: 'error-spike', queue: true, copy: lines.join('\n')
  });
  return iaiWfClose(bag, 'error-spike', { now, summary: lines[0], reason: mailed.sent ? '' : (mailed.reason || asked.reason || ''), emailed: !!mailed.sent, ran: true });
}

async function iaiWfWeekly(env, o) {
  const now = o.now == null ? Date.now() : o.now;
  const bag = await iaiWfLoad(env);
  if (!iaiWeeklyDue(now, !!o.manual)) {
    return iaiWfClose(bag, 'weekly-report', { now, summary: '월요일 오전(KST)이 아닙니다.', reason: 'not-monday-morning-kst', emailed: false, ran: false });
  }
  const day = iaiKstParts(now).day;
  if (iaiWfCooling(bag.state, 'weekly:' + day, now, 6 * 86400000, !!o.manual)) {
    return iaiWfClose(bag, 'weekly-report', { now, summary: '이번 주 보고는 이미 보냈습니다.', reason: 'cooldown', emailed: false, ran: true });
  }
  const stats = await iaiWfReadStats(env, o.deps);
  const brief = stats ? iaiWeeklyBrief(stats) : null;
  const lines = [];
  let report = '';
  if (!brief) lines.push('이용 통계를 읽지 못했습니다.');
  else if (brief.status === 'NOT_CONFIGURED' || brief.status === 'AUTH_REQUIRED') lines.push(brief.message || '통계가 준비되지 않았습니다. 모델을 부르지 않았습니다.');
  else {
    const safe = iaiWfStrip(JSON.stringify(brief), env).slice(0, 6000);
    const asked = await iaiWfAsk(env, 'fast', '너는 운영자용 주간 이용 해석만 한국어로 쓴다. 숫자는 입력에 있는 것만 쓰고, 전환율이라고 단정하지 않는다. JSON만: {"report":""}', 'IWF_STATS\n' + safe, 1000);
    if (asked.ok) report = iaiStatsDraftFromModel(brief, asked.json).report || '';
    else lines.push('통계 요약: ' + asked.reason);
    if (report) lines.push(report);
  }
  const rows = await iaiLoadKeywordRows(env);
  const gap = iaiKeywordGaps(rows, iaiCoveredBlob(iaiWfPages(o.deps), iaiWfTools(o.deps)));
  let topics = [];
  if (gap.gaps.length) {
    const asked = await iaiWfAsk(env, 'fast', '너는 도구박스에 아직 없는 주제만 한국어로 제안한다. 글을 올리지 않는다. 검색수는 입력값을 바꾸지 않는다. kind는 tool 또는 blog. JSON만: {"topics":[{"keyword":"","kind":"blog","title":"","why":""}]}', 'IWF_KEYWORDS\n' + JSON.stringify(gap.gaps).slice(0, 4000), 900);
    if (asked.ok) topics = iaiKeywordDraftFromModel(gap.gaps, asked.json).topics || [];
    else lines.push('키워드 요약: ' + asked.reason);
  } else lines.push('키워드 스냅샷에서 새로 제안할 말이 없습니다.');
  for (const t of topics.slice(0, 8)) lines.push((t.keyword || '') + ' — ' + (t.title || '') + (t.why ? ' (' + t.why + ')' : ''));
  const mailed = await iaiWfMail(env, bag, {
    now, force: !!o.manual, dedupeKey: 'weekly:' + day, cooldownMs: 6 * 86400000,
    title: '월요일 주간 보고', lines, workflow: 'weekly-report', queue: true, copy: lines.join('\n')
  });
  return iaiWfClose(bag, 'weekly-report', { now, summary: lines[0] || '주간 보고', reason: mailed.sent ? '' : (mailed.reason || ''), emailed: !!mailed.sent, ran: true });
}

function iaiWfPostItems(post, meta) {
  const art = (post && post.art) || {};
  const items = [];
  const push = (id, ko) => { const t = iaiClean(ko, 400); if (t) items.push({ id, ko: t }); };
  push('title', art.title || (meta && meta.title));
  push('desc', art.desc || (meta && meta.desc));
  (art.summary || []).slice(0, 3).forEach((x, i) => push('summary-' + i, x));
  const sec = (art.sections || [])[0];
  if (sec) { push('h2', sec.h2); push('p', (sec.p || [])[0]); }
  return items.slice(0, 8);
}
async function iaiWfBlogIdx(env) {
  if (!env || !env.BLOG || !env.BLOG.get) return { ok: false, rows: [] };
  try {
    const raw = await env.BLOG.get('idx');
    const rows = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : [];
    return { ok: true, rows: Array.isArray(rows) ? rows : [] };
  } catch (e) { return { ok: true, rows: [] }; }
}
async function iaiWfBlogPost(env, id) {
  const safe = String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (!safe || !env || !env.BLOG || !env.BLOG.get) return null;
  try {
    const raw = await env.BLOG.get('post:' + safe);
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) { return null; }
}
function iaiWfPostHtml(meta, art) {
  const title = (art && art.title) || (meta && meta.title) || '';
  const desc = (art && art.desc) || (meta && meta.desc) || '';
  const photos = (art && art.photos) || [];
  const imgs = photos.map(ph => '<img src="' + esc(ph && (ph.src || ph.tiny) || '') + '" alt="' + esc(ph && ph.alt || '') + '">').join('');
  return '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '"><main><h1>' + esc(title) + '</h1>' + imgs + '</main>';
}
async function iaiWfNewBlog(env, o) {
  const now = o.now == null ? Date.now() : o.now;
  const bag = await iaiWfLoad(env);
  const idx = await iaiWfBlogIdx(env);
  if (!idx.ok) return iaiWfClose(bag, 'new-blog-post', { now, summary: '블로그 KV(BLOG)가 없어 새 글을 보지 못했습니다.', reason: 'no-source', emailed: false, ran: true });
  const ids = idx.rows.map(r => r && r.id).filter(Boolean);
  if (!bag.state.cursor.blogBoot) {
    bag.state.cursor.blog = ids.slice(0, 400);
    bag.state.cursor.blogBoot = true;
    return iaiWfClose(bag, 'new-blog-post', { now, summary: '현재 글까지 기록했습니다. 이후 새 글만 초안을 만듭니다.', reason: 'bootstrap', emailed: false, ran: true });
  }
  const seen = new Set(bag.state.cursor.blog || []);
  const fresh = idx.rows.filter(r => r && r.id && !seen.has(r.id) && r.status !== 'trash').slice(0, 2);
  if (!fresh.length) return iaiWfClose(bag, 'new-blog-post', { now, summary: '새 글이 없습니다.', reason: 'quiet', emailed: false, ran: true });
  let emailed = false;
  let reason = '';
  let summary = '';
  for (const meta of fresh) {
    const post = (await iaiWfBlogPost(env, meta.id)) || { art: {}, meta };
    const art = post.art || {};
    const items = iaiWfPostItems(post, meta);
    let tr = null;
    if (items.length) {
      const asked = await iaiWfAsk(env, 'fast', '너는 번역 초안만 JSON으로 만든다. 파일을 고치거나 글을 공개하지 않는다.', 'IWF_TRANSLATE\n한국어를 en, es, hi, id, ja, pt, zh-cn, zh-tw 로 번역하라. JSON만: {"translations":{"en":{},"es":{},"hi":{},"id":{},"ja":{},"pt":{},"zh-cn":{},"zh-tw":{}}}\n' + JSON.stringify(items), 1800);
      if (!asked.ok) { reason = asked.reason; summary = '글 ' + (meta.slug || meta.id) + ' 초안을 만들지 못했습니다.'; break; }
      tr = iaiTranslationDraft(items, asked.json);
    }
    const altItems = iaiBlogAltGaps([meta], [post]).slice(0, 8);
    let alts = [];
    if (altItems.length && reason !== 'DAY_CAP') {
      const asked = await iaiWfAsk(env, 'fast', '너는 주변 문장으로 이미지 대체 텍스트 초안만 만든다. 페이지에 넣지 않는다.', 'IWF_ALT\n빠진 alt 초안만 한국어로. JSON만: {"alts":[{"path":"","src":"","alt":""}]}\n' + JSON.stringify(altItems.map(it => ({ path: it.path, src: it.src, context: it.context }))), 800);
      if (asked.ok) alts = iaiAltDraftFromModel(altItems, asked.json, 'text').alts || [];
      else if (asked.reason === 'DAY_CAP' || asked.reason === 'AI_NOT_CONFIGURED') reason = asked.reason;
    }
    const slug = iaiClean(meta.slug || 'post', 80);
    const path = '/blog/' + slug + '/';
    const scan = iaiSeoScan({ [path]: iaiWfPostHtml(meta, art) }, []);
    let seo = scan;
    const brief = [];
    const seenPath = new Set();
    for (const issue of scan.issues || []) {
      if (seenPath.has(issue.path)) continue;
      seenPath.add(issue.path);
      brief.push({ path: issue.path, kind: issue.kind, title: issue.title || '', description: issue.description || '', detail: issue.detail });
      if (brief.length >= 8) break;
    }
    if (brief.length && reason !== 'DAY_CAP' && reason !== 'AI_NOT_CONFIGURED') {
      const asked = await iaiWfAsk(env, 'fast', '너는 SEO 초안만 제안한다. 페이지를 고치지 않는다. title은 60자 이내, description은 160자 이내.', 'IWF_SEO\nJSON만: {"suggestions":[{"path":"","title":"","description":""}]}\n' + JSON.stringify(brief), 900);
      if (asked.ok) seo = iaiSeoMerge(scan, asked.json);
      else if (!reason) reason = asked.reason;
    }
    const localeLine = tr ? IAI_LOCALES.map(loc => loc + '=' + (((tr.locales[loc] || []).find(r => r.id === 'title') || {}).text || '')).join(' ') : '';
    const copy = ['# 블로그 초안', '제목: ' + (art.title || meta.title || ''), '슬러그: ' + slug, '공개하지 않았습니다.', localeLine, alts.map(a => 'alt ' + a.path + ' ' + a.alt).join('\n'), 'SEO 문제 ' + ((seo.issues || []).length) + '건', ((seo.suggestions || []).map(s => s.path + ' ' + s.title).join('\n'))].filter(Boolean).join('\n');
    const mailed = await iaiWfMail(env, bag, {
      now, force: !!o.manual, dedupeKey: 'blog:' + meta.id, cooldownMs: 365 * 86400000,
      title: '새 글 초안이 준비되었습니다', lines: ['새 블로그 글의 번역·대체 텍스트·SEO 초안이 준비되었습니다.', '제목: ' + iaiClean(art.title || meta.title, 80), '글을 수정하거나 공개하지 않았습니다.'],
      pre: copy.slice(0, 1500), workflow: 'new-blog-post', queue: true, copy
    });
    seen.add(meta.id);
    if (mailed.sent) emailed = true;
    else if (!reason) reason = mailed.reason || '';
    summary = '새 글 초안이 준비되었습니다.';
  }
  bag.state.cursor.blog = [...seen].slice(-400);
  return iaiWfClose(bag, 'new-blog-post', { now, summary: summary || '새 글을 확인했습니다.', reason, emailed, ran: true });
}

const IWF_RUN = {
  'daily-health': iaiWfDailyHealth,
  'new-qna': iaiWfNewQna,
  'error-spike': iaiWfErrorSpike,
  'weekly-report': iaiWfWeekly,
  'new-blog-post': iaiWfNewBlog
};

export async function iaiRunWorkflow(env, id, opt) {
  const o = opt || {};
  if (!IWF_RUN[id]) return { id: id || '', ran: false, reason: 'unknown', emailed: false, posted: false, published: false };
  if (!iaiWfEnabled(env, id)) return { id, ran: false, reason: 'off', emailed: false, posted: false, published: false };
  try { return await IWF_RUN[id](env, o); }
  catch (e) { return { id, ran: false, reason: 'error', emailed: false, posted: false, published: false }; }
}
export async function iaiWorkflowsScheduled(env, deps) {
  const o = deps || {};
  if (String(env && env.ADMIN_WORKFLOWS || '') !== '1') return { ran: false, reason: 'off', emailed: false, workflows: [] };
  const now = o.now == null ? Date.now() : o.now;
  const workflows = [];
  for (const row of IWF_LIST) {
    if (!iaiWfEnabled(env, row.id)) { workflows.push({ id: row.id, ran: false, reason: 'off', emailed: false }); continue; }
    if (row.id === 'weekly-report' && !iaiWeeklyDue(now, false)) { workflows.push({ id: row.id, ran: false, reason: 'not-monday-morning-kst', emailed: false }); continue; }
    workflows.push(await iaiRunWorkflow(env, row.id, { manual: false, now, deps: o, logs: o.logs }));
  }
  return { ran: true, reason: '', emailed: workflows.some(w => w && w.emailed), workflows };
}
export async function iaiWorkflowStatus(env) {
  const bag = await iaiWfLoad(env);
  const email = iaiEmailReady(env);
  return {
    draft: true, published: false, posted: false,
    master: String(env && env.ADMIN_WORKFLOWS || '') === '1',
    storage: bag.storage,
    email: { transport: email.via || 'none', toSet: !!email.to, fromSet: !!email.from, ready: !!email.ready },
    workflows: IWF_LIST.map(row => ({
      id: row.id, name: row.name, flag: row.flag, detail: row.detail,
      on: iaiWfEnabled(env, row.id), last: bag.state.last[row.id] || null
    })),
    queue: (bag.state.queue || []).filter(x => x && x.status === 'pending').map(x => ({
      id: x.id, workflow: x.workflow, title: x.title, copy: x.copy, status: x.status, at: x.at, posted: false, published: false
    }))
  };
}
export async function iaiWfQueueAct(env, id, action) {
  if (action !== 'approve' && action !== 'dismiss') return { error: iaiJson({ error: 'BAD_REQUEST', message: '승인 또는 닫기만 할 수 있습니다.' }, 400) };
  const bag = await iaiWfLoad(env);
  const item = (bag.state.queue || []).find(x => x && x.id === id);
  if (!item) return { error: iaiJson({ error: 'NOT_FOUND', message: '대기 항목이 없습니다.' }, 404) };
  item.status = action === 'approve' ? 'approved' : 'dismissed';
  item.posted = false;
  item.published = false;
  item.applied = false;
  await bag.save(bag.state);
  return { copy: action === 'approve' ? (item.copy || '') : '', posted: false, published: false };
}

export function iaiWorkflowHtml() {
  return '<section data-panel="wf" hidden><h2>자동화</h2><p class="note">운영자 메일로만 알립니다. 공개 글, Q&amp;A 답변, 번역 파일은 바꾸지 않습니다. 켜고 끄는 값은 대시보드 변수이며 이 화면에서는 바꾸지 않습니다. 기본은 모두 꺼져 있습니다. 월요일 보고는 KST 월요일 오전(기존 크론 07:15·10:15)에만 돌아갑니다.</p><button id="wf-refresh" type="button">상태 새로고침</button><button id="wf-test" class="alt" type="button">시험 메일 보내기</button><label for="wf-logs">오류 로그 (오류 급증을 지금 실행할 때만)</label><textarea id="wf-logs" placeholder="비우면 블로그 운영 로그만 봅니다"></textarea><div id="wf-out"></div></section>';
}
export function iaiWorkflowScript() {
  return [
    "function paintWf(data){var rows=(data&&data.workflows)||[],q=(data&&data.queue)||[],h='',i,j;",
    "if(data&&data.copy)h+='<p><b>복사할 초안</b></p><pre class=\"out\">'+esc(data.copy)+'</pre>';",
    "if(data&&data.result)h+='<p>'+esc(data.result.summary||data.result.reason||'')+'</p>';",
    "for(i=0;i<rows.length;i++){h+='<section><h3>'+esc(rows[i].name)+'</h3><p>'+esc(rows[i].on?'켜짐':'꺼짐')+' · '+esc(rows[i].flag)+'</p><p class=\"note\">'+esc(rows[i].detail||'')+'</p><p>마지막: '+esc(rows[i].last&&rows[i].last.summary||'없음')+'</p><button type=\"button\" data-run=\"'+esc(rows[i].id)+'\">지금 실행</button></section>';}",
    "h+='<h3>승인 대기</h3>';if(!q.length)h+='<p class=\"note\">대기 중인 초안이 없습니다.</p>';",
    "for(j=0;j<q.length;j++){h+='<article><p><b>'+esc(q[j].title)+'</b> · '+esc(q[j].workflow||'')+'</p><pre class=\"out\">'+esc(q[j].copy||'')+'</pre><button type=\"button\" data-ok=\"'+esc(q[j].id)+'\">승인</button><button type=\"button\" class=\"alt\" data-no=\"'+esc(q[j].id)+'\">닫기</button></article>';}",
    "h+='<p class=\"note\">전체 '+esc(data&&data.master?'켜짐':'꺼짐')+' · 저장 '+esc((data&&data.storage)||'')+' · 메일 '+esc(data&&data.email&&data.email.ready?'준비됨':'준비 안 됨')+'</p>';",
    "document.getElementById('wf-out').innerHTML=h+esc('');}",
    "function wfLoad(){return api('/api/admin/ai/workflows').then(function(j){if(j)paintWf(j);});}",
    "document.getElementById('wf-refresh').onclick=function(){wfLoad();};",
    "document.getElementById('wf-test').onclick=function(){api('/api/admin/ai/workflows/test-email',{}).then(function(j){if(!j)return;j.result={summary:j.sent?'시험 메일을 보냈습니다.':'메일을 보내지 않았습니다. '+(j.reason||'')};paintWf(j);say(j.result.summary,j.sent?'':'err');});};",
    "document.getElementById('wf-out').onclick=function(ev){var b=ev.target;if(!b||!b.getAttribute)return;var run=b.getAttribute('data-run'),ok=b.getAttribute('data-ok'),no=b.getAttribute('data-no'),logs=document.getElementById('wf-logs');if(run)api('/api/admin/ai/workflows/run',{id:run,logs:logs?logs.value:''}).then(function(j){if(j)paintWf(j);});else if(ok)api('/api/admin/ai/workflows/queue',{id:ok,action:'approve'}).then(function(j){if(j)paintWf(j);});else if(no)api('/api/admin/ai/workflows/queue',{id:no,action:'dismiss'}).then(function(j){if(j)paintWf(j);});};"
  ].join('');
}
export async function iaiRouteWorkflows(ctx) {
  const path = ctx && ctx.path;
  const env = (ctx && ctx.env) || {};
  const body = (ctx && ctx.body) || {};
  const d = (ctx && ctx.d) || {};
  if (path === '/api/admin/ai/workflows/run') {
    const id = iaiClean(body.id, 40);
    if (!IWF_RUN[id]) return { response: iaiJson({ error: 'BAD_REQUEST', message: '없는 자동화입니다.' }, 400) };
    const logs = typeof body.logs === 'string' ? body.logs.slice(0, 20000) : '';
    const result = await iaiRunWorkflow(env, id, { manual: true, now: Date.now(), deps: d, logs });
    const status = await iaiWorkflowStatus(env);
    return { response: iaiJson(Object.assign({}, status, { result })) };
  }
  if (path === '/api/admin/ai/workflows/test-email') {
    const bag = await iaiWfLoad(env);
    const mailed = await iaiWfMail(env, bag, {
      now: Date.now(), force: false, dedupeKey: 'test-email', cooldownMs: 30000,
      title: '도구박스 자동화 시험 메일',
      lines: ['이 메일은 발송 확인용입니다.', '자동화로 공개 글을 올리거나 질문에 답하지 않습니다.'],
      workflow: 'test', queue: false
    });
    const status = await iaiWorkflowStatus(env);
    return { response: iaiJson(Object.assign({ sent: !!mailed.sent, reason: mailed.reason || '', via: mailed.via || '' }, status)) };
  }
  if (path === '/api/admin/ai/workflows/queue') {
    const act = await iaiWfQueueAct(env, iaiClean(body.id, 40), body.action === 'approve' ? 'approve' : body.action === 'dismiss' ? 'dismiss' : '');
    if (act.error) return { response: act.error };
    const status = await iaiWorkflowStatus(env);
    return { response: iaiJson(Object.assign({}, status, { copy: act.copy || '', posted: false, published: false })) };
  }
  return null;
}

iaiSetNotifyExtra({ email: iaiEmailChannel });
