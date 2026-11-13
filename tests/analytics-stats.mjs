import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 HOSTS, windows, buildQuery, normalize, asCount, normalizePath, normalizeReferrer,
 createAnalyticsReader, withinSample, kstStamp
} from '../src/admin/dogubox-analytics.js';
import {toolMetrics, eventSql, normalizeEvents, attachFunnel, TOOLS} from '../src/admin/dogubox-funnel.js';
import {
 decideAnalyticsOptOut, applyAnalyticsOptOut, protectHtml, stripAnalyticsBeacon,
 optOutButtonLabel, ipExcluded, readCookie, OPT_OUT_COOKIE
} from '../src/admin/analytics-optout.js';

const NOW = new Date('2026-11-10T02:00:00.000Z');
const TOKEN = 'test-token-value';

function row(visits, pageViews, sampleInterval = 1, dimensions) {
 const out = {count: pageViews, sum: {visits}, avg: {sampleInterval}};
 if (dimensions) out.dimensions = dimensions;
 return out;
}
function payload(now, spec = {}) {
 const w = windows(now);
 const account = {
  week: [row(spec.week?.visits ?? 0, spec.week?.pageViews ?? 0, spec.week?.sampleInterval ?? 1)],
  month: [row(spec.month?.visits ?? 0, spec.month?.pageViews ?? 0, spec.month?.sampleInterval ?? 1)],
  pages: spec.pages || [],
  referrers: spec.referrers || [],
  countries: spec.countries || [],
  devices: spec.devices || [],
  tools_today: spec.tools?.today || [],
  tools_week: spec.tools?.week || [],
  tools_month: spec.tools?.month || []
 };
 w.days.forEach((day, i) => {
  const chosen = spec.byDate?.[day.date] ?? spec.days?.[i] ?? {visits: 0, pageViews: 0};
  account['day_' + i] = chosen.empty ? [] : [row(chosen.visits, chosen.pageViews, chosen.sampleInterval ?? 1)];
 });
 return {data: {viewer: {accounts: [account]}}};
}

test('KST day boundaries and 30 aligned buckets', () => {
 const w = windows(NOW);
 assert.equal(w.today.start, '2026-11-09T15:00:00.000Z');
 assert.equal(w.today.end, NOW.toISOString());
 assert.equal(kstStamp(w.today.start), '2026-11-10 00:00');
 assert.equal(w.yesterday.start, '2026-11-08T15:00:00.000Z');
 assert.equal(w.yesterday.end, '2026-11-09T15:00:00.000Z');
 assert.equal(w.days[0].date, '2026-10-12');
 assert.equal(w.days[28].date, '2026-11-09');
 assert.equal(w.days[29].date, '2026-11-10');
 assert.equal(w.days.length, 30);
 assert.equal(w.month.start, w.days[0].start);
 assert.equal(w.week.start, w.days[23].start);
 assert.equal(w.today.start, w.days[29].start);
 assert.equal(w.today.end, w.days[29].end);
 assert.equal(w.yesterday.start, w.days[28].start);
 assert.equal(w.yesterday.end, w.days[28].end);
 for (let i = 1; i < 30; i++) {
  assert.equal(Date.parse(w.days[i].start) - Date.parse(w.days[i - 1].start), 86400000);
  assert.equal(w.days[i - 1].end, w.days[i].start);
 }
 const midnight = windows(new Date('2026-11-09T15:00:00.000Z'));
 assert.equal(midnight.days[29].date, '2026-11-10');
 assert.equal(midnight.today.start, '2026-11-09T15:00:00.000Z');
 const before = windows(new Date('2026-11-09T14:59:59.000Z'));
 assert.equal(before.days[29].date, '2026-11-09');
 assert.equal(before.today.start, '2026-11-08T15:00:00.000Z');
});

