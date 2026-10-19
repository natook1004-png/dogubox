// ---- 유튜브 키워드 랭킹·분석 (/api/yt-rank, /api/yt-kw) — 2026-10-17 ----
// 데이터: YouTube Data API v3 (Secret YOUTUBE_API_KEY, 운영자가 직접 등록). 화면 수집(스크래핑) 없음.
//  · 랭킹: videos.list chart=mostPopular regionCode=KR (분야별 인기 급상승 영상, 1회 1단위) → 제목·태그에서 키워드를 뽑아
//          '관심 지수'(키워드가 들어간 영상들의 시간당 조회수 합, 1위=100)로 순위. 하루 한 번 분야별 스냅샷을 KV(BLOG)에 30일 보관
//          (YouTube API 정책: API 데이터 30일 넘게 보관 금지) → 일간 순위 변동·주간(최근 7일 합) 계산
//  · 분석: search.list(100단위) + videos.list + channels.list → 상위 영상 조회수·하루 조회수·구독자 대비 성과·신선도 → 기회 점수
//          결과는 Cloudflare 캐시 24시간, 하루 검색 한도 YT_DAY_MAX회 (무료 할당량 10,000단위 보호)
//  · 네이버 월 검색수: 기존 검색광고 키워드도구(kwAdTool) 재사용. 실패해도 유튜브 결과는 보여 줌
// 키 값은 응답·로그에 넣지 않음. 검색어는 저장하지 않음(캐시 키에만 쓰임).
const YT_CATS = [['0', '전체'], ['10', '음악'], ['20', '게임'], ['24', '엔터테인먼트'], ['17', '스포츠'], ['25', '뉴스·정치'], ['22', '인물·블로그'],
  ['23', '코미디'], ['26', '노하우·스타일'], ['27', '교육'], ['28', '과학기술'], ['1', '영화·애니'], ['2', '자동차'], ['15', '동물']];
const YT_DAY_MAX = 80, YT_KW_TTL = 86400, YT_SNAP_TTL = 30 * 86400;
const YT_STOP = new Set(('영상 공식 official mv m/v music video audio lyric lyrics live full ver version teaser trailer ep episode 1화 2화 3화 shorts short '
  + 'feat ft the and with for from you your this that are 그리고 진짜 오늘 지금 이번 우리 너무 정말 제일 가장 모든 하는 하기 했다 합니다 입니다 있는 없는 '
  + 'vs 편 화 탄 회 부 기 제 년 월 일 시 분 초 리뷰 브이로그 vlog 구독 좋아요 알림 채널 클립 clip 하이라이트 highlights 무편집 풀버전 공개 최초 신곡 '
  + 'eng sub kor 자막 한글 자막有 kpop k-pop 2024 2025 2026').split(/\s+/));
