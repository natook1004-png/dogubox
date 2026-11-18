// 장부 데모: 재고 0 미만 경고, 판매·구매 목록 합계가 전환 원본을 빼는지.
// 실행: node tests/ledger-stock-list.mjs
// 필요: node, google-chrome. 의존 패키지 없음.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chromeBin = process.env.CHROME || 'google-chrome';
const artDir = process.env.ARTIFACTS || '/opt/cursor/artifacts';

const emptyMeta = {name: '테스트상회', brn: '', ceo: '', addr: '', biz: '', item: '', tel: '', email: '', bank: '', schema: '1'};
const partner = {id: 'C1', kind: 'both', name: '한빛상사', brn: '', ceo: '', contact: '', tel: '', email: '', addr: '', term: 0, memo: '', st: '', at: '2026-11-01', biz: '', item: ''};
const product = {id: 'I1', code: '', name: '테스트품목', spec: '', unit: '개', cost: 500, price: 1000, open: 2, safe: 10, memo: '', st: ''};
function doc(o) { return Object.assign({vat: 'ex', src: '', st: '', due: '', memo: '', title: '', sub: '', wname: '', wtel: '', rname: '', rtel: ''}, o); }
function line(did, qty, price, sup, tax) { return {did: did, n: 1, prod: 'I1', name: '테스트품목', spec: '', qty: qty, price: price, sup: sup, tax: tax}; }
function book(extra) {
  return Object.assign({meta: emptyMeta, partners: [partner], products: [product], docs: [], lines: [], pays: [], adj: [], cal: [], ex: []}, extra);
}
const listSeed = book({
  docs: [
    doc({id: 'Q1', type: 'quote', no: 'Q-1', date: '2026-11-01', pid: 'C1', pname: '한빛상사', sup: 3000, tax: 300, total: 3300, st: 'done'}),
    doc({id: 'S1', type: 'stmt', no: 'S-1', date: '2026-11-02', pid: 'C1', pname: '한빛상사', sup: 3000, tax: 300, total: 3300, src: 'Q1', due: '2026-11-02'}),
    doc({id: 'Q2', type: 'quote', no: 'Q-2', date: '2026-11-03', pid: 'C1', pname: '한빛상사', sup: 1000, tax: 100, total: 1100}),
    doc({id: 'P1', type: 'po', no: 'P-1', date: '2026-11-01', pid: 'C1', pname: '한빛상사', sup: 3000, tax: 300, total: 3300, st: 'done'}),
    doc({id: 'R1', type: 'rcpt', no: 'R-1', date: '2026-11-02', pid: 'C1', pname: '한빛상사', sup: 3000, tax: 300, total: 3300, src: 'P1'})
  ],
  lines: [line('Q1', 3, 1000, 3000, 300), line('S1', 3, 1000, 3000, 300), line('Q2', 1, 1000, 1000, 100), line('P1', 3, 1000, 3000, 300), line('R1', 3, 1000, 3000, 300)]
});
const stockSeed = book({
  docs: [doc({id: 'Q1', type: 'quote', no: 'Q-1', date: '2026-11-08', pid: 'C1', pname: '한빛상사', sup: 3000, tax: 300, total: 3300})],
  lines: [line('Q1', 3, 1000, 3000, 300)]
});

function fail(m) { throw new Error(m); }
function assert(cond, m) { if (!cond) fail(m); }

