import test from 'node:test';
import assert from 'node:assert/strict';
import {bgHtml, bgEnabled, bgRun} from '../src/blog/blogger.mjs';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const steps = (t, l) => '<figure><svg viewBox="0 0 760 100"><circle style="fill:var(--c)"/>' + esc(t) + l.length + '</svg><figcaption>' + esc(t) + '</figcaption></figure>';
const art = {title: '건강보험 자격득실확인서 발급', desc: '설명'.repeat(30), summary: ['하나', '둘', '셋'],
  sections: [{h2: 'A', p: ['p'], steps: ['1', '2', '3']}, {h2: 'B', p: ['p'], steps: []}, {h2: 'C', p: ['p'], steps: ['1', '2']}, {h2: 'D', p: ['p'], steps: []}, {h2: 'E <x>', p: ['p'], steps: []}],
  faq: [{q: 'q1', a: 'a1'}, {q: 'q2', a: 'a2'}, {q: 'q3', a: 'a3'}], sources: [{name: '정부24', url: 'https://www.gov.kr/'}]};
const photos = [{src: 'https://images.pexels.com/a.jpg', site: 'Pexels', by: 'x'}, {src: '/blog/img/pb1.jpg', site: 'Pixabay'}, {src: 'https://images.pexels.com/c.jpg', site: 'Pexels'}];

test('사진 3·도해 3을 넣고 색 변수와 상대 주소를 바꾼다', () => {
  const b = bgHtml(art, photos, esc, steps, 'https://dogubox.kr');
  assert.equal(b.imgN, 3);
  assert.equal(b.svgN, 3);
  assert.ok(!b.html.includes('var(--c)'));
  assert.ok(b.html.includes('https://dogubox.kr/blog/img/pb1.jpg'));
  assert.ok(b.html.includes('E &lt;x&gt;'));
});

test('꺼져 있으면 아무것도 안 함', async () => {
  assert.equal(bgEnabled({BLOG: {}, GEMINI_API_KEY: 'k'}), false);
  assert.equal((await bgRun({BLOGGER_WRITER: '0'})).state, 'OFF');
});

test('켜지면 주제→글→사진→영학AI 내부 경로로 초안 등록', async () => {
  const kv = new Map();
  Object.assign(globalThis, {
    bJSON: async (env, k, d) => kv.has(k) ? JSON.parse(kv.get(k)) : d,
    bPut: async (env, k, v) => kv.set(k, JSON.stringify(v)),
    bKST: () => '2026-11-14', bClean: (s, n) => String(s || '').slice(0, n), bSim: (a, b) => a === b ? 1 : 0,
    BLOG_BAN: /도박/, BLOGSPOT_FEED: 'https://feed.example',
    bParseJSON: t => JSON.parse(t), bEsc: esc, bStepsSvg: steps,
    bGemini: async (env, p) => ({model: 'm', text: p.includes('주제') && p.includes('topics') ? JSON.stringify({topics: [{t: '건강보험 자격득실확인서 인터넷 발급', kw: '자격득실확인서', type: '민원'}]}) : '{}'}),
    bValidate: () => ({art, issues: ['연결 도구 없음'], flags: [], chars: 2000}),
    bPhotos: async () => ({photos, note: '사진 3장'})
  });
  const realFetch = globalThis.fetch; globalThis.fetch = async () => new Response('{}', {status: 500});
  let sent = null;
  const env = {BLOGGER_WRITER: '1', BLOG: {}, GEMINI_API_KEY: 'k',
    YH: {fetch: async (u, o) => { sent = {u, body: JSON.parse(o.body)}; return new Response(JSON.stringify({ok: true, id: '99', provider: 'apps-script'})); }}};
  const r = await bgRun(env, {force: true});
  globalThis.fetch = realFetch;
  assert.equal(r.state, 'OK', JSON.stringify(r));
  assert.equal(sent.u, 'http://internal/internal/blogger-draft');
  assert.deepEqual(sent.body.labels, ['민원']);
  assert.equal(JSON.parse(kv.get('bg:day')), '2026-11-14');
  assert.equal((await bgRun(env)).state, 'SKIP');
});
