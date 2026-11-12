import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IAI_MODELS, handleInternalAi, iaiResetForTests, iaiKstDay } from '../src/admin/internal-ai.mjs';
import {
  IAI_NOTIFIERS, IAI_HEALTH_PATHS, iaiNotify, iaiHealthScheduled, iaiGroupLogs, iaiWeeklyBrief,
  iaiKeywordGaps, iaiCoveredBlob, iaiMissingAlts, iaiFormLines, iaiYoutubeFinding, iaiYoutubeSkeleton
} from '../src/admin/internal-ai-ext.mjs';

const TOKEN = 'test-admin-token-16';
const root = new URL('../', import.meta.url);
const PATHS = ['/api/admin/ai/health', '/api/admin/ai/errors', '/api/admin/ai/stats', '/api/admin/ai/keywords', '/api/admin/ai/tool-copy', '/api/admin/ai/forms', '/api/admin/ai/alt'];

function envOf(extra) {
  return Object.assign({ ADMIN_TOKEN: TOKEN + (extra && extra.tag || ''), AI: { async run() { throw new Error('AI should not be called'); } } }, extra || {});
}
function req(path, opt) {
  opt = opt || {};
  const headers = Object.assign({ 'content-type': 'application/json' }, opt.token ? { authorization: 'Bearer ' + opt.token } : {});
  return new Request('https://dogubox.kr' + path, { method: opt.method || 'GET', headers, body: opt.body == null ? undefined : JSON.stringify(opt.body) });
}
function call(path, opt) {
  const env = opt.env || envOf();
  return handleInternalAi(req(path, opt), env, new URL('https://dogubox.kr' + path), opt.deps || { tools: [], pages: {}, formSrc: {} });
}
function kv(store) {
  return { async get(k) { return store[k] == null ? null : store[k]; }, async put(k, v) { store[k] = v; } };
}

test('새 경로는 토큰이 없으면 404, 틀리면 401', async () => {
  for (const path of PATHS) {
    const hidden = await call(path, { method: 'POST', env: { AI: {} }, body: {} });
    assert.equal(hidden.status, 404, path);
    const bad = await call(path, { method: 'POST', env: envOf({ tag: 'auth-' + path }), token: 'wrong-token-value', body: {} });
    assert.equal(bad.status, 401, path);
    assert.equal(JSON.stringify(await bad.json()).includes(TOKEN), false);
  }
});

