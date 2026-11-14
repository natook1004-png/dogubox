import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  esc, IAI_LOCALES, IAI_MODELS, IAI_KNOWN_PDF_MERGE, IAI_NEURON_FREE_PER_DAY,
  iaiScanSourceGaps, iaiScanLocalePages, iaiSeoScan, iaiSitemapKeep, iaiBlogDraftFromModel,
  iaiKeepLinks, handleInternalAi, iaiScheduled, iaiResetForTests, iaiKstDay
} from '../src/admin/internal-ai.mjs';

const TOKEN = 'test-admin-token-16';
const root = new URL('../', import.meta.url);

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
  return handleInternalAi(req(path, opt), env, new URL('https://dogubox.kr' + path), opt.deps || { tools: TOOLS, pages: {}, editSrc: {}, assets: {} });
}
const TOOLS = [
  { slug: 'pdf-merge', short: 'PDF 합치기', desc: '여러 PDF를 하나로 합칩니다.' },
  { slug: 'pdf-compress', short: '<script>', desc: '용량을 줄입니다.' }
];

test('esc 는 화면 출력의 특수문자를 이스케이프한다', () => {
  assert.equal(esc('<script>"&\'</script>'), '&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;');
});

test('토큰이 없으면 404, 없거나 틀리면 401', async () => {
  const hidden = await call('/api/admin/ai/translate', { method: 'POST', env: { AI: {} }, body: { items: [{ id: 'a', ko: '가' }] } });
  assert.equal(hidden.status, 404);
  const pageHidden = await call('/admin/ai/', { env: {} });
  assert.equal(pageHidden.status, 404);
  assert.match(await pageHidden.text(), /noindex/);
  const noBearer = await call('/api/admin/ai/usage', { env: envOf({ tag: 'auth' }) });
  assert.equal(noBearer.status, 401);
  const bad = await call('/api/admin/ai/usage', { env: envOf({ tag: 'auth' }), token: 'wrong-token-value' });
  assert.equal(bad.status, 401);
  const body = await bad.json();
  assert.equal(body.error, 'UNAUTHORIZED');
  assert.equal(JSON.stringify(body).includes(TOKEN), false);
});

