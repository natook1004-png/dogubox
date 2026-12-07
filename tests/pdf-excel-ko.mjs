// 한글 PDF → 엑셀: 겹친 굵은 글자, 여러 열, CID 글꼴.
// 실행: node --test tests/pdf-excel-ko.mjs
// pdf-lib·pdfjs-dist 는 Apache-2.0. 저장소 의존성으로 넣지 않고, 있으면 그 경로를 쓴다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stack = process.env.PDF_STACK || '/tmp/dgb-pdf';
const fontPath = process.env.KO_FONT || '/tmp/ko-full.ttf';

function loadApi() {
  const src = fs.readFileSync(path.join(root, 'src/excel2.part.js'), 'utf8');
  const window = {};
  return new Function('T', 'document', 'window', 'ZIP', 'h', 'singlePdf', src + '\nreturn window.__dgbP2x;')(
    {}, {head: {appendChild() {}}}, window, null, function () { return {}; }, null);
}

function stackReady() {
  return fs.existsSync(path.join(stack, 'node_modules/pdf-lib/package.json'))
    && fs.existsSync(path.join(stack, 'node_modules/pdfjs-dist/package.json'))
    && fs.existsSync(fontPath);
}

function textItems(pdfjs, tc, viewport) {
  const items = [];
  for (const it of tc.items) {
    if (!it.str || !it.transform || !String(it.str).trim()) continue;
    const t = pdfjs.Util.transform(viewport.transform, it.transform);
    const size = Math.hypot(t[2], t[3]) || Math.abs(it.transform[3]) || 10;
    const denom = Math.hypot(it.transform[2], it.transform[3]) || size;
    items.push({
      s: it.str, x: t[4], y: t[5], w: it.width * (size / denom), size,
      c: [0, 0, 0], bold: false, font: 'Malgun Gothic', rot: false, ang: 0,
    });
  }
  return items;
}

async function makePdf(PDFDocument, fontkit) {
  const fontBytes = fs.readFileSync(fontPath);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes, {subset: true});
  const page = doc.addPage([595, 842]);
  page.drawText('거래처', {x: 48, y: 760, size: 16, font});
  page.drawText('거래처', {x: 48.35, y: 760, size: 16, font});
  const headers = [['품명', 48], ['수량', 180], ['금액', 280]];
  const rows = [['사과', '3', '1200'], ['배', '2', '800']];
  headers.forEach(function (h) { page.drawText(h[0], {x: h[1], y: 700, size: 12, font}); });
  rows.forEach(function (row, r) {
    row.forEach(function (cell, c) {
      page.drawText(cell, {x: headers[c][1], y: 670 - r * 22, size: 12, font});
    });
  });
  return doc.save();
}

test('한글 PDF에서 겹친 글자는 한 번이고 표 칸은 깨지지 않는다', {skip: stackReady() ? false : 'pdf-lib·pdfjs-dist 또는 한글 글꼴 없음'}, async function () {
  const require = createRequire(path.join(stack, 'package.json'));
  const {PDFDocument} = require('pdf-lib');
  const fontkit = require('@pdf-lib/fontkit');
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const worker = path.join(stack, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.js');
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const bytes = await makePdf(PDFDocument, fontkit);
  const cmaps = path.join(stack, 'node_modules/pdfjs-dist/cmaps/');
  const fonts = path.join(stack, 'node_modules/pdfjs-dist/standard_fonts/');
  const loading = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: cmaps,
    cMapPacked: true,
    standardFontDataUrl: fonts,
    isEvalSupported: false,
    useWorkerFetch: false,
    disableWorker: true,
  });
  const doc = await loading.promise;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({scale: 1});
  const tc = await page.getTextContent({includeMarkedContent: false, disableNormalization: false});
  const raw = tc.items.map(function (it) { return it.str; }).join('');
  assert.match(raw, /거래처/);
  assert.doesNotMatch(raw, /\uFFFD|\(cid:/);
  const items = textItems(pdfjs, tc, viewport);
  const dup = items.filter(function (it) { return it.s.indexOf('거래처') >= 0; });
  assert.ok(dup.length >= 2, '가짜 굵기 PDF는 같은 글자를 두 번 넣는다');
  const api = loadApi();
  const kept = api.dedupe(items);
  assert.equal(kept.filter(function (it) { return it.s.indexOf('거래처') >= 0; }).length, 1);
  const pm = api.layout(items, {segs: [], fills: [], marks: [], images: 0}, {width: viewport.width, height: viewport.height});
  const sh = api.sheet('한글');
  api.append(sh, pm);
  const texts = Object.values(sh.cells).map(function (c) { return String(c.d || ''); });
  const joined = texts.join('\n');
  assert.equal(joined.split('거래처').length - 1, 1);
  for (const word of ['품명', '수량', '금액', '사과', '배', '1200', '800']) {
    assert.equal(joined.split(word).length - 1, 1, word);
  }
  const csv = api.csv(sh);
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  assert.ok(csv.includes('거래처'));
  assert.ok(csv.includes('품명'));
  await doc.destroy();
});