test('관리 화면은 일곱 기능을 탭으로 보여주고 토큰은 sessionStorage만 쓴다', async () => {
  const env = envOf({ tag: 'tabs' });
  const res = await call('/admin/ai/', { env, deps: { tools: [{ slug: 'pdf-compress', short: '<script>' }] } });
  const html = await res.text();
  assert.match(html, /data-tab="hl"/);
  assert.match(html, /사이트 점검/);
  assert.match(html, /오류 로그/);
  assert.match(html, /이용 통계/);
  assert.match(html, /키워드 기회/);
  assert.match(html, /도구 문구/);
  assert.match(html, /서식 검수/);
  assert.match(html, /대체 텍스트/);
  assert.match(html, /value="pdf-compress">&lt;script&gt;/);
  assert.equal(html.includes('localStorage'), false);
  assert.match(html, /sessionStorage/);
  const script = html.split('<script>')[1].split('</script>')[0];
  for (const line of script.split(';')) if (line.includes('innerHTML')) assert.match(line, /esc\(/);
  new Function(script);
});

test('알림은 기본 꺼짐이고 채널이 없다', async () => {
  assert.equal(Object.keys(IAI_NOTIFIERS).length, 0);
  assert.deepEqual(await iaiNotify({}, { summary: '초안' }), { sent: false, reason: 'off', channel: '', implemented: [] });
  const on = await iaiNotify({ ADMIN_AI_NOTIFY: '1', ADMIN_AI_NOTIFY_CHANNEL: 'slack' }, { summary: '초안' });
  assert.equal(on.sent, false);
  assert.equal(on.reason, 'no-channel');
  const src = fs.readFileSync(new URL('./src/admin/internal-ai-ext.mjs', root), 'utf8');
  assert.equal(src.includes('hooks.slack.com'), false);
  assert.equal(src.includes('searchad.naver.com'), false);
  assert.equal(src.includes('api.cloudflare.com'), false);
  assert.equal(src.includes('assets/ledger'), false);
  assert.equal(src.includes('env.USERS'), false);
  const wrangler = fs.readFileSync(new URL('./wrangler.toml', root), 'utf8');
  assert.equal(/^\s*ADMIN_AI_HEALTH_CRON\s*=/m.test(wrangler), false);
  assert.equal(/^\s*ADMIN_AI_NOTIFY\s*=/m.test(wrangler), false);
  const build = fs.readFileSync(new URL('./build.py', root), 'utf8');
  assert.match(build, /ADMIN_AI_HEALTH_CRON/);
  assert.match(build, /iaiHealthScheduled/);
});

test('사이트 점검 크론은 기본으로 꺼져 있고 켜도 알림을 보내지 않는다', async () => {
  iaiResetForTests();
  let fetched = 0;
  let called = 0;
  const quiet = envOf({ tag: 'hoff', AI: { async run() { called += 1; return { response: '{"summary":"x"}' }; } } });
  const off = await iaiHealthScheduled(quiet, { fetch: async () => { fetched += 1; return new Response('', { status: 500 }); } });
  assert.deepEqual(off, { ran: false, reason: 'off', notified: false, sent: false });
  assert.equal(fetched, 0);
  assert.equal(called, 0);
  const store = {};
  const env = envOf({ tag: 'hon', ADMIN_AI_HEALTH_CRON: '1', ADMIN_AI_NOTIFY: '1', AI: { async run() { called += 1; return { response: '{"summary":"페이지는 열립니다."}' }; } } });
  env.BLOG = kv(store);
  const ran = await iaiHealthScheduled(env, {
    paths: ['/pdf-merge/'],
    fetch: async (url) => { fetched += 1; assert.equal(new URL(url).hostname, 'dogubox.kr'); return new Response('<title>PDF 합치기</title><main><h1>합치기</h1></main>', { status: 200 }); }
  });
  assert.equal(ran.ran, true);
  assert.equal(ran.sent, false);
  assert.equal(ran.notified, false);
  assert.equal(fetched, 1);
  const saved = JSON.parse(store['iai:report:health']);
  assert.equal(saved.published, false);
  assert.equal(saved.sent, false);
  assert.equal(saved.notify.reason, 'no-channel');
  assert.match(saved.summary, /열립니다/);
});

test('사이트 점검은 빈 유튜브 스켈레톤을 이슈 62로 적고 다른 호스트는 열지 않는다', async () => {
  iaiResetForTests();
  const urls = [];
  const home = '<title>도구박스</title><main><h1>홈</h1><ol id="yt-o">' + '<li class="hm-rsk"></li>'.repeat(5) + '</ol></main>';
  const store = {};
  const env = envOf({ tag: 'h62', AI: { async run() { return { response: '{"summary":"홈 유튜브 TOP 5가 <script>빈 칸</script>입니다."}' }; } } });
  env.BLOG = kv(store);
  const res = await call('/api/admin/ai/health', {
    method: 'POST', token: env.ADMIN_TOKEN, env,
    deps: { fetch: async (url) => { urls.push(url); const path = new URL(url).pathname; const html = path === '/' ? home : '<title>PDF</title><main><h1>합치기</h1></main>'; return new Response(html, { status: 200 }); }, pages: {} },
    body: { paths: ['/', '/pdf-merge/', '/admin/ai/'], origin: 'https://evil.example/steal', seenEmpty: false }
  });
  const raw = await res.text();
  assert.equal(res.status, 200);
  assert.equal(raw.includes('<'), false);
  const j = JSON.parse(raw);
  assert.equal(j.published, false);
  assert.equal(j.sent, false);
  assert.equal(j.notify.reason, 'off');
  assert.equal(j.notify.sent, false);
  assert.equal(j.origin, 'https://dogubox.kr');
  assert.ok(j.findings.some(f => f.kind === 'skeleton-empty' && f.issue === 62));
  assert.ok(urls.every(u => new URL(u).hostname === 'dogubox.kr' && (new URL(u).pathname === '/' || new URL(u).pathname === '/pdf-merge/')));
  assert.equal(urls.some(u => u.includes('/api/yt-rank')), false);
  assert.equal(JSON.parse(store['iai:report:health']).published, false);
  const skel = iaiYoutubeSkeleton(home);
  assert.equal(iaiYoutubeFinding(skel, { count: 3 }, false).kind, 'skeleton-source-ok');
  assert.equal(iaiYoutubeFinding(skel, { count: 3 }, true).kind, 'skeleton-stuck');
  assert.ok(IAI_HEALTH_PATHS.includes('/'));
});

test('오류 로그는 붙여 넣은 내용만 묶고 없는 파일은 버리며 외부 API를 부르지 않는다', async () => {
  iaiResetForTests();
  const log = 'TypeError: cannot read properties\n    at run (src/admin/internal-ai.mjs:10:1)\n\nTypeError: cannot read properties\n    at run (src/admin/internal-ai.mjs:22:4)\n    at draw (assets/docsimple.js:4:1)\n';
  const groups = iaiGroupLogs(log);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].count, 2);
  assert.ok(groups[0].files.includes('src/admin/internal-ai.mjs'));
  assert.ok(groups[0].files.includes('assets/docsimple.js'));
  const env = envOf({ tag: 'err', AI: { async run(_m, input) { assert.equal(input.messages[1].content.includes('/etc/passwd'), false); return { response: JSON.stringify({ causes: [{ signature: groups[0].signature, cause: '<script>원인 후보</script>', files: ['/etc/passwd', 'src/admin/internal-ai.mjs'] }, { signature: '없는 묶음', cause: '버림' }] }) }; } } });
  const res = await call('/api/admin/ai/errors', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { text: log } });
  const raw = await res.text();
  assert.equal(raw.includes('<'), false);
  const j = JSON.parse(raw);
  assert.equal(j.published, false);
  assert.equal(j.externalApi, false);
  assert.equal(j.causes.length, 1);
  assert.deepEqual(j.causes[0].files, groups[0].files);
  assert.equal(j.causes[0].applied, false);
  assert.match(j.causes[0].cause, /원인 후보/);
  const empty = await call('/api/admin/ai/errors', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { text: '   ' } });
  assert.equal(empty.status, 400);
});

