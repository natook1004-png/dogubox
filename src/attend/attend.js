// 현장 출퇴근·출력일보 (2026-11-18)
// - 현장 설정(현장명·기준 시각·공지)과 출퇴근 기록(이름·출근/퇴근·사진·특이사항)은 브라우저에서 AES-GCM으로 암호화된 암호문만 받는다.
//   열쇠는 링크 # 뒤에만 있어 서버로 오지 않는다. 기록 시각(ts)은 서버 시계로 남겨 조작을 막는다.
// - 저장: D1(QNA 데이터베이스) att_site / att_punch. 현장은 만든 날부터 180일 뒤 지운다(요청 때마다 지난 것 정리).
// - 기록 목록은 관리값(admin)을 가진 관리자만 받는다. 근로자는 자기 기록만 자기 브라우저에 둔다.
// - 위치(GPS)는 받지 않는다(위치정보법 신고 확인 전).
const AT_TTL = 180 * 86400, AT_SITE_MAX = 20000, AT_PUNCH_MAX = 150000, AT_ROWS_MAX = 6000, AT_LIST_MAX = 500, AT_LIST_BYTES = 8e6, AT_SITE_BYTES = 40e6; // 목록은 한 번에 8MB까지 나눠 보냄, 현장당 암호문 합계 40MB (Grok 1차)
const AT_H = {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex'};
let atReady = false;
function atJson(o, status) { return new Response(JSON.stringify(o), {status: status || 200, headers: AT_H}); }
async function atDb(env) {
  if (atReady) return env.QNA;
  await env.QNA.batch([
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS att_site (id TEXT PRIMARY KEY, ah TEXT, ct TEXT, iv TEXT, at INTEGER, exp INTEGER, n INTEGER DEFAULT 0)'),
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS att_punch (rid INTEGER PRIMARY KEY AUTOINCREMENT, site TEXT, ts INTEGER, ct TEXT, iv TEXT)'),
    env.QNA.prepare('CREATE INDEX IF NOT EXISTS att_punch_site ON att_punch (site, ts)')]);
  try { await env.QNA.prepare('ALTER TABLE att_site ADD COLUMN bytes INTEGER DEFAULT 0').run(); } catch (e) {} // 이미 있으면 무시
  atReady = true; return env.QNA;
}
async function atLimit(env, req, kind, max) {
  if (!env.USERS) return true;
  const k = 'at:rl:' + kind + ':' + (await esSha('at-rl:' + kind + ':' + (req.headers.get('cf-connecting-ip') || 'x') + ':' + new Date().toISOString().slice(0, 10))).slice(0, 22);
  const n = +(await env.USERS.get(k) || 0); if (n >= max) return false;
  await env.USERS.put(k, String(n + 1), {expirationTtl: 2 * 86400}); return true;
}
async function atSite(db, id) { return await db.prepare('SELECT id, ah, ct, iv, at, exp, n, bytes FROM att_site WHERE id = ?').bind(id).first(); }
// 매시간 크론: 180일 지난 현장·기록을 지운다 (현장을 새로 만들 때만 지우던 것 보강, Grok 1차)
async function atCron(env) {
  if (!env || !env.QNA) return; const db = await atDb(env), now = Math.floor(Date.now() / 1000);
  await db.batch([db.prepare('DELETE FROM att_punch WHERE site IN (SELECT id FROM att_site WHERE exp < ?)').bind(now), db.prepare('DELETE FROM att_site WHERE exp < ?').bind(now)]);
}
async function atAdminOk(site, admin) { return site && esIsB64(admin, 40) && esEq(site.ah, await esSha('at-admin:' + admin)); }

async function handleAttend(request, env, url) {
  if (!env || !env.QNA) return atJson({state: 'NOT_CONFIGURED'}, 503);
  const p = url.pathname, M = request.method;
  if (M === 'POST') { const o = request.headers.get('origin'); if (o && o !== url.origin) return atJson({state: 'FORBIDDEN'}, 403); }
  const db = await atDb(env), now = Math.floor(Date.now() / 1000);
  if (p === '/api/att/site' && M === 'POST') {
    const b = await esBody(request, AT_SITE_MAX);
    if (!b || !esIsB64(b.ct, AT_SITE_MAX) || !esIsB64(b.iv, 24)) return atJson({state: 'BAD_INPUT'}, 400);
    if (!(await atLimit(env, request, 'site', 20))) return atJson({state: 'TOO_MANY'}, 429);
    // 지난 현장 정리
    await db.batch([db.prepare('DELETE FROM att_punch WHERE site IN (SELECT id FROM att_site WHERE exp < ?)').bind(now), db.prepare('DELETE FROM att_site WHERE exp < ?').bind(now)]);
    const id = esRand(16), admin = esRand(24);
    await db.prepare('INSERT INTO att_site (id, ah, ct, iv, at, exp, n) VALUES (?, ?, ?, ?, ?, ?, 0)').bind(id, await esSha('at-admin:' + admin), b.ct, b.iv, now, now + AT_TTL).run();
    return atJson({state: 'OK', id: id, admin: admin, exp: now + AT_TTL});
  }
  if (p === '/api/att/site' && M === 'GET') {
    const id = url.searchParams.get('id'); if (!esId(id)) return atJson({state: 'BAD_INPUT'}, 400);
    const s = await atSite(db, id); if (!s || s.exp < now) return atJson({state: 'NOT_FOUND'}, 404);
    return atJson({state: 'OK', ct: s.ct, iv: s.iv, at: s.at, exp: s.exp, now: now});
  }
  if (p === '/api/att/site/update' && M === 'POST') {
    const b = await esBody(request, AT_SITE_MAX);
    if (!b || !esId(b.id) || !esIsB64(b.ct, AT_SITE_MAX) || !esIsB64(b.iv, 24)) return atJson({state: 'BAD_INPUT'}, 400);
    const s = await atSite(db, b.id); if (!s || s.exp < now) return atJson({state: 'NOT_FOUND'}, 404);
    if (!(await atAdminOk(s, b.admin))) return atJson({state: 'FORBIDDEN'}, 403);
    await db.prepare('UPDATE att_site SET ct = ?, iv = ? WHERE id = ?').bind(b.ct, b.iv, b.id).run();
    return atJson({state: 'OK'});
  }
  if (p === '/api/att/site/del' && M === 'POST') {
    const b = await esBody(request, 500);
    if (!b || !esId(b.id)) return atJson({state: 'BAD_INPUT'}, 400);
    const s = await atSite(db, b.id); if (!s) return atJson({state: 'OK'});
    if (!(await atAdminOk(s, b.admin))) return atJson({state: 'FORBIDDEN'}, 403);
    await db.batch([db.prepare('DELETE FROM att_punch WHERE site = ?').bind(b.id), db.prepare('DELETE FROM att_site WHERE id = ?').bind(b.id)]);
    return atJson({state: 'OK'});
  }
  if (p === '/api/att/punch' && M === 'POST') {
    const b = await esBody(request, AT_PUNCH_MAX);
    if (!b || !esId(b.id) || !esIsB64(b.ct, AT_PUNCH_MAX) || !esIsB64(b.iv, 24)) return atJson({state: 'BAD_INPUT'}, 400);
    const s = await atSite(db, b.id); if (!s || s.exp < now) return atJson({state: 'NOT_FOUND'}, 404);
    if (s.n >= AT_ROWS_MAX || (+s.bytes || 0) + b.ct.length > AT_SITE_BYTES) return atJson({state: 'FULL'}, 409);
    if (!(await atLimit(env, request, 'punch', 300))) return atJson({state: 'TOO_MANY'}, 429);
    await db.batch([db.prepare('INSERT INTO att_punch (site, ts, ct, iv) VALUES (?, ?, ?, ?)').bind(b.id, now, b.ct, b.iv), db.prepare('UPDATE att_site SET n = n + 1, bytes = COALESCE(bytes, 0) + ? WHERE id = ?').bind(b.ct.length + b.iv.length, b.id)]);
    return atJson({state: 'OK', ts: now});
  }
  if (p === '/api/att/list' && M === 'POST') {
    const b = await esBody(request, 500);
    if (!b || !esId(b.id)) return atJson({state: 'BAD_INPUT'}, 400);
    const s = await atSite(db, b.id); if (!s || s.exp < now) return atJson({state: 'NOT_FOUND'}, 404);
    if (!(await atAdminOk(s, b.admin))) return atJson({state: 'FORBIDDEN'}, 403);
    const from = Math.max(0, Math.floor(+b.from || 0)), to = Math.floor(+b.to || now + 86400);
    const after = Math.max(0, Math.floor(+b.after || 0));
    const r = await db.prepare('SELECT rid, ts, ct, iv FROM att_punch WHERE site = ? AND ts >= ? AND ts < ? AND rid > ? ORDER BY rid LIMIT ?').bind(b.id, from, to, after, AT_LIST_MAX).all();
    const rs = (r && r.results) || [], out = []; let size = 0;
    for (const x of rs) { size += String(x.ct).length + String(x.iv).length; if (size > AT_LIST_BYTES && out.length) break; out.push({ts: x.ts, ct: x.ct, iv: x.iv, rid: x.rid}); }
    const more = out.length < rs.length || rs.length === AT_LIST_MAX; // 남은 것은 after=next로 이어 받는다
    return atJson({state: 'OK', rows: out, more: more, next: out.length ? out[out.length - 1].rid : after, now: now});
  }
  return atJson({state: 'NOT_FOUND'}, 404);
}
