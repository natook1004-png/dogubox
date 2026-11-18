/* 도구박스 장부 — 견적·명세서·발주·입고 작성 화면의 "파일로 불러오기"
 * 숫자·제목 줄·표 줄 맞추기만 담당한다. 화면·저장·외부 라이브러리 불러오기는 ledger.js.
 * 파일 바이트는 이 모듈 안에서만 읽고, 어디에도 업로드하지 않는다.
 * 노드 시험(tests/ledger-file-fill.mjs)과 브라우저가 같은 함수를 쓴다. */
(function (g) {
  'use strict';
  var MAX_BYTES = 15 * 1024 * 1024;
  var MAX_ROWS = 200;
  var HEADERS = [
    ['name', /^(품명|품목|품목명|상품명|제품명|내역|item|items|description|product|goods|품명및규격|품목규격)$/],
    ['spec', /^(규격|사양|spec|specification|model|규격단위)$/],
    ['unit', /^(단위|unit|uom)$/],
    ['qty', /^(수량|qty|quantity|qty)$/],
    ['price', /^(단가|판매단가|매입단가|공급단가|price|unitprice|단가원|자재단가|재료단가|재료비단가|노무단가|노무비단가|합계단가|시공단가|견적단가|제품단가|납품단가|소비자가|납품가|판매가|매입가)$/],
    ['amount', /^(금액|공급가액|공급가|합계|합계금액|amount|amt|공급가액원|금액원)$/],
    ['note', /^(비고|메모|적요|note|remark|remarks|memo)$/]
  ];

  function foldDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[－−﹣—–]/g, '-')
      .replace(/．/g, '.')
      .replace(/，/g, ',');
  }
  function parseMoney(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v instanceof Date) return 0;
    var s = foldDigits(v).trim();
    if (!s) return 0;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    if (s.charAt(0) === '-') { neg = !neg; s = s.slice(1).trim(); }
    s = s.replace(/[₩￦\\원,\s]/g, '').replace(/[^\d.]/g, '');
    if (!s) return 0;
    var n = parseFloat(s);
    if (!isFinite(n)) return 0;
    return neg ? -n : n;
  }
  function isNumericToken(t) {
    var s = foldDigits(t).trim();
    if (!s) return false;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (s.charAt(0) === '-') { neg = true; s = s.slice(1); }
    s = s.replace(/[₩￦\\원,\s]/g, '');
    return /^\d+(\.\d+)?$/.test(s);
  }
  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function toDate(v) {
    if (v instanceof Date && !isNaN(v.getTime())) {
      var x = new Date(v.getTime() - v.getTimezoneOffset() * 60000);
      return x.toISOString().slice(0, 10);
    }
    if (typeof v === 'number' && v > 20000 && v < 80000) {
      var d = new Date(Math.round((v - 25569) * 864e5));
      if (isNaN(d.getTime())) return '';
      return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    }
    var s = foldDigits(v).trim(), m;
    if ((m = /((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(s))) {
      var mo = +m[2], da = +m[3];
      if (mo < 1 || mo > 12 || da < 1 || da > 31) return '';
      return m[1] + '-' + pad2(mo) + '-' + pad2(da);
    }
    return '';
  }
  function cellText(v) {
    if (v instanceof Date) return toDate(v);
    if (typeof v === 'number' && isFinite(v)) return String(v);
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  }
  function normHead(v) {
    var s = foldDigits(cellText(v)).toLowerCase();
    s = s.replace(/\([^)]*\)/g, '').replace(/（[^）]*）/g, '');
    return s.replace(/[\s*＊:：._\-()（）[\]/\\'"’]/g, '');
  }
  function headerOf(row) {
    var map = {}, n = 0;
    (row || []).forEach(function (cell, j) {
      var k = normHead(cell);
      if (!k || k.length > 24) return;
      for (var i = 0; i < HEADERS.length; i++) {
        var key = HEADERS[i][0];
        if (map[key] != null) continue;
        if (HEADERS[i][1].test(k)) { map[key] = j; n++; break; }
      }
    });
    map._n = n;
    map._ok = map.name != null && (map.qty != null || map.price != null || map.amount != null);
    return map;
  }
  function findHeader(rows) {
    var best = null;
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var m = headerOf(rows[i]);
      if (!m._ok) continue;
      if (!best || m._n > best.map._n) best = {index: i, map: m};
    }
    return best;
  }
  function roundQty(n) { return Math.round(n * 1000) / 1000; }
  function roundPrice(n) { return Math.round(n * 100) / 100; }
  function isTotalName(s) { return /^(합계|소계|총계|총합계|공급가액합계|이하여백|계)$/.test(String(s || '').replace(/\s/g, '')); }
  function linesFromMap(rows, map, start) {
    var lines = [], warnings = [], truncated = false;
    map = map || {};
    if (map.name == null) return {lines: [], warnings: ['품명 열을 골라 주세요.'], truncated: false};
    for (var i = start || 0; i < rows.length; i++) {
      var r = rows[i] || [];
      var name = cellText(r[map.name]);
      var joined = r.map(cellText).join('').replace(/\s/g, '');
      if (isTotalName(name) || isTotalName(joined) || /이하여백/.test(joined)) break;
      if (!name) continue;
      var qty = map.qty != null ? parseMoney(r[map.qty]) : 0;
      var price = map.price != null ? parseMoney(r[map.price]) : 0;
      var amount = map.amount != null ? parseMoney(r[map.amount]) : 0;
      var warn = '';
      if (!qty && price && amount) qty = roundQty(amount / price) || 1;
      if (!qty && (price || amount)) qty = 1;
      if (!price && amount && qty) { price = amount / qty; warn = '금액으로 단가를 계산했습니다. 확인하세요.'; }
      if (price && qty && amount) {
        var expect = qty * price;
        if (Math.abs(expect - amount) > Math.max(2, Math.abs(amount) * 0.02)) warn = '수량×단가와 파일의 금액이 다릅니다. 금액은 쓰지 않습니다.';
      }
      if (lines.length >= MAX_ROWS) { truncated = true; warnings.push('한 번에 200줄까지만 불러옵니다. 앞 200줄만 보여 드립니다.'); break; }
      lines.push({
        name: name.slice(0, 200),
        spec: map.spec != null ? cellText(r[map.spec]).slice(0, 120) : '',
        unit: map.unit != null ? cellText(r[map.unit]).slice(0, 8) : '',
        qty: roundQty(qty),
        price: roundPrice(price),
        note: map.note != null ? cellText(r[map.note]).slice(0, 60) : '',
        warn: warn
      });
    }
    return {lines: lines, warnings: warnings, truncated: truncated};
  }
  function median(a) {
    if (!a.length) return 0;
    var s = a.slice().sort(function (x, y) { return x - y; });
    return s[Math.floor(s.length / 2)];
  }
  function guessMap(rows) {
    var cols = 0, r, c;
    for (r = 0; r < rows.length; r++) cols = Math.max(cols, (rows[r] || []).length);
    var info = [];
    for (c = 0; c < cols; c++) {
      var nums = 0, text = 0, vals = [];
      for (r = 0; r < rows.length; r++) {
        var cell = rows[r][c];
        var s = cellText(cell);
        if (!s) continue;
        if (isNumericToken(s) || typeof cell === 'number') { nums++; vals.push(Math.abs(parseMoney(cell))); }
        else text++;
      }
      info.push({c: c, nums: nums, text: text, med: median(vals)});
    }
    var map = {};
    var textCols = info.filter(function (x) { return x.text > x.nums && x.text > 0; });
    if (textCols[0]) map.name = textCols[0].c;
    if (textCols.length >= 3) map.note = textCols[textCols.length - 1].c;
    if (textCols[1] && textCols[1].c !== map.note) map.spec = textCols[1].c;
    var numCols = info.filter(function (x) { return x.nums >= x.text && x.nums > 0; });
    numCols.sort(function (a, b) { return a.med - b.med; });
    if (numCols[0]) map.qty = numCols[0].c;
    if (numCols[1]) map.price = numCols[1].c;
    if (numCols[2]) map.amount = numCols[2].c;
    return map;
  }
  function cleanParty(s) {
    return String(s || '').replace(/[|｜]/g, ' ').replace(/\s*(귀하|귀중|님께).*$/, '').replace(/\s{2,}/g, ' ').trim().slice(0, 60);
  }
  function scanMeta(text) {
    var t = String(text || ''), flat = t.replace(/[ \t]+/g, ' '), out = {pname: '', date: '', title: ''};
    var tm = /(?:제\s*목|건\s*명|공\s*사\s*명|안\s*건|subject|title)\s*[:：]?\s*([^\n]{1,60})/i.exec(t);
    if (tm) out.title = tm[1].replace(/\s{2,}/g, ' ').trim().slice(0, 60);
    var dm = /((?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2})/.exec(flat);
    if (dm) out.date = toDate(dm[1]);
    var pm = /(?:거래처명|거래처|공급\s*받\s*는\s*자|받는\s*분|고객명|고객|업체명|업체|상\s*호|customer|bill\s*to)\s*[:：]?\s*([^\n]{1,40})/i.exec(t);
    if (pm) out.pname = cleanParty(pm[1]);
    if (!out.pname) {
      var to = /([가-힣A-Za-z0-9()㈜&.\- ]{2,30}?)\s*귀하/.exec(flat);
      if (to) out.pname = cleanParty(to[1]);
    }
    return out;
  }
  function metaFromGrid(rows, until) {
    var lines = [];
    for (var i = 0; i < until; i++) {
      var r = rows[i] || [];
      var parts = [];
      for (var j = 0; j < r.length; j++) { var s = cellText(r[j]); if (s) parts.push(s); }
      if (parts.length) lines.push(parts.join(' '));
    }
    return scanMeta(lines.join('\n'));
  }
  function normalizeMatrix(rows) {
    return (rows || []).map(function (r) {
      if (!Array.isArray(r)) return [];
      return r.map(function (c) { return c == null ? '' : c; });
    }).filter(function (r) { return r.some(function (c) { return cellText(c); }); });
  }
  function columnCount(rows) {
    var n = 0;
    rows.forEach(function (r) { if (r.length > n) n = r.length; });
    return n;
  }
  function draftFromRows(rows) {
    rows = normalizeMatrix(rows);
    var found = findHeader(rows);
    var map = found ? found.map : guessMap(rows);
    var start = found ? found.index + 1 : 0;
    var built = linesFromMap(rows, map, start);
    var meta = found ? metaFromGrid(rows, found.index) : {pname: '', date: '', title: ''};
    var cleanMap = {};
    Object.keys(map).forEach(function (k) { if (k.charAt(0) !== '_' && map[k] != null) cleanMap[k] = map[k]; });
    return {
      lines: built.lines,
      warnings: built.warnings.slice(),
      truncated: built.truncated,
      pname: meta.pname || '',
      date: meta.date || '',
      title: meta.title || '',
      needsMap: !found,
      map: cleanMap,
      matrix: rows,
      dataStart: start,
      columns: columnCount(rows)
    };
  }
  function normName(s) {
    return String(s || '').toLowerCase()
      .replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사|합자회사/g, '')
      .replace(/[^0-9a-z가-힣]/g, '');
  }
  function matchPartner(name, list) {
    var n = normName(name);
    if (n.length < 2) return null;
    list = list || [];
    var exact = null, partial = [];
    for (var i = 0; i < list.length; i++) {
      var xn = normName(list[i] && list[i].name);
      if (!xn) continue;
      if (xn === n) { exact = list[i]; break; }
      if (xn.length >= 3 && n.length >= 3 && (xn.indexOf(n) >= 0 || n.indexOf(xn) >= 0)) partial.push(list[i]);
    }
    if (exact) return exact;
    return partial.length === 1 ? partial[0] : null;
  }
  function parseItemLine(raw) {
    var s = foldDigits(raw).replace(/[|｜]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    var tokens = s.split(' ');
    var idx = [];
    tokens.forEach(function (t, i) { if (isNumericToken(t)) idx.push(i); });
    if (idx.length < 2) return null;
    var runs = [], run = [idx[0]];
    for (var k = 1; k < idx.length; k++) {
      if (idx[k] === idx[k - 1] + 1) run.push(idx[k]);
      else { runs.push(run); run = [idx[k]]; }
    }
    runs.push(run);
    var best = runs[runs.length - 1];
    if (best.length < 2) return null;
    var nums = best.map(function (i) { return parseMoney(tokens[i]); });
    var before = tokens.slice(0, best[0]).join(' ').trim().replace(/^\d{1,3}\s+/, '');
    var after = tokens.slice(best[best.length - 1] + 1).join(' ').trim();
    if (!before || !/[가-힣A-Za-z]/.test(before)) return null;
    if (isTotalName(before) || /^(공급가액|세액|부가세|합계금액)/.test(before.replace(/\s/g, ''))) return null;
    var name = before, spec = '';
    var sm = /^(.*\S)\s+(\S{1,20})$/.exec(before);
    if (sm && /[0-9]|mm|cm|EA|개|형|호/i.test(sm[2]) && /[가-힣A-Za-z]/.test(sm[1])) { name = sm[1]; spec = sm[2]; }
    var q = 0, p = 0, warn = '', ok = false;
    for (var a = 0; a + 2 < nums.length && !ok; a++) {
      var A = nums[a], B = nums[a + 1], C = nums[a + 2];
      if (A !== 0 && B !== 0 && C !== 0 && Math.abs(A * B - C) <= Math.max(2, Math.abs(C) * 0.02)) { q = A; p = B; ok = true; }
    }
    if (!ok) { q = nums[0]; p = nums[1]; warn = '수량·단가 확인'; }
    if (!q && p) q = 1;
    return {name: name.slice(0, 200), spec: spec.slice(0, 120), qty: roundQty(q), price: roundPrice(p), note: after.slice(0, 60), warn: warn};
  }
  function draftFromText(text) {
    var L = String(text || '').split(/\n/).map(function (l) { return l.replace(/[|｜]/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var out = [], on = false, sawHead = false;
    for (var i = 0; i < L.length; i++) {
      var flat = L[i].replace(/\s/g, '');
      if (!on) {
        if (/품명|품목|상품명|item|description/i.test(flat) && /수량|단가|금액|qty|price|amount/i.test(flat)) { on = true; sawHead = true; }
        continue;
      }
      if (/^(합계|소계|총계|공급가액|이하여백|합계금액|총합계)/.test(flat) || /이하여백/.test(flat)) break;
      var row = parseItemLine(L[i]);
      if (row) out.push(row);
    }
    if (!sawHead) {
      L.forEach(function (l) { var row = parseItemLine(l); if (row) out.push(row); });
    }
    var meta = scanMeta(text);
    var warnings = [];
    if (out.some(function (l) { return l.warn; })) warnings.push('글자 인식 결과입니다. 수량·단가를 확인하세요.');
    var truncated = out.length > MAX_ROWS;
    if (truncated) warnings.push('한 번에 200줄까지만 불러옵니다. 앞 200줄만 보여 드립니다.');
    return {
      lines: out.slice(0, MAX_ROWS), warnings: warnings, truncated: truncated,
      pname: meta.pname || '', date: meta.date || '', title: meta.title || '',
      needsMap: false, map: {}, matrix: [], dataStart: 0, columns: 0, fromText: true
    };
  }

  function u8(buf) { return buf instanceof Uint8Array ? buf : new Uint8Array(buf); }
  function u32(b, o) { return ((b[o]) | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function inflateRaw(comp) {
    if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('INFLATE'));
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([comp]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }
  function unzip(buf) {
    var b = u8(buf), i = 0, jobs = [];
    while (i + 30 <= b.length && b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x03 && b[i + 3] === 0x04) {
      var method = b[i + 8] | (b[i + 9] << 8);
      var compSize = u32(b, i + 18);
      var nameLen = b[i + 26] | (b[i + 27] << 8);
      var extraLen = b[i + 28] | (b[i + 29] << 8);
      var name = new TextDecoder('utf-8').decode(b.subarray(i + 30, i + 30 + nameLen));
      var start = i + 30 + nameLen + extraLen;
      var comp = b.subarray(start, start + compSize);
      jobs.push({name: name, method: method, comp: comp});
      i = start + compSize;
    }
    return Promise.all(jobs.map(function (j) {
      if (j.name.slice(-1) === '/') return null;
      if (j.method === 0) return Promise.resolve([j.name, j.comp]);
      if (j.method === 8) return inflateRaw(j.comp).then(function (raw) { return [j.name, raw]; });
      return Promise.resolve(null);
    })).then(function (pairs) {
      var out = {};
      pairs.forEach(function (p) { if (p) out[p[0]] = p[1]; });
      return out;
    });
  }
  function xmlDecode(s) {
    return String(s || '')
      .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCodePoint(+n); })
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  }
  function sharedStrings(xml) {
    var out = [], re = /<si\b[^>]*>[\s\S]*?<\/si>/g, m;
    while ((m = re.exec(xml))) {
      var t = '', tr = /<t\b[^>]*>([\s\S]*?)<\/t>/g, tm;
      while ((tm = tr.exec(m[0]))) t += xmlDecode(tm[1]);
      out.push(t);
    }
    return out;
  }
  function colIndex(letters) {
    var c = 0;
    for (var i = 0; i < letters.length; i++) c = c * 26 + (letters.charCodeAt(i) - 64);
    return c - 1;
  }
  function sheetRows(xml, sst) {
    var rows = [], re = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, m;
    while ((m = re.exec(xml))) {
      var attr = m[1] || '', body = m[2] || '';
      var ref = /r="([A-Z]+)(\d+)"/.exec(attr);
      if (!ref) continue;
      var typ = /t="([^"]+)"/.exec(attr);
      var t = typ ? typ[1] : '';
      var vm = /<v>([\s\S]*?)<\/v>/.exec(body);
      var v = vm ? xmlDecode(vm[1]) : '';
      var val = '';
      if (t === 's') val = sst[+v] != null ? sst[+v] : '';
      else if (t === 'inlineStr') {
        var im = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(body);
        val = im ? xmlDecode(im[1]) : '';
      } else if (v && /^-?\d+(\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)) val = Number(v);
      else val = v;
      var ri = +ref[2] - 1, ci = colIndex(ref[1]);
      while (rows.length <= ri) rows.push([]);
      rows[ri][ci] = val;
    }
    rows.forEach(function (r) { for (var i = 0; i < r.length; i++) if (r[i] == null) r[i] = ''; });
    return rows;
  }
  function readXlsxMatrix(buf) {
    return unzip(buf).then(function (files) {
      function text(name) { return files[name] ? new TextDecoder('utf-8').decode(files[name]) : ''; }
      var sst = sharedStrings(text('xl/sharedStrings.xml'));
      var names = Object.keys(files).filter(function (n) { return /xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort();
      if (!names.length) throw new Error('XLSX');
      var best = null;
      names.forEach(function (n) {
        var rows = sheetRows(text(n), sst);
        var d = draftFromRows(rows);
        var score = d.lines.length + (d.needsMap ? 0 : 5);
        if (!best || score > best.score) best = {score: score, rows: rows};
      });
      return best.rows;
    });
  }
  function xmlText(fragment) {
    var t = '', re = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g, m;
    while ((m = re.exec(fragment))) t += xmlDecode(m[1]);
    return t.replace(/\s+/g, ' ').trim();
  }
  function docxTables(xml) {
    var tables = [], re = /<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, m;
    while ((m = re.exec(xml))) {
      var rows = [], tr = /<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g, rm;
      while ((rm = tr.exec(m[0]))) {
        var cells = [], tc = /<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g, cm;
        while ((cm = tc.exec(rm[0]))) cells.push(xmlText(cm[0]));
        if (cells.some(function (c) { return c; })) rows.push(cells);
      }
      if (rows.length) tables.push(rows);
    }
    return tables;
  }
  function docxParas(xml) {
    var rest = xml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '\n');
    var out = [], re = /<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, m;
    while ((m = re.exec(rest))) { var t = xmlText(m[0]); if (t) out.push(t); }
    return out;
  }
  function draftFromDocxXml(xml) {
    var tables = docxTables(xml);
    var paras = docxParas(xml).join('\n');
    var best = null;
    tables.forEach(function (rows) {
      var d = draftFromRows(rows);
      var score = d.lines.length + (d.needsMap ? 0 : 8);
      if (!best || score > best.score) best = {score: score, d: d};
    });
    if (best && (best.d.lines.length || best.score > 0 && !best.d.needsMap)) {
      var meta = scanMeta(paras);
      if (!best.d.pname) best.d.pname = meta.pname || '';
      if (!best.d.date) best.d.date = meta.date || '';
      if (!best.d.title) best.d.title = meta.title || '';
      if (best.d.lines.length || !best.d.needsMap) return best.d;
    }
    var blob = paras;
    tables.forEach(function (rows) { rows.forEach(function (r) { blob += '\n' + r.join(' '); }); });
    return draftFromText(blob);
  }
  function readDocxXml(buf) {
    return unzip(buf).then(function (files) {
      var xml = files['word/document.xml'];
      if (!xml) throw new Error('DOCX');
      return new TextDecoder('utf-8').decode(xml);
    });
  }

  function parseCsv(text) {
    var s = String(text || '').replace(/^\uFEFF/, ''), rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (q) {
        if (c === '"') { if (s.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    row.push(cur); if (row.some(function (x) { return x; })) rows.push(row);
    return rows;
  }

  function clusterY(items, tol) {
    var rows = [];
    (items || []).forEach(function (it) {
      if (!it || !String(it.s || '').trim()) return;
      var y = +it.y || 0, hit = null;
      for (var i = 0; i < rows.length; i++) if (Math.abs(rows[i].y - y) <= tol) { hit = rows[i]; break; }
      if (!hit) { hit = {y: y, it: []}; rows.push(hit); }
      hit.it.push({s: String(it.s), x: +it.x || 0, w: +it.w || 0});
    });
    rows.sort(function (a, b) { return b.y - a.y; });
    rows.forEach(function (r) { r.it.sort(function (a, b) { return a.x - b.x; }); });
    return rows;
  }
  function lineCells(line, gap) {
    var cells = [], cur = null;
    line.it.forEach(function (t) {
      var end = t.x + (t.w || 0);
      if (!cur || t.x - cur.end > gap) {
        cur = {s: t.s, x: t.x, end: end};
        cells.push(cur);
      } else {
        if (t.x - cur.end > 1) cur.s += ' ';
        cur.s += t.s;
        cur.end = Math.max(cur.end, end);
      }
    });
    return cells;
  }
  function nearestCol(x, headers) {
    var best = 0, bd = Infinity;
    headers.forEach(function (h, i) {
      var d = Math.abs(h.x - x);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  function draftFromItems(items) {
    var lines = clusterY(items, 3);
    if (!lines.length) return draftFromText('');
    var cellLines = lines.map(function (ln) { return lineCells(ln, 8); });
    var hi = -1, bestN = 0;
    cellLines.forEach(function (cells, i) {
      var h = headerOf(cells.map(function (c) { return c.s; }));
      if (h._ok && h._n > bestN) { bestN = h._n; hi = i; }
    });
    if (hi < 0) {
      var text = cellLines.map(function (cells) { return cells.map(function (c) { return c.s; }).join(' '); }).join('\n');
      return draftFromText(text);
    }
    var headers = cellLines[hi];
    var matrix = [headers.map(function (c) { return c.s; })];
    for (var r = hi + 1; r < cellLines.length; r++) {
      var row = headers.map(function () { return ''; });
      cellLines[r].forEach(function (c) {
        var col = nearestCol(c.x, headers);
        row[col] = row[col] ? row[col] + ' ' + c.s : c.s;
      });
      var joined = row.join('').replace(/\s/g, '');
      if (/^(합계|소계|총계|총합계|이하여백)/.test(joined)) break;
      if (row.some(function (x) { return x; })) matrix.push(row);
    }
    var above = cellLines.slice(0, hi).map(function (cells) { return cells.map(function (c) { return c.s; }).join(' '); }).join('\n');
    var d = draftFromRows(matrix);
    var meta = scanMeta(above);
    if (!d.pname) d.pname = meta.pname || '';
    if (!d.date) d.date = meta.date || '';
    if (!d.title) d.title = meta.title || '';
    return d;
  }

  function parseCMap(s) {
    var map = {}, width = 4;
    function put(src, dst) {
      map[src.toLowerCase()] = dst;
      width = src.length;
    }
    var bf = /beginbfchar([\s\S]*?)endbfchar/g, m, p;
    while ((m = bf.exec(s))) {
      var re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
      while ((p = re.exec(m[1]))) {
        var u = '', h = p[2];
        for (var i = 0; i + 4 <= h.length; i += 4) u += String.fromCharCode(parseInt(h.substr(i, 4), 16));
        put(p[1], u);
      }
    }
    var br = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = br.exec(s))) {
      var re2 = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
      while ((p = re2.exec(m[1]))) {
        var a = parseInt(p[1], 16), b = parseInt(p[2], 16), uu = parseInt(p[3], 16);
        for (var k = a; k <= b && k - a < 5000; k++) put(k.toString(16).padStart(p[1].length, '0'), String.fromCharCode(uu + (k - a)));
      }
    }
    map._width = width;
    return map;
  }
  function decodeHex(hex, cmap) {
    hex = String(hex || '').replace(/\s/g, '');
    if (!hex) return '';
    var width = cmap && cmap._width ? cmap._width : 2;
    if (!cmap || !Object.keys(cmap).some(function (k) { return k.charAt(0) !== '_'; })) {
      var asc = '';
      for (var i = 0; i + 2 <= hex.length; i += 2) asc += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
      return asc;
    }
    var out = '';
    for (var j = 0; j + width <= hex.length; j += width) out += cmap[hex.substr(j, width).toLowerCase()] || '';
    return out;
  }
  function parsePdfContent(src, cmap) {
    var items = [], x = 0, y = 0, fs = 12, i = 0, n = src.length, stack = [];
    function ws() { while (i < n && /[\s]/.test(src.charAt(i))) i++; }
    function readLit() {
      i++; var s = '', depth = 1;
      while (i < n && depth) {
        var c = src.charAt(i++);
        if (c === '\\') {
          var e = src.charAt(i++);
          if (e === 'n') s += '\n';
          else if (e === 'r') s += '\r';
          else if (e === 't') s += '\t';
          else if (e >= '0' && e <= '7') {
            var oct = e;
            if (src.charAt(i) >= '0' && src.charAt(i) <= '7') oct += src.charAt(i++);
            if (src.charAt(i) >= '0' && src.charAt(i) <= '7') oct += src.charAt(i++);
            s += String.fromCharCode(parseInt(oct, 8));
          } else s += e;
        } else if (c === '(') { depth++; s += '('; }
        else if (c === ')') { depth--; if (depth) s += ')'; }
        else s += c;
      }
      return s;
    }
    function readHex() {
      i++; var h = '';
      while (i < n && src.charAt(i) !== '>') h += src.charAt(i++);
      if (src.charAt(i) === '>') i++;
      return decodeHex(h, cmap);
    }
    function emit(str) {
      if (!str) return;
      var w = Math.max(fs * 0.45, str.length * fs * 0.45);
      items.push({s: str, x: x, y: y, w: w});
      x += w;
    }
    while (i < n) {
      ws();
      if (i >= n) break;
      var c = src.charAt(i);
      if (c === '%') { while (i < n && src.charAt(i) !== '\n') i++; continue; }
      if (c === '(') { stack.push({t: 's', v: readLit()}); continue; }
      if (c === '<') {
        if (src.charAt(i + 1) === '<') {
          i += 2; var d = 1;
          while (i < n && d) {
            if (src.charAt(i) === '<' && src.charAt(i + 1) === '<') { d++; i += 2; }
            else if (src.charAt(i) === '>' && src.charAt(i + 1) === '>') { d--; i += 2; }
            else i++;
          }
          continue;
        }
        stack.push({t: 's', v: readHex()});
        continue;
      }
      if (c === '[') {
        i++; var arr = [];
        while (i < n) {
          ws();
          if (src.charAt(i) === ']') { i++; break; }
          if (src.charAt(i) === '(') arr.push(readLit());
          else if (src.charAt(i) === '<') arr.push(readHex());
          else if (/[-+.\d]/.test(src.charAt(i))) {
            var j = i; i++;
            while (i < n && /[\d.]/.test(src.charAt(i))) i++;
            arr.push(+src.slice(j, i));
          } else i++;
        }
        stack.push({t: 'a', v: arr});
        continue;
      }
      if (/[-+.\d]/.test(c)) {
        var j2 = i; i++;
        while (i < n && /[\d.]/.test(src.charAt(i))) i++;
        stack.push({t: 'n', v: +src.slice(j2, i)});
        continue;
      }
      if (c === '/') {
        i++; var j3 = i;
        while (i < n && !/[\s\[\]<>()/]/.test(src.charAt(i))) i++;
        stack.push({t: 'name', v: src.slice(j3, i)});
        continue;
      }
      var j4 = i;
      while (i < n && /[A-Za-z*'"]/.test(src.charAt(i))) i++;
      var op = src.slice(j4, i);
      if (!op) { i++; continue; }
      if (op === 'Tm' && stack.length >= 6) { x = stack[4].v; y = stack[5].v; }
      else if ((op === 'Td' || op === 'TD') && stack.length >= 2) { x += stack[stack.length - 2].v; y += stack[stack.length - 1].v; }
      else if (op === 'Tf') { var nums = stack.filter(function (z) { return z.t === 'n'; }); if (nums.length) fs = nums[nums.length - 1].v || fs; }
      else if (op === 'Tj') { var st = null; stack.forEach(function (z) { if (z.t === 's') st = z; }); if (st) emit(st.v); }
      else if (op === 'TJ') {
        var ar = null; stack.forEach(function (z) { if (z.t === 'a') ar = z; });
        if (ar) ar.v.forEach(function (p) {
          if (typeof p === 'string') emit(p);
          else if (typeof p === 'number') x -= p / 1000 * fs;
        });
      }
      stack = [];
    }
    return items;
  }
  function pdfStreams(buf) {
    var b = u8(buf), latin = new TextDecoder('iso-8859-1'), raw = latin.decode(b);
    var jobs = [], re = /(?:^|\n)([\s\S]{0,400}?)stream\r?\n/g, m;
    while ((m = re.exec(raw))) {
      var head = m[1] || '';
      var start = m.index + m[0].length;
      var end = raw.indexOf('endstream', start);
      if (end < 0) break;
      var body = raw.slice(start, end);
      if (body.slice(-2) === '\r\n') body = body.slice(0, -2);
      else if (body.slice(-1) === '\n') body = body.slice(0, -1);
      var bytes = new Uint8Array(body.length);
      for (var i = 0; i < body.length; i++) bytes[i] = body.charCodeAt(i) & 255;
      var flate = /FlateDecode/.test(head);
      jobs.push(flate ? inflateRaw(bytes).then(function (out) { return new TextDecoder('iso-8859-1').decode(out); }, function () { return ''; }) : Promise.resolve(body));
      re.lastIndex = end + 9;
    }
    return Promise.all(jobs);
  }
  function pdfItems(buf) {
    return pdfStreams(buf).then(function (streams) {
      var cmap = {_width: 4};
      var content = [];
      streams.forEach(function (s) {
        if (!s) return;
        if (s.indexOf('beginbfchar') >= 0 || s.indexOf('beginbfrange') >= 0) {
          var parsed = parseCMap(s);
          Object.keys(parsed).forEach(function (k) { cmap[k] = parsed[k]; });
        } else if (/Tj|TJ|\bTm\b|\bTd\b/.test(s)) content.push(s);
      });
      var items = [];
      content.forEach(function (s) { parsePdfContent(s, cmap).forEach(function (it) { items.push(it); }); });
      return items;
    });
  }

  // 장부 calcLine(부가세 별도·포함·면세)과 같게 유지. 파일의 합계 숫자는 쓰지 않는다.
  function lineAmounts(qty, price, vat) {
    var amt = (typeof qty === 'number' ? qty : parseMoney(qty)) * (typeof price === 'number' ? price : parseMoney(price));
    var sup, tax;
    if (vat === 'in') { sup = Math.round(amt / 1.1); tax = Math.round(amt) - sup; }
    else if (vat === 'none') { sup = Math.round(amt); tax = 0; }
    else { sup = Math.round(amt); tax = Math.floor(sup * 0.1); }
    return {sup: sup, tax: tax};
  }
  function kindOf(name) {
    var n = String(name || '');
    if (/\.docx$/i.test(n)) return 'docx';
    if (/\.doc$/i.test(n)) return 'doc';
    if (/\.(xlsx|xlsm|xls|csv|tsv)$/i.test(n)) return 'sheet';
    if (/\.pdf$/i.test(n)) return 'pdf';
    if (/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(n)) return 'image';
    return '';
  }
  var MSG = {
    size: '파일이 15MB를 넘습니다. 15MB 이하로 줄이거나 나눠서 올려 주세요.',
    type: '이 파일은 읽지 못합니다. 엑셀(xlsx·xls·csv), PDF, 워드(docx), 사진(JPG·PNG·WEBP·HEIC)만 올릴 수 있습니다.',
    doc: '예전 워드(.doc) 파일은 읽지 못합니다. 워드에서 .docx로 저장하거나 PDF로 저장한 뒤 다시 올려 주세요.',
    rows: '한 번에 200줄까지만 불러옵니다. 앞 200줄만 보여 드립니다. 나머지는 파일을 나눠 주세요.',
    empty: '품목 줄을 찾지 못했습니다. 표에 품명·수량·단가가 있는지 확인해 주세요.',
    read: '파일을 읽지 못했습니다. 다른 형식으로 저장한 뒤 다시 올려 주세요.',
    xls: '예전 엑셀(.xls)은 브라우저의 엑셀 읽기 기능으로만 열 수 있습니다. xlsx로 저장해 다시 올려 주세요.',
    ocr: '글자를 읽지 못했습니다. 더 밝고 반듯한 사진으로 다시 찍어 주세요.',
    pdfpass: '암호가 걸린 PDF는 읽지 못합니다. 암호를 푼 뒤 다시 올려 주세요.',
    heic: '이 브라우저에서 HEIC 사진을 열지 못했습니다. JPG나 PNG로 저장한 뒤 다시 올려 주세요.'
  };

  var api = {
    MAX_BYTES: MAX_BYTES, MAX_ROWS: MAX_ROWS, MSG: MSG,
    parseMoney: parseMoney, toDate: toDate, normHead: normHead, headerOf: headerOf, findHeader: findHeader,
    linesFromMap: linesFromMap, guessMap: guessMap, draftFromRows: draftFromRows, draftFromText: draftFromText,
    draftFromItems: draftFromItems, parseItemLine: parseItemLine, scanMeta: scanMeta, matchPartner: matchPartner,
    parseCsv: parseCsv, readXlsxMatrix: readXlsxMatrix, readDocxXml: readDocxXml, draftFromDocxXml: draftFromDocxXml,
    pdfItems: pdfItems, lineAmounts: lineAmounts, kindOf: kindOf, cellText: cellText
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (g) g.DgbFill = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
