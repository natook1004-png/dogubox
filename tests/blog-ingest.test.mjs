import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogIngest, htmlToArticle, slugFromPath, ingestSecretOk, guessCat } from '../src/blog/ingest.mjs';

const SECRET = 'test-ingest-secret-0123456789';
const HTML = readFileSync(new URL('../docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html', import.meta.url), 'utf8');
const PATH = 'docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html';

function setup() {
  const calls = [];
  const env = { BLOG: {}, BLOG_INGEST_SECRET: SECRET };
  const deps = { processArticle: async (art, opt) => { calls.push({ art, opt }); return { created: calls.length === 1, id: 'abcd', slug: art.slug, status: 'hold', score: 50, issues: [], reasons: ['테스트'] }; } };
  return { env, deps, calls };
}
const req = (body, secret = SECRET, method = 'POST') => new Request('https://dogubox.kr/api/blog/ingest', { method, headers: secret ? { 'x-blog-ingest-secret': secret, 'content-type': 'application/json' } : { 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body) : undefined });

test('비밀값 없거나 틀리면 401, 서버에 비밀값이 없으면 503, GET 405 — 검사 함수도 안 부름', async () => {
  const s = setup();
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }, ''), s.env, s.deps)).status, 401);
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }, 'wrong-secret-0123456789xx'), s.env, s.deps)).status, 401);
  assert.equal((await blogIngest(req({ path: PATH, html: HTML }), { BLOG: {} }, s.deps)).status, 503);
  assert.equal((await blogIngest(req(null, SECRET, 'GET'), s.env, s.deps)).status, 405);
  assert.equal(s.calls.length, 0);
});

test('경로는 docs/blog-drafts/*.html|*.json 만', async () => {
  const s = setup();
  for (const p of ['docs/a.html', 'docs/blog-drafts/../x.html', 'src/blog/blog.js', 'docs/blog-drafts/a.md']) assert.equal((await blogIngest(req({ path: p, html: HTML }), s.env, s.deps)).status, 400, p);
  assert.equal(s.calls.length, 0);
});

test('HTML 초안은 도구박스 글 양식으로 바꿔 같은 검사 함수로 보냄 (검사 건너뛰기 없음)', async () => {
  const s = setup();
  const r = await blogIngest(req({ path: PATH, html: HTML, publish: true }), s.env, s.deps);
  const j = await r.json();
  assert.equal(r.status, 201); assert.equal(j.status, 'hold'); assert.equal(s.calls.length, 1);
  const { art, opt } = s.calls[0];
  assert.equal(opt.publish, true); assert.equal(opt.path, PATH);
  assert.equal(art.slug, 'labor-contract-2027-guide'); assert.equal(art.cat, '서류·민원');
  assert.ok(art.sections.length >= 4, '섹션 ' + art.sections.length);
  assert.ok(art.sections.every((x) => x.h2 && x.p.length));
  assert.ok(art.sections[0].h2.includes('최저임금'), '번호 뗀 소제목');
  assert.ok(art.tools.includes('labor-contract'));
  assert.equal('bodyHtml' in art, false, '본문 HTML 그대로 쓰지 않음');
});

test('JSON 초안(도구박스 글 양식)은 그대로 검사로', async () => {
  const s = setup();
  const draft = { title: '근로계약서 작성법 단계별 정리', desc: '설명', summary: ['a'], sections: [{ h2: '하나', p: ['본문'], steps: [] }], faq: [{ q: 'q', a: 'a' }], sources: [{ name: '고용노동부', url: 'https://www.moel.go.kr/' }], tools: ['labor-contract'] };
  const r = await blogIngest(req({ path: 'docs/blog-drafts/2026-11-29-labor-contract-steps.json', content: JSON.stringify(draft) }), s.env, s.deps);
  assert.equal(r.status, 201);
  assert.equal(s.calls[0].art.slug, 'labor-contract-steps'); assert.equal(s.calls[0].opt.publish, false);
  assert.equal((await blogIngest(req({ path: 'docs/blog-drafts/x-y-z.json', content: '{깨짐' }), s.env, s.deps)).status, 400);
});

test('HTML FAQ(h3 질문)와 공식 링크를 뽑는다', () => {
  const a = htmlToArticle('<title>t 제목입니다</title><body><ul><li>요약1</li></ul><h2>1. 첫 단계</h2><p>본문 <a href="https://www.moel.go.kr/x">고용노동부</a></p><ol><li>하나</li><li>둘</li></ol><h2>자주 묻는 질문</h2><h3>Q. 질문?</h3><p>A. 답입니다.</p><h2>출처</h2><p><a href="https://www.law.go.kr/">법령</a></p></body>');
  assert.deepEqual(a.summary, ['요약1']);
  assert.equal(a.sections.length, 1); assert.equal(a.sections[0].h2, '첫 단계'); assert.deepEqual(a.sections[0].steps, ['하나', '둘']);
  assert.deepEqual(a.faq, [{ q: '질문?', a: '답입니다.' }]);
  assert.deepEqual(a.sources.map((x) => x.url), ['https://www.moel.go.kr/x', 'https://www.law.go.kr/']);
});

test('도우미 함수', () => {
  assert.equal(slugFromPath('docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html'), 'labor-contract-2027-guide');
  assert.equal(slugFromPath('docs/blog-drafts/2026-11-27-a-b-c.json'), 'a-b-c');
  assert.equal(ingestSecretOk('short', 'short'), false);
  assert.equal(ingestSecretOk(SECRET, SECRET), true);
  assert.equal(guessCat('PDF 합치기'), 'PDF·문서');
});
