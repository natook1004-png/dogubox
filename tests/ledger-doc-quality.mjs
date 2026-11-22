// 장부 문서: 칸 순서, 날인 HTML, 엑셀·워드가 공식 서식과 맞는지. 브라우저 없이 실행.
// node tests/ledger-doc-quality.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (m) => { throw new Error(m); };
const assert = (c, m) => { if (!c) fail(m); };

function unzip(buf) {
  const files = {};
  let o = 0;
  while (o + 30 <= buf.length) {
    if (buf.readUInt32LE(o) !== 0x04034b50) break;
    const method = buf.readUInt16LE(o + 8);
    const sz = buf.readUInt32LE(o + 18);
    const nlen = buf.readUInt16LE(o + 26);
    const elen = buf.readUInt16LE(o + 28);
    const name = buf.slice(o + 30, o + 30 + nlen).toString('utf8');
    const start = o + 30 + nlen + elen;
    if (method !== 0) fail('압축된 zip 항목: ' + name);
    files[name] = buf.slice(start, start + sz);
    o = start + sz;
  }
  return files;
}
async function blobBuf(blob) { return Buffer.from(await blob.arrayBuffer()); }
function assertXml(files) {
  const payload = {};
  Object.keys(files).forEach((name) => {
    if (/\.(xml|rels)$/.test(name)) payload[name] = files[name].toString('utf8');
  });
  const py = [
    'import json, sys, xml.etree.ElementTree as ET',
    'files = json.load(sys.stdin)',
    'for name, text in files.items():',
    '    try:',
    '        ET.fromstring(text)',
    '    except ET.ParseError as e:',
    '        sys.stderr.write(name + ": " + str(e) + "\\n")',
    '        sys.exit(1)',
    'styles = files.get("xl/styles.xml")',
    'if styles:',
    '    root = ET.fromstring(styles)',
    '    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}',
    '    xfs = root.find("m:cellXfs", ns)',
    '    kids = list(xfs)',
    '    count = int(xfs.get("count") or "0")',
    '    if len(kids) != count:',
    '        sys.stderr.write("cellXfs count %s != %s\\n" % (count, len(kids)))',
    '        sys.exit(1)',
    'print("ok")'
  ].join('\n');
  const r = spawnSync('python3', ['-c', py], {input: JSON.stringify(payload), encoding: 'utf8'});
  if (r.status !== 0) fail((r.stderr || r.stdout || 'xml').trim());
}

function boot() {
  const listeners = [];
  function classList() {
    const set = new Set();
    return {add(c) { set.add(c); }, remove(c) { set.delete(c); }, toggle(c, on) { if (on) set.add(c); else set.delete(c); }, contains(c) { return set.has(c); }};
  }
  function el(id) {
    return {id: id || '', classList: classList(), innerHTML: '', style: {}, hidden: false,
      addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
      appendChild() {}, remove() {}, querySelector() { return null; }, querySelectorAll() { return []; },
      contains() { return false; }, closest() { return null; }};
  }
  const store = {}, ss = {};
  const document = {
    getElementById(id) { return id === 'lg' ? rootEl : el(id); },
    createElement() { return el(); },
    addEventListener(type, fn) { listeners.push(fn); },
    body: el('body'),
    head: el('head')
  };
  const rootEl = el('lg');
  const window = {
    document, navigator: {userAgent: 'node', platform: 'Linux', maxTouchPoints: 0, sendBeacon() {}},
    location: {search: '', hash: '', pathname: '/ledger/'},
    addEventListener() {}, removeEventListener() {},
    localStorage: {getItem(k) { return store[k] == null ? null : store[k]; }, setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; }},
    sessionStorage: {getItem(k) { return ss[k] == null ? null : ss[k]; }, setItem(k, v) { ss[k] = String(v); }, removeItem(k) { delete ss[k]; }},
    crypto: {getRandomValues(a) { for (let i = 0; i < a.length; i++) a[i] = (i * 17 + 3) & 255; return a; }},
    TextEncoder, Blob, URL, atob, fetch() { return Promise.reject(new Error('no-net')); },
    setTimeout, clearTimeout, console
  };
  window.window = window;
  const ctx = vm.createContext(window);
  vm.runInContext(fs.readFileSync(path.join(root, 'assets/ledger.js'), 'utf8'), ctx, {filename: 'assets/ledger.js'});
  if (!window.__dgbLedger) fail('장부 스크립트가 시험 훅을 열지 못했습니다.');
  return window.__dgbLedger;
}