test('daily query uses KST day buckets and does not sum hourly visits', () => {
 const q = buildQuery('eea7d1053f4b9e486bf0502dbe8e7c03', windows(NOW));
 assert.equal(q.includes('datetimeHour'), false);
 assert.equal(q.includes('sum{visits}'), true);
 assert.equal(q.includes('avg{sampleInterval}'), true);
 for (const host of HOSTS) assert.equal(q.includes(host), true);
 assert.equal(q.includes('bot:0'), true);
 assert.equal(q.includes('siteTag:"eab2f0e77f0448cf94927f014f37886f"'), true);
 const w = windows(NOW);
 assert.equal(q.includes(`day_0:rumPageloadEventsAdaptiveGroups`), true);
 assert.equal(q.includes(JSON.stringify(w.days[0].start)), true);
 assert.equal(q.includes(JSON.stringify(w.days[29].end)), true);
 assert.equal(q.includes('day_30:'), false);
 const body = payload(NOW, {
  byDate: {'2026-11-10': {visits: 4, pageViews: 10}},
  week: {visits: 4, pageViews: 10},
  month: {visits: 4, pageViews: 10}
 });
 const result = normalize(body, NOW);
 const today = result.daily.find(d => d.date === '2026-11-10');
 assert.equal(today.visits, 4);
 assert.equal(today.pageViews, 10);
 assert.equal(result.summary.today.visits, 4);
 assert.equal(result.summary.today.pageViews, 10);
 assert.equal(result.daily.filter(d => d.date !== '2026-11-10').every(d => d.visits === 0 && d.pageViews === 0), true);
});

test('empty days are 0 and stay on the chart; a missing bucket is an error', () => {
 const body = payload(NOW, {days: Array.from({length: 30}, () => ({empty: true})), week: {visits: 0, pageViews: 0}, month: {visits: 0, pageViews: 0}});
 const result = normalize(body, NOW);
 assert.equal(result.status, 'OBSERVED');
 assert.equal(result.daily.length, 30);
 assert.deepEqual(result.daily.map(d => d.date).slice(0, 2), ['2026-10-12', '2026-10-13']);
 assert.equal(result.daily.every(d => d.visits === 0 && d.pageViews === 0), true);
 assert.match(result.selfCheck.zeroNote, /모든 숫자가 0/);
 delete body.data.viewer.accounts[0].day_3;
 assert.throws(() => normalize(body, NOW), /INVALID_RESPONSE/);
});

test('pageviews add up and visits are not rebuilt by summing hours', () => {
 const days = {};
 let pv = 0;
 for (const day of windows(NOW).days) {
  days[day.date] = {visits: 3, pageViews: 5};
  pv += 5;
 }
 const result = normalize(payload(NOW, {byDate: days, week: {visits: 20, pageViews: 35}, month: {visits: 80, pageViews: pv}}), NOW);
 assert.equal(result.daily.reduce((s, d) => s + d.pageViews, 0), pv);
 assert.equal(result.summary.month.pageViews, pv);
 assert.equal(result.selfCheck.month.pageViews.ok, true);
 assert.equal(result.selfCheck.month.ok, true);
 assert.equal(result.daily.reduce((s, d) => s + d.visits, 0), 90);
 assert.equal(result.summary.month.visits, 80);
 assert.match(result.selfCheck.month.text, /✅/);
 assert.match(result.selfCheck.month.text, /자정/);
 assert.equal(result.selfCheck.week.pageViews.dailySum, 35);
 assert.equal(result.selfCheck.week.ok, true);
 assert.match(result.selfCheck.week.text, /✅/);
 assert.equal(result.selfCheck.sampling.occurred, false);
 assert.equal(result.summary.yesterday.date, undefined);
 assert.equal(result.summary.yesterday.visits, 3);
 assert.equal(result.summary.yesterday.pageViews, 5);
});

test('self-check warns when pageviews or visits do not add up', () => {
 const mismatch = normalize(payload(NOW, {week: {visits: 10, pageViews: 70}, month: {visits: 10, pageViews: 10}}), NOW);
 assert.equal(mismatch.selfCheck.week.ok, false);
 assert.match(mismatch.selfCheck.week.text, /⚠️/);
 assert.match(mismatch.selfCheck.week.text, /페이지뷰가 맞지 않습니다/);
 const under = normalize(payload(NOW, {
  byDate: Object.fromEntries(windows(NOW).days.slice(-7).map(d => [d.date, {visits: 1, pageViews: 2}])),
  week: {visits: 20, pageViews: 14},
  month: {visits: 20, pageViews: 14}
 }), NOW);
 assert.equal(under.selfCheck.week.visits.under, true);
 assert.match(under.selfCheck.week.text, /방문이 맞지 않습니다/);
});

