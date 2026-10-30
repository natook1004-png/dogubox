// ---- realtime: 블로그 키워드 분석 API (/api/kw) ----
// NAVER API HUB(검색 블로그, 데이터랩 검색어 트렌드)와 네이버 검색광고 API(키워드도구)만 사용. 화면 수집(스크래핑) 없음. 쇼핑 검색 API는 2026-07-31 종료되어 쓰지 않음.
// 저장: D1·KV 없음. Cloudflare 캐시(caches.default)에 12시간만 보관. 검색어를 로그로 남기지 않음.
// 키: env.NAVER_CLIENT_ID / env.NAVER_CLIENT_SECRET (Worker 비밀값, 운영자가 직접 등록). 값은 응답·로그에 넣지 않음.
const KW_TTL = 43200;            // 12시간 캐시
const KW_MAX_LEN = 30;
const KW_MAX_COMPARE = 3;        // 비교 키워드 최대 3개 (+기준 1개 = 데이터랩 5그룹 한도 안)
const KW_RL = new Map();         // 인스턴스별 간이 제한: IP당 1분 20회
function kwJson(obj, status, extra) {
  return new Response(JSON.stringify(obj), {status: status || 200, headers: Object.assign({
    'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff',
    'cache-control': 'no-store', 'referrer-policy': 'strict-origin-when-cross-origin'}, extra || {})});
}
function kwClean(s) {
  s = String(s || '').replace(/[\u0000-\u001f\u007f<>"`\\]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > KW_MAX_LEN ? '' : s;
}
function kwStrip(s) { return String(s || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'"); }
function kwDate(d) { return d.toISOString().slice(0, 10); }
function kwLimited(ip) {
  const now = Date.now(), w = KW_RL.get(ip) || [];
  const r = w.filter(t => now - t < 60000); r.push(now); KW_RL.set(ip, r);
  if (KW_RL.size > 5000) KW_RL.clear();
  return r.length > 20;
}
async function kwNaver(env, path, init) {
  // 2026-07-31부터 네이버 개발자센터 신규 키 발급 중단 → NAVER API HUB(네이버클라우드) 호스트·헤더 사용
  const res = await fetch('https://naverapihub.apigw.ntruss.com' + path, Object.assign({}, init, {headers: Object.assign({
    'X-NCP-APIGW-API-KEY-ID': env.NAVER_CLIENT_ID, 'X-NCP-APIGW-API-KEY': env.NAVER_CLIENT_SECRET}, (init && init.headers) || {})}));
  if (!res.ok) { const e = new Error('HTTP_' + res.status); e.status = res.status; throw e; }
  return res.json();
}
function kwPart(p) { return p.status === 'fulfilled' ? {state: 'MEASURED', ...p.value} : {state: 'UNMEASURED', reason: (p.reason && p.reason.message) || 'ERROR'}; }
function kwTrendSummary(data) {
  // 데이터랩 값은 기간 내 최댓값=100 기준 상대값. 최근 4주 평균 vs 그 전 12주 평균.
  const v = data.map(d => Number(d.ratio) || 0);
  if (v.length < 8) return {direction: 'UNMEASURED'};
  const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const recent = avg(v.slice(-4)), prev = avg(v.slice(-16, -4));
  if (prev === 0) return {direction: recent > 0 ? 'UP' : 'FLAT', recent: +recent.toFixed(1), prev: 0};
  const ch = (recent - prev) / prev;
  return {direction: ch > 0.15 ? 'UP' : ch < -0.15 ? 'DOWN' : 'FLAT', recent: +recent.toFixed(1), prev: +prev.toFixed(1), changePct: Math.round(ch * 100)};
}
// 네이버 검색광고 키워드도구(월간 PC·모바일 검색수, 연관 키워드, 광고 경쟁 정도). 키: NAVER_AD_CUSTOMER_ID / NAVER_AD_API_KEY / NAVER_AD_SECRET (Worker 비밀값)
function kwAdNum(v) { if (typeof v === 'number') return {n: v, lt10: false}; if (String(v).indexOf('<') >= 0) return {n: 5, lt10: true}; const n = Number(v); return {n: isFinite(n) ? n : null, lt10: false}; }
// 2026-10-19: 네이버 검색광고 API는 같은 순간 여러 요청을 보내면 거절(429)함 → 호출은 항상 하나씩, 거절·일시 오류는 최대 2번 다시 시도
const kwSleep = ms => new Promise(r => setTimeout(r, ms));
async function kwAdTool(env, hints) {
  for (let a = 0; ; a++) {
    try { return await kwAdOnce(env, hints); }
    catch (e) { if (a >= 2 || !(e.status === 429 || e.status >= 500)) throw e; await kwSleep(700 * (a + 1)); }
  }
}
// 여러 묶음을 차례로 조회. 실패한 묶음만 표시하고 나머지는 살림
async function kwAdSeq(env, chunks) {
  const rows = [], failed = []; let reason = null;
  for (const c of chunks) {
    try { rows.push(...await (reason ? kwAdOnce(env, c) : kwAdTool(env, c))); }   // 한 번 실패하면 남은 묶음은 재시도 없이 1회만
    catch (e) { failed.push(...c); reason = (e && e.message) || 'ERROR'; }
  }
  return {rows, failed, reason};
}
async function kwAdOnce(env, hints) {
  const ts = String(Date.now()), uri = '/keywordstool';
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.NAVER_AD_SECRET), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(ts + '.GET.' + uri)))));
  const res = await fetch('https://api.searchad.naver.com' + uri + '?showDetail=1&hintKeywords=' + encodeURIComponent(hints.join(',')),
    {headers: {'X-Timestamp': ts, 'X-API-KEY': env.NAVER_AD_API_KEY, 'X-Customer': String(env.NAVER_AD_CUSTOMER_ID), 'X-Signature': sig}});
  if (!res.ok) { const e = new Error('HTTP_' + res.status); e.status = res.status; throw e; }
  const j = await res.json();
  return (j.keywordList || []).map(r => { const pc = kwAdNum(r.monthlyPcQcCnt), mo = kwAdNum(r.monthlyMobileQcCnt);
    const n = v => { const x = Number(v); return isFinite(x) ? x : null; };
    return {kw: String(r.relKeyword || ''), pc: pc.n, mobile: mo.n, lt10: pc.lt10 || mo.lt10, total: (pc.n || 0) + (mo.n || 0), comp: r.compIdx || null,
      clkPc: n(r.monthlyAvePcClkCnt), clkMo: n(r.monthlyAveMobileClkCnt), ctrPc: n(r.monthlyAvePcCtr), ctrMo: n(r.monthlyAveMobileCtr), depth: n(r.plAvgDepth)}; });
}
// 2026-10-26: 최근 30일 발행량 — 블로그 검색(최신순, 100개씩 최대 10쪽)에서 작성일이 30일 안이고 제목·요약에 검색어가 실제로 들어간 글 수.
// (최신순 검색은 '캠핑의자'를 '캠핑'·'의자'로 나눠 느슨하게 찾으므로 검색어 포함 여부를 다시 확인)
// 1,000개를 봐도 30일을 다 못 덮으면, 처음·마지막 날(일부만 잡힌 날)을 뺀 '온전한 날'의 하루 평균으로 30일치를 환산(estimated=true).
// 온전한 날이 없으면 본 만큼만 세고 lowerBound=true(그 이상). 포화지수 = 30일 발행량 ÷ 월 검색수 × 100.
async function kwRecent(env, q) {
  const now = Date.now(), cut = new Date(now - 29 * 86400000), cutS = kwDate(cut).replace(/-/g, '');
  const nz = x => kwStrip(x).replace(/\s+/g, '').toUpperCase(), qn = nz(q), toks = q.split(/\s+/).map(nz).filter(Boolean);
  const hit = it => { const t = nz((it.title || '') + ' ' + (it.description || '')); return t.includes(qn) || (toks.length > 1 && toks.every(x => t.includes(x))); };
  let count = 0, scanned = 0, done = false; const perDay = {}, seenDays = {};
  // 2026-10-26: 10쪽을 차례로 부르면 15초 걸림 → 1쪽 먼저, 모자라면 2~5쪽·6~10쪽을 묶어 동시에 부르고 순서대로 센다
  for (const batch of [[1], [2, 3, 4, 5], [6, 7, 8, 9, 10]]) {
    if (done) break;
    const pages = await Promise.all(batch.map(k => kwNaver(env, '/search/v1/blog?display=100&sort=date&start=' + ((k - 1) * 100 + 1) + '&query=' + encodeURIComponent(q))));
    for (const j of pages) {
      if (done) break;
      const items = j.items || [];
      for (const it of items) {
        const d = String(it.postdate || ''); if (!/^\d{8}$/.test(d)) continue;
        if (d < cutS) { done = true; break; }
        scanned++; seenDays[d] = 1;
        if (hit(it)) { count++; perDay[d] = (perDay[d] || 0) + 1; }
      }
      if (items.length < 100) done = true;
    }
  }
  let estimated = false, lowerBound = false, est = count;
  if (!done) {
    const days = Object.keys(seenDays).sort().reverse(), full = days.slice(1, -1);
    if (full.length) { const n = full.reduce((a, d) => a + (perDay[d] || 0), 0); est = Math.max(count, Math.round(n / full.length * 30)); estimated = true; }
    else { est = Math.round(count / Math.max(1, days.length) * 30); estimated = true; lowerBound = true; }   // 표본이 1~2일뿐 → 본 날 수로 나눈 거친 추정(실제보다 작게 나오는 쪽)
  }
  return {count30: est, matched: count, scanned, estimated, lowerBound, since: kwDate(cut)};
}
// /api/kw-recent?q= : 30일 발행량만 따로 (화면은 다른 숫자를 먼저 보여 주고 이 값은 나중에 채움). 12시간 캐시.
async function handleKwRecent(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const q = kwClean(url.searchParams.get('q'));
  if (!q) return kwJson({state: 'BAD_REQUEST'}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED'}, 503);
  const key = new Request('https://dogubox.kr/__kwrecent1?q=' + encodeURIComponent(q));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED'}, 429);
  let body;
  try { body = {state: 'OK', q, ...(await kwRecent(env, q)), fetchedAt: new Date().toISOString(), cache: 'MISS'}; }
  catch (e) { return kwJson({state: 'UNMEASURED', reason: (e && e.message) || 'ERROR'}, 502); }
  await kwCachePut(key, body, KW_TTL);
  return kwJson(body);
}
function kwSat(recent, total) {
  if (!recent || recent.count30 == null || !total) return null;
  const pct = Math.round(recent.count30 / total * 1000) / 10;
  const grade = pct < 5 ? '매우 낮음' : pct < 15 ? '낮음' : pct < 40 ? '보통' : pct < 100 ? '높음' : '매우 높음';
  return {pct, grade, level: pct < 5 ? 1 : pct < 15 ? 2 : pct < 40 ? 3 : pct < 100 ? 4 : 5};
}
// 기회 점수(1~5): 검색량이 크고(로그), 블로그 문서 수 ÷ 월 검색수가 낮을수록, 관심이 오를수록 높음. 공식은 화면에 공개.
function kwScore(total, docs, dir) {
  if (total == null || docs == null) return null;
  const vol = total < 100 ? 1 : total < 1000 ? 2 : total < 10000 ? 3 : total < 50000 ? 4 : 5;
  const ratio = docs / Math.max(1, total);
  const rs = ratio < 0.3 ? 5 : ratio < 1 ? 4 : ratio < 3 ? 3 : ratio < 10 ? 2 : 1;
  let sc = 0.4 * vol + 0.6 * rs + (dir === 'UP' ? 0.5 : dir === 'DOWN' ? -0.5 : 0);
  return {score: Math.round(Math.max(1, Math.min(5, sc)) * 10) / 10, ratio: Math.round(ratio * 100) / 100};
}
// 월별 검색수 추정: 데이터랩 월간 상대값을 검색광고 '최근 한 달 검색수'에 맞춰 환산(추정치, 화면에 '추정' 표시)
async function kwMonthly(env, q, total) {
  const end = new Date(Date.now() - 86400000), start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), 1));
  const j = await kwNaver(env, '/search-trend/v1/search', {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({startDate: kwDate(start), endDate: kwDate(end), timeUnit: 'month', keywordGroups: [{groupName: q, keywords: [q]}]})});
  const d = ((j.results || [])[0] || {}).data || [];
  const cur = kwDate(end).slice(0, 7), full = d.filter(x => String(x.period).slice(0, 7) !== cur);
  const last = full[full.length - 1];
  if (!last || !Number(last.ratio) || total == null) return {points: d.map(x => [String(x.period).slice(0, 7), null]), basis: null};
  const k = total / Number(last.ratio);
  return {points: full.map(x => [String(x.period).slice(0, 7), Math.round(Number(x.ratio) * k)]), basis: String(last.period).slice(0, 7)};
}
async function handleKw(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const q = kwClean(url.searchParams.get('q'));
  if (!q) return kwJson({state: 'BAD_REQUEST', message: '검색어는 1~30자로 입력하세요.'}, 400);
  const cmp = [...new Set((url.searchParams.get('c') || '').split(',').map(kwClean).filter(x => x && x !== q))].slice(0, KW_MAX_COMPARE);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const key = new Request('https://dogubox.kr/__kwcache9?q=' + encodeURIComponent(q) + '&c=' + encodeURIComponent(cmp.join(',')));
  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  if (cache) { const hit = await cache.match(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); } }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const end = new Date(Date.now() - 86400000), start = new Date(end.getTime() - 364 * 86400000);
  const groups = [q, ...cmp].map(k => ({groupName: k, keywords: [k]}));
  const adOn = !!(env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET);
  const [blog, trend, ad] = await Promise.allSettled([
    kwNaver(env, '/search/v1/blog?display=10&sort=sim&query=' + encodeURIComponent(q)).then(j => ({
      total: j.total, items: (j.items || []).slice(0, 10).map(i => ({title: kwStrip(i.title), link: i.link, blogger: kwStrip(i.bloggername), blink: i.bloggerlink, date: i.postdate}))})),
    kwNaver(env, '/search-trend/v1/search', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({startDate: kwDate(start), endDate: kwDate(end), timeUnit: 'week', keywordGroups: groups})}).then(j => ({
      unit: 'week', note: '기간 내 최댓값=100 기준 상대값 (실제 검색 횟수 아님)',
      series: (j.results || []).map(r => ({keyword: r.title, data: (r.data || []).map(d => [d.period, d.ratio]), summary: kwTrendSummary(r.data || [])}))})),
    adOn ? kwAdTool(env, [q, ...cmp].map(k => k.replace(/\s+/g, '')).slice(0, 5)) : Promise.reject(new Error('NOT_CONFIGURED'))
  ]);
  let vol = {state: 'UNMEASURED', reason: ad.status === 'rejected' ? ((ad.reason && ad.reason.message) || 'ERROR') : 'NO_MATCH'}, related = {state: vol.state, reason: vol.reason};
  if (ad.status === 'fulfilled') {
    const norm = x => x.replace(/\s+/g, '').toUpperCase(), list = ad.value;
    const main = list.find(r => norm(r.kw) === norm(q));
    if (main) vol = {state: 'MEASURED', pc: main.pc, mobile: main.mobile, total: main.total, lt10: main.lt10, comp: main.comp};
    // 2026-10-22: 검색수순만 쓰면 '캠핑의자'에 의자·캠핑카·담요가 위로 옴 → 관련도(0 검색어 포함, 1 비슷함, 2 넓은 주제) 먼저, 같은 관련도 안에서 검색수순
    const qn = norm(q), grams = []; for (let i = 0; i < qn.length - 1; i++) grams.push(qn.slice(i, i + 2));
    const toks = q.split(/\s+/).map(norm).filter(t => t.length >= 2);
    const relOf = kw => { const k = norm(kw); if (k.includes(qn)) return 0;
      if (toks.length > 1 && toks.every(t => k.includes(t))) return 0;
      const hit = grams.length ? grams.filter(g => k.includes(g)).length / grams.length : 0;
      return hit >= 0.5 && k.length >= Math.min(qn.length, 3) ? 1 : 2; };
    related = {state: 'MEASURED', sort: 'relevance', items: list.filter(r => norm(r.kw) !== qn).map(r => Object.assign({}, r, {rel: relOf(r.kw)}))
      .sort((a, b) => a.rel - b.rel || b.total - a.total).slice(0, 100)};
  }
  if (vol.state === 'MEASURED' && blog.status === 'fulfilled') {
    const dir = trend.status === 'fulfilled' && trend.value.series[0] ? trend.value.series[0].summary.direction : null;
    const sc = kwScore(vol.total, blog.value.total, dir);
    if (sc) { vol.score = sc.score; vol.ratio = sc.ratio; }
  }
  let monthly = {state: 'UNMEASURED', reason: 'NO_VOLUME'};
  if (vol.state === 'MEASURED') { try { monthly = {state: 'MEASURED', estimated: true, ...(await kwMonthly(env, q, vol.total))}; } catch (e) { monthly = {state: 'UNMEASURED', reason: e.message || 'ERROR'}; } }
  const body = {state: 'OK', q, compare: cmp, fetchedAt: new Date().toISOString(), source: '네이버 API HUB (검색: 블로그, 데이터랩: 검색어 트렌드)',
    blog: kwPart(blog), trend: kwPart(trend), vol, related, monthly, cache: 'MISS'};   // 30일 발행량은 느려서(약 10초) /api/kw-recent로 따로 받음
  if (vol.state === 'MEASURED') body.source += ' · 네이버 검색광고 키워드도구(월간 검색수)';
  if (body.blog.state === 'UNMEASURED' && body.trend.state === 'UNMEASURED') {
    body.state = 'PROVIDER_ERROR'; return kwJson(body, 502);
  }
  if (cache) {
    const partial = [body.blog, body.trend].some(x => x.state !== 'MEASURED') || (adOn && related.state !== 'MEASURED');
    const res = new Response(JSON.stringify(body), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=' + (partial ? 600 : KW_TTL)}});
    try { await cache.put(key, res); } catch (e) {}
  }
  return kwJson(body);
}
// ---- 키워드 비교 (/api/cmp, 최대 10개) · 이미지 검색 (/api/img) — 2026-10-12 개편 ----
// 비교: 검색광고 키워드도구(5개씩 최대 2회) + 블로그 문서 수(키워드별 1회). 추세 그래프는 선택한 최대 5개를 '한 번의 요청'으로만 조회(같은 기준의 상대값).
// 이미지: NAVER API HUB 이미지 검색 결과(썸네일·원본 주소)를 그대로 표시만 함. 저장·재호스팅 없음.
const CMP_MAX = 20, CMP_TREND_MAX = 5;
function kwCacheGet(key) { const c = (typeof caches !== 'undefined' && caches.default) ? caches.default : null; return c ? c.match(key) : Promise.resolve(null); }
async function kwCachePut(key, body, ttl) { const c = (typeof caches !== 'undefined' && caches.default) ? caches.default : null; if (!c) return;
  try { await c.put(key, new Response(JSON.stringify(body), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=' + ttl}})); } catch (e) {} }
async function handleCmp(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const ks = [...new Set((url.searchParams.get('k') || '').split(',').map(kwClean).filter(Boolean))];
  if (!ks.length) return kwJson({state: 'BAD_REQUEST', message: '비교할 키워드를 1~20개 넣으세요.'}, 400);
  if (ks.length > CMP_MAX) return kwJson({state: 'BAD_REQUEST', message: '비교는 최대 20개까지입니다.'}, 400);
  const ts = [...new Set((url.searchParams.get('t') || '').split(',').map(kwClean).filter(x => ks.includes(x)))].slice(0, CMP_TREND_MAX);
  const tk = ts.length ? ts : ks.slice(0, CMP_TREND_MAX);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const key = new Request('https://dogubox.kr/__cmpcache1?k=' + encodeURIComponent(ks.join(',')) + '&t=' + encodeURIComponent(tk.join(',')));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const adOn = !!(env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET);
  const norm = x => String(x).replace(/\s+/g, '').toUpperCase();
  const chunks = []; for (let i = 0; i < ks.length; i += 5) chunks.push(ks.slice(i, i + 5).map(k => k.replace(/\s+/g, '')));
  const end = new Date(Date.now() - 86400000), start = new Date(end.getTime() - 364 * 86400000);
  const [adR, trendR, ...blogR] = await Promise.allSettled([
    adOn ? kwAdSeq(env, chunks) : Promise.reject(new Error('NOT_CONFIGURED')),
    kwNaver(env, '/search-trend/v1/search', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({startDate: kwDate(start), endDate: kwDate(end), timeUnit: 'week', keywordGroups: tk.map(k => ({groupName: k, keywords: [k]}))})}),
    ...ks.map(k => kwNaver(env, '/search/v1/blog?display=1&sort=sim&query=' + encodeURIComponent(k)).then(j => j.total))
  ]);
  const trend = trendR.status === 'fulfilled'
    ? {state: 'MEASURED', unit: 'week', note: '선택한 키워드끼리 같은 기준(기간 내 최댓값=100)으로 잰 상대값. 실제 검색 횟수 아님',
       series: (trendR.value.results || []).map(r => ({keyword: r.title, data: (r.data || []).map(d => [d.period, d.ratio]), summary: kwTrendSummary(r.data || [])}))}
    : {state: 'UNMEASURED', reason: (trendR.reason && trendR.reason.message) || 'ERROR'};
  const dirOf = {}; if (trend.state === 'MEASURED') trend.series.forEach(s => { dirOf[s.keyword] = s.summary.direction; });
  const rows = ks.map((k, i) => {
    const r = {kw: k};
    if (adR.status === 'fulfilled') { const m = adR.value.rows.find(x => norm(x.kw) === norm(k));
      if (m) Object.assign(r, {vol: 'MEASURED', pc: m.pc, mobile: m.mobile, total: m.total, lt10: m.lt10, comp: m.comp, clkPc: m.clkPc, clkMo: m.clkMo, ctrPc: m.ctrPc, ctrMo: m.ctrMo, depth: m.depth});
      else if (adR.value.failed.includes(k.replace(/\s+/g, ''))) { r.vol = 'UNMEASURED'; r.volReason = adR.value.reason; }
      else r.vol = 'NO_MATCH'; } else { r.vol = 'UNMEASURED'; r.volReason = (adR.reason && adR.reason.message) || 'ERROR'; }
    const b = blogR[i]; r.docs = b.status === 'fulfilled' ? b.value : null; r.docsState = b.status === 'fulfilled' ? 'MEASURED' : 'UNMEASURED';
    if (r.vol === 'MEASURED' && r.docs != null) { const sc = kwScore(r.total, r.docs, dirOf[k] || null); if (sc) { r.score = sc.score; r.ratio = sc.ratio; r.scoreWithTrend = !!dirOf[k]; } }
    return r; });
  const body = {state: 'OK', keywords: ks, trendKeywords: tk, rows, trend, fetchedAt: new Date().toISOString(),
    source: '네이버 검색광고 키워드도구(최근 한 달 검색수·광고 지표) · NAVER API HUB(블로그 문서 수, 데이터랩 검색어 트렌드)', cache: 'MISS'};
  const adMiss = adOn && rows.some(r => r.vol === 'UNMEASURED');
  const partial = adMiss || trend.state !== 'MEASURED' || rows.some(r => r.docsState !== 'MEASURED');
  if (!adMiss) await kwCachePut(key, body, partial ? 600 : KW_TTL);   // 검색수 일부 실패 결과는 저장하지 않음(바로 다시 조회 가능)
  return kwJson(body);
}
async function handleImg(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const q = kwClean(url.searchParams.get('q'));
  if (!q) return kwJson({state: 'BAD_REQUEST', message: '검색어는 1~30자로 입력하세요.'}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const key = new Request('https://dogubox.kr/__imgcache1?q=' + encodeURIComponent(q));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  let body;
  try {
    const j = await kwNaver(env, '/search/v1/image?display=12&sort=sim&filter=all&query=' + encodeURIComponent(q));
    const https = u => /^https:\/\//.test(String(u || ''));
    body = {state: 'OK', q, total: j.total, fetchedAt: new Date().toISOString(), source: 'NAVER API HUB 이미지 검색',
      items: (j.items || []).filter(i => https(i.thumbnail)).slice(0, 12).map(i => ({title: kwStrip(i.title).slice(0, 80), thumb: i.thumbnail, link: https(i.link) ? i.link : i.thumbnail, w: Number(i.sizewidth) || null, h: Number(i.sizeheight) || null})), cache: 'MISS'};
  } catch (e) { return kwJson({state: 'PROVIDER_ERROR', reason: e.message || 'ERROR'}, 502); }
  await kwCachePut(key, body, KW_TTL);
  return kwJson(body);
}

// 요일별 검색 비율: 데이터랩 일간 상대값(최근 52주, 한 요청 안에서 같은 기준)을 요일별로 합해 백분율로. 성별·연령은 검색 API로 비교 가능한 값이 나오지 않아 제공하지 않음
async function handleKwWeek(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const q = kwClean(url.searchParams.get('q'));
  if (!q) return kwJson({state: 'BAD_REQUEST', message: '검색어는 1~30자로 입력하세요.'}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED'}, 503);
  const key = new Request('https://dogubox.kr/__kwweek1?q=' + encodeURIComponent(q));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  if (kwLimited(request.headers.get('cf-connecting-ip') || 'x')) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const end = new Date(Date.now() - 86400000), start = new Date(end.getTime() - 363 * 86400000);
  let d;
  try {
    const j = await kwNaver(env, '/search-trend/v1/search', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({startDate: kwDate(start), endDate: kwDate(end), timeUnit: 'date', keywordGroups: [{groupName: q, keywords: [q]}]})});
    d = ((j.results || [])[0] || {}).data || [];
  } catch (e) { return kwJson({state: 'UNMEASURED', reason: e.message || 'ERROR'}, 502); }
  const W = ['일', '월', '화', '수', '목', '금', '토'], s = [0, 0, 0, 0, 0, 0, 0];
  d.forEach(x => { s[new Date(String(x.period) + 'T00:00:00Z').getUTCDay()] += Number(x.ratio) || 0; });
  const t = s.reduce((a, b) => a + b, 0);
  let body;
  if (d.length < 28 || !(t > 0)) body = {state: 'UNMEASURED', reason: 'TOO_FEW_DAYS', days: d.length};
  else {
    const wk = [1, 2, 3, 4, 5, 6, 0].map(i => [W[i], Math.round(s[i] / t * 1000) / 10]);
    body = {state: 'MEASURED', q, from: kwDate(start), to: kwDate(end), days: d.length, weekday: wk, top: wk.reduce((a, b) => b[1] > a[1] ? b : a)[0] + '요일'};
  }
  await kwCachePut(key, body, 86400);
  return kwJson(body);
}