test('관리 페이지는 noindex 이고 토큰을 sessionStorage에만 둔다', async () => {
  const res = await call('/admin/ai/', { env: envOf({ tag: 'page' }), deps: { tools: TOOLS } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await res.text();
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /sessionStorage/);
  assert.equal(html.includes('localStorage'), false);
  assert.equal(html.includes(TOKEN), false);
  assert.match(html, /value="pdf-compress">&lt;script&gt;/);
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.equal(script.includes('function esc(s)'), true);
  for (const line of script.split(';')) if (line.includes('innerHTML')) assert.match(line, /esc\(/);
  new Function(script);
});

test('사이트맵과 robots 는 /admin/ai/ 를 빼 둔다', () => {
  assert.equal(iaiSitemapKeep('/admin/ai/'), false);
  assert.equal(iaiSitemapKeep('/admin/'), false);
  assert.equal(iaiSitemapKeep('/pdf-merge/'), true);
  const build = fs.readFileSync(new URL('./build.py', root), 'utf8');
  assert.match(fs.readFileSync(new URL('./src/seo/indexnow.mjs', root), 'utf8'), /path\.startsWith\('\/admin'\)/); // 사이트맵 제외는 #70부터 sitemapIncludeStatic
  assert.match(fs.readFileSync(new URL('./src/seo/indexnow.mjs', root), 'utf8'), /Disallow: \/admin\//); // robots 는 #70부터 robotsTxt
  assert.match(build, /handleInternalAi/);
  const wrangler = fs.readFileSync(new URL('./wrangler.toml', root), 'utf8');
  assert.match(wrangler, /\[ai\]\s+binding = "AI"/);
  assert.equal(wrangler.includes('ADMIN_TOKEN ='), false);
  assert.equal(IAI_NEURON_FREE_PER_DAY, 10000);
});

test('PDF 합치기 안내의 남은 한국어를 8개 언어로 찾는다', () => {
  const src = JSON.parse(fs.readFileSync(new URL('./i18n/edits_src.json', root), 'utf8'));
  const text = fs.readFileSync(new URL('./assets/pdf-tools.js', root), 'utf8');
  // 2026-11-14 이슈 #62에서 실제 빠짐을 고쳤다 → 지금은 PDF 합치기 빠짐이 없어야 하고,
  // 고치기 전 원문(짧은 안내 문구)으로 되돌린 목록에서는 같은 빠짐을 찾아야 한다.
  const now = iaiScanSourceGaps('pdf-tools.js', text, src['pdf-tools.js']);
  assert.equal(now.some(g => g.ko === IAI_KNOWN_PDF_MERGE || (g.leftover && g.leftover.includes('쪽 칸에'))), false);
  const old = src['pdf-tools.js'].map(s => s === "'" + IAI_KNOWN_PDF_MERGE + "'" ? "'끌어서 또는 ↑↓ 버튼으로 순서를 바꿀 수 있습니다.'" : s);
  assert.notDeepEqual(old, src['pdf-tools.js']);
  const gaps = iaiScanSourceGaps('pdf-tools.js', text, old);
  const known = gaps.find(g => g.ko === IAI_KNOWN_PDF_MERGE || (g.leftover && g.leftover.includes('쪽 칸에')));
  assert.ok(known);
  assert.equal(known.issue, 62);
  assert.deepEqual(known.locales, IAI_LOCALES);
  assert.equal(known.pages.length, 8);
  for (const loc of IAI_LOCALES) assert.ok(known.pages.includes('/' + loc + '/pdf-merge/'));
  const pages = {};
  for (const loc of IAI_LOCALES) pages['/' + loc + '/pdf-merge/'] = '<p>' + IAI_KNOWN_PDF_MERGE + '</p>';
  pages['/en/pdf-split/'] = '<p>Split a PDF in the browser.</p>';
  const htmlHits = iaiScanLocalePages(pages);
  assert.equal(htmlHits.length, 8);
  assert.equal(htmlHits.some(h => h.path === '/en/pdf-split/'), false);
});

test('번역 초안은 8개 언어 JSON·패치이고 반영하지 않는다', async () => {
  iaiResetForTests();
  const ko = '끌어서 순서를 바꿉니다.';
  const translations = {};
  for (const loc of IAI_LOCALES) translations[loc] = { 'pdf-merge.order': loc + ' drag to reorder' };
  const env = envOf({ tag: 'tr', AI: { async run(model, input) { assert.equal(model, IAI_MODELS.fast); assert.match(input.messages[1].content, /DoguBox/); return { response: JSON.stringify({ translations }) }; } } });
  const puts = [];
  env.BLOG = { async get() { return null; }, async put(k) { puts.push(k); } };
  const res = await call('/api/admin/ai/translate?download=patch', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { items: [{ id: 'pdf-merge.order', ko }] } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /i18n-draft\.patch/);
  const patch = await res.text();
  assert.match(patch, /published: false/);
  assert.match(patch, /자동 반영하지 않음/);
  for (const loc of IAI_LOCALES) assert.match(patch, new RegExp('edits\\.' + loc + '\\.json'));
  assert.match(patch, /\+en drag to reorder/);
  assert.deepEqual(puts, ['iai:calls:' + new Date().toISOString().slice(0, 10)]);
});

test('하루 호출 상한과 뉴런 한도 오류', async () => {
  iaiResetForTests();
  let n = 0;
  const env = envOf({ tag: 'cap', ADMIN_AI_DAY_CAP: '2', AI: { async run() { n += 1; return { response: '{"translations":{}}' }; } } });
  const body = { items: [{ id: 'a', ko: '안녕하세요' }] };
  assert.equal((await call('/api/admin/ai/translate', { method: 'POST', token: env.ADMIN_TOKEN, env, body })).status, 200);
  assert.equal((await call('/api/admin/ai/translate', { method: 'POST', token: env.ADMIN_TOKEN, env, body })).status, 200);
  const third = await call('/api/admin/ai/translate', { method: 'POST', token: env.ADMIN_TOKEN, env, body });
  assert.equal(third.status, 429);
  assert.equal((await third.json()).error, 'DAY_CAP');
  assert.equal(n, 2);
  const quotaEnv = envOf({ tag: 'quota', AI: { async run() { throw new Error('quota exceeded: neurons'); } } });
  const q = await call('/api/admin/ai/translate', { method: 'POST', token: quotaEnv.ADMIN_TOKEN, env: quotaEnv, body });
  assert.equal(q.status, 429);
  assert.equal((await q.json()).error, 'QUOTA');
  const bare = envOf({ tag: 'nobind' });
  delete bare.AI;
  const missing = await call('/api/admin/ai/translate', { method: 'POST', token: bare.ADMIN_TOKEN, env: bare, body });
  assert.equal(missing.status, 503);
  assert.equal((await missing.json()).error, 'AI_NOT_CONFIGURED');
});

test('첫 모델이 비면 다음 모델로 넘어간다', async () => {
  iaiResetForTests();
  const seen = [];
  const env = envOf({ tag: 'fb', AI: { async run(model) { seen.push(model); return seen.length === 1 ? { response: '' } : { response: '{"translations":{"en":{"a":"hello"}}}' }; } } });
  const res = await call('/api/admin/ai/translate', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { items: [{ id: 'a', ko: '안녕' }] } });
  const j = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(seen, [IAI_MODELS.fast, IAI_MODELS.draft]);
  assert.equal(j.model, IAI_MODELS.draft);
  assert.equal(j.published, false);
  assert.equal(j.locales.en[0].text, 'hello');
});

test('블로그 초안은 실제 도구 링크만 담고 저장하지 않는다', async () => {
  iaiResetForTests();
  const raw = { title: '등본 PDF 합치는 방법', desc: '여러 장의 등본 PDF를 순서대로 하나로 합치는 방법을 정리합니다. 파일은 브라우저 안에만 있습니다.', slug: 'merge-copies', summary: ['순서를 정합니다'], sections: [
    { h2: '필요할 때', p: ['제출 전에 https://evil.example/phish 대신 https://dogubox.kr/pdf-merge/ 를 씁니다.'], tool: 'wallet-drain' },
    { h2: '올리기', p: ['파일을 고릅니다.'], steps: ['고르기', '순서', '확인'], tool: 'pdf-merge' },
    { h2: '순서', p: ['목록 순서가 페이지 순서입니다.'], tool: '' },
    { h2: '확인할 점', p: ['쪽 수를 확인합니다.'], tip: '미리 보세요', tool: '' }
  ], faq: [{ q: '무료인가요', a: '무료입니다. https://dogubox.kr/nope/ 는 없습니다.' }, { q: '설치하나요', a: '아닙니다.' }, { q: '서버인가요', a: '아닙니다.' }], tools: ['pdf-merge', 'not-a-tool'], sources: [{ name: '정부24', url: 'https://www.gov.kr/foo' }, { name: 'evil', url: 'https://evil.example/' }] };
  const puts = [];
  const env = envOf({ tag: 'blog', AI: { async run(model) { assert.equal(model, IAI_MODELS.draft); return { response: JSON.stringify(raw) }; } } });
  env.BLOG = { async get() { return null; }, async put(k, v) { puts.push([k, v]); } };
  const res = await call('/api/admin/ai/blog?download=1', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { tools: TOOLS }, body: { keyword: '등본 PDF 합치기', tool: 'pdf-merge', volume: 1200 } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /blog-draft-pdf-merge\.txt/);
  const text = await res.text();
  assert.match(text, /^# 초안/);
  assert.match(text, /제목: 등본 PDF 합치는 방법/);
  assert.match(text, /설명: /);
  assert.match(text, /https:\/\/dogubox\.kr\/pdf-merge\//);
  assert.equal(text.includes('evil.example'), false);
  assert.equal(text.includes('wallet-drain'), false);
  assert.equal(text.includes('/nope/'), false);
  assert.match(text, /정부24 \| https:\/\/gov\.kr\//);
  assert.equal(puts.some(([k]) => k.startsWith('post:') || k === 'idx'), false);
  const again = iaiBlogDraftFromModel(raw, TOOLS, { keyword: '등본', tool: 'pdf-merge', volume: 1200 });
  assert.equal(again.published, false);
  assert.equal(again.saved, false);
  assert.deepEqual(again.art.tools, ['pdf-merge']);
  const bad = await call('/api/admin/ai/blog', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { tools: TOOLS }, body: { keyword: '등본', tool: 'not-real' } });
  assert.equal(bad.status, 400);
});

test('Q&A 초안은 분류만 하고 등록·삭제하지 않는다', async () => {
  iaiResetForTests();
  const sql = [];
  const env = envOf({ tag: 'qna', AI: { async run() { return { response: '{"category":"pdf","spam":false,"reason":"","answer":"목록에서 순서를 바꾸세요. https://evil.example/a","tools":["pdf-merge","nope"]}' }; } } });
  env.QNA = { prepare(q) { sql.push(q); if (/insert|update|delete|drop/i.test(q)) throw new Error('write'); return { bind() { return this; }, async first() { return { id: 7, cat: 'etc', title: 'PDF 합치기 순서가 바뀌어요', body: '파일을 올렸는데 순서가 뒤집힙니다', nick: '테스터', hidden: 0 }; } }; } };
  const res = await call('/api/admin/ai/qna', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { tools: TOOLS }, body: { id: 7 } });
  const j = await res.json();
  assert.equal(res.status, 200);
  assert.equal(j.posted, false);
  assert.equal(j.deleted, false);
  assert.equal(j.published, false);
  assert.equal(j.category, 'pdf');
  assert.equal(j.spam, false);
  assert.match(j.answer, /https:\/\/dogubox\.kr\/pdf-merge\//);
  assert.equal(j.answer.includes('evil.example'), false);
  assert.deepEqual(j.tools, ['pdf-merge']);
  assert.equal(sql.length, 1);
  assert.match(sql[0], /^SELECT id, cat, title, body, nick, hidden FROM q/);
  const spamEnv = envOf({ tag: 'spam', AI: { async run() { return { response: '{"category":"etc","spam":false,"answer":"홍보입니다","tools":["pdf-merge"]}' }; } } });
  const spam = await call('/api/admin/ai/qna', { method: 'POST', token: spamEnv.ADMIN_TOKEN, env: spamEnv, deps: { tools: TOOLS }, body: { title: '카지노 홍보해요', body: '링크로 들어오세요', cat: 'etc' } });
  const s = await spam.json();
  assert.equal(s.spam, true);
  assert.equal(s.answer, '');
  assert.deepEqual(s.tools, []);
  assert.equal(s.deleted, false);
});

test('실시간 요약은 초안만 만들고 크론은 기본으로 꺼져 있다', async () => {
  iaiResetForTests();
  let called = 0;
  const quiet = envOf({ tag: 'off', AI: { async run() { called += 1; return { response: '{}' }; } } });
  const off = await iaiScheduled(quiet, { pages: { '/': '<h1>그대로</h1>' } });
  assert.deepEqual(off, { ran: false, reason: 'off' });
  assert.equal(called, 0);
  const empty = await call('/api/admin/ai/realtime', { method: 'POST', token: quiet.ADMIN_TOKEN, env: quiet, body: {} });
  const emptyJson = await empty.json();
  assert.equal(empty.status, 200);
  assert.match(emptyJson.note, /스냅샷이 없/);
  assert.equal(called, 0);
  const env = envOf({ tag: 'rt', AI: { async run() { called += 1; return { response: '{"summary":"오늘 강아지 키워드가 앞에 있습니다.","tags":["강아지","유튜브"]}' }; } } });
  const res = await call('/api/admin/ai/realtime', { method: 'POST', token: env.ADMIN_TOKEN, env, body: { items: [{ rank: 1, kw: '강아지', nv: 5000 }] } });
  const j = await res.json();
  assert.equal(j.published, false);
  assert.match(j.summary, /강아지/);
  assert.ok(j.tags.includes('유튜브'));
  assert.match(j.text, /월 검색수 5000/);
  const pages = { '/': '<h1>공개</h1>' };
  const store = {};
  const cronEnv = envOf({ tag: 'cron', ADMIN_AI_CRON: '1', AI: { async run() { return { response: '{"summary":"초안 요약입니다.","tags":["초안"]}' }; } } });
  cronEnv.BLOG = { async get(k) { return store[k] || null; }, async put(k, v) { store[k] = v; } };
  store['yt:snap:0:' + iaiKstDay()] = JSON.stringify({ all: [['강아지', 20, 3]], nv: { '강아지': 5000 } });
  const ran = await iaiScheduled(cronEnv, { pages });
  assert.equal(ran.ran, true);
  assert.match(ran.key, /^iai:draft:yt:/);
  assert.equal(pages['/'], '<h1>공개</h1>');
  assert.equal(store.idx, undefined);
  const saved = JSON.parse(store[ran.key]);
  assert.equal(saved.published, false);
  assert.match(saved.summary, /초안 요약/);
});

test('SEO 점검은 누락·중복·길이·h1·hreflang을 보고 초안만 제안한다', async () => {
  iaiResetForTests();
  const longTitle = '가'.repeat(70);
  const longDesc = '나'.repeat(180);
  const sameDesc = '같은 설명 문장입니다. 검색 결과에 같은 문장이 두 번 나옵니다.';
  const pages = {
    '/': '<title>도구박스 홈</title><meta name="description" content="무료 도구를 한곳에서 고릅니다. 파일은 브라우저 안에 있습니다."><h1>홈</h1><link rel="alternate" hreflang="ko" href="https://dogubox.kr/">',
    '/pdf-merge/': '<title>' + longTitle + '</title><meta name="description" content="' + longDesc + '"><h1>합치기</h1>',
    '/no-h1/': '<title>제목만 있는 페이지</title><meta name="description" content="설명 문장이 여기에 충분히 있습니다. 검색 결과에 쓰입니다.">',
    '/dup/': '<title>도구박스 홈</title><meta name="description" content="' + sameDesc + '"><h1>중복</h1>',
    '/dup2/': '<title>다른 제목입니다</title><meta name="description" content="' + sameDesc + '"><h1>중복2</h1>',
    '/en/pdf-merge/': '<title>Merge PDF</title><meta name="description" content="Merge PDF files in the browser without uploading them to a server."><h1>Merge</h1>'
  };
  const scan = iaiSeoScan(pages, ['/', '/pdf-merge/']);
  const kinds = scan.issues.map(x => x.path + ':' + x.kind);
  assert.ok(kinds.includes('/pdf-merge/:title-long'));
  assert.ok(kinds.includes('/pdf-merge/:desc-long'));
  assert.ok(kinds.includes('/pdf-merge/:hreflang-missing'));
  assert.ok(kinds.includes('/no-h1/:h1-missing'));
  assert.ok(kinds.includes('/:title-dup'));
  assert.ok(kinds.includes('/dup/:title-dup'));
  assert.ok(kinds.includes('/dup/:desc-dup'));
  assert.ok(kinds.includes('/en/pdf-merge/:hreflang-missing'));
  assert.equal(kinds.includes('/no-h1/:hreflang-missing'), false);
  let called = 0;
  const env = envOf({ tag: 'seo' });
  const plain = await call('/api/admin/ai/seo', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { pages, hreflangPaths: ['/', '/pdf-merge/'] }, body: { pages, hreflangPaths: ['/', '/pdf-merge/'], suggest: false } });
  assert.equal(plain.status, 200);
  assert.equal(called, 0);
  env.AI = { async run() { called += 1; return { response: JSON.stringify({ suggestions: [{ path: '/pdf-merge/', title: 'PDF 합치기 무료', description: '여러 PDF를 브라우저에서 하나로 합칩니다. 파일은 기기를 떠나지 않습니다.' }, { path: '/not-a-page/', title: '버림', description: '버림' }] }) }; } };
  const suggested = await call('/api/admin/ai/seo', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { pages, hreflangPaths: ['/', '/pdf-merge/'] }, body: { pages, hreflangPaths: ['/', '/pdf-merge/'], suggest: true } });
  const j = await suggested.json();
  assert.equal(suggested.status, 200);
  assert.equal(called, 1);
  assert.equal(j.published, false);
  assert.equal(j.applied, false);
  assert.equal(j.suggestions.length, 1);
  assert.equal(j.suggestions[0].path, '/pdf-merge/');
  assert.equal(j.suggestions[0].draft, true);
});

test('남은 한국어 검사는 모델을 부르지 않는다', async () => {
  iaiResetForTests();
  let called = 0;
  const text = "text: '끌어서 또는 ↑↓ 버튼으로 순서를 바꿀 수 있습니다. 쪽 칸에 \"1-3, 5\"처럼 쓰면 그 쪽만 넣습니다.'";
  const env = envOf({ tag: 'scan', AI: { async run() { called += 1; return { response: '{}' }; } } });
  const res = await call('/api/admin/ai/translate/scan', { method: 'POST', token: env.ADMIN_TOKEN, env, deps: { assets: { '/assets/pdf-tools.js': ['text/javascript', text] }, editSrc: { 'pdf-tools.js': ["'끌어서 또는 ↑↓ 버튼으로 순서를 바꿀 수 있습니다.'"] }, pages: {} }, body: {} });
  const j = await res.json();
  assert.equal(res.status, 200);
  assert.equal(called, 0);
  assert.equal(j.applied, false);
  assert.equal(j.js[0].issue, 62);
  assert.equal(j.js[0].pages.length, 8);
  assert.equal(iaiKeepLinks('보세요 https://evil.example/a 그리고 https://dogubox.kr/pdf-merge/', ['pdf-merge']).includes('evil'), false);
});

test('이 모듈은 장부 데이터를 다루지 않는다', () => {
  const src = fs.readFileSync(new URL('./src/admin/internal-ai.mjs', root), 'utf8');
  assert.equal(src.includes('assets/ledger'), false);
  assert.equal(src.includes('env.USERS'), false);
  assert.equal(src.includes('googleapis.com'), false);
  assert.equal(src.includes("BLOG.put(k, JSON.stringify") && src.includes("'post:"), false);
});
