import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDEXNOW_ENDPOINT, INDEXNOW_NAVER, AI_BOTS, indexnowKey, indexnowKeyInfo, indexnowKeyBody, indexnowDedupe, indexnowDiff,
  indexnowBatches, indexnowPost, indexnowRecord, indexnowShouldSend, indexnowExpandLocales,
  indexnowPlan, indexnowNormalizeState, indexnowRemember,
  sitemapIncludeStatic, sitemapUrlset, sitemapDocument, parseSitemapXml, robotsTxt, xmlEsc, pickLastmod, SITEMAP_THIN_PATHS, BLOG_CANONICAL,
} from '../src/seo/indexnow.mjs';

const KEY = '0123456789abcdef0123456789abcdef';

test('키 파일이 꺼져 있으면 본문이 없다', () => {
  assert.equal(indexnowKey({}), '');
  assert.equal(indexnowKey({INDEXNOW_KEY: ''}), '');
  assert.equal(indexnowKey({INDEXNOW_KEY: 'short'}), '');
  assert.equal(indexnowKeyBody({}, '/' + KEY + '.txt'), null);
  assert.equal(indexnowKeyBody({INDEXNOW_KEY: 'not a key'}, '/' + KEY + '.txt'), null);
});

test('키가 있으면 그 경로에만 키 본문을 준다', () => {
  assert.equal(indexnowKey({INDEXNOW_KEY: '  ' + KEY + '  '}), KEY);
  assert.equal(indexnowKeyBody({INDEXNOW_KEY: KEY}, '/' + KEY + '.txt'), KEY);
  assert.equal(indexnowKeyBody({INDEXNOW_KEY: KEY}, '/other.txt'), null);
  assert.equal(indexnowKeyBody({INDEXNOW_KEY: KEY}, '/admin/'), null);
});

test('같은 주소·물음표·관리 경로는 빼고 한 번만 남긴다', () => {
  const urls = indexnowDedupe([
    'https://dogubox.kr/pdf-merge/',
    'https://dogubox.kr/pdf-merge',
    'https://dogubox.kr/pdf-merge/?demo=1',
    'https://dogubox.kr/ledger/?demo=1',
    'https://dogubox.kr/admin/',
    'https://dogubox.kr/api/kw',
    'https://dogubox.kr/demo/',
    'http://dogubox.kr/pdf-split/',
    'https://dogubox.kr/pdf-merge/#top',
  ]);
  assert.deepEqual(urls, ['https://dogubox.kr/pdf-merge/']);
});

test('lastmod 가 같으면 빼고 새 주소와 바뀐 주소만 고른다', () => {
  const current = [
    {url: 'https://dogubox.kr/a/', lastmod: '2026-01-01'},
    {url: 'https://dogubox.kr/b/', lastmod: '2026-02-02'},
    {url: 'https://dogubox.kr/c/', lastmod: '2026-03-03'},
  ];
  const previous = {'https://dogubox.kr/a/': '2026-01-01', 'https://dogubox.kr/b/': '2026-01-01'};
  assert.deepEqual(indexnowDiff(current, previous), [
    'https://dogubox.kr/b/',
    'https://dogubox.kr/c/',
  ]);
});

test('한 묶음은 1만 개를 넘지 않는다', () => {
  const urls = Array.from({length: 10001}, (_, i) => 'https://dogubox.kr/p' + i + '/');
  const batches = indexnowBatches(urls, 999999);
  assert.equal(batches.length, 2);
  assert.equal(batches[0].length, 10000);
  assert.equal(batches[1].length, 1);
});

test('대시보드 키가 우선이고, 없으면 넘긴 공개 키로 동작한다', () => {
  const fallback = 'abcdef1234567890';
  assert.equal(indexnowKey({}), '');
  assert.equal(indexnowKeyInfo({}).source, '없음');
  assert.equal(indexnowKey({}, fallback), fallback);
  assert.equal(indexnowKeyInfo({}, fallback).source, '기본 공개 키');
  assert.equal(indexnowKey({INDEXNOW_KEY: 'short'}, fallback), fallback);
  assert.equal(indexnowKey({INDEXNOW_KEY: KEY}, fallback), KEY);
  assert.equal(indexnowKeyInfo({INDEXNOW_KEY: KEY}, fallback).source, 'INDEXNOW_KEY');
  assert.equal(indexnowKeyBody({}, '/' + fallback + '.txt', fallback), fallback);
  assert.equal(indexnowKeyBody({INDEXNOW_KEY: KEY}, '/' + KEY + '.txt', fallback), KEY);
});

