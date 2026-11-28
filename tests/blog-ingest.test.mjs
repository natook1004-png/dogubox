import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogIngest, parseDraftHtml, slugFromPath, ingestSecretOk } from '../src/blog/ingest.mjs';
import { bSanitizeHtml } from '../src/blog/editor.mjs';

const SECRET = 'test-ingest-secret-0123456789';
const HTML = readFileSync(new URL('../docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html', import.meta.url), 'utf8');
const PATH = 'docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html';

function setup(cfg = { auto: false }) {
  const kv = new Map([['cfg', JSON.stringify(cfg)]]); let n = 0; const indexed = [];
  const env = { BLOG: {}, BLOG_INGEST_SECRET: SECRET };
  const deps = {
    getJSON: async (k, def) => (kv.has(k) ? JSON.parse(kv.get(k)) : def), put: async (k, v) => { kv.set(k, JSON.stringify(v)); },
    rid: () => (++n).toString(16).padStart(16, 'a'), today: () => '2026-11-28', nowKst: () => '2026-11-28 13:00',
    sanitize: bSanitizeHtml, indexNow: async (s) => { indexed.push(...s); return 'ok'; },
  };
  return { kv, env, deps, indexed, idx: () => JSON.parse(kv.get('idx') || '[]') };
}
const req = (body, secret = SECRET, method = 'POST') => new Request('https://dogubox.kr/api/blog/ingest', { method, headers: secret ? { 'x-blog-ingest-secret': secret, 'content-type': 'application/json' } : { 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body) : undefined });

test('비밀값 없거나 틀리면 401, 서버에 비밀값이 없으면 503', async () => {
  const s = setup();
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }, ''), s.env, s.deps)).status, 401);
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }, 'wrong-secret-0123456789xx'), s.env, s.deps)).status, 401);
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }), { BLOG: {} }, s.deps)).status, 503);
  assert.equal((await blogIngest(req(null, SECRET, 'GET'), s.env, s.deps)).status, 405);
  assert.equal(s.kv.has('idx'), false);
});

test('경로는 docs/blog-drafts/*.html 만', async () => {
  const s = setup();
  for (const p of ['docs/a.html', 'docs/blog-drafts/../x.html', 'src/blog/blog.js', 'docs/blog-drafts/a.md']) assert.equal((await blogIngest(req({ path: p, html: HTML }), s.env, s.deps)).status, 400, p);
});

test('#193 초안: 숫자가 있어 자동 공개 켜져도 검토 대기, publish:true 면 공개', async () => {
  const s = setup({ auto: true });
  const r1 = await blogIngest(req({ path: PATH, html: HTML }), s.env, s.deps);
  const j1 = await r1.json();
  assert.equal(r1.status, 201); assert.equal(j1.status, 'draft'); assert.equal(j1.slug, 'labor-contract-2027-guide'); assert.equal(j1.numbers, true);
  const r2 = await blogIngest(req({ path: PATH, html: HTML, publish: true }), s.env, s.deps);
  const j2 = await r2.json();
  assert.equal(r2.status, 200); assert.equal(j2.created, false); assert.equal(j2.status, 'pub'); assert.equal(j2.id, j1.id);
  assert.equal(s.idx().length, 1, '같은 파일은 글 1개');
  assert.deepEqual(s.indexed, ['labor-contract-2027-guide']);
  const post = JSON.parse(s.kv.get('post:' + j1.id));
  assert.equal(post.meta.status, 'pub'); assert.ok(post.art.bodyHtml.includes('근로계약서')); assert.equal(post.art.bodyHtml.includes('<h1'), false);
  assert.equal(post.art.bodyHtml.includes('<script'), false);
  // 공개된 글은 publish 없이 다시 와도 내리지 않음
  const j3 = await (await blogIngest(req({ path: PATH, html: HTML }), s.env, s.deps)).json();
  assert.equal(j3.status, 'pub'); assert.equal(s.indexed.length, 1);
});

test('자동 공개 꺼짐 + 숫자 없음 → draft, 켜짐 + 숫자 없음 → pub', async () => {
  const html = '<html><head><title>PDF 합치기 방법</title></head><body><article><h1>PDF 합치기 방법</h1>' + '<p>파일을 고르고 순서를 정한 뒤 합치기 버튼을 누르면 됩니다. </p>'.repeat(20) + '</article></body></html>';
  const off = setup({ auto: false });
  assert.equal((await (await blogIngest(req({ path: 'docs/blog-drafts/2026-11-28-pdf-merge.html', html }), off.env, off.deps)).json()).status, 'draft');
  const on = setup({ auto: true });
  assert.equal((await (await blogIngest(req({ path: 'docs/blog-drafts/2026-11-28-pdf-merge.html', html }), on.env, on.deps)).json()).status, 'pub');
});

test('본문이 짧으면 422, 다른 파일이 같은 slug 면 뒤에 덧붙임', async () => {
  const s = setup();
  assert.equal((await blogIngest(req({ path: 'docs/blog-drafts/a-b-c.html', html: '<title>짧음</title><body>짧다</body>' }), s.env, s.deps)).status, 422);
  const a = await (await blogIngest(req({ path: PATH, html: HTML }), s.env, s.deps)).json();
  const b = await (await blogIngest(req({ path: 'docs/blog-drafts/2026-11-29-labor-contract-2027-guide.html', html: HTML }), s.env, s.deps)).json();
  assert.notEqual(a.slug, b.slug); assert.ok(b.slug.startsWith('labor-contract-2027-guide-'));
});

test('도우미 함수', () => {
  assert.equal(slugFromPath('docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html'), 'labor-contract-2027-guide');
  assert.equal(ingestSecretOk('short', 'short'), false);
  assert.equal(ingestSecretOk(SECRET, SECRET), true);
  const p = parseDraftHtml(HTML);
  assert.ok(p.title.includes('표준근로계약서')); assert.ok(p.desc.length > 20); assert.ok(p.text.length > 300);
});
