// 대표 행은 도장 때문에 커지지 않고, JPG/PDF용 캔버스에는 칸 밖으로 넘친 도장까지 그려지는지.
// 실행: node tests/ledger-seal-canvas.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (m) => { throw new Error(m); };

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (u.pathname === '/ledger' || u.pathname === '/ledger/') {
    let html = fs.readFileSync(path.join(root, 'tools/ledger.html'), 'utf8');
    html = html.replace(/<link[^>]*>/g, '').replace('{{asset:ledger.js}}', '/assets/ledger.js');
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    res.end('<!doctype html><meta charset="utf-8"><title>장부</title>' + html);
    return;
  }
  if (u.pathname === '/assets/ledger.js') {
    res.writeHead(200, {'content-type': 'text/javascript; charset=utf-8'});
    res.end(fs.readFileSync(path.join(root, 'assets/ledger.js')));
    return;
  }
  res.writeHead(404); res.end('no');
});
await new Promise((res) => server.listen(0, '127.0.0.1', res));
const port = server.address().port;
const profile = fs.mkdtempSync('/tmp/ledger-seal-');
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {stdio: ['ignore', 'pipe', 'pipe']});
let dbg = '';
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('chrome timeout')), 20000);
  chrome.stderr.on('data', (b) => { const m = /DevTools listening on (ws:\/\/\S+)/.exec(String(b)); if (m) { dbg = m[1]; clearTimeout(t); res(); } });
});
const ws = new WebSocket(dbg);
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
let seq = 0; const wait = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && wait.has(msg.id)) { const p = wait.get(msg.id); wait.delete(msg.id); msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result); }
});
function send(method, params, sessionId) {
  const id = ++seq;
  return new Promise((res, rej) => { wait.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}, sessionId})); });
}
const created = await send('Target.createTarget', {url: 'about:blank'});
const attached = await send('Target.attachToTarget', {targetId: created.targetId, flatten: true});
const sid = attached.sessionId;
const page = (m, p) => send(m, p, sid);
await page('Page.enable');
await page('Runtime.enable');
await page('Emulation.setDeviceMetricsOverride', {width: 900, height: 1200, deviceScaleFactor: 1, mobile: false});
await page('Page.navigate', {url: 'http://127.0.0.1:' + port + '/ledger/?demo=1'});
await new Promise((r) => setTimeout(r, 1800));
const ev = await page('Runtime.evaluate', {awaitPromise: true, returnByValue: true, expression: `
(async function () {
  var api = window.__dgbLedger;
  if (!api || !api.docCanvas) return {err: 'no api'};
  var S = api.state();
  var d = S.docs.filter(function (x) { return x.type === 'stmt'; })[0];
  if (!d) return {err: 'no stmt'};
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var g = c.getContext('2d'); g.fillStyle = '#d0281c'; g.fillRect(0, 0, 64, 64);
  var red = c.toDataURL('image/png');
  function mount(html) {
    return new Promise(function (res) {
      var frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:0;top:0;width:794px;height:1200px;border:0;background:#fff';
      frame.onload = function () { res(frame); };
      frame.srcdoc = html;
      document.body.appendChild(frame);
    });
  }
  function measure(frame, withSeal) {
    var doc = frame.contentDocument;
    var box = doc.querySelectorAll('.pt')[1];
    var cell = box.querySelector('.ceo-td');
    var row = cell.parentElement;
    var addr = row.nextElementSibling;
    var img = doc.querySelector('.sealimg');
    var br = doc.body.getBoundingClientRect();
    var cr = cell.getBoundingClientRect();
    var rr = row.getBoundingClientRect();
    var ar = addr.getBoundingClientRect();
    var out = {row: Math.round(rr.height * 10) / 10, addr: Math.round(ar.height * 10) / 10, cellH: Math.round(cr.height * 10) / 10};
    if (withSeal && img) {
      var ir = img.getBoundingClientRect();
      out.img = {w: Math.round(ir.width), h: Math.round(ir.height), t: Math.round(ir.top), b: Math.round(ir.bottom), l: Math.round(ir.left), r: Math.round(ir.right)};
      out.cell = {t: Math.round(cr.top), b: Math.round(cr.bottom), l: Math.round(cr.left), r: Math.round(cr.right)};
      out.body = {t: Math.round(br.top), b: Math.round(br.bottom), l: Math.round(br.left), r: Math.round(br.right)};
      out.spill = ir.top < cr.top - 1 || ir.bottom > cr.bottom + 1 || ir.right > cr.right + 1 || ir.left < cr.left - 1;
      out.onPage = ir.left >= br.left - 1 && ir.right <= br.right + 1 && ir.top >= br.top - 1 && ir.bottom <= br.bottom + 1;
    }
    frame.remove();
    return out;
  }
  var saved = S.meta.ceo;
  var names = ['홍길동', '김수한무거북이와두루미삼천갑자동방삭'];
  var rows = [];
  for (var i = 0; i < names.length; i++) {
    S.meta.ceo = names[i];
    api.setSeal('');
    var plain = measure(await mount(api.docHtml(d)), false);
    api.setSeal(red);
    var stamped = measure(await mount(api.docHtml(d)), true);
    rows.push({name: names[i], plain: plain.row, stamped: stamped.row, addr: stamped.addr, spill: stamped.spill, onPage: stamped.onPage, img: stamped.img, cell: stamped.cell});
  }
  S.meta.ceo = '홍길동';
  api.setSeal(red);
  var cv = await api.docCanvas(d);
  var ctx = cv.getContext('2d');
  var reds = 0, w = cv.width, h = cv.height;
  var data = ctx.getImageData(0, 0, w, h).data;
  for (var p = 0; p < data.length; p += 4) {
    if (data[p] > 150 && data[p] > data[p + 1] + 40 && data[p] > data[p + 2] + 40) reds++;
  }
  S.meta.ceo = saved;
  return {rows: rows, canvas: {w: w, h: h, reds: reds}};
})()
`});
chrome.kill();
server.close();
if (ev.exceptionDetails) {
  console.error(JSON.stringify(ev.exceptionDetails, null, 2));
  fail('평가 실패');
}
const value = ev.result && ev.result.value;
console.log(JSON.stringify(value, null, 2));
if (!value || value.err) fail(value && value.err || '빈 결과');
value.rows.forEach((row) => {
  if (Math.abs(row.plain - row.stamped) > 1) fail(row.name + ' 도장 때문에 대표 행이 커짐 ' + row.plain + ' → ' + row.stamped);
  if (row.name === '홍길동' && Math.abs(row.stamped - row.addr) > 1) fail('짧은 이름은 옆 행과 높이가 같아야 함 ' + row.stamped + ' vs ' + row.addr);
  if (!row.spill) fail(row.name + ' 도장이 칸 안에만 있음');
  if (!row.onPage) fail(row.name + ' 도장이 종이 밖으로 나감');
  if (!(row.img.w >= 40 && row.img.h >= 40)) fail(row.name + ' 도장 크기');
});
if (value.canvas.reds < 6000) fail('캔버스에 도장 전체가 없음 reds=' + value.canvas.reds);
console.log('ledger-seal-canvas: ok');
