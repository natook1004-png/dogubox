// 운영자 전용 방문 통계 (/admin/). 2026-10-01 Claude.
// - 비밀번호: Worker Secret ADMIN_PASSWORD (12자 이상). 없으면 관리 페이지 비활성(503).
// - 통계: Worker Secret CF_ANALYTICS_TOKEN (Account Analytics Read). 없으면 NOT_CONFIGURED 표시.
// - 세션: HMAC 서명 쿠키, HttpOnly·Secure·SameSite=Strict·Path=/admin, 12시간.
// - 이 경로는 사이트맵·메뉴·robots에 노출하지 않고 noindex를 보낸다. 관리 페이지에는
//   외부 스크립트를 막는 CSP를 걸어 운영자 방문이 Web Analytics에 집계되지 않게 한다.
const ADMIN_TTL = 12 * 3600;
const ADMIN_MIN_PW = 12;
const ADMIN_FAILS = new Map();
const ADMIN_H = {
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob: https:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};
const admEnc = new TextEncoder();
async function admMac(key, msg) {
  const k = await crypto.subtle.importKey('raw', admEnc.encode(key), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, admEnc.encode(msg)));
}
function admEq(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}
const admHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
async function admSessionOk(request, pw) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)dgb_admin=(\d{10,16})\.([a-f0-9]{64})(?:;|$)/);
  if (!m) return false;
  const exp = Number(m[1]), now = Date.now();
  if (!(exp > now) || exp > now + ADMIN_TTL * 1000 + 60000) return false;
  const sig = admHex(await admMac('dgb-session-v1:' + pw, m[1]));
  return admEq(admEnc.encode(sig), admEnc.encode(m[2]));
}
function admPage(body, status = 200, extra = {}) {
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="robots" content="noindex,nofollow"><title>도구박스 방문 통계 · 운영자</title><style>' + ADMIN_CSS + '.adm-login{max-width:380px;width:calc(100% - 32px);box-sizing:border-box;margin:12vh auto;padding:28px;background:#fff;border:1px solid #d5e1de;border-radius:16px}.adm-login input{width:100%;padding:12px;font:inherit;border:1px solid #c5d4d1;border-radius:10px;margin:8px 0 14px}.adm-login button,.adm-out button{background:#193e3a;color:#fff;border:0;border-radius:10px;padding:12px 16px;font:inherit;cursor:pointer}.adm-login button{width:100%}.adm-err{color:#b42318}.adm-out{display:inline}.adm-out button{background:#5b6f6c;padding:8px 12px;font-size:14px}</style></head><body class="dogubox-body">' + body + '</body></html>';
  return new Response(html, {status, headers: {'content-type': 'text/html; charset=utf-8', ...ADMIN_H, ...extra}});
}
function admLogin(msg, status = 200) {
  return admPage('<main class="adm-login"><h1 style="font-size:22px;margin:0 0 6px">운영자 로그인</h1><p class="dogubox-note">도구박스 방문 통계는 운영자만 볼 수 있습니다.</p>' + (msg ? '<p class="adm-err" role="alert">' + msg + '</p>' : '') + '<form method="post" action="/admin/login"><label for="pw">비밀번호</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><button type="submit">로그인</button></form></main>', status);
}
function admEsc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function admDash(request, env) {
  const cookie=request.headers.get('cookie');
  const ip=safeClientIp(request.headers.get('cf-connecting-ip'));
  const label=optOutButtonLabel(cookie);
  const status=optOutStatusText(cookie, request.headers.get('cf-connecting-ip'), env&&env.ANALYTICS_EXCLUDE_IPS);
  const ipLine=ip?'<p class="dogubox-note">이 접속 주소: '+admEsc(ip)+'. QA에 쓰는 컴퓨터의 주소를 빼려면 Cloudflare 대시보드 변수 ANALYTICS_EXCLUDE_IPS에 넣습니다. 저장소에는 적지 않습니다.</p>':'';
  return admPage('<main class="dogubox-shell"><header class="dogubox-heading"><div><a href="/">← 도구박스</a><p class="dogubox-eyebrow">운영자 전용 · 무료도구.kr / dogubox.kr</p><h1>방문 통계</h1><p><a href="/admin/blog/">블로그 관리 →</a> · <a href="/admin/ai/">내부 AI 초안 →</a></p><p>Cloudflare Web Analytics · 봇 제외 · 이 페이지 방문은 집계되지 않습니다</p><p class="dogubox-note">'+admEsc(status)+'</p>'+ipLine+'</div><div><form class="adm-out" method="post" action="/admin/analytics-optout"><button type="submit">'+admEsc(label)+'</button></form> <button type="button" data-dogubox-refresh>새로고침</button> <form class="adm-out" method="post" action="/admin/logout"><button type="submit">로그아웃</button></form></div></header><section id="doguboxMetrics" data-dogubox-detail aria-label="도구박스 통계"><p role="status">통계 조회 중…</p></section><footer><p>읽기 전용 화면입니다. 사이트 설정·배포를 바꾸지 않습니다. 방문 횟수는 고유 방문자 수가 아닙니다.</p></footer></main><script>' + ADMIN_UI_FUNNEL + '</script><script>' + ADMIN_UI_ANALYTICS + '</script>');
}
// 브라우저가 보내는 Sec-Fetch-Site를 우선 사용한다. 없으면 Origin으로 판단한다.
// (referrer-policy가 no-referrer면 Chrome이 폼 POST에 Origin: null을 보내므로 same-origin 정책을 쓴다)
function admSameOrigin(request, url) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const o = request.headers.get('origin');
  return !o || o === url.origin;
}
async function handleAdmin(request, env, url) {
  const p = url.pathname;
  if (p === '/admin') return Response.redirect(url.origin + '/admin/', 301);
  const pw = typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD : '';
  if (pw.length < ADMIN_MIN_PW) return admPage('<main class="adm-login"><h1 style="font-size:22px">관리 페이지 설정 전</h1><p class="dogubox-note">운영자 비밀번호(ADMIN_PASSWORD)가 아직 등록되지 않았습니다.</p></main>', 503);
  if (p === '/admin/login') {
    if (request.method !== 'POST') return Response.redirect(url.origin + '/admin/', 303);
    if (!admSameOrigin(request, url)) return admLogin('잘못된 요청입니다.', 403);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown', now = Date.now();
    const f = ADMIN_FAILS.get(ip);
    if (f && now - f.t < 900000 && f.n >= 5) return admLogin('로그인 시도가 너무 많습니다. 15분 뒤 다시 시도하세요.', 429);
    const raw = await request.text();
    if (raw.length > 2048) return admLogin('잘못된 요청입니다.', 413);
    const given = new URLSearchParams(raw).get('password') || '';
    const ok = admEq(await admMac('dgb-login-v1', given), await admMac('dgb-login-v1', pw));
    if (!ok) {
      if (ADMIN_FAILS.size > 500) ADMIN_FAILS.clear();
      ADMIN_FAILS.set(ip, f && now - f.t < 900000 ? {n: f.n + 1, t: f.t} : {n: 1, t: now});
      await new Promise(r => setTimeout(r, 800));
      return admLogin('비밀번호가 맞지 않습니다.', 401);
    }
    ADMIN_FAILS.delete(ip);
    const exp = String(now + ADMIN_TTL * 1000);
    const sig = admHex(await admMac('dgb-session-v1:' + pw, exp));
    return new Response(null, {status: 303, headers: {location: '/admin/', ...ADMIN_H, 'set-cookie': 'dgb_admin=' + exp + '.' + sig + '; Path=/admin; Max-Age=' + ADMIN_TTL + '; HttpOnly; Secure; SameSite=Strict'}});
  }
  if (p === '/admin/logout') {
    if (request.method !== 'POST' || !admSameOrigin(request, url)) return Response.redirect(url.origin + '/admin/', 303);
    return new Response(null, {status: 303, headers: {location: '/admin/', ...ADMIN_H, 'set-cookie': 'dgb_admin=; Path=/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict'}});
  }
  const authed = await admSessionOk(request, pw);
  if (p === '/admin/analytics-optout') {
    if (request.method !== 'POST' || !admSameOrigin(request, url)) return Response.redirect(url.origin + '/admin/', 303);
    if (!authed) return Response.redirect(url.origin + '/admin/', 303);
    const on = readCookie(request.headers.get('cookie'), 'dg_noanalytics') === '1';
    return new Response(null, {status: 303, headers: {location: '/admin/', ...ADMIN_H, 'set-cookie': optOutCookie(!on), 'clear-site-data': '"cache"'}});
  }
  if (p === '/admin/api/stats') {
    if (!authed) return Response.json({error: 'LOGIN_REQUIRED'}, {status: 401, headers: ADMIN_H});
    if (request.method !== 'GET') return Response.json({error: 'METHOD_NOT_ALLOWED'}, {status: 405, headers: {...ADMIN_H, allow: 'GET'}});
    return Response.json(await read(env), {headers: ADMIN_H});
  }
  if (p === '/admin/') return authed ? admDash(request, env) : admLogin('');
  if (p === '/admin/blog' || p.startsWith('/admin/blog/')) return p === '/admin/blog' ? Response.redirect(url.origin + '/admin/blog/', 301) : handleBlogAdmin(request, env, url, authed);
  return admPage('<main class="adm-login"><p>없는 페이지입니다. <a href="/admin/">통계로 이동</a></p></main>', 404);
}