test('sampling is reported and not applied twice', () => {
 assert.equal(withinSample(100, 108, true, 10), true);
 assert.equal(withinSample(100, 200, true, 10), false);
 assert.equal(withinSample(10, 11, false, 1), false);
 const days = {};
 for (const day of windows(NOW).days) days[day.date] = {visits: 10, pageViews: 10, sampleInterval: 10};
 const result = normalize(payload(NOW, {byDate: days, week: {visits: 70, pageViews: 74, sampleInterval: 10}, month: {visits: 300, pageViews: 300, sampleInterval: 10}}), NOW);
 assert.equal(result.selfCheck.sampling.occurred, true);
 assert.equal(result.selfCheck.sampling.maxInterval, 10);
 assert.match(result.selfCheck.sampling.text, /다시 곱하지 않았습니다/);
 assert.equal(result.summary.month.pageViews, 300);
 assert.equal(result.daily[0].pageViews, 10);
 assert.equal(asCount('12'), 12);
 assert.equal(asCount(10.0000001), 10);
 assert.throws(() => asCount(10.2), /INVALID_RESPONSE/);
 assert.throws(() => asCount(-1), /INVALID_RESPONSE/);
});

test('paths and referrers merge slash, query, hash, www, and apex', () => {
 assert.equal(normalizePath('/ledger/?q=1#x'), '/ledger');
 assert.equal(normalizePath('/ledger/'), '/ledger');
 assert.equal(normalizePath('/'), '/');
 assert.equal(normalizeReferrer('www.google.com'), 'google.com');
 assert.equal(normalizeReferrer('Google.com'), 'google.com');
 assert.equal(normalizeReferrer('www.dogubox.kr'), '도구박스 내부');
 assert.equal(normalizeReferrer('xn--2e0b83jnsenyc.kr'), '도구박스 내부');
 assert.equal(normalizeReferrer(''), '직접 방문 / 출처 없음');
 const pages = [
  row(2, 3, 1, {requestPath: '/ledger/'}),
  row(2, 4, 1, {requestPath: '/ledger?q=1#top'}),
  row(1, 1, 1, {requestPath: '/quote'})
 ];
 const referrers = [
  row(4, 4, 1, {refererHost: 'www.google.com'}),
  row(3, 3, 1, {refererHost: 'google.com'}),
  row(2, 2, 1, {refererHost: 'www.dogubox.kr'}),
  row(1, 1, 1, {refererHost: 'dogubox.kr'})
 ];
 const result = normalize(payload(NOW, {pages, referrers, week: {visits: 0, pageViews: 0}, month: {visits: 0, pageViews: 0}}), NOW);
 const ledger = result.pages.find(p => p.label === '/ledger');
 assert.equal(ledger.pageViews, 7);
 assert.equal(ledger.visits, 4);
 assert.equal(result.pages.some(p => p.label === '/ledger/'), false);
 const google = result.referrers.find(p => p.label === 'google.com');
 assert.equal(google.visits, 7);
 const internal = result.referrers.find(p => p.label === '도구박스 내부');
 assert.equal(internal.visits, 3);
});

test('graphql errors, auth, rate limit, and missing token do not become zeros', async () => {
 const calls = [];
 const fetchImpl = async (url, opts) => {
  calls.push(JSON.parse(opts.body).query);
  return new Response(JSON.stringify({errors: [{message: 'token ' + TOKEN + ' expired'}]}), {status: 200});
 };
 const read = createAnalyticsReader({fetchImpl, now: () => NOW, store: new Map()});
 const err = await read({CF_ANALYTICS_TOKEN: TOKEN});
 assert.equal(err.status, 'AUTH_REQUIRED');
 assert.equal(err.summary.today, undefined);
 assert.equal(err.daily.length, 0);
 assert.equal(err.selfCheck.ok, false);
 assert.match(err.selfCheck.graphqlErrors.join(' '), /만료|expired|\*\*\*/);
 assert.equal(JSON.stringify(err).includes(TOKEN), false);
 assert.match(err.selfCheck.week.text, /0으로 채우지 않았습니다/);
 const limited = await createAnalyticsReader({
  fetchImpl: async () => new Response('no', {status: 429}),
  now: () => NOW, store: new Map()
 })({CF_ANALYTICS_TOKEN: TOKEN});
 assert.equal(limited.status, 'RATE_LIMITED');
 assert.match(limited.selfCheck.graphqlErrors.join(' '), /429/);
 const missing = await createAnalyticsReader({fetchImpl: async () => { throw new Error('should not fetch'); }, now: () => NOW, store: new Map()})({});
 assert.equal(missing.status, 'NOT_CONFIGURED');
 assert.equal(calls.length, 1);
 assert.equal(calls[0].includes('datetimeHour'), false);
});

