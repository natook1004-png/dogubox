/* 도구박스 장부 (브라우저 전용 웹 ERP)
 * 저장 위치: ① 사용자 본인 구글 시트(권한 drive.file: 이 앱이 만든 파일만) ② 체험 모드는 이 브라우저(localStorage)
 * 도구박스 서버로는 장부 내용을 보내지 않는다. 서버에는 익명 사용 횟수(/api/ev)만 보낸다.
 * 2026-11-05 Claude */
(function () {
  'use strict';
  var root = document.getElementById('lg'); if (!root) return;
  var GCID = '484974459105-rpu35njh0prfbsb8i86ppulhem5e0ie1.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets', DRIVE = 'https://www.googleapis.com/drive/v3/files';
  var CDN = {gis: 'https://accounts.google.com/gsi/client', xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'};
  var DEMO_KEY = 'dgb-ledger-demo-v1', CACHE_PRE = 'dgb-ledger-cache:', LAST_KEY = 'dgb-ledger-last', FOLDER = '도구박스 장부', SCHEMA = '1';

  // ---------- 시트 구조 (사람이 시트를 열어도 읽히게 한국어 제목·값) ----------
  var TABS = {
    info: {t: '정보', h: ['항목', '값']},
    partners: {t: '거래처', h: ['ID', '구분', '상호', '사업자번호', '대표자', '담당자', '전화', '이메일', '주소', '결제기한(일)', '메모', '상태', '등록일'],
      f: ['id', 'kind', 'name', 'brn', 'ceo', 'contact', 'tel', 'email', 'addr', 'term', 'memo', 'st', 'at']},
    products: {t: '품목', h: ['ID', '품목코드', '품명', '규격', '단위', '매입단가', '판매단가', '기초재고', '안전재고', '메모', '상태'],
      f: ['id', 'code', 'name', 'spec', 'unit', 'cost', 'price', 'open', 'safe', 'memo', 'st']},
    docs: {t: '전표', h: ['ID', '종류', '번호', '날짜', '거래처ID', '거래처', '부가세', '공급가액', '세액', '합계', '원전표ID', '상태', '결제기한', '메모'],
      f: ['id', 'type', 'no', 'date', 'pid', 'pname', 'vat', 'sup', 'tax', 'total', 'src', 'st', 'due', 'memo']},
    lines: {t: '전표품목', h: ['전표ID', '순번', '품목ID', '품명', '규격', '수량', '단가', '공급가액', '세액'],
      f: ['did', 'n', 'prod', 'name', 'spec', 'qty', 'price', 'sup', 'tax']},
    pays: {t: '수금지급', h: ['ID', '날짜', '구분', '거래처ID', '거래처', '금액', '방법', '전표ID', '메모', '상태'],
      f: ['id', 'date', 'kind', 'pid', 'pname', 'amt', 'method', 'did', 'memo', 'st']},
    adj: {t: '재고조정', h: ['ID', '날짜', '품목ID', '품명', '수량', '사유', '상태'], f: ['id', 'date', 'prod', 'pname', 'qty', 'reason', 'st']}
  };
  var ORDER = ['info', 'partners', 'products', 'docs', 'lines', 'pays', 'adj'];
  var RECS = ['partners', 'products', 'docs', 'pays', 'adj'];
  var NUMF = {term: 1, cost: 1, price: 1, open: 1, safe: 1, sup: 1, tax: 1, total: 1, n: 1, qty: 1, amt: 1};
  var ST = {'': '정상', void: '취소', done: '전환완료'};
  var ENC = {
    partners: {kind: {sale: '매출처', buy: '매입처', both: '매출·매입'}, st: ST},
    products: {st: ST},
    docs: {type: {quote: '견적', stmt: '거래명세서', po: '발주', rcpt: '입고'}, vat: {ex: '별도', 'in': '포함', none: '면세'}, st: ST},
    pays: {kind: {'in': '수금', out: '지급'}, st: ST},
    adj: {st: ST}
  };
  var DEC = {};
  Object.keys(ENC).forEach(function (t) { DEC[t] = {}; Object.keys(ENC[t]).forEach(function (k) { var m = {}; Object.keys(ENC[t][k]).forEach(function (c) { m[ENC[t][k][c]] = c; }); DEC[t][k] = m; }); });
  var INFO = [['name', '회사명'], ['brn', '사업자번호'], ['ceo', '대표자'], ['addr', '주소'], ['biz', '업태'], ['item', '종목'], ['tel', '전화'], ['email', '이메일'], ['bank', '입금계좌'], ['schema', '형식버전']];
  var DOCT = {
    quote: {nm: '견적서', short: '견적', side: 'sale', pre: 'Q', title: '견   적   서', say: '아래와 같이 견적합니다.'},
    stmt: {nm: '거래명세서', short: '명세서', side: 'sale', pre: 'S', title: '거 래 명 세 서', say: '아래와 같이 공급(거래)합니다.'},
    po: {nm: '발주서', short: '발주', side: 'buy', pre: 'P', title: '발   주   서', say: '아래와 같이 발주합니다.'},
    rcpt: {nm: '입고', short: '입고', side: 'buy', pre: 'R', title: '입 고 확 인 서', say: '아래와 같이 입고되었습니다.'}
  };

  // ---------- 공통 도구 ----------
  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; v = String(v == null ? '' : v).replace(/[^\d.\-]/g, ''); var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function won(n) { return Math.round(num(n)).toLocaleString('ko-KR'); }
  function man(n) { n = Math.round(num(n)); var a = Math.abs(n); if (a >= 100000000) return (n / 100000000).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억'; if (a >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만'; return n.toLocaleString('ko-KR'); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00'); if (isNaN(d)) return ''; d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dot(s) { return s ? String(s).replace(/-/g, '.') : ''; }
  function uid(p) { var a = new Uint8Array(6); (window.crypto || window.msCrypto).getRandomValues(a); return p + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(36)).slice(-2); }).join('').slice(0, 9); }
  function brnDigits(v) { return String(v || '').replace(/\D/g, '').slice(0, 10); }
  function brnFmt(v) { var d = brnDigits(v); return d.length > 5 ? d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5) : d.length > 3 ? d.slice(0, 3) + '-' + d.slice(3) : d; }
  function brnOk(d) { d = brnDigits(d); if (!/^\d{10}$/.test(d)) return false; var w = [1, 3, 7, 1, 3, 7, 1, 3, 5], s = 0; for (var i = 0; i < 9; i++) s += (+d[i]) * w[i]; s += Math.floor((+d[8]) * 5 / 10); return (10 - s % 10) % 10 === +d[9]; }
  function hangul(n) {
    n = Math.floor(Math.abs(n)); if (!n) return '영';
    var d = '영일이삼사오육칠팔구', u = ['', '십', '백', '천'], b = ['', '만', '억', '조', '경'], s = '', g = 0;
    while (n > 0) { var part = n % 10000; n = Math.floor(n / 10000); if (part) { var t = ''; for (var i = 0; i < 4; i++) { var x = Math.floor(part / Math.pow(10, i)) % 10; if (x) t = d[x] + u[i] + t; } s = t + b[g] + s; } g++; }
    return s;
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var loading = {};
  function load(k) {
    if (!loading[k]) loading[k] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = CDN[k]; s.async = true; s.onload = res; s.onerror = function () { loading[k] = null; rej(new Error('LOAD_' + k)); }; document.head.appendChild(s); });
    return loading[k];
  }
  function ev(e, k) { // 익명 사용 횟수만 (장부 내용 없음)
    try { var b = JSON.stringify({t: 'ledger', e: e, k: k || ''}); if (navigator.sendBeacon) navigator.sendBeacon('/api/ev', new Blob([b], {type: 'application/json'})); else fetch('/api/ev', {method: 'POST', headers: {'content-type': 'application/json'}, body: b, keepalive: true}); } catch (x) {}
  }
  function evOnce(e, k) { var key = 'dgb-ledger-ev:' + e + ':' + k, d = today(); if (lsGet(key) === d) return; lsSet(key, d); ev(e, k); }
  function hashId(s) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('dgb-ledger:' + s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').slice(0, 16); });
  }

  // ---------- 상태 ----------
  function empty() { return {meta: {name: '', brn: '', ceo: '', addr: '', biz: '', item: '', tel: '', email: '', bank: '', schema: SCHEMA}, partners: [], products: [], docs: [], lines: [], pays: [], adj: []}; }
  var S = empty();
  var mode = null;          // 'sheet' | 'demo' | null
  var sheetId = '', sheetName = '';
  var dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, lines: {}, info: false};

  function byId(tab, id) { for (var i = 0; i < S[tab].length; i++) if (S[tab][i].id === id) return S[tab][i]; return null; }
  function live(r) { return r && r.st !== 'void'; }
  function linesOf(did) { return S.lines.filter(function (l) { return l.did === did; }).sort(function (a, b) { return a.n - b.n; }); }

  // ---------- 계산 ----------
  function calcLine(qty, price, vat) {
    var amt = num(qty) * num(price), sup, tax;
    if (vat === 'in') { sup = Math.round(amt / 1.1); tax = Math.round(amt) - sup; }
    else if (vat === 'none') { sup = Math.round(amt); tax = 0; }
    else { sup = Math.round(amt); tax = Math.floor(sup * 0.1); }
    return {sup: sup, tax: tax};
  }
  function stockOf(pid) {
    var p = byId('products', pid), s = p ? num(p.open) : 0;
    S.docs.forEach(function (d) { if (!live(d) || (d.type !== 'stmt' && d.type !== 'rcpt')) return; linesOf(d.id).forEach(function (l) { if (l.prod === pid) s += d.type === 'rcpt' ? num(l.qty) : -num(l.qty); }); });
    S.adj.forEach(function (a) { if (live(a) && a.prod === pid) s += num(a.qty); });
    return s;
  }
  // 거래처별 받을 돈/줄 돈 (오래된 명세서부터 갚은 것으로 계산 → 연체액)
  function balances() {
    var B = {}, t = today();
    S.partners.forEach(function (p) { B[p.id] = {ar: 0, ap: 0, over: 0, overDays: 0, sales: 0, buys: 0}; });
    function g(id) { return B[id] || (B[id] = {ar: 0, ap: 0, over: 0, overDays: 0, sales: 0, buys: 0}); }
    var paidIn = {}, paidOut = {};
    S.pays.forEach(function (p) { if (!live(p)) return; if (p.kind === 'in') paidIn[p.pid] = (paidIn[p.pid] || 0) + num(p.amt); else paidOut[p.pid] = (paidOut[p.pid] || 0) + num(p.amt); });
    var stm = S.docs.filter(function (d) { return live(d) && d.type === 'stmt'; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var left = {};
    stm.forEach(function (d) {
      var b = g(d.pid); b.sales += num(d.total);
      if (left[d.pid] == null) left[d.pid] = paidIn[d.pid] || 0;
      var use = Math.min(left[d.pid], num(d.total)); left[d.pid] -= use; var rem = num(d.total) - use;
      d._rem = rem;
      if (rem > 0 && d.due && d.due < t) { b.over += rem; var days = Math.round((new Date(t) - new Date(d.due)) / 864e5); if (days > b.overDays) b.overDays = days; }
    });
    S.docs.forEach(function (d) { if (live(d) && d.type === 'rcpt') g(d.pid).buys += num(d.total); });
    Object.keys(B).forEach(function (id) { var b = B[id]; b.ar = b.sales - (paidIn[id] || 0); b.ap = b.buys - (paidOut[id] || 0); });
    return B;
  }
  function nextNo(type, date) {
    var p = DOCT[type].pre + '-' + String(date || today()).slice(2).replace(/-/g, '') + '-', n = 0;
    S.docs.forEach(function (d) { if (d.no && d.no.indexOf(p) === 0) { var k = parseInt(d.no.slice(p.length), 10); if (k > n) n = k; } });
    return p + String(n + 1).padStart(2, '0');
  }

  // ---------- 변경 기록 → 저장 ----------
  function touch(tab, rec) { if (tab === 'info') dirty.info = true; else if (tab === 'lines') dirty.lines[rec] = 1; else dirty[tab][rec.id] = 1; }
  function commit() { cacheSave(); if (mode === 'demo') { demoSave(); setSave('saved'); } else if (mode === 'sheet') schedule(); render(); }
  function strip(o) { var r = {}; Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') r[k] = o[k]; }); return r; }
  function snapshot() { var o = {meta: S.meta}; ['partners', 'products', 'docs', 'lines', 'pays', 'adj'].forEach(function (t) { o[t] = S[t].map(strip); }); return o; }
  function demoSave() { if (!lsSet(DEMO_KEY, JSON.stringify(snapshot()))) toast('브라우저 저장 공간이 부족합니다. 구글 시트로 옮겨 주세요.', true); }
  function cacheSave() { if (mode !== 'sheet' || !sheetId) return; lsSet(CACHE_PRE + sheetId, JSON.stringify({at: Date.now(), name: sheetName, data: snapshot(), dirty: dirty})); }
  function pendingCount() { var n = dirty.info ? 1 : 0; Object.keys(dirty).forEach(function (t) { if (t !== 'info') n += Object.keys(dirty[t]).length; }); return n; }

  // ---------- 구글 로그인·API ----------
  var tok = null, tokExp = 0, tc = null, tokWait = null;
  function getToken() {
    if (tok && Date.now() < tokExp - 60000) return Promise.resolve(tok);
    return load('gis').then(function () {
      return new Promise(function (res, rej) {
        tokWait = {res: res, rej: rej};
        if (!tc) tc = window.google.accounts.oauth2.initTokenClient({client_id: GCID, scope: SCOPE,
          callback: function (r) { var w = tokWait; tokWait = null; if (r && r.access_token) { tok = r.access_token; tokExp = Date.now() + (+r.expires_in || 3000) * 1000; w && w.res(tok); } else w && w.rej(new Error('DENIED')); },
          error_callback: function (e) { var w = tokWait; tokWait = null; w && w.rej(new Error((e && e.type) || 'DENIED')); }});
        tc.requestAccessToken({prompt: ''});
      });
    });
  }
  function api(method, url, body) {
    var o = {method: method, headers: {Authorization: 'Bearer ' + tok}};
    if (body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) {
      if (r.status === 401) { tok = null; var e = new Error('AUTH'); e.code = 401; throw e; }
      if (!r.ok) return r.text().then(function (t) { var e = new Error('HTTP_' + r.status + ' ' + t.slice(0, 200)); e.code = r.status; throw e; });
      return r.status === 204 ? {} : r.json();
    });
  }
  function q(tab) { return "'" + TABS[tab].t + "'"; }
  function colL(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function rowOf(rangeStr) { var m = /![A-Z]+(\d+)/.exec(rangeStr || ''); return m ? +m[1] : 0; }
  function enc(tab, k, v) { var m = ENC[tab] && ENC[tab][k]; if (m && m[v] != null) v = m[v]; return v == null ? '' : v; }
  function toRow(tab, o) { return TABS[tab].f.map(function (k) { return enc(tab, k, o[k]); }); }
  function infoRows() { return INFO.map(function (p) { return [p[1], p[0] === 'schema' ? SCHEMA : (S.meta[p[0]] || '')]; }); }

  function folderId() {
    var qq = encodeURIComponent("name='" + FOLDER + "' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    return api('GET', DRIVE + '?q=' + qq + '&fields=files(id)&spaces=drive').then(function (j) {
      if (j.files && j.files[0]) return j.files[0].id;
      return api('POST', DRIVE + '?fields=id', {name: FOLDER, mimeType: 'application/vnd.google-apps.folder'}).then(function (f) { return f.id; });
    });
  }
  function createSheet(company) {
    var title = '도구박스 장부 - ' + (company || '내 회사'), id;
    return api('POST', SHEETS, {properties: {title: title, locale: 'ko_KR', timeZone: 'Asia/Seoul'},
      sheets: ORDER.map(function (k, i) { return {properties: {sheetId: 101 + i, title: TABS[k].t, index: i, gridProperties: {frozenRowCount: 1}}}; })})
      .then(function (ss) {
        id = ss.spreadsheetId;
        var data = ORDER.map(function (k) { return {range: q(k) + '!A1', values: [TABS[k].h]}; });
        data.push({range: q('info') + '!A2', values: infoRows()});
        return api('POST', SHEETS + '/' + id + '/values:batchUpdate', {valueInputOption: 'RAW', data: data});
      })
      .then(function () {
        var reqs = [];
        ORDER.forEach(function (k, i) {
          var sid = 101 + i, rng = {sheetId: sid, startRowIndex: 0, endRowIndex: 1};
          reqs.push({repeatCell: {range: rng, cell: {userEnteredFormat: {textFormat: {bold: true}, backgroundColor: {red: 0.93, green: 0.95, blue: 0.98}}}, fields: 'userEnteredFormat(textFormat,backgroundColor)'}});
          reqs.push({addProtectedRange: {protectedRange: {range: rng, description: '도구박스 장부 제목 줄 (바꾸면 장부를 열 수 없습니다)', warningOnly: true}}});
        });
        return api('POST', SHEETS + '/' + id + ':batchUpdate', {requests: reqs});
      })
      .then(function () { return Promise.all([folderId(), api('GET', DRIVE + '/' + id + '?fields=parents')]); })
      .then(function (a) {
        var rm = (a[1].parents || []).join(',');
        return api('PATCH', DRIVE + '/' + id + '?addParents=' + a[0] + (rm ? '&removeParents=' + rm : '') + '&fields=id', {appProperties: {dgbLedger: '1'}});
      })
      .then(function () { return {id: id, name: title}; });
  }
  function listSheets() {
    var qq = encodeURIComponent("appProperties has { key='dgbLedger' and value='1' } and trashed=false");
    return api('GET', DRIVE + '?q=' + qq + '&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=50').then(function (j) { return j.files || []; });
  }
  function loadSheet(id) {
    var ranges = ORDER.map(function (k) { return 'ranges=' + encodeURIComponent(q(k) + '!A1:' + colL(TABS[k].h.length) + '50000'); }).join('&');
    return Promise.all([
      api('GET', SHEETS + '/' + id + '/values:batchGet?' + ranges + '&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING'),
      api('GET', SHEETS + '/' + id + '?fields=properties.title')
    ]).then(function (a) {
      var vr = a[0].valueRanges || [], D = empty();
      ORDER.forEach(function (k, i) {
        var rows = (vr[i] && vr[i].values) || [], head = rows[0] || [];
        if (k === 'info') { rows.slice(1).forEach(function (r) { INFO.forEach(function (p) { if (r[0] === p[1]) D.meta[p[0]] = r[1] == null ? '' : String(r[1]); }); }); return; }
        var spec = TABS[k], idx = spec.h.map(function (h) { return head.indexOf(h); });
        var miss = spec.h.filter(function (h, j) { return idx[j] < 0; });
        if (miss.length) { var e = new Error('SCHEMA'); e.detail = spec.t + ' 탭의 제목 줄(' + miss.slice(0, 3).join(', ') + ')'; throw e; }
        rows.slice(1).forEach(function (r, ri) {
          if (!r || !r.length || r.every(function (c) { return c === '' || c == null; })) return;
          var o = {_r: ri + 2};
          spec.f.forEach(function (f, j) {
            var v = r[idx[j]]; v = v == null ? '' : v;
            var m = DEC[k] && DEC[k][f]; if (m && m[v] != null) v = m[v];
            o[f] = NUMF[f] ? num(v) : String(v);
          });
          if (k === 'lines' ? !o.did : !o.id) return;
          D[k].push(o);
        });
      });
      return {data: D, title: (a[1].properties && a[1].properties.title) || ''};
    });
  }

  // 저장 대기열: 바뀐 ID만 모아서, 매번 시트의 ID 열을 읽어 행을 찾고(사람이 정렬·삭제해도 안전) 없으면 추가, 있으면 덮어쓴다.
  var saveTimer = null, saving = false, again = false, fails = 0, saveState = 'saved';
  function schedule() { setSave(pendingCount() ? 'pending' : 'saved'); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); }
  function flush() {
    if (mode !== 'sheet') return Promise.resolve();
    if (saving) { again = true; return Promise.resolve(); }
    if (!pendingCount()) { setSave('saved'); return Promise.resolve(); }
    saving = true; setSave('saving');
    var job = {info: dirty.info, lines: Object.keys(dirty.lines)}, tabs = {};
    RECS.forEach(function (t) { tabs[t] = Object.keys(dirty[t]); });
    dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, lines: {}, info: false};
    var need = RECS.filter(function (t) { return tabs[t].length; });
    if (job.lines.length) need.push('lines');
    return getToken().then(function () {
      var ranges = need.map(function (t) { return 'ranges=' + encodeURIComponent(q(t) + (t === 'lines' ? '!A1:A50000' : '!A1:A50000')); }).join('&');
      return need.length ? api('GET', SHEETS + '/' + sheetId + '/values:batchGet?' + ranges + '&valueRenderOption=UNFORMATTED_VALUE') : {valueRanges: []};
    }).then(function (j) {
      var col = {}; need.forEach(function (t, i) { col[t] = ((j.valueRanges[i] || {}).values || []).map(function (r) { return r && r[0] != null ? String(r[0]) : ''; }); });
      var upd = [], clear = [], adds = {};
      if (job.info) upd.push({range: q('info') + '!A2:B' + (INFO.length + 1), values: infoRows()});
      RECS.forEach(function (t) {
        tabs[t].forEach(function (id) {
          var rec = byId(t, id); if (!rec) return;
          var at = col[t].indexOf(id);
          if (at > 0) { rec._r = at + 1; upd.push({range: q(t) + '!A' + (at + 1), values: [toRow(t, rec)]}); }
          else (adds[t] = adds[t] || []).push(rec);
        });
      });
      job.lines.forEach(function (did) { col.lines.forEach(function (v, i) { if (i > 0 && v === did) clear.push(q('lines') + '!A' + (i + 1) + ':' + colL(TABS.lines.h.length) + (i + 1)); }); });
      var lineAdds = []; job.lines.forEach(function (did) { linesOf(did).forEach(function (l) { lineAdds.push(l); }); });
      var p = Promise.resolve();
      if (clear.length) p = p.then(function () { return api('POST', SHEETS + '/' + sheetId + '/values:batchClear', {ranges: clear}); });
      Object.keys(adds).concat(lineAdds.length ? ['lines'] : []).forEach(function (t) {
        var list = t === 'lines' ? lineAdds : adds[t];
        p = p.then(function () {
          return api('POST', SHEETS + '/' + sheetId + '/values/' + encodeURIComponent(q(t) + '!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', {values: list.map(function (r) { return toRow(t, r); })})
            .then(function (res) { var r0 = rowOf(res.updates && res.updates.updatedRange); if (r0) list.forEach(function (r, i) { r._r = r0 + i; }); });
        });
      });
      if (upd.length) p = p.then(function () { return api('POST', SHEETS + '/' + sheetId + '/values:batchUpdate', {valueInputOption: 'RAW', data: upd}); });
      return p;
    }).then(function () {
      saving = false; fails = 0; cacheSave();
      if (again || pendingCount()) { again = false; return flush(); }
      setSave('saved');
    }).catch(function (e) {
      // 실패한 작업을 다시 대기열에 돌려놓는다(손실 0)
      RECS.forEach(function (t) { tabs[t].forEach(function (id) { dirty[t][id] = 1; }); });
      job.lines.forEach(function (d) { dirty.lines[d] = 1; }); if (job.info) dirty.info = true;
      saving = false; cacheSave();
      var m = (e && e.message) || '';
      if (e && e.code === 401 || /DENIED|popup|access_denied/.test(m)) { setSave('auth'); return; }
      fails++;
      if (fails <= 3 && !(e && e.code === 403) && !(e && e.code === 404)) { setSave('retry'); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 1500 * Math.pow(2, fails)); return; }
      setSave('error', e && e.code === 404 ? '시트를 찾을 수 없습니다. 드라이브에서 지워졌는지 확인하세요.' : e && e.code === 403 ? '이 시트에 쓸 권한이 없습니다.' : '');
    });
  }
  window.addEventListener('beforeunload', function (e) { if (mode === 'sheet' && (saving || pendingCount())) { e.preventDefault(); e.returnValue = '저장 중인 내용이 있습니다.'; return e.returnValue; } });
  window.addEventListener('online', function () { if (mode === 'sheet' && pendingCount()) flush(); });

  // ---------- 화면: 틀 ----------
  var view = 'home', filter = {sales: 'all', buy: 'all', q: ''};
  var NAV = [['home', '홈'], ['sales', '판매'], ['buy', '구매'], ['partners', '거래처'], ['items', '품목·재고'], ['pays', '수금·지급'], ['settings', '설정']];
  function setSave(s, extra) {
    saveState = s; var el = $('#lg-save'); if (!el) return;
    var T = {saved: ['저장됨', 'ok'], pending: ['저장 대기', ''], saving: ['저장 중…', ''], retry: ['다시 시도 중…', 'warn'], auth: ['구글 연결 필요', 'bad'], error: ['저장 실패', 'bad'], demo: ['이 브라우저에 저장', '']};
    var t = mode === 'demo' ? T.demo : (T[s] || T.saved);
    el.className = 'lg-save ' + t[1]; el.innerHTML = '<i></i>' + esc(t[0]) + (s === 'auth' ? ' <button type="button" data-act="reauth">다시 연결</button>' : s === 'error' ? ' <button type="button" data-act="retry">다시 저장</button>' : '');
    if (extra) toast(extra, true);
  }
  var toastT = null;
  function toast(t, bad, undo) {
    var el = $('#lg-toast'); el.className = 'lg-toast show' + (bad ? ' bad' : ''); el.innerHTML = esc(t) + (undo ? ' <button type="button" id="lg-undo">되돌리기</button>' : '');
    if (undo) $('#lg-undo').onclick = function () { undo(); el.className = 'lg-toast'; };
    clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'lg-toast'; }, undo ? 7000 : 3200);
  }
  function shell() {
    root.innerHTML = '<div class="lg-top"><div class="lg-co"><b id="lg-co"></b><span id="lg-where"></span></div><div id="lg-save" class="lg-save"></div></div>'
      + '<nav class="lg-nav" aria-label="장부 메뉴">' + NAV.map(function (n) { return '<a href="#' + n[0] + '" data-v="' + n[0] + '">' + n[1] + '</a>'; }).join('') + '</nav>'
      + '<div id="lg-main" class="lg-main"></div><div id="lg-modal" class="lg-modal" hidden></div><div id="lg-toast" class="lg-toast" role="status" aria-live="polite"></div>';
  }
  function render() {
    if (!mode) return;
    $('#lg-co').textContent = S.meta.name || '회사 이름 없음';
    $('#lg-where').innerHTML = mode === 'sheet' ? '구글 시트 · <a href="https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit" target="_blank" rel="noopener">시트 열기 ↗</a>' : '체험 모드 · 이 브라우저에만 저장';
    $$('.lg-nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-v') === view); a.setAttribute('aria-current', a.getAttribute('data-v') === view ? 'page' : 'false'); });
    var f = {home: vHome, sales: function () { return vDocs('sales'); }, buy: function () { return vDocs('buy'); }, partners: vPartners, items: vItems, pays: vPays, settings: vSettings}[view] || vHome;
    $('#lg-main').innerHTML = f();
    if (mode === 'demo') setSave('demo'); else setSave(saveState);
  }
  function go(v) { if (location.hash !== '#' + v) location.hash = v; else { view = v; render(); } }
  window.addEventListener('hashchange', function () { var v = location.hash.slice(1); if (NAV.some(function (n) { return n[0] === v; })) { view = v; closeModal(); render(); window.scrollTo(0, Math.max(0, root.getBoundingClientRect().top + window.scrollY - 70)); } });

  function badge(d) {
    if (d.st === 'void') return '<span class="lg-b gray">취소</span>';
    if (d.type === 'quote') return d.st === 'done' ? '<span class="lg-b gray">명세서 전환</span>' : '<span class="lg-b blue">견적</span>';
    if (d.type === 'po') return d.st === 'done' ? '<span class="lg-b gray">입고 완료</span>' : '<span class="lg-b blue">발주</span>';
    if (d.type === 'rcpt') return '<span class="lg-b green">입고</span>';
    if (d._rem > 0) return d.due && d.due < today() ? '<span class="lg-b red">연체</span>' : '<span class="lg-b amber">미수</span>';
    return '<span class="lg-b green">수금 완료</span>';
  }
  function empt(t, btn) { return '<div class="lg-empty"><p>' + t + '</p>' + (btn || '') + '</div>'; }

  // ---------- 홈 ----------
  function vHome() {
    var B = balances(), t = today(), mon = t.slice(0, 7), sale = 0, buy = 0, ar = 0, ap = 0, over = [], low = [];
    S.docs.forEach(function (d) { if (!live(d) || d.date.slice(0, 7) !== mon) return; if (d.type === 'stmt') sale += num(d.sup); if (d.type === 'rcpt') buy += num(d.sup); });
    Object.keys(B).forEach(function (id) { ar += Math.max(0, B[id].ar); ap += Math.max(0, B[id].ap); if (B[id].over > 0) over.push([id, B[id]]); });
    S.products.forEach(function (p) { if (live(p) && num(p.safe) > 0) { var s = stockOf(p.id); if (s < num(p.safe)) low.push([p, s]); } });
    var openQ = S.docs.filter(function (d) { return live(d) && d.type === 'quote' && d.st !== 'done'; });
    var openP = S.docs.filter(function (d) { return live(d) && d.type === 'po' && d.st !== 'done'; });
    var todo = [];
    over.sort(function (a, b) { return b[1].over - a[1].over; }).slice(0, 4).forEach(function (o) { var p = byId('partners', o[0]); todo.push('<button type="button" class="lg-todo red" data-act="pay-new" data-pid="' + esc(o[0]) + '" data-kind="in"><b>연체 ' + won(o[1].over) + '원</b><span>' + esc(p ? p.name : '') + ' · ' + o[1].overDays + '일 지남 → 수금 등록</span></button>'); });
    if (openQ.length) todo.push('<a class="lg-todo" href="#sales"><b>견적 ' + openQ.length + '건 진행 중</b><span>계약되면 한 번에 거래명세서로 바꿀 수 있습니다</span></a>');
    if (openP.length) todo.push('<a class="lg-todo" href="#buy"><b>입고 대기 ' + openP.length + '건</b><span>물건을 받으면 입고 처리하세요 → 재고가 늘어납니다</span></a>');
    low.slice(0, 3).forEach(function (x) { todo.push('<a class="lg-todo amber" href="#items"><b>재고 부족 · ' + esc(x[0].name) + '</b><span>현재 ' + won(x[1]) + esc(x[0].unit || '') + ' / 안전재고 ' + won(x[0].safe) + '</span></a>'); });
    var first = !S.partners.length && !S.docs.length;
    return '<div class="lg-kpi">'
      + kpi('이번 달 매출', man(sale) + '원', '공급가액 · 거래명세서 기준') + kpi('받을 돈', man(ar) + '원', over.length ? '<em class="red">연체 ' + over.length + '곳</em>' : '연체 없음')
      + kpi('줄 돈', man(ap) + '원', '입고 기준') + kpi('이번 달 매입', man(buy) + '원', low.length ? '<em class="amber">재고 부족 ' + low.length + '품목</em>' : '재고 부족 없음') + '</div>'
      + '<div class="lg-quick"><button type="button" class="lg-btn pri" data-act="doc-new" data-type="quote">+ 견적서</button><button type="button" class="lg-btn pri" data-act="doc-new" data-type="stmt">+ 거래명세서</button><button type="button" class="lg-btn" data-act="pay-new" data-kind="in">+ 수금</button><button type="button" class="lg-btn" data-act="doc-new" data-type="po">+ 발주서</button><button type="button" class="lg-btn" data-act="partner-new">+ 거래처</button></div>'
      + (first ? '<div class="lg-card lg-guide"><h3>처음이세요? 3단계면 됩니다</h3><ol><li><button type="button" class="lg-link" data-act="settings-co">회사 정보</button>를 넣으면 인쇄되는 문서에 들어갑니다.</li><li><button type="button" class="lg-link" data-act="partner-new">거래처</button>를 하나 추가하세요. 엑셀에서 복사해 붙여넣어도 됩니다.</li><li><button type="button" class="lg-link" data-act="doc-new" data-type="stmt">거래명세서</button>를 쓰면 받을 돈이 자동으로 계산됩니다.</li></ol>' + (mode === 'demo' ? '<p class="lg-mute">둘러보기만 하려면 <button type="button" class="lg-link" data-act="sample">예시 데이터 넣기</button></p>' : '') + '</div>' : '')
      + '<div class="lg-card"><h3>지금 챙길 일</h3>' + (todo.length ? '<div class="lg-todos">' + todo.join('') + '</div>' : '<p class="lg-mute">챙길 일이 없습니다.</p>') + '</div>'
      + '<div class="lg-card"><h3>최근 거래 <a class="lg-more" href="#sales">전체 보기</a></h3>' + docList(S.docs.filter(live).slice().sort(sortDoc).slice(0, 6), true) + '</div>';
  }
  function kpi(t, v, s) { return '<div class="lg-k"><span>' + t + '</span><b>' + v + '</b><small>' + s + '</small></div>'; }
  function sortDoc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.no < b.no ? 1 : -1); }
  function docList(list, mini) {
    balances();
    if (!list.length) return '<p class="lg-mute">아직 거래가 없습니다.</p>';
    return '<div class="lg-list">' + list.map(function (d) {
      return '<button type="button" class="lg-row' + (d.st === 'void' ? ' void' : '') + '" data-act="doc-open" data-id="' + esc(d.id) + '"><span class="m"><b>' + esc(d.pname || '(거래처 없음)') + '</b><small>' + esc(DOCT[d.type].short) + ' · ' + esc(d.no) + ' · ' + dot(d.date) + '</small></span><span class="r"><b>' + won(d.total) + '원</b>' + badge(d) + '</span></button>';
    }).join('') + '</div>';
  }

  // ---------- 판매/구매 ----------
  function vDocs(side) {
    var f = filter[side], qq = filter.q.trim().toLowerCase(), types = side === 'sales' ? ['quote', 'stmt'] : ['po', 'rcpt'];
    balances();
    var list = S.docs.filter(function (d) { return types.indexOf(d.type) >= 0; });
    var chips = side === 'sales' ? [['all', '전체'], ['quote', '견적'], ['stmt', '거래명세서'], ['unpaid', '미수'], ['void', '취소']] : [['all', '전체'], ['po', '발주'], ['rcpt', '입고'], ['open', '입고 대기'], ['void', '취소']];
    list = list.filter(function (d) {
      if (f === 'void') return d.st === 'void'; if (d.st === 'void' && f !== 'all') return false;
      if (f === 'unpaid') return d.type === 'stmt' && d._rem > 0; if (f === 'open') return d.type === 'po' && d.st !== 'done';
      return f === 'all' || d.type === f;
    }).filter(function (d) { return !qq || (d.pname + ' ' + d.no + ' ' + d.memo).toLowerCase().indexOf(qq) >= 0; }).sort(sortDoc);
    var sum = 0; list.forEach(function (d) { if (live(d)) sum += num(d.total); });
    return '<div class="lg-head"><h2>' + (side === 'sales' ? '판매' : '구매') + '</h2><div class="lg-acts">' + (side === 'sales'
      ? '<button type="button" class="lg-btn" data-act="doc-new" data-type="quote">+ 견적서</button><button type="button" class="lg-btn pri" data-act="doc-new" data-type="stmt">+ 거래명세서</button>'
      : '<button type="button" class="lg-btn" data-act="doc-new" data-type="po">+ 발주서</button><button type="button" class="lg-btn pri" data-act="doc-new" data-type="rcpt">+ 입고</button>') + '</div></div>'
      + '<div class="lg-bar"><div class="lg-chips">' + chips.map(function (c) { return '<button type="button" data-act="filter" data-side="' + side + '" data-v="' + c[0] + '" aria-pressed="' + (f === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div><input type="search" class="lg-q" data-act="q" placeholder="거래처·번호 검색" value="' + esc(filter.q) + '" aria-label="검색"></div>'
      + '<p class="lg-mute">' + list.length + '건 · 합계 ' + won(sum) + '원</p>' + docList(list);
  }

  // ---------- 거래처 ----------
  function vPartners() {
    var B = balances(), qq = filter.q.trim().toLowerCase();
    var list = S.partners.filter(function (p) { return live(p) && (!qq || (p.name + ' ' + p.brn + ' ' + p.ceo + ' ' + p.tel).toLowerCase().indexOf(qq) >= 0); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    return '<div class="lg-head"><h2>거래처 <small>' + list.length + '곳</small></h2><div class="lg-acts"><button type="button" class="lg-btn" data-act="paste" data-tab="partners">엑셀에서 붙여넣기</button><button type="button" class="lg-btn pri" data-act="partner-new">+ 거래처</button></div></div>'
      + '<div class="lg-bar"><input type="search" class="lg-q" data-act="q" placeholder="상호·사업자번호·전화 검색" value="' + esc(filter.q) + '" aria-label="검색"></div>'
      + (list.length ? '<div class="lg-list">' + list.map(function (p) {
        var b = B[p.id] || {ar: 0, ap: 0, over: 0};
        return '<button type="button" class="lg-row" data-act="partner-edit" data-id="' + esc(p.id) + '"><span class="m"><b>' + esc(p.name) + '</b><small>' + esc(ENC.partners.kind[p.kind] || '') + (p.brn ? ' · ' + esc(p.brn) : '') + (p.tel ? ' · ' + esc(p.tel) : '') + '</small></span><span class="r">'
          + (b.ar > 0 ? '<b>받을 돈 ' + won(b.ar) + '</b>' : '') + (b.ap > 0 ? '<b>줄 돈 ' + won(b.ap) + '</b>' : '') + (b.over > 0 ? '<span class="lg-b red">연체 ' + won(b.over) + '</span>' : (b.ar <= 0 && b.ap <= 0 ? '<small>잔액 없음</small>' : '')) + '</span></button>';
      }).join('') + '</div>' : empt('거래처가 없습니다.', '<button type="button" class="lg-btn pri" data-act="partner-new">+ 거래처 추가</button>'));
  }

  // ---------- 품목 ----------
  function vItems() {
    var qq = filter.q.trim().toLowerCase();
    var list = S.products.filter(function (p) { return live(p) && (!qq || (p.name + ' ' + p.code + ' ' + p.spec).toLowerCase().indexOf(qq) >= 0); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    var val = 0; list.forEach(function (p) { val += Math.max(0, stockOf(p.id)) * num(p.cost); });
    return '<div class="lg-head"><h2>품목·재고 <small>' + list.length + '개 · 재고금액 ' + man(val) + '원</small></h2><div class="lg-acts"><button type="button" class="lg-btn" data-act="paste" data-tab="products">엑셀에서 붙여넣기</button><button type="button" class="lg-btn pri" data-act="item-new">+ 품목</button></div></div>'
      + '<div class="lg-bar"><input type="search" class="lg-q" data-act="q" placeholder="품명·코드·규격 검색" value="' + esc(filter.q) + '" aria-label="검색"></div>'
      + (list.length ? '<div class="lg-list">' + list.map(function (p) {
        var s = stockOf(p.id), lowS = num(p.safe) > 0 && s < num(p.safe);
        return '<button type="button" class="lg-row" data-act="item-edit" data-id="' + esc(p.id) + '"><span class="m"><b>' + esc(p.name) + (p.spec ? ' <small>' + esc(p.spec) + '</small>' : '') + '</b><small>' + (p.code ? esc(p.code) + ' · ' : '') + '판매 ' + won(p.price) + '원 · 매입 ' + won(p.cost) + '원</small></span><span class="r"><b>' + won(s) + esc(p.unit || '') + '</b>' + (lowS ? '<span class="lg-b amber">부족</span>' : s < 0 ? '<span class="lg-b red">마이너스</span>' : '') + '</span></button>';
      }).join('') + '</div>' : empt('품목이 없습니다. 품목 없이 거래명세서에 직접 품명을 써도 됩니다.', '<button type="button" class="lg-btn pri" data-act="item-new">+ 품목 추가</button>'));
  }

  // ---------- 수금·지급 ----------
  function vPays() {
    var qq = filter.q.trim().toLowerCase();
    var list = S.pays.filter(function (p) { return (!qq || (p.pname + ' ' + p.memo + ' ' + p.method).toLowerCase().indexOf(qq) >= 0); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var tin = 0, tout = 0; list.forEach(function (p) { if (!live(p)) return; if (p.kind === 'in') tin += num(p.amt); else tout += num(p.amt); });
    return '<div class="lg-head"><h2>수금·지급</h2><div class="lg-acts"><button type="button" class="lg-btn" data-act="pay-new" data-kind="out">+ 지급</button><button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in">+ 수금</button></div></div>'
      + '<div class="lg-bar"><input type="search" class="lg-q" data-act="q" placeholder="거래처·메모 검색" value="' + esc(filter.q) + '" aria-label="검색"></div>'
      + '<p class="lg-mute">수금 ' + won(tin) + '원 · 지급 ' + won(tout) + '원</p>'
      + (list.length ? '<div class="lg-list">' + list.map(function (p) {
        return '<button type="button" class="lg-row' + (p.st === 'void' ? ' void' : '') + '" data-act="pay-edit" data-id="' + esc(p.id) + '"><span class="m"><b>' + esc(p.pname) + '</b><small>' + dot(p.date) + ' · ' + esc(p.method || '') + (p.memo ? ' · ' + esc(p.memo) : '') + '</small></span><span class="r"><b class="' + (p.kind === 'in' ? 'in' : 'out') + '">' + (p.kind === 'in' ? '+' : '−') + won(p.amt) + '원</b>' + (p.st === 'void' ? '<span class="lg-b gray">취소</span>' : '<span class="lg-b ' + (p.kind === 'in' ? 'green' : 'blue') + '">' + (p.kind === 'in' ? '수금' : '지급') + '</span>') + '</span></button>';
      }).join('') + '</div>' : empt('수금·지급 기록이 없습니다.', ''));
  }

  // ---------- 설정 ----------
  function vSettings() {
    var m = S.meta;
    return '<div class="lg-head"><h2>설정</h2></div>'
      + '<div class="lg-card"><h3>우리 회사 정보 <small>인쇄되는 문서의 공급자 칸에 들어갑니다</small></h3><form id="lg-co-form" class="lg-form">'
      + fld('name', '상호(회사명)', m.name, 'required maxlength="60"') + fld('brn', '사업자등록번호', m.brn, 'inputmode="numeric" maxlength="12" placeholder="000-00-00000"') + fld('ceo', '대표자', m.ceo, 'maxlength="30"')
      + fld('tel', '전화', m.tel, 'maxlength="30"') + fld('addr', '사업장 주소', m.addr, 'maxlength="120"', 'wide') + fld('biz', '업태', m.biz, 'maxlength="40"') + fld('item', '종목', m.item, 'maxlength="40"')
      + fld('email', '이메일', m.email, 'type="email" maxlength="80"') + fld('bank', '입금 계좌 (문서에 표시)', m.bank, 'maxlength="60" placeholder="예: OO은행 123-456-7890 (예금주)"', 'wide')
      + '<div class="lg-fa"><button class="lg-btn pri" type="submit">회사 정보 저장</button></div></form></div>'
      + '<div class="lg-card"><h3>저장 위치</h3>' + (mode === 'sheet'
        ? '<p>이 장부는 내 구글 드라이브 "' + FOLDER + '" 폴더의 시트 <b>' + esc(sheetName) + '</b>에 저장됩니다. 도구박스 서버에는 장부 내용이 저장되지 않습니다.</p><div class="lg-acts"><a class="lg-btn" href="https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit" target="_blank" rel="noopener">구글 시트 열기 ↗</a><button type="button" class="lg-btn" data-act="xlsx">엑셀 파일로 받기</button><button type="button" class="lg-btn" data-act="switch">다른 장부 열기</button></div><p class="lg-mute">시트에서 직접 고쳐도 됩니다. 다만 1행 제목 줄과 ID 열은 바꾸지 마세요.</p>'
        : '<p>지금은 <b>체험 모드</b>입니다. 이 브라우저에만 저장되므로 다른 기기에서는 보이지 않고, 브라우저 기록을 지우면 사라집니다.</p><div class="lg-acts"><button type="button" class="lg-btn pri" data-act="migrate">구글 시트로 옮기기 (추천)</button><button type="button" class="lg-btn" data-act="xlsx">엑셀 파일로 받기</button><button type="button" class="lg-btn" data-act="demo-reset">체험 데이터 지우기</button></div>') + '</div>';
  }
  function fld(k, label, v, attr, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span><input name="' + k + '" value="' + esc(v) + '" ' + (attr || '') + '></label>'; }

  // ---------- 모달 공통 ----------
  var lastFocus = null;
  function openModal(html, wide) {
    var m = $('#lg-modal'); lastFocus = document.activeElement;
    m.innerHTML = '<div class="lg-dlg' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>'; m.hidden = false; document.body.classList.add('lg-lock');
    var f = m.querySelector('[autofocus]') || m.querySelector('input,select,textarea,button'); if (f) try { f.focus({preventScroll: false}); } catch (e) {}
  }
  function closeModal() { var m = $('#lg-modal'); if (!m || m.hidden) return; m.hidden = true; m.innerHTML = ''; document.body.classList.remove('lg-lock'); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} }
  function dlgHead(t) { return '<div class="lg-dh"><h3>' + t + '</h3><button type="button" class="lg-x" data-act="close" aria-label="닫기">×</button></div>'; }
  function formVals(form) { var o = {}; $$('input,select,textarea', form).forEach(function (e) { if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim(); }); return o; }
  function err(form, t) { var e = $('.lg-err', form); if (e) { e.textContent = t; e.hidden = !t; } }

  // ---------- 거래처 편집 ----------
  function partnerForm(p, after) {
    p = p || {kind: 'sale', term: 30};
    openModal(dlgHead(p.id ? '거래처 수정' : '거래처 추가') + '<form id="lg-pf" class="lg-form" data-id="' + esc(p.id || '') + '">'
      + '<label><span>구분</span><select name="kind"><option value="sale"' + (p.kind === 'sale' ? ' selected' : '') + '>매출처 (파는 곳)</option><option value="buy"' + (p.kind === 'buy' ? ' selected' : '') + '>매입처 (사는 곳)</option><option value="both"' + (p.kind === 'both' ? ' selected' : '') + '>둘 다</option></select></label>'
      + fld('name', '상호 *', p.name, 'required maxlength="60" autofocus') + fld('brn', '사업자등록번호', p.brn, 'inputmode="numeric" maxlength="12" placeholder="000-00-00000"') + fld('ceo', '대표자', p.ceo, 'maxlength="30"')
      + fld('contact', '담당자', p.contact, 'maxlength="30"') + fld('tel', '전화', p.tel, 'maxlength="30" inputmode="tel"') + fld('email', '이메일', p.email, 'type="email" maxlength="80"')
      + fld('term', '결제 기한 (일)', p.term, 'inputmode="numeric" maxlength="3"') + fld('addr', '주소', p.addr, 'maxlength="120"', 'wide') + fld('memo', '메모', p.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p.id ? '<button type="button" class="lg-btn danger" data-act="partner-del" data-id="' + esc(p.id) + '">거래처 숨기기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-pf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '상호를 입력하세요.');
      if (v.brn && !brnOk(v.brn)) return err(this, '사업자등록번호가 맞지 않습니다. 숫자 10자리를 확인하세요. (모르면 비워 두세요)');
      var dup = S.partners.filter(function (x) { return live(x) && x.id !== p.id && ((v.brn && brnDigits(x.brn) === brnDigits(v.brn)) || x.name === v.name); })[0];
      if (dup && !this.getAttribute('data-ok')) { this.setAttribute('data-ok', '1'); return err(this, '"' + dup.name + '"이(가) 이미 있습니다. 그래도 추가하려면 저장을 한 번 더 누르세요.'); }
      var rec = p.id ? byId('partners', p.id) : {id: uid('C'), st: '', at: today()};
      rec.kind = v.kind; rec.name = v.name; rec.brn = v.brn ? brnFmt(v.brn) : ''; rec.ceo = v.ceo; rec.contact = v.contact; rec.tel = v.tel; rec.email = v.email; rec.term = Math.max(0, Math.min(365, Math.round(num(v.term)))); rec.addr = v.addr; rec.memo = v.memo;
      if (!p.id) S.partners.push(rec);
      touch('partners', rec);
      if (p.id) S.docs.forEach(function (d) { if (d.pid === rec.id && d.pname !== rec.name) { d.pname = rec.name; touch('docs', d); } });
      closeModal(); commit(); toast(p.id ? '거래처를 고쳤습니다.' : '"' + rec.name + '"을(를) 추가했습니다.');
      if (after) after(rec);
    };
  }

  // ---------- 품목 편집 ----------
  function itemForm(p) {
    p = p || {unit: '개'};
    openModal(dlgHead(p.id ? '품목 수정' : '품목 추가') + '<form id="lg-if" class="lg-form">'
      + fld('name', '품명 *', p.name, 'required maxlength="60" autofocus') + fld('spec', '규격', p.spec, 'maxlength="40"') + fld('unit', '단위', p.unit, 'maxlength="8" placeholder="개, EA, box"') + fld('code', '품목코드', p.code, 'maxlength="30"')
      + fld('price', '판매 단가 (원)', p.price ? won(p.price) : '', 'inputmode="numeric" class="lg-num"') + fld('cost', '매입 단가 (원)', p.cost ? won(p.cost) : '', 'inputmode="numeric" class="lg-num"')
      + fld('open', p.id ? '기초 재고 (처음 수량)' : '현재 재고', p.open || '', 'inputmode="decimal"') + fld('safe', '안전 재고 (이보다 적으면 알림)', p.safe || '', 'inputmode="decimal"') + fld('memo', '메모', p.memo, 'maxlength="200"', 'wide')
      + (p.id ? '<p class="lg-mute wide">현재 재고: <b>' + won(stockOf(p.id)) + esc(p.unit || '') + '</b> <button type="button" class="lg-link" data-act="adj" data-id="' + esc(p.id) + '">재고 수량 맞추기</button></p>' : '')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p.id ? '<button type="button" class="lg-btn danger" data-act="item-del" data-id="' + esc(p.id) + '">품목 숨기기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-if').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '품명을 입력하세요.');
      var rec = p.id ? byId('products', p.id) : {id: uid('I'), st: ''};
      rec.name = v.name; rec.spec = v.spec; rec.unit = v.unit; rec.code = v.code; rec.price = Math.round(num(v.price)); rec.cost = Math.round(num(v.cost)); rec.open = num(v.open); rec.safe = num(v.safe); rec.memo = v.memo;
      if (!p.id) S.products.push(rec); touch('products', rec); closeModal(); commit(); toast(p.id ? '품목을 고쳤습니다.' : '"' + rec.name + '"을(를) 추가했습니다.');
    };
  }
  function adjForm(pid) {
    var p = byId('products', pid), s = stockOf(pid);
    openModal(dlgHead('재고 수량 맞추기 · ' + esc(p.name)) + '<form id="lg-af" class="lg-form"><p class="lg-mute wide">장부상 재고 ' + won(s) + esc(p.unit || '') + '. 실제로 센 수량을 넣으면 차이만큼 조정 기록을 남깁니다.</p>'
      + fld('real', '실제 수량 *', '', 'inputmode="decimal" required autofocus') + fld('reason', '사유', '', 'maxlength="60" placeholder="재고 실사, 파손, 샘플 등"')
      + '<p class="lg-err" hidden></p><div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">조정</button></div></form>');
    $('#lg-af').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (v.real === '') return err(this, '실제 수량을 입력하세요.');
      var d = num(v.real) - s; if (!d) { closeModal(); return toast('차이가 없어 조정하지 않았습니다.'); }
      var a = {id: uid('A'), date: today(), prod: pid, pname: p.name, qty: d, reason: v.reason || '재고 실사', st: ''};
      S.adj.push(a); touch('adj', a); closeModal(); commit(); toast('재고를 ' + (d > 0 ? '+' : '') + won(d) + ' 조정했습니다.');
    };
  }

  // ---------- 전표(견적·명세서·발주·입고) 편집 ----------
  function partnerOptions(side, sel) {
    var list = S.partners.filter(function (p) { return live(p) && (p.kind === 'both' || p.kind === side || p.id === sel); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    var other = S.partners.filter(function (p) { return live(p) && list.indexOf(p) < 0; });
    return '<option value="">거래처 선택</option>' + list.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('')
      + (other.length ? '<optgroup label="' + (side === 'sale' ? '매입처' : '매출처') + '">' + other.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') + '</optgroup>' : '')
      + '<option value="__new">+ 새 거래처 추가…</option>';
  }
  function lineRow(l) {
    return '<tr><td><input class="l-name" list="lg-pl" value="' + esc(l.name || '') + '" placeholder="품명 (목록에서 고르거나 직접 입력)" aria-label="품명" data-prod="' + esc(l.prod || '') + '"></td>'
      + '<td><input class="l-spec" value="' + esc(l.spec || '') + '" placeholder="규격" aria-label="규격"></td>'
      + '<td><input class="l-qty" inputmode="decimal" value="' + (l.qty || '') + '" placeholder="수량" aria-label="수량"></td>'
      + '<td><input class="l-price lg-num" inputmode="numeric" value="' + (l.price ? won(l.price) : '') + '" placeholder="단가" aria-label="단가"></td>'
      + '<td class="l-amt">0</td><td><button type="button" class="lg-x sm" data-act="line-del" aria-label="이 줄 지우기">×</button></td></tr>';
  }
  function docForm(type, d, from, copy) {
    var T = DOCT[type], isNew = !d;
    d = d || {type: type, date: today(), vat: from && from.vat || 'ex', pid: from && from.pid || '', memo: from && from.memo || ''};
    var lines = d.id ? linesOf(d.id) : (from ? linesOf(from.id) : []);
    if (!lines.length) lines = [{}, {}];
    openModal(dlgHead((isNew ? '새 ' : '') + T.nm + (d.no ? ' <small>' + esc(d.no) + '</small>' : '')) + '<form id="lg-df" class="lg-form">'
      + '<datalist id="lg-pl">' + S.products.filter(live).map(function (p) { return '<option value="' + esc(p.name) + '">' + esc((p.spec ? p.spec + ' · ' : '') + won(T.side === 'sale' ? p.price : p.cost) + '원') + '</option>'; }).join('') + '</datalist>'
      + '<label class="wide2"><span>거래처 *</span><select name="pid" required autofocus>' + partnerOptions(T.side, d.pid) + '</select></label>'
      + fld('date', T.side === 'sale' ? (type === 'quote' ? '견적일' : '거래일') : (type === 'po' ? '발주일' : '입고일'), d.date, 'type="date" required')
      + '<label><span>부가세</span><select name="vat"><option value="ex"' + (d.vat === 'ex' ? ' selected' : '') + '>별도 (단가 + 10%)</option><option value="in"' + (d.vat === 'in' ? ' selected' : '') + '>포함 (단가에 포함)</option><option value="none"' + (d.vat === 'none' ? ' selected' : '') + '>면세</option></select></label>'
      + '<div class="wide lg-lines"><table><thead><tr><th>품명</th><th>규격</th><th>수량</th><th>단가</th><th>금액</th><th></th></tr></thead><tbody id="lg-lb">' + lines.map(lineRow).join('') + '</tbody></table><button type="button" class="lg-link" data-act="line-add">+ 줄 추가</button></div>'
      + '<div class="wide lg-sum"><span>공급가액 <b id="lg-s1">0</b></span><span>세액 <b id="lg-s2">0</b></span><span class="tot">합계 <b id="lg-s3">0</b>원</span></div>'
      + fld('memo', '메모 (문서 하단 특이사항)', d.memo, 'maxlength="300"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button>' + (type === 'quote' || type === 'stmt' || type === 'po' ? '<button type="submit" class="lg-btn" data-then="print">저장하고 인쇄</button>' : '') + '<button class="lg-btn pri" type="submit">저장</button></div></form>', true);
    var form = $('#lg-df');
    function sums() {
      var vat = form.vat.value, s1 = 0, s2 = 0;
      $$('#lg-lb tr').forEach(function (tr) { var c = calcLine($('.l-qty', tr).value, $('.l-price', tr).value, vat); s1 += c.sup; s2 += c.tax; $('.l-amt', tr).textContent = won(c.sup + c.tax); });
      $('#lg-s1').textContent = won(s1); $('#lg-s2').textContent = won(s2); $('#lg-s3').textContent = won(s1 + s2);
    }
    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.classList.contains('lg-num')) { var n = String(t.value).replace(/[^\d]/g, ''); t.value = n ? (+n).toLocaleString('ko-KR') : ''; }
      if (t.classList.contains('l-name')) {
        var p = S.products.filter(function (x) { return live(x) && x.name === t.value; })[0], tr = t.closest('tr');
        t.setAttribute('data-prod', p ? p.id : '');
        if (p) { if (!$('.l-spec', tr).value) $('.l-spec', tr).value = p.spec || ''; var pr = T.side === 'sale' ? p.price : p.cost; if (pr && !num($('.l-price', tr).value)) $('.l-price', tr).value = won(pr); if (!$('.l-qty', tr).value) $('.l-qty', tr).value = '1'; }
      }
      sums();
    });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'vat') sums();
      if (e.target.name === 'pid' && e.target.value === '__new') {
        var keep = captureDoc(); e.target.value = '';
        partnerForm({kind: T.side, term: 30}, function (rec) { docForm(type, d.id ? d : null, from, copy); restoreDoc(keep, rec.id); });
      }
    });
    form.onsubmit = function (e) {
      e.preventDefault(); var then = e.submitter && e.submitter.getAttribute('data-then');
      var pid = form.pid.value, partner = byId('partners', pid), vat = form.vat.value, date = form.date.value;
      if (!partner) return err(form, '거래처를 고르세요. 없으면 목록 맨 아래 "+ 새 거래처 추가"를 누르세요.');
      if (!date) return err(form, '날짜를 입력하세요.');
      var L = [];
      $$('#lg-lb tr').forEach(function (tr) {
        var name = $('.l-name', tr).value.trim(), qty = num($('.l-qty', tr).value), price = num($('.l-price', tr).value);
        if (!name && !qty && !price) return;
        var prod = $('.l-name', tr).getAttribute('data-prod') || '';
        if (!prod) { var mp = S.products.filter(function (x) { return live(x) && x.name === name; })[0]; if (mp) prod = mp.id; } // 자동 채움을 놓쳐도 같은 품명이면 재고에 연결
        L.push({name: name, spec: $('.l-spec', tr).value.trim(), qty: qty, price: price, prod: prod, tr: tr});
      });
      if (!L.length) return err(form, '품목을 한 줄 이상 입력하세요.');
      var bad = L.filter(function (l) { return !l.name || !(l.qty > 0); })[0];
      if (bad) { $('.l-name', bad.tr).focus(); return err(form, '품명과 수량(0보다 큼)을 확인하세요.'); }
      var zero = L.filter(function (l) { return !(l.price > 0); })[0];
      if (zero && !form.getAttribute('data-zero')) { form.setAttribute('data-zero', '1'); $('.l-price', zero.tr).focus(); return err(form, '"' + zero.name + '" 단가가 0원입니다. 무상 제공이면 저장을 한 번 더 누르세요.'); }
      var rec = d.id ? byId('docs', d.id) : {id: uid('D'), type: type, no: nextNo(type, date), st: '', src: from && !copy ? from.id : ''};
      var s1 = 0, s2 = 0;
      var newLines = L.map(function (l, i) { var c = calcLine(l.qty, l.price, vat); s1 += c.sup; s2 += c.tax; return {did: rec.id, n: i + 1, prod: l.prod, name: l.name, spec: l.spec, qty: l.qty, price: Math.round(l.price), sup: c.sup, tax: c.tax}; });
      rec.date = date; rec.pid = pid; rec.pname = partner.name; rec.vat = vat; rec.sup = s1; rec.tax = s2; rec.total = s1 + s2; rec.memo = form.memo.value.trim();
      rec.due = type === 'stmt' ? addDays(date, num(partner.term) || 0) : (rec.due || '');
      if (!d.id) S.docs.push(rec);
      S.lines = S.lines.filter(function (l) { return l.did !== rec.id; }).concat(newLines);
      touch('docs', rec); touch('lines', rec.id);
      if (from && !copy && !d.id) { from.st = 'done'; touch('docs', from); }
      closeModal(); commit();
      toast(DOCT[type].nm + ' ' + rec.no + '을(를) 저장했습니다.' + (type === 'stmt' ? ' 받을 돈에 반영됐습니다.' : type === 'rcpt' ? ' 재고가 늘었습니다.' : ''));
      if (!S.meta._ev1 && mode) { S.meta._ev1 = 1; ev('doc', ''); }
      if (then === 'print') printDoc(rec); else docView(rec.id);
    };
    sums();
  }
  function captureDoc() { var f = $('#lg-df'); if (!f) return null; return {date: f.date.value, vat: f.vat.value, memo: f.memo.value, rows: $$('#lg-lb tr').map(function (tr) { return {name: $('.l-name', tr).value, spec: $('.l-spec', tr).value, qty: $('.l-qty', tr).value, price: num($('.l-price', tr).value), prod: $('.l-name', tr).getAttribute('data-prod')}; })}; }
  function restoreDoc(k, pid) {
    var f = $('#lg-df'); if (!f || !k) return; f.pid.value = pid; f.date.value = k.date; f.vat.value = k.vat; f.memo.value = k.memo;
    $('#lg-lb').innerHTML = k.rows.map(lineRow).join(''); f.dispatchEvent(new Event('input', {bubbles: true}));
  }

  // 견적 → 거래명세서, 발주 → 입고: 한 번 클릭으로 바로 만들고(오늘 날짜), 필요하면 이어서 수정
  function convertDoc(src) {
    if (!src || src.st === 'done' || src.st === 'void') return;
    var type = src.type === 'quote' ? 'stmt' : 'rcpt', partner = byId('partners', src.pid), date = today();
    var rec = {id: uid('D'), type: type, no: nextNo(type, date), date: date, pid: src.pid, pname: partner ? partner.name : src.pname, vat: src.vat, src: src.id, st: '', memo: src.memo || '',
      due: type === 'stmt' ? addDays(date, partner ? num(partner.term) : 0) : '', sup: 0, tax: 0, total: 0};
    var nl = linesOf(src.id).map(function (l, i) { var c = calcLine(l.qty, l.price, rec.vat); rec.sup += c.sup; rec.tax += c.tax; return {did: rec.id, n: i + 1, prod: l.prod, name: l.name, spec: l.spec, qty: l.qty, price: l.price, sup: c.sup, tax: c.tax}; });
    rec.total = rec.sup + rec.tax;
    S.docs.push(rec); S.lines = S.lines.concat(nl); src.st = 'done';
    touch('docs', rec); touch('lines', rec.id); touch('docs', src); commit(); docView(rec.id);
    toast((type === 'stmt' ? '거래명세서 ' : '입고 ') + rec.no + '을(를) 만들었습니다.' + (type === 'stmt' ? ' 받을 돈에 반영됐습니다.' : ' 재고가 늘었습니다.'), false, function () {
      rec.st = 'void'; src.st = ''; touch('docs', rec); touch('docs', src); commit(); closeModal();
    });
  }

  // ---------- 전표 보기 ----------
  function docView(id) {
    var d = byId('docs', id); if (!d) return; balances();
    var T = DOCT[d.type], L = linesOf(d.id), pays = S.pays.filter(function (p) { return p.did === d.id && live(p); });
    var acts = [];
    if (d.st !== 'void') {
      if (d.type === 'quote' && d.st !== 'done') acts.push('<button type="button" class="lg-btn pri" data-act="convert" data-id="' + esc(d.id) + '">거래명세서로 바꾸기</button>');
      if (d.type === 'po' && d.st !== 'done') acts.push('<button type="button" class="lg-btn pri" data-act="convert" data-id="' + esc(d.id) + '">입고 처리</button>');
      if (d.type === 'stmt' && d._rem > 0) acts.push('<button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in" data-pid="' + esc(d.pid) + '" data-did="' + esc(d.id) + '" data-amt="' + d._rem + '">수금 등록</button>');
      if (d.type === 'rcpt') acts.push('<button type="button" class="lg-btn" data-act="pay-new" data-kind="out" data-pid="' + esc(d.pid) + '" data-did="' + esc(d.id) + '" data-amt="' + num(d.total) + '">지급 등록</button>');
      if (d.type !== 'rcpt') acts.push('<button type="button" class="lg-btn" data-act="print" data-id="' + esc(d.id) + '">인쇄·PDF</button>');
      acts.push('<button type="button" class="lg-btn" data-act="copy" data-id="' + esc(d.id) + '">복사해서 새로</button>');
      if (d.st !== 'done') acts.push('<button type="button" class="lg-btn" data-act="doc-edit" data-id="' + esc(d.id) + '">수정</button>');
      acts.push('<button type="button" class="lg-btn danger" data-act="void" data-id="' + esc(d.id) + '">취소</button>');
    } else acts.push('<button type="button" class="lg-btn" data-act="unvoid" data-id="' + esc(d.id) + '">취소 되돌리기</button>');
    var src = d.src ? byId('docs', d.src) : null, child = S.docs.filter(function (x) { return x.src === d.id && live(x); })[0];
    openModal(dlgHead(esc(T.nm) + ' <small>' + esc(d.no) + '</small> ' + badge(d))
      + '<div class="lg-dv"><p><b>' + esc(d.pname) + '</b> · ' + dot(d.date) + (d.type === 'stmt' && d.due ? ' · 결제 기한 ' + dot(d.due) : '') + ' · 부가세 ' + esc(ENC.docs.vat[d.vat] || '') + '</p>'
      + '<table class="lg-tbl"><thead><tr><th>품명</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>' + L.map(function (l) { return '<tr><td>' + esc(l.name) + (l.spec ? ' <small>' + esc(l.spec) + '</small>' : '') + '</td><td>' + won(l.qty) + '</td><td>' + won(l.price) + '</td><td>' + won(l.sup + l.tax) + '</td></tr>'; }).join('') + '</tbody></table>'
      + '<div class="lg-sum"><span>공급가액 <b>' + won(d.sup) + '</b></span><span>세액 <b>' + won(d.tax) + '</b></span><span class="tot">합계 <b>' + won(d.total) + '</b>원</span></div>'
      + (d.type === 'stmt' ? '<p>' + (d._rem > 0 ? '남은 받을 돈 <b class="red">' + won(d._rem) + '원</b>' : '<b class="green">모두 받았습니다.</b>') + (pays.length ? ' · 연결된 수금 ' + pays.length + '건' : '') + '</p>' : '')
      + (d.memo ? '<p class="lg-mute">메모: ' + esc(d.memo) + '</p>' : '')
      + (src ? '<p class="lg-mute">원래 문서: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(src.id) + '">' + esc(DOCT[src.type].nm + ' ' + src.no) + '</button></p>' : '')
      + (child ? '<p class="lg-mute">이어진 문서: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(child.id) + '">' + esc(DOCT[child.type].nm + ' ' + child.no) + '</button></p>' : '')
      + '</div><div class="lg-fa">' + acts.join('') + '</div>', true);
  }

  // ---------- 수금·지급 편집 ----------
  function payForm(o) {
    var p = o.id ? byId('pays', o.id) : null, kind = p ? p.kind : (o.kind || 'in');
    var B = balances(), sel = p ? p.pid : (o.pid || '');
    var opts = S.partners.filter(live).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); }).map(function (x) { var b = B[x.id] || {}; var bal = kind === 'in' ? b.ar : b.ap; return '<option value="' + esc(x.id) + '" data-bal="' + Math.max(0, Math.round(bal || 0)) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.name) + (bal > 0 ? ' (' + (kind === 'in' ? '받을 돈 ' : '줄 돈 ') + won(bal) + ')' : '') + '</option>'; }).join('');
    var amt = p ? p.amt : (o.amt ? num(o.amt) : (sel && B[sel] ? Math.max(0, kind === 'in' ? B[sel].ar : B[sel].ap) : 0));
    openModal(dlgHead((p ? '' : '새 ') + (kind === 'in' ? '수금 (받은 돈)' : '지급 (준 돈)')) + '<form id="lg-yf" class="lg-form">'
      + '<label class="wide2"><span>거래처 *</span><select name="pid" required autofocus><option value="">거래처 선택</option>' + opts + '</select></label>'
      + fld('amt', '금액 (원) *', amt ? won(amt) : '', 'inputmode="numeric" class="lg-num" required') + fld('date', '날짜', p ? p.date : today(), 'type="date" required')
      + '<label><span>방법</span><select name="method">' + ['계좌이체', '현금', '카드', '어음', '기타'].map(function (m) { return '<option' + ((p ? p.method : '계좌이체') === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>'
      + fld('memo', '메모', p ? p.memo : '', 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p ? (p.st === 'void' ? '<button type="button" class="lg-btn" data-act="pay-unvoid" data-id="' + esc(p.id) + '">취소 되돌리기</button>' : '<button type="button" class="lg-btn danger" data-act="pay-void" data-id="' + esc(p.id) + '">이 기록 취소</button>') : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    var form = $('#lg-yf');
    form.addEventListener('input', function (e) { var t = e.target; if (t.classList.contains('lg-num')) { var n = String(t.value).replace(/[^\d]/g, ''); t.value = n ? (+n).toLocaleString('ko-KR') : ''; } });
    form.pid.addEventListener('change', function () { var op = this.options[this.selectedIndex], b = op && +op.getAttribute('data-bal'); if (b && !num(form.amt.value)) form.amt.value = won(b); });
    form.onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this), x = byId('partners', v.pid), a = Math.round(num(v.amt));
      if (!x) return err(this, '거래처를 고르세요.'); if (!(a > 0)) return err(this, '금액을 입력하세요.');
      var rec = p || {id: uid('Y'), kind: kind, st: '', did: o.did || ''};
      rec.pid = x.id; rec.pname = x.name; rec.amt = a; rec.date = v.date || today(); rec.method = v.method; rec.memo = v.memo;
      if (!p) S.pays.push(rec); touch('pays', rec); closeModal(); commit();
      toast((kind === 'in' ? '수금 ' : '지급 ') + won(a) + '원을 기록했습니다.');
    };
  }

  // ---------- 붙여넣기 일괄 등록 ----------
  var PASTE = {
    partners: {nm: '거래처', cols: [['name', '상호'], ['brn', '사업자번호'], ['ceo', '대표자'], ['tel', '전화'], ['email', '이메일'], ['addr', '주소'], ['contact', '담당자']], alias: {상호: 'name', 회사명: 'name', 거래처: 'name', 거래처명: 'name', 업체명: 'name', 사업자번호: 'brn', 사업자등록번호: 'brn', 대표자: 'ceo', 대표: 'ceo', 전화: 'tel', 전화번호: 'tel', 연락처: 'tel', 이메일: 'email', 메일: 'email', 주소: 'addr', 담당자: 'contact'}},
    products: {nm: '품목', cols: [['name', '품명'], ['spec', '규격'], ['unit', '단위'], ['price', '판매단가'], ['cost', '매입단가'], ['open', '현재고'], ['code', '품목코드']], alias: {품명: 'name', 품목: 'name', 품목명: 'name', 상품명: 'name', 규격: 'spec', 단위: 'unit', 판매단가: 'price', 판매가: 'price', 단가: 'price', 매입단가: 'cost', 매입가: 'cost', 원가: 'cost', 재고: 'open', 현재고: 'open', 수량: 'open', 품목코드: 'code', 코드: 'code'}}
  };
  function parsePaste(tab, text) {
    var P = PASTE[tab], rows = String(text || '').replace(/\r/g, '').split('\n').filter(function (r) { return r.trim(); }).map(function (r) { return r.indexOf('\t') >= 0 ? r.split('\t') : r.split(','); });
    if (!rows.length) return [];
    var map = P.cols.map(function (c) { return c[0]; }), head = rows[0].map(function (h) { return P.alias[String(h).replace(/\s/g, '')] || null; });
    if (head.filter(Boolean).length >= 1 && head.indexOf('name') >= 0) { map = head; rows = rows.slice(1); }
    return rows.map(function (r) { var o = {}; map.forEach(function (k, i) { if (k) o[k] = String(r[i] == null ? '' : r[i]).trim(); }); return o; }).filter(function (o) { return o.name; });
  }
  function pasteForm(tab) {
    var P = PASTE[tab];
    openModal(dlgHead(P.nm + ' 엑셀에서 붙여넣기') + '<div class="lg-form"><p class="lg-mute wide">엑셀에서 표를 복사(Ctrl+C)한 뒤 아래 칸에 붙여넣기(Ctrl+V) 하세요. 첫 줄에 제목(' + P.cols.map(function (c) { return c[1]; }).join(', ') + ')이 있으면 자동으로 맞춥니다. 제목이 없으면 이 순서로 읽습니다.</p>'
      + '<label class="wide"><span>붙여넣을 내용</span><textarea id="lg-pt" rows="7" autofocus placeholder="' + P.cols.map(function (c) { return c[1]; }).join('\t') + '"></textarea></label><p id="lg-pp" class="lg-mute wide"></p>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button type="button" class="lg-btn pri" id="lg-pgo" disabled>추가</button></div></div>');
    var t = $('#lg-pt'), go = $('#lg-pgo'), parsed = [];
    t.addEventListener('input', function () {
      parsed = parsePaste(tab, t.value);
      var names = {}; S[tab].forEach(function (x) { if (live(x)) names[x.name] = 1; });
      var dup = parsed.filter(function (o) { return names[o.name]; }).length;
      $('#lg-pp').innerHTML = parsed.length ? '<b>' + parsed.length + '개</b>를 읽었습니다' + (dup ? ' (이미 있는 이름 ' + dup + '개는 건너뜁니다)' : '') + '. 예: ' + esc(parsed.slice(0, 3).map(function (o) { return o.name; }).join(', ')) : '읽은 줄이 없습니다.';
      go.disabled = !(parsed.length - dup > 0);
    });
    go.onclick = function () {
      var names = {}, n = 0; S[tab].forEach(function (x) { if (live(x)) names[x.name] = 1; });
      parsed.forEach(function (o) {
        if (names[o.name]) return; names[o.name] = 1; n++;
        var rec = tab === 'partners' ? {id: uid('C'), kind: 'sale', name: o.name, brn: o.brn ? brnFmt(o.brn) : '', ceo: o.ceo || '', contact: o.contact || '', tel: o.tel || '', email: o.email || '', addr: o.addr || '', term: 30, memo: '', st: '', at: today()}
          : {id: uid('I'), name: o.name, spec: o.spec || '', unit: o.unit || '개', price: Math.round(num(o.price)), cost: Math.round(num(o.cost)), open: num(o.open), safe: 0, code: o.code || '', memo: '', st: ''};
        S[tab].push(rec); touch(tab, rec);
      });
      closeModal(); commit(); toast(P.nm + ' ' + n + '개를 추가했습니다.');
    };
  }

  // ---------- 인쇄 (A4 · 브라우저 인쇄에서 PDF로 저장 가능) ----------
  function printDoc(d) {
    var T = DOCT[d.type], me = S.meta, pt = byId('partners', d.pid) || {name: d.pname}, L = linesOf(d.id);
    var a = d.type === 'po' ? {t: '발주자', o: me} : {t: '공급자', o: me}, b = d.type === 'po' ? {t: '수신', o: pt} : {t: '공급받는자', o: pt};
    function box(x) { var o = x.o; return '<table class="pt"><tr><th rowspan="4" class="v">' + x.t + '</th><th>등록번호</th><td colspan="3">' + esc(o.brn || '') + '</td></tr><tr><th>상호</th><td>' + esc(o.name || '') + '</td><th>대표</th><td>' + esc(o.ceo || '') + '</td></tr><tr><th>주소</th><td colspan="3">' + esc(o.addr || '') + '</td></tr><tr><th>업태</th><td>' + esc(o.biz || '') + '</td><th>종목</th><td>' + esc(o.item || '') + '</td></tr></table>'; }
    var rows = L.map(function (l, i) { return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(l.name) + '</td><td>' + esc(l.spec) + '</td><td class="n">' + won(l.qty) + '</td><td class="n">' + won(l.price) + '</td><td class="n">' + won(l.sup) + '</td><td class="n">' + won(l.tax) + '</td></tr>'; }).join('');
    for (var i = L.length; i < 12; i++) rows += '<tr><td class="c">&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(T.nm + '_' + d.pname + '_' + d.no) + '</title><style>@page{size:A4;margin:14mm}body{font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#111;font-size:12px;margin:0}h1{text-align:center;font-size:26px;letter-spacing:6px;margin:0 0 14px}.meta{display:flex;justify-content:space-between;margin-bottom:8px}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #333;padding:5px 6px}th{background:#f1f3f6;font-weight:700;white-space:nowrap}.v{width:22px;writing-mode:vertical-rl;letter-spacing:4px}.pt td{width:30%}.sum{margin:10px 0;border:2px solid #111;padding:9px 12px;font-size:15px;display:flex;justify-content:space-between}.items th{font-size:11.5px}.c{text-align:center;width:28px}.n{text-align:right}.tot td{font-weight:700;background:#fafafa}.memo{margin-top:10px;border:1px solid #333;padding:8px;min-height:40px;white-space:pre-wrap}.foot{margin-top:8px;color:#555;font-size:11px}</style></head><body>'
      + '<h1>' + T.title + '</h1><div class="meta"><span>' + (d.type === 'quote' ? '견적번호' : d.type === 'po' ? '발주번호' : '번호') + ': ' + esc(d.no) + '</span><span>' + (d.type === 'quote' ? '견적일' : d.type === 'po' ? '발주일' : '거래일') + ': ' + dot(d.date) + '</span></div>'
      + '<div class="two">' + box(b) + box(a) + '</div>'
      + '<div class="sum"><span>' + esc(T.say) + '</span><b>합계금액: 일금 ' + hangul(d.total) + '원정 (₩' + won(d.total) + ')</b></div>'
      + '<table class="items"><thead><tr><th>No</th><th>품명</th><th>규격</th><th>수량</th><th>단가</th><th>공급가액</th><th>세액</th></tr></thead><tbody>' + rows + '<tr class="tot"><td colspan="5" class="c">합 계 (부가세 ' + esc(ENC.docs.vat[d.vat]) + ')</td><td class="n">' + won(d.sup) + '</td><td class="n">' + won(d.tax) + '</td></tr></tbody></table>'
      + '<div class="memo">' + esc(d.memo || '') + (me.bank && d.type !== 'po' ? (d.memo ? '\n' : '') + '입금 계좌: ' + esc(me.bank) : '') + '</div>'
      + (d.type === 'quote' ? '<p class="foot">견적 유효기간: 견적일로부터 30일</p>' : '') + '<p class="foot">도구박스 장부(dogubox.kr/ledger/)로 작성</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
    var dd = f.contentWindow.document; dd.open(); dd.write(html); dd.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 3000); }, 250);
  }

  // ---------- 엑셀 내보내기 ----------
  function exportXlsx() {
    toast('엑셀 파일을 만드는 중…');
    load('xlsx').then(function () {
      var X = window.XLSX, wb = X.utils.book_new(), B = balances();
      var sum = [['거래처', '받을 돈', '줄 돈', '연체액']];
      S.partners.filter(live).forEach(function (p) { var b = B[p.id] || {}; sum.push([p.name, Math.round(b.ar || 0), Math.round(b.ap || 0), Math.round(b.over || 0)]); });
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(sum), '잔액 요약');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([TABS.info.h].concat(infoRows())), '정보');
      ['partners', 'products', 'docs', 'lines', 'pays', 'adj'].forEach(function (t) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([TABS[t].h].concat(S[t].map(function (r) { return toRow(t, r); }))), TABS[t].t); });
      var stk = [['품명', '규격', '단위', '현재고', '안전재고', '매입단가', '재고금액']];
      S.products.filter(live).forEach(function (p) { var s = stockOf(p.id); stk.push([p.name, p.spec, p.unit, s, num(p.safe), num(p.cost), Math.round(Math.max(0, s) * num(p.cost))]); });
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(stk), '재고 현황');
      X.writeFile(wb, '도구박스장부_' + (S.meta.name || '내회사').replace(/[\\/:*?"<>|\s]/g, '') + '_' + today().replace(/-/g, '') + '.xlsx');
      toast('엑셀 파일을 저장했습니다.');
    }).catch(function () { toast('엑셀 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }

  // ---------- 예시 데이터 (체험 모드) ----------
  function sample() {
    var t = today(), c1 = {id: uid('C'), kind: 'sale', name: '한빛상사', brn: '', ceo: '김한빛', contact: '', tel: '02-123-4567', email: '', addr: '서울특별시 중구 세종대로 110', term: 30, memo: '', st: '', at: t},
      c2 = {id: uid('C'), kind: 'sale', name: '바다식품', brn: '', ceo: '이바다', contact: '', tel: '051-222-3333', email: '', addr: '부산광역시 중구 중앙대로 100', term: 15, memo: '', st: '', at: t},
      c3 = {id: uid('C'), kind: 'buy', name: '대한포장', brn: '', ceo: '박대한', contact: '', tel: '031-777-8888', email: '', addr: '경기도 성남시 분당구 판교역로 1', term: 30, memo: '', st: '', at: t};
    var i1 = {id: uid('I'), name: '종이박스 대', spec: '600x400x400', unit: '개', price: 2200, cost: 1300, open: 120, safe: 50, code: 'BX-L', memo: '', st: ''},
      i2 = {id: uid('I'), name: '완충 에어캡', spec: '1m x 50m', unit: '롤', price: 18000, cost: 11000, open: 8, safe: 10, code: 'AC-50', memo: '', st: ''};
    S.partners.push(c1, c2, c3); S.products.push(i1, i2);
    function mk(type, p, date, items, st) {
      var d = {id: uid('D'), type: type, no: nextNo(type, date), date: date, pid: p.id, pname: p.name, vat: 'ex', src: '', st: st || '', memo: '', due: type === 'stmt' ? addDays(date, p.term) : ''};
      var s1 = 0, s2 = 0; items.forEach(function (x, i) { var c = calcLine(x[1], x[2], 'ex'); s1 += c.sup; s2 += c.tax; S.lines.push({did: d.id, n: i + 1, prod: x[0].id, name: x[0].name, spec: x[0].spec, qty: x[1], price: x[2], sup: c.sup, tax: c.tax}); });
      d.sup = s1; d.tax = s2; d.total = s1 + s2; S.docs.push(d); touch('docs', d); touch('lines', d.id); return d;
    }
    mk('rcpt', c3, addDays(t, -40), [[i1, 100, 1300], [i2, 10, 11000]]);
    var s1 = mk('stmt', c1, addDays(t, -45), [[i1, 50, 2200]]);
    mk('stmt', c2, addDays(t, -6), [[i2, 6, 18000], [i1, 30, 2200]]);
    mk('quote', c1, addDays(t, -1), [[i1, 200, 2100], [i2, 5, 17500]]);
    mk('po', c3, t, [[i2, 20, 11000]]);
    var y = {id: uid('Y'), kind: 'in', pid: c1.id, pname: c1.name, amt: 60000, date: addDays(t, -10), method: '계좌이체', did: s1.id, memo: '일부 입금', st: ''};
    S.pays.push(y);
    if (!S.meta.name) { S.meta.name = '도구상회 (예시)'; S.meta.ceo = '홍길동'; S.meta.addr = '서울특별시 종로구 세종대로 175'; S.meta.biz = '도소매'; S.meta.item = '포장자재'; }
    [c1, c2, c3].forEach(function (x) { touch('partners', x); }); [i1, i2].forEach(function (x) { touch('products', x); }); touch('pays', y); touch('info');
    commit(); toast('예시 데이터를 넣었습니다. 마음껏 눌러 보세요.');
  }

  // ---------- 시작 화면 ----------
  function startScreen(msg) {
    mode = null; S = empty();
    var hasDemo = !!lsGet(DEMO_KEY);
    root.innerHTML = '<div class="lg-start">' + (msg ? '<p class="lg-alert">' + msg + '</p>' : '')
      + '<div class="lg-pick"><button type="button" class="lg-big pri" data-act="g-start"><b>구글 드라이브에 장부 만들기·열기</b><span>내 구글 시트에 저장 · 어느 기기에서나 · 무료 · 추천</span></button>'
      + '<button type="button" class="lg-big" data-act="demo"><b>' + (hasDemo ? '체험 장부 이어서 하기' : '로그인 없이 체험하기') + '</b><span>이 브라우저에만 저장 · 나중에 구글 시트로 옮길 수 있음</span></button></div>'
      + '<ul class="lg-why"><li><b>내 데이터는 내 드라이브에</b> 도구박스 서버에는 장부 내용이 저장되지 않습니다.</li><li><b>쉬운 말</b> 받을 돈·줄 돈·재고를 한 화면에.</li><li><b>견적서 → 거래명세서 한 번에</b> 받을 돈과 재고가 자동으로 맞춰집니다.</li><li><b>언제든 엑셀로</b> 시트 그대로 열고, 엑셀 파일로도 받습니다.</li></ul>'
      + '<div id="lg-modal" class="lg-modal" hidden></div><div id="lg-toast" class="lg-toast" role="status" aria-live="polite"></div></div>';
  }
  function sheetPicker() {
    root.querySelector('.lg-pick').innerHTML = '<p class="lg-mute">구글 계정 확인 중… 처음이면 구글 창에서 "허용"을 눌러 주세요.</p>';
    getToken().then(function () { return listSheets(); }).then(function (files) {
      var last = lsGet(LAST_KEY);
      root.querySelector('.lg-pick').innerHTML = '<div class="lg-card wide"><h3>내 장부</h3>' + (files.length ? '<div class="lg-list">' + files.map(function (f) { return '<button type="button" class="lg-row" data-act="g-open" data-id="' + esc(f.id) + '" data-name="' + esc(f.name) + '"><span class="m"><b>' + esc(f.name.replace(/^도구박스 장부 - /, '')) + '</b><small>마지막 수정 ' + esc(String(f.modifiedTime || '').slice(0, 10)) + (f.id === last ? ' · 최근에 연 장부' : '') + '</small></span><span class="r">열기 →</span></button>'; }).join('') + '</div>' : '<p class="lg-mute">아직 만든 장부가 없습니다.</p>')
        + '<form id="lg-nf" class="lg-form"><label class="wide2"><span>새 장부 만들기 — 회사 이름</span><input name="co" maxlength="60" placeholder="예: 도구상회" required></label><div class="lg-fa"><button class="lg-btn pri" type="submit">새 장부 만들기</button></div></form></div>';
      $('#lg-nf').onsubmit = function (e) {
        e.preventDefault(); var co = this.co.value.trim(); if (!co) return; var b = this.querySelector('button'); b.disabled = true; b.textContent = '드라이브에 만드는 중…';
        S = empty(); S.meta.name = co;
        createSheet(co).then(function (r) { hashId(r.id).then(function (h) { ev('create', h); }); openSheet(r.id, r.name, true); })
          .catch(function (e) { b.disabled = false; b.textContent = '새 장부 만들기'; toast(gErr(e), true); });
      };
    }).catch(function (e) { startScreen(gErr(e)); });
  }
  function gErr(e) {
    var m = (e && e.message) || '';
    if (/DENIED|popup|access_denied/.test(m)) return '구글 허용이 취소됐습니다. 다시 누르면 허용 창이 열립니다. 팝업이 막혔다면 주소창 오른쪽에서 팝업을 허용해 주세요.';
    if (/LOAD_/.test(m)) return '구글 로그인 도구를 불러오지 못했습니다. 인터넷 연결이나 광고 차단 프로그램을 확인하세요.';
    if (e && e.code === 403) return '구글이 요청을 거절했습니다(권한·사용량). 잠시 뒤 다시 시도하세요.';
    if (e && e.code === 404) return '시트를 찾을 수 없습니다. 드라이브 휴지통에 있는지 확인하세요.';
    if (m === 'SCHEMA') return '이 시트는 ' + (e.detail || '제목 줄') + '이 바뀌어 열 수 없습니다. 1행 제목을 원래대로 돌려 주세요.';
    return '구글 드라이브와 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.';
  }
  function openSheet(id, name, fresh) {
    root.querySelector('.lg-pick') && (root.querySelector('.lg-pick').innerHTML = '<p class="lg-mute">장부를 불러오는 중…</p>');
    var cached = null; try { cached = JSON.parse(lsGet(CACHE_PRE + id) || 'null'); } catch (e) {}
    (fresh ? Promise.resolve({data: S, title: name}) : loadSheet(id)).then(function (r) {
      S = r.data; sheetId = id; sheetName = r.title || name; mode = 'sheet';
      dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, lines: {}, info: false};
      // 저장 못 하고 닫았던 변경이 있으면 다시 적용
      if (cached && cached.dirty) {
        var cd = cached.data || {}, n = 0;
        RECS.forEach(function (t) { Object.keys(cached.dirty[t] || {}).forEach(function (rid) { var src = (cd[t] || []).filter(function (x) { return x.id === rid; })[0]; if (!src) return; var cur = byId(t, rid); if (cur) Object.assign(cur, src); else S[t].push(src); dirty[t][rid] = 1; n++; }); });
        Object.keys(cached.dirty.lines || {}).forEach(function (did) { S.lines = S.lines.filter(function (l) { return l.did !== did; }).concat((cd.lines || []).filter(function (l) { return l.did === did; })); dirty.lines[did] = 1; n++; });
        if (cached.dirty.info && cd.meta) { S.meta = cd.meta; dirty.info = true; n++; }
        if (n) setTimeout(function () { toast('저장되지 않았던 변경 ' + n + '건을 다시 저장합니다.'); }, 300);
      }
      lsSet(LAST_KEY, id); shell(); view = NAV.some(function (x) { return '#' + x[0] === location.hash; }) ? location.hash.slice(1) : 'home';
      setSave('saved'); render(); cacheSave(); if (pendingCount()) schedule();
      hashId(id).then(function (h) { evOnce('open', h); });
      if (fresh) toast('내 구글 드라이브 "' + FOLDER + '" 폴더에 장부를 만들었습니다.');
    }).catch(function (e) { if (e && e.code === 401) { tok = null; } startScreen(gErr(e)); });
  }
  function openDemo() {
    mode = 'demo'; S = empty();
    try { var d = JSON.parse(lsGet(DEMO_KEY) || 'null'); if (d) { S.meta = Object.assign(S.meta, d.meta || {}); ['partners', 'products', 'docs', 'lines', 'pays', 'adj'].forEach(function (t) { S[t] = d[t] || []; }); } } catch (e) {}
    var did = lsGet('dgb-ledger-demo-id'); if (!did) { did = uid('demo'); lsSet('dgb-ledger-demo-id', did); } evOnce('demo', did);
    shell(); view = NAV.some(function (x) { return '#' + x[0] === location.hash; }) ? location.hash.slice(1) : 'home'; demoSave(); render();
  }
  function migrate() {
    var data = snapshot(), co = S.meta.name || '내 회사';
    toast('구글 계정 확인 중…');
    getToken().then(function () { return createSheet(co); }).then(function (r) {
      mode = 'sheet'; sheetId = r.id; sheetName = r.name;
      S.meta = data.meta; ['partners', 'products', 'docs', 'lines', 'pays', 'adj'].forEach(function (t) { S[t] = data[t]; });
      RECS.forEach(function (t) { S[t].forEach(function (x) { touch(t, x); }); });
      S.docs.forEach(function (d) { touch('lines', d.id); }); touch('info');
      lsSet(LAST_KEY, r.id); shell(); render(); cacheSave();
      return flush().then(function () {
        if (pendingCount()) { toast('일부를 아직 저장하지 못했습니다. 체험 데이터는 그대로 남겨 둡니다.', true); return; }
        lsDel(DEMO_KEY); hashId(r.id).then(function (h) { ev('migrate', h); }); toast('구글 시트로 옮겼습니다. 이제 어느 기기에서나 열 수 있습니다.');
      });
    }).catch(function (e) { toast(gErr(e), true); });
  }

  // ---------- 클릭 처리 ----------
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (b.tagName === 'INPUT') return;
    switch (a) {
      case 'g-start': sheetPicker(); break;
      case 'g-open': openSheet(id, b.getAttribute('data-name')); break;
      case 'demo': openDemo(); break;
      case 'close': closeModal(); break;
      case 'sample': sample(); break;
      case 'settings-co': go('settings'); break;
      case 'partner-new': partnerForm(); break;
      case 'partner-edit': partnerForm(byId('partners', id)); break;
      case 'partner-del': var p = byId('partners', id); if (confirm('"' + p.name + '"을(를) 목록에서 숨길까요? 지난 거래 기록은 그대로 남습니다.')) { p.st = 'void'; touch('partners', p); closeModal(); commit(); toast('거래처를 숨겼습니다.', false, function () { p.st = ''; touch('partners', p); commit(); }); } break;
      case 'item-new': itemForm(); break;
      case 'item-edit': itemForm(byId('products', id)); break;
      case 'item-del': var it = byId('products', id); if (confirm('"' + it.name + '"을(를) 목록에서 숨길까요? 지난 거래 기록은 그대로 남습니다.')) { it.st = 'void'; touch('products', it); closeModal(); commit(); toast('품목을 숨겼습니다.', false, function () { it.st = ''; touch('products', it); commit(); }); } break;
      case 'adj': adjForm(id); break;
      case 'doc-new': docForm(b.getAttribute('data-type')); break;
      case 'doc-open': docView(id); break;
      case 'doc-edit': docForm(byId('docs', id).type, byId('docs', id)); break;
      case 'copy': docForm(byId('docs', id).type, null, byId('docs', id), true); break;
      case 'convert': convertDoc(byId('docs', id)); break;
      case 'print': printDoc(byId('docs', id)); break;
      case 'void': var vd = byId('docs', id); if (confirm(DOCT[vd.type].nm + ' ' + vd.no + '을(를) 취소할까요? 기록은 "취소"로 남고 합계·재고에서 빠집니다.')) { vd.st = 'void'; touch('docs', vd); closeModal(); commit(); toast('취소했습니다.', false, function () { vd.st = ''; touch('docs', vd); commit(); }); } break;
      case 'unvoid': var ud = byId('docs', id); ud.st = ''; touch('docs', ud); commit(); docView(id); toast('취소를 되돌렸습니다.'); break;
      case 'pay-new': payForm({kind: b.getAttribute('data-kind'), pid: b.getAttribute('data-pid'), did: b.getAttribute('data-did'), amt: b.getAttribute('data-amt')}); break;
      case 'pay-edit': payForm({id: id}); break;
      case 'pay-void': var py = byId('pays', id); py.st = 'void'; touch('pays', py); closeModal(); commit(); toast('기록을 취소했습니다.', false, function () { py.st = ''; touch('pays', py); commit(); }); break;
      case 'pay-unvoid': var pu = byId('pays', id); pu.st = ''; touch('pays', pu); closeModal(); commit(); toast('취소를 되돌렸습니다.'); break;
      case 'paste': pasteForm(b.getAttribute('data-tab')); break;
      case 'filter': filter[b.getAttribute('data-side')] = b.getAttribute('data-v'); render(); break;
      case 'line-add': $('#lg-lb').insertAdjacentHTML('beforeend', lineRow({})); $('#lg-lb tr:last-child .l-name').focus(); break;
      case 'line-del': var tb = $('#lg-lb'); b.closest('tr').remove(); if (!tb.rows.length) tb.insertAdjacentHTML('beforeend', lineRow({})); $('#lg-df').dispatchEvent(new Event('input', {bubbles: true})); break;
      case 'xlsx': exportXlsx(); break;
      case 'switch': if (pendingCount()) { toast('저장이 끝난 뒤 다시 눌러 주세요.', true); break; } startScreen(); sheetPicker(); break;
      case 'migrate': migrate(); break;
      case 'demo-reset': if (confirm('체험 데이터를 모두 지울까요? 되돌릴 수 없습니다.')) { lsDel(DEMO_KEY); openDemo(); toast('체험 데이터를 지웠습니다.'); } break;
      case 'reauth': tok = null; getToken().then(function () { flush(); }).catch(function (x) { toast(gErr(x), true); }); break;
      case 'retry': fails = 0; flush(); break;
    }
  });
  root.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-act') === 'q') { filter.q = e.target.value; var pos = e.target.selectionStart; render(); var n = $('.lg-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }
    if (e.target.form && e.target.form.id === 'lg-co-form' && e.target.name === 'brn') { var v = brnFmt(e.target.value); if (v !== e.target.value) e.target.value = v; }
  });
  root.addEventListener('submit', function (e) {
    if (e.target.id !== 'lg-co-form') return; e.preventDefault();
    var v = formVals(e.target); if (!v.name) return toast('상호를 입력하세요.', true);
    if (v.brn && !brnOk(v.brn)) return toast('사업자등록번호가 맞지 않습니다. 숫자 10자리를 확인하세요.', true);
    INFO.forEach(function (p) { if (p[0] !== 'schema' && v[p[0]] != null) S.meta[p[0]] = v[p[0]]; }); touch('info'); commit(); toast('회사 정보를 저장했습니다.');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#lg-modal').hidden) closeModal(); });
  root.addEventListener('mousedown', function (e) { if (e.target.id === 'lg-modal') closeModal(); });
  window.addEventListener('focus', function () { if (mode === 'sheet' && pendingCount() && saveState !== 'auth') flush(); });

  // 시험용 훅 (화면 동작에는 영향 없음)
  window.__dgbLedger = {state: function () { return S; }, balances: balances, stockOf: stockOf, calcLine: calcLine, parsePaste: parsePaste, pending: pendingCount, mode: function () { return mode; }, save: function () { return saveState; }, flush: flush};
  function topOffset() { var h = document.querySelector('.yh-top'); var pos = h && getComputedStyle(h).position; root.style.setProperty('--lg-top', (h && (pos === 'sticky' || pos === 'fixed') ? h.offsetHeight : 0) + 'px'); }
  topOffset(); window.addEventListener('resize', topOffset);
  startScreen();
})();
