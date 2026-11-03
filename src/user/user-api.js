// 도구박스 계정 저장 (선택 기능, 2026-11-01)
// - 구글 로그인(OAuth 2.0 + PKCE)은 "관심 키워드·선택 비교 목록 저장"에만 쓴다. 도구·키워드 분석은 로그인 없이 그대로.
// - 저장: KV USERS 'u:<uid>' = {email, fav, cmp, upd, created, seen}. uid = sha256('g:'+구글 sub) 앞 22자(구글 ID 원문은 저장 안 함).
//   마지막 저장·로그인 뒤 1년 동안 안 쓰면 KV가 자동 삭제(expirationTtl).
// - 세션: HMAC 서명 쿠키 dgb_u (HttpOnly·Secure·SameSite=Lax, 30일) + 화면용 표시 쿠키 dgb_li=1.
// - 필요한 설정: GOOGLE_CLIENT_ID(변수), GOOGLE_CLIENT_SECRET(비밀값), USERS(KV). 하나라도 없으면 NOT_CONFIGURED(503).
const USR_TTL = 30 * 86400;
const USR_KEEP = 365 * 86400;
const USR_ORIGIN = 'https://dogubox.kr';
const USR_REDIRECT = USR_ORIGIN + '/auth/google/callback';
const USR_FAV_MAX = 200, USR_CMP_MAX = 20, USR_TRACK_MAX = 50;
const usrEnc = new TextEncoder();
const USR_H = {'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin'};
const USR_CLR = ['dgb_u=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax', 'dgb_li=; Path=/; Max-Age=0; Secure; SameSite=Lax'];

