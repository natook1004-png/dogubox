// ---- 키워드 채널 비교 (/api/kx3?q=a,b,c) — 2026-10-18 ----
// 키워드 최대 5개를 네이버(월 검색수·광고 경쟁·클릭) · 블로그(문서 수·경쟁률·기회 점수) · 유튜브(상위 영상 성과·쇼츠/롱폼 기회 점수)로
// 한 표에 비교하고, 키워드마다 어느 채널이 유리한지 규칙으로 추천. 유튜브는 ytAnalyze(24시간 캐시·하루 한도) 재사용.
// 저장: 결과 묶음을 Cloudflare 캐시에 12시간. 입력 키워드는 로그로 남기지 않음.
const KX3_MAX = 5, KX3_TTL = 43200;
async function handleKx3(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const qs = [...new Set(String(url.searchParams.get('q') || '').split(',').map(kwClean).filter(Boolean))].slice(0, KX3_MAX);
  if (!qs.length) return kwJson({state: 'BAD_REQUEST', message: '키워드를 1~5개 입력하세요 (쉼표로 구분).'}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const key = new Request('https://dogubox.kr/__kx3a?q=' + encodeURIComponent(qs.slice().sort().join(',')));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return kwJson(b); }
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
  const norm = s => String(s).replace(/\s+/g, '').toUpperCase();
  const adOn = !!(env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET);
  const [ad, ...blogs] = await Promise.allSettled([
    adOn ? kwAdTool(env, qs.map(k => k.replace(/\s+/g, ''))) : Promise.reject(new Error('NOT_CONFIGURED')),
    ...qs.map(k => kwNaver(env, '/search/v1/blog?display=1&sort=sim&query=' + encodeURIComponent(k)).then(j => j.total))]);
  const adMap = {}; if (ad.status === 'fulfilled') ad.value.forEach(r => { adMap[norm(r.kw)] = r; });
  // 유튜브: 순서대로(같은 IP 제한·하루 한도 공유). 실패해도 나머지는 보여 줌
  const yts = [];
  for (const k of qs) { try { yts.push(await ytAnalyze(env, k, null)); } catch (e) { yts.push({code: 502, body: {state: 'PROVIDER_ERROR'}}); } }
  const rows = qs.map((k, i) => {
    const a = adMap[norm(k)], docs = blogs[i].status === 'fulfilled' ? blogs[i].value : null;
    const vol = a ? {state: 'MEASURED', total: a.total, pc: a.pc, mobile: a.mobile, lt10: a.lt10, comp: a.comp, clk: Math.round((a.clkPc || 0) + (a.clkMo || 0))} : {state: 'UNMEASURED'};
    const sc = a && docs != null ? kwScore(a.total, docs, null) : null;
    const blog = docs == null ? {state: 'UNMEASURED'} : {state: 'MEASURED', docs, ratio: sc ? sc.ratio : null, score: sc ? sc.score : null};
    const yb = yts[i].body || {}, s = (yb.summary || {});
    const pick = x => x && x.n ? {n: x.n, score: x.score, medVpd: x.medVpd, medViews: x.medViews, medSubs: x.medSubs, smallPct: x.smallPct, freshPct: x.freshPct, shortsPct: x.shortsPct} : null;
    const yt = yb.state === 'OK' ? {state: 'MEASURED', all: pick(s.all), shorts: pick(s.shorts), long: pick(s.long)} : {state: yb.state || 'UNMEASURED', message: yb.message || ''};
    // 채널 추천: 블로그 기회 점수 vs 유튜브 쇼츠·롱폼 기회 점수(쇼츠·롱폼은 상위 영상 5개 이상일 때만). 같은 점수면 수요(하루 조회수)·검색수로 결정
    const c = [];
    if (blog.score != null) c.push({ch: '블로그', score: blog.score, why: '경쟁률 ' + blog.ratio + (blog.ratio < 1 ? ' (글보다 검색이 많음)' : '')});
    if (yt.state === 'MEASURED' && yt.shorts && yt.shorts.n >= 5) c.push({ch: '쇼츠', score: yt.shorts.score, why: '하루 조회 ' + Number(yt.shorts.medVpd).toLocaleString('ko-KR') + ' · 작은 채널 ' + yt.shorts.smallPct + '%'});
    if (yt.state === 'MEASURED' && yt.long && yt.long.n >= 5) c.push({ch: '롱폼', score: yt.long.score, why: '하루 조회 ' + Number(yt.long.medVpd).toLocaleString('ko-KR') + ' · 작은 채널 ' + yt.long.smallPct + '%'});
    c.sort((x, y) => y.score - x.score);
    const best = c.length ? c.filter(x => x.score >= c[0].score - 0.3 && x.score >= 3).map(x => x.ch) : [];
    return {kw: k, vol, blog, yt, rec: c, best};
  });
  const body = {state: 'OK', q: qs, fetchedAt: new Date().toISOString(), rows, cache: 'MISS',
    method: '네이버: 검색광고 키워드도구 최근 한 달 PC+모바일 검색수·광고 경쟁·평균 클릭, 블로그 검색 문서 수. 블로그 기회 점수(1~5)=검색량 등급×0.4+경쟁률(문서 수÷검색수) 등급×0.6. 유튜브: 검색 상위 영상 20개(쇼츠·롱폼 각각)의 하루 조회수·채널 구독자·작은 채널 성공률로 낸 기회 점수(1~5). 추천은 점수 3 이상이고 1위와 0.3점 안쪽인 채널.',
    source: '네이버 검색광고 · NAVER API HUB 블로그 검색 · YouTube Data API'};
  const partial = rows.some(r => r.vol.state !== 'MEASURED' || r.blog.state !== 'MEASURED' || r.yt.state !== 'MEASURED');
  await kwCachePut(key, body, partial ? 1800 : KX3_TTL);
  return kwJson(body);
}