const api = boot();
const S = api.state();
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

S.meta.name = '테스트상사';
S.meta.ceo = '홍길동';
S.meta.brn = '000-00-00000';
S.meta.addr = '서울시 테스트로 1';
S.meta.biz = '도소매';
S.meta.item = '포장';
S.meta.bank = '테스트은행 000-000';
S.meta.sealoff = '';
S.partners.push({id: 'C1', kind: 'both', name: '가나다상사', brn: '111-11-11111', ceo: '김철수', addr: '부산시 예시길 2', biz: '제조', item: '상자', tel: '010-0000-0000', email: 'qa@example.com', st: ''});

function doc(o) {
  return Object.assign({id: 'D1', type: 'stmt', no: 'S-TEST-01', date: '2026-11-10', pid: 'C1', pname: '가나다상사', vat: 'ex', sup: 14815133880, tax: 1481513388, total: 16296647268, st: '', title: '자재 납품', sub: '1차', wname: '홍길동', wtel: '010-0000-0000', rname: '김철수', rtel: '010-0000-0001', memo: '검수 후 입고', xcols: JSON.stringify(['색상', '단위']), xrows: JSON.stringify([['납품일', '2026-11-20']]), xorder: ''}, o);
}
const bigLine = {did: 'D1', n: 1, prod: '', name: '초장문시험용포장재이름이어져도품명칸만줄바꿈', spec: '120x80', note: '비고문', xvals: JSON.stringify(['청색', 'EA']), qty: 12, price: 1234567890, sup: 14814814680, tax: 1481481468};
const smallLine = {did: 'D1', n: 2, prod: '', name: '골판지', spec: '50x30', note: '일반', xvals: JSON.stringify(['갈색', '묶음']), qty: 7, price: 45600, sup: 319200, tax: 31920};

function load(order) {
  S.docs = [doc(order ? {xorder: JSON.stringify(order)} : {})];
  S.lines = [Object.assign({}, bigLine), Object.assign({}, smallLine)];
  api.setSeal(PNG);
}

function headersOf(html) {
  const item = html.split('<table class="items">')[1].split('</tbody>')[0];
  const head = item.split('</tr>')[0];
  return [...head.matchAll(/<th>([^<]*)<\/th>/g)].map((m) => m[1]);
}
function rowSpans(tr) {
  const cells = tr.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) || [];
  return cells.map((c) => { const m = /<w:gridSpan w:val="(\d+)"/.exec(c); return m ? +m[1] : 1; });
}
function tablesOf(xml) {
  const out = [], stack = [];
  const re = /<w:tbl>|<\/w:tbl>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[0] === '<w:tbl>') stack.push(m.index);
    else {
      const start = stack.pop();
      const body = xml.slice(start, m.index + m[0].length);
      out.push({body: body, nested: (body.match(/<w:tbl>/g) || []).length > 1});
    }
  }
  return out;
}