function usrOn(env) { return !!(env && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.USERS); }
function usrJson(o, status, cookies) {
  const h = new Headers({'content-type': 'application/json; charset=utf-8', ...USR_H});
  (cookies || []).forEach(c => h.append('set-cookie', c));
  return new Response(JSON.stringify(o), {status: status || 200, headers: h});
}
function usrB64u(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function usrRand(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return usrB64u(a); }
async function usrSha(s) { return usrB64u(new Uint8Array(await crypto.subtle.digest('SHA-256', usrEnc.encode(s)))); }
async function usrHmac(env, msg) {
  const k = await crypto.subtle.importKey('raw', usrEnc.encode('dgb-user-session:' + env.GOOGLE_CLIENT_SECRET), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return usrB64u(new Uint8Array(await crypto.subtle.sign('HMAC', k, usrEnc.encode(msg))));
}
function usrCookie(req, name) { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)')); return m ? m[1] : ''; }
function usrEq(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function usrNext(n) { n = String(n || ''); return n.length < 200 && /^\/(?![\/\\])[A-Za-z0-9_\-\/.?=&%]*$/.test(n) ? n : '/keyword/saved/'; }
function usrSameOrigin(req) { const o = req.headers.get('origin'); return !o || o === USR_ORIGIN; }
async function usrSession(req, env) {
  const m = usrCookie(req, 'dgb_u').match(/^([A-Za-z0-9_-]{22})\.(\d{10,16})\.([A-Za-z0-9_-]{43})$/);
  if (!m || !(+m[2] > Date.now()) || +m[2] > Date.now() + USR_TTL * 1000 + 60000) return null;
  return usrEq(await usrHmac(env, m[1] + '.' + m[2]), m[3]) ? {uid: m[1]} : null;
}
async function usrGet(env, uid) { try { const v = await env.USERS.get('u:' + uid); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function usrPut(env, uid, rec) { return env.USERS.put('u:' + uid, JSON.stringify(rec), {expirationTtl: USR_KEEP}); }
const usrDay = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
function usrClean(o) {
  const cl = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const day = s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  const seen = new Set(), fav = [];
  for (const x of Array.isArray(o && o.fav) ? o.fav : []) {
    const k = cl(x && x.k).slice(0, 30); if (!k || seen.has(k)) continue; seen.add(k);
    const it = {k, memo: cl(x.memo).slice(0, 200), at: day(x.at)};
    if (typeof x.v0 === 'number' && isFinite(x.v0) && x.v0 >= 0 && x.v0 < 1e9) { it.v0 = Math.round(x.v0); it.v0at = day(x.v0at); }
    fav.push(it); if (fav.length >= USR_FAV_MAX) break;
  }
  const cmp = [...new Set((Array.isArray(o && o.cmp) ? o.cmp : []).map(x => cl(x).slice(0, 30)).filter(Boolean))].slice(0, USR_CMP_MAX);
  return {fav, cmp};
}
function usrPage(title, msg, status) {
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="robots" content="noindex"><title>' + title + ' · 도구박스</title>'
    + '<style>body{margin:0;background:#f6f8fc;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#172033}main{max-width:420px;margin:12vh auto;padding:28px;background:#fff;border:1px solid #dde3ec;border-radius:16px}h1{font-size:20px;margin:0 0 8px}p{color:#475569;line-height:1.6}a{color:#d0281c;font-weight:700}</style></head>'
    + '<body><main><h1>' + title + '</h1><p>' + msg + '</p><p><a href="/keyword/saved/">관심 키워드로 돌아가기</a></p></main></body></html>';
  return new Response(html, {status: status || 200, headers: {'content-type': 'text/html; charset=utf-8', ...USR_H}});
}

async function usrStart(env, url) {
  const next = usrNext(url.searchParams.get('next'));
  const state = usrRand(16), ver = usrRand(32), ch = await usrSha(ver);
  const q = new URLSearchParams({client_id: env.GOOGLE_CLIENT_ID, redirect_uri: USR_REDIRECT, response_type: 'code', scope: 'openid email',
    state, code_challenge: ch, code_challenge_method: 'S256', prompt: 'select_account'});
  return new Response(null, {status: 302, headers: {location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, ...USR_H,
    'set-cookie': 'dgb_os=' + state + '.' + ver + '.' + encodeURIComponent(next) + '; Path=/auth/; Max-Age=600; HttpOnly; Secure; SameSite=Lax'}});
}
async function usrCallback(req, env, url) {
  const c = usrCookie(req, 'dgb_os').split('.');
  const fail = (msg) => { const r = usrPage('로그인하지 못했습니다', msg, 400); r.headers.append('set-cookie', 'dgb_os=; Path=/auth/; Max-Age=0; HttpOnly; Secure; SameSite=Lax'); return r; };
  if (url.searchParams.get('error')) return fail('구글 로그인이 취소되었습니다. 관심 키워드는 이 기기에 그대로 있습니다.');
  const code = url.searchParams.get('code') || '', st = url.searchParams.get('state') || '';
  if (c.length !== 3 || !code || !usrEq(st, c[0])) return fail('로그인 요청이 만료되었습니다. 다시 시도해 주세요.');
  let j;
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: USR_REDIRECT, grant_type: 'authorization_code', code_verifier: c[1]})});
    if (!r.ok) return fail('구글 응답 오류(' + r.status + '). 잠시 후 다시 시도해 주세요.');
    j = await r.json();
  } catch (e) { return fail('구글에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'); }
  // id_token은 구글 토큰 주소에서 HTTPS로 직접 받은 것이라 서명 검증 대신 발급자·대상·만료만 확인(구글 OpenID 문서 기준)
  let p; try { p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(j.id_token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0)))); } catch (e) { return fail('구글 응답을 읽지 못했습니다.'); }
  if (p.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(p.iss) || !(p.exp * 1000 > Date.now()) || !p.sub) return fail('로그인 정보를 확인하지 못했습니다.');
  const uid = (await usrSha('g:' + p.sub)).slice(0, 22);
  const rec = (await usrGet(env, uid)) || {fav: [], cmp: [], upd: 0, created: usrDay()};
  rec.email = p.email_verified ? String(p.email || '').slice(0, 100) : ''; rec.seen = usrDay();
  await usrPut(env, uid, rec);
  const exp = String(Date.now() + USR_TTL * 1000), sig = await usrHmac(env, uid + '.' + exp);
  const h = new Headers({location: usrNext(decodeURIComponent(c[2] || '')), ...USR_H});
  h.append('set-cookie', 'dgb_u=' + uid + '.' + exp + '.' + sig + '; Path=/; Max-Age=' + USR_TTL + '; HttpOnly; Secure; SameSite=Lax');
  h.append('set-cookie', 'dgb_li=1; Path=/; Max-Age=' + USR_TTL + '; Secure; SameSite=Lax');
  h.append('set-cookie', 'dgb_os=; Path=/auth/; Max-Age=0; HttpOnly; Secure; SameSite=Lax');
  return new Response(null, {status: 303, headers: h});
}