test('이용 통계 해석은 오른 도구·내린 도구·줄어든 지점을 초안으로만 적는다', async () => {
  const stats = {
    status: 'OBSERVED', message: 'Cloudflare에서 조회한 통계입니다.',
    CF_ANALYTICS_TOKEN: 'secret-token-value',
    summary: { week: { visits: 100 } },
    toolViews: { week: { value: 80, tools: { 'pdf-merge': 70, dojang: 10 } }, month: { tools: { 'pdf-merge': 100, dojang: 80 } } },
    funnel: { warnings: [], stages: [
      { id: 'select', values: { week: { status: 'OBSERVED', value: 40 } } },
      { id: 'start', values: { week: { status: 'OBSERVED', value: 30 } } },
      { id: 'success', values: { week: { status: 'OBSERVED', value: 28 } } },
      { id: 'download', values: { week: { status: 'OBSERVED', value: 8 } } }
    ] }
  };
  const brief = iaiWeeklyBrief(stats);
  assert.ok(brief.rising.some(t => t.slug === 'pdf-merge'));
  assert.ok(brief.falling.some(t => t.slug === 'dojang'));
  assert.ok(brief.dropoffs.some(d => d.from === '도구 조회' && d.to === '파일 선택'));
  assert.ok(brief.dropoffs.some(d => d.to === '다운로드'));
  assert.equal(JSON.stringify(brief).includes('secret-token-value'), false);
  iaiResetForTests();
  let prompt = '';
  const env = envOf({ tag: 'st', AI: { async run(_m, input) { prompt = input.messages[1].content; return { response: '{"report":"PDF 합치기는 늘고 도장은 줄었습니다. 성공 뒤 다운로드에서 숫자가 줄어듭니다. 전환율은 계산하지 않았습니다."}' }; } } });
  const res = await call('/api/admin/ai/stats', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { stats } });
  const j = await res.json();
  assert.equal(res.status, 200);
  assert.equal(j.published, false);
  assert.equal(j.sent, false);
  assert.match(j.report, /도장/);
  assert.equal(prompt.includes('secret-token-value'), false);
  const bare = envOf({ tag: 'st0' });
  const no = await call('/api/admin/ai/stats', { method: 'POST', token: bare.ADMIN_TOKEN, env: bare, body: { stats: { status: 'NOT_CONFIGURED', message: '통계 비밀값이 없습니다.' } } });
  const nj = await no.json();
  assert.equal(nj.report, '');
  assert.match(nj.note, /비밀값|통계/);
});