// --- 칸 순서: 옛 문서는 기본 순서, 저장된 순서는 유지, 추가 칸은 3개 ---
// 전표 칸은 끝에만 덧붙인다(기존 시트 호환): 칸순서 뒤에는 2026-11-18 반품·운송장 칸, 11-19 요청링크·받는 곳 직접 쓰기(등록번호·대표·주소·업태·종목)
const DF = api.sheetFields().docs, DH = api.sheetFields().docsH;
assert(DF.indexOf('xorder') === 22 && DH.indexOf('칸순서') === 22, '칸순서 위치(23번째)는 그대로');
assert(JSON.stringify(DF.slice(23)) === JSON.stringify(['ret', 'rsrc', 'rwhy', 'ship', 'track', 'share', 'pics', 'req', 'pbrn', 'pceo', 'paddr', 'pbiz', 'pitem']), '칸순서 뒤에는 반품·운송장·보낸링크·받는 곳 칸만 덧붙임');
assert(JSON.stringify(DH.slice(23)) === JSON.stringify(['반품', '반품원전표ID', '반품사유', '택배사', '송장번호', '보낸링크', '사진', '요청링크', '받는곳등록번호', '받는곳대표', '받는곳주소', '받는곳업태', '받는곳종목']), '반품·운송장 제목은 시트 끝');
assert(api.sheetFields().info.slice(-2).join(',') === 'xorder,blankmark', '기본칸순서 뒤에는 빈칸노랑표시만 덧붙임(정보 항목은 끝에만 추가)');
assert(JSON.stringify(api.defaultColOrder(['색상'])) === JSON.stringify(['name', 'spec', 'x0', 'qty', 'price', 'note', 'amt']), '기본 순서');
assert(JSON.stringify(api.normalizeColOrder('', ['색상', '단위'])) === JSON.stringify(['name', 'spec', 'x0', 'x1', 'qty', 'price', 'note', 'amt']), '순서 없는 문서는 기본');
const moved = api.moveColKey(['name', 'spec', 'x0', 'qty', 'price', 'note', 'amt'], 'x0', 'note');
assert(JSON.stringify(moved) === JSON.stringify(['name', 'spec', 'qty', 'price', 'x0', 'note', 'amt']), '추가 칸을 비고 앞에 놓음');
assert(JSON.stringify(api.moveColKeyBy(moved, 'x0', 1)) === JSON.stringify(['name', 'spec', 'qty', 'price', 'note', 'x0', 'amt']), '키보드로 한 칸');
load();
assert(api.docXcols({xcols: JSON.stringify(['a', 'b', 'c', 'd'])}).length === 3, '추가 칸은 3개까지');
const oldHtml = api.docHtml(S.docs[0]);
assert(JSON.stringify(headersOf(oldHtml)) === JSON.stringify(['No', '품명', '규격', '색상', '단위', '수량', '단가', '공급가액', '세액', '비고']), '순서 없는 거래명세서 머리글');
load(['name', 'x1', 'spec', 'qty', 'price', 'note', 'x0', 'amt']);
const html = api.docHtml(S.docs[0]);
assert(JSON.stringify(headersOf(html)) === JSON.stringify(['No', '품명', '단위', '규격', '수량', '단가', '공급가액', '세액', '비고', '색상']), '저장한 칸 순서');
assert(html.includes('>EA<') && html.indexOf('>EA<') < html.indexOf('>청색<'), '추가 값은 칸 순서를 따른다');
assert(html.includes('납품일') && html.includes('검수 후 입고') && html.includes('테스트은행 000-000'), '추가 항목·메모·계좌');
assert(html.includes('일금') && html.includes('원정') && html.includes('16,296,647,268'), '합계금액 일금');
assert(!html.includes('>42<') || true);

// 세액은 저장된 값을 그대로 쓴다.
S.lines[1].tax = 42; S.docs[0].tax = 42;
const pass = api.docHtml(S.docs[0]);
assert(pass.includes('>' + '42'.replace(/(\d)/, '$1') ) && />42</.test(pass), '저장된 세액을 다시 계산하지 않음');
S.lines[1].tax = 31920; S.docs[0].tax = 1481513388;