// 관심 키워드 추적: 월 검색수(검색광고 키워드도구) + 최근 26주 주간 검색 관심(데이터랩, 키워드별 상대값) → 4주 추세
async function usrTrack(env, ks) {
  ks = [...new Set(ks)].slice(0, USR_TRACK_MAX);
  const order = ks.slice(), sorted = ks.slice().sort(), out = {};
  const norm = x => String(x).replace(/\s+/g, '').toUpperCase();
  const end = new Date(Date.now() - 86400000), start = new Date(end.getTime() - 26 * 7 * 86400000);
  const adOn = !!(env.NAVER_AD_CUSTOMER_ID && env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET), dlOn = !!(env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET);
  for (let i = 0; i < sorted.length; i += 5) {
    const g = sorted.slice(i, i + 5);
    const ck = new Request('https://dogubox.kr/__usrtrack1?k=' + encodeURIComponent(g.join(',')));
    const hit = await kwCacheGet(ck); if (hit) { Object.assign(out, await hit.json()); continue; }
    const res = {}; let partial = false; g.forEach(k => { res[k] = {k, vol: 'UNMEASURED', trend: 'UNMEASURED'}; });
    if (adOn) { try { const rows = await kwAdTool(env, g.map(k => k.replace(/\s+/g, '')));
      g.forEach(k => { const m = rows.find(x => norm(x.kw) === norm(k)); if (m) Object.assign(res[k], {vol: 'MEASURED', total: m.total, lt10: !!m.lt10}); else res[k].vol = 'NO_MATCH'; });
    } catch (e) { partial = true; } } else partial = true;
    if (dlOn) { try { const t = await kwNaver(env, '/search-trend/v1/search', {method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({startDate: kwDate(start), endDate: kwDate(end), timeUnit: 'week', keywordGroups: g.map(k => ({groupName: k, keywords: [k]}))})});
      (t.results || []).forEach(r => { if (!res[r.title]) return; const d = r.data || [], s = kwTrendSummary(d);
        Object.assign(res[r.title], {trend: s.direction === 'UNMEASURED' ? 'UNMEASURED' : 'MEASURED', dir: s.direction, chg: s.changePct == null ? null : s.changePct,
          spark: d.slice(-12).map(x => Math.round((Number(x.ratio) || 0) * 10) / 10)}); });
    } catch (e) { partial = true; } } else partial = true;
    await kwCachePut(ck, res, partial ? 600 : KW_TTL); Object.assign(out, res);
  }
  return order.map(k => out[k] || {k, vol: 'UNMEASURED', trend: 'UNMEASURED'});
}

async function handleUser(request, env, url) {
  const p = url.pathname, M = request.method;
  if (!usrOn(env)) return p.startsWith('/api/') ? usrJson({state: 'NOT_CONFIGURED', login: false}, 503) : usrPage('준비 중', '구글 계정 저장 기능을 준비하고 있습니다. 관심 키워드는 지금처럼 이 기기에 저장됩니다.', 503);
  if (p === '/auth/google' && M === 'GET') return usrStart(env, url);
  if (p === '/auth/google/callback' && M === 'GET') return usrCallback(request, env, url);
  if (M !== 'GET' && !usrSameOrigin(request)) return usrJson({state: 'FORBIDDEN'}, 403);
  if (p === '/auth/logout' && M === 'POST') { const h = new Headers({location: '/keyword/saved/', ...USR_H}); USR_CLR.forEach(c => h.append('set-cookie', c)); return new Response(null, {status: 303, headers: h}); }
  if (!p.startsWith('/api/user/')) return usrJson({state: 'NOT_FOUND'}, 404);
  const s = await usrSession(request, env);
  if (!s) return usrJson({state: 'LOGIN_REQUIRED', login: false}, 401, [USR_CLR[1]]);
  if (p === '/api/user/kw') {
    if (M === 'GET') { const r = (await usrGet(env, s.uid)) || {fav: [], cmp: [], upd: 0};
      return usrJson({state: 'OK', login: true, who: s.uid, email: r.email || '', fav: r.fav || [], cmp: r.cmp || [], upd: r.upd || 0}); }
    if (M === 'PUT') {
      if (!/^application\/json/.test(request.headers.get('content-type') || '')) return usrJson({state: 'BAD_REQUEST'}, 415);
      const txt = await request.text(); if (txt.length > 100000) return usrJson({state: 'TOO_LARGE'}, 413);
      let b; try { b = JSON.parse(txt); } catch (e) { return usrJson({state: 'BAD_REQUEST'}, 400); }
      const r = (await usrGet(env, s.uid)) || {created: usrDay()}, c = usrClean(b), now = Date.now();
      const upd = typeof b.upd === 'number' && b.upd > 0 && b.upd <= now + 60000 ? Math.round(b.upd) : now;
      Object.assign(r, c, {upd, seen: usrDay()}); await usrPut(env, s.uid, r);
      return usrJson({state: 'OK', upd, fav: r.fav.length, cmp: r.cmp.length});
    }
    return usrJson({state: 'METHOD_NOT_ALLOWED'}, 405);
  }
  if (p === '/api/user/track' && M === 'GET') {
    if (kwLimited('u:' + s.uid)) return usrJson({state: 'RATE_LIMITED'}, 429);
    const r = await usrGet(env, s.uid); const ks = ((r && r.fav) || []).map(x => x.k);
    if (!ks.length) return usrJson({state: 'OK', rows: []});
    return usrJson({state: 'OK', rows: await usrTrack(env, ks), max: USR_TRACK_MAX, total: ks.length, asOf: usrDay(),
      source: '네이버 검색광고 키워드도구(최근 한 달 검색수) · 데이터랩 검색어 트렌드(주간, 키워드별 상대값)'});
  }
  if (p === '/api/user/delete' && M === 'POST') { await env.USERS.delete('u:' + s.uid); return usrJson({state: 'OK', deleted: true}, 200, USR_CLR); }
  return usrJson({state: 'NOT_FOUND'}, 404);
}