const YT_JOSA = /(에서|으로|에게|까지|부터|처럼|보다|이라|이다|이랑|하고|은|는|이|가|을|를|의|에|로|와|과|도|만|랑)$/;
function ytHas(env) { return !!env.YOUTUBE_API_KEY; }
async function ytApi(env, path, params) {
  const q = new URLSearchParams(params); q.set('key', env.YOUTUBE_API_KEY);
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + q.toString());
  if (!r.ok) { let reason = 'HTTP_' + r.status; try { const j = await r.json(); const e = j.error && j.error.errors && j.error.errors[0]; if (e && e.reason) reason = e.reason; } catch (e) {} const er = new Error(reason); er.status = r.status; throw er; }
  return r.json();
}
function ytDur(iso) { const m = String(iso || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return 0; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); }
// 쇼츠 판정: 60초 이하이거나, 3분 이하이면서 제목·설명에 #shorts 표기 (유튜브 API에 쇼츠 여부 항목이 없어 근사값)
function ytIsShort(sec, text) { return sec > 0 && (sec <= 60 || (sec <= 180 && /#shorts?\b/i.test(text || ''))); }
function ytTokens(title, tags) {
  const out = new Set();
  const add = w => { w = w.replace(/^#/, ''); if (/^[가-힣]/.test(w) && w.length > 2) w = w.replace(YT_JOSA, ''); const lw = w.toLowerCase();
    if (!w || YT_STOP.has(lw) || /^\d+$/.test(w)) return; if (/^[가-힣]+$/.test(w) ? (w.length < 2 || w.length > 12) : (w.length < 3 || w.length > 24)) return; out.add(/^[a-z0-9]/i.test(w) ? lw : w); };
  String(title || '').replace(/https?:\S+/g, ' ').split(/[^0-9a-zA-Z가-힣#]+/).forEach(add);
  (tags || []).slice(0, 15).forEach(t => { t = String(t).trim(); if (!t || t.length > 24) return; if (/\s/.test(t)) t.split(/\s+/).forEach(add); else add(t); });
  return [...out];
}
function ytVid(v, now) {
  const sn = v.snippet || {}, st = v.statistics || {}, sec = ytDur((v.contentDetails || {}).duration);
  const views = +st.viewCount || 0, pub = Date.parse(sn.publishedAt) || now, hours = Math.max(1, (now - pub) / 3600000);
  return {id: v.id, t: String(sn.title || '').slice(0, 120), ch: String(sn.channelTitle || '').slice(0, 60), cid: sn.channelId || '', pub: sn.publishedAt || '',
    views, likes: st.likeCount == null ? null : +st.likeCount, cmts: st.commentCount == null ? null : +st.commentCount, sec,
    short: ytIsShort(sec, (sn.title || '') + ' ' + (sn.description || '').slice(0, 300)), vph: Math.round(views / hours), tags: (sn.tags || []).slice(0, 15)};
}
const ytKST = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
function ytBoard(vids) {
  const sc = {}, cnt = {};
  vids.forEach(v => { ytTokens(v.t, v.tags).forEach(k => { sc[k] = (sc[k] || 0) + v.vph; cnt[k] = (cnt[k] || 0) + 1; }); });
  const min = vids.length >= 40 ? 2 : 1;
  return Object.keys(sc).filter(k => cnt[k] >= min).sort((a, b) => sc[b] - sc[a]).slice(0, 40).map(k => [k, Math.round(sc[k]), cnt[k]]);
}
// 분야 하나의 오늘 스냅샷 만들기 (인기 급상승 최대 200개 = 4단위)
async function ytSnapBuild(env, cat) {
  const now = Date.now(), vids = []; let pageToken = '', err = '';
  for (let i = 0; i < (cat === '0' ? 4 : 2); i++) {
    try {
      const p = {part: 'snippet,statistics,contentDetails', chart: 'mostPopular', regionCode: 'KR', maxResults: '50', hl: 'ko'};
      if (cat !== '0') p.videoCategoryId = cat; if (pageToken) p.pageToken = pageToken;
      const j = await ytApi(env, 'videos', p); (j.items || []).forEach(v => vids.push(ytVid(v, now))); pageToken = j.nextPageToken || ''; if (!pageToken) break;
    } catch (e) { err = e.message; break; }
  }
  const sh = vids.filter(v => v.short), lg = vids.filter(v => !v.short);
  const top = a => a.slice().sort((x, y) => y.vph - x.vph).slice(0, 20).map(v => ({id: v.id, t: v.t, ch: v.ch, views: v.views, vph: v.vph, sec: v.sec, short: v.short, pub: v.pub}));
  const snap = {cat, date: ytKST(), at: new Date().toISOString(), n: vids.length, ns: sh.length, err: vids.length ? '' : err,
    all: ytBoard(vids), shorts: ytBoard(sh), long: ytBoard(lg), vAll: top(vids), vShorts: top(sh), vLong: top(lg), nv: {}};
  // 네이버 월 검색수 (상위 키워드, 5개씩). 실패해도 진행
  if (env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET) {
    const want = [...new Set([...snap.all.slice(0, 30), ...snap.shorts.slice(0, 15), ...snap.long.slice(0, 15)].map(x => x[0]))].filter(k => /[가-힣a-z0-9]/i.test(k)).slice(0, 50);
    const norm = s => String(s).replace(/\s+/g, '').toUpperCase();
    for (let i = 0; i < want.length; i += 5) {
      try { const rows = await kwAdTool(env, want.slice(i, i + 5).map(k => k.replace(/\s+/g, ''))); const m = {}; rows.forEach(r => { m[norm(r.kw)] = r; });
        want.slice(i, i + 5).forEach(k => { const r = m[norm(k)]; if (r) snap.nv[k] = r.lt10 && r.total < 20 ? -1 : r.total; }); } catch (e) { snap.nvErr = e.message || 'ERROR'; break; }
    }
  }
  if (env.BLOG && vids.length) await env.BLOG.put('yt:snap:' + cat + ':' + snap.date, JSON.stringify(snap), {expirationTtl: YT_SNAP_TTL});
  return snap;
}
async function ytSnap(env, cat, date) { if (!env.BLOG) return null; try { const v = await env.BLOG.get('yt:snap:' + cat + ':' + date); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
const ytDay = (d, off) => new Date(Date.parse(d + 'T00:00:00Z') + off * 86400000).toISOString().slice(0, 10);
function ytRanked(board, prevBoard, nv) {
  const pr = {}; (prevBoard || []).forEach((x, i) => { pr[x[0]] = i + 1; });
  const mx = board.length ? board[0][1] : 1;
  return board.slice(0, 30).map((x, i) => ({rank: i + 1, kw: x[0], idx: Math.round(x[1] / mx * 1000) / 10, vids: x[2], prevRank: prevBoard ? (pr[x[0]] || null) : undefined, nv: nv && nv[x[0]] != null ? nv[x[0]] : null}));
}
function ytSum(snaps, key) { const s = {}, c = {}; snaps.forEach(sn => (sn[key] || []).forEach(x => { s[x[0]] = (s[x[0]] || 0) + x[1]; c[x[0]] = Math.max(c[x[0]] || 0, x[2]); })); return Object.keys(s).sort((a, b) => s[b] - s[a]).slice(0, 40).map(k => [k, Math.round(s[k]), c[k]]); }
const YT_LOCK = new Map();
async function handleYtRank(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const cat = url.searchParams.get('cat') || '0';
  if (!YT_CATS.find(c => c[0] === cat)) return kwJson({state: 'BAD_REQUEST', cats: YT_CATS}, 400);
  if (!ytHas(env)) return kwJson({state: 'NOT_CONFIGURED', message: '유튜브 데이터 연결 준비 중입니다.'}, 503);
  const today = ytKST();
  let snap = await ytSnap(env, cat, today);
  if (!snap) {
    const ip = request.headers.get('cf-connecting-ip') || 'x';
    if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요.'}, 429);
    if (!YT_LOCK.has(cat)) YT_LOCK.set(cat, ytSnapBuild(env, cat).finally(() => YT_LOCK.delete(cat)));
    try { snap = await YT_LOCK.get(cat); } catch (e) { return kwJson({state: 'PROVIDER_ERROR', reason: e.message || 'ERROR'}, 502); }
    if (!snap.n) return kwJson({state: snap.err === 'quotaExceeded' ? 'QUOTA' : 'NO_DATA', reason: snap.err || 'EMPTY', message: snap.err === 'quotaExceeded' ? '오늘 유튜브 조회 한도를 다 썼습니다. 내일 다시 열립니다.' : '이 분야는 유튜브가 인기 급상승 목록을 주지 않습니다.'}, 200);
  }
  const prev = await ytSnap(env, cat, ytDay(snap.date, -1));
  const week = [snap]; for (let i = 1; i < 7; i++) { const s = i === 1 ? prev : await ytSnap(env, cat, ytDay(snap.date, -i)); if (s) week.push(s); }
  const wPrev = []; for (let i = 7; i < 14; i++) { const s = await ytSnap(env, cat, ytDay(snap.date, -i)); if (s) wPrev.push(s); }
  const name = (YT_CATS.find(c => c[0] === cat) || [, ''])[1];
  const out = {state: 'OK', cat, name, asOf: snap.date, at: snap.at, videos: snap.n, shortsN: snap.ns, days7: week.length, nvErr: snap.nvErr || '',
    method: '유튜브 한국 인기 급상승 영상(' + name + ' 분야, 오늘 ' + snap.n + '개)의 제목·태그에서 키워드를 뽑아, 그 키워드가 들어간 영상들의 시간당 조회수(조회수 ÷ 게시 후 시간)를 합한 관심 지수로 순위를 매깁니다. 1위=100 상대값이며 유튜브 공식 검색어 순위가 아닙니다.',
    source: 'YouTube Data API v3 (인기 급상승 목록) · 네이버 검색광고 키워드도구(월 검색수)'};
  for (const s of ['all', 'shorts', 'long']) {
    out[s] = {daily: ytRanked(snap[s] || [], prev ? prev[s] : null, snap.nv), weekly: ytRanked(ytSum(week, s), wPrev.length ? ytSum(wPrev, s) : null, snap.nv),
      videos: snap['v' + s[0].toUpperCase() + s.slice(1)] || []};
  }
  return kwJson(out);
}
// cron: 오늘 스냅샷이 없는 분야를 만든다 (분야당 2~4단위)
async function ytCron(env) {
  if (!ytHas(env) || !env.BLOG) return 'yt: 키 없음';
  const today = ytKST(), done = [];
  for (const [cat] of YT_CATS) { if (await ytSnap(env, cat, today)) continue; try { const s = await ytSnapBuild(env, cat); done.push(cat + ':' + s.n); } catch (e) { done.push(cat + ':ERR'); } }
  return 'yt 스냅샷 ' + (done.join(' ') || '이미 있음');
}
const ytMed = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function ytSummary(vs) {
  const top = vs.slice(0, 20), now = Date.now();
  if (!top.length) return {n: 0};
  const vpd = top.map(v => v.views / Math.max(1, (now - (Date.parse(v.pub) || now)) / 86400000));
  const subs = top.map(v => v.subs).filter(x => x != null);
  const fresh = top.filter(v => now - (Date.parse(v.pub) || 0) < 30 * 86400000).length;
  const small = top.filter(v => v.subs != null && v.subs < 100000 && v.views >= Math.max(1000, v.subs)).length;
  const eng = top.filter(v => v.views > 0 && v.likes != null).map(v => (v.likes + (v.cmts || 0)) / v.views);
  const mVpd = ytMed(vpd), mSubs = subs.length ? ytMed(subs) : null;
  const D = Math.min(100, Math.log10(1 + mVpd) / Math.log10(1 + 10000) * 100);
  const C = mSubs == null ? 50 : Math.min(100, Math.log10(1 + mSubs) / Math.log10(1 + 1000000) * 100);
  const S = small / top.length * 100;
  const raw = Math.max(0, Math.min(100, 0.45 * D + 0.35 * (100 - C) + 0.2 * S));
  return {n: top.length, medViews: Math.round(ytMed(top.map(v => v.views))), medVpd: Math.round(mVpd), medSubs: mSubs == null ? null : Math.round(mSubs),
    freshPct: Math.round(fresh / top.length * 100), smallPct: Math.round(S), shortsPct: Math.round(top.filter(v => v.short).length / top.length * 100),
    engPct: eng.length ? Math.round(ytMed(eng) * 1000) / 10 : null, demand: Math.round(D), comp: Math.round(C), score: Math.max(1, Math.min(5, Math.round(1 + raw / 25)))};
}
async function ytAnalyze(env, q, ip) {
  if (!q) return {code: 400, body: {state: 'BAD_REQUEST', message: '키워드를 1~30자로 입력하세요.'}};
  if (!ytHas(env)) return {code: 503, body: {state: 'NOT_CONFIGURED', message: '유튜브 데이터 연결 준비 중입니다.'}};
  const key = new Request('https://dogubox.kr/__ytkw1?q=' + encodeURIComponent(q.toLowerCase()));
  const hit = await kwCacheGet(key); if (hit) { const b = await hit.json(); b.cache = 'HIT'; return {code: 200, body: b}; }
  if (ip && kwLimited(ip)) return {code: 429, body: {state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}};
  const qk = 'yt:q:' + ytKST();
  let used = 0; if (env.BLOG) { try { used = +(await env.BLOG.get(qk)) || 0; } catch (e) {} }
  if (used >= YT_DAY_MAX) return {code: 200, body: {state: 'QUOTA', message: '오늘 새 키워드 분석 한도(' + YT_DAY_MAX + '회)를 다 썼습니다. 이미 분석된 키워드는 계속 볼 수 있고, 내일 다시 열립니다.'}};
  if (env.BLOG) { try { await env.BLOG.put(qk, String(used + 1), {expirationTtl: 2 * 86400}); } catch (e) {} }
  const now = Date.now();
  let items;
  try { const s = await ytApi(env, 'search', {part: 'snippet', q, type: 'video', regionCode: 'KR', relevanceLanguage: 'ko', maxResults: '50', safeSearch: 'moderate'}); items = (s.items || []).map(x => x.id && x.id.videoId).filter(Boolean); }
  catch (e) { return {code: e.message === 'quotaExceeded' ? 200 : 502, body: {state: e.message === 'quotaExceeded' ? 'QUOTA' : 'PROVIDER_ERROR', reason: e.message || 'ERROR', message: e.message === 'quotaExceeded' ? '오늘 유튜브 조회 한도를 다 썼습니다. 내일 다시 열립니다.' : ''}}; }
  if (!items.length) { const b = {state: 'OK', q, videos: [], summary: {all: {n: 0}, shorts: {n: 0}, long: {n: 0}}, related: [], naver: [], fetchedAt: new Date().toISOString()}; await kwCachePut(key, b, 3600); return {code: 200, body: b}; }
  let vs;
  try { const j = await ytApi(env, 'videos', {part: 'snippet,statistics,contentDetails', id: items.join(','), hl: 'ko'}); const byId = {}; (j.items || []).forEach(v => { byId[v.id] = ytVid(v, now); }); vs = items.map(id => byId[id]).filter(Boolean); }
  catch (e) { return {code: 502, body: {state: 'PROVIDER_ERROR', reason: e.message || 'ERROR'}}; }
  const chIds = [...new Set(vs.map(v => v.cid).filter(Boolean))].slice(0, 50), subs = {};
  try { const j = await ytApi(env, 'channels', {part: 'statistics', id: chIds.join(',')}); (j.items || []).forEach(c => { const st = c.statistics || {}; subs[c.id] = st.hiddenSubscriberCount ? null : (+st.subscriberCount || 0); }); } catch (e) {}
  vs.forEach((v, i) => { v.rank = i + 1; v.subs = subs[v.cid] == null ? null : subs[v.cid]; v.ratio = v.subs ? Math.round(v.views / v.subs * 100) / 100 : null; v.vpd = Math.round(v.views / Math.max(1, (now - (Date.parse(v.pub) || now)) / 86400000)); });
  // 연관 키워드: 상위 영상 태그·제목에서 자주 나온 말 (검색어 자신 제외)
  const qn = q.replace(/\s+/g, '').toLowerCase(), freq = {};
  vs.slice(0, 30).forEach(v => ytTokens(v.t, v.tags).forEach(k => { if (k.replace(/\s+/g, '').toLowerCase() === qn) return; freq[k] = (freq[k] || 0) + 1; }));
  const related = Object.keys(freq).filter(k => freq[k] >= 2).sort((a, b) => freq[b] - freq[a]).slice(0, 20).map(k => ({kw: k, n: freq[k]}));
  let naver = [], nvState = 'UNMEASURED';
  if (env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET) {
    try { const want = [q, ...related.slice(0, 4).map(r => r.kw)].map(k => k.replace(/\s+/g, '')); const rows = await kwAdTool(env, want); const norm = s => String(s).replace(/\s+/g, '').toUpperCase(); const m = {}; rows.forEach(r => { m[norm(r.kw)] = r; });
      naver = want.map(k => { const r = m[norm(k)]; return r ? {kw: r.kw, total: r.total, pc: r.pc, mobile: r.mobile, lt10: r.lt10, comp: r.comp} : {kw: k, total: null}; }); nvState = 'MEASURED'; } catch (e) { nvState = 'UNMEASURED'; }
  }
  const strip = v => ({rank: v.rank, id: v.id, t: v.t, ch: v.ch, pub: v.pub, views: v.views, vpd: v.vpd, likes: v.likes, cmts: v.cmts, sec: v.sec, short: v.short, subs: v.subs, ratio: v.ratio});
  const body = {state: 'OK', q, fetchedAt: new Date().toISOString(), videos: vs.map(strip), related, naver, nvState,
    summary: {all: ytSummary(vs), shorts: ytSummary(vs.filter(v => v.short)), long: ytSummary(vs.filter(v => !v.short))},
    method: '유튜브 검색(한국, 관련도순) 상위 50개 영상 중 앞 20개로 계산. 수요=하루 조회수 중앙값(1만=100), 경쟁=채널 구독자 중앙값(100만=100), 작은 채널 성공률=구독자 10만 미만 채널이 구독자 수 이상 조회수를 낸 영상 비율. 기회 점수=1+4×(0.45×수요+0.35×(100−경쟁)+0.2×작은 채널 성공률)/100, 반올림.',
    source: 'YouTube Data API v3 · 네이버 검색광고 키워드도구', cache: 'MISS'};
  await kwCachePut(key, body, YT_KW_TTL);
  return {code: 200, body: body};
}
async function handleYtKw(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const r = await ytAnalyze(env, kwClean(url.searchParams.get('q')), request.headers.get('cf-connecting-ip') || 'x');
  return kwJson(r.body, r.code);
}
