import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { handleInternalAi, iaiResetForTests, iaiKstDay } from '../src/admin/internal-ai.mjs';
import { IAI_NOTIFIERS, iaiNotify } from '../src/admin/internal-ai-ext.mjs';
import {
  iaiWfResetForTests, iaiWeeklyDue, iaiKstParts, iaiWorkflowsScheduled, iaiRunWorkflow,
  iaiDeliverEmail, iaiMailDocument, IWF_QNA_SQL, IWF_ERROR_LIMIT
} from '../src/admin/internal-workflows.mjs';

const TOKEN = 'test-admin-token-16';
const root = new URL('../', import.meta.url);
const MON_MORNING = Date.parse('2026-11-08T22:15:00Z');
const MON_MID = Date.parse('2026-11-09T01:15:00Z');
const MON_AFTER = Date.parse('2026-11-09T04:15:00Z');
const SUN_MORNING = Date.parse('2026-11-08T01:15:00Z');
const TUE_AFTER = Date.parse('2026-11-10T04:15:00Z');

function reset() { iaiResetForTests(); iaiWfResetForTests(); }
function kv(store) {
  return { async get(k) { return store[k] == null ? null : store[k]; }, async put(k, v) { store[k] = String(v); } };
}
function payload(user) {
  const line = user.split('\n').map(s => s.trim()).filter(s => s.startsWith('[') || s.startsWith('{')).pop();
  return JSON.parse(line);
}
function ai() {
  const calls = [];
  return {
    calls,
    async run(_model, input) {
      const user = input.messages.map(m => m.content).join('\n');
      calls.push(user);
      if (user.includes('IWF_TRANSLATE')) {
        const items = payload(user);
        const translations = {};
        for (const loc of ['en', 'es', 'hi', 'id', 'ja', 'pt', 'zh-cn', 'zh-tw']) {
          translations[loc] = {};
          for (const it of items) translations[loc][it.id] = loc + ' ' + it.id;
        }
        return { response: JSON.stringify({ translations }) };
      }
      if (user.includes('IWF_ALT')) {
        const items = payload(user);
        return { response: JSON.stringify({ alts: items.map(it => ({ path: it.path, src: it.src, alt: '화면 설명' })) }) };
      }
      if (user.includes('IWF_SEO')) {
        const items = payload(user);
        return { response: JSON.stringify({ suggestions: items.map(it => ({ path: it.path, title: '짧은 제목', description: '짧은 설명입니다' })) }) };
      }
      if (user.includes('IWF_ERRORS')) {
        const groups = payload(user);
        return { response: JSON.stringify({ causes: groups.slice(0, 4).map(g => ({ signature: g.signature, cause: '같은 예외가 반복됩니다' })) }) };
      }
      if (user.includes('IWF_STATS')) return { response: JSON.stringify({ report: '이번 주 방문 초안입니다' }) };
      if (user.includes('IWF_KEYWORDS')) {
        const gaps = payload(user);
        return { response: JSON.stringify({ topics: gaps.slice(0, 3).map(g => ({ keyword: g.kw, kind: 'blog', title: g.kw + ' 방법', why: '사이트에 없음' })) }) };
      }
      if (user.includes('IWF_QNA')) return { response: JSON.stringify({ category: 'pdf', spam: false, reason: '도구 질문', answer: 'PDF 합치기를 사용해 보세요 <script>', tools: ['pdf-merge'] }) };
      if (user.includes('사이트 점검')) return { response: '{"summary":"홈이 <script>열리지 않습니다</script>"}' };
      throw new Error('unexpected prompt ' + user.slice(0, 140));
    }
  };
}
function envOf(extra) {
  const sent = [];
  const store = (extra && extra.store) || {};
  const env = Object.assign({
    ADMIN_TOKEN: TOKEN + ((extra && extra.tag) || ''),
    ADMIN_NOTIFY_EMAIL: 'ops@example.com',
    ADMIN_NOTIFY_FROM: 'notify@example.com',
    EMAIL: { async send(message) { sent.push(message); } },
    AI: ai()
  }, extra || {});
  if (!extra || extra.blog !== false) env.BLOG = env.BLOG || kv(store);
  env.sent = sent;
  return env;
}
function qna(rows) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      calls.push(sql);
      let args = [];
      const api = {
        bind(...a) { args = a; return api; },
        async all() {
          const since = Number(args[0]) || 0;
          return { results: rows.filter(r => !r.hidden && r.id > since).sort((a, b) => a.id - b.id) };
        },
        async first() {
          const vis = rows.filter(r => !r.hidden).sort((a, b) => b.id - a.id);
          return vis[0] ? { id: vis[0].id } : null;
        }
      };
      return api;
    }
  };
}
function req(path, opt) {
  opt = opt || {};
  const headers = Object.assign({ 'content-type': 'application/json' }, opt.token ? { authorization: 'Bearer ' + opt.token } : {});
  return new Request('https://dogubox.kr' + path, { method: opt.method || 'GET', headers, body: opt.body == null ? undefined : JSON.stringify(opt.body) });
}
function call(path, opt) {
  return handleInternalAi(req(path, opt), opt.env, new URL('https://dogubox.kr' + path), opt.deps || { tools: [], pages: {} });
}
const errLine = 'TypeError: cannot read properties\n    at run (src/blog/blog.js:10:1)';

