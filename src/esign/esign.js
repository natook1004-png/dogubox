// 근로계약서 서명 링크 (2026-11-18)
// - 계약서 내용은 브라우저에서 AES-GCM으로 암호화한 뒤에만 서버로 온다. 열쇠는 링크의 # 뒤(fragment)에만 있어 서버로 전송되지 않는다.
//   → 서버(KV)에는 읽을 수 없는 암호문·서명 시각만 남는다. 주민등록번호 칸은 화면에 아예 없다.
// - 저장: KV USERS 'es:<id>' = {ct, iv, ah(관리 토큰 해시), at, exp, sct?, siv?, sat?}. 30일 뒤 KV가 자동 삭제.
// - API: POST /api/esign/new · GET /api/esign/doc?id= · POST /api/esign/sign(한 번만) · POST /api/esign/del(관리 토큰)
// - 남용 방지: 접속 주소를 되돌릴 수 없게 바꾼 값으로 하루 만들기 30건까지(KV, 2일 뒤 자동 삭제).
const ES_TTL = 30 * 86400;
const ES_CT_MAX = 400000, ES_SIG_MAX = 300000, ES_DAY_MAX = 30;
const ES_H = {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex'};
const esEnc = new TextEncoder();
function esJson(o, status) { return new Response(JSON.stringify(o), {status: status || 200, headers: ES_H}); }
function esB64u(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function esRand(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return esB64u(a); }
async function esSha(s) { return esB64u(new Uint8Array(await crypto.subtle.digest('SHA-256', esEnc.encode(s)))); }
function esEq(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function esIsB64(s, max) { return typeof s === 'string' && s.length > 0 && s.length <= max && /^[A-Za-z0-9_-]+$/.test(s); }
function esId(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{22}$/.test(s); }
async function esBody(req, max) {
  const len = +(req.headers.get('content-length') || 0); if (len > max + 2000) return null;
  const t = await req.text(); if (t.length > max + 2000) return null;
  try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
}
async function esGet(env, id) { try { const v = await env.USERS.get('es:' + id); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
async function esPut(env, id, rec) { await env.USERS.put('es:' + id, JSON.stringify(rec), {expiration: rec.exp}); }

async function handleEsign(request, env, url) {
  if (!env || !env.USERS) return esJson({state: 'NOT_CONFIGURED'}, 503);
  const p = url.pathname, M = request.method;
  if (M === 'POST') { const o = request.headers.get('origin'); if (o && o !== url.origin) return esJson({state: 'FORBIDDEN'}, 403); }
  if (p === '/api/esign/new' && M === 'POST') {
    const b = await esBody(request, ES_CT_MAX);
    if (!b || !esIsB64(b.ct, ES_CT_MAX) || !esIsB64(b.iv, 24)) return esJson({state: 'BAD_INPUT'}, 400);
    const ipk = 'es:rl:' + (await esSha('es-rl:' + (request.headers.get('cf-connecting-ip') || 'x') + ':' + new Date().toISOString().slice(0, 10))).slice(0, 22);
    const n = +(await env.USERS.get(ipk) || 0);
    if (n >= ES_DAY_MAX) return esJson({state: 'TOO_MANY'}, 429);
    await env.USERS.put(ipk, String(n + 1), {expirationTtl: 2 * 86400});
    const id = esRand(16), admin = esRand(24), now = Math.floor(Date.now() / 1000);
    const rec = {v: 1, ct: b.ct, iv: b.iv, ah: await esSha('es-admin:' + admin), at: now, exp: now + ES_TTL};
    await esPut(env, id, rec);
    return esJson({state: 'OK', id: id, admin: admin, exp: rec.exp});
  }
  if (p === '/api/esign/doc' && M === 'GET') {
    const id = url.searchParams.get('id'); if (!esId(id)) return esJson({state: 'BAD_INPUT'}, 400);
    const r = await esGet(env, id); if (!r) return esJson({state: 'NOT_FOUND'}, 404);
    return esJson({state: 'OK', ct: r.ct, iv: r.iv, at: r.at, exp: r.exp, signed: !!r.sct, sct: r.sct || '', siv: r.siv || '', sat: r.sat || 0});
  }
  if (p === '/api/esign/sign' && M === 'POST') {
    const b = await esBody(request, ES_SIG_MAX);
    if (!b || !esId(b.id) || !esIsB64(b.sct, ES_SIG_MAX) || !esIsB64(b.siv, 24)) return esJson({state: 'BAD_INPUT'}, 400);
    const r = await esGet(env, b.id); if (!r) return esJson({state: 'NOT_FOUND'}, 404);
    if (r.sct) return esJson({state: 'ALREADY_SIGNED', sat: r.sat}, 409);
    if (r.exp && r.exp - Math.floor(Date.now() / 1000) < 90) return esJson({state: 'EXPIRED'}, 410); // 만료 직전이면 KV expiration 오류 대신 만료로 (Grok 1차)
    r.sct = b.sct; r.siv = b.siv; r.sat = Math.floor(Date.now() / 1000);
    try { await esPut(env, b.id, r); } catch (e) { return esJson({state: 'RETRY'}, 503); }
    return esJson({state: 'OK', sat: r.sat});
  }
  if (p === '/api/esign/del' && M === 'POST') {
    const b = await esBody(request, 500);
    if (!b || !esId(b.id) || !esIsB64(b.admin, 40)) return esJson({state: 'BAD_INPUT'}, 400);
    const r = await esGet(env, b.id); if (!r) return esJson({state: 'OK'});
    if (!esEq(r.ah, await esSha('es-admin:' + b.admin))) return esJson({state: 'FORBIDDEN'}, 403);
    await env.USERS.delete('es:' + b.id);
    return esJson({state: 'OK'});
  }
  return esJson({state: 'NOT_FOUND'}, 404);
}
