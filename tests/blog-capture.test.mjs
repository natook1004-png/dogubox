import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bParseCaptureTargets, bPiiHit, bRunSteps, bCapture, bCaptureHold, bCountsMatch,
  bShotFig, bCapEsc, BLOG_LOGIN_NOTE, bBodyNumberCount, B_PRIVACY_CSS_TEST, bCdpSession
} from '../src/blog/capture.mjs';

const HOSTS = ['gov.kr', 'go.kr', 'nhis.or.kr'];

function targets() {
  return bParseCaptureTargets([
    {url: 'https://www.gov.kr/portal/main', site: '정부24', click: '민원서비스', expect: '발급', highlight: '민원서비스', desc: '정부24 첫 화면'},
    {url: 'https://www.gov.kr/portal/main', site: '정부24', click: '주민등록등본', expect: '신청', highlight: '주민등록등본', desc: '등본 메뉴', verb: '선택'},
    {url: 'https://evil.example/', click: '해킹', expect: '다음', desc: '버림'},
    {url: 'https://www.gov.kr/login', click: '로그인', expect: '비밀번호', desc: '로그인 화면'}
  ], HOSTS);
}

test('capture_targets 파싱은 공식 공개 주소만 남긴다', () => {
  const t = targets();
  assert.equal(t.length, 2);
  assert.equal(t[0].site, '정부24');
  assert.equal(t[0].n, 1);
  assert.equal(t[1].verb, '선택');
  assert.equal(bParseCaptureTargets([{url: 'https://youtu.be/abc', click: '재생', expect: '영상', desc: '유튜브'}], HOSTS).length, 0);
});

test('개인정보 패턴이 있으면 그 화면을 버린다', async () => {
  assert.equal(bPiiHit('주민 900101-1234567 표시'), true);
  assert.equal(bPiiHit('전화 010-1234-5678'), true);
  assert.equal(bPiiHit('메일 user@example.com'), true);
  assert.equal(bPiiHit('주민등록등본 발급 안내'), false);
  const list = targets();
  const session = mock([
    {url: list[0].url, text: '민원서비스 안내', highlight: true},
    {url: list[0].url, text: '연락처 user@example.com 발급', highlight: true}
  ]);
  const run = await bRunSteps(session, list, HOSTS);
  assert.equal(run.mismatch, false);
  assert.equal(run.shots.length, 1);
  assert.equal(run.shots[0].n, 1);
  assert.equal(run.reached.length, 2);
  assert.equal(bCaptureHold(run.reached.length, run.shots.length, bBodyNumberCount(run.reached.map(t => '①②③'[t.n - 1]).join(''))), true);
});

test('다음 화면이 다르면 캡처를 전부 버린다', async () => {
  const list = targets();
  const session = mock([
    {url: list[0].url, text: '민원서비스', highlight: true},
    {url: list[0].url, text: '다른 화면', highlight: true}
  ]);
  const run = await bRunSteps(session, list, HOSTS);
  assert.equal(run.mismatch, true);
  assert.equal(run.shots.length, 0);
  assert.equal(session.opens, 1);
});

test('단계 수와 사진 수와 본문 번호가 다르면 자동 공개를 보류한다', () => {
  assert.equal(bCountsMatch(3, 3, 3), true);
  assert.equal(bCaptureHold(3, 2, 3), true);
  assert.equal(bCaptureHold(0, 0, 0), false);
});

test('바인딩이 없으면 기존 방식으로 돌아간다', async () => {
  const art = {slug: 'vat-guide', captures: targets()};
  const off = await bCapture({BLOG_CAPTURE: '0', BROWSER: {}, BLOG_IMAGES: {}, BLOG_IMAGES_PUBLIC: 'https://img.example'}, art, {hosts: HOSTS});
  assert.equal(off.fallback, true);
  assert.equal(off.shots.length, 0);
  const missing = await bCapture({BLOG_CAPTURE: '1'}, art, {hosts: HOSTS});
  assert.equal(missing.note.includes('바인딩'), true);
  assert.equal(missing.shots.length, 0);
});

test('성공한 캡처는 한 세션에서 저장하고 글자를 이스케이프한다', async () => {
  const list = targets().slice(0, 1);
  const puts = [];
  const session = mock([{url: list[0].url, text: '민원서비스 안내', highlight: false}]);
  const env = {
    BLOG_CAPTURE: '1',
    BROWSER: {launchSession: async () => session},
    BLOG_IMAGES: {async put(k, v) { puts.push(k); }},
    BLOG_IMAGES_PUBLIC: 'https://img.example'
  };
  const cap = await bCapture(env, {slug: 'gov-guide', captures: list}, {hosts: HOSTS, session});
  assert.equal(cap.ok, true);
  assert.equal(puts[0], 'blog/gov-guide/step-1.webp');
  assert.equal(cap.shots[0].caption, '출처: 정부24 화면 캡쳐(개인정보 가림)');
  assert.equal(session.opens, 1);
  const html = bShotFig({src: 'https://img.example/a.webp', alt: '<script>', caption: '출처: <정부24>'}, bCapEsc);
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('&lt;script&gt;'), true);
  assert.equal(html.includes('&lt;정부24&gt;'), true);
  assert.equal(bCapEsc('"&'), '&quot;&amp;');
  assert.equal(B_PRIVACY_CSS_TEST.includes('blur(8px)'), true);
});

