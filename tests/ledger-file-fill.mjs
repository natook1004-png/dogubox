// 장부 "파일로 불러오기" — 숫자·제목 줄·표 줄 맞추기. 브라우저와 같은 assets/ledger-fill.js.
// 실행: node tests/ledger-file-fill.mjs
import { createRequire } from 'module';
import { deflateRawSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const F = require('../assets/ledger-fill.js');
const here = dirname(fileURLToPath(import.meta.url));
const fixDir = join(here, 'fixtures');
mkdirSync(fixDir, { recursive: true });

let failed = 0;
function assert(cond, msg) {
  if (!cond) { failed++; console.error('FAIL ' + msg); }
  else console.log('ok ' + msg);
}
function eq(a, b, msg) { assert(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }

// ---------- 숫자 ----------
eq(F.parseMoney('1,234'), 1234, '쉼표');
eq(F.parseMoney('₩1,500원'), 1500, '원화 기호와 원');
eq(F.parseMoney('２'), 2, '전각 숫자');
eq(F.parseMoney('－100'), -100, '전각 마이너스');
eq(F.parseMoney('(1,200)'), -1200, '괄호 음수');
eq(F.parseMoney(-3), -3, '숫자 음수');
eq(F.parseMoney(''), 0, '빈 칸');
eq(F.parseMoney('원'), 0, '원만');
eq(F.toDate('2026년 11월 9일'), '2026-11-09', '한글 날짜');
eq(F.toDate('2026.11.09'), '2026-11-09', '점 날짜');
eq(F.lineAmounts(10, 2200, 'ex').sup, 22000, '공급가액');
eq(F.lineAmounts(10, 2200, 'ex').tax, 2200, '세액 10% 버림');
eq(F.lineAmounts(1, 12345678901, 'ex').sup, 12345678901, '11자리 공급가액');
eq(F.lineAmounts(1, 12345678901, 'ex').tax, Math.floor(12345678901 * 0.1), '11자리 세액');
eq(F.lineAmounts(10, 1100, 'in').sup + F.lineAmounts(10, 1100, 'in').tax, 11000, '포함 합계');
eq(F.lineAmounts(10, 1100, 'none').tax, 0, '면세 세액');

// ---------- 제목 줄 ----------
const koHead = F.headerOf(['품명', '규격', '수량', '단가', '금액', '비고']);
assert(koHead._ok && koHead.name === 0 && koHead.spec === 1 && koHead.qty === 2 && koHead.price === 3 && koHead.amount === 4 && koHead.note === 5, '한글 제목 줄');
const enHead = F.headerOf(['Item', 'Spec', 'Qty', 'Unit Price', 'Amount', 'Note']);
assert(enHead._ok && enHead.name === 0 && enHead.qty === 2 && enHead.price === 3 && enHead.note === 5, '영문 제목 줄');
assert(!F.headerOf(['거래처', '한빛상사'])._ok, '거래처 줄은 제목이 아님');
const paren = F.headerOf(['품명', '수량', '단가(원)', '금액(원)']);
assert(paren._ok && paren.price === 2 && paren.amount === 3, '괄호 단위 제목');

const nasty = '<script>alert(1)</script>';
const matrix = [
  ['제목', '11월 포장재'],
  ['거래처', '한빛상사'],
  ['날짜', '2026-11-09'],
  [],
  ['품명', '규격', '수량', '단가', '금액', '비고'],
  ['종이박스 대', '600x400', 10, 2200, 99999, '급함'],
  ['노트', 'A4', '２', '₩1,500원', '3,000', ''],
  [nasty, '', 1, 12345678901, '', 'a<b'],
  ['반품', '', -1, 500, '', '파손'],
  ['합계', '', '', '', 99999, '']
];
const draft = F.draftFromRows(matrix);
eq(draft.needsMap, false, '제목 줄을 찾음');
eq(draft.pname, '한빛상사', '거래처');
eq(draft.date, '2026-11-09', '날짜');
eq(draft.title, '11월 포장재', '제목');
eq(draft.lines.length, 4, '합계 줄은 빼고 4줄');
eq(draft.lines[0].name, '종이박스 대', '첫 품명');
eq(draft.lines[0].qty, 10, '수량');
eq(draft.lines[0].price, 2200, '단가(파일 금액 99999는 무시)');
assert(draft.lines[0].warn.indexOf('금액') >= 0, '수량×단가 불일치 경고');
eq(draft.lines[1].qty, 2, '전각 수량');
eq(draft.lines[1].price, 1500, '원·쉼표 단가');
eq(draft.lines[1].warn, '', '맞는 금액은 경고 없음');
eq(draft.lines[2].name, nasty, '스크립트 문자열은 그대로');
eq(draft.lines[2].price, 12345678901, '11자리 단가');
eq(draft.lines[2].note, 'a<b', '비고의 <');
eq(draft.lines[3].qty, -1, '음수 수량');
const big = F.lineAmounts(draft.lines[2].qty, draft.lines[2].price, 'ex');
assert(String(big.sup).length >= 11, '공급가액 11자리 유지');
assert(!draft.lines.some(function (l) { return l.price === 99999; }), '파일 합계를 단가로 쓰지 않음');

const partners = [{id: 'c1', name: '한빛상사'}, {id: 'c2', name: '㈜바다식품'}, {id: 'c3', name: '대한포장'}];
eq(F.matchPartner('한빛상사', partners).id, 'c1', '거래처 일치');
eq(F.matchPartner('바다식품', partners).id, 'c2', '주식회사 표기 차이');
assert(F.matchPartner('없는곳', partners) == null, '없는 거래처');

const noHead = F.draftFromRows([
  ['종이박스 대', '600x400', 10, 2200, 99999, '급함'],
  ['노트', 'A4', 2, 1500, 3000, '']
]);
assert(noHead.needsMap, '제목 없으면 열 매핑');
eq(noHead.map.name, 0, '추정 품명 열');
eq(noHead.map.qty, 2, '추정 수량 열');
eq(noHead.map.price, 3, '추정 단가 열');
eq(noHead.lines.length, 2, '매핑으로 2줄');
eq(noHead.lines[0].price, 2200, '매핑 단가');

const many = [['품명', '수량', '단가']];
for (let i = 0; i < 205; i++) many.push(['품' + i, 1, 100]);
const capped = F.draftFromRows(many);
eq(capped.lines.length, 200, '200줄 제한');
assert(capped.truncated, '잘림 표시');

const text = F.draftFromText('견적서\n거래처 한빛상사\n날짜 2026-11-09\n제목 11월 포장재\n품명 규격 수량 단가 금액 비고\n종이박스 대 600x400 10 2,200 22,000 급함\n노트 A4 2 1,500 3,000\n');
eq(text.lines.length, 2, '글자 줄 2개');
eq(text.lines[0].qty, 10, '글자 수량');
eq(text.lines[0].price, 2200, '글자 단가');
eq(text.lines[0].spec, '600x400', '글자 규격');
eq(text.pname, '한빛상사', '글자 거래처');
eq(text.date, '2026-11-09', '글자 날짜');
eq(text.title, '11월 포장재', '글자 제목');
eq(F.kindOf('a.doc'), 'doc', 'doc 구분');
eq(F.kindOf('a.docx'), 'docx', 'docx 구분');
eq(F.MSG.doc.indexOf('.docx') >= 0, true, 'doc 안내 문구');

// ---------- 파일 ----------
function zipStore(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  Object.keys(files).forEach(function (name) {
    const nameBuf = Buffer.from(name);
    const raw = Buffer.isBuffer(files[name]) ? files[name] : Buffer.from(String(files[name]));
    const comp = deflateRawSync(raw);
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc >>> 0, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt32LE(crc >>> 0, 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(raw.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    parts.push(local, nameBuf, comp);
    central.push(cen, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  });
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat(parts.concat([centralBuf, end]));
}
function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const csv = [
  '제목,11월 포장재',
  '거래처,한빛상사',
  '날짜,2026-11-09',
  '',
  '품명,규격,수량,단가,금액,비고',
  '종이박스 대,600x400,10,2200,99999,급함',
  '노트,A4,２,"₩1,500원","3,000",',
  '"' + nasty.replace(/"/g, '""') + '",,1,12345678901,,a<b',
  '반품,,-1,500,,파손',
  '합계,,,,99999,'
].join('\n');
writeFileSync(join(fixDir, 'quote.csv'), csv);
const fromCsv = F.draftFromRows(F.parseCsv(readFileSync(join(fixDir, 'quote.csv'), 'utf8')));
eq(fromCsv.lines.length, 4, 'csv 줄 수');
eq(fromCsv.lines[2].name, nasty, 'csv 스크립트 품명');
eq(fromCsv.lines[2].price, 12345678901, 'csv 11자리');
eq(fromCsv.pname, '한빛상사', 'csv 거래처');
eq(fromCsv.lines[0].price, 2200, 'csv는 금액 칸을 단가로 쓰지 않음');

const strings = [];
function sstIndex(v) { const s = String(v); let i = strings.indexOf(s); if (i < 0) { strings.push(s); i = strings.length - 1; } return i; }
function cellXml(col, row, v) {
  const ref = col + row;
  if (typeof v === 'number') return '<c r="' + ref + '"><v>' + v + '</v></c>';
  return '<c r="' + ref + '" t="s"><v>' + sstIndex(v) + '</v></c>';
}
const xlsxRows = [
  [cellXml('A', 1, '제목'), cellXml('B', 1, '11월 포장재')],
  [cellXml('A', 2, '거래처'), cellXml('B', 2, '한빛상사')],
  [cellXml('A', 3, '날짜'), cellXml('B', 3, '2026-11-09')],
  [cellXml('A', 5, '품명'), cellXml('B', 5, '규격'), cellXml('C', 5, '수량'), cellXml('D', 5, '단가'), cellXml('E', 5, '금액'), cellXml('F', 5, '비고')],
  [cellXml('A', 6, '종이박스 대'), cellXml('B', 6, '600x400'), cellXml('C', 6, 10), cellXml('D', 6, 2200), cellXml('E', 6, 99999), cellXml('F', 6, '급함')],
  [cellXml('A', 7, '노트'), cellXml('B', 7, 'A4'), cellXml('C', 7, '２'), cellXml('D', 7, '₩1,500원'), cellXml('E', 7, '3,000')],
  [cellXml('A', 8, nasty), cellXml('C', 8, 1), cellXml('D', 8, 12345678901), cellXml('F', 8, 'a<b')],
  [cellXml('A', 9, '반품'), cellXml('C', 9, -1), cellXml('D', 9, 500), cellXml('F', 9, '파손')],
  [cellXml('A', 10, '합계'), cellXml('E', 10, 99999)]
];
const sheetXml = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
  + xlsxRows.map(function (cells, i) { return '<row r="' + (i < 3 ? i + 1 : i + 2) + '">' + cells.join('') + '</row>'; }).join('')
  + '</sheetData></worksheet>';
const sst = '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + strings.length + '">'
  + strings.map(function (s) { return '<si><t xml:space="preserve">' + xmlEsc(s) + '</t></si>'; }).join('') + '</sst>';
const xlsx = zipStore({
  '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
  '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="견적" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': sheetXml,
  'xl/sharedStrings.xml': sst
});
writeFileSync(join(fixDir, 'quote.xlsx'), xlsx);
const xrows = await F.readXlsxMatrix(readFileSync(join(fixDir, 'quote.xlsx')));
const fromX = F.draftFromRows(xrows);
eq(fromX.lines.length, 4, 'xlsx 줄 수');
eq(fromX.lines[0].name, '종이박스 대', 'xlsx 품명');
eq(fromX.lines[0].price, 2200, 'xlsx 단가');
eq(fromX.lines[1].qty, 2, 'xlsx 전각 수량');
eq(fromX.lines[2].name, nasty, 'xlsx 스크립트 품명');
eq(fromX.lines[2].price, 12345678901, 'xlsx 11자리');
eq(fromX.lines[2].note, 'a<b', 'xlsx 비고');
eq(fromX.pname, '한빛상사', 'xlsx 거래처');
eq(fromX.date, '2026-11-09', 'xlsx 날짜');
eq(fromX.title, '11월 포장재', 'xlsx 제목');

function wCell(text) { return '<w:tc><w:p><w:r><w:t xml:space="preserve">' + xmlEsc(text) + '</w:t></w:r></w:p></w:tc>'; }
function wRow(cells) { return '<w:tr>' + cells.map(wCell).join('') + '</w:tr>'; }
const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
  + '<w:p><w:r><w:t>제목 11월 포장재</w:t></w:r></w:p>'
  + '<w:p><w:r><w:t>거래처 한빛상사</w:t></w:r></w:p>'
  + '<w:p><w:r><w:t>날짜 2026-11-09</w:t></w:r></w:p>'
  + '<w:tbl><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="1400"/><w:gridCol w:w="1000"/><w:gridCol w:w="1400"/><w:gridCol w:w="1400"/><w:gridCol w:w="1200"/></w:tblGrid>'
  + wRow(['품명', '규격', '수량', '단가', '금액', '비고'])
  + wRow(['종이박스 대', '600x400', '10', '2200', '99999', '급함'])
  + wRow(['노트', 'A4', '２', '₩1,500원', '3,000', ''])
  + wRow([nasty, '', '1', '12345678901', '', 'a<b'])
  + wRow(['반품', '', '-1', '500', '', '파손'])
  + wRow(['합계', '', '', '', '99999', ''])
  + '</w:tbl></w:body></w:document>';
const docx = zipStore({ 'word/document.xml': docXml });
writeFileSync(join(fixDir, 'quote.docx'), docx);
const docxXml = await F.readDocxXml(readFileSync(join(fixDir, 'quote.docx')));
const fromDoc = F.draftFromDocxXml(docxXml);
eq(fromDoc.lines.length, 4, 'docx 줄 수');
eq(fromDoc.lines[2].name, nasty, 'docx 스크립트 품명');
eq(fromDoc.lines[2].price, 12345678901, 'docx 11자리');
eq(fromDoc.pname, '한빛상사', 'docx 거래처');
eq(fromDoc.title, '11월 포장재', 'docx 제목');
eq(fromDoc.lines[0].price, 2200, 'docx 단가');

function buildPdf(placements) {
  const chars = [];
  const index = new Map();
  function gid(ch) {
    if (!index.has(ch)) { chars.push(ch); index.set(ch, chars.length); }
    return index.get(ch);
  }
  const ops = ['BT', '/F1 12 Tf'];
  placements.forEach(function (p) {
    let hex = '';
    for (const ch of p.text) hex += gid(ch).toString(16).padStart(4, '0');
    ops.push('1 0 0 1 ' + p.x + ' ' + p.y + ' Tm <' + hex + '> Tj');
  });
  ops.push('ET');
  const bf = chars.map(function (ch, i) {
    return '<' + (i + 1).toString(16).padStart(4, '0') + '> <' + ch.codePointAt(0).toString(16).padStart(4, '0') + '>';
  }).join('\n');
  const cmap = [
    '/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def', '/CMapType 2 def',
    '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange',
    chars.length + ' beginbfchar', bf, 'endbfchar', 'endcmap',
    'CMapName currentdict /CMap defineresource pop', 'end', 'end'
  ].join('\n');
  function streamObj(text) {
    const data = Buffer.from(text, 'utf8');
    return '<< /Length ' + data.length + ' >>\nstream\n' + data.toString('latin1') + '\nendstream';
  }
  const bodies = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 820 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    streamObj(ops.join('\n')),
    '<< /Type /Font /Subtype /Type0 /BaseFont /Gulim /Encoding /Identity-H /DescendantFonts [6 0 R] /ToUnicode 8 0 R >>',
    '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Gulim /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 7 0 R /DW 400 /CIDToGIDMap /Identity >>',
    '<< /Type /FontDescriptor /FontName /Gulim /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 >>',
    streamObj(cmap)
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  bodies.forEach(function (body, i) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';
  });
  const xrefAt = Buffer.byteLength(pdf, 'latin1');
  pdf += 'xref\n0 ' + (bodies.length + 1) + '\n';
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= bodies.length; i++) pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  pdf += 'trailer << /Size ' + (bodies.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n';
  return Buffer.from(pdf, 'latin1');
}
const pdf = buildPdf([
  {x: 40, y: 800, text: '거래처 한빛상사'},
  {x: 40, y: 780, text: '날짜 2026-11-09'},
  {x: 40, y: 760, text: '제목 11월 포장재'},
  {x: 40, y: 720, text: '품명'}, {x: 200, y: 720, text: '규격'}, {x: 310, y: 720, text: '수량'}, {x: 390, y: 720, text: '단가'}, {x: 510, y: 720, text: '금액'}, {x: 620, y: 720, text: '비고'},
  {x: 40, y: 700, text: '종이박스 대'}, {x: 200, y: 700, text: '600x400'}, {x: 310, y: 700, text: '10'}, {x: 390, y: 700, text: '2200'}, {x: 510, y: 700, text: '99999'}, {x: 620, y: 700, text: '급함'},
  {x: 40, y: 680, text: '노트'}, {x: 200, y: 680, text: 'A4'}, {x: 310, y: 680, text: '2'}, {x: 390, y: 680, text: '1500'}, {x: 510, y: 680, text: '3000'},
  {x: 40, y: 660, text: nasty}, {x: 310, y: 660, text: '1'}, {x: 390, y: 660, text: '12345678901'}, {x: 620, y: 660, text: 'a<b'},
  {x: 40, y: 640, text: '반품'}, {x: 310, y: 640, text: '-1'}, {x: 390, y: 640, text: '500'}, {x: 620, y: 640, text: '파손'}
]);
writeFileSync(join(fixDir, 'quote.pdf'), pdf);
const items = await F.pdfItems(readFileSync(join(fixDir, 'quote.pdf')));
assert(items.length >= 8, 'pdf 글자 조각 ' + items.length);
const fromPdf = F.draftFromItems(items);
eq(fromPdf.lines.length, 4, 'pdf 줄 수');
eq(fromPdf.lines[0].name, '종이박스 대', 'pdf 품명');
eq(fromPdf.lines[0].spec, '600x400', 'pdf 규격');
eq(fromPdf.lines[0].qty, 10, 'pdf 수량');
eq(fromPdf.lines[0].price, 2200, 'pdf 단가(금액 무시)');
eq(fromPdf.lines[2].name, nasty, 'pdf 스크립트 품명');
eq(fromPdf.lines[2].price, 12345678901, 'pdf 11자리');
eq(fromPdf.pname, '한빛상사', 'pdf 거래처');
eq(fromPdf.date, '2026-11-09', 'pdf 날짜');
eq(fromPdf.title, '11월 포장재', 'pdf 제목');

const plain = '종이박스 대,600x400,10,2200,99999,급함\n노트,A4,2,1500,3000,메모\n';
writeFileSync(join(fixDir, 'quote-nohead.csv'), plain);
const plainDraft = F.draftFromRows(F.parseCsv(readFileSync(join(fixDir, 'quote-nohead.csv'), 'utf8')));
assert(plainDraft.needsMap, '제목 없는 csv');
eq(plainDraft.lines[1].note, '메모', '추정 비고 열');

if (failed) { console.error('\n' + failed + ' failed'); process.exit(1); }
console.log('\nall passed');