test('키워드 기회는 사이트맵에 없는 말만 제안하고 네이버를 다시 부르지 않으며 캐시한다', async () => {
  iaiResetForTests();
  const pages = { '/pdf-merge/': '<title>PDF 합치기</title><h1>합치기</h1>' };
  const tools = [{ slug: 'pdf-merge', short: 'PDF 합치기', desc: '여러 PDF를 합칩니다.' }];
  const blob = iaiCoveredBlob(pages, tools);
  const gap = iaiKeywordGaps([{ kw: 'PDF 합치기', total: 5000 }, { kw: '주민등록등본 발급', total: 12000, source: 'request' }, { kw: '짧은', total: 10 }], blob);
  assert.equal(gap.covered, 1);
  assert.equal(gap.gaps.length, 1);
  assert.equal(gap.gaps[0].kw, '주민등록등본 발급');
  let called = 0;
  const store = {};
  const env = envOf({ tag: 'kw', AI: { async run() { called += 1; return { response: JSON.stringify({ topics: [{ keyword: '주민등록등본 발급', kind: 'tool', title: '등본 받는 법', why: '검색은 있는데 도구가 없습니다.' }, { keyword: '없는 말', kind: 'blog', title: '버림', why: '버림' }] }) }; } } });
  env.BLOG = kv(store);
  store['br2:snap:it:' + iaiKstDay()] = JSON.stringify({ rows: [{ kw: 'PDF 합치기', total: 5000 }, { kw: '주민등록등본 발급', total: 12000 }] });
  const res = await call('/api/admin/ai/keywords', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { pages, tools }, body: {} });
  const j = await res.json();
  assert.equal(j.published, false);
  assert.equal(j.externalApi, false);
  assert.equal(j.topics.length, 1);
  assert.equal(j.topics[0].demand, 12000);
  assert.equal(j.topics[0].kind, 'tool');
  const again = await call('/api/admin/ai/keywords', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { pages, tools }, body: {} });
  const j2 = await again.json();
  assert.equal(j2.cache, 'HIT');
  assert.equal(called, 1);
  assert.ok(store['iai:cache:kwgap:' + iaiKstDay()]);
  assert.equal(Object.keys(store).some(k => k.startsWith('post:')), false);
});

test('새 도구 문구는 페이지 형식의 초안이고 저장하지 않으며 이스케이프한다', async () => {
  iaiResetForTests();
  const env = envOf({ tag: 'tc', AI: { async run(model) { assert.equal(model, IAI_MODELS.draft); return { response: JSON.stringify({ title: '<script>도장', description: '브라우저에서 도장을 만듭니다.', lead: '이름을 넣으면 도장이 그려집니다.', steps: [{ name: '이름', text: '<b>상호</b>를 넣습니다.' }, { name: '저장', text: 'PNG로 받습니다.' }], faq: [{ q: '저장되나요?', a: '이 기기에만 있습니다.' }] }) }; } } });
  const res = await call('/api/admin/ai/tool-copy', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { name: '<script>', description: '상호로 도장을 만듭니다. 파일은 기기를 떠나지 않습니다.' } });
  const raw = await res.text();
  assert.equal(raw.includes('<script>'), false);
  assert.equal(raw.includes('<b>'), false);
  const j = JSON.parse(raw);
  assert.equal(j.published, false);
  assert.equal(j.saved, false);
  assert.match(j.afterHtml, /<h2 id="howto">/);
  assert.match(j.afterHtml, /<h2 id="faq">/);
  assert.match(j.afterHtml, /&lt;script&gt;/);
  assert.match(j.afterHtml, /&lt;b&gt;상호&lt;\/b&gt;/);
  assert.match(j.file.body, /title:/);
  assert.match(j.file.body, /published: false/);
});

test('서식 검수는 파일과 줄만 제안하고 원본에 반영하지 않는다', async () => {
  iaiResetForTests();
  const file = 'tools/resignation-letter.after.html';
  const text = '안내\n이 문장은 어색한 문구 입니다.\n';
  const lines = iaiFormLines({ [file]: text });
  assert.equal(lines[0].line, 2);
  const env = envOf({ tag: 'fm', AI: { async run() { return { response: JSON.stringify({ suggestions: [{ file, line: 2, suggestion: '이 문장은 어색합니다.', why: '띄어쓰기' }, { file, line: 99, suggestion: '없는 줄', why: '버림' }, { file: 'assets/ledger.js', line: 1, suggestion: '장부', why: '버림' }] }) }; } } });
  const res = await call('/api/admin/ai/forms', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { files: { [file]: text } } });
  const j = await res.json();
  assert.equal(j.published, false);
  assert.equal(j.applied, false);
  assert.equal(j.suggestions.length, 1);
  assert.equal(j.suggestions[0].file, file);
  assert.equal(j.suggestions[0].line, 2);
  assert.equal(j.suggestions[0].applied, false);
  assert.equal(fs.readFileSync(new URL('./tools/resignation-letter.after.html', root), 'utf8').includes('어색한 문구 입니다'), false);
});