test('번역 페이지는 사이트맵에서 빠지고 한국어 주소는 남는다', () => {
  assert.equal(sitemapIncludeStatic('/en/', ''), false);
  assert.equal(sitemapIncludeStatic('/en/pdf-merge/', ''), false);
  assert.equal(sitemapIncludeStatic('/ja/pdf-merge/', ''), false);
  assert.equal(sitemapIncludeStatic('/zh-cn/pdf-merge/', ''), false);
  assert.equal(sitemapIncludeStatic('/pdf-merge/', ''), true);
  assert.equal(sitemapIncludeStatic('/', ''), true);
});

test('이미 보낸 주소는 다시 고르지 않고, 네이버는 많이 Bing은 50개만', () => {
  const entries = [
    {url: 'https://dogubox.kr/a/', path: '/a/', lastmod: '2026-01-01'},
    {url: 'https://dogubox.kr/b/', path: '/b/', lastmod: '2026-02-02'},
  ];
  const kept = indexnowPlan(entries, {sent: ['/a/']}, {});
  assert.deepEqual(indexnowNormalizeState({sent: ['/a/']}).eng['네이버'], ['/a/']);
  assert.deepEqual(kept.find(p => p.name === '네이버').urls, ['https://dogubox.kr/b/']);
  const changed = indexnowPlan(entries, {eng: {'네이버': ['/a/']}, lastmod: {'/a/': '2020-01-01'}}, {});
  assert.deepEqual(changed.find(p => p.name === '네이버').urls, [
    'https://dogubox.kr/a/',
    'https://dogubox.kr/b/',
  ]);
  const many = Array.from({length: 60}, (_, i) => ({url: 'https://dogubox.kr/p' + i + '/', path: '/p' + i + '/', lastmod: '2026-01-01'}));
  const plans = indexnowPlan(many, {}, {});
  assert.equal(plans.find(p => p.name === '네이버').urls.length, 60);
  assert.equal(plans.find(p => p.name === '네이버').endpoint, INDEXNOW_NAVER);
  assert.equal(plans.find(p => p.name === 'Bing').urls.length, 50);
  assert.equal(plans.find(p => p.name === '공용').urls.length, 50);
  const remembered = indexnowRemember({sent: ['/a/']}, '네이버', ['https://dogubox.kr/b/'], entries, ['/a/', '/b/'], false);
  assert.deepEqual(remembered.eng['네이버'].sort(), ['/a/', '/b/']);
  assert.equal(remembered.lastmod['/b/'], '2026-02-02');
});

test('키가 없으면 fetch 를 호출하지 않는다', async () => {
  let called = 0;
  const result = await indexnowPost(() => { called++; return Promise.resolve({status: 200, text: async () => ''}); }, {
    host: 'dogubox.kr', key: '', urlList: ['https://dogubox.kr/'],
  });
  assert.equal(called, 0);
  assert.equal(result.skipped, true);
  assert.equal(result.reason, 'off');
});