test('자동화 API는 토큰이 없으면 404, 틀리면 401', async () => {
  reset();
  const paths = [
    ['/api/admin/ai/workflows', 'GET'],
    ['/api/admin/ai/workflows/run', 'POST'],
    ['/api/admin/ai/workflows/test-email', 'POST'],
    ['/api/admin/ai/workflows/queue', 'POST']
  ];
  for (const [path, method] of paths) {
    const hidden = await call(path, { method, env: { AI: {} }, body: method === 'POST' ? {} : undefined });
    assert.equal(hidden.status, 404, path);
    const bad = await call(path, { method, env: envOf({ tag: path }), token: 'wrong-token-value', body: method === 'POST' ? { id: 'daily-health' } : undefined });
    assert.equal(bad.status, 401, path);
    assert.equal(JSON.stringify(await bad.json()).includes(TOKEN), false);
  }
});

test('자동화 탭은 한국어로 켜짐 상태를 보여주고 토큰을 화면에 넣지 않는다', async () => {
  reset();
  const env = envOf({ tag: 'ui' });
  const res = await call('/admin/ai/', { env, deps: { tools: [{ slug: 'pdf-merge', short: '<script>' }] } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await res.text();
  assert.match(html, /data-tab="wf"/);
  assert.match(html, /자동화/);
  assert.match(html, /시험 메일 보내기/);
  assert.match(html, /지금 실행/);
  assert.match(html, /승인 대기/);
  assert.match(html, /sessionStorage/);
  assert.equal(html.includes('localStorage'), false);
  assert.equal(html.includes(env.ADMIN_TOKEN), false);
  const script = html.split('<script>')[1].split('</script>')[0];
  for (const line of script.split(';')) if (line.includes('innerHTML')) assert.match(line, /esc\(/);
  new Function(script);
  const hidden = await call('/admin/ai/', { env: {} });
  assert.equal(hidden.status, 404);
});

test('스위치는 기본 꺼짐이고 메일은 나가지 않는다', async () => {
  reset();
  let called = 0;
  const env = envOf({ tag: 'off', AI: { async run() { called += 1; return { response: '{}' }; } } });
  env.BLOG = { async get() { throw new Error('read'); }, async put() { throw new Error('write'); } };
  const off = await iaiWorkflowsScheduled(env, { now: MON_MORNING });
  assert.equal(off.ran, false);
  assert.equal(off.reason, 'off');
  assert.equal(off.emailed, false);
  assert.equal(called, 0);
  assert.equal(env.sent.length, 0);
  env.ADMIN_WORKFLOWS = '1';
  const partial = await iaiWorkflowsScheduled(env, { now: MON_MORNING, fetch: async () => { throw new Error('fetch'); } });
  assert.equal(partial.ran, true);
  assert.ok(partial.workflows.every(w => w.reason === 'off' || w.reason === 'not-monday-morning-kst'));
  assert.equal(partial.emailed, false);
  assert.equal(called, 0);
  const res = await call('/api/admin/ai/workflows/run', { method: 'POST', env, token: env.ADMIN_TOKEN, body: { id: 'daily-health' } });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.result.reason, 'off');
  assert.equal(body.posted, false);
  assert.equal(env.sent.length, 0);
});

test('매일 점검은 문제가 있을 때만 메일을 보내고 같은 증상은 다시 보내지 않는다', async () => {
  reset();
  const store = {};
  const env = envOf({ tag: 'health', store, ADMIN_WORKFLOWS: '1', ADMIN_WF_HEALTH: '1' });
  const deps = {
    now: TUE_AFTER,
    paths: ['/pdf-merge/'],
    fetch: async (url) => {
      assert.equal(new URL(url).hostname, 'dogubox.kr');
      return new Response('down', { status: 500 });
    }
  };
  const first = await iaiWorkflowsScheduled(env, deps);
  assert.equal(first.workflows[0].emailed, true);
  assert.equal(env.sent.length, 1);
  const html = env.sent[0].html;
  assert.match(html, /&lt;script&gt;/);
  assert.equal(html.includes('<script>'), false);
  assert.match(html, /https:\/\/dogubox\.kr\/admin\/ai\//);
  assert.equal(html.includes(env.ADMIN_TOKEN), false);
  assert.equal(env.sent[0].raw.includes(env.ADMIN_TOKEN), false);
  assert.equal(env.sent[0].text.includes('token='), false);
  const second = await iaiWorkflowsScheduled(env, deps);
  assert.equal(second.workflows[0].emailed, false);
  assert.equal(second.workflows[0].reason, 'cooldown');
  assert.equal(env.sent.length, 1);
  const saved = JSON.parse(store['iai:wf:state']);
  assert.equal(saved.queue[0].posted, false);
  assert.equal(saved.queue[0].status, 'pending');
});

test('지켜볼 항목만 있으면 점검 메일을 보내지 않는다', async () => {
  reset();
  const store = {};
  const env = envOf({ tag: 'watch', store, ADMIN_WORKFLOWS: '1', ADMIN_WF_HEALTH: '1' });
  store['yt:snap:0:' + iaiKstDay()] = JSON.stringify({ all: [1, 2, 3, 4, 5] });
  const home = '<title>도구박스</title><main><h1>홈</h1><ol id="yt-o">' + '<li class="hm-rsk"></li>'.repeat(5) + '</ol></main>';
  const ran = await iaiRunWorkflow(env, 'daily-health', {
    manual: false, now: TUE_AFTER,
    deps: { paths: ['/'], fetch: async () => new Response(home, { status: 200 }) }
  });
  assert.equal(ran.emailed, false);
  assert.equal(ran.reason, 'clean');
  assert.equal(env.sent.length, 0);
});

test('새 질문은 첫 실행에서 건너뛰고, 그 다음 질문만 초안으로 보내며 승인해도 올리지 않는다', async () => {
  reset();
  const rows = [{ id: 3, title: '이전 질문', body: '이미 있던 글', hidden: 0 }, { id: 9, hidden: 1, title: '숨김', body: '비밀' }];
  const db = qna(rows);
  const store = {};
  const env = envOf({ tag: 'qna', store, ADMIN_WORKFLOWS: '1', ADMIN_WF_QNA: '1' });
  env.QNA = db;
  const tools = [{ slug: 'pdf-merge', short: 'PDF 합치기' }];
  const boot = await iaiRunWorkflow(env, 'new-qna', { manual: false, now: TUE_AFTER, deps: { tools } });
  assert.equal(boot.reason, 'bootstrap');
  assert.equal(boot.emailed, false);
  assert.equal(env.AI.calls.length, 0);
  assert.equal(JSON.parse(store['iai:wf:state']).cursor.qna, 3);
  rows.push({ id: 4, hidden: 0, title: 'PDF 합치기', body: '여러 파일을 하나로 붙이고 싶습니다' });
  const ran = await iaiRunWorkflow(env, 'new-qna', { manual: false, now: TUE_AFTER, deps: { tools } });
  assert.equal(ran.emailed, true);
  assert.equal(env.sent.length, 1);
  assert.equal(env.sent[0].html.includes('<script>'), false);
  assert.match(env.sent[0].html, /&lt;script&gt;/);
  assert.match(env.sent[0].html, /https:\/\/dogubox\.kr\/admin\/ai\//);
  assert.ok(db.calls.every(sql => /^SELECT\b/i.test(sql)));
  assert.equal(db.calls.some(sql => /pw|iph/i.test(sql)), false);
  assert.equal(db.calls.includes(IWF_QNA_SQL), true);
  const status = await call('/api/admin/ai/workflows', { env, token: env.ADMIN_TOKEN });
  const listed = await status.json();
  assert.equal(listed.queue.length, 1);
  assert.match(listed.queue[0].copy, /PDF 합치기/);
  const before = db.calls.length;
  const approved = await call('/api/admin/ai/workflows/queue', {
    method: 'POST', env, token: env.ADMIN_TOKEN, body: { id: listed.queue[0].id, action: 'approve' }
  });
  const raw = await approved.text();
  const body = JSON.parse(raw);
  assert.equal(approved.status, 200);
  assert.equal(body.posted, false);
  assert.equal(body.published, false);
  assert.match(body.copy, /PDF 합치기를 사용해 보세요/);
  assert.equal(raw.includes('<script>'), false);
  assert.equal(body.queue.length, 0);
  assert.equal(db.calls.length, before);
  const dismissedSeed = JSON.parse(store['iai:wf:state']);
  dismissedSeed.queue.push({ id: 'qqqqqqqqqqqqqqqq', key: 'x', status: 'pending', workflow: 'new-qna', title: '닫을 초안', copy: '복사 안 함', posted: false });
  store['iai:wf:state'] = JSON.stringify(dismissedSeed);
  const closed = await call('/api/admin/ai/workflows/queue', {
    method: 'POST', env, token: env.ADMIN_TOKEN, body: { id: 'qqqqqqqqqqqqqqqq', action: 'dismiss' }
  });
  const closedBody = await closed.json();
  assert.equal(closedBody.copy, '');
  assert.equal(closedBody.queue.some(x => x.id === 'qqqqqqqqqqqqqqqq'), false);
});

test('질문 표가 없으면 감지 한계를 적고 메일을 보내지 않는다', async () => {
  reset();
  const env = envOf({ tag: 'noqna', blog: false, ADMIN_WORKFLOWS: '1', ADMIN_WF_QNA: '1' });
  delete env.BLOG;
  const ran = await iaiRunWorkflow(env, 'new-qna', { manual: true, now: TUE_AFTER, deps: { tools: [] } });
  assert.equal(ran.reason, 'no-source');
  assert.match(ran.summary, /QNA/);
  assert.equal(ran.emailed, false);
  assert.equal(env.AI.calls.length, 0);
});

test('질문 초안은 하루 호출 상한을 넘지 않는다', async () => {
  reset();
  const rows = [{ id: 1, hidden: 0, title: '있음', body: '본문입니다' }];
  const env = envOf({ tag: 'cap', ADMIN_WORKFLOWS: '1', ADMIN_WF_QNA: '1', ADMIN_AI_DAY_CAP: '1' });
  env.QNA = qna(rows);
  await iaiRunWorkflow(env, 'new-qna', { manual: false, now: TUE_AFTER, deps: { tools: [{ slug: 'pdf-merge', short: 'PDF 합치기' }] } });
  rows.push({ id: 2, hidden: 0, title: '둘', body: '두번째 질문입니다' }, { id: 3, hidden: 0, title: '셋', body: '세번째 질문입니다' });
  const ran = await iaiRunWorkflow(env, 'new-qna', { manual: false, now: TUE_AFTER, deps: { tools: [{ slug: 'pdf-merge', short: 'PDF 합치기' }] } });
  assert.equal(env.AI.calls.length, 1);
  assert.equal(ran.emailed, true);
  const state = JSON.parse(env.BLOG && await env.BLOG.get('iai:wf:state'));
  assert.equal(state.cursor.qna, 2);
});

test('오류 급증은 기준을 넘을 때만 보내고, 로그가 없으면 그 한계를 적는다', async () => {
  reset();
  const env = envOf({ tag: 'err', blog: false, ADMIN_WORKFLOWS: '1', ADMIN_WF_ERRORS: '1' });
  delete env.BLOG;
  const missing = await iaiRunWorkflow(env, 'error-spike', { manual: false, now: TUE_AFTER });
  assert.equal(missing.reason, 'no-source');
  assert.equal(missing.summary, IWF_ERROR_LIMIT);
  assert.equal(env.sent.length, 0);
  const few = await iaiRunWorkflow(env, 'error-spike', { manual: true, now: TUE_AFTER, logs: [errLine, errLine].join('\n\n') });
  assert.equal(few.reason, 'quiet');
  assert.equal(env.AI.calls.length, 0);
  const many = await iaiRunWorkflow(env, 'error-spike', { manual: true, now: TUE_AFTER + 120000, logs: Array.from({ length: 5 }, () => errLine).join('\n\n') });
  assert.equal(many.emailed, true);
  assert.equal(env.sent.length, 1);
  assert.match(env.sent[0].text, /src\/blog\/blog\.js/);
  assert.equal(env.sent[0].html.includes('<script>'), false);
  const again = await iaiRunWorkflow(env, 'error-spike', { manual: false, now: TUE_AFTER + 180000, logs: Array.from({ length: 5 }, () => errLine).join('\n\n') });
  assert.equal(again.reason, 'cooldown');
  assert.equal(env.AI.calls.length, 1);
});

test('주간 보고는 월요일 오전 KST에만 보내고 같은 주는 한 번이다', async () => {
  reset();
  assert.equal(iaiKstParts(MON_MORNING).weekday, 1);
  assert.equal(iaiKstParts(MON_MORNING).hour, 7);
  assert.equal(iaiWeeklyDue(MON_MORNING, false), true);
  assert.equal(iaiWeeklyDue(MON_MID, false), true);
  assert.equal(iaiWeeklyDue(MON_AFTER, false), false);
  assert.equal(iaiWeeklyDue(SUN_MORNING, false), false);
  assert.equal(iaiWeeklyDue(MON_AFTER, true), true);
  const store = {};
  const env = envOf({ tag: 'week', store, ADMIN_WORKFLOWS: '1', ADMIN_WF_WEEKLY: '1' });
  const readStats = async () => ({ status: 'NOT_CONFIGURED', message: '통계가 없습니다.' });
  const late = await iaiWorkflowsScheduled(env, { now: MON_AFTER, readStats });
  assert.equal(late.workflows.find(w => w.id === 'weekly-report').reason, 'not-monday-morning-kst');
  assert.equal(env.sent.length, 0);
  const morning = await iaiWorkflowsScheduled(env, { now: MON_MORNING, readStats });
  const row = morning.workflows.find(w => w.id === 'weekly-report');
  assert.equal(row.emailed, true);
  assert.match(env.sent[0].text, /통계가 없습니다/);
  assert.match(env.sent[0].text, /https:\/\/dogubox\.kr\/admin\/ai\//);
  assert.equal(env.AI.calls.length, 0);
  const again = await iaiWorkflowsScheduled(env, { now: MON_MID, readStats });
  assert.equal(again.workflows.find(w => w.id === 'weekly-report').reason, 'cooldown');
  assert.equal(env.sent.length, 1);
  const manual = await iaiRunWorkflow(env, 'weekly-report', { manual: true, now: TUE_AFTER, deps: { readStats } });
  assert.equal(manual.emailed, true);
  assert.equal(env.sent.length, 2);
});

test('주간 보고는 이용 통계와 키워드 격차 초안을 함께 보낸다', async () => {
  reset();
  const store = {};
  const env = envOf({ tag: 'kwweek', store, ADMIN_WORKFLOWS: '1', ADMIN_WF_WEEKLY: '1' });
  store['br2:snap:it:' + iaiKstDay()] = JSON.stringify({ rows: [{ kw: '주민등록등본발급', total: 12000 }] });
  const ran = await iaiRunWorkflow(env, 'weekly-report', {
    manual: true, now: TUE_AFTER,
    deps: {
      pages: {}, tools: [],
      readStats: async () => ({ status: 'OBSERVED', message: '', summary: { week: { visits: 3 } }, toolViews: { week: { tools: {}, value: 0 }, month: { tools: {} } }, funnel: { stages: [] } })
    }
  });
  assert.equal(ran.emailed, true);
  assert.equal(ran.posted, false);
  assert.match(env.sent[0].text, /이번 주 방문 초안입니다/);
  assert.match(env.sent[0].text, /주민등록등본발급/);
  assert.ok(env.AI.calls.some(c => c.includes('IWF_STATS')));
  assert.ok(env.AI.calls.some(c => c.includes('IWF_KEYWORDS')));
  assert.equal(env.sent[0].html.includes(env.ADMIN_TOKEN), false);
});

test('새 블로그 글은 8개 언어·대체 텍스트·SEO 초안만 만들고 글을 고치지 않는다', async () => {
  reset();
  const store = {
    idx: JSON.stringify([{ id: 'aaaaaaaaaaaaaaaa', slug: 'old-post', title: '이전 글', desc: '이전', status: 'pub' }])
  };
  const puts = [];
  const env = envOf({ tag: 'blog', ADMIN_WORKFLOWS: '1', ADMIN_WF_BLOG: '1' });
  env.BLOG = {
    async get(k) { return store[k] == null ? null : store[k]; },
    async put(k, v) { puts.push(k); store[k] = String(v); }
  };
  const boot = await iaiRunWorkflow(env, 'new-blog-post', { manual: false, now: TUE_AFTER, deps: { tools: [], pages: {} } });
  assert.equal(boot.reason, 'bootstrap');
  assert.equal(env.AI.calls.length, 0);
  const title = '가'.repeat(70);
  store.idx = JSON.stringify([
    { id: 'bbbbbbbbbbbbbbbb', slug: 'pdf-guide', title, desc: '짧은 설명', status: 'draft' },
    { id: 'aaaaaaaaaaaaaaaa', slug: 'old-post', title: '이전 글', desc: '이전', status: 'pub' }
  ]);
  store['post:bbbbbbbbbbbbbbbb'] = JSON.stringify({
    art: { title, desc: '짧은 설명', summary: ['한 줄 요약'], sections: [{ h2: '방법', p: ['끌어 놓습니다'] }], photos: [{ src: 'https://dogubox.kr/a.png', alt: '' }] }
  });
  const ran = await iaiRunWorkflow(env, 'new-blog-post', { manual: false, now: TUE_AFTER, deps: { tools: [], pages: {} } });
  assert.equal(ran.emailed, true);
  assert.equal(ran.posted, false);
  assert.match(env.sent[0].text, /공개하지 않았습니다|수정하거나 공개하지/);
  const state = JSON.parse(store['iai:wf:state']);
  const copy = state.queue[0].copy;
  for (const loc of ['en', 'es', 'hi', 'id', 'ja', 'pt', 'zh-cn', 'zh-tw']) assert.match(copy, new RegExp(loc + '=' + loc + ' title'));
  assert.match(copy, /화면 설명/);
  assert.match(copy, /SEO/);
  assert.ok(puts.every(k => k.startsWith('iai:')));
  assert.equal(puts.includes('idx'), false);
  assert.equal(puts.some(k => k.startsWith('post:')), false);
  assert.equal(store.idx.includes('bbbbbbbbbbbbbbbb'), true);
});

test('메일은 send_email 을 먼저 쓰고, 없으면 Resend 로 보낸다', async () => {
  reset();
  const doc = iaiMailDocument('제목 <script>', ['본문 ' + TOKEN], '', { ADMIN_TOKEN: TOKEN });
  assert.equal(doc.html.includes('<script>'), false);
  assert.match(doc.html, /&lt;script&gt;/);
  assert.equal(doc.html.includes(TOKEN), false);
  assert.match(doc.text, /https:\/\/dogubox\.kr\/admin\/ai\//);
  const sent = [];
  const both = await iaiDeliverEmail({
    ADMIN_NOTIFY_EMAIL: 'ops@example.com', ADMIN_NOTIFY_FROM: 'notify@example.com', RESEND_API_KEY: 're_test_key_not_real',
    EMAIL: { async send(m) { sent.push(m); } }
  }, { subject: doc.title, text: doc.text, html: doc.html });
  assert.equal(both.via, 'send_email');
  assert.equal(both.sent, true);
  assert.equal(sent.length, 1);
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response('{}', { status: 200 }); };
  try {
    const via = await iaiDeliverEmail({
      ADMIN_NOTIFY_EMAIL: 'ops@example.com', ADMIN_NOTIFY_FROM: 'notify@example.com', RESEND_API_KEY: 're_test_key_not_real'
    }, { subject: '시험', text: '본문', html: '<p>본문</p>' });
    assert.equal(via.via, 'resend');
    assert.equal(via.sent, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].init.body.includes('re_test_key_not_real'), false);
    assert.match(calls[0].init.headers.authorization, /^Bearer /);
  } finally { globalThis.fetch = orig; }
  const none = await iaiDeliverEmail({ ADMIN_NOTIFY_EMAIL: 'ops@example.com', ADMIN_NOTIFY_FROM: 'notify@example.com' }, { subject: 'x', text: 'y', html: '<p>y</p>' });
  assert.equal(none.sent, false);
  assert.equal(none.reason, 'no-transport');
});

test('시험 메일과 email 채널은 토큰을 넣지 않고, 슬랙 채널은 여전히 없다', async () => {
  reset();
  assert.equal(Object.keys(IAI_NOTIFIERS).length, 0);
  const slack = await iaiNotify({ ADMIN_AI_NOTIFY: '1', ADMIN_AI_NOTIFY_CHANNEL: 'slack' }, { summary: '초안' });
  assert.equal(slack.reason, 'no-channel');
  const env = envOf({ tag: 'mail', ADMIN_AI_NOTIFY: '1', ADMIN_AI_NOTIFY_CHANNEL: 'email' });
  const clean = await iaiNotify(env, { kind: 'health', summary: '정상', findings: [{ path: '/', kind: 'skeleton-source-ok', severity: 'watch', detail: '지켜봄' }] });
  assert.equal(clean.sent, false);
  assert.equal(clean.reason, 'clean');
  const sent = await iaiNotify(env, { kind: 'health', summary: '장애 <script>', findings: [{ path: '/', kind: 'status', detail: 'HTTP 500' }] });
  assert.equal(sent.sent, true);
  assert.equal(sent.channel, 'email');
  assert.equal(env.sent[0].html.includes('<script>'), false);
  assert.equal(env.sent[0].html.includes(env.ADMIN_TOKEN), false);
  const testMail = await call('/api/admin/ai/workflows/test-email', { method: 'POST', env, token: env.ADMIN_TOKEN, body: {} });
  const body = await testMail.json();
  assert.equal(body.sent, true);
  assert.equal(body.via, 'send_email');
  assert.equal(env.sent.length, 2);
  const again = await call('/api/admin/ai/workflows/test-email', { method: 'POST', env, token: env.ADMIN_TOKEN, body: {} });
  const againBody = await again.json();
  assert.equal(againBody.sent, false);
  assert.equal(againBody.reason, 'cooldown');
  assert.equal(env.sent.length, 2);
});

test('상태 KV가 있으면 BLOG 대신 쓰고, 없으면 메모리로 버틴다', async () => {
  reset();
  const wfStore = {};
  const blogStore = {};
  const env = envOf({ tag: 'kv', blog: false, ADMIN_WORKFLOWS: '1', ADMIN_WF_ERRORS: '1' });
  env.WORKFLOWS = kv(wfStore);
  env.BLOG = kv(blogStore);
  const ran = await iaiRunWorkflow(env, 'error-spike', { manual: false, now: TUE_AFTER, logs: '' });
  assert.equal(ran.reason, 'quiet');
  assert.ok(wfStore['iai:wf:state']);
  assert.equal(blogStore['iai:wf:state'], undefined);
  reset();
  const mem = envOf({ tag: 'mem', blog: false, ADMIN_WORKFLOWS: '1' });
  delete mem.BLOG;
  const status = await (await call('/api/admin/ai/workflows', { env: mem, token: mem.ADMIN_TOKEN })).json();
  assert.equal(status.storage, 'memory');
  assert.equal(status.master, true);
  assert.equal(status.workflows.length, 5);
  assert.ok(status.workflows.every(w => w.on === false));
});

test('저장소에 주소·비밀·질문 변경 SQL을 넣지 않는다', async () => {
  const src = fs.readFileSync(new URL('./src/admin/internal-workflows.mjs', root), 'utf8');
  const wrangler = fs.readFileSync(new URL('./wrangler.toml', root), 'utf8');
  const build = fs.readFileSync(new URL('./build.py', root), 'utf8');
  assert.equal(src.includes('@dogubox.kr'), false);
  assert.equal(src.includes('env.USERS'), false);
  assert.equal(src.includes('assets/ledger'), false);
  assert.equal(/\b(INSERT|UPDATE|DELETE)\b/.test(src), false);
  assert.equal(src.includes('hooks.slack.com'), false);
  assert.equal(/^\s*ADMIN_WORKFLOWS\s*=/m.test(wrangler), false);
  assert.equal(/^\s*\[\[send_email\]\]/m.test(wrangler), false);
  assert.match(wrangler, /send_email/);
  assert.match(wrangler, /ADMIN_NOTIFY_EMAIL/);
  assert.match(build, /iaiWorkflowsScheduled/);
  assert.match(build, /internal-workflows\.mjs/);
  assert.match(build, /ADMIN_WORKFLOWS/);
  assert.match(fs.readFileSync(new URL('./src/seo/indexnow.mjs', root), 'utf8'), /path\.startsWith\('\/admin'\)/); // 사이트맵 제외는 #70부터 sitemapIncludeStatic
});
