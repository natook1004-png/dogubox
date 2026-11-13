// 장부 AI 자동 입력 — 응답 해석, 거래처·품목 맞추기, 합계 불일치, 키가 시트·서버로 나가지 않음.
// 실행: node tests/ledger-ai-fill.mjs
import { createRequire } from 'module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const AI = require('../assets/ledger-ai.js');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

let failed = 0;
function assert(cond, msg) {
  if (!cond) { failed++; console.error('FAIL ' + msg); }
  else console.log('ok ' + msg);
}
function eq(a, b, msg) { assert(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }

const KEY = 'dgb-test-gemini-key-not-a-real-secret-99';
const BRN = '1078100009';
const masters = {
  partners: [
    {id: 'C1', name: '한빛상사', brn: '107-81-00009', st: ''},
    {id: 'C2', name: '바다식품', brn: '', st: ''},
    {id: 'C3', name: '한빛유통', brn: '', st: ''},
    {id: 'Cx', name: '숨김거래처', brn: '', st: 'void'}
  ],
  products: [
    {id: 'I1', name: '볼펜', spec: '', st: ''},
    {id: 'I2', name: '노트', spec: 'A4', st: ''},
    {id: 'I3', name: '노트북', spec: '', st: ''},
    {id: 'Ix', name: '단종품', spec: '', st: 'void'}
  ]
};

const model = {
  readable: true,
  date: '2026-11-09',
  partnerName: '한 빛 상사',
  partnerBrn: '107-81-00009',
  vatMode: 'ex',
  supply: 10000,
  tax: 1000,
  total: 99999,
  lines: [
    {name: '볼펜', spec: '', qty: 10, price: 500, supply: 5000, tax: 500},
    {name: '미등록품', spec: 'A4', qty: 2, price: 2500, supply: 99999, tax: 500},
    {name: '<script>alert(1)</script>', spec: 'a<b', qty: 1, price: 100, supply: 100, tax: 10}
  ]
};

eq(AI.GEMINI_MODEL, 'gemini-3.8-flash', '모델 이름 상수');
eq(AI.NOTICE, 'AI 기능을 쓰면 올린 사진·PDF 내용이 사용자 키로 Google Gemini에 직접 전송됩니다. 도구박스 서버로는 보내지 않습니다.', '전송 안내 문구');
assert(AI.LIMIT_NOTE.indexOf('무료') >= 0, '무료 등급 한도 안내');

const draft = AI.draftFromModel(model, masters, 'stmt');
eq(draft.readable, true, '읽을 수 있는 문서');
eq(draft.date, '2026-11-09', '날짜');
eq(draft.vat, 'ex', '부가세 별도');
eq(draft.partner.match.id, 'C1', '사업자번호로 한빛상사');
eq(draft.partner.isNew, false, '맞는 거래처는 새로 만들지 않음');
eq(draft.partner.how, 'brn', '사업자번호 우선');
eq(draft.lines[0].product.match.id, 'I1', '볼펜은 품목 대장');
eq(draft.lines[0].product.isNew, false, '볼펜은 새 품목 아님');
eq(draft.lines[1].product.isNew, true, '미등록품은 새 품목');
eq(draft.lines[1].product.match, null, '미등록품은 대장 id 없음');
eq(draft.lines[2].name, '<script>alert(1)</script>', '품명 문자열 유지');
eq(draft.calc.total, 11110, '수량×단가 별도 합계 11110');
assert(draft.mismatch, '문서 합계와 줄 합계 불일치');
assert(draft.warnings.some(function (w) { return w.indexOf('11110') >= 0 && w.indexOf('99999') >= 0; }), '합계 불일치 경고');
assert(draft.warnings.some(function (w) { return w.indexOf('미등록품') >= 0 && w.indexOf('수량×단가') >= 0; }), '줄 공급가액 불일치 경고');

const byName = AI.draftFromModel({readable: true, date: '2026-11-01', partnerName: '(주)바다식품', lines: [{name: '노트', spec: 'A4', qty: 1, price: 1500, supply: 1500}]}, masters, 'quote');
eq(byName.partner.match.id, 'C2', '상호 정규화로 바다식품');
eq(byName.partner.how, 'name', '이름 일치');
eq(byName.lines[0].product.match.id, 'I2', '품명+규격');
eq(byName.mismatch, false, '합계가 맞으면 경고 없음');
assert(!byName.warnings.some(function (w) { return w.indexOf('줄 합계') >= 0; }), '일치 시 합계 경고 없음');

const fuzzy = AI.matchPartner('한빛', '', masters.partners);
eq(fuzzy.match, null, '한빛상사·한빛유통이 겹치면 맞추지 않음');
eq(fuzzy.how, 'fuzzy-many', '여러 후보면 보류');
const fresh = AI.draftFromModel({readable: true, partnerName: '없는거래처', total: 1100, lines: [{name: '새상품', qty: 1, price: 1000}]}, masters, 'po');
assert(fresh.partner.isNew, '없는 거래처는 새 거래처');
eq(fresh.partner.match, null, '없는 거래처 id 없음');
eq(fresh.lines[0].product.isNew, true, '없는 품목');
assert(AI.matchProduct('단종품', '', masters.products).match == null, '취소 품목은 맞추지 않음');

const unread = AI.draftFromModel({readable: false, lines: []}, masters, 'stmt');
eq(unread.readable, false, '읽지 못한 이미지');
assert(unread.warnings[0].indexOf('읽지 못했습니다') >= 0, '읽기 실패 문구');

const fenced = AI.parseModelJson('```json\n{"readable":true,"date":"2026-11-09"}\n```');
assert(fenced.ok && fenced.data.date === '2026-11-09', '코드펜스 JSON');
const wrapped = AI.draftFromResponse({candidates: [{content: {parts: [{text: JSON.stringify(model)}]}}]}, masters, 'stmt');
eq(wrapped.partner.match.id, 'C1', 'API 응답 껍질에서 초안');
const badWrap = AI.draftFromResponse({candidates: [{content: {parts: [{text: 'not-json'}]}}]}, masters, 'stmt');
eq(badWrap.readable, false, '깨진 JSON');

eq(AI.mimeOf({name: 'a.HEIC', type: ''}), 'image/heic', 'HEIC 확장자');
eq(AI.mimeOf({name: 'a.png', type: 'image/png'}), 'image/png', 'PNG');
eq(AI.mimeOf({name: 'a.pdf', type: 'application/pdf'}), 'application/pdf', 'PDF');
eq(AI.mimeOf({name: 'a.xlsx', type: ''}), '', '엑셀은 AI 경로가 아님');
eq(AI.mimeOf({name: 'a.docx', type: ''}), '', '워드는 AI 경로가 아님');
eq(AI.bufToB64(new Uint8Array([104, 105])), 'aGk=', 'base64');

const store = {};
assert(AI.saveKey(function (k, v) { store[k] = v; return true; }, KEY), '키 저장 호출');
eq(store[AI.KEY_NAME], KEY, '키는 지정한 저장소 키에만');
eq(AI.readKey(function (k) { return store[k]; }), KEY, '키 읽기');
AI.forgetKey(function (k) { delete store[k]; });
eq(AI.readKey(function (k) { return store[k]; }), '', '키 삭제');
assert(AI.keyProblem('short'), '짧은 키 거절');
assert(!AI.keyProblem(KEY), '정상 키 형식');

function mockFetch(routes) {
  const calls = [];
  function fetchFn(url, opts) {
    calls.push({url: url, opts: opts});
    const hit = routes(url, opts);
    return Promise.resolve({
      ok: hit.status >= 200 && hit.status < 300,
      status: hit.status,
      text: function () { return Promise.resolve(hit.body); }
    });
  }
  return {fetchFn: fetchFn, calls: calls};
}

const okFetch = mockFetch(function (url) {
  if (url.indexOf(':generateContent') < 0) return {status: 200, body: '{"name":"models/gemini-3.8-flash"}'};
  return {status: 200, body: JSON.stringify({candidates: [{content: {parts: [{text: JSON.stringify(model)}]}}]})};
});
const filled = await AI.runFill({
  key: KEY, mime: 'image/jpeg', dataB64: 'aaaa', docType: 'stmt', ourName: '도구상회',
  masters: masters, fetchFn: okFetch.fetchFn
});
assert(filled.ok, '모의 Gemini 성공');
eq(filled.draft.partner.match.id, 'C1', '모의 응답 거래처');
const sent = okFetch.calls[0];
assert(sent.url.indexOf('generativelanguage.googleapis.com') >= 0, '요청 호스트는 Google');
assert(sent.url.indexOf(KEY) < 0, '주소에 키 없음');
assert(sent.url.indexOf('dogubox') < 0, '도구박스 주소로 보내지 않음');
eq(sent.opts.headers['x-goog-api-key'], KEY, '키는 Gemini 헤더에만');
assert(sent.opts.body.indexOf(KEY) < 0, '요청 본문에 키 없음');
assert(JSON.stringify(filled.sheet).indexOf(KEY) < 0, '시트에 쓸 칸에 키 없음');
assert(JSON.stringify(filled.server).indexOf(KEY) < 0, '서버 이벤트에 키 없음');
eq(filled.server.t, 'ledger', '서버 이벤트는 사용 횟수 형식');
eq(filled.server.k, '', '서버 이벤트 꼬리에 키 없음');
assert(JSON.stringify(filled.draft).indexOf(KEY) < 0, '초안 객체에 키 없음');
assert(JSON.stringify(filled.request.body).indexOf(KEY) < 0, '돌려준 요청 본문에 키 없음');
assert(filled.sheet.some(function (c) { return String(c).indexOf('한빛상사') >= 0; }), '시트 칸에는 거래처 이름');
assert(filled.sheet.some(function (c) { return String(c).indexOf('<script>') >= 0; }), '시트 칸은 문자열이라 스크립트를 실행하지 않음');

const leakBody = JSON.stringify({error: {status: 'INVALID_ARGUMENT', message: 'API key not valid. Got ' + KEY}});
const badKey = AI.classify(400, leakBody, KEY);
eq(badKey.code, 'key', '잘못된 키');
assert(badKey.message.indexOf(KEY) < 0, '키 오류 문구에 키 없음');
assert(badKey.message.indexOf('올바르지 않습니다') >= 0, '키 오류는 한국어');
const quota = AI.classify(429, 'RESOURCE_EXHAUSTED ' + KEY, KEY);
eq(quota.code, 'quota', '429 한도');
assert(quota.message.indexOf('한도') >= 0 && quota.message.indexOf(KEY) < 0, '한도 문구에 키 없음');
eq(AI.classify(0, '', KEY).code, 'net', '네트워크 실패');
assert(AI.classify(0, KEY, KEY).message.indexOf(KEY) < 0, '네트워크 문구에 키 없음');

const quotaFetch = mockFetch(function () { return {status: 429, body: 'quota ' + KEY}; });
const quotaRes = await AI.runFill({key: KEY, mime: 'application/pdf', dataB64: 'bb', docType: 'rcpt', masters: masters, fetchFn: quotaFetch.fetchFn});
assert(!quotaRes.ok && quotaRes.error.code === 'quota', 'runFill 429');
assert(JSON.stringify(quotaRes).indexOf(KEY) < 0, '429 결과에 키 없음');

const netFetch = function () { return Promise.reject(new TypeError('Failed to fetch')); };
const netRes = await AI.runFill({key: KEY, mime: 'image/png', dataB64: 'cc', docType: 'quote', masters: masters, fetchFn: netFetch});
assert(!netRes.ok && netRes.error.code === 'net', 'fetch 거절은 연결 실패');
assert(netRes.error.message.indexOf(KEY) < 0, '연결 실패 문구에 키 없음');

const unreadFetch = mockFetch(function () { return {status: 200, body: JSON.stringify({candidates: [{content: {parts: [{text: '{"readable":false,"lines":[]}'}]}}]})}; });
const unreadRes = await AI.runFill({key: KEY, mime: 'image/jpeg', dataB64: 'dd', docType: 'stmt', masters: masters, fetchFn: unreadFetch.fetchFn});
assert(!unreadRes.ok && unreadRes.error.code === 'unread', '읽지 못한 응답');

const pingFetch = mockFetch(function () { return {status: 200, body: '{"name":"models/gemini-3.8-flash"}'}; });
const ping = await AI.ping(KEY, pingFetch.fetchFn);
assert(ping.ok, '연결 확인 성공');
assert(pingFetch.calls[0].url.indexOf(KEY) < 0, '연결 확인 주소에 키 없음');
eq(pingFetch.calls[0].opts.headers['x-goog-api-key'], KEY, '연결 확인 헤더');
assert(pingFetch.calls[0].url.indexOf(':generateContent') < 0, '연결 확인은 모델 조회');

const ledger = readFileSync(join(root, 'assets/ledger.js'), 'utf8');
assert(ledger.indexOf('dgb-ledger-gemini-key') < 0, 'ledger.js에 키 저장 이름 없음');
assert(ledger.indexOf(KEY) < 0, 'ledger.js에 테스트 키 없음');
assert(ledger.indexOf('DgbLedgerAi') >= 0, '장부가 AI 모듈을 씀');
assert(ledger.indexOf("['gemini'") < 0 && ledger.indexOf('geminiKey') < 0, '시트 열에 키 칸 없음');
var wire = ledger.slice(ledger.indexOf('function wireDocAi'), ledger.indexOf('function captureDoc'));
assert(wire.indexOf('commit(') < 0 && wire.indexOf('ev(') < 0 && wire.indexOf('api(') < 0, 'AI 채우기는 저장·전송 함수를 호출하지 않음');
assert(ledger.indexOf('function wipeLocal') >= 0 && /function wipeLocal\(\) \{[\s\S]{0,500}forgetKey/.test(ledger), '브라우저 지우기에 키 삭제');
assert(ledger.indexOf("ev('doc', '')") >= 0, '문서 저장 이벤트는 빈 꼬리');

const html = readFileSync(join(root, 'tools/ledger.html'), 'utf8');
assert(html.indexOf('ledger-ai.js') >= 0 && html.indexOf('AI로 채우기') < 0, 'AI 단추는 스크립트가 그리고 HTML 껍데기에는 키 없음');
assert(html.indexOf(KEY) < 0, 'HTML에 키 없음');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('all ok');