test('200·202 는 접수로 기록하고 4xx 는 주소를 갱신하지 않는다', async () => {
  const seen = [];
  const fetchOk = async (url, opt) => {
    seen.push(url);
    assert.equal(url, INDEXNOW_ENDPOINT);
    const body = JSON.parse(opt.body);
    assert.equal(body.host, 'dogubox.kr');
    assert.equal(body.keyLocation, 'https://dogubox.kr/' + KEY + '.txt');
    assert.deepEqual(body.urlList, ['https://dogubox.kr/a/']);
    return {status: 202, text: async () => 'ok'};
  };
  const ok = await indexnowPost(fetchOk, {host: 'dogubox.kr', key: KEY, urlList: ['https://dogubox.kr/a/', 'https://dogubox.kr/a/']});
  assert.equal(ok.ok, true);
  assert.equal(ok.status, 202);
  assert.equal(seen.length, 1);
  const naver = await indexnowPost(async (u) => { seen.push(u); return {status: 200, text: async () => ''}; }, {
    host: 'dogubox.kr', key: KEY, urlList: ['https://dogubox.kr/a/'], endpoint: INDEXNOW_NAVER,
  });
  assert.equal(naver.ok, true);
  assert.equal(seen[seen.length - 1], INDEXNOW_NAVER);
  const saved = indexnowRecord({urls: {}}, ['https://dogubox.kr/a/'], {'https://dogubox.kr/a/': '2026-04-01'}, ok, '2026-04-02T00:00:00.000Z');
  assert.equal(saved.urls['https://dogubox.kr/a/'], '2026-04-01');
  assert.equal(saved.status, 202);

  const bad = await indexnowPost(async () => ({status: 403, text: async () => 'no ' + KEY}), {
    host: 'dogubox.kr', key: KEY, urlList: ['https://dogubox.kr/a/'],
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 403);
  assert.equal(bad.body.includes(KEY), false);
  const kept = indexnowRecord(saved, ['https://dogubox.kr/b/'], {'https://dogubox.kr/b/': '2026-05-01'}, bad, '2026-05-01T00:00:00.000Z');
  assert.equal(kept.urls['https://dogubox.kr/b/'], undefined);
  assert.equal(kept.urls['https://dogubox.kr/a/'], '2026-04-01');
});

test('번역 주소가 있으면 같이 넣고 없으면 그 주소만 남긴다', () => {
  const alt = {'/pdf-merge/': [['ko', 'https://dogubox.kr/pdf-merge/'], ['en', 'https://dogubox.kr/en/pdf-merge/']]};
  const urls = indexnowExpandLocales(['https://dogubox.kr/pdf-merge/', 'https://dogubox.kr/blog/hello/'], alt);
  assert.deepEqual(urls, ['https://dogubox.kr/pdf-merge/', 'https://dogubox.kr/en/pdf-merge/', 'https://dogubox.kr/blog/hello/']);
});

test('429 직후에는 간격을 두고, 키가 꺼진 상태와 별개다', () => {
  const now = Date.parse('2026-06-01T00:00:00.000Z');
  const state = {at: '2026-06-01T00:00:00.000Z', status: 429};
  assert.equal(indexnowShouldSend(state, now, {cron: true}), false);
  assert.equal(indexnowShouldSend(state, now + 31 * 60 * 1000, {cron: true}), true);
  assert.equal(indexnowShouldSend(state, now, {force: true}), true);
});

test('사이트맵은 관리·데모·noindex 를 빼고 hreflang 을 이스케이프한다', () => {
  assert.equal(sitemapIncludeStatic('/admin/', '<html>'), false);
  assert.equal(sitemapIncludeStatic('/ledger/?demo=1', ''), false);
  assert.equal(sitemapIncludeStatic('/secret-demo/', ''), false);
  assert.equal(sitemapIncludeStatic('/pdf-merge/', '<meta name="robots" content="noindex">'), false);
  assert.equal(sitemapIncludeStatic('/pdf-merge/', '<html>'), true);
  assert.equal(sitemapIncludeStatic('/contact/', '<html>'), true);
  const xml = sitemapUrlset([{
    loc: 'https://dogubox.kr/a&b/',
    lastmod: '2026-01-02',
    alternates: [['ko', 'https://dogubox.kr/a&b/'], ['en', 'https://dogubox.kr/en/a&b/']],
  }]);
  assert.match(xml, /<loc>https:\/\/dogubox\.kr\/a&amp;b\/<\/loc>/);
  assert.match(xml, /hreflang="en"/);
  assert.equal(xml.includes('<'), true);
  assert.equal(xmlEsc('<tag>'), '&lt;tag&gt;');
  const big = sitemapDocument('https://dogubox.kr', [{loc: 'https://dogubox.kr/a/', lastmod: '2026-01-01'}]);
  assert.equal(big.index, false);
  assert.match(big.xml, /<urlset /);
  const parsed = parseSitemapXml(xml);
  assert.equal(parsed[0].url, 'https://dogubox.kr/a&b/');
  assert.equal(parsed[0].lastmod, '2026-01-02');
  assert.equal(pickLastmod('2026-01-01', '2026-03-03', '2020-01-01'), '2026-01-01');
  assert.equal(pickLastmod('', '2026-03-03', '2020-01-01'), '2026-03-03');
  assert.equal(pickLastmod('', '', ''), '');
  assert.equal(pickLastmod('2026-08-01', '2026-03-03', ''), '2026-08-01');
});

test('robots.txt 는 AI 봇을 허용하고 관리·API 를 막으며 사이트맵을 가리킨다', () => {
  const txt = robotsTxt('https://dogubox.kr');
  assert.match(txt, /User-agent: \*/);
  assert.match(txt, /Allow: \//);
  assert.match(txt, /Disallow: \/admin\//);
  assert.match(txt, /Disallow: \/api\//);
  assert.match(txt, /Disallow: \/auth\//);
  assert.match(txt, /Sitemap: https:\/\/dogubox\.kr\/sitemap\.xml/);
  for (const bot of AI_BOTS) assert.match(txt, new RegExp('User-agent: ' + bot));
  assert.match(txt, /DaumWebMasterTool:/);
});

test('얇은 ERP 위성 페이지는 사이트맵에서 빠지고 중복 블로그는 대표 글을 가리킨다', () => {
  for (const path of SITEMAP_THIN_PATHS) assert.equal(sitemapIncludeStatic(path, '<html>'), false);
  assert.equal(sitemapIncludeStatic('/severance-pay/', '<html>'), true);
  assert.equal(Object.keys(BLOG_CANONICAL).length, 3);
  for (const [from, to] of Object.entries(BLOG_CANONICAL)) {
    assert.match(from, /^\/blog\/[a-z0-9-]+\/$/);
    assert.match(to, /^\/blog\/[a-z0-9-]+\/$/);
    assert.notEqual(from, to);
  }
});
