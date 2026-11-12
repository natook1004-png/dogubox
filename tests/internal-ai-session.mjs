// 관리자 로그인(dgb_admin 쿠키)으로 /admin/ai/ 쓰기 — 토큰 없이도 열리고, 로그인 안 하면 막힌다.
// 실행: node tests/internal-ai-session.mjs
import assert from 'node:assert/strict';
import { handleInternalAi } from '../src/admin/internal-ai.mjs';

const kv = new Map();
const BLOG = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } };
const base = 'https://dogubox.kr';
const env = { ADMIN_PASSWORD: 'pw-for-test-123456', BLOG, AI: { run: async () => ({ response: '{}' }) } };
const call = (path, session, init) => handleInternalAi(new Request(base + path, init), env, new URL(base + path), { adminSessionOk: async () => session });

// 로그인 안 함
let r = await call('/admin/ai/', false);
assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/admin/');
assert.equal((await call('/admin/ai/api/usage', false)).status, 401);
assert.equal((await call('/api/admin/ai/usage', false)).status, 401);

// 로그인 함
r = await call('/admin/ai/', true);
assert.equal(r.status, 200);
const html = await r.text();
assert.ok(/noindex/.test(html));
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
new Function(js); // 문법 확인
assert.ok(js.includes("'/admin/ai/api'"));
r = await call('/admin/ai/api/usage', true);
assert.equal(r.status, 200);
// 쿠키 경로가 아닌 /api/admin/ai/* 는 여전히 토큰 필요(쿠키도 Path=/admin 이라 실리지 않음)
assert.equal((await call('/api/admin/ai/usage', true)).status, 401);

// 비밀번호도 토큰도 없으면 예전처럼 404
const r404 = await handleInternalAi(new Request(base + '/admin/ai/'), { BLOG }, new URL(base + '/admin/ai/'), { adminSessionOk: async () => true });
assert.equal(r404.status, 404);
console.log('internal-ai-session OK');