const server = http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (u.pathname === '/ledger' || u.pathname === '/ledger/') {
    let html = fs.readFileSync(path.join(root, 'tools/ledger.html'), 'utf8');
    html = html.replace(/<link[^>]*>/g, '').replace('{{asset:ledger.js}}', '/assets/ledger.js');
    html = '<!doctype html><meta charset="utf-8"><title>장부</title>' + html;
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(html); return;
  }
  if (u.pathname === '/assets/ledger.js') {
    res.writeHead(200, {'content-type': 'text/javascript; charset=utf-8'});
    res.end(fs.readFileSync(path.join(root, 'assets/ledger.js'))); return;
  }
  res.writeHead(404); res.end('no');
});

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let seq = 0; const wait = new Map(); const onEv = [];
  const ready = new Promise(function (res, rej) { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  ws.addEventListener('message', function (ev) {
    const msg = JSON.parse(ev.data);
    if (msg.id && wait.has(msg.id)) { const p = wait.get(msg.id); wait.delete(msg.id); msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result); }
    else if (msg.method) onEv.slice().forEach(function (fn) { fn(msg); });
  });
  function send(method, params, sessionId) {
    const id = ++seq;
    return new Promise(function (res, rej) { wait.set(id, {res: res, rej: rej}); ws.send(JSON.stringify({id: id, method: method, params: params || {}, sessionId: sessionId})); });
  }
  return {ready: ready, send: send, on: function (fn) { onEv.push(fn); return function () { const i = onEv.indexOf(fn); if (i >= 0) onEv.splice(i, 1); }; }, close: function () { ws.close(); }};
}

async function shot(session, file) {
  const r = await session.send('Page.captureScreenshot', {format: 'png'});
  fs.mkdirSync(artDir, {recursive: true});
  fs.writeFileSync(path.join(artDir, file), Buffer.from(r.data, 'base64'));
}

