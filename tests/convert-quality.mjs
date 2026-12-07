// PDF→엑셀·워드 변환 품질. 가상 회사·금액만 쓴다.
// 실행: node --test tests/convert-quality.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artDir = process.env.ARTIFACTS || '/opt/cursor/artifacts';

function loadApi(file) {
  const src = fs.readFileSync(file, 'utf8');
  const window = {};
  const api = new Function('T', 'document', 'window', 'ZIP', 'h', 'singlePdf', src + '\nreturn window.__dgbP2x;')(
    {}, {head: {appendChild() {}}}, window, null, function () { return {}; }, null);
  assert.ok(api && api.layout, '변환 함수를 불러오지 못했습니다');
  return api;
}

const api = loadApi(path.join(root, 'src/excel2.part.js'));

function H(y, x0, x1) { return {o: 0, a: y, b1: x0, b2: x1, w: 0.8, c: [0, 0, 0]}; }
function V(x, y0, y1) { return {o: 1, a: x, b1: y0, b2: y1, w: 0.8, c: [0, 0, 0]}; }
function item(s, x, y, w, size) {
  return {s, x, y, w: w == null ? Math.max(12, s.length * 6) : w, size: size || 10, c: [0, 0, 0], bold: false, font: 'Malgun Gothic', rot: false, ang: 0};
}
function put(items, s, x0, x1, y0, y1, size) {
  items.push(item(s, x0 + 3, y0 + (y1 - y0) * 0.72, Math.max(10, (x1 - x0) - 8), size || 9));
}

// 가상 거래내역서: 테두리 없는 제목, 왼쪽 매입처, 오른쪽 공급자(병합), 품목 30행, 합계.
function statementModel() {
  const segs = [];
  const sx = [280, 325, 390, 450, 500, 560];
  const sy = [72, 96, 120, 144, 168];
  segs.push(H(sy[0], sx[0], sx[5]), H(sy[4], sx[0], sx[5]));
  for (let r = 1; r < 4; r++) segs.push(H(sy[r], sx[1], sx[5]));
  segs.push(V(sx[0], sy[0], sy[4]), V(sx[1], sy[0], sy[4]), V(sx[2], sy[0], sy[4]));
  segs.push(V(sx[3], sy[1], sy[2]), V(sx[3], sy[3], sy[4]));
  segs.push(V(sx[4], sy[1], sy[2]), V(sx[4], sy[3], sy[4]));
  segs.push(V(sx[5], sy[0], 190 + 32 * 18));
  const ix = [40, 100, 180, 250, 320, 400, 480, 560];
  const iys = [];
  for (let i = 0; i <= 32; i++) iys.push(190 + i * 18);
  iys.forEach(function (y) { segs.push(H(y, ix[0], ix[7])); });
  ix.forEach(function (x, ci) {
    if (ci === 0 || ci === ix.length - 1) segs.push(V(x, iys[0], iys[32]));
    else {
      segs.push(V(x, iys[0], iys[31]));
      if (ci > 2) segs.push(V(x, iys[31], iys[32]));
    }
  });
  const items = [];
  items.push(item('2026년 10월 거래내역서', 168, 36, 230, 16));
  items.push(item('한빛상사', 48, 90, 80, 11));
  items.push(item('서울특별시 중구 을지로 12', 48, 114, 170, 11));
  items.push(item('전화 02-000-0000', 48, 138, 120, 11));
  put(items, '공급자', sx[0], sx[1], sy[0], sy[4], 10);
  put(items, '등록번호', sx[1], sx[2], sy[0], sy[1]);
  put(items, '123-45-67890', sx[2], sx[5], sy[0], sy[1]);
  put(items, '상호', sx[1], sx[2], sy[1], sy[2]);
  put(items, '푸른무역', sx[2], sx[3], sy[1], sy[2]);
  put(items, '성명', sx[3], sx[4], sy[1], sy[2]);
  put(items, '김하늘', sx[4], sx[5], sy[1], sy[2]);
  put(items, '주소', sx[1], sx[2], sy[2], sy[3]);
  put(items, '부산광역시 해운대구 센텀로 1', sx[2], sx[5], sy[2], sy[3]);
  put(items, '업태', sx[1], sx[2], sy[3], sy[4]);
  put(items, '도매', sx[2], sx[3], sy[3], sy[4]);
  put(items, '종목', sx[3], sx[4], sy[3], sy[4]);
  put(items, '가구', sx[4], sx[5], sy[3], sy[4]);
  const heads = ['일자', '품명', '규격', '수량', '단가', '공급가액', '세액'];
  for (let c = 0; c < 7; c++) put(items, heads[c], ix[c], ix[c + 1], iys[0], iys[1], 9);
  for (let r = 1; r <= 30; r++) {
    const y0 = iys[r], y1 = iys[r + 1];
    put(items, '11-01', ix[0], ix[1], y0, y1, 8);
    put(items, '품목' + r, ix[1], ix[2], y0, y1, 8);
    put(items, 'EA', ix[2], ix[3], y0, y1, 8);
    put(items, String(r), ix[3], ix[4], y0, y1, 8);
    put(items, '1000', ix[4], ix[5], y0, y1, 8);
    put(items, String(1000 * r), ix[5], ix[6], y0, y1, 8);
    put(items, String(100 * r), ix[6], ix[7], y0, y1, 8);
  }
  put(items, '합계', ix[0], ix[3], iys[31], iys[32], 9);
  put(items, '465000', ix[5], ix[6], iys[31], iys[32], 9);
  return {items, segs, iys};
}