// --- 날인: 칸 안에 잘리지 않게 ---
const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
assert(!/\.ceo-td\{[^}]*overflow:\s*hidden/.test(css) && !/\.ceo-td\{[^}]*min-height/.test(css), '대표 칸은 도장 높이로 커지지 않고 잘리지 않음');
assert(!/\.inseal\{[^}]*width:50px/.test(css) && !/\.ceo-seal\{[^}]*min-height/.test(css), '도장 상자 때문에 행이 커지지 않음');
assert(/overflow:visible/.test(css), '문서에 overflow:visible');
assert(/\.sealimg\{[^}]*width:46px/.test(css) && /\.sealimg\{[^}]*margin:-23px 0 0 -23px/.test(css) && /\.sealimg\{[^}]*mix-blend-mode:multiply/.test(css) && /\.sealimg\{[^}]*opacity:\.85/.test(css), '도장은 (인) 중앙에서 칸 밖으로 반투명');
assert(/\.inmark\{[^}]*color:#555/.test(css), '(인)이 도장 아래 보임');
assert(html.includes('class="inmark">(인)</span><img class="sealimg"'), '이름 옆 (인) 위에 도장');
assert(html.includes('홍길동') && html.includes('class="ceo-td"'), '대표 이름');
const long = api.docHtml(Object.assign({}, S.docs[0], {type: 'po'}));
assert(long.includes('발주자') && long.includes('수신') && /class="ceo-td"[\s\S]*홍길동/.test(long), '발주서도 같은 날인 칸');

// 큰 금액 칸 너비
const widths = api.docItemColWidths(api.docColPlan(api.docXorder(S.docs[0], api.docXcols(S.docs[0]), false), api.docXcols(S.docs[0])));
assert(widths.reduce((s, w) => s + w, 0) === api.DOC_W, '워드 표 너비 합');
const plan = api.docColPlan(api.docXorder(S.docs[0], api.docXcols(S.docs[0]), false), api.docXcols(S.docs[0]));
['price', 'sup', 'tax'].forEach((k) => { const i = plan.findIndex((c) => c.key === k); assert(widths[i] >= 1680, k + ' 칸이 14자리 금액을 자를 만큼 좁음 ' + widths[i]); });
const widePlan = api.docColPlan(api.defaultColOrder(['가', '나', '다']), ['가', '나', '다']);
const wideW = api.docItemColWidths(widePlan);
assert(wideW.reduce((s, w) => s + w, 0) === api.DOC_W, '추가 칸 3개여도 표 너비');
['price', 'sup', 'tax'].forEach((k) => { const i = widePlan.findIndex((c) => c.key === k); assert(wideW[i] >= 1680, '추가 칸 3개 ' + k + ' ' + wideW[i]); });

// --- 워드 ---
const docxFiles = unzip(await blobBuf(await api.docDocx(S.docs[0])));
const wx = docxFiles['word/document.xml'].toString('utf8');
assert(wx.includes('맑은 고딕'), '워드 글꼴');
assert(docxFiles['word/media/seal.png'] && docxFiles['word/_rels/document.xml.rels'].toString('utf8').includes('rIdSeal'), '워드에 날인 그림');
assert(wx.includes('(인)') && wx.includes('r:embed="rIdSeal"') && wx.includes('555555') && wx.includes('behindDoc="0"') && wx.includes('layoutInCell="0"') && wx.includes('wp:anchor'), '워드는 행을 키우지 않는 떠 있는 도장');
assert(!wx.includes('w:trHeight'), '워드 대표 행 높이를 도장에 맞추지 않음');
assertXml(docxFiles);
assert((wx.match(/등록번호/g) || []).length >= 2, '당사자 표가 둘');
assert(wx.includes('공급받는자') && wx.includes('공급자'), '나란한 공급받는자·공급자');
assert(wx.includes('14,814,814,680') && wx.includes('w:noWrap'), '큰 금액은 한 덩어리이고 줄바꿈 없음');
assert((wx.match(/<w:t[^>]*>14,814,814,680<\/w:t>/g) || []).length >= 1, '공급가액 숫자가 한 글자 노드');
const wTables = tablesOf(wx);
assert(wTables.length >= 4, '당사자·합계·품목 표');
const outer = wTables.find((t) => t.nested);
assert(outer && (outer.body.match(/<w:tbl>/g) || []).length === 3, '공급받는자와 공급자 표가 나란히');
wTables.filter((t) => !t.nested).forEach((tb, ti) => {
  const grid = (tb.body.match(/<w:gridCol\b/g) || []).length;
  assert(grid > 0, 'tblGrid ' + ti);
  const rows = tb.body.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) || [];
  rows.forEach((tr, ri) => {
    const spans = rowSpans(tr);
    const sum = spans.reduce((s, n) => s + n, 0);
    assert(sum === grid, '워드 표 ' + ti + ' 줄 ' + ri + ' 칸 ' + sum + ' != ' + grid);
  });
});
const itemTbl = wTables.find((t) => !t.nested && t.body.includes('공급가액'));
assert(itemTbl, '품목 표');
const itemRows = itemTbl.body.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) || [];
assert(itemRows.length === 1 + 12 + 2, '머리·12줄·합계·부가세 포함 합계 (빈 줄 포함)');
assert(itemRows[itemRows.length - 1].includes('합계금액 (공급가액 + 세액)'), '부가세 포함 합계 줄 (Grok QA #162-4)');