test('successful reads are cached and failures are not', async () => {
 let n = 0;
 const good = payload(NOW, {week: {visits: 1, pageViews: 1}, month: {visits: 1, pageViews: 1}, byDate: {'2026-11-10': {visits: 1, pageViews: 1}}});
 const fetchImpl = async () => {
  n++;
  if (n === 1) return new Response('down', {status: 503});
  return new Response(JSON.stringify(good));
 };
 const read = createAnalyticsReader({fetchImpl, now: () => NOW, store: new Map()});
 const env = {CF_ANALYTICS_TOKEN: TOKEN};
 assert.equal((await read(env)).status, 'PROVIDER_ERROR');
 const ok = await read(env);
 assert.equal(ok.status, 'OBSERVED');
 assert.equal(ok.summary.today.visits, 1);
 await read(env);
 assert.equal(n, 2);
});

test('a bad top-pages block does not erase visit totals', () => {
 const body = payload(NOW, {week: {visits: 5, pageViews: 9}, month: {visits: 5, pageViews: 9}, byDate: {'2026-11-10': {visits: 5, pageViews: 9}}});
 body.data.viewer.accounts[0].pages = [{count: 1}];
 const result = normalize(body, NOW);
 assert.equal(result.summary.today.visits, 5);
 assert.deepEqual(result.pages, []);
 assert.match(result.selfCheck.issues.join(' '), /상위 페이지/);
});

test('tool metrics normalize paths and do not throw the visit totals away', () => {
 const merged = toolMetrics([
  {count: 2, dimensions: {requestPath: '/dojang/'}},
  {count: 3, dimensions: {requestPath: '/dojang?x=1'}}
 ]);
 assert.equal(merged.value, 5);
 assert.equal(merged.tools.dojang, 5);
 const skipped = toolMetrics([{count: 4, dimensions: {requestPath: '/not-a-tool'}}]);
 assert.equal(skipped.status, 'UNMEASURED');
 assert.equal(skipped.value, null);
 const capped = toolMetrics(Array.from({length: 100}, () => ({count: 1, dimensions: {requestPath: '/dojang'}})));
 assert.equal(capped.status, 'UNMEASURED');
 const body = payload(NOW, {week: {visits: 2, pageViews: 2}, month: {visits: 2, pageViews: 2}});
 body.data.viewer.accounts[0].tools_today = capped && Array.from({length: 100}, () => ({count: 1, dimensions: {requestPath: '/dojang'}}));
 const result = normalize(body, NOW);
 assert.equal(result.summary.today.pageViews, 0);
 assert.equal(result.toolViews.today.status, 'UNMEASURED');
});