function cellText(sh) {
  const out = [];
  Object.keys(sh.cells).forEach(function (k) {
    const d = sh.cells[k] && sh.cells[k].d;
    if (d) out.push({k, d: String(d), r: +k.split(':')[0], c: +k.split(':')[1]});
  });
  return out;
}
function findText(cells, s) { return cells.filter(function (c) { return c.d.indexOf(s) >= 0; }); }
function charSplit(d) {
  const lines = String(d).split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  if (lines.length < 4) return false;
  const shorts = lines.filter(function (l) { return l.length <= 1; }).length;
  return shorts >= lines.length * 0.6;
}

function runStatement(engine) {
  const model = statementModel();
  const pm = engine.layout(model.items, {segs: model.segs, fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const sh = engine.sheet('거래');
  engine.append(sh, pm);
  return {pm, sh, html: engine.preview(sh), docx: engine.docx ? engine.docx(pm) : '', model};
}

test('한 표는 열을 쪼개지 않고 높음이다', function () {
  const xs = [40, 140, 240, 340], ys = [40, 70, 100, 130], segs = [], items = [];
  ys.forEach(function (y) { segs.push(H(y, xs[0], xs[3])); });
  xs.forEach(function (x) { segs.push(V(x, ys[0], ys[3])); });
  const words = [['가나다', '라마바', '사아자'], ['10', '20', '30'], ['40', '50', '60']];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) items.push(item(words[r][c], xs[c] + 8, ys[r] + 22, 40, 10));
  const pm = api.layout(items, {segs, fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const sh = api.sheet('t');
  api.append(sh, pm);
  assert.equal(pm.tables.length, 1);
  assert.equal(pm.tables[0].nr, 3);
  assert.equal(pm.tables[0].nc, 3);
  assert.equal(pm.q, 'HIGH_FIDELITY');
  assert.equal(api.labels[pm.q], '높음');
});

test('거래내역서: 제목 전체 병합, 공급자 구조, 글자 분할 없음', function () {
  const {pm, sh, html, docx} = runStatement(api);
  const supplier = pm.tables.filter(function (t) { return t.X[0] > 200 && t.Y[0] < 100; });
  const items = pm.tables.filter(function (t) { return t.nr >= 30; });
  assert.equal(supplier.length, 1, '공급자 표가 따로 있어야 합니다');
  assert.equal(items.length, 1, '품목 표가 따로 있어야 합니다');
  assert.notEqual(supplier[0], items[0]);
  assert.ok(items[0].X[0] < 80, '품목 표가 왼쪽에서 시작해야 합니다');
  assert.ok(supplier[0].nc >= 4 && supplier[0].nc <= 6, '공급자 열이 조각나지 않아야 합니다: ' + supplier[0].nc);
  assert.equal(items[0].nr, 32);

  const cells = cellText(sh);
  const title = findText(cells, '거래내역서');
  assert.equal(title.length, 1);
  const tm = sh.merges.find(function (m) { return m[0] === title[0].r && m[1] === title[0].c; });
  assert.ok(tm, '제목 병합이 없습니다');
  assert.equal(tm[1], 0);
  assert.equal(tm[3], sh.maxC, '제목이 표 전체 너비로 합쳐져야 합니다');
  assert.equal(tm[3] - tm[1] + 1 >= items[0].nc, true);
  assert.equal(sh.cells[title[0].k].s.al.h, 'center');

  const buyer = findText(cells, '한빛상사')[0];
  const host = findText(cells, '공급자')[0];
  assert.ok(buyer && host);
  assert.equal(buyer.r, host.r, '매입처 글자가 공급자 표 옆에 있어야 합니다');
  assert.ok(buyer.c < host.c);

  const hostMerge = sh.merges.find(function (m) { return m[0] === host.r && m[1] === host.c; });
  assert.ok(hostMerge && hostMerge[2] - hostMerge[0] >= 3, '공급자 칸 세로 병합');
  assert.equal(host.d, '공급자');
  ['등록번호', '푸른무역', '성명', '김하늘', '품목30', '합계'].forEach(function (s) {
    const hit = findText(cells, s);
    assert.equal(hit.length, 1, s);
    assert.equal(charSplit(hit[0].d), false, s);
    assert.equal(hit[0].d.indexOf('\n'), -1, s);
  });
  assert.equal(findText(cells, '품목1').some(function (c) { return c.d === '품목1'; }), true);
  cells.forEach(function (c) { assert.equal(charSplit(c.d), false, c.d); });

  assert.equal(pm.q, 'HIGH_FIDELITY', pm.reason || '');
  assert.equal(api.labels[pm.q], '높음');

  const cols = Array.from(html.matchAll(/<col style="width:(\d+)px">/g)).map(function (m) { return +m[1]; });
  assert.equal(cols.length, sh.maxC + 1);
  for (let c = 0; c <= sh.maxC; c++) {
    assert.equal(cols[c], Math.max(28, Math.round((sh.colW[c] || 8.5) * 8)));
  }
  assert.ok(html.indexOf('colspan="' + (sh.maxC + 1) + '"') >= 0);
  assert.ok(html.indexOf('거래내역서') >= 0);

  assert.ok(docx.indexOf('<w:tbl>') >= 0);
  assert.ok(docx.indexOf('<w:vMerge') >= 0);
  assert.ok(docx.indexOf('<w:gridSpan') >= 0);
  assert.ok(docx.indexOf('>한빛상사</w:t>') >= 0);
  assert.ok(docx.indexOf('>공급자</w:t>') >= 0);
  assert.ok(docx.indexOf('>푸른무역</w:t>') >= 0);
  assert.ok(docx.indexOf('>품목30</w:t>') >= 0);
  assert.ok(docx.indexOf('한빛상사') < docx.indexOf('>공급자</w:t>'));
  const grids = docx.split('<w:tbl>').slice(1);
  grids.forEach(function (chunk) {
    const grid = (chunk.match(/<w:gridCol /g) || []).length;
    const row = chunk.split('<w:tr>')[1] || '';
    let span = 0;
    const tags = row.split('<w:tc>');
    tags.slice(1).forEach(function (tc) {
      const m = /<w:gridSpan w:val="(\d+)"/.exec(tc);
      span += m ? +m[1] : 1;
    });
    if (grid) assert.equal(span, grid, '워드 표 칸 수가 열 수와 같아야 합니다');
  });
});

test('겹친 같은 글자는 한 번만 남긴다', function () {
  const base = item('거래처', 40, 80, 48, 12);
  const dup = item('거래처', 40.4, 80.2, 48, 12);
  const next = item('김하늘', 40, 104, 48, 12);
  const kept = api.dedupe([base, dup, next, item('거래처', 200, 80, 48, 12)]);
  assert.equal(kept.length, 3);
  const pm = api.layout([base, dup, next], {segs: [], fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const sh = api.sheet('겹침');
  api.append(sh, pm);
  const cells = cellText(sh).map(function (c) { return c.d; });
  assert.equal(cells.filter(function (d) { return d.indexOf('거래처') >= 0; }).length, 1);
  assert.ok(cells.some(function (d) { return d === '거래처' || d.replace(/\s/g, '') === '거래처'; }));
  assert.equal(cells.join('\n').split('거래처').length - 1, 1);
});

test('같은 줄의 들쭉날쭉한 기준선은 한 줄로 모인다', function () {
  const items = [];
  const word = '품명수량';
  word.split('').forEach(function (ch, i) {
    items.push(item(ch, 40 + i * 16, 100 + (i % 2 ? 1.4 : -0.8), 14, 11));
  });
  items.push(item('사과', 40, 126, 30, 11));
  const lines = api.lines(items);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text.replace(/\s/g, ''), '품명수량');
  assert.equal(lines[1].text.replace(/\s/g, ''), '사과');
});

test('여러 열 한글 표는 칸마다 한 번씩이다', function () {
  const xs = [40, 160, 280, 400], ys = [80, 110, 140], segs = [], items = [];
  ys.forEach(function (y) { segs.push(H(y, xs[0], xs[3])); });
  xs.forEach(function (x) { segs.push(V(x, ys[0], ys[2])); });
  const grid = [['품명', '수량', '금액'], ['사과', '3', '1200']];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const word = grid[r][c];
    items.push(item(word, xs[c] + 6, ys[r] + 22, 40, 11));
    items.push(item(word, xs[c] + 6.3, ys[r] + 22.2, 40, 11));
  }
  const pm = api.layout(items, {segs, fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const sh = api.sheet('표');
  api.append(sh, pm);
  const cells = cellText(sh);
  grid.flat().forEach(function (word) {
    const hit = cells.filter(function (c) { return c.d.replace(/\s/g, '').indexOf(word) >= 0; });
    assert.equal(hit.length, 1, word);
    assert.equal(hit[0].d.replace(/\s/g, '').split(word).length - 1, 1, word);
  });
  const csv = api.csv(sh);
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  assert.ok(csv.includes('품명'));
  assert.ok(csv.includes('사과'));
  assert.equal(Buffer.from(csv, 'utf8')[0], 0xEF);
});

test('자간이 넓은 제목도 표 너비로 합친다', function () {
  const segs = [], items = [];
  const xs = [40, 160, 280, 400], ys = [80, 110, 140];
  ys.forEach(function (y) { segs.push(H(y, xs[0], xs[3])); });
  xs.forEach(function (x) { segs.push(V(x, ys[0], ys[2])); });
  let x = 70;
  '거래내역서'.split('').forEach(function (ch) { items.push(item(ch, x, 36, 14, 16)); x += 40; });
  put(items, '가', xs[0], xs[1], ys[0], ys[1], 10);
  put(items, '나', xs[1], xs[2], ys[0], ys[1], 10);
  put(items, '다', xs[2], xs[3], ys[0], ys[1], 10);
  put(items, '1', xs[0], xs[1], ys[1], ys[2], 10);
  put(items, '2', xs[1], xs[2], ys[1], ys[2], 10);
  put(items, '3', xs[2], xs[3], ys[1], ys[2], 10);
  const pm = api.layout(items, {segs, fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const sh = api.sheet('t');
  api.append(sh, pm);
  const title = cellText(sh).find(function (c) { return c.d.indexOf('거') >= 0 && c.d.indexOf('서') >= 0; });
  assert.ok(title, '제목');
  '거래내역서'.split('').forEach(function (ch) { assert.ok(title.d.indexOf(ch) >= 0, ch); });
  const m = sh.merges.find(function (mg) { return mg[0] === title.r && mg[1] === title.c; });
  assert.ok(m && m[3] === sh.maxC && m[3] > 0);
});

test('깨진 결과는 높음이 아니다', function () {
  const sh = api.sheet('깨짐');
  sh.cells['0:0'] = {v: '2026년 10월 거래내역서', t: 's', z: null, d: '2026년 10월 거래내역서', s: {al: {h: 'left', v: 'center'}}};
  sh.colW[0] = 1.5; sh.colW[1] = 1.6; sh.colW[2] = 1.4; sh.colW[3] = 1.5;
  sh.maxC = 3; sh.maxR = 3;
  sh.cells['1:0'] = {v: '공\n급\n자\n등\n록', t: 's', z: null, d: '공\n급\n자\n등\n록', s: {}};
  const pm = {
    tables: [{nc: 4, nr: 3, X: [0, 10, 20, 30, 40], Y: [0, 10, 20, 30]}],
    lines: [],
    stats: {items: 20, inTables: 16, irregular: 1, images: 0, rotated: 0},
    q: 'HIGH_FIDELITY'
  };
  const flow = [{k: 'title', line: {cells: [{s: '2026년 10월 거래내역서'}], items: [{}], size: 16}, x0: 10, x1: 40}];
  api.judge(pm, sh, flow);
  assert.equal(pm.q, 'LOW_FIDELITY');
  assert.equal(api.labels[pm.q], '낮음');
  assert.match(pm.reason, /제목|글자|조각|병합/);
  assert.notEqual(api.labels[pm.q], '높음');
});

test('다단 글자는 왼쪽을 읽은 뒤 오른쪽을 읽는다', function () {
  const items = [];
  ['왼쪽첫번째문장', '왼쪽두번째문장', '왼쪽세번째문장', '왼쪽네번째문장'].forEach(function (s, i) { items.push(item(s, 40, 80 + i * 22, 120, 11)); });
  ['오른쪽첫번째문장', '오른쪽두번째문장', '오른쪽세번째문장', '오른쪽네번째문장'].forEach(function (s, i) { items.push(item(s, 360, 82 + i * 22, 120, 11)); });
  const pm = api.layout(items, {segs: [], fills: [], marks: [], images: 0}, {width: 595, height: 842});
  const xml = api.docx(pm);
  const a = xml.indexOf('왼쪽첫번째문장'), b = xml.indexOf('왼쪽네번째문장'), c = xml.indexOf('오른쪽첫번째문장');
  assert.ok(a >= 0 && b > a && c > b);
});

test('오피스→PDF는 그림 PDF라고 밝히고 2배 이상이다', function () {
  const office = fs.readFileSync(path.join(root, 'src/office.part.js'), 'utf8');
  const pdf = fs.readFileSync(path.join(root, 'assets/pdf-tools.js'), 'utf8');
  for (const src of [office, pdf]) {
    assert.match(src, /Math\.max\(2, \+opt\.scale \|\| 2\)/);
    assert.match(src, /이미지 PDF \(글자 선택 불가\)/);
    assert.match(src, /dogubox-image-pdf/);
    assert.match(src, /그림 PDF로 저장/);
    assert.match(src, /image\/jpeg', 0\.92/);
    assert.match(src, /p2xDocxPieces\(pm\)/);
  }
  assert.equal(office.includes('바르고'), false);
  assert.equal(office.includes('이영학'), false);
  assert.equal(pdf.includes(fs.readFileSync(path.join(root, 'src/excel2.part.js'), 'utf8')), true);
});

function shot(html, file) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const htmlPath = file.replace(/\.png$/, '.html');
  fs.writeFileSync(htmlPath, html);
  const chrome = process.env.CHROME || 'google-chrome';
  spawnSync('timeout', ['8', chrome, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=980,1400', '--screenshot=' + file, 'file://' + htmlPath], {timeout: 12000});
  return fs.existsSync(file) && fs.statSync(file).size > 1000;
}

function pageHtml(body) {
  return '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#fff;font-family:"WenQuanYi Micro Hei","Noto Sans CJK KR",sans-serif} .pg{width:920px;padding:16px}</style><div class="pg">' + body + '</div>';
}

test('원본·결과 그림을 비교한다', function () {
  const cur = runStatement(api);
  let before = null;
  const oldFile = '/tmp/excel2.part.js.bak';
  if (fs.existsSync(oldFile)) {
    const oldSrc = fs.readFileSync(oldFile, 'utf8') + '\nif (typeof window !== "undefined") window.__dgbP2x = { layout: p2xLayout, append: p2xAppend, sheet: p2xSheet, preview: p2xPreview, labels: P2X_QN };';
    const window = {};
    const oldApi = new Function('T', 'document', 'window', 'ZIP', 'h', 'singlePdf', oldSrc + '\nreturn window.__dgbP2x;')(
      {}, {head: {appendChild() {}}}, window, null, function () { return {}; }, null);
    before = runStatement(oldApi);
  }
  fs.mkdirSync(artDir, {recursive: true});
  const source = pageHtml('<div style="position:relative;width:860px;height:1100px;font-size:13px">' +
    '<div style="position:absolute;left:200px;top:20px;width:420px;text-align:center;font-size:22px;font-weight:700">2026년 10월 거래내역서</div>' +
    '<div style="position:absolute;left:36px;top:78px;width:250px;line-height:1.7">한빛상사<br>서울특별시 중구 을지로 12<br>전화 02-000-0000</div>' +
    '<table style="position:absolute;left:360px;top:70px;border-collapse:collapse;font-size:12px">' +
    '<tr><td rowspan="4" style="border:1px solid #111;padding:4px 8px">공급자</td><td style="border:1px solid #111;padding:4px 8px">등록번호</td><td colspan="3" style="border:1px solid #111;padding:4px 8px">123-45-67890</td></tr>' +
    '<tr><td style="border:1px solid #111;padding:4px 8px">상호</td><td style="border:1px solid #111;padding:4px 8px">푸른무역</td><td style="border:1px solid #111;padding:4px 8px">성명</td><td style="border:1px solid #111;padding:4px 8px">김하늘</td></tr>' +
    '<tr><td style="border:1px solid #111;padding:4px 8px">주소</td><td colspan="3" style="border:1px solid #111;padding:4px 8px">부산광역시 해운대구 센텀로 1</td></tr>' +
    '<tr><td style="border:1px solid #111;padding:4px 8px">업태</td><td style="border:1px solid #111;padding:4px 8px">도매</td><td style="border:1px solid #111;padding:4px 8px">종목</td><td style="border:1px solid #111;padding:4px 8px">가구</td></tr></table>' +
    '<table style="position:absolute;left:36px;top:230px;border-collapse:collapse;font-size:12px;width:820px"><tr>' +
    ['일자', '품명', '규격', '수량', '단가', '공급가액', '세액'].map(function (h) { return '<th style="border:1px solid #111;padding:3px 6px">' + h + '</th>'; }).join('') +
    '</tr><tr><td style="border:1px solid #111;padding:3px 6px">11-01</td><td style="border:1px solid #111;padding:3px 6px">품목1</td><td style="border:1px solid #111">EA</td><td style="border:1px solid #111">1</td><td style="border:1px solid #111">1000</td><td style="border:1px solid #111">1000</td><td style="border:1px solid #111">100</td></tr>' +
    '<tr><td colspan="7" style="border:1px solid #111;padding:6px;color:#667">… 품목 2–29 생략 …</td></tr>' +
    '<tr><td style="border:1px solid #111;padding:3px 6px">11-01</td><td style="border:1px solid #111">품목30</td><td style="border:1px solid #111">EA</td><td style="border:1px solid #111">30</td><td style="border:1px solid #111">1000</td><td style="border:1px solid #111">30000</td><td style="border:1px solid #111">3000</td></tr>' +
    '<tr><td colspan="3" style="border:1px solid #111;padding:3px 6px">합계</td><td colspan="4" style="border:1px solid #111">465000</td></tr></table></div>');
  const afterHtml = pageHtml('<style>.yp-x2{border-collapse:collapse;font-size:13px;table-layout:fixed}.yp-x2 td{padding:3px 7px;white-space:pre-wrap;vertical-align:middle;word-break:break-all}</style>' + cur.html);
  const srcPng = path.join(artDir, 'statement-source.png');
  const afterPng = path.join(artDir, 'statement-after.png');
  const okSrc = shot(source, srcPng);
  const okAfter = shot(afterHtml, afterPng);
  let beforePng = null, okBefore = false;
  if (before) {
    beforePng = path.join(artDir, 'statement-before.png');
    okBefore = shot(pageHtml('<style>.yp-x2{border-collapse:collapse;font-size:13px}.yp-x2 td{padding:3px 7px;white-space:pre-wrap;vertical-align:middle;min-width:24px}</style>' + before.html), beforePng);
  }
  function structureScore(res) {
    let s = 0;
    const notes = [];
    const supplier = res.pm.tables.find(function (t) { return t.X[0] > 200 && t.nr <= 8; });
    const grid = res.pm.tables.find(function (t) { return t.nr >= 30; });
    if (supplier && grid && supplier !== grid) { s += 25; notes.push('표를 따로 유지'); }
    else notes.push('표 격자가 한곳으로 합쳐짐');
    const cells = cellText(res.sh);
    const title = cells.find(function (c) { return c.d.indexOf('거래내역서') >= 0; });
    const tm = title && res.sh.merges.find(function (m) { return m[0] === title.r && m[1] === title.c; });
    if (tm && tm[1] === 0 && tm[3] === res.sh.maxC && tm[3] > tm[1]) { s += 20; notes.push('제목 전체 병합'); }
    else notes.push('제목이 한 칸');
    const buyer = cells.find(function (c) { return c.d.indexOf('한빛상사') >= 0; });
    const host = cells.find(function (c) { return c.d === '공급자'; });
    if (buyer && host && buyer.r === host.r && buyer.c < host.c && supplier && grid && supplier !== grid) { s += 15; notes.push('왼쪽 글자와 오른쪽 표'); }
    else notes.push('좌우 배치 실패');
    if (!cells.some(function (c) { return charSplit(c.d); })) { s += 20; notes.push('글자가 쪼개지지 않음'); }
    else notes.push('글자 분할');
    if (grid && grid.nr === 32) { s += 10; notes.push('품목 32행'); }
    if (res.pm.q === 'HIGH_FIDELITY') s += 10;
    else if (res.pm.q !== 'HIGH_FIDELITY') { s += 5; notes.push('품질 ' + (api.labels[res.pm.q] || res.pm.q)); }
    return {score: s, notes: notes};
  }
  const score = {
    before: before ? Object.assign({q: before.pm.q, label: api.labels[before.pm.q] || before.pm.q, reason: before.pm.reason || '', tables: before.pm.tables.map(function (t) { return t.nc + 'x' + t.nr; })}, {structure: structureScore(before)}) : null,
    after: Object.assign({q: cur.pm.q, label: api.labels[cur.pm.q], reason: cur.pm.reason || '', tables: cur.pm.tables.map(function (t) { return t.nc + 'x' + t.nr; })}, {structure: structureScore(cur)})
  };
  function recall(sh) {
    const blob = cellText(sh).map(function (c) { return c.d; }).join('\n');
    const keys = ['거래내역서', '한빛상사', '서울특별시 중구 을지로 12', '공급자', '푸른무역', '김하늘', '품목1', '품목30', '합계'];
    const hit = keys.filter(function (k) { return blob.indexOf(k) >= 0; }).length;
    return Math.round(100 * hit / keys.length);
  }
  score.beforeRecall = before ? recall(before.sh) : null;
  score.afterRecall = recall(cur.sh);
  if (okSrc && okAfter) {
    const pyCode = [
      'from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat',
      'import os, sys',
      'src, after, before, out = sys.argv[1:]',
      'def fit(p):',
      '    im = Image.open(p).convert("RGB")',
      '    w = 860',
      '    h = max(1, round(im.height * w / im.width))',
      '    return im.resize((w, min(h, 1400)))',
      'def label(im, text):',
      '    d = ImageDraw.Draw(im)',
      '    d.rectangle((0,0,im.width,28), fill=(17,24,39))',
      '    d.text((8,6), text, fill=(255,255,255))',
      '    return im',
      'A, B = label(fit(src), "source"), label(fit(after), "after")',
      'H = min(A.height, B.height)',
      'A, B = A.crop((0,0,860,H)), B.crop((0,0,860,H))',
      'diff = ImageChops.difference(A, B)',
      'mean = sum(ImageStat.Stat(diff).mean)/3',
      'print(round(100*(1-mean/255),1))',
      'pair = Image.new("RGB", (860*2+16, H), "white")',
      'pair.paste(A,(0,0)); pair.paste(B,(876,0)); pair.save(out)',
      'if before and os.path.exists(before) and os.path.getsize(before) > 1000:',
      '    C = label(fit(before), "before")',
      '    th = min(H, C.height)',
      '    trio = Image.new("RGB", (860*3+32, th), "white")',
      '    trio.paste(A.crop((0,0,860,th)),(0,0))',
      '    trio.paste(C.crop((0,0,860,th)),(876,0))',
      '    trio.paste(B.crop((0,0,860,th)),(1752,0))',
      '    trio.save(os.path.join(os.path.dirname(out), "statement-trio.png"))'
    ].join('\n');
    const py = spawnSync('python3', ['-c', pyCode, srcPng, afterPng, beforePng || '', path.join(artDir, 'statement-pair.png')], {encoding: 'utf8'});
    const sim = parseFloat((py.stdout || '').trim());
    if (Number.isFinite(sim)) score.visualSimilarity = sim;
    if (py.status !== 0) score.visualError = (py.stderr || '').slice(0, 400);
  } else score.shot = {src: okSrc, after: okAfter, before: okBefore};
  fs.writeFileSync(path.join(artDir, 'convert-fidelity.json'), JSON.stringify(score, null, 2));
  console.log('FIDELITY', JSON.stringify(score));
  assert.equal(score.afterRecall, 100);
  if (score.before) assert.ok(score.after.tables.length >= 2);
});