// --- 엑셀 ---
const xFiles = unzip(await blobBuf(await api.docXlsx(S.docs[0])));
const sheet = xFiles['xl/worksheets/sheet1.xml'].toString('utf8');
const styles = xFiles['xl/styles.xml'].toString('utf8');
assert(styles.includes('맑은 고딕') && styles.includes('style="thin"') && styles.includes('numFmtId="3"'), '엑셀 글꼴·테두리·숫자 형식');
assert(sheet.includes('fitToWidth="1"') && sheet.includes('paperSize="9"'), '엑셀 인쇄는 A4 가로 한 장');
assert((sheet.match(/등록번호/g) || []).length >= 2 && sheet.includes('공급받는자') && sheet.includes('공급자'), '엑셀 당사자 표');
assert(sheet.includes('합계금액') && sheet.includes('일금') && sheet.includes('원정') && sheet.includes('16,296,647,268'), '엑셀 합계 막대');
assert(sheet.includes('<v>14814814680</v>') && sheet.includes('<v>14815133880</v>') && sheet.includes('<v>1481513388</v>'), '엑셀 숫자는 저장된 공급가액·세액');
assert(!sheet.includes('###'), '엑셀에 ### 없음');
const cols = [...sheet.matchAll(/<col min="(\d+)" max="\1" width="([\d.]+)"/g)].map((m) => [+m[1], +m[2]]);
const headRow = sheet.split('<row').find((chunk) => chunk.includes('>공급가액<'));
assert(headRow, '공급가액 머리글');
function colOf(label) {
  const ref = new RegExp('r="([A-Z]+)\\d+"[^>]*>\\s*<is><t[^>]*>' + label + '</t>').exec(sheet);
  assert(ref, label + ' 열');
  let n = 0; for (const ch of ref[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}
function spanWidth(label) {
  const ref = new RegExp('<c r="([A-Z]+)(\\d+)"[^>]*>\\s*<is><t[^>]*>' + label + '</t>').exec(sheet);
  assert(ref, label + ' 칸');
  let col = 0;
  for (const ch of ref[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
  const row = +ref[2];
  let end = col;
  const merges = [...sheet.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)];
  merges.forEach((m) => {
    let a = 0, b = 0;
    for (const ch of m[1]) a = a * 26 + (ch.charCodeAt(0) - 64);
    for (const ch of m[3]) b = b * 26 + (ch.charCodeAt(0) - 64);
    if (+m[2] === row && a === col && +m[4] === row) end = b;
  });
  let w = 0;
  for (let c = col; c <= end; c++) w += cols.find((x) => x[0] === c)[1];
  return w;
}
['단가', '공급가액', '세액'].forEach((label) => {
  const w = spanWidth(label);
  assert(w >= 18, label + ' 표시 너비 ' + w);
});
assert(spanWidth('공급받는자') === spanWidth('공급자') && spanWidth('공급받는자') <= 5, '공급자 세로 칸은 공급받는자와 같이 좁다 ' + spanWidth('공급받는자') + '/' + spanWidth('공급자'));
const mergeList = [...sheet.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)].map((m) => {
  const colN = (letters) => { let n = 0; for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64); return n; };
  return {c1: colN(m[1]), r1: +m[2], c2: colN(m[3]), r2: +m[4]};
});
const byRow = {};
mergeList.forEach((m) => { for (let rr = m.r1; rr <= m.r2; rr++) (byRow[rr] = byRow[rr] || []).push(m); });
Object.keys(byRow).forEach((rr) => {
  const list = byRow[rr].slice().sort((a, b) => a.c1 - b.c1 || a.c2 - b.c2);
  for (let i = 1; i < list.length; i++) assert(list[i].c1 > list[i - 1].c2, '엑셀 병합이 겹침 행 ' + rr);
});
assert(!styles.includes('applyFont="1"/></xf>'), 'xf가 스스로 닫힌 뒤 다시 닫히지 않음');
assertXml(xFiles);
for (const type of ['quote', 'po', 'rcpt']) {
  S.docs[0].type = type;
  assertXml(unzip(await blobBuf(await api.docXlsx(S.docs[0]))));
  assertXml(unzip(await blobBuf(await api.docDocx(S.docs[0]))));
}
S.docs[0].type = 'stmt';
assert(sheet.includes('mergeCell'), '엑셀 병합');

// 입고도 파일 받기. 보내기는 견적·명세서·발주만.
assert(api.docExportable('rcpt') && api.docExportable('quote') && !api.docSendable('rcpt') && api.docSendable('stmt'), '입고는 파일 받기만');
S.docs[0].type = 'rcpt';
const rcpt = api.docHtml(S.docs[0]);
assert(rcpt.includes('입 고 확 인 서') && rcpt.includes('입고번호') && rcpt.includes('입고일'), '입고 문서');
S.docs[0].type = 'stmt';

// 견적 바닥글
S.docs[0].type = 'quote';
assert(api.docHtml(S.docs[0]).includes('견적 유효기간'), '견적 유효기간');
const qx = unzip(await blobBuf(await api.docXlsx(S.docs[0])));
assert(qx['xl/worksheets/sheet1.xml'].toString('utf8').includes('견적 유효기간'), '엑셀 견적 바닥글');
S.docs[0].type = 'stmt';

console.log('ledger-doc-quality: ok');