test('대체 텍스트는 빈 alt만 고르고, 이미지가 있으면 비전 모델을 쓴다', async () => {
  iaiResetForTests();
  const html = '<h1>PDF 합치기</h1><img src="/a.png"><img src="/b.png" alt="">\n<img src="/c.png" alt="설명 있음">';
  const found = iaiMissingAlts({ '/pdf-merge/': html });
  assert.equal(found.length, 2);
  assert.equal(found[0].context, 'PDF 합치기');
  assert.equal(found.some(x => x.src === '/c.png'), false);
  let models = [];
  const env = envOf({ tag: 'al', AI: { async run(model) { models.push(model); return { response: JSON.stringify({ alts: [{ path: '/pdf-merge/', src: '/a.png', alt: '<script>합치는 화면</script>' }, { path: '/pdf-merge/', src: '/b.png', alt: '빈 그림' }] }) }; } } });
  const textRes = await call('/api/admin/ai/alt', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { pages: { '/pdf-merge/': html } } });
  const textRaw = await textRes.text();
  assert.equal(textRaw.includes('<script>'), false);
  const textJson = JSON.parse(textRaw);
  assert.equal(textJson.via, 'text');
  assert.equal(textJson.model, IAI_MODELS.fast);
  assert.equal(textJson.applied, false);
  assert.equal(textJson.alts.length, 2);
  assert.match(textJson.alts[0].alt, /합치는 화면/);
  const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  models = [];
  const env2 = envOf({ tag: 'alv', AI: { async run(model) { models.push(model); return { response: JSON.stringify({ alts: [{ path: '/pdf-merge/', src: '/a.png', alt: '한 픽셀' }] }) }; } } });
  const vis = await call('/api/admin/ai/alt', { method: 'POST', token: env2.ADMIN_TOKEN, env: env2, body: { pages: { '/pdf-merge/': '<h1>도구</h1><img src="/a.png">' }, image } });
  const vj = await vis.json();
  assert.deepEqual(models, [IAI_MODELS.vision]);
  assert.equal(vj.via, 'vision');
  assert.equal(vj.published, false);
  const store = {};
  const env3 = envOf({ tag: 'alb', AI: { async run(model) { assert.equal(model, IAI_MODELS.fast); return { response: '{"alts":[{"path":"/blog/post-1/","src":"https://images.example/a.jpg","alt":"등본 썸네일"},{"path":"/blog/post-1/","src":"https://images.example/b.jpg","alt":"등본 사진"}]}' }; } } });
  env3.BLOG = kv(store);
  store.idx = JSON.stringify([{ id: 'abc', slug: 'post-1', title: '등본 합치기', img: 'https://images.example/a.jpg', status: 'pub' }]);
  store['post:abc'] = JSON.stringify({ meta: { title: '등본 합치기', slug: 'post-1' }, art: { photos: [{ src: 'https://images.example/b.jpg', alt: '' }, { src: 'https://images.example/c.jpg', alt: '이미 있음' }] } });
  const blog = await call('/api/admin/ai/alt', { method: 'POST', token: env3.ADMIN_TOKEN, env: env3, deps: { pages: {} }, body: {} });
  const bj = await blog.json();
  assert.equal(bj.alts.length, 2);
  assert.ok(bj.alts.some(a => a.where === 'blog-thumb'));
  assert.ok(bj.alts.some(a => a.where === 'blog-photo'));
  assert.equal(Object.keys(store).some(k => k.startsWith('post:') && k !== 'post:abc'), false);
});

test('하루 호출 상한은 새 기능에도 적용된다', async () => {
  iaiResetForTests();
  let n = 0;
  const env = envOf({ tag: 'cap7', ADMIN_AI_DAY_CAP: '1', AI: { async run() { n += 1; return { response: '{"title":"도장","description":"도장을 만듭니다.","lead":"바로 씁니다.","steps":[{"name":"입력","text":"이름을 넣습니다."}],"faq":[{"q":"무료인가요?","a":"무료입니다."}]}' }; } } });
  const body = { name: '도장 만들기', description: '이름을 넣으면 도장이 만들어집니다.' };
  assert.equal((await call('/api/admin/ai/tool-copy', { method: 'POST', token: env.ADMIN_TOKEN, env, body })).status, 200);
  const second = await call('/api/admin/ai/tool-copy', { method: 'POST', token: env.ADMIN_TOKEN, env, body });
  assert.equal(second.status, 429);
  assert.equal((await second.json()).error, 'DAY_CAP');
  assert.equal(n, 1);
});