test('funnel SQL stays inside the KST window and ignores ledger events', () => {
 const w = windows(NOW);
 const sql = eventSql(w.today);
 assert.match(sql, /blob1 IN \('dojang'/);
 assert.match(sql, /2026-11-09 15:00:00/);
 assert.equal(sql.includes("'ledger'"), false);
 const onlyLedger = normalizeEvents({data: [{tool: 'ledger', ev: 'demo', n: 9}]});
 assert.equal(onlyLedger.status, 'UNMEASURED');
 assert.equal(onlyLedger.totals.select, null);
 const mixed = normalizeEvents({data: [
  {tool: 'ledger', ev: 'demo', n: 9},
  {tool: 'dojang', ev: 'start', n: '4'}
 ]});
 assert.equal(mixed.status, 'OBSERVED');
 assert.equal(mixed.totals.start, 4);
 assert.equal(mixed.tools.dojang.start, 4);
 assert.equal(TOOLS.length > 10, true);
});

test('opt-out cookie, IP list, and query param leave normal visitors alone', async () => {
 assert.equal(decideAnalyticsOptOut({cookieHeader: 'a=1'}).suppress, false);
 assert.equal(decideAnalyticsOptOut({cookieHeader: 'a=1; dg_noanalytics=1; b=2'}).suppress, true);
 assert.equal(decideAnalyticsOptOut({cookieHeader: 'not_dg_noanalytics=1'}).suppress, false);
 assert.equal(readCookie('dg_noanalytics=1', OPT_OUT_COOKIE), '1');
 assert.equal(ipExcluded('203.0.113.10', ' 198.51.100.2, 203.0.113.10 '), true);
 assert.equal(ipExcluded('203.0.113.100', '203.0.113.10'), false);
 assert.equal(ipExcluded('203.0.113.10', ''), false);
 const param = decideAnalyticsOptOut({search: new URLSearchParams('noanalytics=1')});
 assert.equal(param.suppress, true);
 assert.match(param.setCookie, /dg_noanalytics=1/);
 assert.match(param.setCookie, /Secure/);
 assert.match(param.setCookie, /HttpOnly/);
 assert.match(param.setCookie, /SameSite=Lax/);
 assert.match(param.setCookie, /Path=\//);
 assert.equal(decideAnalyticsOptOut({search: new URLSearchParams('noanalytics=0')}).setCookie, null);
 assert.equal(optOutButtonLabel('dg_noanalytics=1'), '다시 포함');
 assert.equal(optOutButtonLabel(''), '이 브라우저 방문 집계에서 제외');
 const html = '<!doctype html><html><head><title>t</title></head><body><script src="/assets/app.js"></script><script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token":"x"}\'></script></body></html>';
 const clean = await applyAnalyticsOptOut(new Request('https://dogubox.kr/'), {}, new Response(html, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60'}}));
 assert.equal(clean.headers.get('cache-control'), 'public, max-age=60');
 assert.equal(clean.headers.get('content-security-policy'), null);
 assert.equal(clean.headers.get('x-dogubox-analytics'), null);
 const cleanBody = await clean.text();
 assert.equal(cleanBody.includes('cloudflareinsights'), true);
 assert.equal(cleanBody.includes('data-dg-noanalytics'), false);
 const opted = await applyAnalyticsOptOut(new Request('https://dogubox.kr/', {headers: {cookie: 'dg_noanalytics=1'}}), {}, new Response(html, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60'}}));
 assert.match(opted.headers.get('cache-control'), /no-transform/);
 assert.match(opted.headers.get('cache-control'), /private/);
 assert.equal(opted.headers.get('content-security-policy'), null);
 assert.equal(opted.headers.get('x-dogubox-analytics'), 'off');
 const optedBody = await opted.text();
 assert.equal(optedBody.includes('static.cloudflareinsights.com'), false);
 assert.equal(optedBody.includes('/assets/app.js'), true);
 assert.equal(optedBody.includes('data-dg-noanalytics'), true);
 const first = await applyAnalyticsOptOut(new Request('https://dogubox.kr/?noanalytics=1'), {}, new Response(html, {headers: {'content-type': 'text/html; charset=utf-8'}}));
 assert.match(first.headers.get('set-cookie'), /dg_noanalytics=1/);
 assert.equal(first.headers.get('clear-site-data'), '"cache"');
 const byIp = await applyAnalyticsOptOut(new Request('https://dogubox.kr/', {headers: {'cf-connecting-ip': '203.0.113.10'}}), {ANALYTICS_EXCLUDE_IPS: '203.0.113.10'}, new Response('{"ok":true}', {headers: {'content-type': 'application/json'}}));
 assert.equal(await byIp.text(), '{"ok":true}');
 assert.equal(byIp.headers.get('cache-control'), null);
 assert.equal(stripAnalyticsBeacon(html).includes('beacon.min.js'), false);
 assert.equal(protectHtml(protectHtml(html)).match(/<script data-dg-noanalytics>/g).length, 1);
});

test('admin and event gate keep the opt-out wiring', () => {
 const admin = readFileSync(new URL('../src/admin/admin.js', import.meta.url), 'utf8');
 const ev = readFileSync(new URL('../src/ev.js', import.meta.url), 'utf8');
 const ui = readFileSync(new URL('../src/admin/ui-analytics.js', import.meta.url), 'utf8');
 assert.match(admin, /optOutButtonLabel/);
 assert.match(admin, /\/admin\/analytics-optout/);
 assert.match(admin, /admEsc\(/);
 const optout = readFileSync(new URL('../src/admin/analytics-optout.js', import.meta.url), 'utf8');
 assert.match(optout, /이 브라우저 방문 집계에서 제외/);
 assert.match(optout, /다시 포함/);
 assert.match(ev, /decideAnalyticsOptOut/);
 assert.match(ui, /숫자 검증/);
 assert.match(ui, /방문 횟수는 고유 방문자 수가 아닙니다/);
 assert.match(ui, /esc\(s\.sourceText\)/);
 assert.match(ui, /esc\(s\.week&&s\.week\.text\)/);
});

test('attachFunnel keeps a result when event reads are off', async () => {
 const result = normalize(payload(NOW, {week: {visits: 2, pageViews: 3}, month: {visits: 2, pageViews: 3}}), NOW);
 const out = await attachFunnel(result, {}, {fetchImpl: async () => { throw new Error('no'); }});
 assert.equal(out.summary.week.pageViews, 3);
 assert.equal(out.funnel.stages.find(s => s.id === 'visits').values.week.value, 2);
 assert.match(out.funnel.notes.join(' '), /QA/);
});
