// ---- realtime: 쇼핑 키워드 분석 API (/api/shop) ----
// 공식 API만 사용: 네이버 검색광고(검색수·클릭수·클릭률·경쟁·예상 입찰가), NAVER API HUB 데이터랩(쇼핑인사이트 분야·기기·성별·연령·요일 클릭 비율, 검색어 트렌드).
// 상품 수·판매량·매출·평균 가격은 공식 API가 없어 제공하지 않음(화면 수집 안 함). 저장: Cloudflare 캐시 12시간만, 검색어 로그 없음.
const SHOP_CATS = [['50000000', '패션의류'], ['50000001', '패션잡화'], ['50000002', '화장품/미용'], ['50000003', '디지털/가전'], ['50000004', '가구/인테리어'],
  ['50000005', '출산/육아'], ['50000006', '식품'], ['50000007', '스포츠/레저'], ['50000008', '생활/건강'], ['50000009', '여가/생활편의'], ['50005542', '도서']];
async function shopAdPost(env, uri, body) {
  const ts = String(Date.now());
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.NAVER_AD_SECRET), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(ts + '.POST.' + uri)))));
  const res = await fetch('https://api.searchad.naver.com' + uri, {method: 'POST', body: JSON.stringify(body), headers: {'content-type': 'application/json; charset=UTF-8',
    'X-Timestamp': ts, 'X-API-KEY': env.NAVER_AD_API_KEY, 'X-Customer': String(env.NAVER_AD_CUSTOMER_ID), 'X-Signature': sig}});
  if (!res.ok) { const e = new Error('HTTP_' + res.status); e.status = res.status; throw e; }
  return res.json();
}
function shopShare(rows, keys) {   // 그룹별 ratio 합 → 백분율(정수). 데이터 없으면 null
  const sum = {}; keys.forEach(k => sum[k] = 0);
  rows.forEach(d => { if (d.group in sum) sum[d.group] += Number(d.ratio) || 0; });
  const t = keys.reduce((a, k) => a + sum[k], 0);
  return t > 0 ? keys.map(k => [k, Math.round(sum[k] / t * 1000) / 10]) : null;
}
async function handleShop(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const q = kwClean(url.searchParams.get('q'));
  if (!q) return kwJson({state: 'BAD_REQUEST', message: '검색어는 1~30자로 입력하세요.'}, 400);
  const catReq = SHOP_CATS.find(c => c[0] === url.searchParams.get('cat')) ? url.searchParams.get('cat') : '';
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const key = new Request('https://dogubox.kr/__shopcache1?q=' + encodeURIComponent(q) + '&cat=' + catReq);
  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  if (cache) { const hit = await cache.match(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); } }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const adOn = !!(env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET);
  const end = new Date(Date.now() - 86400000), start = new Date(end.getTime() - 90 * 86400000), sd = kwDate(start), ed = kwDate(end);
  const hint = q.replace(/\s+/g, '');
  // 1) 검색광고: 검색수·클릭·연관 / 2) 분야별 클릭 추이(일간 91일)로 분야 감지
  const [ad, ...cats] = await Promise.allSettled([
    adOn ? kwAdTool(env, [hint]) : Promise.reject(new Error('NOT_CONFIGURED')),
    ...SHOP_CATS.map(c => kwNaver(env, '/shopping/v1/category/keywords', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({startDate: sd, endDate: ed, timeUnit: 'date', category: c[0], keyword: [{name: q, param: [q]}]})}).then(j => ((j.results || [])[0] || {}).data || []))
  ]);
  const norm = x => x.replace(/\s+/g, '').toUpperCase();
  let vol = {state: 'UNMEASURED', reason: ad.status === 'rejected' ? ((ad.reason && ad.reason.message) || 'ERROR') : 'NO_MATCH'}, related = {state: vol.state, reason: vol.reason};
  if (ad.status === 'fulfilled') {
    const m = ad.value.find(r => norm(r.kw) === norm(q));
    if (m) vol = {state: 'MEASURED', pc: m.pc, mobile: m.mobile, total: m.total, lt10: m.lt10, comp: m.comp, clkPc: m.clkPc, clkMo: m.clkMo, ctrPc: m.ctrPc, ctrMo: m.ctrMo, depth: m.depth,
      clicks: (m.clkPc || 0) + (m.clkMo || 0)};
    related = {state: 'MEASURED', items: ad.value.filter(r => norm(r.kw) !== norm(q)).sort((a, b) => b.total - a.total).slice(0, 100)
      .map(r => ({kw: r.kw, pc: r.pc, mobile: r.mobile, total: r.total, lt10: r.lt10, comp: r.comp, clicks: (r.clkPc || 0) + (r.clkMo || 0)}))};
  }
  const found = SHOP_CATS.map((c, i) => ({cid: c[0], name: c[1], data: cats[i].status === 'fulfilled' ? cats[i].value : null, err: cats[i].status === 'rejected' ? (cats[i].reason && cats[i].reason.message) : null}))
    .map(c => ({...c, days: c.data ? c.data.filter(d => Number(d.ratio) > 0).length : 0}));
  const present = found.filter(c => c.days > 0).sort((a, b) => b.days - a.days);
  const pick = (catReq && found.find(c => c.cid === catReq)) || present[0] || null;
  let category = {state: 'UNMEASURED', reason: found.every(c => c.err) ? found[0].err : 'NO_DATA', candidates: present.map(c => ({cid: c.cid, name: c.name}))};
  let shares = {state: 'UNMEASURED', reason: 'NO_CATEGORY'};
  if (pick && pick.data) {
    category = {state: 'MEASURED', cid: pick.cid, name: pick.name, auto: !catReq, candidates: present.map(c => ({cid: c.cid, name: c.name}))};
    const W = ['일', '월', '화', '수', '목', '금', '토'], wsum = [0, 0, 0, 0, 0, 0, 0];
    pick.data.forEach(d => { wsum[new Date(d.period + 'T00:00:00Z').getUTCDay()] += Number(d.ratio) || 0; });
    const wt = wsum.reduce((a, b) => a + b, 0);
    const body = {startDate: sd, endDate: ed, timeUnit: 'month', category: pick.cid, keyword: q};
    const [dev, gen, age] = await Promise.allSettled(['device', 'gender', 'age'].map(t => kwNaver(env, '/shopping/v1/category/keyword/' + t,
      {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}).then(j => ((j.results || [])[0] || {}).data || [])));
    shares = {state: 'MEASURED', period: sd + '~' + ed,
      device: dev.status === 'fulfilled' ? shopShare(dev.value, ['mo', 'pc']) : null,
      gender: gen.status === 'fulfilled' ? shopShare(gen.value, ['f', 'm']) : null,
      age: age.status === 'fulfilled' ? shopShare(age.value, ['10', '20', '30', '40', '50', '60']) : null,
      weekday: wt > 0 ? [1, 2, 3, 4, 5, 6, 0].map(i => [W[i], Math.round(wsum[i] / wt * 1000) / 10]) : null};
  }
  // 3) 예상 입찰가(1~5위, PC·모바일) / 4) 월별 검색수 추정
  let bid = {state: 'UNMEASURED', reason: adOn ? 'NO_VOLUME' : 'NOT_CONFIGURED'}, monthly = {state: 'UNMEASURED', reason: 'NO_VOLUME'};
  if (vol.state === 'MEASURED') {
    const [bp, bm, mo] = await Promise.allSettled([
      shopAdPost(env, '/estimate/average-position-bid/keyword', {device: 'PC', items: [1, 2, 3, 4, 5].map(position => ({key: hint, position}))}),
      shopAdPost(env, '/estimate/average-position-bid/keyword', {device: 'MOBILE', items: [1, 2, 3, 4, 5].map(position => ({key: hint, position}))}),
      kwMonthly(env, q, vol.total)]);
    const rows = r => r.status === 'fulfilled' ? (r.value.estimate || []).map(e => [e.position, e.bid]) : null;
    if (bp.status === 'fulfilled' || bm.status === 'fulfilled') bid = {state: 'MEASURED', pc: rows(bp), mobile: rows(bm)};
    else bid = {state: 'UNMEASURED', reason: (bp.reason && bp.reason.message) || 'ERROR'};
    if (mo.status === 'fulfilled') monthly = {state: 'MEASURED', estimated: true, ...mo.value}; else monthly = {state: 'UNMEASURED', reason: (mo.reason && mo.reason.message) || 'ERROR'};
  }
  const out = {state: 'OK', q, fetchedAt: new Date().toISOString(), source: '네이버 검색광고 API(검색수·클릭·경쟁·입찰가) · 네이버 데이터랩 쇼핑인사이트·검색어 트렌드(NAVER API HUB)',
    vol, related, category, shares, bid, monthly, notProvided: ['상품 수', '판매량·매출', '평균 가격'], cache: 'MISS'};
  if (vol.state !== 'MEASURED' && category.state !== 'MEASURED') { out.state = 'PROVIDER_ERROR'; return kwJson(out, 502); }
  if (cache) {
    const partial = vol.state !== 'MEASURED' || category.state !== 'MEASURED';
    const res = new Response(JSON.stringify(out), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=' + (partial ? 600 : KW_TTL)}});
    try { await cache.put(key, res); } catch (e) {}
  }
  return kwJson(out);
}