async function main() {
  await new Promise(function (res) { server.listen(0, '127.0.0.1', res); });
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;
  const profile = fs.mkdtempSync('/tmp/ledger-chrome-');
  const chrome = spawn(chromeBin, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {stdio: ['ignore', 'pipe', 'pipe']});
  let dbg = '';
  await new Promise(function (res, rej) {
    const t = setTimeout(function () { rej(new Error('chrome debug port timeout')); }, 15000);
    chrome.stderr.on('data', function (b) { const m = /DevTools listening on (ws:\/\/\S+)/.exec(String(b)); if (m) { dbg = m[1]; clearTimeout(t); res(); } });
    chrome.on('exit', function (c) { rej(new Error('chrome exited ' + c)); });
  });
  const browser = cdp(dbg);
  await browser.ready;
  const created = await browser.send('Target.createTarget', {url: 'about:blank'});
  const attached = await browser.send('Target.attachToTarget', {targetId: created.targetId, flatten: true});
  const sid = attached.sessionId;
  const page = {send: function (m, p) { return browser.send(m, p, sid); }};
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 900, deviceScaleFactor: 1, mobile: false});
  const dialogs = [];
  let dialogWait = null;
  browser.on(function (msg) {
    if (msg.sessionId !== sid || msg.method !== 'Page.javascriptDialogOpening') return;
    dialogs.push(msg.params.message || '');
    if (dialogWait) { const fn = dialogWait; dialogWait = null; fn(msg.params.message || ''); }
  });
  function nextDialog(ms) {
    return new Promise(function (res, rej) {
      const t = setTimeout(function () { dialogWait = null; rej(new Error('dialog timeout')); }, ms || 4000);
      dialogWait = function (message) { clearTimeout(t); res(message); };
    });
  }
  async function noDialog(fn) {
    const n = dialogs.length;
    await fn();
    await new Promise(function (r) { setTimeout(r, 400); });
    if (dialogs.length !== n) fail('예상치 않은 확인 창: ' + dialogs[dialogs.length - 1]);
  }
  await page.send('Page.addScriptToEvaluateOnNewDocument', {source:
    'var s=new URLSearchParams(location.search).get("seed");' +
    'var data=s==="list"?' + JSON.stringify(listSeed) + ':' + JSON.stringify(stockSeed) + ';' +
    'localStorage.setItem("dgb-ledger-demo-v1", JSON.stringify(data));' +
    'localStorage.setItem("dgb-ledger-mode","demo");'
  });
  async function open(seed, hash) {
    const loaded = new Promise(function (res) {
      const off = browser.on(function (msg) { if (msg.sessionId === sid && msg.method === 'Page.loadEventFired') { off(); res(); } });
    });
    await page.send('Page.navigate', {url: base + '/ledger/?seed=' + seed + (hash || '')});
    await loaded;
    await page.send('Runtime.evaluate', {expression: 'window.__dgbLedger && document.querySelector("#lg-title") ? 1 : 0', awaitPromise: true, returnByValue: true}).then(function (r) { if (!r.result.value) fail('장부가 열리지 않았습니다'); });
  }
  async function evalJson(expr) {
    const r = await page.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true});
    if (r.exceptionDetails) fail('eval ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result.value;
  }
  async function click(sel) {
    const n = await evalJson('(function(){var e=document.querySelector(' + JSON.stringify(sel) + '); if(!e) return "missing"; e.click(); return "ok";})()');
    if (n !== 'ok') fail('클릭 실패 ' + sel + ' ' + n);
  }
  async function clickConfirm(sel, accept) {
    const pending = nextDialog();
    const clicked = click(sel);
    const message = await pending;
    await page.send('Page.handleJavaScriptDialog', {accept: accept});
    await clicked;
    return message;
  }

  await open('list', '#sales');
  const salesHead = await evalJson('({h: document.querySelector("#lg-main h3").textContent, s: document.querySelector("#lg-main .lg-ch .lg-mute").textContent, done: document.querySelectorAll("#lg-main tr.done").length, strike: getComputedStyle(document.querySelector("#lg-main tr.done .c-amt b")).textDecorationLine})');
  assert(salesHead.h === '3건 표시', '판매 건수 표시: ' + salesHead.h);
  assert(salesHead.s.indexOf('합계 4,400원') === 0, '판매 합계: ' + salesHead.s);
  assert(salesHead.s.indexOf('전환된 원본 1건은 합계에서 뺐습니다') >= 0, '판매 제외 안내: ' + salesHead.s);
  assert(salesHead.done === 1 && salesHead.strike === 'line-through', '전환 원본 취소선: ' + JSON.stringify(salesHead));
  await shot(page, 'ledger-sales-list.png');
  await page.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
  const mobile = await evalJson('getComputedStyle(document.querySelector("#lg-main tr.done .c-amt b")).textDecorationLine');
  assert(mobile === 'line-through', '모바일 취소선: ' + mobile);
  await page.send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 900, deviceScaleFactor: 1, mobile: false});

  await evalJson('location.hash="#buy"');
  await new Promise(function (r) { setTimeout(r, 200); });
  const buyHead = await evalJson('({h: document.querySelector("#lg-main h3").textContent, s: document.querySelector("#lg-main .lg-ch .lg-mute").textContent, month: document.querySelector("#lg-main .lg-st b").textContent})');
  assert(buyHead.h === '2건 표시', '구매 건수: ' + buyHead.h);
  assert(buyHead.s.indexOf('합계 3,300원') === 0 && buyHead.s.indexOf('전환된 원본 1건은 합계에서 뺐습니다') >= 0, '구매 합계: ' + buyHead.s);
  assert(buyHead.month === '3,300원', '이번 달 입고 통계가 바뀌면 안 됨: ' + buyHead.month);
  await shot(page, 'ledger-buy-list.png');

  const reports = await evalJson('var R=window.__dgbLedger.report("2026-01-01","2026-12-31"); JSON.stringify({sale:R.tot.sale, buy:R.tot.buy})');
  assert(reports === '{"sale":3000,"buy":3000}', '보고서가 견적·발주를 포함: ' + reports);
  await evalJson('location.hash="#home"');
  await new Promise(function (r) { setTimeout(r, 200); });
  const homeSale = await evalJson('[...document.querySelectorAll(".lg-k")].map(k=>k.innerText.replace(/\\s+/g," ")).find(t=>t.indexOf("이번 달 매출")>=0)');
  assert(homeSale.indexOf('3,000원') >= 0 && homeSale.indexOf('6,000') < 0, '홈 매출: ' + homeSale);

  const pure = await evalJson('var A=window.__dgbLedger; var m=A.listMoney([{st:"done",total:3300},{st:"",total:3300},{st:"",total:1100},{st:"void",total:9000}]); var l=A.listMoneyLabel([{st:"done",total:3300},{st:"",total:3300},{st:"void",total:500}]); JSON.stringify({m:m, c:l.count, s:l.sumText})');
  const pureO = JSON.parse(pure);
  assert(pureO.m.sum === 4400 && pureO.m.converted === 1 && pureO.m.cancelled === 1 && pureO.m.rows === 4, 'listMoney ' + pure);
  assert(pureO.c === '3건 표시' && pureO.s.indexOf('합계 3,300원') >= 0 && pureO.s.indexOf('취소 1건은 합계에서 뺐습니다') >= 0, '라벨 ' + pure);

  await open('stock', '#sales');
  const math = await evalJson(`(function () {
    var A = window.__dgbLedger, out = {};
    function one(lines, extra) { var h = A.stockShortfalls(Object.assign({type:'stmt', lines: lines}, extra || {})); return {n: h.length, h: h[0] || null, msg: A.stockWarnMessage(h)}; }
    out.over = one([{prod:'I1', name:'테스트품목', qty:3}]);
    out.exact = one([{prod:'I1', qty:2}]).n;
    out.summed = one([{prod:'I1', qty:1}, {prod:'I1', qty:2}]);
    out.free = one([{name:'직접입력', qty:9}]).n;
    out.quote = A.stockShortfalls({type:'quote', lines:[{prod:'I1', qty:9}]}).length;
    out.rcptNew = A.stockShortfalls({type:'rcpt', lines:[{prod:'I1', qty:1}]}).length;
    var S = A.state();
    S.products.push({id:'I2', name:'모자란품목', unit:'박스', open:0, st:'', price:1, cost:1});
    out.onlyShort = A.stockShortfalls({type:'stmt', lines:[{prod:'I1', qty:1, name:'테스트품목'}, {prod:'I2', qty:1, name:'모자란품목'}]}).map(function (h) { return h.name + ':' + h.requested; });
    S.products.pop();
    out.batch = A.stockShortfallsBatch([{type:'rcpt', lines:[{prod:'I1', qty:1, name:'테스트품목'}]}, {type:'stmt', lines:[{prod:'I1', qty:5, name:'테스트품목'}]}]);
    out.batchMsg = A.stockWarnMessage(out.batch);
    S.docs.push({id:'St', type:'stmt', st:'', date:'2026-11-01'});
    S.lines.push({did:'St', n:1, prod:'I1', name:'테스트품목', qty:5});
    S.docs.push({id:'Rt', type:'rcpt', st:'', date:'2026-11-01'});
    S.lines.push({did:'Rt', n:1, prod:'I1', name:'테스트품목', qty:3});
    out.rcptCut = A.stockShortfalls({type:'rcpt', docId:'Rt', lines:[{prod:'I1', qty:1, name:'테스트품목'}]})[0];
    out.rcptVoid = A.stockShortfalls({type:'rcpt', docId:'Rt', op:'void'})[0];
    S.docs.pop(); S.lines.pop(); S.docs.pop(); S.lines.pop();
    S.docs.push({id:'Sv', type:'stmt', st:'void', date:'2026-11-01'});
    S.lines.push({did:'Sv', n:1, prod:'I1', name:'테스트품목', qty:5});
    out.unvoid = A.stockShortfalls({type:'stmt', docId:'Sv', op:'unvoid'})[0];
    S.docs.pop(); S.lines.pop();
    return JSON.stringify(out);
  })()`);
  const M = JSON.parse(math);
  assert(M.over.n === 1 && M.over.h.current === 2 && M.over.h.requested === 3 && M.over.h.after === -1, '신규 부족 ' + JSON.stringify(M.over.h));
  assert(M.over.msg.indexOf('테스트품목') >= 0 && M.over.msg.indexOf('현재 재고 2개') >= 0 && M.over.msg.indexOf('요청 수량 3개') >= 0 && M.over.msg.indexOf('저장 후 −1개') >= 0, '문구 ' + M.over.msg);
  assert(M.exact === 0 && M.free === 0 && M.quote === 0 && M.rcptNew === 0, '경고하면 안 되는 경우 ' + math);
  assert(M.summed.n === 1 && M.summed.h.requested === 3, '같은 품목 합산 ' + JSON.stringify(M.summed.h));
  assert(JSON.stringify(M.onlyShort) === '["모자란품목:1"]', '부족 품목만 ' + JSON.stringify(M.onlyShort));
  assert(M.batch.length === 1 && M.batch[0].kind === 'batch-mix' && M.batch[0].after === -2 && M.batchMsg.indexOf('입고 1개') >= 0 && M.batchMsg.indexOf('요청 수량 5개') >= 0, '일괄 ' + M.batchMsg);
  assert(M.unvoid.kind === 'stmt-unvoid' && M.unvoid.current === 2 && M.unvoid.requested === 5 && M.unvoid.after === -3, '되돌리기 ' + JSON.stringify(M.unvoid));
  assert(M.rcptCut && M.rcptCut.kind === 'rcpt-edit' && M.rcptCut.after < 0, '입고 수량 축소 ' + JSON.stringify(M.rcptCut));
  assert(M.rcptVoid && M.rcptVoid.kind === 'rcpt-void' && M.rcptVoid.requested === 3 && M.rcptVoid.after < 0, '입고 취소 ' + JSON.stringify(M.rcptVoid));

  await click('tr[data-id="Q1"]');
  const msg1 = await clickConfirm('[data-act="convert"]', false);
  assert(msg1.indexOf('테스트품목') >= 0 && msg1.indexOf('현재 재고 2개') >= 0 && msg1.indexOf('요청 수량 3개') >= 0 && msg1.indexOf('바꾼 뒤 −1개') >= 0, '전환 경고: ' + msg1);
  const stayed = await evalJson('JSON.stringify({stock: window.__dgbLedger.stockOf("I1"), st: window.__dgbLedger.state().docs.filter(d=>d.id==="Q1")[0].st, n: window.__dgbLedger.state().docs.length})');
  assert(stayed === '{"stock":2,"st":"","n":1}', '취소 후 상태 ' + stayed);

  await clickConfirm('[data-act="convert"]', true);
  await new Promise(function (r) { setTimeout(r, 200); });
  const went = await evalJson('var S=window.__dgbLedger.state(); var stmt=S.docs.filter(d=>d.type==="stmt"&&d.st!=="void")[0]; JSON.stringify({stock: window.__dgbLedger.stockOf("I1"), q: S.docs.filter(d=>d.id==="Q1")[0].st, stmt: stmt && stmt.total})');
  assert(went === '{"stock":-1,"q":"done","stmt":3300}', '진행 후 상태 ' + went);
  const editHit = await evalJson('var A=window.__dgbLedger, S=A.state(), stmt=S.docs.filter(d=>d.type==="stmt")[0]; JSON.stringify(A.stockShortfalls({type:"stmt", docId:stmt.id, lines:[{prod:"I1", qty:4, name:"테스트품목"}]})[0])');
  const eh = JSON.parse(editHit);
  assert(eh.current === 2 && eh.requested === 4 && eh.after === -2 && eh.oldQty === 3, '수정 예측 ' + editHit);
  const editMsg = await evalJson('var A=window.__dgbLedger, S=A.state(), stmt=S.docs.filter(d=>d.type==="stmt")[0]; A.stockWarnMessage(A.stockShortfalls({type:"stmt", docId:stmt.id, lines:[{prod:"I1", qty:4}]}))');
  assert(editMsg.indexOf('이 문서 반영 전') >= 0 && editMsg.indexOf('요청 수량 4개') >= 0, '수정 문구 ' + editMsg);
  const within = await evalJson('var A=window.__dgbLedger, stmt=A.state().docs.filter(d=>d.type==="stmt")[0]; A.stockShortfalls({type:"stmt", docId:stmt.id, lines:[{prod:"I1", qty:1}]}).length');
  assert(within === 0, '수량을 줄이면 경고하면 안 됨');

  await click('[data-act="doc-edit"]');
  await evalJson('(function(){var q=document.querySelector("#lg-df .l-qty"); q.value="4"; q.dispatchEvent(new Event("input",{bubbles:true})); return "ok";})()');
  const msg3 = await clickConfirm('#lg-df button.lg-btn.pri[type="submit"]', false);
  assert(msg3.indexOf('요청 수량 4개') >= 0 && msg3.indexOf('저장 후 −2개') >= 0, '수정 저장 경고: ' + msg3);
  const notSaved = await evalJson('var A=window.__dgbLedger, stmt=A.state().docs.filter(d=>d.type==="stmt")[0]; JSON.stringify({stock:A.stockOf("I1"), qty:A.state().lines.filter(l=>l.did===stmt.id)[0].qty})');
  assert(notSaved === '{"stock":-1,"qty":3}', '수정 취소 ' + notSaved);

  await evalJson('var q=document.querySelector("#lg-df .l-qty"); q.value="1"; q.dispatchEvent(new Event("input",{bubbles:true})); "ok"');
  const moneyMsg = await clickConfirm('#lg-df button.lg-btn.pri[type="submit"]', true); // 저장된 명세서 금액이 바뀌면 최종 합계·미수금 확인(2026-11-18)
  assert(moneyMsg.indexOf('최종 합계: 3,300원 → 1,100원') >= 0 && moneyMsg.indexOf('받을 돈(미수금)') >= 0, '금액 변경 확인 문구: ' + moneyMsg);
  const reduced = await evalJson('window.__dgbLedger.stockOf("I1")');
  assert(reduced === 1, '수량 1로 줄인 재고 ' + reduced);

  await click('[data-act="close"]');
  await click('[data-act="doc-new"][data-type="stmt"]');
  await evalJson(`(function () {
    var f = document.querySelector("#lg-df");
    f.pid.value = "C1"; f.pid.dispatchEvent(new Event("change", {bubbles:true}));
    var tr = document.querySelector("#lg-lb tr");
    tr.querySelector(".l-name").value = "테스트품목";
    tr.querySelector(".l-name").dispatchEvent(new Event("input", {bubbles:true}));
    tr.querySelector(".l-qty").value = "2";
    tr.querySelector(".l-price").value = "1000";
    tr.querySelector(".l-price").dispatchEvent(new Event("input", {bubbles:true}));
    return tr.querySelector(".l-name").getAttribute("data-prod");
  })()`).then(function (prod) { assert(prod === 'I1', '품목 연결 ' + prod); });
  const msg4 = await clickConfirm('#lg-df button.lg-btn.pri[type="submit"]', false);
  assert(msg4.indexOf('현재 재고 1개') >= 0 && msg4.indexOf('요청 수량 2개') >= 0, '직접 작성 경고: ' + msg4);
  const stillOne = await evalJson('window.__dgbLedger.state().docs.filter(d=>d.type==="stmt").length');
  assert(stillOne === 1, '직접 작성 취소 후 명세서 수 ' + stillOne);

  await noDialog(async function () {
    await evalJson('var q=document.querySelector("#lg-df .l-qty"); q.value="1"; q.dispatchEvent(new Event("input",{bubbles:true})); "ok"');
    await click('#lg-df button.lg-btn.pri[type="submit"]');
  });
  const zero = await evalJson('window.__dgbLedger.stockOf("I1")');
  assert(zero === 0, '재고와 같은 수량은 경고 없이 저장, 재고 ' + zero);
  await evalJson('location.hash="#items"');
  await new Promise(function (r) { setTimeout(r, 150); });
  await shot(page, 'ledger-stock-after.png');

  const listAfter = await evalJson('location.hash="#sales"; "ok"');
  assert(listAfter === 'ok', 'sales');
  await new Promise(function (r) { setTimeout(r, 150); });
  const afterHead = await evalJson('document.querySelector("#lg-main .lg-ch").innerText.replace(/\\s+/g," ")');
  assert(afterHead.indexOf('전환된 원본 1건은 합계에서 뺐습니다') >= 0, '전환 뒤 목록 ' + afterHead);
  assert(afterHead.indexOf('6,600') < 0, '두 배 합계가 남음 ' + afterHead);
  await shot(page, 'ledger-sales-after-convert.png');

  console.log('ok dialogs ' + dialogs.length);
  chrome.kill('SIGKILL');
  server.close();
  browser.close();
}

main().catch(function (e) { console.error(e && e.stack || e); process.exit(1); });
