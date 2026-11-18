// 근로계약서 서명 링크 API 시험 (KV는 메모리 흉내)
import {readFileSync} from 'node:fs';
const src = readFileSync(new URL('../src/esign/esign.js', import.meta.url), 'utf8');
const handleEsign = new Function(src + '\nreturn handleEsign;')();
const store = new Map();
const env = {USERS: {get: async k => store.has(k) ? store.get(k).v : null, put: async (k, v, o) => { store.set(k, {v, o}); }, delete: async k => { store.delete(k); }}};
const O = 'https://dogubox.kr';
const call = async (path, body, origin = O, ip = '1.2.3.4') => {
  const init = body ? {method: 'POST', headers: {'content-type': 'application/json', origin, 'cf-connecting-ip': ip}, body: JSON.stringify(body)} : {headers: {'cf-connecting-ip': ip}};
  const res = await handleEsign(new Request(O + path, init), env, new URL(O + path));
  return {status: res.status, j: await res.json(), h: res.headers};
};
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };

ok((await handleEsign(new Request(O + '/api/esign/new', {method: 'POST'}), {}, new URL(O + '/api/esign/new'))).status === 503, 'KV 없으면 503');
let r = await call('/api/esign/new', {ct: 'abc_-', iv: 'aaaaaaaaaaaaaaaa'});
ok(r.status === 200 && /^[A-Za-z0-9_-]{22}$/.test(r.j.id) && /^[A-Za-z0-9_-]{32}$/.test(r.j.admin), '만들기: id 22자·관리값 32자');
ok(r.h.get('cache-control') === 'no-store' && r.h.get('x-robots-tag') === 'noindex', '응답 no-store·noindex');
const {id, admin} = r.j;
const rec = JSON.parse(store.get('es:' + id).v);
ok(!('admin' in rec) && rec.ah && rec.ah !== admin && rec.exp - rec.at === 30 * 86400, '관리값 원문 저장 안 함, 30일 만료');
ok(store.get('es:' + id).o.expiration === rec.exp, 'KV 만료 시각 설정');
ok((await call('/api/esign/new', {ct: 'a b', iv: 'x'})).status === 400, '잘못된 암호문 거부');
ok((await call('/api/esign/new', {ct: 'abc', iv: 'x'}, 'https://evil.example')).status === 403, '다른 사이트에서 POST 거부');
r = await call('/api/esign/doc?id=' + id);
ok(r.status === 200 && r.j.ct === 'abc_-' && r.j.signed === false && !('ah' in r.j), '조회: 암호문만, 관리값 해시 안 내보냄');
ok((await call('/api/esign/doc?id=bad')).status === 400, '조회: 잘못된 id 400');
ok((await call('/api/esign/doc?id=AAAAAAAAAAAAAAAAAAAAAA')).status === 404, '조회: 없는 id 404');
r = await call('/api/esign/sign', {id, sct: 'sig_1', siv: 'bbbbbbbbbbbbbbbb'});
ok(r.status === 200 && r.j.sat > 0, '서명 저장');
r = await call('/api/esign/sign', {id, sct: 'sig_2', siv: 'bbbbbbbbbbbbbbbb'});
ok(r.status === 409, '서명은 한 번만(덮어쓰기 거부)');
r = await call('/api/esign/doc?id=' + id);
ok(r.j.signed === true && r.j.sct === 'sig_1', '조회: 첫 서명 유지');
ok((await call('/api/esign/del', {id, admin}, 'https://evil.example')).status === 403 && store.has('es:' + id), '다른 사이트에서 삭제 거부');
ok((await call('/api/esign/sign', {id, sct: 'x', siv: 'bbbbbbbbbbbbbbbb'}, 'https://evil.example')).status === 403, '다른 사이트에서 서명 거부');
ok((await call('/api/esign/del', {id, admin: 'A'.repeat(32)})).status === 403, '틀린 관리값으로 삭제 거부');
ok((await call('/api/esign/del', {id, admin})).status === 200 && !store.has('es:' + id), '관리값으로 삭제');
for (let i = 0; i < 29; i++) await call('/api/esign/new', {ct: 'abc', iv: 'aaaaaaaaaaaaaaaa'}, O, '9.9.9.9');
ok((await call('/api/esign/new', {ct: 'abc', iv: 'aaaaaaaaaaaaaaaa'}, O, '9.9.9.9')).status === 200, '하루 30번째까지 허용');
ok((await call('/api/esign/new', {ct: 'abc', iv: 'aaaaaaaaaaaaaaaa'}, O, '9.9.9.9')).status === 429, '31번째 거부');
ok([...store.keys()].filter(k => k.startsWith('es:rl:')).every(k => !k.includes('9.9.9.9') && store.get(k).o.expirationTtl === 172800), '접속 주소 원문 저장 안 함, 2일 만료');
ok((await call('/api/esign/new', {ct: 'a'.repeat(400001), iv: 'aaaaaaaaaaaaaaaa'})).status === 400, '너무 큰 암호문 거부');
if (fails) { console.error(fails + '건 실패'); process.exit(1); }