test('로그인 화면이면 그 문장만 남긴다', async () => {
  const list = targets();
  const session = mock([
    {url: list[0].url, text: '민원서비스', highlight: true},
    {url: 'https://www.gov.kr/login', text: '로그인이 필요', login: true}
  ]);
  const run = await bRunSteps(session, list, HOSTS);
  assert.equal(run.mismatch, false);
  assert.equal(run.shots.length, 1);
  assert.equal(run.loginNote, BLOG_LOGIN_NOTE);
});

test('브라우저 세션은 가로 1200으로 첫 주소만 연다', async () => {
  const sent = [];
  const ws = {
    accept() {},
    addEventListener(type, fn) { if (type === 'message') this._fn = fn; },
    send(data) {
      const msg = JSON.parse(data);
      sent.push(msg);
      let result = {};
      if (msg.method === 'Target.createTarget') result = {targetId: 't'};
      else if (msg.method === 'Target.attachToTarget') result = {sessionId: 'p'};
      else if (msg.method === 'Page.captureScreenshot') result = {data: btoa('x')};
      else if (msg.method === 'Runtime.evaluate') result = {result: {value: String(msg.params.expression).includes('location.href') ? 'https://www.gov.kr/' : false}};
      queueMicrotask(() => this._fn && this._fn({data: JSON.stringify({id: msg.id, result})}));
      if (msg.method === 'Page.navigate') queueMicrotask(() => this._fn && this._fn({data: JSON.stringify({method: 'Page.loadEventFired', params: {}})}));
    },
    close() {}
  };
  const binding = {
    async fetch(url, opt) {
      if (opt && opt.method === 'POST') return {ok: true, async text() { return '{"sessionId":"s1"}'; }};
      return {ok: true, webSocket: ws, async text() { return ''; }};
    }
  };
  const session = await bCdpSession(binding);
  await session.open('https://www.gov.kr/');
  const width = sent.find(m => m.method === 'Emulation.setDeviceMetricsOverride');
  assert.equal(width.params.width, 1200);
  assert.equal(sent.filter(m => m.method === 'Page.navigate').length, 1);
  await session.close();
});

function mock(pages) {
  let i = 0;
  const session = {
    opens: 0,
    lastPrep: {highlighted: true},
    async open() { this.opens++; i = 0; },
    async text() { return pages[i].text || ''; },
    async loginWall() { return !!pages[i].login; },
    async prepareShot() { this.lastPrep = {highlighted: pages[i].highlight !== false}; return this.lastPrep; },
    async shot() { return new Uint8Array([1, 2, 3]); },
    async click() {
      if (!pages[i + 1]) return false;
      i++;
      return true;
    },
    async url() { return pages[i].url || ''; },
    async close() {}
  };
  return session;
}

// 2026-11-13: R2 없을 때 KV 저장, test 모드는 관리 화면(manual)만
test('R2 없으면 KV(BLOG)에 저장하고 /blog/img/cs… 주소를 쓴다', async () => {
  const mod = await import('../src/blog/capture.mjs');
  const kv = new Map();
  const BLOG = {put: async (k, v, o) => { kv.set(k, {v, o}); }, get: async (k) => kv.has(k) ? kv.get(k).v : null};
  assert.equal(mod.bCaptureStore({BLOG}), 'kv');
  assert.equal(mod.bCaptureStore({BLOG, BLOG_IMAGES: {}, BLOG_IMAGES_PUBLIC: 'https://img.example'}), 'r2');
  assert.equal(mod.bCaptureStore({}), '');
  const name = await mod.bShotName('gov-guide', 2);
  assert.match(name, /^cs[a-f0-9]{16}2$/);
  assert.equal(name, await mod.bShotName('gov-guide', 2));
  assert.ok(mod.bCaptureGate({BLOG_CAPTURE: '1', BROWSER: {}, BLOG}) === null);
  assert.equal(mod.bCaptureGate({BLOG_CAPTURE: 'test', BROWSER: {}, BLOG}).note, '캡처 꺼짐');
  assert.ok(mod.bCaptureGate({BLOG_CAPTURE: 'test', BROWSER: {}, BLOG}, {manual: true}) === null);
  assert.equal(mod.bCaptureGate({BLOG_CAPTURE: '1', BLOG}).fallback, true);
});

test('R2 없이 KV로 한 세션 캡처를 저장한다', async () => {
  const list = targets().slice(0, 1);
  const kv = new Map();
  const session = mock([{url: list[0].url, text: '민원서비스 안내', highlight: false}]);
  const env = {
    BLOG_CAPTURE: '1',
    BROWSER: {launchSession: async () => session},
    BLOG: {async put(k, v, o) { kv.set(k, o); }}
  };
  const cap = await bCapture(env, {slug: 'gov-guide', captures: list}, {hosts: HOSTS, session});
  assert.equal(cap.ok, true);
  assert.match(cap.shots[0].src, /^\/blog\/img\/cs[a-f0-9]{16}1\.webp$/);
  assert.equal(kv.size, 1);
  assert.equal([...kv.values()][0].metadata.ct, 'image/webp');
});
