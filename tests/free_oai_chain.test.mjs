// node tests/free_oai_chain.test.mjs — 블로그·Q&A의 무료 AI 대체 순서(Groq → OpenRouter → GitHub Models) 시험
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../src/blog/blog.js', import.meta.url), 'utf8');
const start = src.indexOf('const FREE_OAI = ['), end = src.indexOf('async function bGemini(');
assert.ok(start > 0 && end > start, 'freeOaiChat 코드 찾기');
const calls = [];
const ctx = {
  AbortController, setTimeout, clearTimeout, String, JSON,
  fetch: async (url, init) => {
    calls.push({url, auth: init.headers.authorization});
    if (url.includes('groq')) return {ok: false, status: 429};
    if (url.includes('openrouter')) return {ok: true, json: async () => ({choices: [{message: {content: '{"a":1}'}}]})};
    return {ok: false, status: 500};
  },
};
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.freeOaiChat = freeOaiChat;', ctx);

const log = [];
const r = await ctx.freeOaiChat({GROQ_API_KEY: 'q', OPENROUTER_API_KEY: 'o', GITHUB_MODELS_TOKEN: 'g'}, 'sys', 'p', 100, log);
assert.equal(r.text, '{"a":1}');
assert.match(r.model, /^openrouter:/);
assert.deepEqual(calls.map(c => c.url.split('/')[2]), ['api.groq.com', 'openrouter.ai']);
assert.equal(calls[1].auth, 'Bearer o');
assert.ok(calls.every(c => !c.url.includes('key')), '키는 주소에 넣지 않음');

calls.length = 0;
assert.equal(await ctx.freeOaiChat({}, 's', 'p', 10, []), null);
assert.equal(calls.length, 0, '키가 없으면 부르지 않음');
console.log('free_oai_chain ok');

// 무료 AI 순환(2026-12-09): 쓸 때마다 시작 AI 가 한 칸씩
{
  const src2 = fs.readFileSync(new URL('../src/blog/blog.js', import.meta.url), 'utf8');
  const s = src2.indexOf('async function freeAiRR('), e = src2.indexOf('async function freeOaiChat(');
  const c2 = {String, parseInt};
  vm.createContext(c2);
  vm.runInContext(src2.slice(s, e) + '\nthis.freeAiRR = freeAiRR; this.rrOrder = rrOrder;', c2);
  const store = new Map();
  const env = {BLOG: {get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }}};
  const names = ['gemini', 'groq', 'openrouter', 'github-models', 'workers-ai'];
  const firsts = [];
  for (let i = 0; i < 6; i++) firsts.push(c2.rrOrder(names, await c2.freeAiRR(env))[0]);
  assert.deepEqual(firsts, ['gemini', 'groq', 'openrouter', 'github-models', 'workers-ai', 'gemini']);
  assert.equal(await c2.freeAiRR({}), 0, 'KV 없으면 Gemini 부터');
  console.log('round robin ok');
}
