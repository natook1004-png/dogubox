// ---- 쇼핑 분야별 키워드 랭킹 (/api/rank?cid=) — 2026-10-12 ----
// 네이버 공식 '전체 인기 검색어' API는 없음. 대신 도구박스가 정한 방식으로 집계한 순위:
//  1) 분야 대표 키워드(SEED) 5개를 검색광고 키워드도구에 넣어 연관 키워드 중 월 검색수 상위 후보를 고름
//  2) 데이터랩 쇼핑인사이트 '분야 내 키워드 클릭 추이'(일간)를 기준 키워드(앵커) 1개 + 4개씩 조회
//     → 모든 묶음을 앵커 합계로 맞춰 같은 척도로 환산(클릭 지수, 1위=100)
//  3) 일간(기준일 하루)·주간(최근 7일)·월별(최근 30일) 합계로 순위, 바로 앞 같은 기간과 비교해 순위 변화 계산
// 분야에서 클릭이 0인 키워드는 제외. 공식 순위가 아니며 화면에 집계 방법을 공개.
const RANK_SEEDS = {
  '50000000': ['원피스', '니트', '패딩', '청바지', '맨투맨'], '50000001': ['운동화', '백팩', '지갑', '모자', '크로스백'],
  '50000002': ['선크림', '쿠션', '샴푸', '향수', '립스틱'], '50000003': ['무선이어폰', '노트북', '가습기', '공기청정기', '모니터'],
  '50000004': ['소파', '침대', '책상', '커튼', '조명'], '50000005': ['기저귀', '유모차', '분유', '아기띠', '젖병'],
  '50000006': ['사과', '커피', '라면', '닭가슴살', '견과류'], '50000007': ['캠핑의자', '텐트', '요가매트', '골프공', '등산화'],
  '50000008': ['텀블러', '수건', '세제', '칫솔', '영양제'], '50000009': ['꽃배달', '렌터카', '호텔', '여행', '공연'],
  '50005542': ['소설', '자기계발', '문제집', '그림책', '만화책']};
const RANK_POOL = 49, RANK_TTL = 21600;   // 후보 49개(+앵커 1), 6시간 캐시
async function handleRank(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const cid = url.searchParams.get('cid') || '';
  const cat = SHOP_CATS.find(c => c[0] === cid);
  if (!cat || !RANK_SEEDS[cid]) return kwJson({state: 'BAD_REQUEST', message: '분야를 고르세요.', cats: SHOP_CATS.map(c => ({cid: c[0], name: c[1]}))}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET || !env.NAVER_AD_CUSTOMER_ID || !env.NAVER_AD_API_KEY || !env.NAVER_AD_SECRET)
    return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const kst = new Date(Date.now() + 9 * 3600000), end = new Date(kst.getTime() - 86400000), start = new Date(end.getTime() - 59 * 86400000);
  const sd = kwDate(start), ed = kwDate(end);
  const key = new Request('https://dogubox.kr/__rankcache2?cid=' + cid + '&d=' + ed);
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const seeds = RANK_SEEDS[cid], anchor = seeds[0], norm = x => String(x).replace(/\s+/g, '').toUpperCase();
  let pool;
  try { pool = await kwAdTool(env, seeds); } catch (e) { return kwJson({state: 'PROVIDER_ERROR', reason: e.message || 'ERROR'}, 502); }
  const volOf = {}; pool.forEach(r => { volOf[norm(r.kw)] = r; });
  const cands = pool.filter(r => norm(r.kw) !== norm(anchor) && r.kw.length <= 20 && r.total >= 100).sort((a, b) => b.total - a.total).slice(0, RANK_POOL).map(r => r.kw);
  const groups = []; for (let i = 0; i < cands.length; i += 4) groups.push(cands.slice(i, i + 4));
  const res = await Promise.allSettled(groups.map(g => kwNaver(env, '/shopping/v1/category/keywords', {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({startDate: sd, endDate: ed, timeUnit: 'date', category: cid, keyword: [anchor, ...g].map(k => ({name: k, param: [k]}))})})));
  // 날짜 축을 sd~ed 60일로 고정하고, 묶음마다 앵커 합계로 척도를 맞춤
  const days = []; for (let t = start.getTime(); t <= end.getTime(); t += 86400000) days.push(kwDate(new Date(t)));
  const series = {}; let refSum = null, okGroups = 0, anchorSeries = null;
  res.forEach(r => {
    if (r.status !== 'fulfilled') return;
    const rs = r.value.results || []; const toArr = x => { const m = {}; (x.data || []).forEach(d => { m[d.period] = Number(d.ratio) || 0; }); return days.map(d => m[d] || 0); };
    const a = rs.find(x => x.title === anchor); if (!a) return; const aa = toArr(a), as = aa.reduce((s, v) => s + v, 0); if (!as) return;
    if (refSum == null) { refSum = as; anchorSeries = aa; }
    const f = refSum / as; okGroups++;
    rs.forEach(x => { if (x.title !== anchor) series[x.title] = toArr(x).map(v => v * f); });
  });
  if (!anchorSeries) return kwJson({state: 'PROVIDER_ERROR', reason: res.find(r => r.status === 'rejected') ? (res.find(r => r.status === 'rejected').reason.message || 'ERROR') : 'NO_DATA'}, 502);
  series[anchor] = anchorSeries;
  // 기준일: 앵커 값이 있는 마지막 날 (데이터랩 반영 지연 대비)
  let L = days.length - 1; while (L > 30 && !anchorSeries[L]) L--;
  const sum = (a, from, to) => { let s = 0; for (let i = Math.max(0, from); i <= to; i++) s += a[i]; return s; };
  const kws = Object.keys(series).filter(k => sum(series[k], 0, L) > 0);
  function board(len) {
    const cur = kws.map(k => [k, sum(series[k], L - len + 1, L)]), prev = kws.map(k => [k, sum(series[k], L - 2 * len + 1, L - len)]);
    const prevRank = {}; prev.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).forEach((x, i) => { prevRank[x[0]] = i + 1; });
    const prevVal = {}; prev.forEach(x => { prevVal[x[0]] = x[1]; });
    const top = cur.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); const mx = top.length ? top[0][1] : 1;
    return top.slice(0, 30).map((x, i) => { const v = volOf[norm(x[0])] || {};
      return {rank: i + 1, kw: x[0], idx: Math.round(x[1] / mx * 1000) / 10, prevRank: prevRank[x[0]] || null,
        chgPct: prevVal[x[0]] > 0 ? Math.round((x[1] / prevVal[x[0]] - 1) * 1000) / 10 : null, total: v.total == null ? null : v.total, lt10: !!v.lt10, comp: v.comp || null}; });
  }
  const body = {state: 'OK', cid, name: cat[1], asOf: days[L], fetchedAt: new Date().toISOString(), seeds, anchor, candidates: cands.length + 1, ranked: kws.length,
    groupsOk: okGroups, groupsTotal: groups.length,
    method: '도구박스 집계 — 분야 대표 키워드 5개의 연관 키워드 중 월 검색수 상위 ' + (cands.length + 1) + '개를 후보로, 네이버 데이터랩 쇼핑인사이트 분야 내 클릭 추이를 같은 척도로 맞춰 합산한 순위입니다. 네이버 공식 인기 검색어 순위가 아닙니다.',
    source: '네이버 데이터랩 쇼핑인사이트(NAVER API HUB) · 네이버 검색광고 키워드도구(월 검색수)',
    daily: board(1), weekly: board(7), monthly: board(30), cache: 'MISS'};
  await kwCachePut(key, body, okGroups === groups.length ? RANK_TTL : 600);
  return kwJson(body);
}
