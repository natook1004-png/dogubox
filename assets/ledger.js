/* 도구박스 장부 (브라우저 전용 웹 ERP)
 * 저장 위치: ① 사용자 본인 구글 시트(권한 drive.file: 이 앱이 만든 파일만) ② 체험 모드는 이 브라우저(localStorage)
 * 도구박스 서버로는 장부 내용을 보내지 않는다. 서버에는 익명 사용 횟수(/api/ev)만 보낸다.
 * 2026-11-05 Claude */
(function () {
  'use strict';
  var root = document.getElementById('lg'); if (!root) return;
  var GCID = '484974459105-rpu35njh0prfbsb8i86ppulhem5e0ie1.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var CSCOPE = 'https://www.googleapis.com/auth/contacts.readonly', CONTACTS_API = false; // 구글 계정에서 주소록 바로 읽기: 구글 클라우드(People API·동의 화면)·개인정보처리방침 준비 뒤 true
  var SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets', DRIVE = 'https://www.googleapis.com/drive/v3/files';
  var CDN = {gis: 'https://accounts.google.com/gsi/client', xlsx: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'};
  var DEMO_KEY = 'dgb-ledger-demo-v1', CACHE_PRE = 'dgb-ledger-cache:', LAST_KEY = 'dgb-ledger-last', FOLDER = '도구박스 장부', SCHEMA = '1';
  var SEAL_KEY = 'dgb-ledger-seal', SEAL_SKIP_KEY = 'dgb-ledger-seal-skip', SEAL_FN = '도구박스장부_날인.png', XCOL_MAX = 3, XROW_MAX = 6;

  // ---------- 시트 구조 (사람이 시트를 열어도 읽히게 한국어 제목·값) ----------
  var TABS = {
    info: {t: '정보', h: ['항목', '값']},
    partners: {t: '거래처', h: ['ID', '구분', '상호', '사업자번호', '대표자', '담당자', '전화', '이메일', '주소', '결제기한(일)', '메모', '상태', '등록일', '업태', '종목'],
      f: ['id', 'kind', 'name', 'brn', 'ceo', 'contact', 'tel', 'email', 'addr', 'term', 'memo', 'st', 'at', 'biz', 'item']},
    products: {t: '품목', h: ['ID', '품목코드', '품명', '규격', '단위', '매입단가', '판매단가', '기초재고', '안전재고', '메모', '상태', '등록일'],
      f: ['id', 'code', 'name', 'spec', 'unit', 'cost', 'price', 'open', 'safe', 'memo', 'st', 'at']},
    docs: {t: '전표', h: ['ID', '종류', '번호', '날짜', '거래처ID', '거래처', '부가세', '공급가액', '세액', '합계', '원전표ID', '상태', '결제기한', '메모', '제목', '부제목', '작성자', '작성자번호', '받는분', '받는분번호', '추가칸', '추가항목', '칸순서', '반품', '반품원전표ID', '반품사유', '택배사', '송장번호', '보낸링크', '사진', '요청링크', '받는곳등록번호', '받는곳대표', '받는곳주소', '받는곳업태', '받는곳종목'],
      f: ['id', 'type', 'no', 'date', 'pid', 'pname', 'vat', 'sup', 'tax', 'total', 'src', 'st', 'due', 'memo', 'title', 'sub', 'wname', 'wtel', 'rname', 'rtel', 'xcols', 'xrows', 'xorder', 'ret', 'rsrc', 'rwhy', 'ship', 'track', 'share', 'pics', 'req', 'pbrn', 'pceo', 'paddr', 'pbiz', 'pitem']},
    lines: {t: '전표품목', h: ['전표ID', '순번', '품목ID', '품명', '규격', '수량', '단가', '공급가액', '세액', '비고', '추가값', '사진', '사진높이'],
      f: ['did', 'n', 'prod', 'name', 'spec', 'qty', 'price', 'sup', 'tax', 'note', 'xvals', 'pic', 'pich']},
    pays: {t: '수금지급', h: ['ID', '날짜', '구분', '거래처ID', '거래처', '금액', '방법', '전표ID', '메모', '상태', '보낸링크'],
      f: ['id', 'date', 'kind', 'pid', 'pname', 'amt', 'method', 'did', 'memo', 'st', 'share']},
    adj: {t: '재고조정', h: ['ID', '날짜', '품목ID', '품명', '수량', '사유', '상태'], f: ['id', 'date', 'prod', 'pname', 'qty', 'reason', 'st']},
    cal: {t: '일정', h: ['ID', '날짜', '구분', '내용', '금액', '완료', '메모', '상태', '거래처ID', '거래처', '보낸링크'], f: ['id', 'date', 'kind', 'title', 'amt', 'done', 'memo', 'st', 'pid', 'pname', 'share']},
    psheets: {t: '사진대지', h: ['ID', '날짜', '거래처ID', '거래처', '현장', '사진수', '쪽수', '파일', '메모', '상태', '현장ID'], f: ['id', 'date', 'pid', 'pname', 'site', 'pcnt', 'pages', 'kind', 'memo', 'st', 'sid']},
    hist: {t: '단가이력', h: ['ID', '품목ID', '품명', '규격', '단위', '구분', '단가', '이전단가', '결정일', '출처', '메모'], f: ['id', 'prod', 'name', 'spec', 'unit', 'side', 'price', 'prev', 'date', 'src', 'memo']},
    staff: {t: '직원', h: ['ID', '성명', '연락처', '직종', '계약종류', '시작일', '종료일', '임금형태', '임금', '근무장소', '서명일', '계약링크ID', '메모', '상태', '현장ID'], f: ['id', 'name', 'tel', 'job', 'ctype', 'start', 'end', 'paytype', 'pay', 'place', 'signed', 'cid', 'memo', 'st', 'sid']},
    sites: {t: '현장', h: ['ID', '현장명', '발주처ID', '발주처', '주소', '착공일', '준공일', '현장담당', '진행', '메모', '등록일', '상태'], f: ['id', 'name', 'pid', 'pname', 'addr', 'start', 'end', 'mgr', 'state', 'memo', 'at', 'st']},
    daily: {t: '출력일보', h: ['ID', '날짜', '현장ID', '현장', '성명', '직종', '출근', '퇴근', '공수', '특이사항', '링크ID', '승인일', '상태'], f: ['id', 'date', 'sid', 'sname', 'name', 'job', 'tin', 'tout', 'gong', 'note', 'src', 'okat', 'st']},
    appr: {t: '품의서', h: ['ID', '번호', '날짜', '현장ID', '현장', '제목', '내용', '금액', '결재', '작성자', '메모', '상태', '사진'], f: ['id', 'no', 'date', 'sid', 'sname', 'title', 'body', 'amt', 'state', 'by', 'memo', 'st', 'pics']},
    classes: {t: '강좌', h: ['ID', '강좌명', '요일', '시간', '강사', '월수강료', '정원', '메모', '상태'], f: ['id', 'name', 'days', 'time', 'teacher', 'fee', 'cap', 'memo', 'st']},
    students: {t: '수강생', h: ['ID', '이름', '연락처', '보호자', '보호자연락처', '학교·소속', '강좌ID', '등록일', '수강상태', '메모', '상태'], f: ['id', 'name', 'tel', 'gname', 'gtel', 'org', 'cids', 'start', 'state', 'memo', 'st']},
    attn: {t: '출석', h: ['ID', '날짜', '강좌ID', '수강생ID', '이름', '출결', '메모', '상태'], f: ['id', 'date', 'cid', 'sid', 'sname', 'mark', 'memo', 'st']},
    fees: {t: '수강료', h: ['ID', '수강생ID', '이름', '대상월', '금액', '납부일', '방법', '메모', '상태'], f: ['id', 'sid', 'sname', 'mon', 'amt', 'paid', 'method', 'memo', 'st']},
    slog: {t: '상담기록', h: ['ID', '날짜', '수강생ID', '이름', '구분', '내용', '상태'], f: ['id', 'date', 'sid', 'sname', 'kind', 'text', 'st']},
    ex: {t: '비용·영수증', h: ['ID', '날짜', '구분', '증빙', '항목', '거래처', '공급가액', '세액', '매입세액공제', '메모', '상태'], f: ['id', 'date', 'side', 'kind', 'cat', 'pname', 'sup', 'tax', 'ded', 'memo', 'st']}
  };
  var ORDER = ['info', 'partners', 'products', 'docs', 'lines', 'pays', 'adj', 'cal', 'ex', 'hist', 'staff', 'classes', 'students', 'attn', 'fees', 'slog', 'psheets', 'sites', 'appr', 'daily'];
  var RECS = ['partners', 'products', 'docs', 'pays', 'adj', 'cal', 'ex', 'hist', 'staff', 'classes', 'students', 'attn', 'fees', 'slog', 'psheets', 'sites', 'appr', 'daily'];
  var DATA = ['partners', 'products', 'docs', 'lines', 'pays', 'adj', 'cal', 'ex', 'hist', 'staff', 'classes', 'students', 'attn', 'fees', 'slog', 'psheets', 'sites', 'appr', 'daily'];
  var NUMF = {term: 1, cost: 1, price: 1, open: 1, safe: 1, sup: 1, tax: 1, total: 1, n: 1, qty: 1, amt: 1, prev: 1, pay: 1, fee: 1, cap: 1, pcnt: 1, pages: 1, pich: 1};
  var ST = {'': '정상', void: '취소', done: '전환완료'};
  var ENC = {
    partners: {kind: {sale: '매출처', buy: '매입처', both: '매출·매입'}, st: ST},
    products: {st: ST},
    docs: {type: {quote: '견적', stmt: '거래명세서', po: '발주', rcpt: '입고', rfq: '견적요청'}, vat: {ex: '별도', 'in': '포함', none: '면세'}, st: ST, ret: {y: '반품'}},
    pays: {kind: {'in': '수금', out: '지급'}, st: ST},
    adj: {st: ST},
    cal: {kind: {sale: '매출', buy: '매입', etc: '기타'}, done: {y: '완료'}, st: ST},
    hist: {side: {buy: '매입', sale: '판매'}},
    staff: {ctype: {reg: '정규직', fix: '계약직', day: '일용직', part: '단시간'}},
    sites: {state: {plan: '예정', run: '진행', done: '완료'}, st: ST},
    appr: {state: {draft: '작성', ok: '승인', no: '반려'}, st: ST},
    ex: {side: {sale: '매출', buy: '비용'}, kind: {tax: '세금계산서', card: '카드', cash: '현금영수증', none: '증빙없음'}, ded: {y: '공제', n: '불공제'}, st: ST}
  };
  var DEC = {};
  Object.keys(ENC).forEach(function (t) { DEC[t] = {}; Object.keys(ENC[t]).forEach(function (k) { var m = {}; Object.keys(ENC[t][k]).forEach(function (c) { m[ENC[t][k][c]] = c; }); DEC[t][k] = m; }); });
  var INFO = [['name', '회사명'], ['brn', '사업자번호'], ['ceo', '대표자'], ['addr', '주소'], ['biz', '업태'], ['item', '종목'], ['tel', '전화'], ['email', '이메일'], ['bank', '입금계좌'], ['schema', '형식버전'], ['seal', '날인파일ID'], ['xcols', '기본추가칸'], ['sealoff', '날인끄기'], ['xorder', '기본칸순서'], ['blankmark', '빈칸노랑표시']];
  var DOCT = {
    quote: {nm: '견적서', short: '견적', side: 'sale', pre: 'Q', title: '견   적   서', say: '아래와 같이 견적합니다.'},
    stmt: {nm: '거래명세서', short: '명세서', side: 'sale', pre: 'S', title: '거 래 명 세 서', say: '아래와 같이 공급(거래)합니다.'},
    po: {nm: '발주서', short: '발주', side: 'buy', pre: 'P', title: '발   주   서', say: '아래와 같이 발주합니다.'},
    rcpt: {nm: '입고', short: '입고', side: 'buy', pre: 'R', title: '입 고 확 인 서', say: '아래와 같이 입고되었습니다.'},
    rfq: {nm: '견적요청서', short: '견적요청', side: 'buy', pre: 'K', title: '견 적 요 청 서', say: '아래 품목의 견적을 요청합니다.'}
  };

  // ---------- 공통 도구 ----------
  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; v = String(v == null ? '' : v).replace(/[^\d.\-]/g, ''); var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function won(n) { return (Math.round(num(n)) || 0).toLocaleString('ko-KR'); }   // -0 → 0
  function totLabel(v) { return v === 'none' ? '합계 · 면세' : '합계 · 부가세 포함'; }
  function man(n) { n = Math.round(num(n)); var a = Math.abs(n); if (a >= 100000000) return (n / 100000000).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억'; if (a >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만'; return n.toLocaleString('ko-KR'); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00'); if (isNaN(d)) return ''; d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dot(s) { return s ? esc(String(s).replace(/-/g, '.')) : ''; } // 날짜도 화면·인쇄에 넣기 전에 이스케이프(시트에서 읽은 값)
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
  var loading = {}, SRI = {'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js': 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H', 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js': 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3', 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js': 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e', 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js': 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F', 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js': 'sha384-OTofQ0MEeiSgh62havBcemCIK0gqj809wX6UA0uPISNMRnR6NZyCdGzX3SbLrgwL'}; // 외부 스크립트 무결성(SRI) — 파일이 바뀌면 실행하지 않음
  function load(k) {
    if (!loading[k]) loading[k] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = CDN[k]; if (SRI[CDN[k]]) { s.integrity = SRI[CDN[k]]; s.crossOrigin = 'anonymous'; } s.async = true; s.onload = res; s.onerror = function () { loading[k] = null; rej(new Error('LOAD_' + k)); }; document.head.appendChild(s); });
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
  function empty() { return {meta: {name: '', brn: '', ceo: '', addr: '', biz: '', item: '', tel: '', email: '', bank: '', schema: SCHEMA}, partners: [], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: [], hist: [], staff: [], classes: [], students: [], attn: [], fees: [], slog: [], psheets: [], sites: [], appr: [], daily: []}; }
  var S = empty();
  var mode = null;          // 'sheet' | 'demo' | null
  var sheetId = '', sheetName = '';
  var dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, cal: {}, ex: {}, hist: {}, staff: {}, classes: {}, students: {}, attn: {}, fees: {}, slog: {}, psheets: {}, sites: {}, appr: {}, daily: {}, lines: {}, info: false};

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
  function qtyMap(lines) {
    var m = {};
    (lines || []).forEach(function (l) { if (!l || !l.prod) return; m[l.prod] = (m[l.prod] || 0) + num(l.qty); });
    return m;
  }
  function qtyTxt(n) {
    n = num(n);
    var neg = n < -1e-9, a = Math.round(Math.abs(n) * 10000) / 10000;
    var s = Math.abs(a - Math.round(a)) < 1e-8 ? Math.round(a).toLocaleString('ko-KR') : a.toLocaleString('ko-KR', {maximumFractionDigits: 4});
    return (neg ? '−' : '') + s;
  }
  function stockName(pid, lines) {
    var p = byId('products', pid);
    if (p && p.name) return {name: p.name, unit: p.unit || ''};
    var ln = (lines || []).filter(function (l) { return l && l.prod === pid && l.name; })[0];
    return {name: ln ? ln.name : '품목', unit: ''};
  }
  // 저장·전환·수정·취소가 재고를 0 미만으로 만드는지. 품목에 연결되지 않은 줄은 재고에 넣지 않는다.
  // op: save(기존 전표를 새 줄로 교체, docId 없으면 새 전표) | void | unvoid
  function stockShortfalls(spec) {
    spec = spec || {};
    var type = spec.type, op = spec.op || 'save';
    if (type !== 'stmt' && type !== 'rcpt') return [];
    var sign = type === 'stmt' ? -1 : 1;
    var stored = spec.docId ? linesOf(spec.docId) : [];
    var oldMap = op === 'unvoid' ? {} : qtyMap(stored);
    var newMap = op === 'void' ? {} : (op === 'unvoid' ? qtyMap(stored) : qtyMap(spec.lines));
    var ids = {};
    Object.keys(oldMap).forEach(function (k) { ids[k] = 1; });
    Object.keys(newMap).forEach(function (k) { ids[k] = 1; });
    var nameLines = (spec.lines && spec.lines.length) ? spec.lines : stored;
    var afterWord = op === 'void' ? '취소 후' : op === 'unvoid' ? '되돌린 뒤' : (spec.verb === 'convert' ? '바꾼 뒤' : '저장 후');
    var out = [];
    Object.keys(ids).forEach(function (pid) {
      var oldQ = oldMap[pid] || 0, newQ = newMap[pid] || 0, delta = sign * (newQ - oldQ);
      if (!(delta < -1e-9)) return;
      var now = stockOf(pid), after = now + delta;
      if (!(after < -1e-9)) return;
      var nm = stockName(pid, nameLines), kind = 'sale', current = now - sign * oldQ, requested = newQ;
      if (op === 'void' && type === 'rcpt') { kind = 'rcpt-void'; current = now; requested = oldQ; }
      else if (op === 'unvoid' && type === 'stmt') { kind = 'stmt-unvoid'; current = now; requested = newQ; }
      else if (type === 'rcpt') kind = 'rcpt-edit';
      out.push({id: pid, name: nm.name, unit: nm.unit, kind: kind, current: current, now: now, oldQty: oldQ, requested: requested, after: after, afterWord: afterWord});
    });
    out.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); });
    return out;
  }
  // 파일로 한 번에 넣는 새 전표들. 입고는 더하고 거래명세서는 뺀 뒤의 재고가 0 미만이면 알린다.
  function stockShortfallsBatch(docs) {
    var delta = {}, req = {}, inn = {}, lines = [];
    (docs || []).forEach(function (d) {
      if (!d || (d.type !== 'stmt' && d.type !== 'rcpt')) return;
      var sign = d.type === 'stmt' ? -1 : 1, m = qtyMap(d.lines);
      (d.lines || []).forEach(function (l) { lines.push(l); });
      Object.keys(m).forEach(function (pid) {
        delta[pid] = (delta[pid] || 0) + sign * m[pid];
        if (sign < 0) req[pid] = (req[pid] || 0) + m[pid]; else inn[pid] = (inn[pid] || 0) + m[pid];
      });
    });
    var out = [];
    Object.keys(delta).forEach(function (pid) {
      if (!(delta[pid] < -1e-9)) return;
      var now = stockOf(pid), after = now + delta[pid];
      if (!(after < -1e-9)) return;
      var nm = stockName(pid, lines);
      out.push({id: pid, name: nm.name, unit: nm.unit, kind: inn[pid] ? 'batch-mix' : 'sale', current: now, now: now, oldQty: 0, requested: req[pid] != null ? req[pid] : -delta[pid], inbound: inn[pid] || 0, after: after, afterWord: '저장 후'});
    });
    out.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); });
    return out;
  }
  function stockWarnMessage(hits) {
    if (!hits || !hits.length) return '';
    var body = hits.map(function (h) {
      var u = h.unit || '', cur = qtyTxt(h.current) + u, req = qtyTxt(h.requested) + u, aft = qtyTxt(h.after) + u, now = qtyTxt(h.now) + u;
      if (h.kind === 'rcpt-void') return '· ' + h.name + ' — 현재 재고 ' + now + ', 빠지는 수량 ' + req + ' (' + h.afterWord + ' ' + aft + ')';
      if (h.kind === 'stmt-unvoid') return '· ' + h.name + ' — 현재 재고 ' + now + ', 요청 수량 ' + req + ' (' + h.afterWord + ' ' + aft + ')';
      if (h.kind === 'rcpt-edit') return '· ' + h.name + ' — 지금 재고 ' + now + ', 입고 수량 ' + qtyTxt(h.oldQty) + u + ' → ' + req + ' (' + h.afterWord + ' ' + aft + ')';
      if (h.kind === 'batch-mix') return '· ' + h.name + ' — 현재 재고 ' + cur + ', 이번 저장의 입고 ' + qtyTxt(h.inbound) + u + ', 요청 수량 ' + req + ' (' + h.afterWord + ' ' + aft + ')';
      return '· ' + h.name + ' — 현재 재고 ' + cur + (h.oldQty > 1e-9 ? ' (이 문서 반영 전)' : '') + ', 요청 수량 ' + req + ' (' + h.afterWord + ' ' + aft + ')';
    }).join('\n');
    var tail = '재고보다 먼저 내보내는 경우라면 확인을 눌러 진행하세요. 그만두려면 취소를 누르세요.';
    if (hits.every(function (h) { return h.kind === 'rcpt-void'; })) tail = '그래도 취소하려면 확인, 그만두려면 취소를 누르세요.';
    else if (hits.every(function (h) { return h.kind === 'stmt-unvoid'; })) tail = '그래도 되돌리려면 확인, 그만두려면 취소를 누르세요.';
    else if (hits.every(function (h) { return h.kind === 'rcpt-edit'; })) tail = '입고 수량을 줄여도 진행하려면 확인, 그만두려면 취소를 누르세요.';
    return '재고가 0보다 적어집니다.\n\n' + body + '\n\n' + tail;
  }
  // 이미 저장된 거래명세서·입고의 금액(또는 거래처)을 바꿀 때: 최종 합계와 미수·미지급이 어떻게 바뀌는지 보여 주고 확인받는다
  function moneyCheckMsg(rec, nt, npid) {
    if (!rec || !rec.id || (rec.type !== 'stmt' && rec.type !== 'rcpt') || rec.st === 'void') return '';
    var ot = num(rec.total), op = rec.pid; npid = npid || op; nt = Math.round(nt);
    if (ot === nt && op === npid) return '';
    var isS = rec.type === 'stmt', B = balances(), nm = isS ? '받을 돈(미수금)' : '줄 돈(미지급금)';
    function bal(id) { var b = B[id] || {}; return num(isS ? b.ar : b.ap); }
    function show(v) { return v < 0 ? won(-v) + '원 더 ' + (isS ? '받음' : '줬음') : won(v) + '원'; }
    var out = ['최종 합계: ' + won(ot) + '원 → ' + won(nt) + '원 (' + (nt - ot >= 0 ? '+' : '-') + won(Math.abs(nt - ot)) + '원)'];
    if (isS && ot > 0 && rec._rem != null) {
      var got = ot - num(rec._rem);
      if (got > 0) out.push('이 명세서에 이미 받은 돈: ' + won(got) + '원 → ' + (nt >= got ? '남은 미수 ' + won(nt - got) + '원' : won(got - nt) + '원 더 받은 상태(돌려주거나 다음 거래에서 빼기)'));
    }
    if (op === npid) out.push((byId('partners', op) || {}).name ? '"' + byId('partners', op).name + '" 전체 ' + nm + ': ' + show(bal(op)) + ' → ' + show(bal(op) - ot + nt) : nm + ': ' + show(bal(op)) + ' → ' + show(bal(op) - ot + nt));
    else {
      out.push('"' + ((byId('partners', op) || {}).name || '이전 거래처') + '" ' + nm + ': ' + show(bal(op)) + ' → ' + show(bal(op) - ot));
      out.push('"' + ((byId('partners', npid) || {}).name || '새 거래처') + '" ' + nm + ': ' + show(bal(npid)) + ' → ' + show(bal(npid) + nt));
    }
    return out.join('\n') + '\n\n이대로 저장할까요?';
  }
  function confirmStock(hits) { return !hits || !hits.length || window.confirm(stockWarnMessage(hits)); }
  // 목록에 보이는 행 중, 금액 합계에 넣을 문서. 취소·이미 전환된 원본(견적→명세서, 발주→입고)은 빼서 한 거래가 두 번 들어가지 않게 한다.
  function listMoney(list) {
    var sum = 0, converted = 0, cancelled = 0;
    (list || []).forEach(function (d) {
      if (!d || d.st === 'void') { if (d && d.st === 'void') cancelled++; return; }
      if (d.st === 'done') { converted++; return; }
      sum += num(d.total);
    });
    return {rows: (list || []).length, sum: sum, converted: converted, cancelled: cancelled};
  }
  function listMoneyLabel(list) {
    var m = listMoney(list), notes = [];
    if (m.converted) notes.push('전환된 원본 ' + m.converted + '건은 합계에서 뺐습니다');
    if (m.cancelled) notes.push('취소 ' + m.cancelled + '건은 합계에서 뺐습니다');
    return {count: m.rows + '건' + (notes.length ? ' 표시' : ''), sumText: '합계 ' + won(m.sum) + '원' + (notes.length ? ' · ' + notes.join(' · ') : ''), money: m};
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
    var credit = {}; stm.forEach(function (d) { if (num(d.total) < 0) credit[d.pid] = (credit[d.pid] || 0) - num(d.total); }); // 반품(마이너스 명세서)은 받은 돈처럼 오래된 명세서부터 갚는다
    stm.forEach(function (d) {
      var b = g(d.pid); b.sales += num(d.total);
      if (num(d.total) < 0) { d._rem = 0; return; }
      if (left[d.pid] == null) left[d.pid] = (paidIn[d.pid] || 0) + (credit[d.pid] || 0);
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
  function touch(tab, rec) { if (tab === 'products' && rec && !rec.at) rec.at = today(); if (tab === 'info') dirty.info = true; else if (tab === 'lines') dirty.lines[rec] = 1; else dirty[tab][rec.id] = 1; }
  function commit() { cacheSave(); if (mode === 'demo') { demoSave(); setSave('saved'); } else if (mode === 'sheet') schedule(); render(); }
  function strip(o) { var r = {}; Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') r[k] = o[k]; }); return r; }
  function snapshot() { var o = {meta: S.meta}; DATA.forEach(function (t) { o[t] = S[t].map(strip); }); return o; }
  function demoSave() { if (!lsSet(DEMO_KEY, JSON.stringify(snapshot()))) toast('브라우저 저장 공간이 부족합니다. 구글 시트로 옮겨 주세요.', true); }
  function cacheSave() { if (mode !== 'sheet' || !sheetId) return; lsSet(CACHE_PRE + sheetId, JSON.stringify({at: Date.now(), name: sheetName, data: snapshot(), dirty: dirty})); }
  function pendingCount() { var n = dirty.info ? 1 : 0; Object.keys(dirty).forEach(function (t) { if (t !== 'info') n += Object.keys(dirty[t]).length; }); return n; }

  // ---------- 구글 로그인·API ----------
  var tok = null, tokExp = 0, tc = null, tokWait = null;
  // 새로고침해도 다시 로그인하지 않도록: 구글 접근 토큰을 이 탭(sessionStorage)에만 만료 시각과 함께 보관. 탭을 닫으면 지워짐, 권한은 drive.file(이 앱이 만든 시트만)
  var TOK_KEY = 'dgb-ledger-tok', MODE_KEY = 'dgb-ledger-mode', stale = false;
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  function tokSave() { if (tok) ssSet(TOK_KEY, JSON.stringify({t: tok, e: tokExp})); else ssDel(TOK_KEY); }
  (function () { try { var o = JSON.parse(ssGet(TOK_KEY) || 'null'); if (o && o.t && o.e > Date.now() + 120000) { tok = o.t; tokExp = o.e; } else ssDel(TOK_KEY); } catch (e) { ssDel(TOK_KEY); } })();
  function getToken() {
    if (tok && Date.now() < tokExp - 60000) return Promise.resolve(tok);
    return load('gis').then(function () {
      return new Promise(function (res, rej) {
        tokWait = {res: res, rej: rej};
        if (!tc) tc = window.google.accounts.oauth2.initTokenClient({client_id: GCID, scope: SCOPE,
          callback: function (r) { var w = tokWait; tokWait = null; if (r && r.access_token) { tok = r.access_token; tokExp = Date.now() + (+r.expires_in || 3000) * 1000; tokSave(); w && w.res(tok); } else w && w.rej(new Error('DENIED')); },
          error_callback: function (e) { var w = tokWait; tokWait = null; w && w.rej(new Error((e && e.type) || 'DENIED')); }});
        tc.requestAccessToken({prompt: ''});
      });
    });
  }
  var ctok = null, ctokExp = 0, ctc = null, cWait = null, CTOK_KEY = 'dgb-ledger-ctok';
  (function () { try { var o = JSON.parse(ssGet(CTOK_KEY) || 'null'); if (o && o.t && o.e > Date.now() + 120000) { ctok = o.t; ctokExp = o.e; } else ssDel(CTOK_KEY); } catch (e) { ssDel(CTOK_KEY); } })();
  function ctokSave() { if (ctok) ssSet(CTOK_KEY, JSON.stringify({t: ctok, e: ctokExp})); else ssDel(CTOK_KEY); }
  function getContactToken() {
    if (ctok && Date.now() < ctokExp - 60000) return Promise.resolve(ctok);
    return load('gis').then(function () {
      return new Promise(function (res, rej) {
        cWait = {res: res, rej: rej};
        if (!ctc) ctc = window.google.accounts.oauth2.initTokenClient({client_id: GCID, scope: CSCOPE,
          callback: function (r) { var w = cWait; cWait = null; if (r && r.access_token) { ctok = r.access_token; ctokExp = Date.now() + (+r.expires_in || 3000) * 1000; ctokSave(); w && w.res(ctok); } else w && w.rej(new Error('DENIED')); },
          error_callback: function (e) { var w = cWait; cWait = null; w && w.rej(new Error((e && e.type) || 'DENIED')); }});
        ctc.requestAccessToken({prompt: ''});
      });
    });
  }
  function api(method, url, body) {
    var o = {method: method, headers: {Authorization: 'Bearer ' + tok}};
    if (body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) {
      if (r.status === 401) { tok = null; tokSave(); var e = new Error('AUTH'); e.code = 401; throw e; }
      if (!r.ok) return r.text().then(function (t) { var e = new Error('HTTP_' + r.status + ' ' + t.slice(0, 200)); e.code = r.status; throw e; });
      return r.status === 204 ? {} : r.json();
    });
  }
  function apiFetch(method, url, opts) {
    opts = opts || {};
    var h = Object.assign({Authorization: 'Bearer ' + tok}, opts.headers || {});
    return fetch(url, {method: method, headers: h, body: opts.body}).then(function (r) {
      if (r.status === 401) { tok = null; tokSave(); var e = new Error('AUTH'); e.code = 401; throw e; }
      if (!r.ok) return r.text().then(function (t) { var e = new Error('HTTP_' + r.status + ' ' + t.slice(0, 200)); e.code = r.status; throw e; });
      var ct = (r.headers.get('content-type') || '').toLowerCase();
      if (r.status === 204) return {};
      return ct.indexOf('json') >= 0 ? r.json() : r.blob();
    });
  }
  var sealDataUrl = null, sealLoading = null;
  function trimStr(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) : s; }
  function parseJsonArr(raw, maxItem, maxLen) {
    if (!raw) return [];
    var a;
    try { a = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(a)) return [];
    return a.slice(0, maxItem).map(function (x) { return trimStr(typeof x === 'string' ? x : '', maxLen); }).filter(function (x) { return x; });
  }
  function parseXrows(raw) {
    if (!raw) return [];
    var a;
    try { a = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(a)) return [];
    return a.slice(0, XROW_MAX).map(function (p) {
      if (!Array.isArray(p) || p.length < 2) return null;
      var k = trimStr(p[0], 20), v = trimStr(p[1], 60);
      return k ? [k, v] : null;
    }).filter(Boolean);
  }
  function parseXvals(raw, n) {
    var a = [];
    if (raw) { try { var j = JSON.parse(raw); if (Array.isArray(j)) a = j; } catch (e) {} }
    var out = [];
    for (var i = 0; i < n; i++) out.push(trimStr(a[i], 60));
    return out;
  }
  function docXcols(d) {
    var xs = parseJsonArr(d && d.xcols, XCOL_MAX, 20);
    if ((!d || !d.xcols) && xs.length === 0) xs = parseJsonArr(S.meta.xcols, XCOL_MAX, 20);
    return xs;
  }
  function docXrows(d) { return parseXrows(d && d.xrows); }
  function lineXvals(l, n) { return parseXvals(l && l.xvals, n); }
  var COL_LABEL = {name: '품명', spec: '규격', qty: '수량', price: '단가', note: '비고', amt: '금액', no: 'No', sup: '공급가액', tax: '세액'};
  function colLabel(key, xcols) {
    if (key && key.charAt(0) === 'x') return (xcols && xcols[+key.slice(1)]) || '';
    return COL_LABEL[key] || key || '';
  }
  function defaultColOrder(xcols) {
    var xs = [];
    for (var i = 0; i < (xcols || []).length; i++) xs.push('x' + i);
    return ['name', 'spec'].concat(xs, ['qty', 'price', 'note', 'amt']);
  }
  function normalizeColOrder(raw, xcols) {
    var want = defaultColOrder(xcols), allow = {}, have = [], parsed = [];
    want.forEach(function (k) { allow[k] = 1; });
    if (Array.isArray(raw)) parsed = raw;
    else if (raw) { try { var j = JSON.parse(raw); if (Array.isArray(j)) parsed = j; } catch (e) {} }
    parsed.forEach(function (k) {
      k = String(k || '');
      if (allow[k] && have.indexOf(k) < 0) have.push(k);
    });
    want.forEach(function (k) { if (have.indexOf(k) < 0) have.push(k); });
    return have;
  }
  function docXorder(d, xcols, inherit) {
    var raw = d && d.xorder ? String(d.xorder) : '';
    if (!raw && inherit) raw = (S.meta && S.meta.xorder) || '';
    return normalizeColOrder(raw, xcols || []);
  }
  function moveColKey(order, from, to) {
    var a = (order || []).slice(), i = a.indexOf(from), j = a.indexOf(to);
    if (i < 0 || j < 0 || i === j) return a;
    a.splice(i, 1);
    j = a.indexOf(to);
    a.splice(j, 0, from);
    return a;
  }
  function moveColTo(order, from, to) { // 끌어 놓기: 오른쪽으로 끌면 놓은 칸 뒤, 왼쪽이면 앞. 공급가액·세액 위에 놓으면 단가 바로 뒤
    var a = (order || []).slice();
    if (to === 'sup' || to === 'tax') { var pi = a.indexOf('price'); to = pi >= 0 && pi + 1 < a.length ? a[pi + 1] : null; if (!to) { a.splice(a.indexOf(from), 1); a.splice(a.indexOf('price') + 1, 0, from); return a; } if (to === from) return a; var fi0 = a.indexOf(from); a.splice(fi0, 1); a.splice(a.indexOf(to), 0, from); return a; }
    var i = a.indexOf(from), j = a.indexOf(to); if (i < 0 || j < 0 || i === j) return a;
    var right = i < j; a.splice(i, 1); j = a.indexOf(to); a.splice(right ? j + 1 : j, 0, from); return a; // 오른쪽으로 끌면 뒤, 왼쪽이면 앞 (Grok 3차: 조건식 단순화)
  }
  function moveColKeyBy(order, key, dir) {
    var a = (order || []).slice(), i = a.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= a.length) return a;
    var t = a[i]; a[i] = a[j]; a[j] = t;
    return a;
  }
  function insertXKey(order, key) {
    var a = (order || []).slice(), at = a.indexOf('spec');
    if (at >= 0) a.splice(at + 1, 0, key);
    else { var q = a.indexOf('qty'); if (q >= 0) a.splice(q, 0, key); else a.push(key); }
    return a;
  }
  function dropXKey(order, xi) {
    return (order || []).filter(function (k) { return k !== 'x' + xi; }).map(function (k) {
      var m = /^x(\d+)$/.exec(k); if (!m) return k;
      var n = +m[1]; return n > xi ? 'x' + (n - 1) : k;
    });
  }
  function docColPlan(order, xcols) {
    var cols = [{key: 'no', label: 'No', kind: 'no'}];
    (order || []).forEach(function (k) {
      if (k === 'amt') return;
      var kind = k.charAt(0) === 'x' ? 'x' : (k === 'qty' || k === 'price' ? 'num' : 'text');
      cols.push({key: k, label: colLabel(k, xcols), kind: kind});
      if (k === 'price') {
        cols.push({key: 'sup', label: '공급가액', kind: 'money'});
        cols.push({key: 'tax', label: '세액', kind: 'money'});
      }
    });
    if (!cols.some(function (c) { return c.key === 'sup'; })) {
      cols.push({key: 'sup', label: '공급가액', kind: 'money'});
      cols.push({key: 'tax', label: '세액', kind: 'money'});
    }
    return cols;
  }
  function docExportable(type) { return type === 'quote' || type === 'stmt' || type === 'po' || type === 'rcpt' || type === 'rfq'; }
  function docSendable(type) { return type === 'quote' || type === 'stmt' || type === 'po' || type === 'rfq'; }
  function docNoLabel(type) { return type === 'rfq' ? '요청번호' : type === 'quote' ? '견적번호' : type === 'po' ? '발주번호' : type === 'rcpt' ? '입고번호' : '번호'; }
  function docDateLabel(type) { return type === 'rfq' ? '요청일' : type === 'quote' ? '견적일' : type === 'po' ? '발주일' : type === 'rcpt' ? '입고일' : '거래일'; }
  function cleanSealName(s) { return (s || '').replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사|\(\s*합\s*\)|합자회사/g, '').replace(/\s+/g, ''); }
  function autoSealCo(name, size) {
    var c = document.createElement('canvas'); c.width = c.height = size; var x = c.getContext('2d'), R = '#d0281c';
    var t = Array.from(cleanSealName(name)).slice(0, 8); if (!t.length) return null; t.push('인');
    var n = t.length, cols = n <= 2 ? 1 : (n <= 4 ? 2 : 3), rows = Math.ceil(n / cols), bw = size * 0.055, pad = size * 0.1, iw = size - pad * 2, cw = iw / cols;
    x.strokeStyle = R; x.fillStyle = R; x.lineWidth = bw; x.strokeRect(bw / 2 + size * 0.02, bw / 2 + size * 0.02, size - bw - size * 0.04, size - bw - size * 0.04);
    var cells = [], k = 0; for (var col = 0; col < cols; col++) { for (var r = 0; r < rows; r++) { if (k >= n) break; cells.push({c: t[k++], col: cols - 1 - col}); } }
    var per = {}; cells.forEach(function (e) { per[e.col] = (per[e.col] || 0) + 1; });
    var seen = {}; cells.forEach(function (e) {
      var cnt = per[e.col], hh = iw / cnt, ri = seen[e.col] = (seen[e.col] || 0) + 1;
      x.save(); x.font = '400px "Song Myung","Noto Serif KR",serif'; var m = x.measureText(e.c), a = m.actualBoundingBoxAscent || 320, de = m.actualBoundingBoxDescent || 40, l = m.actualBoundingBoxLeft || 0, rr = m.actualBoundingBoxRight || m.width;
      var sx = cw * 0.88 / (l + rr), sy = hh * 0.88 / (a + de); if (sy / sx > 2.2) sy = sx * 2.2; if (sx / sy > 1.8) sx = sy * 1.8;
      x.translate(pad + e.col * cw + cw / 2, pad + (ri - 1) * hh + hh / 2); x.scale(sx, sy); x.fillText(e.c, -(rr - l) / 2, (a - de) / 2); x.restore();
    });
    return c;
  }
  function autoSealCeo(name, size) {
    var c = document.createElement('canvas'); c.width = c.height = size; var x = c.getContext('2d'), R = '#d0281c';
    var t = Array.from(String(name || '').replace(/\s/g, '')).slice(0, 4); if (!t.length) return null;
    if (t.length < 4) t.push('인');
    var bw = size * 0.04; x.strokeStyle = R; x.fillStyle = R; x.lineWidth = bw;
    x.beginPath(); x.arc(size / 2, size / 2, size / 2 - bw * 2, 0, Math.PI * 2); x.stroke();
    var cols = t.length <= 2 ? 1 : 2, rows = Math.ceil(t.length / cols), pad = size * 0.18, iw = size - pad * 2, cw = iw / cols;
    var k = 0; for (var col = 0; col < cols; col++) {
      for (var r = 0; r < rows; r++) {
        if (k >= t.length) break;
        x.save(); x.font = '400px "Song Myung","Noto Serif KR",serif';
        var cx = pad + col * cw + cw / 2, cy = pad + (r + 0.5) * (iw / rows);
        x.translate(cx, cy); x.scale(cw * 0.7 / 400, (iw / rows) * 0.7 / 400);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t[k++], 0, 0); x.restore();
      }
    }
    return c;
  }
  function whiteSealCanvas(img, maxPx) {
    if (!img) return null; maxPx = maxPx || 360; var s = Math.max(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = Math.min(maxPx, s);
    var x = c.getContext('2d'), k = c.width / s;
    x.drawImage(img, (c.width - img.naturalWidth * k) / 2, (c.height - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    var d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (var i = 0; i < p.length; i += 4) { var mn = Math.min(p[i], p[i + 1], p[i + 2]); if (mn > 200) p[i + 3] = Math.round(p[i + 3] * Math.max(0, (235 - mn) / 35)); } x.putImageData(d, 0, 0); return c;
  }
  function sealSafeDataUrl(u) { return (u && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(u)) ? u : null; }
  function sealBlobFit(cv, sizes, ix) {
    sizes = sizes || [360, 300, 240]; ix = ix || 0;
    if (ix >= sizes.length) return Promise.reject(new Error('SEAL_BIG'));
    var side = sizes[ix], out = document.createElement('canvas'), src = Math.max(cv.width, cv.height);
    out.width = out.height = Math.min(side, src);
    out.getContext('2d').drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, out.width, out.height);
    return sealPngFromCanvas(out).then(function (blob) { return blob.size > 200000 ? sealBlobFit(cv, sizes, ix + 1) : blob; });
  }
  function sealWant() { return !S.meta.sealoff; }
  function sealHave() { return !!(sealDataUrl || S.meta.seal || lsGet(SEAL_KEY)); }
  function sealPngFromCanvas(cv) { return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('SEAL_BLOB')); }, 'image/png'); }); }
  function sealSaveBlob(blob) {
    if (blob.size > 200000) return Promise.reject(new Error('SEAL_BIG'));
    if (mode === 'demo') {
      return new Promise(function (res, rej) {
        var fr = new FileReader(); fr.onload = function () { var u = sealSafeDataUrl(fr.result); if (!u || u.length > 220000) { rej(new Error('SEAL_BIG')); return; } lsSet(SEAL_KEY, u); sealDataUrl = u; S.meta.seal = 'demo'; touch('info'); commit(); res('demo'); };
        fr.onerror = rej; fr.readAsDataURL(blob);
      });
    }
    return getToken().then(function () {
      return folderId().then(function (fid) {
        var old = S.meta.seal;
        var meta = JSON.stringify({name: SEAL_FN, parents: [fid]});
        var fd = new FormData(); fd.append('metadata', new Blob([meta], {type: 'application/json'})); fd.append('file', blob, SEAL_FN);
        return apiFetch('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {body: fd}).then(function (j) {
          S.meta.seal = j.id; touch('info'); commit();
          if (old && old !== j.id && old !== 'demo') apiFetch('PATCH', DRIVE + '/' + old + '?supportsAllDrives=true', {headers: {'Content-Type': 'application/json'}, body: JSON.stringify({trashed: true})}).catch(function () {});
          return loadSealData(true).then(function () { return j.id; });
        });
      });
    });
  }
  function sealDelete() {
    var old = S.meta.seal;
    sealDataUrl = null; lsDel(SEAL_KEY); S.meta.seal = ''; touch('info'); commit();
    if (mode === 'sheet' && old && old !== 'demo') getToken().then(function () { apiFetch('PATCH', DRIVE + '/' + old + '?supportsAllDrives=true', {headers: {'Content-Type': 'application/json'}, body: JSON.stringify({trashed: true})}).catch(function () {}); });
    render();
  }
  function loadSealData(force) {
    if (!force && sealDataUrl) return Promise.resolve(sealDataUrl);
    if (mode === 'demo') { sealDataUrl = sealSafeDataUrl(lsGet(SEAL_KEY)); return Promise.resolve(sealDataUrl); }
    if (!S.meta.seal) { sealDataUrl = null; return Promise.resolve(null); }
    if (sealLoading) return sealLoading;
    sealLoading = getToken().then(function () {
      return apiFetch('GET', DRIVE + '/' + S.meta.seal + '?alt=media').then(function (blob) {
        if (!/^image\/(png|jpeg)$/i.test(blob.type || '') || blob.size > 1048576) throw new Error('SEAL_TYPE');
        return new Promise(function (res, rej) {
          var u = URL.createObjectURL(blob), img = new Image();
          img.onload = function () {
            var cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
            cv.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(u);
            sealDataUrl = sealSafeDataUrl(cv.toDataURL('image/png')); sealLoading = null; res(sealDataUrl);
          };
          img.onerror = function () { URL.revokeObjectURL(u); sealLoading = null; rej(new Error('SEAL_IMG')); };
          img.src = u;
        });
      });
    }).catch(function () { sealDataUrl = null; sealLoading = null; toast('날인 이미지를 불러오지 못했습니다. 날인 없이 진행합니다.', true); return null; });
    return sealLoading;
  }
  function sealModal(cb) {
    var me = S.meta, prevCv = null;
    function showPrev(cv) { prevCv = cv; var pv = $('#lg-seal-prev'); if (pv) pv.innerHTML = cv ? '<img src="' + cv.toDataURL('image/png') + '" alt="날인 미리보기" width="120" height="120">' : ''; var save = $('#lg-seal-save'); if (save) save.disabled = !cv; }
    openModal(dlgHead('날인이 없습니다. 만들까요?') + '<div class="lg-form"><p class="wide lg-mute">문서 발행 시 공급자(발주서는 발주자) 대표 칸에 찍습니다. 이미지는 내 구글 드라이브 장부 폴더(체험은 이 브라우저)에만 저장됩니다.</p>'
      + '<p class="wide" id="lg-seal-prev"></p>'
      + '<div class="wide lg-fa" style="flex-wrap:wrap"><button type="button" class="lg-btn" id="lg-seal-co">회사 직인 만들기</button><button type="button" class="lg-btn" id="lg-seal-ceo">대표 도장 만들기</button><label class="lg-btn lg-file">도장 사진 올리기<input type="file" id="lg-seal-up" accept="image/*"></label></div>'
      + '<div class="wide lg-fa"><button type="button" class="lg-btn" id="lg-seal-none">이번엔 날인 없이</button><button type="button" class="lg-btn" id="lg-seal-skip">다시 묻지 않기</button><button type="button" class="lg-btn pri" id="lg-seal-save" disabled>저장하고 찍기</button></div></div>', false);
    showPrev(null);
    var up = $('#lg-seal-up');
    if (up) up.onchange = function () {
      var f = up.files && up.files[0]; if (!f) return;
      var ou = URL.createObjectURL(f), img = new Image();
      img.onload = function () { URL.revokeObjectURL(ou); showPrev(whiteSealCanvas(img, 360)); };
      img.onerror = function () { URL.revokeObjectURL(ou); };
      img.src = ou;
    };
    var dlg = $('#lg-dlg');
    if ($('#lg-seal-co', dlg)) $('#lg-seal-co', dlg).onclick = function () { var cv = autoSealCo(me.name, 360); if (cv) showPrev(cv); else toast('상호를 먼저 넣어 주세요.', true); };
    if ($('#lg-seal-ceo', dlg)) $('#lg-seal-ceo', dlg).onclick = function () { var cv = autoSealCeo(me.ceo || me.name, 360); if (cv) showPrev(cv); else toast('대표자 이름을 넣어 주세요.', true); };
    if ($('#lg-seal-none', dlg)) $('#lg-seal-none', dlg).onclick = function () { closeModal(); cb(false); };
    if ($('#lg-seal-skip', dlg)) $('#lg-seal-skip', dlg).onclick = function () { lsSet(SEAL_SKIP_KEY, '1'); closeModal(); cb(false); };
    if ($('#lg-seal-save', dlg)) $('#lg-seal-save', dlg).onclick = function () {
      if (!prevCv) return;
      sealBlobFit(prevCv).then(function (blob) { return sealSaveBlob(blob); }).then(function () { closeModal(); toast('날인을 저장했습니다.'); cb(true); }, function () { toast('날인을 저장하지 못했습니다.', true); });
    };
  }
  function ensureSealThen(fn) {
    if (!sealWant()) return Promise.resolve(fn());
    if (sealHave()) return loadSealData().then(function () { fn(); });
    if (lsGet(SEAL_SKIP_KEY)) return Promise.resolve(fn());
    return new Promise(function (res) {
      sealModal(function (ok) { (ok ? loadSealData() : Promise.resolve()).then(function () { fn(); res(); }); });
    });
  }
  function resizeTa(t) { if (!t || !t.classList.contains('l-grow')) return; t.style.height = 'auto'; t.style.height = Math.min(120, Math.max(38, t.scrollHeight)) + 'px'; }
  function bindLineTas(form) {
    $$('#lg-lb .l-grow', form).forEach(resizeTa);
    if (!form || form.getAttribute('data-linetas')) return;
    form.setAttribute('data-linetas', '1');
    form.addEventListener('input', function (e) { if (e.target.classList.contains('l-grow')) resizeTa(e.target); });
    form.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t.tagName === 'TEXTAREA' && t.classList.contains('l-grow') && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        var tr = t.closest('tr'); if (!tr) return;
        var inputs = $$('input,textarea', tr), i = inputs.indexOf(t), nxt = inputs[i + 1];
        if (nxt) nxt.focus();
      }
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
  function addTabs(id, have) { // 새 탭(예: 일정)이 생긴 뒤 만든 장부가 아니면 빈 탭을 덧붙인다
    var miss = ORDER.filter(function (k) { return have.indexOf(TABS[k].t) < 0; });
    if (!miss.length) return Promise.resolve();
    return api('POST', SHEETS + '/' + id + ':batchUpdate', {requests: miss.map(function (k) { return {addSheet: {properties: {title: TABS[k].t, gridProperties: {frozenRowCount: 1}}}}; })})
      .then(function () { return api('POST', SHEETS + '/' + id + '/values:batchUpdate', {valueInputOption: 'RAW', data: miss.map(function (k) { return {range: q(k) + '!A1', values: [TABS[k].h]}; })}); });
  }
  function loadSheet(id) {
    var ranges = ORDER.map(function (k) { return 'ranges=' + encodeURIComponent(q(k) + '!A1:' + colL(TABS[k].h.length) + '50000'); }).join('&'), title = '';
    return api('GET', SHEETS + '/' + id + '?fields=properties.title,sheets.properties.title').then(function (m) {
      title = (m.properties && m.properties.title) || '';
      return addTabs(id, (m.sheets || []).map(function (x) { return x.properties && x.properties.title; }));
    }).then(function () {
      return api('GET', SHEETS + '/' + id + '/values:batchGet?' + ranges + '&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING');
    }).then(function (b) { return [b, {properties: {title: title}}]; }).then(function (a) {
      var vr = a[0].valueRanges || [], D = empty(), fixHead = [];
      ORDER.forEach(function (k, i) {
        var rows = (vr[i] && vr[i].values) || [], head = rows[0] || [];
        if (k === 'info') { rows.slice(1).forEach(function (r) { INFO.forEach(function (p) { if (r[0] === p[1]) D.meta[p[0]] = r[1] == null ? '' : String(r[1]); }); }); return; }
        var spec = TABS[k], idx = spec.h.map(function (h) { return head.indexOf(h); });
        var miss = spec.h.filter(function (h, j) { return idx[j] < 0; });
        if (miss.length) {
          var hh = head.map(function (x) { return String(x == null ? '' : x); }); while (hh.length && !hh[hh.length - 1]) hh.pop();
          var tail = hh.length && hh.every(function (x, j) { return x === spec.h[j]; }) && miss.every(function (x) { return spec.h.indexOf(x) >= hh.length; });
          if (!tail) { var e = new Error('SCHEMA'); e.detail = spec.t + ' 탭의 제목 줄(' + miss.slice(0, 3).join(', ') + ')'; throw e; }
          fixHead.push(k); // 새 칸(예: 거래처 업태·종목)은 제목 줄 끝에 붙인다
        }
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
      var res = {data: D, title: (a[1].properties && a[1].properties.title) || ''};
      if (!fixHead.length) return res;
      return api('POST', SHEETS + '/' + id + '/values:batchUpdate', {valueInputOption: 'RAW', data: fixHead.map(function (k) { return {range: q(k) + '!A1', values: [TABS[k].h]}; })}).then(function () { return res; });
    });
  }

  // 저장 대기열: 바뀐 ID만 모아서, 매번 시트의 ID 열을 읽어 행을 찾고(사람이 정렬·삭제해도 안전) 없으면 추가, 있으면 덮어쓴다.
  var saveTimer = null, saving = false, again = false, fails = 0, saveState = 'saved';
  function schedule() { if (stale) { setSave('auth'); return; } setSave(pendingCount() ? 'pending' : 'saved'); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); }
  function flush() {
    if (mode !== 'sheet') return Promise.resolve();
    if (stale) { setSave('auth'); return Promise.resolve(); }
    if (saving) { again = true; return Promise.resolve(); }
    if (!pendingCount()) { setSave('saved'); return Promise.resolve(); }
    saving = true; setSave('saving');
    var job = {info: dirty.info, lines: Object.keys(dirty.lines)}, tabs = {};
    RECS.forEach(function (t) { tabs[t] = Object.keys(dirty[t]); });
    dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, cal: {}, ex: {}, hist: {}, staff: {}, classes: {}, students: {}, attn: {}, fees: {}, slog: {}, psheets: {}, sites: {}, appr: {}, daily: {}, lines: {}, info: false};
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

  // ---------- 화면: 틀 (PC: 왼쪽 메뉴 + 위 막대 / 휴대폰: 위 막대 + 아래 탭) ----------
  var view = 'home', filter = {sales: 'all', buy: 'all', q: ''};
  var ICON = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    sales: '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9 7.5h6M9 11.5h6M9 15.5h3.5"/>',
    buy: '<path d="M2.5 6.5h11v10h-11zM13.5 9.5h4.2l3.3 3.4v3.6h-7.5z"/><circle cx="6.5" cy="18" r="1.7"/><circle cx="17" cy="18" r="1.7"/>',
    partners: '<path d="M4 21V4.5h9.5V21M13.5 9h6.5v12M2.5 21h19M7 8h3M7 12h3M7 16h3M16.5 13h1M16.5 16.5h1"/>',
    items: '<path d="M21 7.5 12 3 3 7.5v9L12 21l9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9M7.5 5.2l9 4.6"/>',
    pays: '<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    class: '<rect x="3.5" y="4.5" width="17" height="16" rx="2"/><path d="M3.5 9h17M8 2.5v4M16 2.5v4M7.5 13l1.5 1.5 3-3M14 14.5h3"/>',
    hr: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M18 14.6c1.6.7 2.6 2.4 3 4.9"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.9 1.9M17.5 17.5l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.9-1.9M17.5 6.5l1.9-1.9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', out: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9"/>',
    sheet: '<path d="M6 2.5h8.5l4.5 4.5v14.5H6z"/><path d="M14 2.5V7h5M9 12h7M9 16h7M12.5 10v8"/>', more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    up: '<path d="M4 17l6-6 4 4 6-7M14 8h6v6"/>', down: '<path d="M4 7l6 6 4-4 6 7M14 16h6v-6"/>', alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    print: '<path d="M7 8V3h10v5M7 17H4.5V9.5h15V17H17M7 14h10v7H7z"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2"/>',
    erp: '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M8 3v18M11.5 8h5.5M11.5 12h5.5M11.5 16h3.5"/>',
    gcal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>', dl: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    ex: '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 11.5h5M12 14.5v3M10.5 16h3"/>',
    chart: '<path d="M3.5 20.5h17"/><path d="M6.5 17v-4M11 17V8.5M15.5 17v-6M20 17V5"/>',
    site: '<path d="M4 15.5a8 8 0 0 1 16 0M2.5 15.5h19V18h-19zM12 7.5V4.5M8.5 9 7.3 6.4M15.5 9l1.2-2.6"/>',
    left: '<path d="m14.5 6-6 6 6 6"/>', right: '<path d="m9.5 6 6 6-6 6"/>'
  };
  function ico(k, cls) { return '<svg class="lg-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICON[k] || '') + '</svg>'; }
  var NAV = [['home', '홈'], ['sales', '판매'], ['buy', '구매'], ['partners', '거래처'], ['items', '품목·재고'], ['pays', '수금·지급'], ['ex', '비용·영수증'], ['reports', '보고서'], ['cal', '일정'], ['hr', '인사'], ['site', '현장'], ['class', '출석부'], ['settings', '설정']];
  var TITLE = {home: '오늘의 장부', sales: '판매', buy: '구매', partners: '거래처', items: '품목·재고', pays: '수금·지급', ex: '비용·영수증', reports: '보고서', cal: '일정·메모', hr: '인사', site: '현장', class: '출석부·수강생', settings: '설정'};
  // 홈 바로가기: 자주 쓰는 양식을 고르고 순서를 바꾼다(이 브라우저에 기억)
  var QUICK_ALL = [['stmt', '거래명세서'], ['quote', '견적서'], ['pin', '수금'], ['pout', '지급'], ['po', '발주서'], ['rcpt', '입고'], ['rfq', '견적요청서'], ['exb', '비용'], ['exs', '카드·현금 매출'], ['partner', '거래처'], ['item', '품목'], ['ship', '운송장(택배)'], ['cal', '일정 메모'], ['file', '파일로 등록'], ['stu', '수강생'], ['class', '출석부'], ['hr', '인사'], ['site', '현장'], ['appr', '품의서']];
  var QUICK_DEF = ['stmt', 'quote', 'pin', 'po', 'exb', 'partner'];
  function quickList() { var a = []; try { a = JSON.parse(lsGet('dgb-ledger-quick') || 'null'); } catch (e) {} if (!Array.isArray(a)) a = QUICK_DEF; var ok = QUICK_ALL.map(function (q) { return q[0]; }); return a.filter(function (k) { return ok.indexOf(k) >= 0; }); }
  function quickLabel(k) { var q = QUICK_ALL.filter(function (x) { return x[0] === k; })[0]; return q ? q[1] : k; }
  function quickBar() {
    return '<div class="lg-quick">' + quickList().map(function (k, i) { return '<button type="button" class="lg-btn' + (i ? '' : ' pri') + '" data-act="new" data-what="' + k + '">' + ico(k === 'class' || k === 'hr' || k === 'site' ? k : 'plus') + esc(quickLabel(k)) + '</button>'; }).join('')
      + '<button type="button" class="lg-btn lg-qedit" data-act="quick-edit" title="자주 쓰는 양식 고르기·순서 바꾸기" aria-label="바로가기 편집">' + ico('settings') + '편집</button></div>';
  }
  function quickEdit() {
    var cur = quickList();
    function body() {
      var rest = QUICK_ALL.filter(function (q) { return cur.indexOf(q[0]) < 0; });
      return '<p class="lg-mute wide">홈 위쪽에 놓을 버튼을 고르세요. 맨 위 버튼이 진하게 보입니다. 이 브라우저에 기억합니다.</p>'
        + '<ol class="wide lg-qlist">' + cur.map(function (k, i) { return '<li><b>' + esc(quickLabel(k)) + '</b><span><button type="button" class="lg-btn sm" data-q="up" data-k="' + k + '"' + (i ? '' : ' disabled') + ' aria-label="위로">↑</button><button type="button" class="lg-btn sm" data-q="down" data-k="' + k + '"' + (i < cur.length - 1 ? '' : ' disabled') + ' aria-label="아래로">↓</button><button type="button" class="lg-btn sm danger" data-q="del" data-k="' + k + '">빼기</button></span></li>'; }).join('') + '</ol>'
        + (rest.length ? '<div class="wide"><b>더 넣기</b><div class="lg-qadd">' + rest.map(function (q) { return '<button type="button" class="lg-btn sm" data-q="add" data-k="' + q[0] + '">+ ' + esc(q[1]) + '</button>'; }).join('') + '</div></div>' : '')
        + '<div class="lg-fa"><button type="button" class="lg-btn" data-q="reset">처음대로</button><button type="button" class="lg-btn pri" data-act="close">다 됐어요</button></div>';
    }
    openModal(dlgHead('바로가기 편집', '자주 쓰는 양식 추가·빼기·순서') + '<div class="lg-form" id="lg-qe">' + body() + '</div>');
    $('#lg-qe').addEventListener('click', function (e) {
      var b = e.target.closest('[data-q]'); if (!b) return; var q = b.getAttribute('data-q'), k = b.getAttribute('data-k'), i = cur.indexOf(k);
      if (q === 'add' && cur.length < 10) cur.push(k); else if (q === 'add') { toast('바로가기는 10개까지입니다.', true); return; }
      else if (q === 'del') cur.splice(i, 1); else if (q === 'up' && i > 0) { cur.splice(i, 1); cur.splice(i - 1, 0, k); } else if (q === 'down' && i >= 0 && i < cur.length - 1) { cur.splice(i, 1); cur.splice(i + 1, 0, k); } else if (q === 'reset') cur = QUICK_DEF.slice();
      lsSet('dgb-ledger-quick', JSON.stringify(cur)); $('#lg-qe').innerHTML = body(); if (view === 'home') render();
    });
  }
  function shipPick() { // 운송장: 어느 문서에 붙일지 고른다
    var list = S.docs.filter(function (d) { return live(d) && (d.type === 'stmt' || d.type === 'po' || d.type === 'rcpt'); }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }); // 찾기는 전체에서, 보여 주기는 30건 (Grok 3차)
    openModal(dlgHead('운송장 · 문서 고르기', '택배로 보낸(받은) 거래명세서·발주서·입고를 고르세요') + '<div class="lg-form"><input type="search" class="wide" id="lg-shq" placeholder="거래처·문서번호 찾기" aria-label="문서 찾기"><ul class="wide lg-shl" id="lg-shl"></ul><div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button></div></div>');
    function paint() { var q = $('#lg-shq').value.trim(); var a = list.filter(function (d) { return !q || hit(d.pname + ' ' + d.no, q.toLowerCase()); }).slice(0, 30); $('#lg-shl').innerHTML = a.length ? a.map(function (d) { return '<li><button type="button" class="lg-row" data-sh="' + esc(d.id) + '"><span>' + dot(d.date) + '</span> <b>' + esc(d.pname || '') + '</b> <small>' + esc(DOCT[d.type].nm) + ' ' + esc(d.no) + (d.track ? ' · 송장 ' + esc(d.track) : '') + '</small></button></li>'; }).join('') : '<li class="lg-mute">문서가 없습니다. 먼저 거래명세서나 발주서를 만드세요.</li>'; }
    paint(); $('#lg-shq').oninput = paint;
    $('#lg-shl').onclick = function (e) { var b = e.target.closest('[data-sh]'); if (b) shipForm(byId('docs', b.getAttribute('data-sh'))); };
  }
  var NEWS = [['file', '파일로 등록 (엑셀·사진·PDF)', 'up'], ['quote', '견적서', 'sales'], ['stmt', '거래명세서', 'sales'], ['po', '발주서', 'buy'], ['rcpt', '입고', 'buy'], ['rfq', '견적요청서 (다른 업체에 견적 받기)', 'buy'], ['pin', '수금 (받은 돈)', 'pays'], ['pout', '지급 (준 돈)', 'pays'], ['partner', '거래처', 'partners'], ['item', '품목', 'items'], ['exb', '비용 (영수증)', 'ex'], ['exs', '카드·현금 매출', 'ex'], ['cal', '일정 메모', 'cal'], ['ship', '운송장 (택배)', 'buy'], ['stu', '수강생', 'class']];
  function setSave(s, extra) {
    saveState = s;
    var T = {saved: ['저장됨', 'ok'], pending: ['저장 대기', ''], saving: ['저장 중…', ''], retry: ['다시 시도 중…', 'warn'], auth: ['구글 연결 필요', 'bad'], error: ['저장 실패', 'bad'], demo: ['체험 모드', 'demo']};
    var t = mode === 'demo' ? T.demo : (T[s] || T.saved);
    $$('[data-save]').forEach(function (el) { el.className = 'lg-save ' + t[1]; el.innerHTML = '<i></i><span>' + esc(t[0]) + '</span>' + (s === 'auth' && mode === 'sheet' ? '<button type="button" data-act="reauth">다시 연결</button>' : s === 'error' && mode === 'sheet' ? '<button type="button" data-act="retry">다시 저장</button>' : ''); });
    if (extra) toast(extra, true);
  }
  var toastT = null;
  function toast(t, bad, undo) {
    var el = $('#lg-toast'); if (!el) return; el.className = 'lg-toast show' + (bad ? ' bad' : ''); el.innerHTML = '<span>' + esc(t) + '</span>' + (undo ? '<button type="button" id="lg-undo">되돌리기</button>' : '');
    if (undo) $('#lg-undo').onclick = function () { undo(); el.className = 'lg-toast'; };
    clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'lg-toast'; }, undo ? 7000 : 3200);
  }
  function mark() { return '<span class="lg-mark" aria-hidden="true">' + ico('erp') + '</span>'; }
  function shell() {
    document.body.classList.add('lg-app-on'); root.classList.add('lg-app');
    root.innerHTML = '<div class="lg-shell"><aside class="lg-side" aria-label="장부 메뉴">'
      + '<div class="lg-brand">' + mark() + '<span><b>도구박스 장부</b><small>무료 웹 ERP</small></span></div>'
      + '<div class="lg-cobox"><small>내 회사</small><b id="lg-co"></b><span id="lg-where"></span></div>'
      + '<nav class="lg-nav">' + NAV.map(function (n) { return '<a href="#' + n[0] + '" data-v="' + n[0] + '">' + ico(n[0] === 'reports' ? 'chart' : n[0]) + '<span>' + n[1] + '</span><em data-cnt="' + n[0] + '"></em></a>'; }).join('') + '</nav>'
      + '<section class="lg-mcal" id="lg-mcal" aria-label="일정 달력"></section>'
      + '<div class="lg-sfoot"><div class="lg-save" data-save></div><a class="lg-sbtn" id="lg-sheet" target="_blank" rel="noopener" hidden>' + ico('sheet') + '<span>구글 시트 열기</span></a><button type="button" class="lg-sbtn" data-act="exit">' + ico('out') + '<span>도구박스로 나가기</span></button></div></aside>'
      + '<div class="lg-body" id="lg-body"><header class="lg-topbar"><div class="lg-tt"><button type="button" class="lg-ib lg-mexit" data-act="exit" aria-label="도구박스로 나가기">' + ico('out') + '</button><div><h2 id="lg-title"></h2><small id="lg-date"></small></div></div>'
      + '<div class="lg-tr"><div class="lg-save" id="lg-save" data-save></div><div class="lg-newwrap"><button type="button" class="lg-btn pri" data-act="new-menu" aria-haspopup="menu" aria-expanded="false">' + ico('plus') + '<span>새로 만들기</span></button>'
      + '<div class="lg-menu" id="lg-newmenu" role="menu" hidden>' + NEWS.map(function (n) { return '<button type="button" role="menuitem" data-act="new" data-what="' + n[0] + '">' + ico(n[2]) + n[1] + '</button>'; }).join('') + '</div></div></div></header>'
      + '<main id="lg-main" class="lg-main"></main></div>'
      + '<nav class="lg-tab" aria-label="장부 메뉴">' + [['home', '홈'], ['sales', '판매'], ['buy', '구매'], ['partners', '거래처']].map(function (n) { return '<a href="#' + n[0] + '" data-tv="' + n[0] + '">' + ico(n[0]) + '<span>' + n[1] + '</span></a>'; }).join('') + '<button type="button" data-act="more" data-tv="more">' + ico('more') + '<span>더보기</span></button></nav></div>'
      + '<div id="lg-modal" class="lg-modal" hidden></div><div id="lg-toast" class="lg-toast" role="status" aria-live="polite"></div>';
  }
  function render() {
    if (!mode) return;
    if (inPending() && inOpened !== inPending()) setTimeout(inShow, 200);
    $('#lg-co').textContent = S.meta.name || '회사 이름 없음';
    $('#lg-where').textContent = mode === 'sheet' ? '내 구글 시트에 저장' : '체험 모드 · 이 브라우저에만 저장';
    var sh = $('#lg-sheet'); if (sh) { sh.hidden = mode !== 'sheet'; sh.href = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit'; }
    $('#lg-title').textContent = TITLE[view] || '';
    var d = new Date(); $('#lg-date').textContent = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + '일월화수목금토'.charAt(d.getDay()) + '요일';
    $$('.lg-nav a').forEach(function (a) { var on = a.getAttribute('data-v') === view; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('.lg-tab [data-tv]').forEach(function (a) { var v = a.getAttribute('data-tv'); a.classList.toggle('on', v === view || (v === 'more' && ['items', 'pays', 'ex', 'reports', 'cal', 'settings'].indexOf(view) >= 0)); });
    balances();
    var cnt = {sales: S.docs.filter(function (x) { return x.type === 'stmt' && live(x) && x._rem > 0; }).length, buy: S.docs.filter(function (x) { return x.type === 'po' && live(x) && x.st !== 'done'; }).length,
      items: S.products.filter(function (p) { return live(p) && num(p.safe) > 0 && stockOf(p.id) < num(p.safe); }).length};
    $$('[data-cnt]').forEach(function (e) { var n = cnt[e.getAttribute('data-cnt')] || 0; e.textContent = n ? n : ''; e.hidden = !n; });
    var f = {home: vHome, sales: function () { return vDocs('sales'); }, buy: function () { return vDocs('buy'); }, partners: vPartners, items: vItems, pays: vPays, ex: vEx, reports: vReports, cal: vCal, hr: vHr, site: vSite, class: vClass, settings: vSettings}[view] || vHome;
    $('#lg-main').innerHTML = f();
    var mc = $('#lg-mcal'); if (mc) mc.innerHTML = miniCal();
    setSave(mode === 'demo' ? 'demo' : saveState);
  }
  function go(v) { if (location.hash !== '#' + v) location.hash = v; else { view = v; render(); } }
  window.addEventListener('hashchange', function () { var v = location.hash.slice(1); if (mode && NAV.some(function (n) { return n[0] === v; })) { view = v; filter.q = ''; closeModal(); closeMenu(); render(); var b = $('#lg-body'); if (b) b.scrollTop = 0; } });
  function closeMenu() { var m = $('#lg-newmenu'); if (m && !m.hidden) { m.hidden = true; var b = $('[data-act=new-menu]'); if (b) b.setAttribute('aria-expanded', 'false'); } }
  function wipeLocal() { // 공용 PC용: 이 브라우저의 장부 사본·마지막 장부·토큰·AI 키 지우기 (체험 장부는 그대로)
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(CACHE_PRE) === 0) lsDel(k); }); } catch (e) {}
    lsDel(LAST_KEY); tok = null; ssDel(TOK_KEY);
    if (window.DgbLedgerAi) window.DgbLedgerAi.forgetKey(lsDel);
  }
  function exitApp() {
    if (mode === 'sheet' && (saving || pendingCount())) { toast('아직 저장 중입니다. 저장됨 표시가 뜬 뒤 나가 주세요.', true); return; }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    lsDel(MODE_KEY); stale = false;
    startScreen(); var h = document.querySelector('#lg'); if (h) window.scrollTo(0, Math.max(0, h.getBoundingClientRect().top + window.scrollY - 90));
  }

  function badge(d) {
    if (d.st === 'void') return '<span class="lg-b gray">취소</span>';
    if (d.ret === 'y') return '<span class="lg-b purple">반품</span>';
    if (d.type === 'quote') return d.st === 'done' ? '<span class="lg-b gray">명세서 전환</span>' : '<span class="lg-b blue">진행 중</span>';
    if (d.type === 'po') return d.st === 'done' ? '<span class="lg-b gray">입고 완료</span>' : '<span class="lg-b blue">입고 대기</span>';
    if (d.type === 'rcpt') return '<span class="lg-b green">입고</span>';
    if (d.type === 'rfq') return d.st === 'done' ? '<span class="lg-b gray">견적 받음</span>' : '<span class="lg-b blue">회신 대기</span>';
    if (d._rem > 0) return d.due && d.due < today() ? '<span class="lg-b red">연체</span>' : '<span class="lg-b amber">미수 ' + man(d._rem) + '</span>';
    return '<span class="lg-b green">수금 완료</span>';
  }
  function empt(icon, t, sub, btn) { return '<div class="lg-empty">' + ico(icon, 'big') + '<b>' + t + '</b>' + (sub ? '<p>' + sub + '</p>' : '') + (btn || '') + '</div>'; }
  function stat(label, value, sub, tone) { return '<div class="lg-st' + (tone ? ' ' + tone : '') + '"><span>' + label + '</span><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function search(ph) { return '<label class="lg-search">' + ico('search') + '<input type="search" class="lg-q" data-act="q" placeholder="' + ph + '" value="' + esc(filter.q) + '" aria-label="검색"></label>'; }

  // ---------- 홈 ----------
  function months(n) { var d = new Date(), out = []; d.setDate(1); for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push([x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'), (x.getMonth() + 1) + '월']); } return out; }
  function chart() {
    var M = months(6), sale = {}, buy = {};
    S.docs.forEach(function (d) { if (!live(d)) return; var k = String(d.date).slice(0, 7); if (d.type === 'stmt') sale[k] = (sale[k] || 0) + num(d.sup); if (d.type === 'rcpt') buy[k] = (buy[k] || 0) + num(d.sup); });
    var max = 0; M.forEach(function (m) { max = Math.max(max, sale[m[0]] || 0, buy[m[0]] || 0); });
    if (!max) return '<div class="lg-chart-empty">' + ico('up', 'big') + '<p>거래명세서와 입고를 기록하면 월별 매출·매입이 여기에 그려집니다.</p></div>';
    var step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step; if (top / step <= 2) top = Math.ceil(max / (step / 2)) * (step / 2);
    var W = 600, H = 230, L = 52, B = 30, T = 10, pw = (W - L - 8) / M.length, bw = Math.min(26, pw / 3.2), y = function (v) { return T + (H - T - B) * (1 - v / top); };
    var g = '';
    for (var i = 0; i <= 4; i++) { var v = top * i / 4, yy = y(v); g += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + yy + '" y2="' + yy + '" class="gl"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end" class="ax">' + (v ? man(v) : '0') + '</text>'; }
    M.forEach(function (m, i) {
      var cx = L + pw * i + pw / 2, s = sale[m[0]] || 0, b = buy[m[0]] || 0;
      g += '<rect x="' + (cx - bw - 2) + '" y="' + y(s) + '" width="' + bw + '" height="' + Math.max(0, H - B - y(s)) + '" rx="4" class="bs"><title>' + m[1] + ' 매출 ' + won(s) + '원</title></rect>';
      g += '<rect x="' + (cx + 2) + '" y="' + y(b) + '" width="' + bw + '" height="' + Math.max(0, H - B - y(b)) + '" rx="4" class="bb"><title>' + m[1] + ' 매입 ' + won(b) + '원</title></rect>';
      g += '<text x="' + cx + '" y="' + (H - 9) + '" text-anchor="middle" class="ax">' + m[1] + '</text>';
    });
    var sum = M.map(function (m) { return m[1] + ' 매출 ' + won(sale[m[0]] || 0) + '원, 매입 ' + won(buy[m[0]] || 0) + '원'; }).join('. ');
    return '<svg class="lg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="최근 6개월 매출과 매입. ' + esc(sum) + '">' + g + '</svg>';
  }
  function vHome() {
    var B = balances(), t = today(), mon = t.slice(0, 7), pm = months(2)[0][0], sale = 0, buy = 0, saleP = 0, ar = 0, ap = 0, over = [], low = [], overSum = 0;
    S.docs.forEach(function (d) { if (!live(d)) return; var k = String(d.date).slice(0, 7); if (d.type === 'stmt') { if (k === mon) sale += num(d.sup); if (k === pm) saleP += num(d.sup); } if (d.type === 'rcpt' && k === mon) buy += num(d.sup); });
    Object.keys(B).forEach(function (id) { ar += Math.max(0, B[id].ar); ap += Math.max(0, B[id].ap); if (B[id].over > 0) { over.push([id, B[id]]); overSum += B[id].over; } });
    S.products.forEach(function (p) { if (live(p) && num(p.safe) > 0) { var s = stockOf(p.id); if (s < num(p.safe)) low.push([p, s]); } });
    var openQ = S.docs.filter(function (d) { return live(d) && d.type === 'quote' && d.st !== 'done'; });
    var openP = S.docs.filter(function (d) { return live(d) && d.type === 'po' && d.st !== 'done'; });
    var todo = [];
    over.sort(function (a, b) { return b[1].over - a[1].over; }).slice(0, 4).forEach(function (o) { var p = byId('partners', o[0]); todo.push('<button type="button" class="lg-todo red" data-act="pay-new" data-pid="' + esc(o[0]) + '" data-kind="in"><i>' + ico('alert') + '</i><span><b>연체 ' + won(o[1].over) + '원 · ' + esc(p ? p.name : '') + '</b><small>결제 기한 ' + o[1].overDays + '일 지남 → 눌러서 수금 등록</small></span></button>'); });
    if (openQ.length) { var qs = 0; openQ.forEach(function (d) { qs += num(d.total); }); todo.push('<a class="lg-todo blue" href="#sales"><i>' + ico('sales') + '</i><span><b>진행 중인 견적 ' + openQ.length + '건 · ' + man(qs) + '원</b><small>계약되면 한 번에 거래명세서로 바꿀 수 있습니다</small></span></a>'); }
    if (openP.length) todo.push('<a class="lg-todo blue" href="#buy"><i>' + ico('buy') + '</i><span><b>입고 대기 ' + openP.length + '건</b><small>물건을 받으면 입고 처리 → 재고가 늘어납니다</small></span></a>');
    low.slice(0, 3).forEach(function (x) { todo.push('<a class="lg-todo amber" href="#items"><i>' + ico('items') + '</i><span><b>재고 부족 · ' + esc(x[0].name) + '</b><small>현재 ' + won(x[1]) + esc(x[0].unit || '') + ' / 안전재고 ' + won(x[0].safe) + esc(x[0].unit || '') + '</small></span></a>'); });
    var first = !S.partners.length && !S.docs.length;
    var diff = saleP ? Math.round((sale - saleP) / saleP * 100) : null;
    return '<div class="lg-hello"><div><h3>' + esc(S.meta.name || '내 회사') + ' 장부</h3><p>받을 돈 <b>' + won(ar) + '원</b>' + (over.length ? ' · <span class="red">연체 ' + over.length + '곳</span>' : '') + ' · 챙길 일 ' + todo.length + '건</p></div>'
      + quickBar() + '</div>'
      + (first ? '<div class="lg-guide"><div><b>처음이세요? 3단계면 됩니다</b><ol><li><button type="button" class="lg-link" data-act="settings-co">회사 정보</button> 넣기 — 인쇄되는 문서에 들어갑니다</li><li><button type="button" class="lg-link" data-act="partner-new">거래처</button> 추가 — 엑셀에서 붙여넣어도 됩니다</li><li><button type="button" class="lg-link" data-act="doc-new" data-type="stmt">거래명세서</button> 쓰기 — 받을 돈이 자동 계산됩니다</li></ol></div>' + (mode === 'demo' ? '<button type="button" class="lg-btn" data-act="sample">예시 데이터로 둘러보기</button>' : '') + '</div>' : '')
      + '<div class="lg-kpi">'
      + kpi('sales', 'g', '이번 달 매출', man(sale) + '원', diff == null ? '공급가액 · 거래명세서 기준' : (diff >= 0 ? '<em class="up">' + ico('up') + '지난달 대비 +' + diff + '%</em>' : '<em class="dn">' + ico('down') + '지난달 대비 −' + Math.abs(diff) + '%</em>'))
      + kpi('pays', 'r', '받을 돈', man(ar) + '원', over.length ? '<em class="red">연체 ' + man(overSum) + '원 · ' + over.length + '곳</em>' : '연체 없음')
      + kpi('buy', 'b', '줄 돈', man(ap) + '원', '입고 기준 미지급')
      + kpi('items', 'a', '이번 달 매입', man(buy) + '원', low.length ? '<em class="amber">재고 부족 ' + low.length + '품목</em>' : '재고 부족 없음') + '</div>'
      + '<div class="lg-grid2"><section class="lg-card"><div class="lg-ch"><h3>매출과 매입</h3><span class="lg-leg"><i class="s"></i>매출<i class="b"></i>매입 · 최근 6개월, 공급가액</span></div>' + chart() + '</section>'
      + '<section class="lg-card"><div class="lg-ch"><h3>지금 챙길 일</h3>' + (todo.length ? '<span class="lg-pill">' + todo.length + '</span>' : '') + '</div>' + (todo.length ? '<div class="lg-todos">' + todo.join('') + '</div>' : '<div class="lg-allok">' + ico('check', 'big') + '<p>챙길 일이 없습니다.</p></div>') + '</section></div>'
      + '<section class="lg-card flush"><div class="lg-ch pad"><h3>최근 거래</h3><a class="lg-more" href="#sales">전체 보기 →</a></div>' + docTable(S.docs.filter(live).slice().sort(sortDoc).slice(0, 6), true) + '</section>';
  }
  function kpi(icon, tone, t, v, s) { return '<div class="lg-k"><i class="ic ' + tone + '">' + ico(icon) + '</i><span>' + t + '</span><b>' + v + '</b><small>' + s + '</small></div>'; }
  function sortDoc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.no < b.no ? 1 : -1); }
  function docTable(list, mini) {
    balances();
    if (!list.length) return empt('sales', '아직 거래가 없습니다', '견적서나 거래명세서를 쓰면 여기에 쌓입니다.', mini ? '' : '');
    return '<div class="lg-tw"><table class="lg-table"><thead><tr><th>날짜</th><th>번호</th><th>거래처</th><th>종류</th><th class="n">공급가액</th><th class="n">합계</th><th>상태</th></tr></thead><tbody>' + list.map(function (d) {
      var done = d.st === 'done';
      return '<tr class="lg-row' + (d.st === 'void' ? ' void' : '') + (done ? ' done' : '') + '" data-act="doc-open" data-id="' + esc(d.id) + '" tabindex="0"><td class="c-date">' + dot(d.date) + '</td><td class="c-no">' + esc(d.no) + '</td><td class="c-main"><b>' + esc(d.pname || '(거래처 없음)') + '</b><small class="c-meta">' + esc(DOCT[d.type].short) + ' · ' + esc(d.no) + ' · ' + dot(d.date) + '</small></td><td class="c-kind"><span class="lg-kind ' + d.type + '">' + esc(DOCT[d.type].short) + '</span></td><td class="n c-sup">' + won(d.sup) + '</td><td class="n c-amt"><b' + (done ? ' title="전환된 원본이라 목록 합계에서 제외"' : '') + '>' + won(d.total) + '</b></td><td class="c-st">' + badge(d) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  // ---------- 판매/구매 ----------
  function vDocs(side) {
    var f = filter[side], qq = filter.q.trim().toLowerCase(), types = side === 'sales' ? ['quote', 'stmt'] : ['rfq', 'po', 'rcpt'], mon = today().slice(0, 7);
    var B = balances(), all = S.docs.filter(function (d) { return types.indexOf(d.type) >= 0; });
    var chips = side === 'sales' ? [['all', '전체'], ['quote', '견적'], ['stmt', '거래명세서'], ['unpaid', '미수'], ['void', '취소']] : [['all', '전체'], ['rfq', '견적요청'], ['po', '발주'], ['rcpt', '입고'], ['open', '입고 대기'], ['void', '취소']];
    var list = all.filter(function (d) {
      if (f === 'void') return d.st === 'void'; if (d.st === 'void' && f !== 'all') return false;
      if (f === 'unpaid') return d.type === 'stmt' && d._rem > 0; if (f === 'open') return d.type === 'po' && d.st !== 'done';
      return f === 'all' || d.type === f;
    }).filter(function (d) { return !qq || hit(d.pname + ' ' + d.no + ' ' + d.memo + ' ' + (d.title || ''), qq); }).sort(sortDoc);
    var m1 = 0, m2 = 0, m3 = 0, n3 = 0;
    all.forEach(function (d) { if (!live(d)) return; if (side === 'sales') { if (d.type === 'stmt' && d.date.slice(0, 7) === mon) m1 += num(d.total); if (d.type === 'stmt') m2 += Math.max(0, d._rem || 0); if (d.type === 'quote' && d.st !== 'done') { m3 += num(d.total); n3++; } } else { if (d.type === 'rcpt' && d.date.slice(0, 7) === mon) m1 += num(d.total); if (d.type === 'po' && d.st !== 'done') { m3 += num(d.total); n3++; } } });
    if (side === 'buy') Object.keys(B).forEach(function (id) { m2 += Math.max(0, B[id].ap); });
    var lab = listMoneyLabel(list);
    return '<div class="lg-stats">' + (side === 'sales' ? stat('이번 달 거래명세서', won(m1) + '원', '부가세 포함') + stat('받을 돈', won(m2) + '원', '', m2 > 0 ? 'r' : '') + stat('진행 중 견적', n3 + '건', won(m3) + '원')
        : stat('이번 달 입고', won(m1) + '원', '부가세 포함') + stat('줄 돈', won(m2) + '원', '', m2 > 0 ? 'b' : '') + stat('입고 대기 발주', n3 + '건', won(m3) + '원')) + '</div>'
      + '<div class="lg-toolbar"><div class="lg-chips" role="group" aria-label="보기">' + chips.map(function (c) { return '<button type="button" data-act="filter" data-side="' + side + '" data-v="' + c[0] + '" aria-pressed="' + (f === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>'
      + search('거래처·번호·메모 검색') + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="sm-open">' + ico('up') + '파일로 등록</button>' + (side === 'sales'
        ? '<button type="button" class="lg-btn" data-act="doc-new" data-type="quote">' + ico('plus') + '견적서</button><button type="button" class="lg-btn pri" data-act="doc-new" data-type="stmt">' + ico('plus') + '거래명세서</button>'
        : '<button type="button" class="lg-btn" data-act="doc-new" data-type="rfq">' + ico('plus') + '견적요청서</button><button type="button" class="lg-btn" data-act="doc-new" data-type="po">' + ico('plus') + '발주서</button><button type="button" class="lg-btn pri" data-act="doc-new" data-type="rcpt">' + ico('plus') + '입고</button>') + '</div></div>'
      + '<section class="lg-card flush"><div class="lg-ch pad"><h3>' + lab.count + '</h3><span class="lg-mute">' + lab.sumText + '</span></div>'
      + (list.length ? docTable(list) : empt(side, all.length ? '조건에 맞는 문서가 없습니다' : (side === 'sales' ? '첫 견적서나 거래명세서를 써 보세요' : '첫 발주서를 써 보세요'), all.length ? '보기나 검색어를 바꿔 보세요.' : '', '')) + '</section>';
  }

  // ---------- 거래처 ----------
  function vPartners() {
    var B = balances(), qq = filter.q.trim().toLowerCase(), all = S.partners.filter(live);
    var list = all.filter(function (p) { return !qq || hit(p.name + ' ' + p.brn + ' ' + p.ceo + ' ' + p.tel + ' ' + String(p.brn || '').replace(/-/g, '') + ' ' + String(p.tel || '').replace(/-/g, ''), qq); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    var ar = 0, ap = 0, ov = 0; all.forEach(function (p) { var b = B[p.id] || {}; ar += Math.max(0, b.ar || 0); ap += Math.max(0, b.ap || 0); if (b.over > 0) ov++; });
    return '<div class="lg-stats">' + stat('거래처', all.length + '곳', '') + stat('받을 돈 합계', won(ar) + '원', ov ? '연체 ' + ov + '곳' : '연체 없음', ov ? 'r' : '') + stat('줄 돈 합계', won(ap) + '원', '') + '</div>'
      + '<div class="lg-toolbar">' + search('상호·사업자번호·대표자·전화 검색') + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="gcontact">구글 주소록</button><button type="button" class="lg-btn" data-act="imp-open">한 번에 등록 (엑셀·등록증)</button><button type="button" class="lg-btn pri" data-act="partner-new">' + ico('plus') + '거래처</button></div></div>'
      + '<section class="lg-card flush">' + (list.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>상호</th><th>구분</th><th>사업자번호</th><th>전화</th><th class="n">받을 돈</th><th class="n">줄 돈</th><th>상태</th></tr></thead><tbody>' + list.map(function (p) {
        var b = B[p.id] || {ar: 0, ap: 0, over: 0};
        return '<tr class="lg-row" data-act="partner-view" data-id="' + esc(p.id) + '" tabindex="0"><td class="c-main"><b>' + esc(p.name) + '</b><small class="c-meta">' + esc(ENC.partners.kind[p.kind] || '') + (p.tel ? ' · ' + esc(p.tel) : '') + '</small>' + (p.ceo ? '<small class="c-sub">' + esc(p.ceo) + '</small>' : '') + '</td><td class="c-kind">' + esc(ENC.partners.kind[p.kind] || '') + '</td><td class="c-no">' + esc(p.brn || '—') + '</td><td class="c-date">' + esc(p.tel || '—') + '</td>'
          + '<td class="n c-amt">' + (b.ar > 0 ? '<b>' + won(b.ar) + '</b>' : '<span class="lg-dim">0</span>') + '</td><td class="n c-sup">' + (b.ap > 0 ? won(b.ap) : '<span class="lg-dim">0</span>') + '</td><td class="c-st">' + (b.over > 0 ? '<span class="lg-b red">연체 ' + man(b.over) + '</span>' : b.ar > 0 ? '<span class="lg-b amber">미수</span>' : '<span class="lg-b gray">정상</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : empt('partners', all.length ? '검색 결과가 없습니다' : '거래처가 없습니다', all.length ? '' : '하나씩 추가하거나, 엑셀 표를 복사해 한 번에 붙여넣으세요.', all.length ? '' : '<button type="button" class="lg-btn pri" data-act="partner-new">' + ico('plus') + '거래처 추가</button>')) + '</section>';
  }

  // ---------- 품목 ----------
  function vItems() {
    var qq = filter.q.trim().toLowerCase(), all = S.products.filter(live);
    var list = all.filter(function (p) { return !qq || hit(p.name + ' ' + p.code + ' ' + p.spec, qq); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    var FD = {}, DD = {}; S.docs.forEach(function (d) { if (live(d)) DD[d.id] = d.date; }); S.lines.forEach(function (l) { var dt = DD[l.did]; if (l.prod && dt && (!FD[l.prod] || dt < FD[l.prod])) FD[l.prod] = dt; });
    var CO = costing(), ST = prodStats(), val = 0, lowN = 0; all.forEach(function (p) { var s = stockOf(p.id); val += Math.max(0, s) * CO.avg(p.id); if (num(p.safe) > 0 && s < num(p.safe)) lowN++; });
    return '<div class="lg-stats">' + stat('품목', all.length + '개', '') + stat('재고 금액', won(val) + '원', '평균 원가 기준 (입고 단가 이동평균)') + stat('재고 부족', lowN + '품목', '안전재고보다 적음', lowN ? 'a' : '') + '</div>'
      + '<div class="lg-toolbar">' + search('품명·코드·규격 검색') + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="pb-open">' + ico('dl', 'up') + '단가표 불러오기</button><button type="button" class="lg-btn" data-act="paste" data-tab="products">엑셀에서 붙여넣기</button><button type="button" class="lg-btn pri" data-act="item-new">' + ico('plus') + '품목</button></div></div>'
      + '<section class="lg-card flush">' + (list.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>일자</th><th class="n">No</th><th>코드</th><th>품명</th><th>규격</th><th>단위</th><th class="n">판매 단가</th><th class="n">매입 단가</th><th class="n">현재고</th><th class="n c-x">판매량</th><th class="n c-x">구매량</th><th>상태</th></tr></thead><tbody>' + list.map(function (p, pi) {
        var s = stockOf(p.id), lowS = num(p.safe) > 0 && s < num(p.safe), pl = pbLast(p.id);
        var at = p.at || FD[p.id] || '';
        return '<tr class="lg-row" data-act="item-edit" data-id="' + esc(p.id) + '" tabindex="0"><td class="c-date">' + (at ? dot(at) + (p.at ? '' : '<small class="c-sub" title="등록일이 없어 첫 거래일을 보여 줍니다">첫 거래</small>') : '—') + '</td><td class="n c-no">' + (pi + 1) + '</td><td class="c-no">' + esc(p.code || '—') + '</td><td class="c-main"><b>' + esc(p.name) + '</b><small class="c-meta">' + (p.code ? esc(p.code) + ' · ' : '') + (p.spec ? esc(p.spec) + ' · ' : '') + '판매 ' + won(p.price) + '원 · 매입 ' + won(p.cost) + '원 · 판매량 ' + qn((ST[p.id] || {}).sold || 0) + ' · 구매량 ' + qn((ST[p.id] || {}).bought || 0) + (pl.sale || pl.buy ? ' · 결정 ' + esc((pl.sale && pl.buy ? (pl.sale.date > pl.buy.date ? pl.sale : pl.buy) : (pl.sale || pl.buy)).date) : '') + '</small></td><td class="c-no">' + esc(p.spec || '—') + '</td><td class="c-no">' + esc(p.unit || '') + '</td><td class="n c-date">' + won(p.price) + (pl.sale ? '<small class="c-sub">' + esc(pl.sale.date) + '</small>' : '') + '</td><td class="n c-sup">' + won(p.cost) + (pl.buy ? '<small class="c-sub">' + esc(pl.buy.date) + '</small>' : '') + '</td><td class="n c-amt"><b>' + won(s) + '</b></td><td class="n c-x">' + qn((ST[p.id] || {}).sold || 0) + '</td><td class="n c-x">' + qn((ST[p.id] || {}).bought || 0) + '</td><td class="c-st">' + (s < 0 ? '<span class="lg-b red">마이너스</span>' : lowS ? '<span class="lg-b amber">부족</span>' : '<span class="lg-b gray">정상</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : empt('items', all.length ? '검색 결과가 없습니다' : '품목이 없습니다', all.length ? '' : '품목 없이 거래명세서에 품명을 직접 써도 됩니다. 재고를 관리하려면 품목을 추가하세요.', all.length ? '' : '<button type="button" class="lg-btn pri" data-act="item-new">' + ico('plus') + '품목 추가</button>')) + '</section>';
  }

  // ---------- 수금·지급 ----------
  function vPays() {
    var qq = filter.q.trim().toLowerCase(), mon = today().slice(0, 7);
    var list = S.pays.filter(function (p) { return (!qq || hit(p.pname + ' ' + p.memo + ' ' + p.method, qq)); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var tin = 0, tout = 0; S.pays.forEach(function (p) { if (!live(p) || String(p.date).slice(0, 7) !== mon) return; if (p.kind === 'in') tin += num(p.amt); else tout += num(p.amt); });
    return '<div class="lg-stats">' + stat('이번 달 수금', won(tin) + '원', '', 'g') + stat('이번 달 지급', won(tout) + '원', '', 'b') + stat('차이', won(tin - tout) + '원', '수금 − 지급') + '</div>'
      + '<div class="lg-toolbar">' + search('거래처·방법·메모 검색') + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="bank-open">' + ico('dl', 'up') + '은행 내역 올리기</button><button type="button" class="lg-btn" data-act="sm-open">' + ico('up') + '파일로 등록</button><button type="button" class="lg-btn" data-act="pay-new" data-kind="out">' + ico('plus') + '지급</button><button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in">' + ico('plus') + '수금</button></div></div>'
      + '<section class="lg-card flush">' + (list.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>날짜</th><th>구분</th><th>거래처</th><th>방법</th><th class="n">금액</th><th>메모</th></tr></thead><tbody>' + list.map(function (p) {
        return '<tr class="lg-row' + (p.st === 'void' ? ' void' : '') + '" data-act="pay-edit" data-id="' + esc(p.id) + '" tabindex="0"><td class="c-date">' + dot(p.date) + '</td><td class="c-kind">' + (p.st === 'void' ? '<span class="lg-b gray">취소</span>' : '<span class="lg-b ' + (p.kind === 'in' ? 'green' : 'blue') + '">' + (p.kind === 'in' ? '수금' : '지급') + '</span>') + '</td><td class="c-main"><b>' + esc(p.pname) + '</b><small class="c-meta">' + dot(p.date) + ' · ' + esc(p.method || '') + (p.memo ? ' · ' + esc(p.memo) : '') + '</small></td><td class="c-no">' + esc(p.method || '') + '</td><td class="n c-amt"><b class="' + (p.kind === 'in' ? 'in' : 'out') + '">' + (p.kind === 'in' ? '+' : '−') + won(p.amt) + '</b></td><td class="c-sup lg-memo">' + esc(p.memo || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : empt('pays', '수금·지급 기록이 없습니다', '돈이 들어오거나 나가면 기록하세요. 받을 돈·줄 돈이 자동으로 줄어듭니다.', '<button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in">' + ico('plus') + '수금 등록</button>')) + '</section>';
  }

  // ---------- 설정 ----------
  function vSettings() {
    var m = S.meta;
    return '<div class="lg-grid2 set"><section class="lg-card"><div class="lg-ch"><h3>우리 회사 정보</h3><span class="lg-mute">인쇄되는 문서의 공급자 칸에 들어갑니다</span></div><form id="lg-co-form" class="lg-form">'
      + fld('name', '상호(회사명)', m.name, 'required maxlength="60"') + fld('brn', '사업자등록번호', m.brn, 'inputmode="numeric" maxlength="12" placeholder="000-00-00000"') + fld('ceo', '대표자', m.ceo, 'maxlength="30"')
      + fld('tel', '전화', m.tel, 'maxlength="30"') + fld('addr', '사업장 주소', m.addr, 'maxlength="120"', 'wide') + fld('biz', '업태', m.biz, 'maxlength="40"') + fld('item', '종목', m.item, 'maxlength="40"')
      + fld('email', '이메일', m.email, 'type="email" maxlength="80"') + fld('bank', '입금 계좌 (문서에 표시)', m.bank, 'maxlength="60" placeholder="예: OO은행 123-456-7890 (예금주)"', 'wide')
      + '<label class="wide lg-chk sm"><input type="checkbox" id="lg-co-seal"' + (sealWant() ? ' checked' : '') + '><span>문서에 날인 찍기</span></label>'
      + '<label class="wide lg-chk sm"><input type="checkbox" id="lg-co-blank"' + ((S.meta || {}).blankmark !== 'off' ? ' checked' : '') + '><span>인쇄·PDF에서 빈 칸을 연한 노랑으로 표시 (손으로 쓸 칸)</span></label>'
      + '<div class="lg-fa"><button class="lg-btn pri" type="submit">회사 정보 저장</button></div></form></section>'
      + '<section class="lg-card"><div class="lg-ch"><h3>날인</h3><span class="lg-mute">구글 드라이브 장부 폴더(체험은 이 브라우저)에만 저장</span></div>'
      + '<p id="lg-seal-setpv" class="lg-sealpv">' + (sealSafeDataUrl(sealDataUrl) ? '<img src="' + sealSafeDataUrl(sealDataUrl) + '" alt="날인 미리보기" width="96" height="96">' : '<span class="lg-mute">등록된 날인 없음</span>') + '</p>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="seal-change">바꾸기</button>' + (sealHave() ? '<button type="button" class="lg-btn danger" data-act="seal-del">지우기</button>' : '') + '</div></section>'
      + '<section class="lg-card"><div class="lg-ch"><h3>저장 위치와 내보내기</h3></div>' + (mode === 'sheet'
        ? '<div class="lg-where">' + ico('sheet', 'big') + '<div><b>' + esc(sheetName) + '</b><p>내 구글 드라이브 "' + FOLDER + '" 폴더의 구글 시트. 도구박스 서버에는 장부 내용이 저장되지 않습니다.</p></div></div><div class="lg-acts col"><a class="lg-btn" href="https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit" target="_blank" rel="noopener">구글 시트 열기 ↗</a><button type="button" class="lg-btn" data-act="xlsx">엑셀 파일로 받기</button><button type="button" class="lg-btn" data-act="switch">다른 장부 열기</button><button type="button" class="lg-btn" data-act="wipe">이 브라우저에서 지우고 나가기</button></div><p class="lg-mute">시트에서 직접 고쳐도 됩니다. 단, 1행 제목 줄과 ID 열은 바꾸지 마세요.</p><p class="lg-mute">빠른 화면 표시를 위해 장부 사본과 구글 연결 정보가 이 브라우저에 남습니다. 공용 PC라면 다 쓴 뒤 "이 브라우저에서 지우고 나가기"를 누르세요(구글 시트 장부는 그대로 남습니다).</p>'
        : '<div class="lg-where warn">' + ico('alert', 'big') + '<div><b>체험 모드</b><p>이 브라우저에만 저장됩니다. 다른 기기에서는 보이지 않고, 브라우저 기록을 지우면 사라집니다.</p></div></div><div class="lg-acts col"><button type="button" class="lg-btn pri" data-act="migrate">구글 시트로 옮기기 (추천)</button><button type="button" class="lg-btn" data-act="xlsx">엑셀 파일로 받기</button><button type="button" class="lg-btn danger" data-act="demo-reset">체험 데이터 지우기</button></div>') + '<p class="lg-mute" style="margin-top:10px">공용 PC라면 다 쓴 뒤 아래를 누르세요. 출퇴근·근로계약 링크 열쇠, 사진대지 링크, 쓰던 임시저장이 이 브라우저에서 지워집니다(장부 데이터·구글 시트는 그대로).</p><div class="lg-acts"><button type="button" class="lg-btn" data-act="local-wipe">이 기기에 남은 링크·임시저장 지우기</button></div></section>' + aiSettingsHtml() + '</div>';
  }
  function aiSettingsHtml() {
    var AI = window.DgbLedgerAi, has = AI && AI.hasKey(lsGet);
    var notice = AI ? AI.NOTICE : '';
    var limit = AI ? AI.LIMIT_NOTE : '';
    return '<section class="lg-card lg-ai-set"><div class="lg-ch"><h3>AI 자동 입력 (선택)</h3><span class="lg-mute">사진·PDF로 전표 초안 · 키는 이 브라우저에만</span></div>'
      + '<p class="lg-ai-note">' + esc(notice) + '</p>'
      + '<p class="lg-mute">' + esc(limit) + ' <a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noopener">무료 등급 한도 ↗</a> · <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio에서 무료 키 발급 ↗</a></p>'
      + '<p class="lg-mute">전표 화면의 "AI로 채우기"는 JPG·PNG·HEIC·PDF만 읽습니다. 엑셀·워드는 판매·구매의 "파일로 등록"을 쓰세요. 키를 넣지 않아도 장부는 지금과 같이 동작합니다.</p>'
      + '<form id="lg-ai-form" class="lg-form" autocomplete="off">'
      + '<label class="wide"><span>Gemini API 키</span><input name="aikey" type="password" maxlength="200" autocomplete="off" spellcheck="false" placeholder="' + (has ? '저장됨 — 바꾸려면 새 키를 붙여 넣으세요' : 'AIza… 또는 AQ. 로 시작하는 키 붙여 넣기') + '"></label>'
      + '<p id="lg-ai-keyst" class="lg-mute wide">' + (has ? '이 브라우저에 키가 있습니다. 구글 시트와 도구박스 서버에는 저장하지 않습니다.' : '키가 없습니다. 없어도 직접 입력·저장은 그대로입니다.') + '</p>'
      + '<div class="lg-acts wide"><button type="submit" class="lg-btn pri">키 저장</button><button type="button" class="lg-btn" data-act="ai-test">연결 확인</button>'
      + (has ? '<button type="button" class="lg-btn danger" data-act="ai-del">키 지우기</button>' : '')
      + '</div></form></section>';
  }
  function aiKeyStatus(t, bad) { var el = $('#lg-ai-keyst'); if (!el) { toast(t, bad); return; } el.textContent = t; el.className = bad ? 'lg-mute bad' : 'lg-mute ok'; }
  function aiSaveKey(form) {
    var AI = window.DgbLedgerAi; if (!AI) return;
    var v = AI.cleanKey ? AI.cleanKey(form.aikey && form.aikey.value || '') : (form.aikey && form.aikey.value || '').trim();
    if (!v) return aiKeyStatus('키를 붙여 넣은 뒤 저장하세요.', true);
    var bad = AI.keyProblem(v); if (bad) return aiKeyStatus(bad, true);
    if (!AI.saveKey(lsSet, v)) return aiKeyStatus('이 브라우저에 키를 저장하지 못했습니다. 저장 공간을 확인해 주세요.', true);
    form.aikey.value = '';
    render();
    toast('AI 키를 이 브라우저에만 저장했습니다.');
  }
  function aiTestKey() {
    var AI = window.DgbLedgerAi; if (!AI) return;
    var input = $('#lg-ai-form') && $('#lg-ai-form').elements.aikey;
    var typed = input && (AI.cleanKey ? AI.cleanKey(input.value) : input.value.trim());
    var key = typed || AI.readKey(lsGet);
    if (!key) return aiKeyStatus(AI.NOKEY_MSG, true);
    var problem = AI.keyProblem(key); if (problem) return aiKeyStatus(problem, true);
    aiKeyStatus('Google Gemini에 연결 확인 중…', false);
    AI.ping(key, fetch).then(function (r) {
      var tail = typed && typed !== AI.readKey(lsGet) ? ' 이 키는 아직 저장 전입니다. "키 저장"을 눌러야 남습니다.' : '';
      aiKeyStatus((r.message || '') + tail, !r.ok);
    });
  }
  function aiDeleteKey() {
    var AI = window.DgbLedgerAi; if (!AI || !AI.hasKey(lsGet)) return;
    if (!confirm('이 브라우저에 저장된 Gemini 키를 지울까요? 구글 시트의 장부는 그대로입니다.')) return;
    AI.forgetKey(lsDel);
    render();
    toast('AI 키를 지웠습니다.');
  }
  function fld(k, label, v, attr, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span><input name="' + k + '" value="' + esc(v) + '" ' + (attr || '') + '></label>'; }

  // ---------- 모달 공통 (가운데 창 / 오른쪽 서랍) ----------
  var lastFocus = null;
  function openModal(html, wide, drawer) {
    var m = $('#lg-modal'); lastFocus = document.activeElement; closeMenu();
    m.className = 'lg-modal' + (drawer ? ' drawer' : '');
    m.innerHTML = '<div class="lg-dlg' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>'; m.hidden = false; document.body.classList.add('lg-lock');
    var f = m.querySelector('[autofocus]') || m.querySelector(drawer ? '.lg-x' : 'input,select,textarea,button'); if (f) try { f.focus({preventScroll: true}); } catch (e) {}
    setTimeout(function () { $$('form[id]', m).forEach(draftWire); dlgSizeWire(m.querySelector('.lg-dlg'), drawer); }, 0);
  }
  // ---------- 창 크기 바꾸기 (2026-11-19, 모든 작성·보기 창 공통) ----------
  // 오른쪽 끝·아래 끝·오른쪽 아래 모서리를 끌면 창 크기가 바뀐다. 모서리를 두 번 누르면 원래 크기. 이 브라우저에 창 종류별로 기억한다.
  function dlgSizeKey(d) { return 'dgb-ledger-dlgsz:' + (d.classList.contains('lg-pvon') ? 'pv' : d.classList.contains('embed') ? 'em' : d.classList.contains('wide') ? 'w' : 'n'); }
  function dlgSizeApply(d, w, h) {
    var vw = window.innerWidth - 16;
    if (w) { w = Math.max(360, Math.min(vw, Math.round(w))); d.style.maxWidth = 'none'; d.style.width = w + 'px'; } else { d.style.maxWidth = ''; d.style.width = ''; }
    if (h) { h = Math.max(280, Math.min(window.innerHeight - 16, Math.round(h))); d.style.height = h + 'px'; d.style.maxHeight = 'none'; d.style.overflow = 'auto'; } else { d.style.height = ''; d.style.maxHeight = ''; d.style.overflow = ''; }
    d.classList.toggle('lg-dsized', !!(w || h)); dlgRzPlace(d);
  }
  function dlgRzPlace(d) { // 높이를 정해 창 안이 스크롤될 때도 손잡이가 창 끝에 붙어 있게 한다
    var sc = d.scrollHeight > d.clientHeight + 1, t = sc ? d.scrollTop : 0;
    $$('.lg-dlgrz', d).forEach(function (g) { if (g.parentNode !== d) return; var k = g.getAttribute('data-rz'); if (k === 'e') { g.style.top = (t + 18) + 'px'; g.style.bottom = 'auto'; g.style.height = Math.max(40, (sc ? d.clientHeight : d.scrollHeight) - 36) + 'px'; } else { g.style.bottom = (-t + (k === 's' ? -4 : 0)) + 'px'; } });
  }
  function dlgSizeWire(d, drawer) {
    if (!d || drawer || d._szOn || window.innerWidth < 700) return; d._szOn = true;
    try { var o = JSON.parse(lsGet(dlgSizeKey(d)) || 'null'); if (o && (o.w || o.h)) dlgSizeApply(d, o.w, o.h); } catch (e) {}
    [['e', '창 너비 바꾸기 (끌기)'], ['s', '창 높이 바꾸기 (끌기)'], ['se', '창 크기 바꾸기 (끌기, 두 번 누르면 원래 크기)']].forEach(function (a) {
      var g = document.createElement('div'); g.className = 'lg-dlgrz ' + a[0]; g.setAttribute('data-rz', a[0]); g.setAttribute('aria-label', a[1]); g.title = a[1]; d.appendChild(g);
    });
    var st = null; dlgRzPlace(d);
    d.addEventListener('scroll', function () { dlgRzPlace(d); });
    if (window.ResizeObserver) try { new ResizeObserver(function () { dlgRzPlace(d); }).observe(d); } catch (x) {}
    d.addEventListener('pointerdown', function (e) {
      var g = e.target.closest && e.target.closest('.lg-dlgrz'); if (!g || g.parentNode !== d || e.button > 0) return;
      e.preventDefault(); var r = d.getBoundingClientRect(); st = {k: g.getAttribute('data-rz'), x: e.clientX, y: e.clientY, w: r.width, h: r.height, g: g};
      g.classList.add('on'); try { g.setPointerCapture(e.pointerId); } catch (x) {}
    });
    d.addEventListener('pointermove', function (e) {
      if (!st) return; var k = st.k, w = null, h = null;
      if (k !== 's') w = st.w + 2 * (e.clientX - st.x); // 창이 가운데 있어 양쪽으로 같이 늘어난다
      if (k !== 'e') h = st.h + (e.clientY - st.y);
      dlgSizeApply(d, w != null ? w : (d.style.width ? parseFloat(d.style.width) : null), h != null ? h : (d.style.height ? parseFloat(d.style.height) : null));
    });
    function end() { if (!st) return; st.g.classList.remove('on'); st = null; lsSet(dlgSizeKey(d), JSON.stringify({w: parseFloat(d.style.width) || 0, h: parseFloat(d.style.height) || 0})); window.dispatchEvent(new Event('resize')); }
    d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
    // 창 옮기기: 창 제목 줄(빈 곳)을 끌면 창이 따라 움직인다. 제목 줄을 두 번 누르면 가운데로.
    var mvw = null;
    function mvOk(e) { var h = e.target.closest && e.target.closest('.lg-dh,.lg-pvh'); if (!h || !d.contains(h)) return null; if (e.target.closest('button,a,input,select,textarea,label,[contenteditable="true"],[role="button"]')) return null; return h; }
    d.addEventListener('pointerdown', function (e) { if (e.button > 0 || !mvOk(e)) return; var m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(d.style.transform || ''); mvw = {x: e.clientX, y: e.clientY, x0: m ? +m[1] : 0, y0: m ? +m[2] : 0, on: false}; document.addEventListener('pointermove', mvMove); document.addEventListener('pointerup', mvUp); });
    // 문서 전체에 거는 이벤트는 끄는 동안만 붙였다가 놓으면 뗀다(창을 여닫아도 쌓이지 않게, Grok 6차)
    function mvOff() { document.removeEventListener('pointermove', mvMove); document.removeEventListener('pointerup', mvUp); }
    function mvMove(e) {
      if (!mvw || !d.isConnected) { mvOff(); return; } var dx = e.clientX - mvw.x, dy = e.clientY - mvw.y;
      if (!mvw.on) { if (Math.abs(dx) + Math.abs(dy) < 5) return; mvw.on = true; d.classList.add('lg-dmoving'); }
      e.preventDefault(); var nx = mvw.x0 + dx, ny = mvw.y0 + dy;
      d.style.transform = 'translate(' + Math.round(nx) + 'px,' + Math.round(Math.max(-40, ny)) + 'px)';
    }
    function mvUp() { mvOff(); if (!mvw) return; var was = mvw.on; mvw = null; d.classList.remove('lg-dmoving'); if (was) { var r = d.getBoundingClientRect(); if (r.right < 80 || r.left > window.innerWidth - 80) d.style.transform = ''; } }
    d.addEventListener('dblclick', function (e) { if (mvOk(e)) { d.style.transform = ''; return; } });
    d.addEventListener('dblclick', function (e) { var g = e.target.closest && e.target.closest('.lg-dlgrz'); if (!g || g.parentNode !== d) return; dlgSizeApply(d, null, null); try { localStorage.removeItem(dlgSizeKey(d)); } catch (x) {} window.dispatchEvent(new Event('resize')); toast('창을 원래 크기로 돌렸습니다.'); });
  }
  // ---------- 임시저장 (2026-11-18) ----------
  // 작성 창에서 쓰던 내용은 이 브라우저에만 자동으로 임시저장한다. 저장(등록)에 성공하면 지운다. 14일 지나면 버린다.
  // 주민번호·계좌·비밀번호·키 같은 칸은 담지 않는다.
  var DRAFT_PFX = 'dgb-ledger-draft:', DRAFT_DAYS = 14, DRAFT_NO = /주민|외국인등록|rrn|ssn|resident|계좌|acct|account|bank|card|카드|비밀|passw|pwd|\bpw\b|pin\b|otp|cvc|cvv|csc|apikey|api.?key|token|열쇠|secret|인증번호|생년월일|birth|passport|여권|면허|cc-(number|csc|exp)|one-time-code/i, DRAFT_VAL_NO = /\d{6}\s*-?\s*[1-8]\d{6}|\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/;
  function draftKey(f) { if (!f || !f.id) return ''; return DRAFT_PFX + (mode || 'x') + ':' + (sheetId || '') + ':' + (f.getAttribute('data-draft') || (f.id + ':' + (f.getAttribute('data-id') || 'new'))); }
  function draftSafe(el) { return !DRAFT_NO.test([el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.getAttribute('autocomplete')].join(' ')); }
  function draftSnap(f) {
    if (f.id === 'lg-df') { var k = captureDoc() || {}; k.pid = f.pid ? f.pid.value : ''; k.pics = f.elements.pics ? f.elements.pics.value : ''; k.sealon = f.sealon ? f.sealon.checked : null; return {doc: k}; }
    var v = {}; $$('input,select,textarea', f).forEach(function (e) { if (!e.name || e.type === 'file' || e.type === 'password' || e.type === 'hidden' || !draftSafe(e) || DRAFT_VAL_NO.test(e.value || '')) return; v[e.name] = (e.type === 'checkbox' || e.type === 'radio') ? (e.type === 'radio' ? (e.checked ? e.value : (v[e.name] || '')) : e.checked) : e.value; });
    return {v: v};
  }
  function draftLoad(f) { try { var o = JSON.parse(lsGet(draftKey(f)) || 'null'); if (!o || !o.t || Date.now() - o.t > DRAFT_DAYS * 864e5) return null; return o; } catch (e) { return null; } }
  function draftDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  setTimeout(function () { draftPurge(); }, 3000);
  function draftPurge() { try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf(DRAFT_PFX) === 0) { var o = null; try { o = JSON.parse(localStorage.getItem(k)); } catch (e) {} if (!o || Date.now() - (o.t || 0) > DRAFT_DAYS * 864e5) localStorage.removeItem(k); } } } catch (e) {} }
  function draftFlush(f) { // 처음 열었을 때와 달라졌을 때만 남긴다
    if (!f || !f._draftBase || f._draftBusy || !f.isConnected) return false;
    var cur = JSON.stringify(draftSnap(f)); if (cur === f._draftBase) return false;
    var o = JSON.parse(cur); o.t = Date.now(); return lsSet(draftKey(f), JSON.stringify(o));
  }
  function draftApply(f, o) {
    if (o.doc) { restoreDoc(o.doc, o.doc.pid || (f.pid ? f.pid.value : '')); if (f.elements.pics && o.doc.pics != null) { f.elements.pics.value = o.doc.pics; if (f._picPaint) f._picPaint(); } if (f.pid) f.pid.dispatchEvent(new Event('change', {bubbles: true})); }
    else Object.keys(o.v || {}).forEach(function (n) { $$('[name="' + n.replace(/"/g, '') + '"]', f).forEach(function (e) { if (e.type === 'checkbox') e.checked = !!o.v[n]; else if (e.type === 'radio') e.checked = e.value === o.v[n]; else e.value = o.v[n]; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }); });
    $$('.l-pic', f).forEach(function (h) { var tr = h.closest('tr'); if (tr && h.value && !$('.l-pict', tr)) linePicSet(tr, h.value); });
  }
  function draftWire(f) {
    if (!f || f._draftOn || !f.id || f.id === 'lg-ai-form') return; f._draftOn = true;
    var tmr = null, old = draftLoad(f);
    setTimeout(function () { if (f.isConnected) f._draftBase = JSON.stringify(draftSnap(f)); }, 700); // 창을 연 직후 자동으로 채우는 값은 바뀐 것으로 치지 않는다
    function save() { clearTimeout(tmr); tmr = setTimeout(function () { draftFlush(f); }, 800); }
    f.addEventListener('input', save); f.addEventListener('change', save);
    f.addEventListener('submit', function () { f._draftBusy = true; var k = draftKey(f); setTimeout(function () { if (!f.isConnected) draftDel(k); else f._draftBusy = false; }, 0); }, true);
    if (old) {
      var when = new Date(old.t), bar = document.createElement('div'); bar.className = 'wide lg-draftbar'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>' + (when.getMonth() + 1) + '.' + when.getDate() + ' ' + String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0') + '에 쓰던 내용이 임시저장되어 있습니다.</span><button type="button" class="lg-btn sm pri" data-dr="load">불러오기</button><button type="button" class="lg-btn sm" data-dr="drop">지우기</button>';
      f.insertBefore(bar, f.firstChild);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-dr]'); if (!b) return;
        if (b.getAttribute('data-dr') === 'load') { draftApply(f, old); toast('임시저장한 내용을 불러왔습니다. 저장을 눌러야 장부에 들어갑니다.'); }
        else { draftDel(draftKey(f)); toast('임시저장한 내용을 지웠습니다.'); }
        bar.remove();
      });
    }
  }
  function closeModal() { var m = $('#lg-modal'); if (!m || m.hidden) return; var kept = false; $$('form[id]', m).forEach(function (f) { if (draftFlush(f)) kept = true; }); if (kept) setTimeout(function () { toast('쓰던 내용을 이 브라우저에 임시저장했습니다. 다시 열면 불러올 수 있습니다.'); }, 0); m.hidden = true; m.innerHTML = ''; document.body.classList.remove('lg-lock'); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) try { lastFocus.focus({preventScroll: true}); } catch (e) {} if (onModalClose) { var oc = onModalClose; onModalClose = null; setTimeout(oc, 0); } }
  // ---------- 장부 안에서 쓰는 업무 서식 (2026-11-19): 근로계약서·출퇴근·사진대지를 새 창 대신 장부 창 안에서 연다 ----------
  var onModalClose = null, EMBED_NM = {'/labor-contract/': '근로계약서', '/attend/': '출퇴근·출력일보', '/photo-sheet/': '사진대지'};
  function embedUrl(u) { var p = String(u).split('#'), b = p[0]; return b + (b.indexOf('?') >= 0 ? '&' : '?') + 'embed=1' + (p.length > 1 ? '#' + p.slice(1).join('#') : ''); }
  function embedTool(url, title, after) {
    try { hrPrefill(); } catch (e) {}
    var path = String(url).replace(/[?#].*$/, ''), nm = title || EMBED_NM[path] || '업무 서식';
    openModal(dlgHead(esc(nm), '장부 안에서 작성 · 다 쓰면 [닫기]를 누르면 장부에 반영됩니다') + '<iframe class="lg-embed-fr" src="' + esc(embedUrl(url)) + '" title="' + esc(nm) + '"></iframe><div class="lg-fa"><a class="lg-btn" href="' + esc(url) + '" target="_blank" rel="noopener" data-noembed>새 창으로 ↗</a><button type="button" class="lg-btn pri" data-act="close">닫기</button></div>', true);
    var dl = $('#lg-modal .lg-dlg'); if (dl) dl.classList.add('embed');
    onModalClose = function () { try { psSync(); } catch (e) {} try { hrSync(); } catch (e) {} render(); if (after) after(); };
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.hasAttribute('data-noembed') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var h = a.getAttribute('href') || '', path = h.replace(/[?#].*$/, ''); if (!EMBED_NM[path] || !a.closest('#lg, #lg-modal')) return;
    e.preventDefault(); embedTool(h);
  }, true);
  window.addEventListener('storage', function (e) { if (e.key === 'dgb-ps-log' && mode) { try { psSync(); } catch (x) {} } });
  // 금액 칸은 어디서든 쓰는 동안 1,000,000처럼 쉼표 (2026-11-19). 이미 lg-num으로 처리하는 칸은 그대로 둔다.
  // 사업자번호·전화번호는 자릿수가 다 차면 하이픈을 넣는다 (Grok QA #162-5)
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || t.tagName !== 'INPUT' || !t.closest || !t.closest('#lg')) return;
    var nm = t.name || (t.dataset && t.dataset.k) || '';
    var f = /^(brn|pbrn)$/.test(nm) ? fBrn(t.value) : /^(tel|ptel|rtel|wtel|phone|mobile)$/.test(nm) ? fTel(t.value) : null;
    if (f != null && f !== t.value) t.value = f;
  }, true);
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || t.tagName !== 'INPUT' || t.classList.contains('lg-num') || !t.closest || !t.closest('#lg')) return;
    if (t.getAttribute('inputmode') !== 'numeric' || !/^(amt|pay|fee|sup|tax|total|price|cost|wage|w)$/.test(t.name || '') && !/^(w|a|g)$/.test(Object.keys(t.dataset || {})[0] || '')) return;
    if (/^(g)$/.test(Object.keys(t.dataset || {})[0] || '')) return; // 공수(0.5 같은 소수)는 그대로
    var n = String(t.value).replace(/[^\d]/g, ''), f = n ? (+n).toLocaleString('ko-KR') : '';
    if (f !== t.value) t.value = f;
  }, true);
  function dlgHead(t, sub) { return '<div class="lg-dh"><div><h3>' + t + '</h3>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button type="button" class="lg-x" data-act="close" aria-label="닫기">×</button></div>'; }
  function formVals(form) { var o = {}; $$('input,select,textarea', form).forEach(function (e) { if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim(); }); return o; }
  function err(form, t) { var e = $('.lg-err', form); if (e) { e.textContent = t; e.hidden = !t; } if (t) { busyOff(form); toast(t, true); try { (e || form).scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (x) {} } } // 오류가 폼 맨 아래에만 떠서 못 보는 일 막기 (Grok QA #162-7)
  function busyOff(form) { var b = form && form.querySelector && form.querySelector('button[type=submit][data-busy]'); if (b) { b.disabled = false; b.innerHTML = b.getAttribute('data-busy'); b.removeAttribute('data-busy'); } }
  document.addEventListener('submit', function (e) { // 저장을 누르면 바로 '저장 중…' 표시 (Grok QA #162-7)
    var f = e.target; if (!f || !f.closest || !f.closest('#lg, #lg-modal')) return; var b = f.querySelector('button[type=submit]'); if (!b || b.hasAttribute('data-busy')) return;
    b.setAttribute('data-busy', b.innerHTML); b.textContent = '저장 중…'; b.disabled = true; setTimeout(function () { if (b.isConnected) busyOff(f); }, 1500);
  }, true);

  // ---------- 거래처 편집 ----------
  function partnerForm(p, after) {
    p = p || {kind: 'sale', term: 30};
    openModal(dlgHead(p.id ? '거래처 수정' : '거래처 추가', '사업자등록증 사진·PDF를 올리면 칸이 자동으로 채워집니다') + '<form id="lg-pf" class="lg-form" data-id="' + esc(p.id || '') + '">'
      + '<div class="lg-brcbar wide">' + fileBtn('lg-pf-brc', 'image/*,application/pdf,.pdf', false, '사업자등록증으로 채우기') + '<span id="lg-pf-st" class="lg-mute">사진(JPG·PNG)·홈택스 PDF · 브라우저 안에서만 읽음</span></div>'
      + '<label><span>구분</span><select name="kind"><option value="sale"' + (p.kind === 'sale' ? ' selected' : '') + '>매출처 (파는 곳)</option><option value="buy"' + (p.kind === 'buy' ? ' selected' : '') + '>매입처 (사는 곳)</option><option value="both"' + (p.kind === 'both' ? ' selected' : '') + '>둘 다</option></select></label>'
      + fld('name', '상호 *', p.name, 'required maxlength="60" autofocus') + fld('brn', '사업자등록번호', p.brn, 'inputmode="numeric" maxlength="12" placeholder="000-00-00000"') + fld('ceo', '대표자', p.ceo, 'maxlength="30"')
      + fld('contact', '담당자', p.contact, 'maxlength="30"') + fld('tel', '전화', p.tel, 'maxlength="30" inputmode="tel"') + fld('email', '이메일', p.email, 'type="email" maxlength="80"')
      + fld('term', '결제 기한 (일)', p.term, 'inputmode="numeric" maxlength="3"') + fld('biz', '업태', p.biz, 'maxlength="40"') + fld('item', '종목', p.item, 'maxlength="40"') + fld('addr', '주소', p.addr, 'maxlength="120"', 'wide') + fld('memo', '메모', p.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p.id ? '<button type="button" class="lg-btn danger" data-act="partner-del" data-id="' + esc(p.id) + '">거래처 숨기기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    var bf = $('#lg-pf-brc'); bf.onchange = function () {
      var file = bf.files[0], st = $('#lg-pf-st'), form = $('#lg-pf'); if (!file) return; st.className = 'lg-mute'; st.textContent = '읽는 중…';
      readBizSmart(file, function (s2, p2) { st.textContent = (s2 === 'ai' ? 'AI로 읽는 중…' : (OCRST[s2] || '처리 중') + ' ' + Math.round(p2 * 100) + '%'); }).then(function (o) {
        var n = 0; ['name', 'brn', 'ceo', 'addr', 'biz', 'item'].forEach(function (k) { var fe = form.elements.namedItem(k); if (o[k] && fe) { fe.value = o[k]; fe.classList.add('ocr'); n++; } });
        st.className = n ? 'green' : 'red'; st.textContent = n ? (o._how === 'ai' ? 'AI가 ' : o._how === 'pdf' ? 'PDF에서 ' : '사진에서 ') + n + '칸을 채웠습니다' + (o.brn && !brnOk(o.brn) ? ' · 사업자번호 검증이 안 맞으니 확인하세요' : '') + '. 노란 칸을 확인하세요.' + (o._how !== 'ai' && n < 5 ? (window.DgbLedgerAi && window.DgbLedgerAi.readKey && window.DgbLedgerAi.readKey(lsGet) ? (o._aiErr ? ' (AI 읽기 실패: ' + o._aiErr + ')' : '') : ' 설정에 Gemini 키를 넣으면 AI가 대표·주소·업태·종목까지 읽습니다.') : '') : '글자를 읽지 못했습니다. 더 밝고 반듯한 사진으로 다시 해 보세요.';
      }).catch(function (e2) { st.className = 'red'; st.textContent = e2 && e2.message === 'TYPE' ? 'PDF나 사진 파일만 읽을 수 있습니다.' : e2 && e2.message === 'SIZE' ? '25MB 이하 파일만 읽을 수 있습니다.' : '읽지 못했습니다. 인터넷 연결을 확인하고 다시 해 보세요.'; });
    };
    wireDupPartner($('#lg-pf'), p.id || '');
    $('#lg-pf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '상호를 입력하세요.');
      if (v.brn && !brnOk(v.brn)) return err(this, '사업자등록번호가 맞지 않습니다. 숫자 10자리를 확인하세요. (모르면 비워 두세요)');
      var dup = S.partners.filter(function (x) { return live(x) && x.id !== p.id && ((v.brn && brnDigits(x.brn) === brnDigits(v.brn)) || x.name === v.name); })[0];
      if (dup && !this.getAttribute('data-ok')) { this.setAttribute('data-ok', '1'); return err(this, '"' + dup.name + '"이(가) 이미 있습니다. 그래도 추가하려면 저장을 한 번 더 누르세요.'); }
      var rec = p.id ? byId('partners', p.id) : {id: uid('C'), st: '', at: today()};
      rec.kind = v.kind; rec.name = v.name; rec.brn = v.brn ? brnFmt(v.brn) : ''; rec.ceo = v.ceo; rec.contact = v.contact; rec.tel = v.tel; rec.email = v.email; rec.term = Math.max(0, Math.min(365, Math.round(num(v.term)))); rec.addr = v.addr; rec.memo = v.memo; rec.biz = v.biz; rec.item = v.item; rec.tel = telFix(v.tel);
      if (!p.id) S.partners.push(rec);
      touch('partners', rec);
      if (p.id) S.docs.forEach(function (d) { if (d.pid === rec.id && d.pname !== rec.name) { d.pname = rec.name; touch('docs', d); } });
      closeModal(); commit(); toast(p.id ? '거래처를 고쳤습니다.' : '"' + rec.name + '"을(를) 추가했습니다.');
      if (after) after(rec);
    };
  }

  // ---------- 품명 자동 추천 (2026-11-18): 쓰다 만 한글(종이ㅂ)·초성(ㅈㅇㅂㅅ)·순서 상관없는 여러 낱말(박스 종이)로 품목 찾기 ----------
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'],
    JONG = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'],
    CJ = {'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ', 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ'};
  function jamo(s) {
    var o = '';
    String(s || '').toLowerCase().replace(/\s+/g, '').split('').forEach(function (ch) {
      var c = ch.charCodeAt(0) - 0xAC00;
      if (c >= 0 && c < 11172) o += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + JONG[c % 28];
      else o += CJ[ch] || ch;
    });
    return o;
  }
  function initials(s) { return String(s || '').replace(/\s+/g, '').split('').map(function (ch) { var c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch.toLowerCase(); }).join(''); }
  // 목록 검색도 같은 방식(쓰다 만 한글·초성·여러 낱말 순서 무관)
  function hit(text, q) {
    var toks = String(q || '').trim().split(/\s+/).filter(Boolean); if (!toks.length) return true;
    var J = jamo(text), I = initials(text);
    return toks.every(function (t) { return J.indexOf(jamo(t)) >= 0 || (/^[ㄱ-ㅎ]+$/.test(t) && I.indexOf(t) >= 0); });
  }
  function prodSearch(q, side) {
    var toks = String(q || '').trim().split(/\s+/).filter(Boolean); if (!toks.length) return [];
    var res = [];
    S.products.filter(live).forEach(function (p) {
      var hay = p.name + ' ' + (p.spec || '') + ' ' + (p.code || ''), J = jamo(hay), I = initials(hay), score = 0, ok = true;
      toks.forEach(function (t) {
        var tj = jamo(t), onlyCho = /^[ㄱ-ㅎ]+$/.test(t), at = J.indexOf(tj);
        if (at >= 0) score += at === 0 ? 3 : (jamo(p.name).indexOf(tj) === 0 ? 3 : 2);
        else if (onlyCho && I.indexOf(t) >= 0) score += 1;
        else ok = false;
      });
      if (ok) res.push({p: p, s: score + (jamo(p.name).indexOf(jamo(toks[0])) === 0 ? 2 : 0)});
    });
    return res.sort(function (a, b) { return b.s - a.s || a.p.name.localeCompare(b.p.name, 'ko'); }).slice(0, 8).map(function (r) { return r.p; });
  }
  // 품목별 판매량·구매량(반품 빼고) — 추천 목록과 품목 목록에 쓴다
  function prodStats() {
    var m = {}; S.docs.forEach(function (d) { if (!live(d) || (d.type !== 'stmt' && d.type !== 'rcpt')) return; linesOf(d.id).forEach(function (l) { if (!l.prod) return; var o = m[l.prod] || (m[l.prod] = {sold: 0, bought: 0}); if (d.type === 'stmt') o.sold += num(l.qty); else o.bought += num(l.qty); }); });
    return m;
  }
  function qn(v) { v = Math.round(num(v) * 100) / 100; return v.toLocaleString('ko-KR'); }
  function prodMeta(p, side, ST) {
    var st = stockOf(p.id), x = ST[p.id] || {sold: 0, bought: 0}, u = esc(p.unit || ''), low = num(p.safe) > 0 && st < num(p.safe);
    var parts = ['<i class="' + (st < 0 ? 'r' : low ? 'a' : '') + '">재고 ' + qn(st) + u + '</i>', '판매 ' + qn(x.sold), '구매 ' + qn(x.bought)];
    if (side === 'buy') parts = [parts[0], parts[2], parts[1]];
    return parts.join(' · ');
  }
  // 어디든 쓰면 찾아 주는 추천 목록 (쓰다 만 한글·초성·순서 무관). box 안의 match(el)인 칸에 붙는다.
  function acAttach(box, o) {
    var pop = null, list = [], cur = -1, target = null;
    function close() { if (pop) pop.remove(); pop = null; list = []; cur = -1; if (target) target.removeAttribute('aria-activedescendant'); target = null; }
    function pick(it) { var t = target; close(); if (t) o.pick(it, t); }
    function paint() {
      if (!pop) return;
      pop.innerHTML = (o.head ? '<li class="hd" aria-hidden="true">' + o.head + '</li>' : '') + list.map(function (it, i) { return '<li role="option" id="lg-ac-' + i + '" aria-selected="' + (i === cur) + '" data-i="' + i + '"' + (i === cur ? ' class="on"' : '') + '>' + o.row(it) + '</li>'; }).join('');
      if (target) target.setAttribute('aria-activedescendant', cur >= 0 ? 'lg-ac-' + cur : '');
    }
    function open(t) {
      list = (String(t.value || '').trim() || o.openOnFocus) ? o.search(t.value, t) : [];
      if (!list.length) { close(); return; }
      target = t; cur = o.noPreselect ? -1 : 0;
      if (!pop) {
        pop = document.createElement('ul'); pop.className = 'lg-ac'; pop.setAttribute('role', 'listbox');
        pop.addEventListener('mousedown', function (e) { e.preventDefault(); var li = e.target.closest('li[data-i]'); if (li) pick(list[+li.getAttribute('data-i')]); });
        document.body.appendChild(pop);
      }
      place(); paint();
    }
    function place() {
      if (!pop || !target) return;
      var r = target.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) { close(); return; }
      var below = window.innerHeight - r.bottom > 260 || r.top < 260;
      pop.style.left = Math.max(4, Math.min(r.left, window.innerWidth - Math.max(280, r.width) - 4)) + 'px';
      pop.style.top = (below ? r.bottom + 4 : r.top - 4) + 'px';
      pop.style.transform = below ? '' : 'translateY(-100%)';
      pop.style.minWidth = Math.min(window.innerWidth - 8, Math.max(280, r.width)) + 'px';
    }
    box.addEventListener('input', function (e) { if (e.isTrusted && o.match(e.target)) open(e.target); });
    if (o.openOnFocus) box.addEventListener('focusin', function (e) { if (o.match(e.target)) open(e.target); });
    box.addEventListener('keydown', function (e) {
      if (!pop || e.target !== target) return;
      if (e.key === 'ArrowDown') { cur = (cur + 1) % list.length; paint(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { cur = cur <= 0 ? list.length - 1 : cur - 1; paint(); e.preventDefault(); }
      else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); e.stopPropagation(); pick(list[cur]); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    }, true);
    box.addEventListener('focusout', function (e) { if (e.target === target) setTimeout(function () { if (document.activeElement !== target) close(); }, 120); });
    var onSc = function (e) { if (!box.isConnected) { off(); return; } if (pop && e.target !== pop) place(); }, onRz = function () { if (!box.isConnected) { off(); return; } if (pop) place(); };
    function off() { document.removeEventListener('scroll', onSc, true); window.removeEventListener('resize', onRz); } // 창이 닫히면 스스로 뗀다 (Grok 3차)
    document.addEventListener('scroll', onSc, true); window.addEventListener('resize', onRz);
  }
  function partnerSearch(q) {
    var toks = String(q || '').trim().split(/\s+/).filter(Boolean); if (!toks.length) return [];
    var res = [];
    S.partners.filter(live).forEach(function (p) {
      var hay = p.name + ' ' + (p.ceo || '') + ' ' + (p.brn || '').replace(/-/g, '') + ' ' + (p.tel || '').replace(/-/g, '') + ' ' + (p.contact || ''), J = jamo(hay), I = initials(hay), sc = 0;
      var ok = toks.every(function (t) { var tj = jamo(t.replace(/-/g, '')), at = J.indexOf(tj); if (at >= 0) { sc += jamo(p.name).indexOf(tj) === 0 ? 3 : 2; return true; } if (/^[ㄱ-ㅎ]+$/.test(t) && I.indexOf(t) >= 0) { sc += initials(p.name).indexOf(t) === 0 ? 3 : 1; return true; } return false; });
      if (ok) res.push({p: p, s: sc});
    });
    return res.sort(function (a, b) { return b.s - a.s || a.p.name.localeCompare(b.p.name, 'ko'); }).slice(0, 8).map(function (r) { return r.p; });
  }
  function partnerRow(p, B) {
    var b = B[p.id] || {};
    return '<b>' + esc(p.name) + '</b><em>' + (b.ar > 0 ? '받을 돈 ' + won(b.ar) : b.ap > 0 ? '줄 돈 ' + won(b.ap) : '잔액 없음') + '</em><span>' + esc(ENC.partners.kind[p.kind] || '') + (p.ceo ? ' · ' + esc(p.ceo) : '') + (p.tel ? ' · ' + esc(p.tel) : '') + '</span>';
  }
  // 문서 품목 칸: 고르면 규격·단가·수량 채움
  function wireSuggest(form, side) {
    var ST = prodStats();
    acAttach(form, {
      match: function (t) { return t && t.classList && t.classList.contains('l-name'); },
      search: function (q) { return prodSearch(q, side); },
      row: function (p) { var v = side === 'sale' ? p.price : p.cost, d = (pbLast(p.id)[side] || {}).date; return '<b>' + esc(p.name) + '</b><em>' + (v ? won(v) + '원' : '단가 없음') + (d ? ' · ' + esc(d) : '') + '</em><span>' + (p.spec ? esc(p.spec) + ' · ' : '') + prodMeta(p, side, ST) + '</span>'; },
      pick: function (p, t) {
        var tr = t.closest('tr'); if (!tr) return;
        t.value = p.name; t.setAttribute('data-prod', p.id);
        var sp = $('.l-spec', tr), pr = $('.l-price', tr), qt = $('.l-qty', tr), v = side === 'sale' ? p.price : p.cost;
        if (sp) sp.value = p.spec || ''; if (pr && v) pr.value = won(v); if (qt && !qt.value) qt.value = '1';
        form.dispatchEvent(new Event('input', {bubbles: true}));
        if (qt) try { qt.focus(); qt.select(); } catch (e) {}
      }
    });
    // 규격: 같은 품명으로 등록된 규격·전에 쓴 규격을 골라 넣는다
    acAttach(form, {
      openOnFocus: true, noPreselect: true, head: '이 품명의 규격 — 눌러서 고르기',
      match: function (t) { return t && t.classList && t.classList.contains('l-spec'); },
      search: function (q, t) {
        var tr = t.closest('tr'), nm = tr && $('.l-name', tr) ? $('.l-name', tr).value.trim() : ''; if (!nm) return [];
        var k0 = pbKey(nm, ''), seen = {}, out = [], qq = jamo(String(q || '').replace(/\s+/g, ''));
        function add(o) { var key = pbKey(o.spec, ''); if (!o.spec || seen[key]) return; if (qq && jamo(o.spec.replace(/\s+/g, '')).indexOf(qq) < 0) return; seen[key] = 1; out.push(o); }
        S.products.filter(live).forEach(function (p) { if (pbKey(p.name, '') === k0) add({spec: p.spec || '', src: '품목 등록', prod: p}); });
        lineHist(nm, side).forEach(function (h) { add({spec: h.spec, src: '전에 씀 · ' + h.date + (h.pname ? ' · ' + h.pname : '')}); });
        return out.slice(0, 8);
      },
      row: function (o) { return '<b>' + esc(o.spec) + '</b><em>' + esc(o.src) + '</em>'; },
      pick: function (o, t) {
        var tr = t.closest('tr'); t.value = o.spec;
        var nm = $('.l-name', tr), p = o.prod || pbFind(nm ? nm.value : '', o.spec), pr = $('.l-price', tr);
        if (p && nm) nm.setAttribute('data-prod', p.id);
        if (p && pr && !num(pr.value)) { var v = side === 'sale' ? p.price : p.cost; if (v) pr.value = won(v); }
        form.dispatchEvent(new Event('input', {bubbles: true}));
      }
    });
    // 단가: 단가표 결정일·지난 거래 단가를 날짜 순으로 보여 주고 골라 넣는다
    acAttach(form, {
      openOnFocus: true, noPreselect: true, head: '날짜순 단가 — 눌러서 고르기',
      match: function (t) { return t && t.classList && t.classList.contains('l-price'); },
      search: function (q, t) {
        var tr = t.closest('tr'), nmEl = tr && $('.l-name', tr), nm = nmEl ? nmEl.value.trim() : '', sp = tr && $('.l-spec', tr) ? $('.l-spec', tr).value.trim() : ''; if (!nm) return [];
        var pid = nmEl.getAttribute('data-prod'), p = (pid && byId('products', pid)) || pbFind(nm, sp), out = [], seen = {};
        function add(o) { var k = o.price + '|' + o.date; if (!o.price || seen[k]) return; seen[k] = 1; out.push(o); }
        if (p) S.hist.forEach(function (h) { if (h.prod === p.id && h.side === side) add({price: num(h.price), date: h.date || '', src: '단가 결정' + (h.src ? ' · ' + h.src : '')}); });
        lineHist(nm, side).forEach(function (h) { if (!sp || pbKey(h.spec, '') === pbKey(sp, '')) add({price: h.price, date: h.date, src: (h.pname || '거래') + (h.no ? ' · ' + h.no : '')}); });
        if (p && !out.length) { var v = side === 'sale' ? p.price : p.cost; if (v) add({price: num(v), date: '', src: '품목 기본 단가'}); }
        return out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 10);
      },
      row: function (o) { return '<b>' + won(o.price) + '원</b><em>' + esc(o.date || '날짜 없음') + '</em><span>' + esc(o.src) + '</span>'; },
      pick: function (o, t) { t.value = won(o.price); form.dispatchEvent(new Event('input', {bubbles: true})); }
    });
    // 수량: 연결된 품목의 지금 재고를 수량 칸 아래에 보여 준다(판매 문서는 모자라면 빨간 글씨)
    var stkT = 0;
    function stkPaint() {
      var cache = {};
      $$('#lg-lb tr', form).forEach(function (tr) {
        var nm = $('.l-name', tr), qt = $('.l-qty', tr), el = $('.lg-l-stk', tr); if (!nm || !qt) return;
        var pid = nm.getAttribute('data-prod'), p = (pid && byId('products', pid)) || (nm.value.trim() ? pbFind(nm.value, $('.l-spec', tr) ? $('.l-spec', tr).value : '') : null);
        if (!p) { if (el) el.remove(); return; }
        if (cache[p.id] == null) cache[p.id] = stockOf(p.id);
        var stv = cache[p.id], q = num(qt.value), bad = side === 'sale' && q > 0 && q > stv;
        if (!el) { el = document.createElement('small'); el.className = 'lg-l-stk'; qt.insertAdjacentElement('afterend', el); }
        el.textContent = '재고 ' + won(stv) + (p.unit ? p.unit : '') + (bad ? ' · 모자람' : ''); el.classList.toggle('bad', bad);
      });
    }
    form.addEventListener('input', function () { clearTimeout(stkT); stkT = setTimeout(stkPaint, 200); });
    setTimeout(stkPaint, 50);
    wirePartnerPick(form);
  }
  function lineHist(name, side) { // 같은 품명의 지난 거래 줄(최신 순)
    var k0 = pbKey(name, ''), DM = {}, out = [];
    S.docs.forEach(function (d) { if (live(d)) DM[d.id] = d; });
    S.lines.forEach(function (l) { if (pbKey(l.name, '') !== k0) return; var d = DM[l.did]; if (!d || !DOCT[d.type] || DOCT[d.type].side !== side) return; out.push({spec: l.spec || '', price: num(l.price), date: d.date || '', pname: d.pname || '', no: d.no || ''}); });
    return out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  }
  // 거래처 선택 칸(select) 앞에 이름 검색 칸을 붙인다
  function wirePartnerPick(form) {
    var sel = form.querySelector('select[name="pid"]'); if (!sel || sel.getAttribute('data-ps')) return; sel.setAttribute('data-ps', '1');
    var inp = document.createElement('input'); inp.type = 'search'; inp.className = 'lg-psq'; inp.placeholder = '거래처 이름·대표자·전화로 찾기'; inp.setAttribute('aria-label', '거래처 찾기'); inp.autocomplete = 'off';
    sel.parentNode.insertBefore(inp, sel);
    var B = balances();
    acAttach(form, {match: function (t) { return t === inp; }, search: partnerSearch, row: function (p) { return partnerRow(p, B); },
      pick: function (p) { if (!sel.querySelector('option[value="' + p.id.replace(/"/g, '') + '"]')) { var op = document.createElement('option'); op.value = p.id; op.textContent = p.name; sel.appendChild(op); } sel.value = p.id; inp.value = ''; sel.dispatchEvent(new Event('change', {bubbles: true})); }});
  }
  // 품목·거래처를 새로 만들 때: 비슷한 것이 이미 있으면 보여 주고, 누르면 그것을 연다(중복 방지)
  function wireDupItem(form, selfId) {
    var ST = prodStats();
    acAttach(form, {match: function (t) { return t && t.name === 'name'; }, noPreselect: true, head: '이미 있는 품목 — 누르면 열립니다',
      search: function (q) { return prodSearch(q, 'sale').filter(function (p) { return p.id !== selfId; }); },
      row: function (p) { return '<b>' + esc(p.name) + '</b><em>판매 ' + won(p.price) + ' · 매입 ' + won(p.cost) + '</em><span>' + (p.spec ? esc(p.spec) + ' · ' : '') + prodMeta(p, 'sale', ST) + '</span>'; },
      pick: function (p) { closeModal(); itemForm(p); toast('이미 있는 품목을 열었습니다.'); }});
  }
  function wireDupPartner(form, selfId) {
    var B = balances();
    acAttach(form, {match: function (t) { return t && t.name === 'name'; }, noPreselect: true, head: '이미 있는 거래처 — 누르면 열립니다',
      search: function (q) { return partnerSearch(q).filter(function (p) { return p.id !== selfId; }); }, row: function (p) { return partnerRow(p, B); },
      pick: function (p) { closeModal(); ledgerView(p.id); }});
  }
  // ---------- 단가표 (2026-11-18): 엑셀·PDF·사진 단가표 → 품목 단가 반영 + 단가이력(결정일·출처) ----------
  function pbKey(name, spec) { return (String(name || '') + '|' + String(spec || '')).replace(/\s+/g, '').toLowerCase(); }
  function pbFind(name, spec) {
    var k = pbKey(name, spec), k0 = pbKey(name, '');
    var live1 = S.products.filter(live);
    var ex = live1.filter(function (x) { return pbKey(x.name, x.spec) === k; })[0]; if (ex || spec) return ex || null;
    var byName = live1.filter(function (x) { return pbKey(x.name, '') === k0; }); return byName.length === 1 ? byName[0] : null; // 같은 품명이 규격만 다르게 여럿이면 고르지 않는다 (Grok 2차)
  }
  function pbLog(prod, side, price, prev, date, src) {
    var h = {id: uid('H'), prod: prod.id, name: prod.name, spec: prod.spec || '', unit: prod.unit || '', side: side, price: Math.round(num(price)), prev: Math.round(num(prev)), date: date || today(), src: String(src || '').slice(0, 60), memo: ''};
    S.hist.push(h); touch('hist', h); return h;
  }
  function pbLast(pid) {
    var o = {}; S.hist.forEach(function (h) { if (h.prod !== pid) return; var c = o[h.side]; if (!c || String(h.date) >= String(c.date)) o[h.side] = h; }); return o;
  }
  function pbHistHtml(pid) {
    var rows = S.hist.filter(function (h) { return h.prod === pid; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (!rows.length) return '<p class="lg-mute wide">단가 이력이 없습니다. 단가를 바꾸거나 단가표를 불러오면 결정일과 함께 남습니다.</p>';
    return '<div class="wide"><b>단가 이력</b> <span class="lg-mute">최근 ' + Math.min(rows.length, 12) + '건</span><div class="lg-tw"><table class="lg-itbl"><thead><tr><th>결정일</th><th>구분</th><th class="n">단가</th><th class="n">이전</th><th>출처</th></tr></thead><tbody>'
      + rows.slice(0, 12).map(function (h) { return '<tr><td>' + esc(h.date) + '</td><td>' + (h.side === 'buy' ? '매입' : '판매') + '</td><td class="n">' + won(h.price) + '</td><td class="n">' + (h.prev ? won(h.prev) : '-') + '</td><td>' + esc(h.src) + '</td></tr>'; }).join('')
      + '</tbody></table></div></div>';
  }
  function pbForm() {
    openModal(dlgHead('단가표 불러오기') + '<form id="lg-pbf" class="lg-form" onsubmit="return false">'
      + '<p class="lg-mute wide">거래처·자재상에서 받은 단가표(엑셀·CSV·PDF·사진)를 올리면 품명·규격·단위·단가를 표로 읽습니다. 확인하고 고친 뒤 <b>단가 반영</b>을 누르면 품목 단가가 바뀌고, 언제 정한 단가인지 <b>단가 이력</b>에 남습니다. 파일은 이 브라우저 안에서만 읽고 서버로 보내지 않습니다.</p>'
      + '<label>구분<select name="pbside"><option value="buy">매입 단가 (자재·외주에서 사 오는 값)</option><option value="sale">판매 단가 (견적에 쓰는 값)</option></select></label>'
      + '<label>단가 결정일<input type="date" name="pbdate" value="' + today() + '"></label>'
      + '<label class="wide">출처 (거래처·문서 이름)<input name="pbsrc" maxlength="60" placeholder="예: ○○자재 11월 단가표"></label>'
      + '<div class="wide lg-fill"><div class="lg-drop" id="lg-fill-drop">' + fileBtn('lg-fill-f', '.xlsx,.xls,.csv,.tsv,.pdf,.docx,image/*,.heic,.heif,.jpg,.jpeg,.png,.webp', false, '단가표 파일 고르기', '')
      + '<label class="lg-btn lg-file lg-fill-cam">사진 찍기<input type="file" id="lg-fill-cam" accept="image/*" capture="environment"></label>'
      + '<span class="lg-mute">엑셀이 가장 정확합니다. 사진은 밝고 반듯하게 찍어 주세요.</span></div><div id="lg-fill-box" hidden></div></div>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button></div></form>', true);
    var f = $('#lg-pbf');
    function side() { return f.pbside.value === 'sale' ? 'sale' : 'buy'; }
    var pbw = wireDocFill(f, {
      render: function (d) {
        if (!f.pbsrc.value && d.file) f.pbsrc.value = String(d.file).replace(/\.[^.]+$/, '').slice(0, 60);
        var ocr = d.how === 'ocr', cls = ocr ? ' class="ocr"' : '', sd = side(), nNew = 0, nUp = 0;
        var h = '<div class="lg-fillrev"><p class="lg-fillnote"><b>' + esc(d.file || '파일') + '</b>에서 ' + d.lines.length + '줄을 읽었습니다. 고친 뒤 <b>단가 반영</b>을 누르세요.</p>';
        if (ocr) h += '<p class="lg-fillwarn">사진에서 읽은 값은 틀릴 수 있습니다. 단가를 원본과 꼭 대조하세요.</p>';
        (d.warnings || []).forEach(function (w) { h += '<p class="lg-fillwarn">' + esc(w) + '</p>'; });
        h += '<div class="lg-tw lg-fill-tw"><table class="lg-itbl"><thead><tr><th>품명</th><th>규격</th><th>단위</th><th class="n">단가</th><th>장부 품목</th><th></th></tr></thead><tbody>';
        d.lines.forEach(function (l, i) {
          var m = pbFind(l.name, l.spec), cur = m ? num(sd === 'buy' ? m.cost : m.price) : 0, last = m ? pbLast(m.id)[sd] : null;
          var st = !m ? '<span class="lg-b">새 품목</span>' : cur === num(l.price) ? '<span class="lg-b gray">같음</span>' : '<span class="lg-b a">' + won(cur) + ' → ' + won(l.price) + '</span>';
          if (m && last) st += '<small class="c-sub">지난 결정 ' + esc(last.date) + '</small>';
          if (!m) nNew++; else if (cur !== num(l.price)) nUp++;
          h += '<tr><td><input data-i="' + i + '" data-k="name" value="' + esc(l.name) + '" maxlength="60"' + cls + '></td><td><input data-i="' + i + '" data-k="spec" value="' + esc(l.spec || '') + '" maxlength="40"' + cls + '></td>'
            + '<td><input data-i="' + i + '" data-k="unit" value="' + esc(l.unit || (m && m.unit) || '') + '" maxlength="8" size="4"' + cls + '></td>'
            + '<td><input data-i="' + i + '" data-k="price" value="' + esc(l.price) + '" inputmode="decimal" class="lg-fill-num' + (ocr ? ' ocr' : '') + '"></td>'
            + '<td>' + st + '</td><td><button type="button" class="lg-x" data-fill="rm" data-i="' + i + '" aria-label="이 줄 빼기">×</button></td></tr>';
        });
        h += '</tbody></table></div><p class="lg-mute">새 품목 ' + nNew + '개 · 단가 바뀜 ' + nUp + '개 · 결정일 ' + esc(f.pbdate.value || today()) + '</p>';
        h += '<div class="lg-fa"><button type="button" class="lg-btn" data-fill="cancel">다시 고르기</button><button type="button" class="lg-btn pri" data-fill="apply">단가 반영</button></div></div>';
        return h;
      },
      apply: function (d) {
        var sd = side(), date = /^\d{4}-\d{2}-\d{2}$/.test(f.pbdate.value) ? f.pbdate.value : today(), src = f.pbsrc.value.trim() || d.file || '단가표';
        var rows = d.lines.filter(function (l) { return String(l.name || '').trim() && num(l.price) > 0; });
        if (!rows.length) { toast('품명과 단가가 있는 줄이 없습니다.', true); return false; }
        var nNew = 0, nUp = 0, nSame = 0;
        rows.forEach(function (l) {
          var name = String(l.name).trim().slice(0, 60), spec = String(l.spec || '').trim().slice(0, 40), price = Math.round(num(l.price)), unit = String(l.unit || '').trim().slice(0, 8);
          var m = pbFind(name, spec);
          if (!m) { m = {id: uid('I'), name: name, spec: spec, unit: unit || '개', price: 0, cost: 0, open: 0, safe: 0, code: '', memo: '', st: ''}; S.products.push(m); nNew++; }
          var key = sd === 'buy' ? 'cost' : 'price', prev = num(m[key]);
          if (prev === price) { nSame++; return; }
          if (prev) nUp++;
          m[key] = price; if (unit && !m.unit) m.unit = unit; touch('products', m);
          pbLog(m, sd, price, prev, date, src);
        });
        closeModal(); commit();
        toast('단가 반영: 새 품목 ' + nNew + '개 · 바뀐 단가 ' + nUp + '개 · 같음 ' + nSame + '개 (결정일 ' + date + ')');
      }
    });
    f.pbside.addEventListener('change', function () { if (pbw) pbw.rerender(); });
    f.pbdate.addEventListener('change', function () { if (pbw) pbw.rerender(); });
  }
  // ---------- 품목 편집 ----------
  function itemForm(p) {
    p = p || {unit: '개'};
    openModal(dlgHead(p.id ? '품목 수정' : '품목 추가') + '<form id="lg-if" class="lg-form">'
      + fld('name', '품명 *', p.name, 'required maxlength="60" autofocus') + fld('spec', '규격', p.spec, 'maxlength="40"') + fld('unit', '단위', p.unit, 'maxlength="8" placeholder="개, EA, box"') + fld('code', '품목코드', p.code, 'maxlength="30"')
      + fld('price', '판매 단가 (원)', p.price ? won(p.price) : '', 'inputmode="numeric" class="lg-num"') + fld('cost', '매입 단가 (원)', p.cost ? won(p.cost) : '', 'inputmode="numeric" class="lg-num"')
      + fld('open', p.id ? '기초 재고 (처음 수량)' : '현재 재고', p.open || '', 'inputmode="decimal"') + fld('safe', '안전 재고 (이보다 적으면 알림)', p.safe || '', 'inputmode="decimal"') + fld('memo', '메모', p.memo, 'maxlength="200"', 'wide')
      + (p.id ? pbHistHtml(p.id) : '')
      + (p.id ? '<p class="lg-mute wide">현재 재고: <b>' + won(stockOf(p.id)) + esc(p.unit || '') + '</b> <button type="button" class="lg-link" data-act="adj" data-id="' + esc(p.id) + '">재고 수량 맞추기</button></p>' : '')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p.id ? '<button type="button" class="lg-btn danger" data-act="item-del" data-id="' + esc(p.id) + '">품목 숨기기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    wireDupItem($('#lg-if'), p.id || '');
    $('#lg-if').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '품명을 입력하세요.');
      var rec = p.id ? byId('products', p.id) : {id: uid('I'), st: ''};
      var oldP = p.id ? num(rec.price) : 0, oldC = p.id ? num(rec.cost) : 0;
      rec.name = v.name; rec.spec = v.spec; rec.unit = v.unit; rec.code = v.code; rec.price = Math.round(num(v.price)); rec.cost = Math.round(num(v.cost)); rec.open = num(v.open); rec.safe = num(v.safe); rec.memo = v.memo;
      if (rec.price && rec.price !== oldP) pbLog(rec, 'sale', rec.price, oldP, today(), '직접 입력');
      if (rec.cost && rec.cost !== oldC) pbLog(rec, 'buy', rec.cost, oldC, today(), '직접 입력');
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
      var dlt = num(v.real) - s; if (!dlt) { closeModal(); return toast('차이가 없어 조정하지 않았습니다.'); }
      var after = s + dlt;
      if (dlt < -1e-9 && after < -1e-9 && !window.confirm('재고가 0보다 적어집니다.\n\n· ' + p.name + ' — 현재 재고 ' + qtyTxt(s) + (p.unit || '') + ', 맞출 수량 ' + qtyTxt(after) + (p.unit || '') + '\n\n그대로 맞추려면 확인, 그만두려면 취소를 누르세요.')) return;
      var a = {id: uid('A'), date: today(), prod: pid, pname: p.name, qty: dlt, reason: v.reason || '재고 실사', st: ''};
      S.adj.push(a); touch('adj', a); closeModal(); commit(); toast('재고를 ' + (dlt > 0 ? '+' : '') + won(dlt) + ' 조정했습니다.');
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
  function lineHead(xcols, order) {
    xcols = xcols || [];
    order = normalizeColOrder(order && order.length ? order : '', xcols);
    var hs = order.map(function (key) {
      var lab = colLabel(key, xcols);
      var extra = key.charAt(0) === 'x' ? ' class="l-xh" data-x="' + key.slice(1) + '" data-name="' + esc(lab) + '"' : '';
      return '<th data-col="' + key + '"' + extra + ' tabindex="0" aria-label="' + esc(lab) + ' 칸. 끌거나 Alt와 좌우 화살표로 순서를 바꿉니다"><span class="lg-grip" aria-hidden="true">::</span>' + esc(lab) + '</th>';
    }).join('');
    return '<tr id="lg-line-head">' + hs + '<th></th></tr>';
  }
  function lineRow(l, xcols, order) {
    l = l || {}; xcols = xcols || [];
    if (!order || !order.length) { var live = formOrder(); order = live.length ? live : defaultColOrder(xcols); }
    order = normalizeColOrder(order, xcols);
    var xvs = lineXvals(l, xcols.length);
    var cells = order.map(function (key) {
      if (key === 'name') return '<td class="l-c-name"><textarea class="l-name l-grow" rows="1" maxlength="200" placeholder="품명 (사진은 Ctrl+V)" aria-label="품명" data-prod="' + esc(l.prod || '') + '">' + esc(l.name || '') + '</textarea><input type="hidden" class="l-pic" value="' + esc(l.pic || '') + '" data-h="' + esc(num(l.pich) || '') + '">' + linePicThumb(l.pic) + '</td>';
      if (key === 'spec') return '<td class="l-c-spec"><textarea class="l-spec l-grow" rows="1" maxlength="120" placeholder="규격" aria-label="규격">' + esc(l.spec || '') + '</textarea></td>';
      if (key === 'qty') return '<td class="l-c-qty"><input class="l-qty" inputmode="decimal" value="' + esc(l.qty == null ? '' : l.qty) + '" placeholder="수량" aria-label="수량"></td>';
      if (key === 'price') return '<td class="l-c-price"><input class="l-price lg-num" inputmode="numeric" value="' + (l.price ? esc(won(l.price)) : '') + '" placeholder="단가" aria-label="단가"></td>';
      if (key === 'note') return '<td class="l-c-note"><textarea class="l-note l-grow" rows="1" maxlength="60" placeholder="비고" aria-label="비고">' + esc(l.note || '') + '</textarea></td>';
      if (key === 'amt') return '<td class="l-amt">0</td>';
      if (key.charAt(0) === 'x') {
        var i = +key.slice(1), nm = xcols[i] || '';
        return '<td class="l-c-x"><input class="l-xv" data-x="' + i + '" maxlength="60" value="' + esc(xvs[i] || '') + '" placeholder="' + esc(nm) + '" aria-label="' + esc(nm) + '"></td>';
      }
      return '<td></td>';
    }).join('');
    return '<tr>' + cells + '<td><button type="button" class="lg-x sm" data-act="line-del" aria-label="이 줄 지우기">×</button></td></tr>';
  }
  function formOrder() { return $$('#lg-line-head th[data-col]').map(function (th) { return th.getAttribute('data-col'); }).filter(Boolean); }
  function formXcols() {
    var map = {};
    $$('#lg-line-head th[data-x]').forEach(function (th) {
      var n = th.getAttribute('data-name');
      map[+th.getAttribute('data-x')] = trimStr(n == null ? th.textContent : n, 20);
    });
    var out = [];
    for (var i = 0; map[i]; i++) out.push(map[i]);
    return out;
  }
  function readLine(tr, n) {
    var xs = [];
    for (var i = 0; i < n; i++) { var inp = tr.querySelector('.l-xv[data-x="' + i + '"]'); xs.push(inp ? trimStr(inp.value, 60) : ''); }
    return {name: ($('.l-name', tr) && $('.l-name', tr).value) || '', spec: ($('.l-spec', tr) && $('.l-spec', tr).value) || '', qty: ($('.l-qty', tr) && $('.l-qty', tr).value) || '', price: num($('.l-price', tr) && $('.l-price', tr).value), note: ($('.l-note', tr) && $('.l-note', tr).value) || '', prod: $('.l-name', tr) && $('.l-name', tr).getAttribute('data-prod'), xvals: JSON.stringify(xs), pic: ($('.l-pic', tr) && $('.l-pic', tr).value) || '', pich: num($('.l-pic', tr) && $('.l-pic', tr).getAttribute('data-h'))};
  }
  function colChips(xcols, order) {
    return (order || []).map(function (key) {
      var lab = colLabel(key, xcols);
      var del = key.charAt(0) === 'x' ? ' <button type="button" class="lg-x sm" data-act="xcol-del" data-i="' + key.slice(1) + '" aria-label="' + esc(lab) + ' 칸 삭제">×</button>' : '';
      return '<span class="lg-xchip" data-col="' + key + '" tabindex="0" aria-label="' + esc(lab) + ' 칸. 끌거나 Alt와 좌우 화살표로 순서를 바꿉니다"><span class="lg-grip" aria-hidden="true">::</span>' + esc(lab) + del + '</span>';
    }).join('');
  }
  function xrowRow(pair) { pair = pair || ['', '']; return '<div class="lg-xrow"><input class="xr-k" maxlength="20" placeholder="이름" value="' + esc(pair[0]) + '"><input class="xr-v" maxlength="60" placeholder="내용" value="' + esc(pair[1]) + '"><button type="button" class="lg-x sm" data-act="xrow-del" aria-label="삭제">×</button></div>'; }
  function readXrows() { return $$('#lg-xrows .lg-xrow').map(function (row) { return [trimStr($('.xr-k', row).value, 20), trimStr($('.xr-v', row).value, 60)]; }).filter(function (p) { return p[0]; }); }
  function syncLineTable(xcols, order, rows) {
    var tb = $('#lg-lb'); if (!tb) return;
    xcols = (xcols || []).slice(0, XCOL_MAX);
    order = normalizeColOrder(order && order.length ? order : formOrder(), xcols);
    if (!rows) rows = $$('#lg-lb tr').map(function (tr) { return readLine(tr, xcols.length); });
    var thead = tb.closest('table') && tb.closest('table').querySelector('thead');
    if (thead) thead.innerHTML = lineHead(xcols, order);
    tb.innerHTML = rows.map(function (r) { return lineRow(r, xcols, order); }).join('');
    var chips = $('.lg-xchips'); if (chips) chips.innerHTML = colChips(xcols, order);
    var addBtn = $('#lg-df') && $('#lg-df').querySelector('[data-act=xcol-add]');
    if (addBtn) addBtn.disabled = xcols.length >= XCOL_MAX;
    var f = $('#lg-df'); if (f) { bindLineTas(f); f.dispatchEvent(new Event('input', {bubbles: true})); }
  }
  function bindColDrag(form) {
    if (!form || form.getAttribute('data-coldrag')) return;
    form.setAttribute('data-coldrag', '1');
    var drag = null;
    function clearMark() { $$('[data-col]', form).forEach(function (el) { el.classList.remove('lg-drag'); }); }
    function apply(order, focusKey, focusTag) {
      syncLineTable(formXcols(), order);
      var sel = (focusTag === 'TH' ? '#lg-line-head th' : '.lg-xchip') + '[data-col="' + focusKey + '"]';
      var again = form.querySelector(sel); if (again && again.focus) again.focus();
    }
    form.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      if (!e.target.closest || e.target.closest('button,input,textarea,select')) return;
      var h = e.target.closest('th[data-col], .lg-xchip[data-col]');
      if (!h || !form.contains(h)) return;
      drag = {key: h.getAttribute('data-col'), x: e.clientX, y: e.clientY, moved: false, pointer: e.pointerId};
      if (h.setPointerCapture) { try { h.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    form.addEventListener('pointermove', function (e) {
      if (!drag || (drag.pointer != null && e.pointerId !== drag.pointer)) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      drag.moved = true;
      if (e.cancelable) e.preventDefault();
      clearMark();
      var under = document.elementFromPoint(e.clientX, e.clientY);
      var t = under && under.closest && under.closest('[data-col]');
      if (t && form.contains(t) && t.getAttribute('data-col') !== drag.key) t.classList.add('lg-drag');
    });
    function finish(e) {
      if (!drag || (drag.pointer != null && e.pointerId != null && e.pointerId !== drag.pointer)) return;
      var from = drag.key, moved = drag.moved;
      drag = null; clearMark();
      if (!moved) return;
      var under = document.elementFromPoint(e.clientX, e.clientY);
      var t = under && under.closest && under.closest('[data-col]');
      if (!t || !form.contains(t)) return;
      var to = t.getAttribute('data-col');
      if (!to || to === from) return;
      apply(moveColKey(formOrder(), from, to), from, t.tagName === 'TH' ? 'TH' : 'SPAN');
    }
    form.addEventListener('pointerup', finish);
    form.addEventListener('pointercancel', function () { drag = null; clearMark(); });
    form.addEventListener('keydown', function (e) {
      if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      if (!e.target.closest || e.target.closest('input,textarea,select')) return;
      var h = e.target.closest('th[data-col], .lg-xchip[data-col]');
      if (!h || !form.contains(h)) return;
      e.preventDefault();
      var key = h.getAttribute('data-col');
      apply(moveColKeyBy(formOrder(), key, e.key === 'ArrowLeft' ? -1 : 1), key, h.tagName);
    });
  }
  // ---------- 문서 사진 (2026-11-18) ----------
  // 견적서·거래명세서·발주서·입고에 사진을 붙인다(붙여넣기·고르기). 구글 시트 모드는 내 구글 드라이브 장부 폴더, 체험·브라우저 모드는 이 브라우저(IndexedDB)에 저장.
  // 문서에는 사진 위치(품목표 위·아래·메모 아래)·크기·설명만 'pics' 칸에 JSON으로 남는다.
  var PIC = {}, PIC_MAX = 6, PIC_POS = [['after', '품목표 아래'], ['top', '품목표 위'], ['bottom', '메모 아래'], ['free', '끌어 놓은 자리']], PIC_W = [[33, '작게'], [50, '중간'], [100, '크게']];
  function picParse(s) { try { var a = JSON.parse(s || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && /^[gi]:[\w-]{4,80}$/.test(x.r); }).slice(0, PIC_MAX).map(function (x) { return {r: x.r, pos: /^(top|after|bottom|free)$/.test(x.pos) ? x.pos : 'after', x: Math.max(0, Math.min(100 - (+x.w >= 10 && +x.w <= 100 ? Math.round(+x.w) : 50), +x.x || 0)), y: Math.max(0, Math.min(6000, Math.round(+x.y || 0))), w: +x.w >= 10 && +x.w <= 100 ? Math.round(+x.w) : 50, c: String(x.c || '').slice(0, 60)}; }) : []; } catch (e) { return []; } }
  function picDb() { return new Promise(function (res, rej) { var q = indexedDB.open('dgb-ledger-pics', 1); q.onupgradeneeded = function () { q.result.createObjectStore('p'); }; q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }
  function picIdb(op, k, v) { return picDb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('p', op === 'get' ? 'readonly' : 'readwrite'), s = t.objectStore('p'), r = op === 'get' ? s.get(k) : s.put(v, k); r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }); }
  function picShrink(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res({blob: b, url: c.toDataURL('image/jpeg', 0.85)}) : rej(new Error('PIC')); }, 'image/jpeg', 0.85); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('PIC_READ')); }; im.src = u;
    });
  }
  function picStore(file) {
    return picShrink(file).then(function (p) {
      if (mode === 'sheet') return getToken().then(folderId).then(function (fid) {
        var fd = new FormData(); fd.append('metadata', new Blob([JSON.stringify({name: '문서사진_' + today() + '.jpg', parents: [fid]})], {type: 'application/json'})); fd.append('file', p.blob, 'photo.jpg');
        return apiFetch('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {body: fd}).then(function (j) { var r = 'g:' + j.id; PIC[r] = p.url; return r; });
      });
      var k = 'i:' + uid('P'); return picIdb('put', k, p.url).then(function () { PIC[k] = p.url; return k; });
    });
  }
  // 이 브라우저(IndexedDB)에만 있는 사진 중 장부·임시저장 어디에도 안 쓰이는 것을 지운다(장부를 열 때 하루 한 번). 구글 드라이브 사진은 되돌리기를 위해 두고 문서 폴더에서 직접 정리 (Grok 3차)
  function picGc() {
    if (!window.indexedDB || mode === 'sheet' || !S) return; var last = +lsGet('dgb-ledger-picgc') || 0; if (Date.now() - last < 864e5) return; lsSet('dgb-ledger-picgc', String(Date.now()));
    var used = JSON.stringify(S); try { for (var i = 0; i < localStorage.length; i++) used += localStorage.getItem(localStorage.key(i)) || ''; for (var j = 0; j < sessionStorage.length; j++) used += sessionStorage.getItem(sessionStorage.key(j)) || ''; } catch (e) {}
    picDb().then(function (db) { var t = db.transaction('p', 'readwrite'), st = t.objectStore('p'), q = st.getAllKeys(); q.onsuccess = function () { (q.result || []).forEach(function (k) { if (typeof k === 'string' && k.indexOf('i:') === 0 && used.indexOf(k) < 0) st.delete(k); }); }; }).catch(function () {});
  }
  function picLoad(r) {
    if (PIC[r]) return Promise.resolve(PIC[r]);
    if (r.indexOf('i:') === 0) return picIdb('get', r).then(function (u) { if (u) PIC[r] = u; return u || ''; }).catch(function () { return ''; });
    if (mode !== 'sheet') return Promise.resolve('');
    return getToken().then(function () { return apiFetch('GET', DRIVE + '/' + r.slice(2) + '?alt=media'); }).then(function (blob) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { PIC[r] = /^data:image\//.test(fr.result) ? fr.result : ''; res(PIC[r]); }; fr.onerror = function () { res(''); }; fr.readAsDataURL(blob); }); }).catch(function () { return ''; });
  }
  function picsReady(d) {
    var a = picParse(d && d.pics).map(function (x) { return x.r; });
    if (d) (d._L || (d.id && d.id !== '_pv' ? linesOf(d.id) : [])).forEach(function (l) { if (/^[gi]:[\w-]{4,80}$/.test(l.pic || '')) a.push(l.pic); });
    return a.length ? Promise.all(a.map(picLoad)) : Promise.resolve([]);
  }
  // 품목 줄 사진: 품명 칸에 Ctrl+V(또는 문서 모양 칸에 붙여넣기) → 그 줄 품명 아래에 들어간다
  function linePicThumb(r) { return r ? '<span class="l-pict"><img src="' + esc(PIC[r] || '') + '" alt="줄 사진"><button type="button" class="lg-x sm" data-act="lpic-del" aria-label="줄 사진 빼기">×</button></span>' : ''; }
  function linePicSet(tr, r) {
    var h = $('.l-pic', tr); if (!h) return; h.value = r || ''; if (!r) h.setAttribute('data-h', '');
    var old = $('.l-pict', tr); if (old) old.remove();
    if (r) { h.insertAdjacentHTML('afterend', linePicThumb(r)); if (!PIC[r]) picLoad(r).then(function (u) { var im = $('.l-pict img', tr); if (im && u) im.src = u; }); }
    h.dispatchEvent(new Event('input', {bubbles: true}));
  }
  function linePicPut(tr, file) {
    toast('줄 사진 넣는 중…');
    return picStore(file).then(function (r) { linePicSet(tr, r); toast('품명 칸에 사진을 넣었습니다.'); }, function () { toast(mode === 'sheet' ? '사진을 구글 드라이브에 저장하지 못했습니다.' : '사진을 저장하지 못했습니다.', true); });
  }
  function clampH(v) { v = Math.round(num(v)); return v ? Math.max(30, Math.min(400, v)) : ''; } // 줄 사진 높이 30~400px
  function clipImgs(e) { var cd0 = (e && e.clipboardData) || {}, t0 = e && e.target; if (t0 && (t0.isContentEditable || /^(TEXTAREA|INPUT)$/.test(t0.tagName || '')) && cd0.getData && cd0.getData('text/plain')) return []; /* 엑셀 칸처럼 글자+그림이 함께 복사되면 글자 붙여넣기가 먼저 (Grok 5차) */ return [].slice.call((cd0).items || []).filter(function (x) { return x.kind === 'file' && /^image\//.test(x.type); }).map(function (x) { return x.getAsFile(); }).filter(Boolean); }
  function picHtml(d, pos) {
    var all = picParse(d && d.pics), E = !!(d && d._edit), a = all.filter(function (x) { return x.pos === pos && PIC[x.r]; }); if (!a.length) return '';
    return '<div class="' + (pos === 'free' ? 'pfree' : 'pics') + '">' + a.map(function (x) { var i = all.indexOf(x); return '<figure style="width:' + (pos === 'free' ? x.w : x.w === 100 ? 100 : x.w - 2) + '%' + (pos === 'free' ? ';left:' + x.x + '%;top:' + x.y + 'px' : '') + '"' + (E ? ' class="pvf" data-pi="' + i + '" title="사진을 끌어 원하는 자리로 옮기세요"' : '') + '><img src="' + esc(PIC[x.r]) + '" alt="' + esc(x.c || '첨부 사진') + '">' + (x.c ? '<figcaption>' + esc(x.c) + '</figcaption>' : '')
      + (E ? '<span class="pvpc"><b data-pvpic="up" title="앞으로(위로)" role="button" tabindex="0">↑</b><b data-pvpic="down" title="뒤로(아래로)" role="button" tabindex="0">↓</b><b data-pvpic="del" title="사진 빼기" role="button" tabindex="0">×</b></span><i class="pvrz" data-pvrz title="끌어서 크기 조절"></i><span class="pvsz">' + x.w + '%</span>' : '') + '</figure>'; }).join('') + '</div>';
  }
  // 사진 조절 (2026-11-19): 위치 묶음(위·아래·메모 아래)을 넘나들며 앞뒤로, 크기는 10~100%
  var PIC_ZONES = ['top', 'after', 'bottom'];
  function picOp(json, i, act, val) {
    var a = picParse(json), x = a[i]; if (!x) return JSON.stringify(a);
    if (act === 'del') a.splice(i, 1);
    else if (act === 'w') x.w = Math.max(10, Math.min(100, Math.round(+val || 50)));
    else if (act === 'xy') { if (val.w) x.w = Math.max(10, Math.min(100, Math.round(+val.w))); x.pos = 'free'; x.x = Math.max(0, Math.min(100 - (num(x.w) || 50), Math.round((+val.x || 0) * 10) / 10)); x.y = Math.max(0, Math.min(6000, Math.round(+val.y || 0))); } // 사진이 문서 오른쪽 밖으로 나가지 않게 x+w ≤ 100 (Grok 6차)
    else if (act === 'up' || act === 'down') {
      if (x.pos === 'free') { x.pos = act === 'up' ? 'top' : 'after'; return JSON.stringify(a); }
      var dir = act === 'up' ? -1 : 1, zi = PIC_ZONES.indexOf(x.pos), same = a.filter(function (y) { return y.pos === x.pos; }), k = same.indexOf(x), nb = same[k + dir];
      if (nb) { var j = a.indexOf(nb); a[i] = nb; a[j] = x; }
      else if (PIC_ZONES[zi + dir]) { a.splice(i, 1); x.pos = PIC_ZONES[zi + dir]; if (dir < 0) a.push(x); else a.unshift(x); }
    }
    return JSON.stringify(a);
  }
  function picsBox(d) {
    return '<div class="wide lg-pics" id="lg-pics"><input type="hidden" name="pics" value="' + esc(JSON.stringify(picParse(d.pics))) + '"><div class="lg-pich"><b>사진</b> <button type="button" class="lg-btn sm" data-act="pic-add">' + ico('plus') + '사진 추가</button><input type="file" id="lg-pic-file" accept="image/*" multiple hidden><span class="lg-mute">복사한 사진은 이 창 아무 곳에서 붙여넣기(Ctrl+V) · 문서마다 ' + PIC_MAX + '장</span></div><div id="lg-picl"></div></div>';
  }
  function picsWire(form) {
    var box = $('#lg-pics', form); if (!box) return;
    var hid = form.elements.pics, fi = $('#lg-pic-file', form);
    function get() { return picParse(hid.value); }
    function set(a) { hid.value = JSON.stringify(a); paint(); form.dispatchEvent(new Event('input', {bubbles: true})); }
    function paint() {
      var a = get();
      $('#lg-picl', form).innerHTML = a.map(function (x, i) {
        return '<div class="lg-pici" data-i="' + i + '"><img src="' + esc(PIC[x.r] || '') + '" alt="첨부 사진 ' + (i + 1) + '"><div class="lg-pico">'
          + '<select data-pk="pos" aria-label="사진 위치">' + (form._pos || PIC_POS).map(function (p) { return '<option value="' + p[0] + '"' + (x.pos === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>'
          + '<select data-pk="w" aria-label="사진 크기">' + (PIC_W.some(function (p) { return p[0] === x.w; }) ? PIC_W : PIC_W.concat([[x.w, x.w + '%']]).sort(function (p, q) { return p[0] - q[0]; })).map(function (p) { return '<option value="' + p[0] + '"' + (x.w === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>'
          + '<input data-pk="c" maxlength="60" placeholder="설명 (선택)" value="' + esc(x.c) + '" aria-label="사진 설명">'
          + '<span><button type="button" class="lg-btn sm" data-pm="-1" aria-label="앞으로"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="lg-btn sm" data-pm="1" aria-label="뒤로"' + (i < a.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="lg-btn sm danger" data-pm="x" aria-label="사진 빼기">×</button></span></div></div>';
      }).join('');
      a.forEach(function (x) { if (!PIC[x.r]) picLoad(x.r).then(function (u) { if (u) { var im = $('[data-i] img[src=""]', form); if (im) paint(); } }); });
    }
    function add(files) {
      var room = PIC_MAX - get().length; files = files.filter(function (f) { return /^image\//.test(f.type); }).slice(0, Math.max(0, room));
      if (!files.length) { toast(room > 0 ? '사진 파일만 넣을 수 있습니다.' : '사진은 문서마다 ' + PIC_MAX + '장까지입니다.', true); return; }
      toast('사진 ' + files.length + '장 넣는 중…');
      files.reduce(function (p, f) { return p.then(function () { return picStore(f).then(function (r) { var a = get(); a.push({r: r, pos: 'after', w: files.length > 1 ? 50 : 100, c: ''}); set(a); }); }); }, Promise.resolve())
        .then(function () { toast('사진을 넣었습니다. 위치·크기를 고를 수 있습니다.'); })
        .catch(function () { toast(mode === 'sheet' ? '사진을 구글 드라이브에 저장하지 못했습니다. 연결을 확인하세요.' : '사진을 저장하지 못했습니다.', true); });
    }
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-act="pic-add"]')) { e.stopPropagation(); fi.click(); return; }
      var b = e.target.closest('[data-pm]'); if (!b) return; e.stopPropagation();
      var i = +b.closest('[data-i]').getAttribute('data-i'), a = get(), m = b.getAttribute('data-pm');
      if (m === 'x') a.splice(i, 1); else { var j = i + (+m); if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; }
      set(a);
    }, true);
    box.addEventListener('change', function (e) { var k = e.target.getAttribute('data-pk'); if (!k) return; var i = +e.target.closest('[data-i]').getAttribute('data-i'), a = get(); a[i][k] = k === 'w' ? +e.target.value : e.target.value; hid.value = JSON.stringify(a); form.dispatchEvent(new Event('input', {bubbles: true})); });
    box.addEventListener('input', function (e) { if (e.target.getAttribute('data-pk') !== 'c') return; var i = +e.target.closest('[data-i]').getAttribute('data-i'), a = get(); a[i].c = e.target.value.slice(0, 60); hid.value = JSON.stringify(a); });
    fi.onchange = function () { add([].slice.call(fi.files)); fi.value = ''; };
    form._picAdd = add; form._picPaint = paint;
    form.addEventListener('paste', function (e) { var fs = clipImgs(e); if (!fs.length) return; e.preventDefault(); var ltr = e.target.closest && e.target.closest('#lg-lb tr'); if (ltr) linePicPut(ltr, fs[0]); else add(fs); });
    form.addEventListener('dragover', function (e) { if (e.dataTransfer && [].some.call(e.dataTransfer.types || [], function (t) { return t === 'Files'; }) && e.target.closest('#lg-pics')) e.preventDefault(); });
    box.addEventListener('drop', function (e) { var fs = [].slice.call((e.dataTransfer || {}).files || []).filter(function (f) { return /^image\//.test(f.type); }); if (fs.length) { e.preventDefault(); e.stopPropagation(); add(fs); } });
    paint();
  }
  // ---------- 문서 모양 위에서 바로 고치기: 작성 창·보내기 창 공통 (2026-11-18) ----------
  function formDoc(form, d, type) {
    var k = captureDoc() || {}, pid = form.pid.value, pt = byId('partners', pid) || {}, vat = form.vat.value, s1 = 0, s2 = 0, xn = JSON.parse(k.xcols || '[]').length;
    var L = $$('#lg-lb tr', form).map(function (tr, ti) { var r = readLine(tr, xn); r._ti = ti; return r; }).filter(function (l) { return String(l.name || '').trim() || num(l.qty) || num(l.price) || l.pic; }).map(function (l) { var c = calcLine(num(l.qty), num(l.price), vat); s1 += c.sup; s2 += c.tax; return {_ti: l._ti, pic: l.pic || '', pich: l.pich || 0, name: l.name, spec: l.spec, note: l.note, xvals: l.xvals || '[]', qty: num(l.qty), price: num(l.price), sup: c.sup, tax: c.tax}; });
    var pm = form.elements.pnm ? form.elements.pnm.value.trim() : ''; return {id: '_pv', type: type, no: d.no || '(저장 때 번호)', date: k.date, pid: pid, pname: pm || pt.name || '', pbrn: k.pbrn || '', pceo: k.pceo || '', paddr: k.paddr || '', pbiz: k.pbiz || '', pitem: k.pitem || '', vat: vat, sup: s1, tax: s2, total: s1 + s2, memo: k.memo || '', title: k.title || '', sub: k.sub || '', wname: k.wname || '', wtel: k.wtel || '', rname: k.rname || '', rtel: k.rtel || '', xcols: k.xcols, xrows: k.xrows, xorder: k.xorder, pics: form.elements.pics ? form.elements.pics.value : '', ret: d.ret || '', _L: L};
  }
  // H = {side, edit(f, v, el), img(f, files, el), move(fromTi, toTi), pick(f, p, el), done()}
  // 문서 모양 확대·축소: [−][맞춤][+] 버튼, 두 손가락 벌리기·오므리기, Ctrl+휠. 1배 = 화면 폭에 맞춤
  function pvZoom(box, sz, frame, bar) {
    var z = 1, k = 1, off = 0, lab = bar && bar.querySelector('[data-zl]');
    function docH() { try { var b = frame.contentDocument && frame.contentDocument.body; if (b) return Math.max(1123, Math.ceil(b.scrollHeight) + 40); } catch (e) {} return 1123; }
    function zmax() { return 2.5 / Math.min(1, (box.clientWidth || 600) / 794); }
    function apply() {
      var w = box.clientWidth || 600, fk = Math.min(1, w / 794), h = docH(); k = fk * z; off = Math.max(0, (w - 794 * k) / 2);
      frame.style.width = '794px'; frame.style.height = h + 'px'; frame.style.transformOrigin = '0 0'; frame.style.transform = 'translateX(' + off + 'px) scale(' + k + ')';
      sz.style.width = (794 * k > w ? Math.ceil(794 * k) + 'px' : '100%'); sz.style.height = Math.ceil(h * k) + 'px';
      if (lab) lab.textContent = Math.round(k * 100) + '%';
      if (bar) { var mi = bar.querySelector('[data-z="-"]'), pl = bar.querySelector('[data-z="+"]'); if (mi) mi.disabled = z <= 1.001; if (pl) pl.disabled = z >= zmax() - 0.001; }
    }
    function set(nz, dx, dy, bx, by) { // (dx,dy) 문서 위 점이 상자 안 (bx,by) 자리에 그대로 있도록
      nz = Math.max(1, Math.min(zmax(), nz)); if (Math.abs(nz - z) < 0.001) return;
      if (dx == null) { bx = box.clientWidth / 2; by = Math.min(box.clientHeight, window.innerHeight) / 2; dx = (box.scrollLeft + bx - off) / k; dy = (box.scrollTop + by) / k; }
      z = nz; apply(); box.scrollLeft = Math.max(0, dx * k + off - bx); box.scrollTop = Math.max(0, dy * k - by);
    }
    if (bar) bar.addEventListener('click', function (e) { var b = e.target.closest('[data-z]'); if (!b) return; var c = b.getAttribute('data-z'); if (c === '0') { z = 1; apply(); box.scrollLeft = 0; } else set(c === '+' ? z * 1.4 : z / 1.4); });
    frame.addEventListener('load', function () {
      apply(); setTimeout(apply, 80); setTimeout(apply, 300);
      var fd; try { fd = frame.contentDocument; } catch (e) { return; } if (!fd) return;
      var p0 = null;
      function mid(t) { return {x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1}; }
      fd.addEventListener('touchstart', function (e) { if (e.touches.length !== 2) { p0 = null; return; } var m = mid(e.touches); p0 = {m: m, z: z, bx: m.x * k + off - box.scrollLeft, by: m.y * k - box.scrollTop}; }, {passive: true});
      fd.addEventListener('touchmove', function (e) { if (!p0 || e.touches.length !== 2) return; e.preventDefault(); var m = mid(e.touches); set(p0.z * m.d / p0.m.d, p0.m.x, p0.m.y, p0.bx, p0.by); }, {passive: false});
      fd.addEventListener('touchend', function (e) { if (e.touches.length < 2) p0 = null; });
      fd.addEventListener('wheel', function (e) { if (!e.ctrlKey) return; e.preventDefault(); set(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY, e.clientX * k + off - box.scrollLeft, e.clientY * k - box.scrollTop); }, {passive: false});
    });
    var onRz2 = function () { if (!box.isConnected) { window.removeEventListener('resize', onRz2); return; } apply(); }; window.addEventListener('resize', onRz2);
    return {fit: apply};
  }
  function zoomBar() { return '<span class="lg-zoom" role="group" aria-label="문서 확대·축소"><button type="button" class="lg-btn sm" data-z="-" aria-label="축소">−</button><button type="button" class="lg-btn sm" data-z="0" title="화면 폭에 맞추기">맞춤</button><span data-zl aria-live="polite">100%</span><button type="button" class="lg-btn sm" data-z="+" aria-label="확대">+</button></span>'; }
  // 문서 미리보기 위 사진 조절: ↑↓ 앞뒤(위치 묶음 넘나듦)·× 빼기·오른쪽 아래 동그라미 끌어 크기 (작성 창·보내기 창·품의서 공통)
  function wirePicCtl(fd, H) {
      fd.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pvpic]'); if (b && H.pic) { e.preventDefault(); e.stopPropagation(); H.pic(+b.closest('[data-pi]').getAttribute('data-pi'), b.getAttribute('data-pvpic')); return; } var lb = e.target.closest && e.target.closest('[data-pvlp]'); if (lb && H.lpic) { e.preventDefault(); H.lpic(+lb.closest('[data-lp]').getAttribute('data-lp'), 'del'); } });
    var mv = null; // 사진 옮기기: 사진을 눌러 끌면 문서 아무 자리로(자유 위치)
    function mvRoot(el) { return el.closest('.lg-apdoc') || el.ownerDocument.body; }
    fd.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return; var f = e.target.closest && e.target.closest('[data-pi]'); if (!f || (e.target.closest('[data-pvrz],[data-pvpic]'))) return;
      e.preventDefault(); var root = mvRoot(f), rr = root.getBoundingClientRect(), fr = f.getBoundingClientRect();
      mv = {f: f, root: root, sx: e.clientX, sy: e.clientY, l0: fr.left - rr.left, t0: fr.top - rr.top, w: fr.width, h: fr.height, rw: rr.width || 1, on: false, ghost: null};
      try { f.setPointerCapture(e.pointerId); } catch (x) {}
    });
    var evd = fd.nodeType === 9 ? fd : (fd.ownerDocument || fd); // 손가락이 미리보기 밖으로 나가도 계속 따라간다(끄는 동안만 붙임)
    function evOn() { evd.addEventListener('pointermove', evMove); evd.addEventListener('pointerup', evUp); evd.addEventListener('pointercancel', evCancel); }
    function evOff() { evd.removeEventListener('pointermove', evMove); evd.removeEventListener('pointerup', evUp); evd.removeEventListener('pointercancel', evCancel); }
    function evUp() { evOff(); mvEnd(false); } function evCancel() { evOff(); mvEnd(true); }
    fd.addEventListener('pointerdown', function () { if (mv) { evOff(); evOn(); } });
    function evMove(e) {
      if (!mv) return; var dx = e.clientX - mv.sx, dy = e.clientY - mv.sy;
      if (!mv.on) { if (Math.abs(dx) + Math.abs(dy) < 6) return; mv.on = true; var g = mv.f.cloneNode(true); g.removeAttribute('data-pi'); g.classList.add('pvghost'); g.style.cssText = 'position:absolute;margin:0;z-index:30;opacity:.85;pointer-events:none;width:' + mv.w + 'px;left:' + mv.l0 + 'px;top:' + mv.t0 + 'px'; var gi = g.querySelector('img'); if (gi) { gi.style.width = '100%'; gi.style.height = 'auto'; gi.style.maxHeight = 'none'; } mv.root.appendChild(g); mv.ghost = g; mv.f.style.opacity = '.3'; }
      e.preventDefault(); mv.ghost.style.left = Math.max(0, Math.min(mv.rw - mv.w, mv.l0 + dx)) + 'px'; mv.ghost.style.top = Math.max(0, mv.t0 + dy) + 'px';
    }
    // 합계·메모·품목이 적힌 줄·업체 정보 같은 중요한 곳은 가리지 않도록, 겹치면 가장 가까운 빈 자리로 붙인다
    function guardRects(root, skip) {
      var ap = root.classList.contains('lg-apdoc'), rr = root.getBoundingClientRect(), out = [];
      function add(r) { if (r.width > 1 && r.height > 1) out.push({l: r.left - rr.left, t: r.top - rr.top, r: r.right - rr.left, b: r.bottom - rr.top}); }
      var sel = ap ? '.sg,h1,th,.ft' : 'h1,.docsu,.meta,.two,.who,.sum,.xrows,.memo,.foot,table.items thead,table.items tr.tot,.pvtools';
      [].forEach.call(root.querySelectorAll(sel), function (e) { if (!skip.contains(e)) add(e.getBoundingClientRect()); });
      if (ap) {
        [].forEach.call(root.querySelectorAll('td'), function (td) { if (td.querySelector('.body') || td.querySelector('.pics,.pfree')) return; if (String(td.textContent || '').trim()) add(td.getBoundingClientRect()); });
        [].forEach.call(root.querySelectorAll('.body'), function (b) { var rg = root.ownerDocument.createRange(); rg.selectNodeContents(b); [].forEach.call(rg.getClientRects(), add); });
      } else {
        [].forEach.call(root.querySelectorAll('table.items tbody tr'), function (tr) { if (tr.classList.contains('tot')) return; var tx = [].map.call(tr.querySelectorAll('td'), function (td, i) { return i ? td.textContent : ''; }).join('').trim(); if (tx || tr.querySelector('img')) add(tr.getBoundingClientRect()); });
      }
      return out;
    }
    function freeSpot(root, skip, l, t, w, h, fit) {
      var rs = guardRects(root, skip), H0 = Math.max(root.scrollHeight, t + h);
      function hitAt(y, ll, ww, hh) { for (var k = 0; k < rs.length; k++) { var r = rs[k]; if (ll < r.r - 2 && ll + ww > r.l + 2 && y < r.b - 2 && y + hh > r.t + 2) return true; } return false; }
      function hit(y) { return hitAt(y, l, w, h); }
      if (!hit(t)) return {t: t, moved: false};
      if (fit && w > 0 && h > 0) { // 놓은 자리의 빈 칸(위아래 중요한 줄 사이)에 맞게 사진을 줄여 넣는다
        var cy = t + Math.min(h, 60) / 2, top = 0, bot = H0, asp = h / w;
        rs.forEach(function (r) { if (l < r.r - 2 && l + w > r.l + 2) { if (r.b <= cy && r.b > top) top = r.b; if (r.t >= cy && r.t < bot) bot = r.t; } });
        var gh = bot - top - 8;
        if (gh >= 36) { var nh = Math.min(h, gh), nw = nh / asp, ny = Math.min(Math.max(t, top + 4), bot - 4 - nh); if (!hitAt(ny, l, nw, nh)) return {t: ny, w: nw, moved: true, fit: nw < w - 1}; }
      }
      for (var d = 4; d < H0 + h; d += 4) { if (t - d >= 0 && !hit(t - d)) return {t: t - d, moved: true}; if (!hit(t + d)) return {t: t + d, moved: true}; }
      var bot = rs.reduce(function (m, r) { return Math.max(m, r.b); }, 0); return {t: bot + 6, moved: true};
    }
    function mvEnd(cancel) {
      if (!mv) return; var m = mv; mv = null; if (!m.on) return; m.f.style.opacity = '';
      var l = parseFloat(m.ghost.style.left), t = parseFloat(m.ghost.style.top), gh = m.h || m.ghost.getBoundingClientRect().height; m.ghost.remove(); // 끌던 잔상은 원본 크기로 그려질 수 있어 실제 사진 높이를 쓴다
      var nw = m.w;
      if (!cancel) { var sp = freeSpot(m.root, m.f, l, t, m.w, gh, true); if (sp.moved) { t = sp.t; if (sp.w) nw = sp.w; try { toast(sp.fit ? '빈 칸에 맞게 사진을 줄여 넣었습니다. 오른쪽 아래 동그라미로 크기를 바꿀 수 있습니다.' : '합계·메모·품목 줄을 가리지 않는 빈 자리로 붙였습니다.'); } catch (x) {} } }
      if (cancel) return; var i = +m.f.getAttribute('data-pi');
      if (H.pic) H.pic(i, 'xy', {x: l / m.rw * 100, y: t, w: Math.max(10, Math.min(100, Math.round(nw / m.rw * 100)))});
    }
    var rz = null; // 사진 크기: 오른쪽 아래 동그라미를 끈다(마우스·손가락)
    fd.addEventListener('pointerdown', function (e) {
      var h = e.target.closest && e.target.closest('[data-pvrz]'); if (!h) return; e.preventDefault(); e.stopPropagation();
      var f = h.closest('[data-pi]'), lp = h.closest('[data-lp]'), el = f || lp; if (!el) return;
      var im = el.querySelector('img'), r = el.getBoundingClientRect(), cw = f ? (f.parentNode.classList.contains('pfree') ? mvRoot(f).getBoundingClientRect().width : f.parentNode.getBoundingClientRect().width) : 0;
      rz = {f: f, lp: lp, im: im, x: e.clientX, y: e.clientY, w0: r.width, h0: im ? im.getBoundingClientRect().height : 60, cw: cw || 1, v: null, lab: el.querySelector('.pvsz')}; el.classList.add('rzing');
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
    });
    fd.addEventListener('pointermove', function (e) {
      if (!rz) return; e.preventDefault();
      if (rz.f) { var w = Math.max(10, Math.min(100, Math.round((rz.w0 + e.clientX - rz.x) / rz.cw * 20) * 5)); rz.v = w; rz.f.style.width = (w === 100 || rz.f.parentNode.classList.contains('pfree') ? w : w - 2) + '%'; if (rz.lab) rz.lab.textContent = w + '%'; }
      else { var hh = Math.max(30, Math.min(400, Math.round(rz.h0 + e.clientY - rz.y))); rz.v = hh; if (rz.im) { rz.im.style.height = hh + 'px'; rz.im.style.maxHeight = 'none'; rz.im.style.width = 'auto'; } if (rz.lab) rz.lab.textContent = hh + 'px'; }
    });
    function rzEnd(cancel) { if (!rz) return; var z = rz; rz = null; (z.f || z.lp).classList.remove('rzing'); if (cancel || z.v == null) return; if (z.f && H.pic) { var rt = mvRoot(z.f); if (z.f.parentNode.classList.contains('pfree')) { var rr2 = rt.getBoundingClientRect(), fr2 = z.f.getBoundingClientRect(), sp2 = freeSpot(rt, z.f, fr2.left - rr2.left, fr2.top - rr2.top, fr2.width, fr2.height, true); if (sp2.moved) { H.pic(+z.f.getAttribute('data-pi'), 'xy', {x: (fr2.left - rr2.left) / (rr2.width || 1) * 100, y: sp2.t, w: sp2.w ? Math.max(10, Math.min(100, Math.round(sp2.w / (rr2.width || 1) * 100))) : z.v}); try { toast('합계·메모·품목 줄을 가리지 않도록 자리를 옮겼습니다.'); } catch (x) {} return; } } H.pic(+z.f.getAttribute('data-pi'), 'w', z.v); } else if (z.lp && H.lpic) H.lpic(+z.lp.getAttribute('data-lp'), 'h', z.v); }
    fd.addEventListener('pointerup', function () { rzEnd(false); }); fd.addEventListener('pointercancel', function () { rzEnd(true); });
  }
  function pvEditable(frame, H) {
    var ac = null, dg = null;
    function fdoc() { try { return frame.contentDocument; } catch (e) { return null; } }
    function editing() { var fd = fdoc(); return !!pop || (document.activeElement === frame && fd && fd.activeElement && fd.activeElement.isContentEditable); }
    function val(el) { var f = el.getAttribute('data-f'), v = String(el.innerText || '').replace(/ /g, ' '); return f === 'memo' ? v.replace(/\n$/, '') : v.replace(/\s*\n\s*/g, ' ').trim(); }
    function acHide() { if (ac && ac.box) ac.box.remove(); ac = null; }
    function acPaint() { if (ac) [].forEach.call(ac.box.children, function (x, i) { x.classList.toggle('on', i === ac.i); }); }
    function acPick(p) { if (!ac || !p) return; var el = ac.el; acHide(); el.textContent = p.name; H.edit(el.getAttribute('data-f'), p.name, el); if (H.pick) H.pick(el.getAttribute('data-f'), p, el); el.blur(); }
    function acShow(fd, el) {
      if (!/:name$/.test(el.getAttribute('data-f') || '')) return acHide();
      var q = String(el.innerText || '').trim(), list = q ? prodSearch(q, H.side) : [];
      if (!list.length) return acHide();
      if (!ac || ac.el !== el) { acHide(); ac = {el: el, box: fd.createElement('div'), i: -1}; ac.box.className = 'pvac'; fd.body.appendChild(ac.box); ac.box.addEventListener('mousedown', function (e) { var it = e.target.closest('[data-i]'); if (!it) return; e.preventDefault(); acPick(ac.list[+it.getAttribute('data-i')]); }); }
      ac.list = list; ac.i = 0;
      var r = el.getBoundingClientRect(), sy = fd.scrollingElement.scrollTop;
      ac.box.style.left = Math.round(r.left) + 'px'; ac.box.style.top = Math.round(r.bottom + sy + 2) + 'px';
      ac.box.innerHTML = list.map(function (p, i) { var pr = H.side === 'sale' ? p.price : p.cost; return '<div data-i="' + i + '"><span>' + esc(p.name) + (p.spec ? ' <small>' + esc(p.spec) + '</small>' : '') + '</span><small>' + (pr ? won(pr) + '원' : '') + '</small></div>'; }).join('');
      acPaint();
    }
    var pop = null;
    function popHide() { if (pop) pop.remove(); pop = null; }
    function popAt(fd, el) { popHide(); pop = fd.createElement('div'); pop.className = 'pvpop'; var r = el.getBoundingClientRect(), sy = fd.scrollingElement.scrollTop; pop.style.left = Math.max(4, Math.round(r.left)) + 'px'; pop.style.top = Math.round(r.bottom + sy + 2) + 'px'; fd.body.appendChild(pop); return pop; }
    function choose(fd, el) { // 날짜·부가세·거래처는 눌러서 고른다
      var k = el.getAttribute('data-pick'), box = popAt(fd, el);
      function set(v) { popHide(); H.edit(k, v, el); H.done(); }
      if (k === 'date') { box.innerHTML = '<input type="date" aria-label="날짜">'; var di = box.firstChild; di.value = el.getAttribute('data-v') || today(); di.onchange = function () { if (di.value) set(di.value); }; di.focus(); try { di.showPicker(); } catch (e) {} return; }
      if (k === 'vat') { box.innerHTML = Object.keys(ENC.docs.vat).map(function (v) { return '<div data-v="' + v + '">부가세 ' + esc(ENC.docs.vat[v]) + '</div>'; }).join(''); box.onclick = function (e) { var it = e.target.closest('[data-v]'); if (it) set(it.getAttribute('data-v')); }; return; }
      if (k === 'pid') {
        box.innerHTML = '<input type="search" placeholder="거래처 이름·대표자·전화" aria-label="거래처 찾기"><div class="pl"></div>';
        var q = box.firstChild, pl = box.lastChild, side = H.side;
        function paint() { var qv = q.value.trim(), a = qv ? partnerSearch(q.value) : S.partners.filter(function (p) { return live(p) && (!side || !p.kind || p.kind === side || p.kind === 'both'); }).slice(0, 12); pl.innerHTML = (a.length ? a.map(function (p) { return '<div data-v="' + esc(p.id) + '">' + esc(p.name) + (p.ceo ? ' <small>' + esc(p.ceo) + '</small>' : '') + '</div>'; }).join('') : '') + (qv && H.raw ? '<div data-raw="1" class="raw">"' + esc(qv) + '" 그대로 쓰기 <small>거래처 등록 안 함 · 등록번호·대표·주소는 문서 칸에 바로 쓰기</small></div>' : (!a.length ? '<p style="margin:4px;color:#666">상호를 쓰면 등록 안 된 곳도 그대로 쓸 수 있습니다.</p>' : '')); }
        q.oninput = paint; q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var f1 = pl.querySelector('[data-v],[data-raw]'); if (f1 && f1.hasAttribute('data-raw')) { popHide(); H.raw(q.value.trim()); } else if (f1) set(f1.getAttribute('data-v')); } else if (e.key === 'Escape') popHide(); };
        pl.onclick = function (e) { var it = e.target.closest('[data-v],[data-raw]'); if (!it) return; if (it.hasAttribute('data-raw')) { popHide(); H.raw(q.value.trim()); } else set(it.getAttribute('data-v')); };
        paint(); q.focus();
      }
    }
    function wire() {
      var fd = fdoc(); if (!fd || !fd.body) return; ac = null; dg = null; pop = null;
      fd.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest('[data-pick]'); if (el) { e.preventDefault(); choose(fd, el); } else if (pop && !pop.contains(e.target)) popHide(); });
      try { if (frame._y) fd.scrollingElement.scrollTop = frame._y; } catch (e) {}
      fd.addEventListener('input', function (e) {
        var el = e.target.closest && e.target.closest('[data-f]'); if (!el) return;
        if (/:(price|qty)$|^amt$/.test(el.getAttribute('data-f') || '')) { // 금액·수량은 쓰는 동안 1,000,000처럼 쉼표 (2026-11-19)
          var raw = String(el.innerText || '').replace(/[^\d.]/g, ''), ip = raw.split('.'), f2 = ip[0] ? (+ip[0]).toLocaleString('ko-KR') + (ip.length > 1 ? '.' + ip.slice(1).join('').slice(0, 2) : '') : '';
          if (f2 !== el.innerText) { el.textContent = f2; try { var sel = fd.getSelection(), rg = fd.createRange(); rg.selectNodeContents(el); rg.collapse(false); sel.removeAllRanges(); sel.addRange(rg); } catch (x) {} }
        }
        H.edit(el.getAttribute('data-f'), val(el), el); acShow(fd, el);
      });
      fd.addEventListener('keydown', function (e) {
        var el = e.target.closest && e.target.closest('[data-f]'); if (!el) return;
        if (ac && ac.el === el && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); ac.i = (ac.i + (e.key === 'ArrowDown' ? 1 : -1) + ac.list.length) % ac.list.length; acPaint(); return; }
        if (ac && ac.el === el && e.key === 'Escape') { e.preventDefault(); acHide(); return; }
        if (e.key !== 'Enter' || e.isComposing) return;
        if (ac && ac.el === el && ac.i >= 0) { e.preventDefault(); acPick(ac.list[ac.i]); return; }
        if (el.getAttribute('data-f') === 'memo' && !e.ctrlKey) return;
        e.preventDefault(); var all = [].slice.call(fd.querySelectorAll('[data-f]')), i = all.indexOf(el), nx = all[i + 1];
        if (nx && !e.ctrlKey) nx.focus(); else el.blur();
      });
      fd.addEventListener('paste', function (e) { // 그림: 품목 줄 칸이면 그 줄 품명 아래, 다른 곳이면 문서 사진. 글자: 모양 없이 글자만
        var el = e.target.closest && e.target.closest('[data-f]'), ims = clipImgs(e);
        if (ims.length) { e.preventDefault(); H.img(el ? el.getAttribute('data-f') : '', ims, el); return; }
        if (!el) return;
        var t = (e.clipboardData || window.clipboardData).getData('text/plain'); e.preventDefault();
        if (el.getAttribute('data-f') !== 'memo') t = t.replace(/\s*\n\s*/g, ' ');
        try { fd.execCommand('insertText', false, t); } catch (x) { el.textContent += t; H.edit(el.getAttribute('data-f'), val(el), el); }
      });
      fd.addEventListener('focusout', function () { setTimeout(function () { if (ac && fd.activeElement !== ac.el) acHide(); if (!editing() && !pop) H.done(); }, 120); }); // 다 쓰고 나오면 합계·번호를 다시 그린다
      // 줄 순서: 번호 칸(::)을 끌어 다른 줄에 놓는다(마우스·손가락 모두)
      fd.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-pvact]'); if (a && H.act) { e.preventDefault(); H.act(a.getAttribute('data-pvact')); } });
      fd.addEventListener('keydown', function (e) { var a = e.target.closest && e.target.closest('[data-pvact]'); if (a && H.act && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); H.act(a.getAttribute('data-pvact')); } });
      wirePicCtl(fd, H);
      var cg = null; // 칸 순서: 제목 칸을 끌어 다른 제목 칸에 놓는다
      fd.addEventListener('pointerdown', function (e) { var th = e.target.closest && e.target.closest('th.mv[data-col]'); if (!th || !H.colMove) return; e.preventDefault(); cg = {from: th.getAttribute('data-col'), th: th, over: null}; th.classList.add('dcs'); try { th.setPointerCapture(e.pointerId); } catch (x) {} });
      fd.addEventListener('pointermove', function (e) { if (!cg) return; var t = fd.elementFromPoint(e.clientX, e.clientY), th = t && t.closest && t.closest('thead th[data-col]'); if (cg.over && cg.over !== th) cg.over.classList.remove('dct'); cg.over = th && th !== cg.th && th.getAttribute('data-col') !== 'no' ? th : null; if (cg.over) cg.over.classList.add('dct'); });
      function colEnd(cancel) { if (!cg) return; var c0 = cg; cg = null; c0.th.classList.remove('dcs'); if (c0.over) c0.over.classList.remove('dct'); if (!cancel && c0.over) H.colMove(c0.from, c0.over.getAttribute('data-col')); }
      fd.addEventListener('pointerup', function () { colEnd(false); }); fd.addEventListener('pointercancel', function () { colEnd(true); });
      fd.addEventListener('pointerdown', function (e) { var c = e.target.closest && e.target.closest('[data-drag]'); if (!c) return; e.preventDefault(); dg = {from: +c.getAttribute('data-drag'), tr: c.parentNode, over: null}; dg.tr.classList.add('dgs'); try { c.setPointerCapture(e.pointerId); } catch (x) {} });
      fd.addEventListener('pointermove', function (e) {
        if (!dg) return; var t = fd.elementFromPoint(e.clientX, e.clientY), tr = t && t.closest && t.closest('tbody tr');
        if (tr && tr.classList.contains('tot')) tr = null;
        if (dg.over && dg.over !== tr) dg.over.classList.remove('dgt');
        dg.over = tr; if (tr) tr.classList.add('dgt');
      });
      function end(cancel) {
        if (!dg) return; var d0 = dg; dg = null; d0.tr.classList.remove('dgs'); if (d0.over) d0.over.classList.remove('dgt');
        if (cancel || !d0.over || d0.over === d0.tr) return;
        var tc = d0.over.querySelector('[data-drag]'); H.move(d0.from, tc ? +tc.getAttribute('data-drag') : null);
      }
      fd.addEventListener('pointerup', function () { end(false); }); fd.addEventListener('pointercancel', function () { end(true); });
    }
    frame.addEventListener('load', wire);
    return {editing: editing, keepScroll: function () { var fd = fdoc(); try { frame._y = fd ? fd.scrollingElement.scrollTop : 0; } catch (e) {} }};
  }
  function pvWire(form, d, type) { // 작성 창: 문서 위에서 고친 값은 왼쪽 입력칸에 그대로 들어간다(저장은 저장 버튼)
    var dlg = form.closest('.lg-dlg') || $('#lg-dlg'), btn = $('[data-act="pv-toggle"]', form), tmr = null, frame = null, ed = null, claimed = {};
    if (!btn || !dlg) return;
    function draw() {
      if (!frame || ed.editing()) return;
      var td = formDoc(form, d, type); td._edit = true; td._pad = d._pad || 0;
      picsReady(td).then(function () { if (!frame || ed.editing()) return; ed.keepScroll(); try { frame.srcdoc = docHtml(td); } catch (e) {} });
    }
    function later(ms) { clearTimeout(tmr); tmr = setTimeout(draw, ms); }
    var zm = null;
    function fit() { if (zm) zm.fit(); }
    function rowFor(f) { // l:<입력칸 줄 번호> 는 그 줄, n:<빈 줄 번호> 는 비어 있는 입력칸 줄을 먼저 쓰고 없으면 줄을 더한다.
      var m = /^(l|n):(\d+):/.exec(f || ''); if (!m) return null;
      var trs = $$('#lg-lb tr', form);
      if (m[1] === 'l') return trs[+m[2]];
      var tr = claimed[m[2]];
      if (tr && tr.isConnected) return tr;
      var used = Object.keys(claimed).map(function (k) { return claimed[k]; });
      tr = trs.filter(function (r) { var l = readLine(r, 0); return used.indexOf(r) < 0 && !String(l.name || '').trim() && !num(l.qty) && !num(l.price) && !String(l.spec || '').trim(); })[0];
      if (!tr) { $('#lg-lb', form).insertAdjacentHTML('beforeend', lineRow({}, formXcols(), formOrder())); bindLineTas(form); trs = $$('#lg-lb tr', form); tr = trs[trs.length - 1]; }
      claimed[m[2]] = tr; return tr;
    }
    var H = {
      side: (DOCT[type] || {}).side,
      edit: function (f, v) {
        var inp;
        if (f === 'date' || f === 'vat' || f === 'pid') { var fe = form.elements[f]; if (!fe) return; if (f === 'pid' && !fe.querySelector('option[value="' + String(v).replace(/"/g, '') + '"]')) { var pp = byId('partners', v); if (!pp) return; var op = document.createElement('option'); op.value = pp.id; op.textContent = pp.name; fe.appendChild(op); } fe.value = v; fe.dispatchEvent(new Event('change', {bubbles: true})); return; }
        if (/^(pnm|pbrn|pceo|paddr|pbiz|pitem)$/.test(f)) { inp = form.elements[f]; var dt = form.querySelector('.lg-pman'); if (dt) dt.open = true; }
        else if (/^(title|sub|memo|rname|rtel|wname|wtel)$/.test(f)) { inp = form.elements[f]; if (inp && (f === 'rname' || f === 'rtel')) inp.setAttribute('data-auto', '0'); }
        else {
          var k = (/:(\w+)$/.exec(f || '') || [])[1], tr = rowFor(f); if (!tr || !k) return;
          inp = k.charAt(0) === 'x' ? tr.querySelector('.l-xv[data-x="' + (+k.slice(1)) + '"]') : $('.l-' + k, tr);
          if (inp && (k === 'qty' || k === 'price')) v = String(v).replace(/[^\d.\-]/g, '');
        }
        if (!inp || inp.readOnly || inp.disabled) return; // 입력칸에서 막아 둔 칸(입고 완료·반품 수량 등)은 문서에서도 못 고친다 (Grok 3차)
        inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true}));
      },
      pick: function (f, p) { var tr = rowFor(f), nm = tr && $('.l-name', tr); if (nm) nm.setAttribute('data-prod', p.id); },
      raw: form.elements.pnm ? function (name) { var fe = form.elements.pid; if (fe) { fe.value = ''; fe.dispatchEvent(new Event('change', {bubbles: true})); } form.elements.pnm.value = name; var dt = form.querySelector('.lg-pman'); if (dt) dt.open = true; form.elements.pnm.dispatchEvent(new Event('input', {bubbles: true})); later(20); toast('"' + name + '"을(를) 거래처 등록 없이 썼습니다. 등록번호·대표·주소는 문서 칸을 눌러 쓰세요.'); } : null,
      img: function (f, files, el) { var tr = f && rowFor(f); if (tr) linePicPut(tr, files[0]).then(function () { if (el) el.blur(); later(30); }); else if (form._picAdd) form._picAdd(files); },
      pic: function (i, act, val) { var hid = form.elements.pics; if (!hid) return; hid.value = picOp(hid.value, i, act, val); if (form._picPaint) form._picPaint(); form.dispatchEvent(new Event('input', {bubbles: true})); later(20); if (act === 'w') toast('사진 크기를 ' + val + '%로 바꿨습니다.'); },
      lpic: function (ti, act, val) { var tr = $$('#lg-lb tr', form)[ti]; if (!tr) return; if (act === 'del') linePicSet(tr, ''); else { var h = $('.l-pic', tr); if (h) h.setAttribute('data-h', val); form.dispatchEvent(new Event('input', {bubbles: true})); toast('줄 사진 높이를 ' + val + 'px로 바꿨습니다.'); } later(20); },
      move: function (from, to) {
        var trs = $$('#lg-lb tr', form), src = trs[from], dst = to != null ? trs[to] : null; if (!src) return;
        if (dst) { if (trs.indexOf(dst) > trs.indexOf(src)) dst.after(src); else dst.before(src); } else $('#lg-lb', form).appendChild(src);
        claimed = {}; form.dispatchEvent(new Event('input', {bubbles: true})); later(20); toast('줄 순서를 바꿨습니다.');
      },
      done: function () { later(30); },
      colMove: function (from, to) { claimed = {}; syncLineTable(formXcols(), moveColTo(formOrder(), from, to)); later(20); toast('칸 순서를 바꿨습니다. 저장해야 남습니다.'); },
      act: function (a) {
        if (a === 'addrow') { d._pad = (d._pad || 0) + 1; later(10); }
        else if (a === 'addcol') { var xb = form.querySelector('[data-act=xcol-add]'); if (!xb || xb.disabled) { toast('추가 칸은 더 늘릴 수 없습니다.', true); return; } xb.click(); claimed = {}; later(30); }
      }
    };
    btn.onclick = function () {
      var on = !dlg.classList.contains('lg-pvon');
      dlg.classList.toggle('lg-pvon', on); btn.setAttribute('aria-pressed', on); btn.innerHTML = on ? '문서 모양 닫기' : '문서 모양으로 보며 쓰기';
      var pane = $('#lg-pvpane', dlg);
      if (on && !pane) { pane = document.createElement('div'); pane.id = 'lg-pvpane'; pane.className = 'lg-pvpane'; pane.innerHTML = '<div class="lg-pvh"><b>문서에서 바로 쓰기</b><span class="lg-mute" title="점선 칸은 눌러 쓰기 · 주황 칸(거래처·날짜·부가세)은 눌러 고르기 · :: 끌어 순서 · 그림 Ctrl+V">칸을 눌러 바로 고치기</span><button type="button" class="lg-btn sm" data-pvswap title="문서와 입력칸 자리 바꾸기">좌우 바꾸기</button><button type="button" class="lg-btn sm" data-pvmode>입력칸도 보기</button><button type="button" class="lg-btn sm pri" data-pvsave>저장</button><button type="button" class="lg-btn sm lg-pvx">닫기</button></div><div class="lg-pvzb">' + zoomBar() + '<span class="lg-mute">두 손가락으로 벌려 확대</span></div><div class="lg-pvbox"><div class="lg-pvsz"><iframe title="문서 모양 (눌러서 고치기)" sandbox="allow-same-origin allow-modals"></iframe></div></div>'; dlg.appendChild(pane); frame = $('iframe', pane); ed = pvEditable(frame, H); zm = pvZoom($('.lg-pvbox', pane), $('.lg-pvsz', pane), frame, $('.lg-zoom', pane)); $('.lg-pvx', pane).onclick = function () { btn.click(); };
        $('[data-pvsave]', pane).onclick = function () { var sb = form.querySelector('.lg-fa button.pri[type=submit]'); if (form.requestSubmit) form.requestSubmit(sb); else sb.click(); };
        $('[data-pvmode]', pane).onclick = function () { docFirst(!dlg.classList.contains('lg-docfirst'), true); };
        $('[data-pvswap]', pane).onclick = function () { var sw = !dlg.classList.contains('lg-pvswap'); dlg.classList.toggle('lg-pvswap', sw); lsSet('dgb-ledger-pvswap', sw ? '1' : '0'); setTimeout(fit, 0); };
        var sp = document.createElement('div'); sp.className = 'lg-pvsplit'; sp.setAttribute('role', 'separator'); sp.setAttribute('aria-label', '문서·입력칸 너비 바꾸기 (끌기 또는 좌우 화살표)'); sp.tabIndex = 0; pane.appendChild(sp);
        var sd = null;
        function setW(px) { px = Math.max(420, Math.min(1100, Math.round(px))); dlg.style.setProperty('--pvf', px + 'px'); return px; }
        sp.addEventListener('pointerdown', function (e) { e.preventDefault(); var fr = form.getBoundingClientRect(); sd = {x: e.clientX, w: fr.width}; sp.classList.add('on'); try { sp.setPointerCapture(e.pointerId); } catch (x) {} });
        sp.addEventListener('pointermove', function (e) { if (!sd) return; var dx = e.clientX - sd.x; setW(dlg.classList.contains('lg-pvswap') ? sd.w - dx : sd.w + dx); fit(); });
        function spEnd() { if (!sd) return; sd = null; sp.classList.remove('on'); lsSet('dgb-ledger-pvf', String(parseInt(dlg.style.getPropertyValue('--pvf'), 10) || '')); fit(); }
        sp.addEventListener('pointerup', spEnd); sp.addEventListener('pointercancel', spEnd);
        sp.addEventListener('keydown', function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); var w0 = form.getBoundingClientRect().width, dir = (e.key === 'ArrowRight' ? 1 : -1) * (dlg.classList.contains('lg-pvswap') ? -1 : 1); lsSet('dgb-ledger-pvf', String(setW(w0 + dir * 40))); fit(); });
        var sv = +lsGet('dgb-ledger-pvf'); if (sv) setW(sv); if (lsGet('dgb-ledger-pvswap') !== '0') dlg.classList.add('lg-pvswap'); } // 기본: 왼쪽 문서, 오른쪽 입력칸
      if (on) { frame = $('iframe', pane); fit(); draw(); } else if (pane) { pane.remove(); frame = null; }
      if (pvInit) lsSet('dgb-ledger-pvoff', on ? '0' : '1');
    };
    form.addEventListener('input', function () { later(350); });
    form.addEventListener('change', function () { later(200); });
    var onRz3 = function () { if (!form.isConnected) { window.removeEventListener('resize', onRz3); return; } fit(); }; window.addEventListener('resize', onRz3);
    var pvInit = false; setTimeout(function () { pvInit = true; }, 0);
    function docFirst(on, remember) { // 문서 모양만 크게 보며 쓰기(기본). 입력칸은 [입력칸도 보기]로 펼친다
      dlg.classList.toggle('lg-docfirst', on); var mb = $('#lg-pvpane [data-pvmode]', dlg); if (mb) mb.textContent = on ? '입력칸도 보기' : '문서만 크게';
      if (remember) lsSet('dgb-ledger-docfirst', on ? '1' : '0'); setTimeout(fit, 0);
    }
    if (lsGet('dgb-ledger-docfirst') === '1') { btn.click(); docFirst(true); } // 기본(2026-11-19): 문서 미리보기 + 입력칸 함께(PC 왼쪽 문서·오른쪽 입력칸, 휴대폰 위 문서·아래 입력칸)
    else if (lsGet('dgb-ledger-pvoff') !== '1') btn.click(); // 입력칸 보기를 고른 사람도 문서 모양은 함께 연다(직접 닫으면 기억)
  }
  function docForm(type, d, from, copy) {
    var T = DOCT[type], isNew = !d, isBizDoc = type === 'quote' || type === 'stmt' || type === 'po' || type === 'rfq';
    if (!d) {
      d = {type: type, date: today(), vat: from && from.vat || 'ex', pid: from && from.pid || '', memo: from && from.memo || '', title: '', sub: '', wname: S.meta.ceo || '', wtel: S.meta.tel || '', rname: '', rtel: '', xcols: '', xrows: '', xorder: ''};
      if (from && copy) { d.pics = from.pics || ''; d.title = from.title || ''; d.sub = from.sub || ''; d.wname = from.wname || d.wname; d.wtel = from.wtel || d.wtel; d.rname = from.rname || ''; d.rtel = from.rtel || ''; d.vat = from.vat; d.pid = from.pid; d.memo = from.memo || ''; d.xcols = from.xcols || ''; d.xrows = from.xrows || ''; d.xorder = from.xorder || ''; d.req = from.req || ''; d._src = from._src || ''; if (from.id === '_in') d._in = 1; if (!from.pid || from.id === '_in' || isBizDoc) ['pname', 'pbrn', 'pceo', 'paddr', 'pbiz', 'pitem'].forEach(function (k) { if (from[k]) d[k] = from[k]; }); }
    }
    var lines = d.id ? linesOf(d.id) : (from ? (from._lines || linesOf(from.id)) : []);
    if (!lines.length) lines = [{}, {}];
    var showCols = isBizDoc || type === 'rcpt';
    var xcols = showCols ? docXcols(d) : [], xrows = isBizDoc ? docXrows(d) : [];
    var order = showCols ? docXorder(d, xcols, !d.id && !(from && copy)) : [];
    var docWho = isBizDoc ? '<div class="wide lg-docwho">' + fld('rname', '받는분 성함', d.rname || '', 'maxlength="30" data-auto="' + (d.rname ? '0' : '1') + '"') + fld('rtel', '받는분 번호', d.rtel || '', 'maxlength="30" inputmode="tel" data-auto="' + (d.rtel ? '0' : '1') + '"') + fld('wname', '작성자 성함', d.wname || '', 'maxlength="30"') + fld('wtel', '작성자 번호', d.wtel || '', 'maxlength="30" inputmode="tel"') + '</div>' : '';
    var docTit = isBizDoc ? fld('title', '제목 (문서 제목)', d.title || '', 'maxlength="60" placeholder="예: OO현장 자재 납품"', 'wide') + fld('sub', '부제목 (문서 제목 아래)', d.sub || '', 'maxlength="80"', 'wide') : '';
    var xcolBar = showCols ? '<div class="wide lg-xcolbar">' + (isBizDoc ? '<button type="button" class="lg-link" data-act="xcol-add"' + (xcols.length >= XCOL_MAX ? ' disabled' : '') + '>+ 칸 추가</button>' : '') + '<span class="lg-xchips">' + colChips(xcols, order) + '</span><span class="lg-mute">칸을 끌어 순서를 바꿉니다. 순서는 저장을 눌러야 남습니다.</span></div>' : '';
    var xrowBox = isBizDoc ? '<div class="wide lg-xrows" id="lg-xrows">' + xrows.map(xrowRow).join('') + '</div><div class="wide"><button type="button" class="lg-link" data-act="xrow-add"' + (xrows.length >= XROW_MAX ? ' disabled' : '') + '>+ 항목 추가</button><span class="lg-mute"> 합계 아래·메모 위에 표시 (납품일·결제조건 등)</span></div>' : '';
    var sealChk = isBizDoc ? '<label class="wide lg-chk sm"><input type="checkbox" name="sealon" id="lg-sealon"' + (sealWant() ? ' checked' : '') + '> 날인 찍기 (설정은 전체에 적용)</label>' : '';
    var aiBar = '<div class="wide lg-aibar" id="lg-ai-bar"><button type="button" class="lg-btn" id="lg-ai-btn">AI로 채우기</button><input type="file" id="lg-ai-file" accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif,application/pdf,.pdf" hidden><span id="lg-ai-st" class="lg-mute">사진·PDF를 읽어 초안만 채웁니다. 저장은 아래 저장을 누를 때입니다.</span><a class="lg-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">무료 키 발급 ↗</a></div><p id="lg-ai-warn" class="wide lg-ai-warn" hidden></p>';
    // 파일로 불러오기: 확인 표를 거친 뒤에만 입력칸을 채운다. 저장(onsubmit)·전환·문서 상세는 여기서 하지 않는다.
    var fillBar = '<div class="wide lg-fill"><div class="lg-drop" id="lg-fill-drop">' + fileBtn('lg-fill-f', '.xlsx,.xls,.csv,.tsv,.pdf,.docx,.doc,image/*,.heic,.heif,.jpg,.jpeg,.png,.webp', false, '파일로 불러오기', '')
      + '<label class="lg-btn lg-file lg-fill-cam">사진 찍기<input type="file" id="lg-fill-cam" accept="image/*" capture="environment"></label>'
      + '<span class="lg-mute">엑셀·CSV·PDF·워드(docx)·사진(JPG·PNG·WEBP·HEIC)을 끌어다 놓거나 고르세요. 휴대폰은 카메라·사진에서 고를 수 있습니다. 파일은 이 브라우저 안에서만 읽고 서버로 보내지 않습니다. 적용해도 자동으로 저장되지 않습니다.</span></div><div id="lg-fill-box" hidden></div></div>';
    openModal(dlgHead((isNew ? '새 ' : '') + T.nm + (d.no ? ' <small>' + esc(d.no) + '</small>' : '')) + '<form id="lg-df" class="lg-form" data-draft="doc:' + type + ':' + esc(d.id || 'new') + '">'
      + (showCols ? '<div class="wide lg-pvbar"><button type="button" class="lg-btn" data-act="pv-toggle" aria-pressed="false">문서 모양으로 보며 쓰기</button></div>' : '')
      + aiBar
      + '<datalist id="lg-pl">' + S.products.filter(live).map(function (p) { return '<option value="' + esc(p.name) + '">' + esc((p.spec ? p.spec + ' · ' : '') + won(T.side === 'sale' ? p.price : p.cost) + '원') + '</option>'; }).join('') + '</datalist>'
      + '<label class="wide2"><span>거래처' + (isBizDoc ? ' <small class="lg-mute">(등록 안 된 곳은 아래 "직접 쓰기")</small>' : ' *') + '</span><select name="pid"' + (isBizDoc ? '' : ' required') + ' autofocus>' + partnerOptions(T.side, d.pid) + '</select></label>'
      + (isBizDoc ? '<details class="wide lg-pman"' + ((!d.pid && d.pname) || d.pbrn || d.pceo || d.paddr || d.pbiz || d.pitem ? ' open' : '') + '><summary>받는 곳 직접 쓰기 <small class="lg-mute">거래처로 등록하지 않아도 문서에 들어갑니다. 고른 거래처와 다르게 쓴 칸은 이 문서에만 적용</small></summary><div class="lg-form"><div class="wide lg-brcbar">' + fileBtn('lg-df-brc', 'image/*,application/pdf,.pdf', false, '사업자등록증으로 채우기') + '<span id="lg-df-brcst" class="lg-mute">사진·PDF · 키가 있으면 AI가 읽음</span></div>'
        + fld('pnm', '상호', (!d.pid ? d.pname : '') || '', 'maxlength="60" placeholder="예: 아키원"') + fld('pbrn', '사업자등록번호', d.pbrn || '', 'maxlength="20" inputmode="numeric" placeholder="000-00-00000"') + fld('pceo', '대표', d.pceo || '', 'maxlength="30"') + fld('paddr', '주소', d.paddr || '', 'maxlength="120" class="wide"') + fld('pbiz', '업태', d.pbiz || '', 'maxlength="40"') + fld('pitem', '종목', d.pitem || '', 'maxlength="60"') + '</div></details>' : '')
      + docWho
      + fld('date', docDateLabel(type), d.date, 'type="date" required')
      + '<label><span>부가세</span><select name="vat"><option value="ex"' + (d.vat === 'ex' ? ' selected' : '') + '>별도 (단가 + 10%)</option><option value="in"' + (d.vat === 'in' ? ' selected' : '') + '>포함 (단가에 포함)</option><option value="none"' + (d.vat === 'none' ? ' selected' : '') + '>면세</option></select></label>'
      + docTit + sealChk + xcolBar + fillBar
      + '<div class="wide lg-lines"><table><thead>' + lineHead(xcols, order) + '</thead><tbody id="lg-lb">' + lines.map(function (l) { return lineRow(l, xcols, order); }).join('') + '</tbody></table><button type="button" class="lg-link" data-act="line-add">+ 줄 추가</button></div>'
      + '<div class="wide lg-sum"><span>공급가액 <b id="lg-s1">0</b></span><span>세액 <b id="lg-s2">0</b></span><span class="tot">합계 <b id="lg-s3">0</b>원</span></div>'
      + xrowBox
      + (showCols ? picsBox(d) : '')
      + fld('memo', '메모 (문서 하단 특이사항)', d.memo, 'maxlength="300"', 'wide')
      + '<p class="lg-err" hidden></p>' + (isBizDoc ? (type === 'rfq' ? '<p class="lg-mute wide">단가는 비워 두어도 됩니다. 저장 뒤 [링크로 보내기]를 누르면 받은 업체가 견적서를 작성해 회신하고, 회신 견적은 내 장부에 발주서로 넣을 수 있습니다.</p>' : '') + '<p class="lg-mute wide">보내기는 상대의 메일·문자 앱만 엽니다. 도구박스가 문서를 대신 보내거나 보관하지 않습니다.</p>' : '') + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button>' + (type === 'quote' || type === 'stmt' || type === 'po' ? '<button type="submit" class="lg-btn" data-then="send">저장하고 보내기</button><button type="submit" class="lg-btn" data-then="print">저장하고 인쇄</button>' : '') + '<button class="lg-btn pri" type="submit">저장</button></div></form>', true);
    var form = $('#lg-df');
    if (showCols) { picsWire(form); pvWire(form, d, type); }
    function sums() {
      var vat = form.vat.value, s1 = 0, s2 = 0;
      $$('#lg-lb tr').forEach(function (tr) { var c = calcLine($('.l-qty', tr).value, $('.l-price', tr).value, vat); s1 += c.sup; s2 += c.tax; $('.l-amt', tr).textContent = won(c.sup + c.tax); });
      $('#lg-s1').textContent = won(s1); $('#lg-s2').textContent = won(s2); $('#lg-s3').textContent = won(s1 + s2);
    }
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b || !form.contains(b)) return;
      var act = b.getAttribute('data-act'), xc = formXcols();
      if (act === 'xcol-add') {
        if (xc.length >= XCOL_MAX) return;
        var nm = window.prompt('추가 칸 이름 (예: 단위, 색상, 납기)', ''); nm = trimStr(nm, 20); if (!nm) return;
        var addOrder = insertXKey(formOrder(), 'x' + xc.length);
        xc = xc.concat([nm]); syncLineTable(xc, addOrder);
      } else if (act === 'xcol-del') {
        var xi = +b.getAttribute('data-i');
        var kept = $$('#lg-lb tr').map(function (tr) { return readLine(tr, xc.length); });
        kept.forEach(function (r) { var a = []; try { a = JSON.parse(r.xvals); } catch (e2) {} if (!Array.isArray(a)) a = []; a.splice(xi, 1); r.xvals = JSON.stringify(a); });
        xc.splice(xi, 1); syncLineTable(xc, dropXKey(formOrder(), xi), kept);
      } else if (act === 'xrow-add') {
        var box = $('#lg-xrows'); if (!box || box.querySelectorAll('.lg-xrow').length >= XROW_MAX) return;
        box.insertAdjacentHTML('beforeend', xrowRow());
      } else if (act === 'xrow-del') { var row = b.closest('.lg-xrow'); if (row) row.remove(); }
    });
    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.classList.contains('lg-num')) { var n = String(t.value).replace(/[^\d]/g, ''); t.value = n ? (+n).toLocaleString('ko-KR') : ''; }
      if (t.classList.contains('l-name')) {
        var p = S.products.filter(function (x) { return live(x) && x.name === t.value.trim(); })[0], tr = t.closest('tr');
        t.setAttribute('data-prod', p ? p.id : '');
        if (p) { if (!$('.l-spec', tr).value) $('.l-spec', tr).value = p.spec || ''; var pr = T.side === 'sale' ? p.price : p.cost; if (pr && !num($('.l-price', tr).value)) $('.l-price', tr).value = won(pr); if (!$('.l-qty', tr).value) $('.l-qty', tr).value = '1'; }
      }
      if (t.name === 'sealon') { S.meta.sealoff = t.checked ? '' : '1'; touch('info'); }
      sums();
    });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'vat') sums();
      if (e.target.name === 'pid') {
        if (e.target.value === '__new') {
          var keep = captureDoc(); e.target.value = '';
          partnerForm({kind: T.side, term: 30}, function (rec) { docForm(type, d.id ? d : null, from, copy); restoreDoc(keep, rec.id); });
        } else if (isBizDoc && e.target.value) {
          var pr = byId('partners', e.target.value);
          if (pr) {
            if (form.rname && form.rname.getAttribute('data-auto') !== '0') { form.rname.value = pr.contact || pr.ceo || ''; form.rname.setAttribute('data-auto', '1'); }
            if (form.rtel && form.rtel.getAttribute('data-auto') !== '0') { form.rtel.value = pr.tel || ''; form.rtel.setAttribute('data-auto', '1'); }
          }
        }
      }
    });
    var dbf = $('#lg-df-brc');
    if (dbf) dbf.onchange = function () {
      var file = dbf.files[0], st = $('#lg-df-brcst'); if (!file) return; st.className = 'lg-mute'; st.textContent = '읽는 중…';
      readBizSmart(file, function (s2, p2) { st.textContent = s2 === 'ai' ? 'AI로 읽는 중…' : (OCRST[s2] || '처리 중') + ' ' + Math.round(p2 * 100) + '%'; }).then(function (o) {
        var map = {name: 'pnm', brn: 'pbrn', ceo: 'pceo', addr: 'paddr', biz: 'pbiz', item: 'pitem'}, n = 0;
        if (o.name) { form.pid.value = ''; }
        Object.keys(map).forEach(function (k) { var fe = form.elements[map[k]]; if (o[k] && fe) { fe.value = o[k]; fe.classList.add('ocr'); n++; } });
        if (form.elements.pnm) form.elements.pnm.dispatchEvent(new Event('input', {bubbles: true}));
        st.className = n ? 'green' : 'red'; st.textContent = n ? (o._how === 'ai' ? 'AI가 ' : '') + n + '칸을 채웠습니다. 확인하세요.' : '글자를 읽지 못했습니다. 더 밝은 사진으로 다시 해 보세요.';
      }).catch(function () { st.className = 'red'; st.textContent = '읽지 못했습니다. 사진·PDF인지 확인하세요.'; });
    };
    if (form.pnm) form.pid.addEventListener('change', function () { if (!form.pid.value) return; form.pnm.value = ''; Object.keys(PMAN).forEach(function (k2) { if (form[k2]) form[k2].value = ''; }); }); // 등록된 거래처를 고르면 직접 쓴 값은 비운다
    if (isBizDoc) {
      if (form.rname) form.rname.addEventListener('input', function () { form.rname.setAttribute('data-auto', '0'); });
      if (form.rtel) form.rtel.addEventListener('input', function () { form.rtel.setAttribute('data-auto', '0'); });
      if (d.pid && !d.rname) form.dispatchEvent(new Event('change', {bubbles: true}));
    }
    form.onsubmit = function (e) {
      e.preventDefault(); var then = e.submitter && e.submitter.getAttribute('data-then');
      var pid = form.pid.value, partner = byId('partners', pid), vat = form.vat.value, date = form.date.value;
      var pnm = form.pnm ? form.pnm.value.trim() : '';
      if (!partner && !(isBizDoc && pnm)) return err(form, isBizDoc ? '거래처를 고르거나, "받는 곳 직접 쓰기"에 상호를 쓰세요.' : '거래처를 고르세요. 없으면 목록 맨 아래 "+ 새 거래처 추가"를 누르세요.');
      if (!partner && (type === 'stmt' || d._in)) { // 거래명세서(받을 돈)와 받은 링크에서 가져온 문서는 저장할 때 거래처로 등록한다
        partner = S.partners.filter(function (x) { return live(x) && x.name === pnm; })[0];
        if (!partner) { partner = {id: uid('C'), kind: T.side === 'buy' ? 'buy' : 'sale', name: pnm, brn: form.pbrn.value.trim(), ceo: form.pceo.value.trim(), addr: form.paddr.value.trim(), biz: form.pbiz.value.trim(), item: form.pitem.value.trim(), term: '', st: '', at: today()}; S.partners.push(partner); touch('partners', partner); toast('"' + pnm + '"을(를) 거래처에 함께 등록했습니다.'); }
        pid = partner.id;
      }
      if (!date) return err(form, '날짜를 입력하세요.');
      var L = [];
      var xc = formXcols();
      $$('#lg-lb tr').forEach(function (tr) {
        var name = $('.l-name', tr).value.trim(), qty = num($('.l-qty', tr).value), price = num($('.l-price', tr).value);
        var hasPic = !!($('.l-pic', tr) && $('.l-pic', tr).value);
        if (!name && !qty && !price && !hasPic) return;
        var prod = $('.l-name', tr).getAttribute('data-prod') || '';
        if (!prod) { var mp = S.products.filter(function (x) { return live(x) && x.name === name; })[0]; if (mp) prod = mp.id; } // 자동 채움을 놓쳐도 같은 품명이면 재고에 연결
        var got = readLine(tr, xc.length);
        L.push({name: name, spec: got.spec.trim(), note: got.note.trim(), xvals: got.xvals, pic: got.pic, pich: got.pich, qty: qty, price: price, prod: prod, tr: tr});
      });
      if (!L.length) return err(form, '품목을 한 줄 이상 입력하세요.');
      var bad = L.filter(function (l) { if (l.pic && !l.name && !l.qty && !l.price) return false; return !l.name || !(l.qty > 0); })[0];
      if (bad) { $('.l-name', bad.tr).focus(); return err(form, '품명과 수량(0보다 큼)을 확인하세요.'); }
      var zero = L.filter(function (l) { return !(l.price > 0) && (String(l.name || "").trim() || num(l.qty)); })[0];
      if (zero && type !== 'rfq' && !form.getAttribute('data-zero')) { form.setAttribute('data-zero', '1'); $('.l-price', zero.tr).focus(); return err(form, '"' + zero.name + '" 단가가 0원입니다. 무상 제공이면 저장을 한 번 더 누르세요.'); }
      if (!confirmStock(stockShortfalls({type: type, docId: d.id || '', lines: L}))) return;
      var rec = d.id ? byId('docs', d.id) : {id: uid('D'), type: type, no: nextNo(type, date), st: '', src: from && !copy ? from.id : ''};
      var s1 = 0, s2 = 0;
      var newLines = L.map(function (l, i) { var c = calcLine(l.qty, l.price, vat); s1 += c.sup; s2 += c.tax; return {did: rec.id, n: i + 1, prod: l.prod, name: l.name, spec: l.spec, note: l.note || '', xvals: l.xvals || '[]', pic: /^[gi]:[\w-]{4,80}$/.test(l.pic || '') ? l.pic : '', pich: l.pic ? clampH(l.pich) : '', qty: l.qty, price: Math.round(l.price), sup: c.sup, tax: c.tax}; });
      if (d.id) { var mmsg = moneyCheckMsg(rec, s1 + s2, pid); if (mmsg && !window.confirm(mmsg)) return; }
      var prevDP = isNew ? '' : rec.date + '|' + rec.pid;
      rec.date = date; rec.pid = partner ? partner.id : ''; rec.pname = pnm || (partner ? partner.name : ''); if (form.pnm) Object.keys(PMAN).forEach(function (k2) { rec[k2] = form[k2] ? form[k2].value.trim() : ''; }); rec.vat = vat; rec.sup = s1; rec.tax = s2; rec.total = s1 + s2; rec.memo = form.memo.value.trim(); if (form.elements.pics) rec.pics = JSON.stringify(picParse(form.elements.pics.value));
      if (isBizDoc) {
        rec.title = (form.title && form.title.value.trim()) || ''; rec.sub = (form.sub && form.sub.value.trim()) || ''; rec.wname = (form.wname && form.wname.value.trim()) || ''; rec.wtel = (form.wtel && form.wtel.value.trim()) || ''; rec.rname = (form.rname && form.rname.value.trim()) || ''; rec.rtel = (form.rtel && form.rtel.value.trim()) || '';
        rec.xcols = JSON.stringify(xc); rec.xrows = JSON.stringify(readXrows()); rec.xorder = JSON.stringify(normalizeColOrder(formOrder(), xc)); S.meta.xcols = rec.xcols; S.meta.xorder = rec.xorder; touch('info');
        if (form.sealon) { S.meta.sealoff = form.sealon.checked ? '' : '1'; touch('info'); }
      } else if (type === 'rcpt') rec.xorder = JSON.stringify(normalizeColOrder(formOrder(), xc));
      if (type === 'stmt') { var autoDue = addDays(date, num(partner && partner.term) || 0); if (isNew || !rec.due || prevDP !== rec.date + '|' + rec.pid) rec.due = autoDue; } else rec.due = rec.due || ''; // 직접 고친 결제 예정일은 다시 저장해도 지키고, 날짜·거래처가 바뀌면 다시 계산 (Grok 3차)
      if (!d.id) S.docs.push(rec);
      S.lines = S.lines.filter(function (l) { return l.did !== rec.id; }).concat(newLines);
      touch('docs', rec); touch('lines', rec.id);
      if (from && !copy && !d.id) { from.st = 'done'; touch('docs', from); }
      if (!d.id && from && copy) { if (d.req) { rec.req = d.req; touch('docs', rec); } var rq = d._src && byId('docs', d._src); if (rq) { rec.src = rq.id; rq.st = 'done'; touch('docs', rq); } }
      closeModal(); commit();
      toast(DOCT[type].nm + ' ' + rec.no + '을(를) 저장했습니다.' + (type === 'stmt' ? ' 받을 돈에 반영됐습니다.' : type === 'rcpt' ? ' 재고가 늘었습니다.' : ''));
      if (!S.meta._ev1 && mode) { S.meta._ev1 = 1; ev('doc', ''); }
      if (then === 'print') { docView(rec.id); ensureSealThen(function () { printDoc(rec); }); } else if (then === 'send') ensureSealThen(function () { sendDoc(rec); }); else docView(rec.id);
    };
    bindLineTas(form); bindColDrag(form); sums(); wireDocFill(form); wireSuggest(form, T.side);
    wireDocAi(form, type);
  }
  function wireDocAi(form, type) {
    var AI = window.DgbLedgerAi, btn = $('#lg-ai-btn', form), fileEl = $('#lg-ai-file', form), st = $('#lg-ai-st', form);
    if (!AI || !btn || !fileEl) return;
    var pending = null;
    btn.onclick = function () {
      if (!AI.readKey(lsGet)) { if (st) st.textContent = AI.NOKEY_MSG; var w0 = $('#lg-ai-warn', form); if (w0) { w0.hidden = true; w0.textContent = ''; } return; }
      fileEl.click();
    };
    fileEl.onchange = function () {
      var file = fileEl.files && fileEl.files[0];
      fileEl.value = '';
      if (!file) return;
      var key = AI.readKey(lsGet);
      if (!key) { if (st) st.textContent = AI.NOKEY_MSG; return; }
      var mime = AI.mimeOf(file);
      if (!mime) { if (st) st.textContent = AI.MSG.type; return; }
      if (file.size > AI.MAX_BYTES) { if (st) st.textContent = AI.MSG.size; return; }
      btn.disabled = true;
      if (st) st.textContent = 'Gemini에 보내는 중… 저장하지 않습니다.';
      file.arrayBuffer().then(function (buf) {
        return AI.runFill({key: key, mime: mime, dataB64: AI.bufToB64(buf), docType: type, ourName: (S.meta && S.meta.name) || '', masters: {partners: S.partners, products: S.products}, fetchFn: fetch});
      }).then(function (res) {
        if (!res || !res.ok) { if (st) st.textContent = (res && res.error && res.error.message) || AI.MSG.other; return; }
        applyAiDraft(form, res.draft);
      }).catch(function () { if (st) st.textContent = AI.MSG.net; }).then(function () { btn.disabled = false; });
    };
    function applyAiDraft(f, draft) {
      pending = null;
      $$('.ai', f).forEach(function (el) { el.classList.remove('ai', 'ai-new'); });
      var old = f.pid && f.pid.querySelector('option[value="__ainew"]'); if (old) old.remove();
      if (draft.date && f.date) { f.date.value = draft.date; f.date.classList.add('ai'); }
      if (draft.vat && f.vat && (draft.vat === 'ex' || draft.vat === 'in' || draft.vat === 'none')) { f.vat.value = draft.vat; f.vat.classList.add('ai'); }
      if (draft.partner && draft.partner.match && f.pid) {
        f.pid.value = draft.partner.match.id;
        f.pid.classList.add('ai');
        f.dispatchEvent(new Event('change', {bubbles: true}));
      } else if (draft.partner && draft.partner.isNew && f.pid) {
        var opt = document.createElement('option');
        opt.value = '__ainew';
        opt.textContent = '새 거래처: ' + draft.partner.name + ' (저장할 때 추가)';
        f.pid.appendChild(opt);
        f.pid.value = '__ainew';
        f.pid.classList.add('ai', 'ai-new');
        pending = draft.partner;
      }
      var rows = draft.lines && draft.lines.length ? draft.lines : null;
      if (rows) {
        var xc = formXcols();
        $('#lg-lb').innerHTML = rows.map(function (l) { return lineRow({name: l.name, spec: l.spec, qty: l.qty || '', price: l.price || '', prod: l.product && l.product.match ? l.product.match.id : ''}, xc); }).join('');
        $$('#lg-lb tr').forEach(function (tr, i) {
          var l = rows[i]; if (!l) return;
          ['.l-name', '.l-spec', '.l-qty', '.l-price'].forEach(function (sel) { var el = $(sel, tr); if (el && String(el.value)) el.classList.add('ai'); });
          if (l.product && l.product.isNew) { var nm = $('.l-name', tr); if (nm) { nm.classList.add('ai-new'); nm.title = '장부에 없는 품목입니다. 저장해도 품목 대장은 만들지 않고 이 전표에만 적힙니다.'; } }
        });
        bindLineTas(f);
      }
      f.dispatchEvent(new Event('input', {bubbles: true}));
      var msgs = (draft.warnings || []).slice();
      if (draft.partner && draft.partner.isNew) msgs.unshift('거래처 "' + draft.partner.name + '"은 장부에 없습니다. 저장을 누르면 새 거래처로 추가됩니다. 아직 저장되지 않았습니다.');
      var news = (draft.lines || []).filter(function (l) { return l.product && l.product.isNew; }).map(function (l) { return l.name; });
      if (news.length) msgs.push('새 품목: ' + news.join(', ') + '. 품목 대장은 만들지 않습니다.');
      var warn = $('#lg-ai-warn', f);
      if (warn) { warn.hidden = !msgs.length; warn.textContent = msgs.join(' '); }
      if (st) st.textContent = '초안만 채웠습니다. 노란 칸을 확인한 뒤 저장을 누르세요. 아직 저장되지 않았습니다.';
    }
    var prevSubmit = form.onsubmit;
    form.onsubmit = function (e) {
      var created = null;
      if (fPidNew()) {
        created = {id: uid('C'), st: '', at: today(), kind: DOCT[type].side === 'buy' ? 'buy' : 'sale', name: pending.name, brn: pending.brnOk ? pending.brn : '', ceo: '', contact: '', tel: '', email: '', term: 30, addr: '', memo: '', biz: '', item: ''};
        S.partners.push(created); touch('partners', created);
        var opt2 = document.createElement('option'); opt2.value = created.id; opt2.textContent = created.name; form.pid.appendChild(opt2); form.pid.value = created.id;
      }
      var r = prevSubmit ? prevSubmit.call(form, e) : undefined;
      // 저장 성공 여부는 모달 상태가 아니라 '이 거래처를 쓰는 전표가 실제로 생겼는지'로 판단한다.
      // (저장에 성공하면 같은 모달에 문서 상세가 열려 modal.hidden 이 false 이므로 모달로는 알 수 없다.)
      var saved = created && S.docs.some(function (d) { return d.pid === created.id; });
      if (created && !saved) {
        S.partners = S.partners.filter(function (p) { return p.id !== created.id; });
        if (dirty.partners) delete dirty.partners[created.id];
        if (form.pid) form.pid.value = '__ainew';
      }
      return r;
      function fPidNew() { return pending && form.pid && form.pid.value === '__ainew' && pending.name; }
    };
  }
  function captureDoc() {
    var f = $('#lg-df'); if (!f) return null;
    var xc = formXcols();
    var o = {date: f.date.value, vat: f.vat.value, memo: f.memo.value, xcols: JSON.stringify(xc), xorder: JSON.stringify(formOrder()), xrows: JSON.stringify(readXrows()), rows: $$('#lg-lb tr').map(function (tr) { return readLine(tr, xc.length); })};
    if (f.pnm) { o.pnm = f.pnm.value; Object.keys(PMAN).forEach(function (k2) { o[k2] = f[k2] ? f[k2].value : ''; }); }
    if (f.title) { o.title = f.title.value; o.sub = f.sub.value; o.wname = f.wname.value; o.wtel = f.wtel.value; o.rname = f.rname.value; o.rtel = f.rtel.value; o.rauto = f.rname.getAttribute('data-auto'); o.tauto = f.rtel.getAttribute('data-auto'); }
    return o;
  }
  function restoreDoc(k, pid) {
    var f = $('#lg-df'); if (!f || !k) return; f.pid.value = pid; f.date.value = k.date; f.vat.value = k.vat; f.memo.value = k.memo;
    if (f.pnm && k.pnm != null) { f.pnm.value = k.pnm; Object.keys(PMAN).forEach(function (k2) { if (f[k2]) f[k2].value = k[k2] || ''; }); }
    if (f.title) { f.title.value = k.title || ''; f.sub.value = k.sub || ''; f.wname.value = k.wname || ''; f.wtel.value = k.wtel || ''; f.rname.value = k.rname || ''; f.rtel.value = k.rtel || ''; if (k.rauto != null) f.rname.setAttribute('data-auto', k.rauto); if (k.tauto != null) f.rtel.setAttribute('data-auto', k.tauto); }
    var xc = []; try { xc = JSON.parse(k.xcols || '[]'); } catch (e) {} if (!Array.isArray(xc)) xc = [];
    var ord = normalizeColOrder(k.xorder || '', xc);
    if (k.xrows) { var xr = $('#lg-xrows'); if (xr) { var pairs = []; try { pairs = JSON.parse(k.xrows); } catch (e2) {} if (Array.isArray(pairs)) xr.innerHTML = pairs.map(xrowRow).join(''); } }
    var chips = $('.lg-xchips', f); if (chips) chips.innerHTML = colChips(xc, ord);
    var thead = $('#lg-lb') && $('#lg-lb').closest('table') && $('#lg-lb').closest('table').querySelector('thead'); if (thead) thead.innerHTML = lineHead(xc, ord);
    $('#lg-lb').innerHTML = k.rows.map(function (r) { return lineRow(r, xc, ord); }).join(''); bindLineTas(f); f.dispatchEvent(new Event('input', {bubbles: true}));
  }

  // 작성 중인 전표에 엑셀·PDF·워드·사진을 올려 품목 줄을 채운다. 적용 전 확인 표만 고치고, 저장은 하지 않는다.
  var fillTok = 0, fillWorker = null, FILL_LANG = 'https://tessdata.projectnaptha.com/4.0.0';
  function wireDocFill(form, opt) {
    opt = opt || {};
    var drop = $('#lg-fill-drop', form), box = $('#lg-fill-box', form), input = $('#lg-fill-f', form), cam = $('#lg-fill-cam', form);
    if (!drop || !box || !input || !window.DgbFill) return;
    var draft = null;
    function alive() { return box.isConnected; }
    function showBox(html) { if (!alive()) return; box.hidden = false; box.innerHTML = html; }
    function errP(msg) { return '<p class="lg-fillnote">' + esc(msg) + '</p>'; }
    function setProg(t, p) {
      var bar = $('#lg-fill-prog', box); if (!bar) return;
      var i = bar.querySelector('i'); if (i) i.style.width = Math.max(8, Math.round((p || 0) * 100)) + '%';
      var s = bar.querySelector('span'); if (s) s.textContent = t;
    }
    function progHtml(t) { return '<div class="lg-prog" id="lg-fill-prog"><i style="width:8%"></i><span>' + esc(t) + '</span></div><div class="lg-fa"><button type="button" class="lg-btn" data-fill="stop">취소</button></div>'; }
    function stopOcr() {
      fillTok++;
      var w = fillWorker; fillWorker = null;
      if (w) Promise.resolve(w).then(function (wk) { try { if (wk && wk.terminate) wk.terminate(); } catch (e) {} }).catch(function () {});
    }
    function partners() { return S.partners.filter(live).map(function (p) { return {id: p.id, name: p.name, brn: p.brn}; }); }
    function partnerHint(name, id) {
      if (!name) return '거래처 이름이 없습니다. 적용한 뒤 거래처를 고르세요.';
      if (id) { var p = byId('partners', id); return '장부의 "' + (p ? p.name : name) + '"와 이름이 같습니다. 적용하면 그 거래처가 선택됩니다.'; }
      return '같은 이름의 거래처가 없습니다. 적용한 뒤 거래처를 고르거나 새로 추가하세요.';
    }
    function paintAmounts() {
      if (!draft || !alive()) return;
      var vat = form.vat ? form.vat.value : 'ex', s1 = 0, s2 = 0;
      draft.lines.forEach(function (l, i) {
        var c = DgbFill.lineAmounts(l.qty, l.price, vat); s1 += c.sup; s2 += c.tax;
        var sup = box.querySelector('[data-amt="sup"][data-i="' + i + '"]');
        var tax = box.querySelector('[data-amt="tax"][data-i="' + i + '"]');
        var tot = box.querySelector('[data-amt="tot"][data-i="' + i + '"]');
        if (sup) sup.textContent = won(c.sup); if (tax) tax.textContent = won(c.tax); if (tot) tot.textContent = won(c.sup + c.tax);
      });
      var a = box.querySelector('[data-amt="s1"]'), b = box.querySelector('[data-amt="s2"]'), c = box.querySelector('[data-amt="s3"]');
      if (a) a.textContent = won(s1); if (b) b.textContent = won(s2); if (c) c.textContent = won(s1 + s2);
    }
    function renderReview() {
      if (!draft || !alive()) return;
      if (opt.render) { box.hidden = false; box.innerHTML = opt.render(draft); return; }
      var vat = form.vat ? form.vat.value : 'ex', ocr = draft.how === 'ocr';
      var how = {sheet: '엑셀', docx: '워드', pdf: 'PDF', ocr: '사진 인식'}[draft.how] || '파일';
      var h = '<div class="lg-fillrev"><p class="lg-fillnote"><b>' + esc(draft.file || '파일') + '</b> · ' + esc(how) + '에서 읽었습니다. 표를 고친 뒤 <b>적용</b>을 누르세요. 아래 품목 줄이 바뀌고, 저장은 되지 않습니다.</p>';
      if (ocr) h += '<p class="lg-fillwarn">사진·스캔에서 읽은 값입니다. 틀릴 수 있으니 노란 칸을 확인하고 고치세요. 인식 프로그램은 처음 한 번만 받아 오고, 사진 내용은 이 브라우저 안에 남습니다.</p>';
      (draft.warnings || []).forEach(function (w) { h += '<p class="lg-fillwarn">' + esc(w) + '</p>'; });
      h += '<div class="lg-fillmeta">';
      h += '<label>거래처 이름<input data-fill="pname" value="' + esc(draft.pname || '') + '" maxlength="60" autocomplete="off"' + (ocr ? ' class="ocr"' : '') + '></label>';
      h += '<label>날짜<input data-fill="date" type="date" value="' + esc(draft.date || '') + '"' + (ocr ? ' class="ocr"' : '') + '></label>';
      if (form.title) h += '<label>제목<input data-fill="title" value="' + esc(draft.title || '') + '" maxlength="60"' + (ocr ? ' class="ocr"' : '') + '></label>';
      h += '</div><p class="lg-mute" data-fill="phint">' + esc(partnerHint(draft.pname, draft.pid)) + '</p>';
      h += '<label class="lg-fillpid">장부 거래처<select data-fill="pid"><option value="">선택 안 함</option>' + S.partners.filter(live).map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === draft.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>';
      if (draft.needsMap && draft.columns) {
        var keys = [['', '안 씀'], ['name', '품명'], ['spec', '규격'], ['qty', '수량'], ['price', '단가'], ['amount', '금액'], ['note', '비고']];
        var sample = (draft.matrix && draft.matrix[0]) || [];
        h += '<p class="lg-mute">제목 줄을 찾지 못했습니다. 각 열이 무엇인지 고르면 아래 표가 다시 맞춰집니다.</p><div class="lg-maprow">';
        for (var c = 0; c < Math.min(draft.columns, 12); c++) {
          var cur = '';
          Object.keys(draft.map || {}).forEach(function (k) { if (draft.map[k] === c) cur = k; });
          var sampleText = DgbFill.cellText(sample[c] || '').slice(0, 12);
          h += '<label>열 ' + (c + 1) + (sampleText ? ' · ' + esc(sampleText) : '') + '<select data-map="' + c + '">' + keys.map(function (k) { return '<option value="' + k[0] + '"' + (cur === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></label>';
        }
        h += '</div>';
      }
      h += '<div class="lg-tw lg-fill-tw"><table class="lg-itbl"><thead><tr><th>품명</th><th>규격</th><th class="n">수량</th><th class="n">단가</th><th>비고</th><th class="n">공급가액</th><th class="n">세액</th><th class="n">합계</th><th></th></tr></thead><tbody>';
      if (!draft.lines.length) h += '<tr><td colspan="9">열을 고르면 품목 줄이 나타납니다.</td></tr>';
      draft.lines.forEach(function (l, i) {
        var c = DgbFill.lineAmounts(l.qty, l.price, vat);
        var cls = ocr ? ' class="ocr"' : '';
        h += '<tr><td><input data-i="' + i + '" data-k="name" value="' + esc(l.name) + '" maxlength="200"' + cls + '></td>';
        h += '<td><input data-i="' + i + '" data-k="spec" value="' + esc(l.spec || '') + '" maxlength="120"' + cls + '></td>';
        h += '<td><input data-i="' + i + '" data-k="qty" value="' + esc(l.qty) + '" inputmode="decimal" class="lg-fill-num' + (ocr ? ' ocr' : '') + '"></td>';
        h += '<td><input data-i="' + i + '" data-k="price" value="' + esc(l.price) + '" inputmode="decimal" class="lg-fill-num' + (ocr ? ' ocr' : '') + '"></td>';
        h += '<td><input data-i="' + i + '" data-k="note" value="' + esc(l.note || '') + '" maxlength="60"' + cls + '></td>';
        h += '<td class="n lg-fill-amt" data-amt="sup" data-i="' + i + '">' + esc(won(c.sup)) + '</td>';
        h += '<td class="n lg-fill-amt" data-amt="tax" data-i="' + i + '">' + esc(won(c.tax)) + '</td>';
        h += '<td class="n lg-fill-amt" data-amt="tot" data-i="' + i + '">' + esc(won(c.sup + c.tax)) + '</td>';
        h += '<td><button type="button" class="lg-x" data-fill="rm" data-i="' + i + '" aria-label="이 줄 빼기">×</button></td></tr>';
        if (l.warn) h += '<tr class="lg-fillsub"><td colspan="9">' + esc(l.warn) + '</td></tr>';
      });
      var s1 = 0, s2 = 0;
      draft.lines.forEach(function (l) { var c = DgbFill.lineAmounts(l.qty, l.price, vat); s1 += c.sup; s2 += c.tax; });
      h += '</tbody></table></div><div class="lg-fill-sum"><span>공급가액 <b data-amt="s1">' + esc(won(s1)) + '</b></span><span>세액 <b data-amt="s2">' + esc(won(s2)) + '</b></span><span>합계 <b data-amt="s3">' + esc(won(s1 + s2)) + '</b>원</span><span class="lg-mute">파일에 적힌 합계는 쓰지 않고, 수량×단가로 다시 계산합니다.</span></div>';
      h += '<div class="lg-fa"><button type="button" class="lg-btn" data-fill="cancel">닫기</button><button type="button" class="lg-btn pri" data-fill="apply">적용</button></div></div>';
      box.hidden = false; box.innerHTML = h;
      var rev = box.querySelector('.lg-fillrev'); if (rev && rev.scrollIntoView) try { rev.scrollIntoView({block: 'nearest'}); } catch (e) {}
    }
    function openReview(d) {
      if (!alive()) return;
      if ((!d.lines || !d.lines.length) && !(d.needsMap && d.matrix && d.matrix.length)) { showBox(errP(DgbFill.MSG.empty)); return; }
      draft = d;
      if (!draft.lines) draft.lines = [];
      if (!draft.map) draft.map = {};
      var hit = draft.pname ? DgbFill.matchPartner(draft.pname, partners()) : null;
      draft.pid = hit ? hit.id : '';
      renderReview();
    }
    function syncFromDom() {
      if (!draft) return;
      $$('[data-i]', box).forEach(function (el) {
        var i = +el.getAttribute('data-i'), k = el.getAttribute('data-k'), row = draft.lines[i];
        if (!row || !k) return;
        if (k === 'qty' || k === 'price') row[k] = DgbFill.parseMoney(el.value);
        else row[k] = el.value;
      });
      var pn = $('[data-fill=pname]', box), dt = $('[data-fill=date]', box), tt = $('[data-fill=title]', box), pid = $('[data-fill=pid]', box);
      if (pn) draft.pname = pn.value; if (dt) draft.date = dt.value; if (tt) draft.title = tt.value; if (pid) draft.pid = pid.value;
    }
    function applyFill() {
      if (!draft) return;
      syncFromDom();
      if (opt.apply) { if (opt.apply(draft) === false) return; box.hidden = true; box.innerHTML = ''; draft = null; return; }
      var rows = draft.lines.filter(function (l) { return String(l.name || '').trim(); });
      if (!rows.length) { toast('품명이 있는 줄을 한 줄 이상 남겨 주세요.', true); return; }
      var xcols = formXcols();
      var tb = $('#lg-lb'); if (!tb) return;
      tb.innerHTML = rows.map(function (l) {
        var name = String(l.name).trim(), prod = '';
        var mp = S.products.filter(function (x) { return live(x) && x.name === name; })[0];
        if (mp) prod = mp.id;
        return lineRow({name: name, spec: l.spec || '', note: l.note || '', qty: l.qty, price: l.price, prod: prod}, xcols);
      }).join('');
      if (draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date) && form.date) form.date.value = draft.date;
      if (form.title && draft.title) form.title.value = String(draft.title).slice(0, 60);
      var pid = draft.pid || '', ok = false;
      if (pid && form.pid) $$('option', form.pid).forEach(function (o) { if (o.value === pid) ok = true; });
      if (ok) { form.pid.value = pid; form.pid.dispatchEvent(new Event('change', {bubbles: true})); }
      bindLineTas(form);
      form.dispatchEvent(new Event('input', {bubbles: true}));
      if (draft.how === 'ocr') $$('#lg-lb input, #lg-lb textarea', form).forEach(function (el) { el.classList.add('ocr'); });
      var extra = (!ok && draft.pname) ? ' 거래처 "' + draft.pname + '"은 장부에 없습니다. 거래처를 고른 뒤 저장하세요.' : '';
      box.hidden = true; box.innerHTML = ''; draft = null;
      toast('입력칸에 넣었습니다. 확인 후 저장을 누르세요.' + extra);
    }
    function bestSheet(sheets) {
      var best = null;
      (sheets || []).forEach(function (s) {
        var d = DgbFill.draftFromRows(s.rows || []);
        var score = d.lines.length + (d.needsMap ? 0 : 5);
        if (!best || score > best.score) best = {score: score, d: d};
      });
      return best ? best.d : DgbFill.draftFromRows([]);
    }
    function fillOcr(canvas, tok, prog) {
      function run(langs, langPath) {
        return load('tess').then(function () {
          if (tok !== fillTok) throw new Error('CANCEL');
          if (!fillWorker) fillWorker = window.Tesseract.createWorker(langs, 1, {workerPath: OCRCDN.tworker, corePath: OCRCDN.tcore, langPath: langPath, logger: function (m) { if (m && typeof m.progress === 'number' && prog && alive()) prog(m.status, m.progress); }});
          return fillWorker;
        }).then(function (w) {
          if (tok !== fillTok) throw new Error('CANCEL');
          return w.setParameters({tessedit_pageseg_mode: '4'}).then(function () { return w.recognize(canvas); });
        }).then(function (r) { return (r && r.data && r.data.text) || ''; });
      }
      return run('kor+eng', FILL_LANG).catch(function (e) {
        if (!e || e.message === 'CANCEL' || tok !== fillTok) throw e || new Error('CANCEL');
        var w = fillWorker; fillWorker = null;
        if (w) Promise.resolve(w).then(function (wk) { try { wk.terminate(); } catch (e2) {} }).catch(function () {});
        return run('kor', OCRCDN.tlang);
      });
    }
    function decodeFillImage(file) {
      return imgCanvas(file).catch(function () {
        if (!/\.hei[cf]$/i.test(file.name) && !/hei[cf]/i.test(file.type || '')) throw new Error('IMG');
        return load('heic').then(function () {
          if (!window.heic2any) throw new Error('HEIC');
          return window.heic2any({blob: file, toType: 'image/png', multiple: false});
        }).then(function (b) {
          var blob = Array.isArray(b) ? b[0] : b;
          return imgCanvas(new File([blob], 'heic.png', {type: 'image/png'}));
        }).catch(function (e) { if (e && e.message === 'CANCEL') throw e; throw new Error('HEIC'); });
      });
    }
    function ocrPdf(pdf, tok) {
      var n = Math.min(pdf.numPages || 1, 2), texts = [];
      function page(i) {
        if (i > n || tok !== fillTok) return Promise.resolve(texts.join('\n'));
        return pdf.getPage(i).then(function (pg) {
          var vp = pg.getViewport({scale: 2}), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
          return pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise.then(function () {
            if (alive()) setProg('페이지 ' + i + ' 글자 읽는 중…', 0);
            return fillOcr(deline(c), tok, function (status, p) { if (alive()) setProg((OCRST[status] || '글자 읽는 중') + ' ' + Math.round((p || 0) * 100) + '%', p); });
          }).then(function (t) { texts.push(t || ''); return page(i + 1); });
        });
      }
      return page(1);
    }
    function readPdf(file, tok) {
      return load('pdfjs').then(function () {
        var L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = OCRCDN.pdfw;
        return file.arrayBuffer().then(function (b) { return L.getDocument({data: new Uint8Array(b), isEvalSupported: false}).promise; });
      }).then(function (pdf) {
        if (tok !== fillTok) throw new Error('CANCEL');
        var n = Math.min(pdf.numPages || 1, 3), items = [], chars = 0;
        function page(i) {
          if (i > n) return Promise.resolve();
          return pdf.getPage(i).then(function (pg) {
            return pg.getTextContent().then(function (tc) {
              var shift = (i - 1) * 10000;
              (tc.items || []).forEach(function (it) {
                if (!it.str || !String(it.str).trim()) return;
                chars += String(it.str).replace(/\s/g, '').length;
                items.push({s: it.str, x: it.transform[4], y: it.transform[5] - shift, w: it.width || 0});
              });
              return page(i + 1);
            });
          });
        }
        return page(1).then(function () {
          if (chars >= 20) return {draft: DgbFill.draftFromItems(items), how: 'pdf'};
          return ocrPdf(pdf, tok).then(function (text) { return {draft: DgbFill.draftFromText(text), how: 'ocr'}; });
        });
      }).catch(function (e) {
        if (e && e.message === 'CANCEL') throw e;
        if (e && /password/i.test(String((e && e.message) || e))) throw new Error('PASS');
        throw e;
      });
    }
    function readFill(file) {
      if (!file || !window.DgbFill) return;
      stopOcr();
      var tok = ++fillTok;
      if (file.size > DgbFill.MAX_BYTES) { showBox(errP(DgbFill.MSG.size)); return; }
      var kind = DgbFill.kindOf(file.name);
      if (!kind) {
        if (file.type === 'application/pdf') kind = 'pdf';
        else if (/^image\//.test(file.type)) kind = 'image';
        else if (/sheet|excel|csv/.test(file.type || '')) kind = 'sheet';
      }
      if (kind === 'doc') { showBox(errP(DgbFill.MSG.doc)); return; }
      if (!kind) { showBox(errP(DgbFill.MSG.type)); return; }
      showBox(progHtml(file.name + ' 읽는 중…'));
      var job = kind === 'sheet' ? readTable(file).then(function (sheets) { return {draft: bestSheet(sheets), how: 'sheet'}; })
        : kind === 'docx' ? file.arrayBuffer().then(DgbFill.readDocxXml).then(function (xml) { return {draft: DgbFill.draftFromDocxXml(xml), how: 'docx'}; })
        : kind === 'pdf' ? readPdf(file, tok)
        : decodeFillImage(file).then(function (c) {
          if (tok !== fillTok) throw new Error('CANCEL');
          return fillOcr(deline(c), tok, function (status, p) { if (alive()) setProg((OCRST[status] || '글자 읽는 중') + ' ' + Math.round((p || 0) * 100) + '%', p); });
        }).then(function (text) {
          if (!String(text || '').replace(/\s/g, '')) throw new Error('OCR');
          return {draft: DgbFill.draftFromText(text), how: 'ocr'};
        });
      job.then(function (r) {
        if (tok !== fillTok || !alive() || !r) return;
        r.draft.how = r.how; r.draft.file = file.name; openReview(r.draft);
      }).catch(function (e) {
        if (tok !== fillTok || !alive()) return;
        var code = e && e.message;
        var msg = code === 'CANCEL' ? '' : code === 'PASS' ? DgbFill.MSG.pdfpass : code === 'HEIC' ? DgbFill.MSG.heic : code === 'OCR' ? DgbFill.MSG.ocr : DgbFill.MSG.read;
        if (msg) showBox(errP(msg));
      });
    }
    input.addEventListener('change', function () { var f = input.files && input.files[0]; input.value = ''; if (f) readFill(f); });
    if (cam) cam.addEventListener('change', function () { var f = cam.files && cam.files[0]; cam.value = ''; if (f) readFill(f); });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('on'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('on'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); drop.classList.remove('on');
      var fs = e.dataTransfer && e.dataTransfer.files;
      if (!fs || !fs.length) return;
      if (fs.length > 1) toast('파일은 한 번에 하나만 불러옵니다. 첫 파일을 읽습니다.');
      readFill(fs[0]);
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fill]'); if (!b || !box.contains(b)) return;
      var act = b.getAttribute('data-fill');
      if (act === 'stop') { stopOcr(); box.hidden = true; box.innerHTML = ''; return; }
      if (act === 'cancel') { box.hidden = true; box.innerHTML = ''; draft = null; return; }
      if (act === 'rm') { if (!draft) return; draft.lines.splice(+b.getAttribute('data-i'), 1); renderReview(); return; }
      if (act === 'apply') applyFill();
    });
    box.addEventListener('input', function (e) {
      var t = e.target; if (!draft || !t) return;
      var i = t.getAttribute('data-i');
      if (i != null) {
        var row = draft.lines[+i], k = t.getAttribute('data-k'); if (!row || !k) return;
        if (k === 'qty' || k === 'price') row[k] = DgbFill.parseMoney(t.value); else row[k] = t.value;
        paintAmounts(); return;
      }
      if (t.getAttribute('data-fill') === 'pname') { draft.pname = t.value; if (!draft.pidTouched) { var hit = DgbFill.matchPartner(t.value, partners()); draft.pid = hit ? hit.id : ''; var sel = $('[data-fill=pid]', box); if (sel) sel.value = draft.pid || ''; } var hint = $('[data-fill=phint]', box); if (hint) hint.textContent = partnerHint(draft.pname, draft.pid); }
      else if (t.getAttribute('data-fill') === 'date') draft.date = t.value;
      else if (t.getAttribute('data-fill') === 'title') draft.title = t.value;
    });
    box.addEventListener('change', function (e) {
      var t = e.target; if (!draft || !t) return;
      if (t.getAttribute('data-fill') === 'pid') { draft.pid = t.value; draft.pidTouched = true; var hint = $('[data-fill=phint]', box); if (hint) hint.textContent = partnerHint(draft.pname, draft.pid); return; }
      if (t.getAttribute('data-map') == null) return;
      var col = +t.getAttribute('data-map'), key = t.value;
      Object.keys(draft.map).forEach(function (k) { if (draft.map[k] === col || (key && k === key)) delete draft.map[k]; });
      if (key) draft.map[key] = col;
      var built = DgbFill.linesFromMap(draft.matrix, draft.map, draft.dataStart || 0);
      draft.lines = built.lines; draft.warnings = built.warnings; draft.truncated = built.truncated;
      renderReview();
    });
    form.addEventListener('change', function (e) { if (e.target && e.target.name === 'vat' && draft && !box.hidden) paintAmounts(); });
    return {rerender: function () { if (draft && !box.hidden) { syncFromDom(); renderReview(); } }};
  }

  // 견적 → 거래명세서, 발주 → 입고: 한 번 클릭으로 바로 만들고(오늘 날짜), 필요하면 이어서 수정
  function convertDoc(src) {
    if (!src || src.st === 'done' || src.st === 'void') return;
    var type = src.type === 'quote' ? 'stmt' : 'rcpt', partner = byId('partners', src.pid), date = today();
    if (type === 'stmt' && !confirmStock(stockShortfalls({type: 'stmt', lines: linesOf(src.id), verb: 'convert'}))) return;
    var rec = {id: uid('D'), type: type, no: nextNo(type, date), date: date, pid: src.pid, pname: partner ? partner.name : src.pname, vat: src.vat, src: src.id, st: '', memo: src.memo || '',
      title: src.title || '', sub: src.sub || '', wname: src.wname || '', wtel: src.wtel || '', rname: src.rname || '', rtel: src.rtel || '', xcols: src.xcols || '', xrows: src.xrows || '', xorder: src.xorder || '',
      due: type === 'stmt' ? addDays(date, partner ? num(partner.term) : 0) : '', sup: 0, tax: 0, total: 0};
    var nl = linesOf(src.id).map(function (l, i) { var c = calcLine(l.qty, l.price, rec.vat); rec.sup += c.sup; rec.tax += c.tax; return {did: rec.id, n: i + 1, prod: l.prod, name: l.name, spec: l.spec, note: l.note || '', xvals: l.xvals || '[]', pic: l.pic || '', pich: l.pich || '', qty: l.qty, price: l.price, sup: c.sup, tax: c.tax}; });
    rec.total = rec.sup + rec.tax;
    S.docs.push(rec); S.lines = S.lines.concat(nl); src.st = 'done';
    touch('docs', rec); touch('lines', rec.id); touch('docs', src); commit(); docView(rec.id);
    toast((type === 'stmt' ? '거래명세서 ' : '입고 ') + rec.no + '을(를) 만들었습니다.' + (type === 'stmt' ? ' 받을 돈에 반영됐습니다.' : ' 재고가 늘었습니다.'), false, function () {
      rec.st = 'void'; src.st = ''; touch('docs', rec); touch('docs', src); commit(); closeModal();
    });
  }

  // 상세 화면에 쓸 추가 칸. 문서에 저장된 칸을 쓰고, 칸 이름 없이 값만 있으면 그 값도 보여 준다.
  // 회사 기본 칸(meta.xcols)으로 빈 열을 채우지 않는다.
  function viewXcols(d, lines) {
    var own = parseJsonArr(d && d.xcols, XCOL_MAX, 20), need = own.length;
    lines.forEach(function (l) {
      lineXvals(l, XCOL_MAX).forEach(function (v, i) { if (v && i + 1 > need) need = i + 1; });
    });
    if (!need) return [];
    if (need <= own.length) return own;
    var fb = docXcols(d), out = own.slice();
    while (out.length < need) out.push(fb[out.length] || ('추가' + (out.length + 1)));
    return out;
  }
  function docViewLines(d, L) {
    var xc = viewXcols(d, L), plan = docColPlan(docXorder(d, xc, false), xc);
    var head = plan.map(function (c) { return '<th' + (c.kind === 'text' || c.kind === 'x' ? ' class="tx"' : '') + '>' + esc(c.label) + '</th>'; }).join('');
    var body = L.map(function (l, i) {
      var xv = lineXvals(l, xc.length);
      return '<tr>' + plan.map(function (c) {
        if (c.key === 'no') return '<td class="c">' + (i + 1) + '</td>';
        if (c.key === 'name') return '<td class="tx">' + esc(l.name) + '</td>';
        if (c.key === 'spec') return '<td class="tx">' + esc(l.spec || '') + '</td>';
        if (c.key === 'note') return '<td class="tx">' + esc(l.note || '') + '</td>';
        if (c.kind === 'x') return '<td class="tx">' + esc(xv[+c.key.slice(1)] || '') + '</td>';
        if (c.key === 'qty') return '<td class="' + docNumCls(l.qty) + '">' + won(l.qty) + '</td>';
        if (c.key === 'price') return '<td class="' + docNumCls(l.price) + '">' + won(l.price) + '</td>';
        if (c.key === 'sup') return '<td class="' + docNumCls(l.sup) + '">' + won(l.sup) + '</td>';
        if (c.key === 'tax') return '<td class="' + docNumCls(l.tax) + '">' + won(l.tax) + '</td>';
        return '<td></td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="lg-dv-lines"><table class="lg-tbl"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  // ---------- 전표 보기 (오른쪽 서랍) ----------
  // ---------- 반품·운송장 (2026-11-18) ----------
  // 반품 = 원래 거래명세서(또는 입고)와 같은 종류의 문서를 수량 마이너스로 하나 더 만든다 → 받을 돈(줄 돈)·재고가 자동으로 되돌아간다.
  var SHIPS = ['CJ대한통운', '우체국택배', '한진택배', '롯데택배', '로젠택배', '경동택배', '대신택배', '일양로지스', '합동택배', '천일택배', '건영택배', 'CU 편의점택배', 'GS25 편의점택배', '화물·용달', '직접 배송', '기타'];
  function retKey(l) { return l.prod || ('n:' + String(l.name || '').trim()); }
  function retDone(orig) {
    var m = {}; S.docs.forEach(function (x) { if (!live(x) || x.ret !== 'y' || x.rsrc !== orig.id) return; linesOf(x.id).forEach(function (l) { var k = retKey(l); m[k] = (m[k] || 0) + Math.abs(num(l.qty)); }); }); return m;
  }
  function returnForm(orig) {
    if (!orig || (orig.type !== 'stmt' && orig.type !== 'rcpt')) return;
    var L = linesOf(orig.id), done = retDone(orig), sale = orig.type === 'stmt', left = {};
    L.forEach(function (l) { var k = retKey(l); left[k] = left[k] == null ? num(l.qty) - (done[k] || 0) : left[k]; });
    var rows = L.map(function (l, i) { var mx = Math.max(0, num(l.qty) - (done[retKey(l)] || 0)); return '<tr><td><b>' + esc(l.name) + '</b>' + (l.spec ? '<small>' + esc(l.spec) + '</small>' : '') + '</td><td class="n">' + won(l.qty) + (done[retKey(l)] ? '<small>반품 ' + won(done[retKey(l)]) + '</small>' : '') + '</td><td class="n">' + won(l.price) + '</td><td class="n"><input class="lg-num" inputmode="decimal" data-i="' + i + '" data-max="' + mx + '" aria-label="' + esc(l.name) + ' 반품 수량" placeholder="0"' + (mx > 0 ? '' : ' disabled') + ' style="width:84px;text-align:right"></td></tr>'; }).join('');
    openModal(dlgHead((sale ? '매출 반품' : '매입 반품') + ' <span class="lg-no">' + esc(orig.no) + '</span>', esc(orig.pname) + ' · ' + (sale ? '돌려받은 물건 → 재고 늘고 받을 돈 줄어듦' : '돌려보낸 물건 → 재고 줄고 줄 돈 줄어듦'))
      + '<form id="lg-rf" class="lg-form"><div class="wide"><div class="lg-tw"><table class="lg-tbl lg-rt"><thead><tr><th>품목</th><th class="n">원래 수량</th><th class="n">단가</th><th class="n">반품 수량</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<p class="lg-mute"><button type="button" class="lg-link" data-act="ret-all">남은 수량 전부 반품</button> · 합계 <b id="lg-rsum">0</b>원 (부가세 ' + esc(ENC.docs.vat[orig.vat] || '') + ')</p></div>'
      + fld('date', '반품일', today(), 'type="date" required')
      + '<label><span>사유</span><select name="why">' + ['불량·파손', '오배송', '수량 초과', '단순 변심', '규격 다름', '기타'].map(function (w) { return '<option>' + w + '</option>'; }).join('') + '</select></label>'
      + fld('memo', '메모', '', 'maxlength="200" placeholder="예: 3박스 모서리 찌그러짐, 사진 있음"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa"><button type="button" class="lg-btn" data-act="doc-open" data-id="' + esc(orig.id) + '">돌아가기</button><button class="lg-btn pri" type="submit">반품 저장</button></div></form>');
    var form = $('#lg-rf');
    function rsum() { var s = 0; $$('input[data-i]', form).forEach(function (x) { var q = Math.min(num(x.value), num(x.getAttribute('data-max'))); if (q > 0) { var c = calcLine(q, L[+x.getAttribute('data-i')].price, orig.vat); s += c.sup + c.tax; } }); $('#lg-rsum').textContent = won(s); }
    form.addEventListener('input', rsum);
    form.addEventListener('click', function (e) { if (e.target.closest('[data-act="ret-all"]')) { e.preventDefault(); e.stopPropagation(); $$('input[data-i]', form).forEach(function (x) { var m = num(x.getAttribute('data-max')); x.value = m > 0 ? String(m) : ''; }); rsum(); } }, true);
    form.onsubmit = function (e) {
      e.preventDefault(); var v = formVals(form), pick = [];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return err(form, '반품일을 고르세요.');
      var over = null;
      $$('input[data-i]', form).forEach(function (x) { var q = num(x.value), mx = num(x.getAttribute('data-max')); if (!(q > 0)) return; if (q > mx) over = x; pick.push({l: L[+x.getAttribute('data-i')], q: q}); });
      if (over) { over.focus(); return err(form, '반품 수량이 남은 수량(' + won(over.getAttribute('data-max')) + ')보다 많습니다.'); }
      if (!pick.length) return err(form, '반품할 수량을 한 품목 이상 입력하세요.');
      var rec = {id: uid('D'), type: orig.type, no: nextNo(orig.type, v.date), date: v.date, pid: orig.pid, pname: orig.pname, vat: orig.vat, src: '', st: '', ret: 'y', rsrc: orig.id, rwhy: v.why, due: '', memo: '반품 · ' + orig.no + ' · ' + v.why + (v.memo ? ' · ' + v.memo : ''), title: orig.title ? '반품 ' + orig.title : '', sub: '', wname: orig.wname || '', wtel: orig.wtel || '', rname: orig.rname || '', rtel: orig.rtel || '', xcols: orig.xcols || '', xrows: '[]', xorder: orig.xorder || ''};
      var s1 = 0, s2 = 0, nl = pick.map(function (p, i) { var c = calcLine(p.q, p.l.price, orig.vat); s1 -= c.sup; s2 -= c.tax; return {did: rec.id, n: i + 1, prod: p.l.prod || '', name: p.l.name, spec: p.l.spec || '', note: '반품', xvals: '[]', qty: -p.q, price: num(p.l.price), sup: -c.sup, tax: -c.tax}; });
      rec.sup = s1; rec.tax = s2; rec.total = s1 + s2;
      S.docs.push(rec); S.lines = S.lines.concat(nl); touch('docs', rec); touch('lines', rec.id);
      closeModal(); commit();
      toast((sale ? '매출 반품' : '매입 반품') + ' ' + rec.no + ' 저장 · ' + won(-rec.total) + '원 ' + (sale ? '받을 돈' : '줄 돈') + '에서 뺐고 재고를 ' + (sale ? '늘렸' : '줄였') + '습니다.');
      docView(rec.id);
    };
    rsum();
  }
  function shipLink(d) { return 'https://search.naver.com/search.naver?query=' + encodeURIComponent((d.ship && d.ship !== '기타' ? d.ship + ' ' : '택배 ') + d.track); }
  function shipHtml(d) {
    if (!d.track && !d.ship) return '<div class="lg-sub lg-ship"><b>운송장</b><p class="lg-mute">택배로 보냈거나 받았으면 송장번호를 적어 두세요. 조회는 네이버 무료 배송조회로 엽니다.</p><button type="button" class="lg-btn sm" data-act="ship-edit" data-id="' + esc(d.id) + '">송장번호 적기</button></div>';
    return '<div class="lg-sub lg-ship"><b>운송장</b><p>' + esc(d.ship || '택배') + (d.track ? ' · <b class="lg-mono">' + esc(d.track) + '</b>' : '') + '</p><div class="lg-acts">' + (d.track && /^(?!화물|직접)/.test(d.ship || '') ? '<a class="lg-btn sm" href="' + esc(shipLink(d)) + '" target="_blank" rel="noopener noreferrer">배송 조회 ↗</a>' : '') + (d.track ? '<button type="button" class="lg-btn sm" data-act="ship-copy" data-id="' + esc(d.id) + '">번호 복사</button>' : '') + '<button type="button" class="lg-btn sm" data-act="ship-edit" data-id="' + esc(d.id) + '">고치기</button></div></div>';
  }
  function shipForm(d) {
    openModal(dlgHead('운송장 · ' + esc(DOCT[d.type].nm) + ' <span class="lg-no">' + esc(d.no) + '</span>', esc(d.pname)) + '<form id="lg-sf" class="lg-form">'
      + '<label><span>택배사</span><select name="ship">' + SHIPS.map(function (s) { return '<option' + ((d.ship || 'CJ대한통운') === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>'
      + fld('track', '송장번호', d.track || '', 'inputmode="numeric" maxlength="30" autocomplete="off" placeholder="숫자만, - 없이 붙여넣어도 됩니다"')
      + '<p class="lg-mute wide">조회는 네이버 검색의 무료 배송조회로 엽니다. 택배사 연결 요금은 없습니다.</p>'
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (d.track ? '<button type="button" class="lg-btn danger" data-act="ship-clear" data-id="' + esc(d.id) + '">지우기</button>' : '') + '<button type="button" class="lg-btn" data-act="doc-open" data-id="' + esc(d.id) + '">돌아가기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-sf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this), t = String(v.track || '').replace(/[\s-]/g, '');
      if (t && !/^[0-9A-Za-z]{6,30}$/.test(t)) return err(this, '송장번호는 숫자·영문 6~30자로 적어 주세요.');
      d.ship = v.ship; d.track = t; touch('docs', d); commit(); toast('운송장을 저장했습니다.'); docView(d.id);
    };
  }
  // ---------- 업체끼리 문서 보내기 (2026-11-18) ----------
  // 견적서·발주서·거래명세서를 링크로 보낸다. 내용은 브라우저에서 AES-GCM 암호화, 열쇠는 링크 # 뒤에만(근로계약서와 같은 /api/esign/*).
  // 받는 업체: 링크를 열면 문서 확인 → 승인·거절(1회, 보낸 쪽 문서 화면에 표시) → [내 장부에 넣기]: 견적→발주서, 발주→거래명세서, 거래명세서→입고로 채운 작성 화면.
  var SHARE_MAP = {quote: 'po', po: 'stmt', stmt: 'rcpt', rfq: 'quote'}, INBOX = 'dgb-ledger-in', inOpened = '';
  function xb64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function xunb64(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function xrnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function xkey(raw) { return crypto.subtle.importKey('raw', xunb64(raw), {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); }
  function xseal(raw, obj) { var iv = xrnd(12); return xkey(raw).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, new TextEncoder().encode(JSON.stringify(obj))); }).then(function (c) { return {ct: xb64(new Uint8Array(c)), iv: xb64(iv)}; }); }
  function xopen(raw, ct, iv) { return xkey(raw).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: xunb64(iv)}, k, xunb64(ct)); }).then(function (p) { return JSON.parse(new TextDecoder().decode(p)); }); }
  function xapi(path, body) { return fetch(path, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body), credentials: 'same-origin'} : {cache: 'no-store', credentials: 'same-origin'}).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); }); }
  function shareParts(s) { var m = String(s || '').match(/^([\w-]{22})\.([\w-]{43})\.([\w-]{32})$/); return m ? {id: m[1], key: m[2], admin: m[3]} : null; }
  function shareLink(sp) { return location.origin + '/ledger/#in=' + sp.id + '.' + sp.key; }
  function shareDoc(d) {
    var sp = shareParts(d.share); if (sp) { shareBoxModal(d, sp); return; }
    if (!(window.crypto && crypto.subtle)) { toast('이 브라우저는 암호화를 지원하지 않아 링크를 만들 수 없습니다.', true); return; }
    var me = S.meta || {}, pt = byId('partners', d.pid) || {};
    var body = {v: 1, k: 'doc', at: new Date().toISOString(), re: d.type === 'quote' ? (d.req || '') : '',
      me: shareMe(),
      to: {name: pt.name || d.pname || '', brn: pt.brn || ''},
      d: {type: d.type, no: d.no, date: d.date, vat: d.vat, sup: num(d.sup), tax: num(d.tax), total: num(d.total), due: d.due || '', memo: d.memo || '', title: d.title || '', sub: d.sub || '', wname: d.wname || '', wtel: d.wtel || ''},
      L: linesOf(d.id).map(function (l) { return {name: l.name, spec: l.spec || '', qty: num(l.qty), price: num(l.price), sup: num(l.sup), tax: num(l.tax), note: l.note || ''}; })};
    toast('링크를 만드는 중…');
    var key = xb64(xrnd(32));
    xseal(key, body).then(function (c) { return xapi('/api/esign/new', c); }).then(function (r) {
      if (r.state !== 'OK') { toast(r.state === 'TOO_MANY' ? '오늘 만들 수 있는 링크 수(30건)를 넘었습니다.' : '링크를 만들지 못했습니다. 잠시 뒤 다시 해 주세요.', true); return; }
      d.share = r.id + '.' + key + '.' + r.admin; touch('docs', d); commit();
      shareBoxModal(d, shareParts(d.share));
    }).catch(function () { toast('링크를 만들지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }
  function shareMe() { var me = S.meta || {}; return {name: me.name || '', brn: me.brn || '', ceo: me.ceo || '', addr: me.addr || '', tel: me.tel || '', email: me.email || '', bank: me.bank || '', biz: me.biz || '', item: me.item || ''}; }
  // 일정·수금(지급)을 링크로 보낸다. 받는 업체는 승인·거절하고 [내 장부에 넣기]로 일정(매출↔매입 바꿔서)·지급↔수금으로 넣는다.
  var ITEM_NM = {cal: '일정', pin: '수금 확인', pout: '지급 알림'};
  function shareItem(tab, rec) {
    if (!rec) return;
    var nm = tab === 'cal' ? '일정' : rec.kind === 'in' ? '수금 확인' : '지급 알림';
    var sp = shareParts(rec.share); if (sp) { itemBoxModal(tab, rec, sp); return; }
    if (!(window.crypto && crypto.subtle)) { toast('이 브라우저는 암호화를 지원하지 않아 링크를 만들 수 없습니다.', true); return; }
    if (!rec.pid) { toast('거래처를 먼저 골라 저장해야 보낼 수 있습니다.', true); return; }
    var pt = byId('partners', rec.pid) || {};
    var body = {v: 1, k: tab === 'cal' ? 'cal' : 'pay', at: new Date().toISOString(), me: shareMe(), to: {name: pt.name || rec.pname || '', brn: pt.brn || ''},
      it: tab === 'cal' ? {date: rec.date, kind: rec.kind || 'etc', title: rec.title || '', amt: num(rec.amt), memo: rec.memo || ''} : {date: rec.date, kind: rec.kind, amt: num(rec.amt), method: rec.method || '', memo: rec.memo || ''}};
    toast('링크를 만드는 중…');
    var key = xb64(xrnd(32));
    xseal(key, body).then(function (c) { return xapi('/api/esign/new', c); }).then(function (r) {
      if (r.state !== 'OK') { toast(r.state === 'TOO_MANY' ? '오늘 만들 수 있는 링크 수(30건)를 넘었습니다.' : '링크를 만들지 못했습니다. 잠시 뒤 다시 해 주세요.', true); return; }
      rec.share = r.id + '.' + key + '.' + r.admin; touch(tab, rec); commit();
      itemBoxModal(tab, rec, shareParts(rec.share));
    }).catch(function () { toast('링크를 만들지 못했습니다. 인터넷 연결을 확인하세요.', true); });
    return nm;
  }
  function itemBoxModal(tab, rec, sp) {
    var nm = tab === 'cal' ? '일정' : rec.kind === 'in' ? '수금 확인' : '지급 알림', wl = shareLink(sp);
    var d0 = String(rec.date || '').replace(/-/g, '.'); // Grok 4차 높음: 제목을 이스케이프하지 않던 것 — 화면용(esc)과 메시지용(원문)을 나눈다
    var plain = tab === 'cal' ? d0 + ' ' + (rec.title || '') : won(rec.amt) + '원 ' + (rec.kind === 'in' ? '받았습니다' : '보냈습니다') + ' (' + d0 + ')';
    var what = esc(plain);
    var txt = (S.meta.name ? S.meta.name + '에서 ' : '') + nm + '을(를) 보냈습니다: ' + plain + '. 확인 후 승인해 주세요.\n' + wl;
    var into = tab === 'cal' ? '일정' : rec.kind === 'in' ? '지급' : '수금';
    openModal(dlgHead('링크로 보내기 · ' + nm, esc(rec.pname || ''))
      + '<div class="lg-dv"><div class="lg-sub"><b>' + what + '</b></div><div class="lg-sub"><b>받는 업체에 보낼 링크</b><input class="lg-share-in" readonly value="' + esc(wl) + '" aria-label="보낼 링크" onclick="this.select()"></div>'
      + '<div class="lg-sub"><b>업체 회신</b><p id="lg-share-st">확인 중…</p></div>'
      + '<p class="lg-mute">받는 쪽은 링크에서 내용을 보고 <b>승인·거절</b>할 수 있고, 도구박스 장부를 쓰면 <b>' + into + '</b>(으)로 바로 넣을 수 있습니다. 내용은 암호화되어 30일 보관 뒤 지워집니다.</p></div>'
      + '<div class="lg-fa sticky"><button type="button" class="lg-btn pri" data-act="share-copy" data-v="' + esc(txt) + '">링크 복사</button><a class="lg-btn" href="sms:?&body=' + esc(encodeURIComponent(txt)) + '">문자로</a>' + (navigator.share ? '<button type="button" class="lg-btn" data-act="share-native" data-v="' + esc(txt) + '">카톡 등 공유</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button></div>', false, true);
    shareStatus(rec);
  }
  function shareBoxModal(d, sp) {
    var T = DOCT[d.type], wl = shareLink(sp), pt = byId('partners', d.pid) || {name: d.pname};
    var txt = (S.meta.name ? S.meta.name + '에서 ' : '') + T.nm + ' ' + d.no + '을(를) 보냈습니다. ' + (d.type === 'rfq' ? '견적서를 작성해 회신해 주세요.' : '확인 후 승인해 주세요.') + '\n' + wl;
    openModal(dlgHead('링크로 보내기 · ' + esc(T.nm) + ' <span class="lg-no">' + esc(d.no) + '</span>', esc(pt.name || ''))
      + '<div class="lg-dv"><div class="lg-sub"><b>받는 업체에 보낼 링크</b><input class="lg-share-in" readonly value="' + esc(wl) + '" aria-label="보낼 링크" onclick="this.select()"></div>'
      + '<p class="lg-mute">' + (d.type === 'rfq' ? '받는 업체가 링크에서 <b>견적서를 작성해 회신 링크</b>를 보내면, 그 링크를 열어 내 장부에 발주서로 넣을 수 있습니다. ' : '') + '받는 쪽은 링크에서 문서를 보고 <b>승인·거절</b>할 수 있고, 도구박스 장부를 쓰면 <b>' + DOCT[SHARE_MAP[d.type]].nm + '</b>로 바로 넣을 수 있습니다. 내용은 암호화되어 30일 보관 뒤 지워지며, 열쇠는 링크에만 있어 도구박스도 읽을 수 없습니다.</p></div>'
      + '<div class="lg-fa sticky"><button type="button" class="lg-btn pri" data-act="share-copy" data-v="' + esc(txt) + '">링크 복사</button><a class="lg-btn" href="sms:?&body=' + esc(encodeURIComponent(txt)) + '">문자로</a>' + (navigator.share ? '<button type="button" class="lg-btn" data-act="share-native" data-v="' + esc(txt) + '">카톡 등 공유</button>' : '') + '<button type="button" class="lg-btn" data-act="doc-open" data-id="' + esc(d.id) + '">문서로 돌아가기</button></div>', false, true);
  }
  // 보낸 문서의 회신(승인·거절) 확인 → 문서 화면의 #lg-share-st 에 표시
  function shareStatus(d) {
    var sp = shareParts(d.share), el = $('#lg-share-st'); if (!sp || !el) return;
    xapi('/api/esign/doc?id=' + sp.id).then(function (r) {
      var el2 = $('#lg-share-st'); if (!el2) return;
      if (r.state === 'NOT_FOUND') { el2.innerHTML = '링크로 보냄 · <span class="lg-mute">30일이 지나 링크가 지워졌습니다</span>'; return; }
      if (r.state !== 'OK') { el2.textContent = '링크로 보냄 · 회신 확인 실패'; return; }
      if (!r.signed) { el2.innerHTML = '링크로 보냄 · <b>회신 기다리는 중</b> <button type="button" class="lg-link" data-act="share" data-id="' + esc(d.id) + '">링크 다시 보기</button>'; return; }
      xopen(sp.key, r.sct, r.siv).then(function (a) {
        var t = new Date(r.sat * 1000 + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
        el2.innerHTML = (a.ok ? '<span class="lg-b green">승인</span>' : '<span class="lg-b red">거절</span>') + ' ' + esc(a.name || '') + ' · ' + esc(t) + (a.note ? '<br><small>' + esc(a.note) + '</small>' : '');
      }).catch(function () { el2.textContent = '회신을 열지 못했습니다'; });
    }).catch(function () {});
  }
  function inPending() { try { return sessionStorage.getItem(INBOX) || ''; } catch (e) { return ''; } }
  function inShow() {
    var pend = inPending(); if (!pend) return; var m = pend.match(/^([\w-]{22})\.([\w-]{43})$/); if (!m) return;
    inOpened = mode ? pend : '';
    xapi('/api/esign/doc?id=' + m[1]).then(function (r) {
      if (r.state === 'NOT_FOUND') { try { sessionStorage.removeItem(INBOX); } catch (e) {} openModal(dlgHead('받은 문서') + '<div class="lg-dv"><p>링크가 만료(30일)되었거나 보낸 업체가 지웠습니다.</p></div>'); return; }
      if (r.state !== 'OK') { toast('받은 문서를 불러오지 못했습니다. 잠시 뒤 새로고침하세요.', true); return; }
      return xopen(m[2], r.ct, r.iv).then(function (p) {
        var ok = p && ((p.k === 'doc' && p.d && DOCT[p.d.type] && SHARE_MAP[p.d.type]) || ((p.k === 'cal' || p.k === 'pay') && p.it));
        if (!ok) throw new Error('kind');
        var show = p.k === 'doc' ? inView : inViewItem;
        if (r.signed) return xopen(m[2], r.sct, r.siv).then(function (a) { show(m, p, a, r.sat); });
        show(m, p, null, 0);
      });
    }).catch(function () { openModal(dlgHead('받은 문서') + '<div class="lg-dv"><p>링크가 잘렸거나 맞지 않습니다. 받은 링크 전체(# 뒤까지)를 그대로 여세요.</p></div>'); });
  }
  function inView(m, p, ans, sat) {
    var T = DOCT[p.d.type], to = SHARE_MAP[p.d.type], me = p.me || {};
    var rows = (p.L || []).map(function (l) { return '<tr><td>' + esc(l.name) + (l.spec ? '<small>' + esc(l.spec) + '</small>' : '') + '</td><td class="n">' + won(l.qty) + '</td><td class="n">' + won(l.price) + '</td><td class="n">' + won(l.sup) + '</td></tr>'; }).join('');
    var st = ans ? '<p>' + (ans.ok ? '<span class="lg-b green">승인함</span>' : '<span class="lg-b red">거절함</span>') + ' ' + esc(ans.name || '') + ' · ' + esc(new Date(sat * 1000 + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ')) + '</p>' : '';
    openModal(dlgHead('받은 ' + esc(T.nm) + ' <span class="lg-no">' + esc(p.d.no) + '</span>', esc(me.name) + '에서 보냄')
      + '<div class="lg-dv"><div class="lg-dv-amt"><span>' + esc(totLabel(p.d.vat)) + '</span><b class="lg-tot">' + won(p.d.total) + '<small>원</small></b></div>'
      + '<dl class="lg-dl"><div><dt>보낸 업체</dt><dd>' + esc(me.name) + '</dd></div><div><dt>사업자번호</dt><dd>' + esc(me.brn || '–') + '</dd></div><div><dt>대표자</dt><dd>' + esc(me.ceo || '–') + '</dd></div><div><dt>전화</dt><dd>' + esc(me.tel || '–') + '</dd></div><div><dt>날짜</dt><dd>' + dot(p.d.date) + '</dd></div>' + (p.d.due ? '<div><dt>결제 기한</dt><dd>' + dot(p.d.due) + '</dd></div>' : '') + (p.d.title ? '<div class="w"><dt>제목</dt><dd>' + esc(p.d.title) + '</dd></div>' : '') + (me.bank ? '<div class="w"><dt>입금 계좌</dt><dd>' + esc(me.bank) + '</dd></div>' : '') + '</dl>'
      + '<div class="lg-tw"><table class="lg-tbl"><thead><tr><th>품목</th><th class="n">수량</th><th class="n">단가</th><th class="n">공급가액</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + (p.d.memo ? '<div class="lg-sub"><b>메모</b><p>' + esc(p.d.memo) + '</p></div>' : '') + st
      + (ans ? '' : '<form id="lg-inf" class="lg-form"><p class="wide lg-mute">승인·거절은 한 번만 보낼 수 있고, 보낸 업체의 문서 화면에 표시됩니다.</p>' + fld('name', '확인한 사람 *', S.meta.ceo || '', 'maxlength="30" required') + fld('note', '메모 (선택)', '', 'maxlength="200" placeholder="예: 12월 3일 납품 가능"', 'wide') + '<p class="lg-err" hidden></p></form>')
      + (mode ? '' : '<p class="lg-mute">내 장부에 넣으려면 아래 [닫기] 후 장부를 열거나 체험으로 시작하세요. 이 문서는 다시 보여 드립니다.</p>')
      + '</div><div class="lg-fa sticky">' + (ans ? '' : '<button type="button" class="lg-btn" data-act="in-ans" data-v="0">거절</button><button type="button" class="lg-btn" data-act="in-ans" data-v="1">승인</button>')
      + (mode ? '<button type="button" class="lg-btn pri" data-act="in-import">내 장부에 ' + DOCT[to].nm + '로 넣기</button>' : '') + '<button type="button" class="lg-btn" data-act="in-close">닫기</button></div>', false, true);
    inCur = {m: m, p: p};
  }
  var inCur = null;
  function inViewItem(m, p, ans, sat) {
    var me = p.me || {}, it = p.it || {}, cal = p.k === 'cal';
    var nm = cal ? '일정' : it.kind === 'in' ? '수금 확인' : '지급 알림', into = cal ? '일정' : it.kind === 'in' ? '지급' : '수금';
    var st = ans ? '<p>' + (ans.ok ? '<span class="lg-b green">승인함</span>' : '<span class="lg-b red">거절함</span>') + ' ' + esc(ans.name || '') + ' · ' + esc(new Date(sat * 1000 + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ')) + '</p>' : '';
    openModal(dlgHead('받은 ' + nm, esc(me.name) + '에서 보냄')
      + '<div class="lg-dv">' + (cal ? '' : '<div class="lg-dv-amt"><span>' + (it.kind === 'in' ? '보낸 업체가 받은 돈' : '보낸 업체가 준 돈') + '</span><b class="lg-tot">' + won(it.amt) + '<small>원</small></b></div>')
      + '<dl class="lg-dl"><div><dt>보낸 업체</dt><dd>' + esc(me.name) + '</dd></div><div><dt>사업자번호</dt><dd>' + esc(me.brn || '–') + '</dd></div><div><dt>전화</dt><dd>' + esc(me.tel || '–') + '</dd></div><div><dt>날짜</dt><dd>' + dot(it.date) + '</dd></div>'
      + (cal ? '<div class="w"><dt>내용</dt><dd>' + esc(it.title) + '</dd></div>' + (it.amt ? '<div><dt>금액</dt><dd>' + won(it.amt) + '원</dd></div>' : '') : '<div><dt>방법</dt><dd>' + esc(it.method || '–') + '</dd></div>') + '</dl>'
      + (it.memo ? '<div class="lg-sub"><b>메모</b><p>' + esc(it.memo) + '</p></div>' : '') + st
      + (ans ? '' : '<form id="lg-inf" class="lg-form"><p class="wide lg-mute">승인·거절은 한 번만 보낼 수 있고, 보낸 업체의 화면에 표시됩니다.</p>' + fld('name', '확인한 사람 *', S.meta.ceo || '', 'maxlength="30" required') + fld('note', '메모 (선택)', '', 'maxlength="200"', 'wide') + '<p class="lg-err" hidden></p></form>')
      + (mode ? '' : '<p class="lg-mute">내 장부에 넣으려면 아래 [닫기] 후 장부를 열거나 체험으로 시작하세요. 이 내용은 다시 보여 드립니다.</p>')
      + '</div><div class="lg-fa sticky">' + (ans ? '' : '<button type="button" class="lg-btn" data-act="in-ans" data-v="0">거절</button><button type="button" class="lg-btn" data-act="in-ans" data-v="1">승인</button>')
      + (mode ? '<button type="button" class="lg-btn pri" data-act="in-import">내 장부에 ' + into + '(으)로 넣기</button>' : '') + '<button type="button" class="lg-btn" data-act="in-close">닫기</button></div>', false, true);
    inCur = {m: m, p: p};
  }
  // 보낸 업체를 내 거래처에서 찾고(사업자번호, 없으면 상호), 없으면 새로 추가
  function inPartner(me, side, dry) { // dry: 찾기만 하고 만들거나 바꾸지 않는다(받은 링크를 열기만 해도 거래처가 생기던 것, Grok 1차)
    var digits = String(me.brn || '').replace(/\D/g, '');
    var pt = S.partners.filter(function (x) { return live(x) && ((digits && String(x.brn || '').replace(/\D/g, '') === digits) || (!digits && x.name === me.name)); })[0];
    if (dry) return pt || null;
    if (!pt) {
      pt = {id: uid('C'), kind: side === 'buy' ? 'buy' : 'sale', name: me.name || '이름 없는 업체', brn: me.brn || '', ceo: me.ceo || '', contact: '', tel: me.tel || '', email: me.email || '', addr: me.addr || '', term: 30, memo: '받은 링크에서 추가', st: '', at: today(), biz: me.biz || '', item: me.item || ''};
      S.partners.push(pt); touch('partners', pt); commit(); toast('거래처 "' + pt.name + '"을(를) 새로 추가했습니다.');
    } else if (side && pt.kind !== 'both' && pt.kind !== side) { pt.kind = 'both'; touch('partners', pt); commit(); }
    return pt;
  }
  function inAnswer(ok) {
    if (!inCur) return; var f = $('#lg-inf'); if (!f) return; var v = formVals(f);
    if (!v.name) return err(f, '확인한 사람 이름을 적어 주세요.');
    xseal(inCur.m[2], {ok: !!ok, name: v.name, note: v.note || '', at: new Date().toISOString()}).then(function (c) { return xapi('/api/esign/sign', {id: inCur.m[1], sct: c.ct, siv: c.iv}); }).then(function (r) {
      if (r.state === 'OK' || r.state === 'ALREADY_SIGNED') { toast(ok ? '승인을 보냈습니다.' : '거절을 보냈습니다.'); inShow(); return; }
      err(f, '보내지 못했습니다. 잠시 뒤 다시 해 주세요.');
    }).catch(function () { err(f, '보내지 못했습니다. 인터넷 연결을 확인하세요.'); });
  }
  function inImport() {
    if (!inCur || !mode) return; var p = inCur.p, me = p.me || {};
    if (p.k === 'cal' || p.k === 'pay') { inImportItem(p); return; }
    var to = SHARE_MAP[p.d.type], biz = to === 'quote' || to === 'stmt' || to === 'po' || to === 'rfq', pt = inPartner(me, DOCT[to].side, biz) || {id: ''}; // 견적서·발주서 등은 '받는 곳 직접 쓰기'로 채우고 저장할 때만 반영
    var rq = p.re ? S.docs.filter(function (x) { var sp = shareParts(x.share); return live(x) && x.type === 'rfq' && sp && sp.id === p.re; })[0] : null;
    var src = {id: '_in', vat: p.d.vat, pid: pt.id, pname: pt.id ? '' : (me.name || ''), pbrn: pt.id ? '' : (me.brn || ''), pceo: pt.id ? '' : (me.ceo || ''), paddr: pt.id ? '' : (me.addr || ''), pbiz: pt.id ? '' : (me.biz || ''), pitem: pt.id ? '' : (me.item || ''), req: p.d.type === 'rfq' ? inCur.m[1] : '', _src: rq ? rq.id : '', memo: '받은 ' + DOCT[p.d.type].nm + ' ' + p.d.no + (rq ? ' (내 견적요청 ' + rq.no + '의 회신)' : '') + (p.d.memo ? ' · ' + p.d.memo : ''), title: p.d.title || '', sub: p.d.sub || '', wname: S.meta.ceo || '', wtel: S.meta.tel || '', rname: '', rtel: '', xcols: '', xrows: '', xorder: '',
      _lines: (p.L || []).map(function (l) { var pr = S.products.filter(function (x) { return live(x) && x.name === l.name && String(x.spec || '').trim() === String(l.spec || '').trim(); })[0]; return {name: l.name, spec: l.spec, qty: l.qty, price: l.price, note: l.note, prod: pr ? pr.id : ''}; })};
    try { sessionStorage.removeItem(INBOX); } catch (e) {}
    inCur = null; closeModal(); docForm(to, null, src, true);
    if (p.d.type === 'rfq') toast('받은 견적요청서로 견적서를 채웠습니다. 단가를 넣고 저장한 뒤 [견적 회신 링크 보내기]를 누르세요.');
  }
  function inImportItem(p) {
    var me = p.me || {}, it = p.it || {};
    try { sessionStorage.removeItem(INBOX); } catch (e) {}
    inCur = null; closeModal();
    if (p.k === 'cal') {
      var side = it.kind === 'sale' ? 'buy' : it.kind === 'buy' ? 'sale' : '', pt = inPartner(me, side, true) || {id: '', name: ''}; // 일정은 거래처를 만들지 않는다
      calForm({date: it.date || today(), kind: side || 'etc', title: it.title || '', amt: num(it.amt), memo: '받은 일정 · ' + (me.name || '') + (it.memo ? ' · ' + it.memo : ''), pid: pt.id, pname: pt.name});
      toast('받은 일정을 채웠습니다. 확인하고 저장하세요.'); return;
    }
    var kind = it.kind === 'in' ? 'out' : 'in', pt2 = inPartner(me, kind === 'in' ? 'sale' : 'buy');
    payForm({kind: kind, pid: pt2.id, amt: num(it.amt), date: it.date, method: it.method, memo: '받은 ' + (it.kind === 'in' ? '수금 확인' : '지급 알림') + ' · ' + (me.name || '') + (it.memo ? ' · ' + it.memo : '')});
    toast('받은 내용을 ' + (kind === 'in' ? '수금' : '지급') + ' 화면에 채웠습니다. 확인하고 저장하세요.');
  }
  function docView(id) {
    var d = byId('docs', id); if (!d) return; balances();
    var T = DOCT[d.type], L = linesOf(d.id), pays = S.pays.filter(function (p) { return p.did === d.id && live(p); });
    var acts = [];
    if (d.st !== 'void') {
      if (d.type === 'quote' && d.st !== 'done') acts.push('<button type="button" class="lg-btn pri" data-act="convert" data-id="' + esc(d.id) + '">' + ico('sales') + '거래명세서로 바꾸기</button>');
      if (d.type === 'po' && d.st !== 'done') acts.push('<button type="button" class="lg-btn pri" data-act="convert" data-id="' + esc(d.id) + '">' + ico('buy') + '입고 처리</button>');
      if ((d.type === 'stmt' || d.type === 'rcpt') && d.ret !== 'y') acts.push('<button type="button" class="lg-btn" data-act="ret-new" data-id="' + esc(d.id) + '">반품</button>');
      if (d.type === 'stmt' && d._rem > 0) acts.push('<button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in" data-pid="' + esc(d.pid) + '" data-did="' + esc(d.id) + '" data-amt="' + d._rem + '">' + ico('pays') + '수금 등록</button>');
      if (d.type === 'rcpt' && d.ret !== 'y') acts.push('<button type="button" class="lg-btn" data-act="pay-new" data-kind="out" data-pid="' + esc(d.pid) + '" data-did="' + esc(d.id) + '" data-amt="' + num(d.total) + '">' + ico('pays') + '지급 등록</button>');
      if (docExportable(d.type)) acts.push('<button type="button" class="lg-btn" data-act="print" data-id="' + esc(d.id) + '">' + ico('print') + '인쇄·파일 받기</button>');
      if (SHARE_MAP[d.type] && d.ret !== 'y') acts.push('<button type="button" class="lg-btn' + (d.req && !d.share ? ' pri' : '') + '" data-act="share" data-id="' + esc(d.id) + '">' + (d.req ? '견적 회신 링크 보내기' : d.type === 'rfq' ? '링크로 견적 요청' : '링크로 보내기') + '</button>');
      if (docSendable(d.type)) acts.push('<button type="button" class="lg-btn" data-act="send" data-id="' + esc(d.id) + '">보내기</button>');
      if (d.ret !== 'y') acts.push('<button type="button" class="lg-btn" data-act="copy" data-id="' + esc(d.id) + '">복사해서 새로</button>');
      if (d.st !== 'done' && d.ret !== 'y') acts.push('<button type="button" class="lg-btn" data-act="doc-edit" data-id="' + esc(d.id) + '">수정</button>');
      acts.push('<button type="button" class="lg-btn danger" data-act="void" data-id="' + esc(d.id) + '">취소</button>');
    } else acts.push('<button type="button" class="lg-btn pri" data-act="unvoid" data-id="' + esc(d.id) + '">취소 되돌리기</button>');
    var src = d.src ? byId('docs', d.src) : null, child = S.docs.filter(function (x) { return x.src === d.id && live(x); })[0];
    var dl = docDateLabel(d.type);
    var xrows = docXrows(d).filter(function (p) { return String(p[1] || '').trim(); });
    var totDigits = String(won(d.total)).replace(/\D/g, '').length, totCls = totDigits >= 13 ? ' lg-tot xs' : totDigits >= 10 ? ' lg-tot sm' : ' lg-tot';
    openModal(dlgHead(esc(T.nm) + ' <span class="lg-no">' + esc(d.no) + '</span> ' + badge(d), esc(d.pname))
      + '<div class="lg-dv"><div class="lg-dv-amt"><span>' + (d.type === 'rfq' ? '견적 요청 · 품목 ' + L.length + '개' + (num(d.total) ? ' · 참고 금액' : '') : esc(totLabel(d.vat))) + '</span><b class="' + totCls.trim() + '">' + (d.type === 'rfq' && !num(d.total) ? '단가는 회신 견적으로' : won(d.total) + '<small>원</small>') + '</b>'
      + (d.ret === 'y' ? '<p class="purple">반품 · ' + (d.type === 'stmt' ? '받을 돈' : '줄 돈') + ' ' + won(-num(d.total)) + '원 줄어듦' + (d.rwhy ? ' · ' + esc(d.rwhy) : '') + '</p>' : d.type === 'stmt' ? (d._rem > 0 ? '<p class="red">남은 받을 돈 ' + won(d._rem) + '원' + (d.due && d.due < today() ? ' · 연체' : '') + '</p>' : '<p class="green">' + ico('check') + ' 모두 받았습니다</p>') : '') + '</div>'
      + '<dl class="lg-dl"><div><dt>거래처</dt><dd>' + esc(d.pname) + '</dd></div><div><dt>' + dl + '</dt><dd>' + dot(d.date) + '</dd></div>' + (d.type === 'stmt' && d.due ? '<div><dt>결제 기한</dt><dd>' + dot(d.due) + '</dd></div>' : '')
      + (d.title ? '<div class="w"><dt>제목</dt><dd>' + esc(d.title) + '</dd></div>' : '') + (d.rname || d.rtel ? '<div><dt>받는분</dt><dd>' + esc(d.rname || '') + (d.rtel ? ' · ' + esc(d.rtel) : '') + '</dd></div>' : '') + (d.wname || d.wtel ? '<div><dt>작성</dt><dd>' + esc(d.wname || '') + (d.wtel ? ' · ' + esc(d.wtel) : '') + '</dd></div>' : '')
      + '<div><dt>공급가액</dt><dd>' + won(d.sup) + '원</dd></div><div><dt>세액</dt><dd>' + won(d.tax) + '원</dd></div>' + (d.sub ? '<div class="w"><dt>부제목</dt><dd>' + esc(d.sub) + '</dd></div>' : '') + '</dl>'
      + docViewLines(d, L)
      + (xrows.length ? '<div class="lg-sub lg-dv-xrows">' + xrows.map(function (p) { return '<p><b>' + esc(p[0]) + '</b>: ' + esc(p[1]) + '</p>'; }).join('') + '</div>' : '')
      + (pays.length ? '<div class="lg-sub"><b>연결된 ' + (d.type === 'rcpt' ? '지급' : '수금') + '</b>' + pays.map(function (p) { return '<p>' + dot(p.date) + ' · ' + esc(p.method || '') + ' · <b>' + won(p.amt) + '원</b></p>'; }).join('') + '</div>' : '')
      + (d.memo ? '<div class="lg-sub"><b>메모</b><p>' + esc(d.memo) + '</p></div>' : '')
      + (d.share ? '<div class="lg-sub"><b>업체 회신</b><p id="lg-share-st">확인 중…</p></div>' : '')
      + (d.type !== 'quote' && d.type !== 'rfq' ? shipHtml(d) : '')
      + (d.ret === 'y' && byId('docs', d.rsrc) ? '<p class="lg-mute">반품한 원래 문서: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(d.rsrc) + '">' + esc(DOCT[d.type].nm + ' ' + byId('docs', d.rsrc).no) + '</button></p>' : '')
      + S.docs.filter(function (x) { return live(x) && x.ret === 'y' && x.rsrc === d.id; }).map(function (x) { return '<p class="lg-mute">반품: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(x.id) + '">' + esc(x.no) + ' · ' + won(-num(x.total)) + '원</button></p>'; }).join('')
      + (src ? '<p class="lg-mute">원래 문서: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(src.id) + '">' + esc(DOCT[src.type].nm + ' ' + src.no) + '</button></p>' : '')
      + (child ? '<p class="lg-mute">이어진 문서: <button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(child.id) + '">' + esc(DOCT[child.type].nm + ' ' + child.no) + '</button></p>' : '')
      + '</div><div class="lg-fa sticky">' + acts.join('') + '</div>', false, true);
    if (d.share) shareStatus(d);
  }

  // ---------- 수금·지급 편집 ----------
  function payForm(o) {
    var p = o.id ? byId('pays', o.id) : null, kind = p ? p.kind : (o.kind || 'in');
    var B = balances(), sel = p ? p.pid : (o.pid || '');
    var opts = S.partners.filter(live).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); }).map(function (x) { var b = B[x.id] || {}; var bal = kind === 'in' ? b.ar : b.ap; return '<option value="' + esc(x.id) + '" data-bal="' + Math.max(0, Math.round(bal || 0)) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.name) + (bal > 0 ? ' (' + (kind === 'in' ? '받을 돈 ' : '줄 돈 ') + won(bal) + ')' : '') + '</option>'; }).join('');
    var amt = p ? p.amt : (o.amt ? num(o.amt) : (sel && B[sel] ? Math.max(0, kind === 'in' ? B[sel].ar : B[sel].ap) : 0));
    openModal(dlgHead((p ? '' : '새 ') + (kind === 'in' ? '수금 (받은 돈)' : '지급 (준 돈)')) + '<form id="lg-yf" class="lg-form">'
      + '<label class="wide2"><span>거래처 *</span><select name="pid" required autofocus><option value="">거래처 선택</option>' + opts + '</select></label>'
      + fld('amt', '금액 (원) *', amt ? won(amt) : '', 'inputmode="numeric" class="lg-num" required') + fld('date', '날짜', p ? p.date : (o.date || today()), 'type="date" required')
      + '<label><span>방법</span><select name="method">' + ['계좌이체', '현금', '카드', '어음', '기타'].map(function (m) { return '<option' + ((p ? p.method : (o.method || '계좌이체')) === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>'
      + fld('memo', '메모', p ? p.memo : (o.memo || ''), 'maxlength="200"', 'wide')
      + (p && p.share ? '<div class="wide lg-sub"><b>업체 회신</b><p id="lg-share-st">확인 중…</p></div>' : '')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (p ? (p.st === 'void' ? '<button type="button" class="lg-btn" data-act="pay-unvoid" data-id="' + esc(p.id) + '">취소 되돌리기</button>' : '<button type="button" class="lg-btn danger" data-act="pay-void" data-id="' + esc(p.id) + '">이 기록 취소</button>') : '') + (p && p.st !== 'void' ? '<button type="button" class="lg-btn" data-act="item-share" data-tab="pays" data-id="' + esc(p.id) + '">' + (kind === 'in' ? '수금 확인' : '지급 알림') + ' 링크로 보내기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    var form = $('#lg-yf'); wirePartnerPick(form); if (p && p.share) shareStatus(p);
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
  function docMessage(d) {
    var T = DOCT[d.type], me = S.meta, pt = byId('partners', d.pid) || {}, L = linesOf(d.id), xc = docXcols(d);
    var items = L.map(function (l) {
      var xv = lineXvals(l, xc.length).filter(Boolean);
      return '- ' + l.name + (l.spec ? '(' + l.spec + ')' : '') + (xv.length ? ' [' + xv.join(', ') + ']' : '') + (l.note ? ' ' + l.note : '') + ' ' + won(l.qty) + ' × ' + won(l.price) + '원 = ' + won((l.sup || 0) + (l.tax || 0)) + '원';
    }).join('\n');
    var subject = (d.title ? d.title.trim() + ' — ' : '') + (me.name || '') + ' ' + T.nm + ' ' + d.no;
    var whoLn = '';
    if (d.rname || d.rtel) whoLn += '받는분: ' + [d.rname, d.rtel].filter(Boolean).join(' ') + '\n';
    if (d.wname || d.wtel) whoLn += '작성: ' + [d.wname, d.wtel].filter(Boolean).join(' ') + '\n';
    var xrowTxt = docXrows(d).map(function (p) { return p[0] + ': ' + p[1]; }).join('\n');
    var head = (d.title ? '제목: ' + d.title + '\n' : '') + whoLn;
    var body = (pt.name || d.pname || '') + ' 담당자님, 안녕하세요. ' + (me.name || '저희') + '입니다.\n'
      + T.nm + '를 보내 드립니다.\n\n' + head
      + '문서번호 ' + d.no + '\n날짜 ' + dot(d.date) + (d.due ? '\n결제 기한 ' + dot(d.due) : '') + '\n\n'
      + items + '\n\n공급가액 ' + won(d.sup) + '원\n세액 ' + won(d.tax) + '원\n합계 ' + won(d.total) + '원'
      + (xrowTxt ? '\n\n' + xrowTxt : '')
      + (me.bank ? '\n\n입금 계좌 ' + me.bank : '')
      + (d.memo ? '\n\n' + d.memo : '')
      + (me.tel || me.email ? '\n\n문의 ' + [me.tel, me.email].filter(Boolean).join(' ') : '');
    if (body.length > 1500) body = body.slice(0, 1480) + '\n…(길어서 일부를 줄였습니다)';
    return {subject: subject.trim(), body: body};
  }
  function docCeoHtml(ceo) {
    var safe = sealSafeDataUrl(sealDataUrl);
    var name = '<span class="ceo-nm">' + esc(ceo || '') + '</span>';
    if (!sealWant() || !safe) return name;
    return '<span class="ceo-seal">' + name + ' <span class="inseal"><span class="inmark">(인)</span><img class="sealimg" src="' + safe + '" alt=""></span></span>';
  }
  function docNumCls(v) {
    var d = String(won(v)).replace(/,/g, '').length;
    if (d >= 13) return 'n xs';
    if (d >= 10) return 'n sm';
    return 'n';
  }
  function docTotNumCls(v) {
    var d = String(won(v)).replace(/,/g, '').length;
    if (d >= 12) return 'n xs';
    if (d >= 9) return 'n sm';
    return 'n';
  }
  var DOC_W = 10772; // A4(11906) − 좌우 여백 567dxa. 금액 칸은 줄바꿈 없이 14자리까지 들어가게 둔다.
  function docItemColWidths(plan) {
    var hard = {no: 1, qty: 1, price: 1, sup: 1, tax: 1};
    var pref = (plan || []).map(function (c) {
      if (c.key === 'no') return 500;
      if (c.key === 'qty') return 780;
      if (c.key === 'price') return 1700;
      if (c.key === 'sup') return 1740;
      if (c.key === 'tax') return 1680;
      if (c.key === 'note') return 1000;
      if (c.kind === 'x') return 900;
      if (c.key === 'name') return 1680;
      if (c.key === 'spec') return 1180;
      return 800;
    });
    var widths = pref.slice(), sum = pref.reduce(function (s, w) { return s + w; }, 0);
    function flexAt() {
      var ix = [];
      (plan || []).forEach(function (c, i) { if (!hard[c.key]) ix.push(i); });
      return ix;
    }
    if (sum > DOC_W) {
      var over = sum - DOC_W, guard = 0;
      while (over > 0 && guard++ < 30) {
        var can = flexAt().filter(function (i) { return widths[i] > 640; });
        if (!can.length) break;
        var share = Math.ceil(over / can.length), moved = 0;
        can.forEach(function (i) {
          var cut = Math.min(share, widths[i] - 640, over);
          if (cut > 0) { widths[i] -= cut; over -= cut; moved += cut; }
        });
        if (!moved) break;
      }
    } else {
      var extra = DOC_W - sum, nameAt = -1, specAt = -1;
      (plan || []).forEach(function (c, i) { if (c.key === 'name') nameAt = i; if (c.key === 'spec') specAt = i; });
      if (nameAt >= 0) { var give = specAt >= 0 ? Math.round(extra * 0.62) : extra; widths[nameAt] += give; extra -= give; }
      if (specAt >= 0 && extra) { widths[specAt] += extra; extra = 0; }
      if (extra && widths.length) widths[flexAt()[0] != null ? flexAt()[0] : widths.length - 1] += extra;
    }
    var drift = DOC_W - widths.reduce(function (s, w) { return s + w; }, 0);
    if (widths.length && drift) {
      var slot = flexAt();
      var at = slot.length ? slot[slot.length - 1] : widths.length - 1;
      if (drift > 0 || widths[at] + drift >= 480) widths[at] += drift;
      else widths[widths.length - 1] += drift;
    }
    return widths;
  }
  function docFileName(d) { return (DOCT[d.type].nm + '_' + (d.pname || '') + '_' + d.no).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 80); }
  function docPdfName(d) { return docFileName(d) + '.pdf'; }
  // 사업자번호·전화번호 하이픈 (Grok QA #162-5). 숫자만 정확한 자릿수일 때만 바꾸고, 그 밖의 글은 그대로 둔다.
  function fBrn(v) { var s0 = String(v == null ? '' : v).trim(), dg = s0.replace(/[\s-]/g, ''); return /^\d{10}$/.test(dg) ? dg.slice(0, 3) + '-' + dg.slice(3, 5) + '-' + dg.slice(5) : s0; }
  function fTel(v) {
    var s0 = String(v == null ? '' : v).trim(), dg = s0.replace(/[\s-]/g, ''), m;
    if (!/^\d+$/.test(dg)) return s0;
    if ((m = /^(02)(\d{3,4})(\d{4})$/.exec(dg)) || (m = /^(0\d{2})(\d{3,4})(\d{4})$/.exec(dg)) || (m = /^(1\d{3})(\d{4})$/.exec(dg))) return m.slice(1).join('-');
    return s0;
  }
  function fmtParty(o) { var c = {}; Object.keys(o || {}).forEach(function (k) { c[k] = o[k]; }); if (c.brn) c.brn = fBrn(c.brn); if (c.tel) c.tel = fTel(c.tel); return c; }
  // 받는 곳: 등록한 거래처 값 위에, 문서에 직접 쓴 값(등록 안 된 곳이거나 이 문서만 다르게 쓸 때)을 덮어쓴다 (2026-11-19)
  var PMAN = {pbrn: 'brn', pceo: 'ceo', paddr: 'addr', pbiz: 'biz', pitem: 'item'};
  function docParty(d) {
    var base = byId('partners', d.pid), o = {}; if (base) Object.keys(base).forEach(function (k) { o[k] = base[k]; });
    if (!base || d.pname) o.name = d.pname || o.name || '';
    Object.keys(PMAN).forEach(function (k) { if (String(d[k] || '').trim()) o[PMAN[k]] = d[k]; });
    return o;
  }
  function docBundle(d) {
    var T = DOCT[d.type] || {nm: '문서', title: '문 서', say: ''}, me = fmtParty(S.meta || {}), pt = fmtParty(docParty(d));
    var xc = docXcols(d), order = docXorder(d, xc, false), plan = docColPlan(order, xc);
    var left = d.type === 'po' || d.type === 'rfq' ? {t: '수신', o: pt, seal: false} : {t: '공급받는자', o: pt, seal: false};
    var right = d.type === 'po' ? {t: '발주자', o: me, seal: true} : d.type === 'rfq' ? {t: '요청자', o: me, seal: true} : {t: '공급자', o: me, seal: true};
    return {T: T, me: me, pt: pt, L: d._L || linesOf(d.id), xc: xc, order: order, plan: plan, xrows: docXrows(d), left: left, right: right, widths: docItemColWidths(plan)};
  }
  function docMemoText(d, me) {
    me = me || {};
    return (d.memo || '') + (me.bank && d.type !== 'po' && d.type !== 'rfq' ? ((d.memo ? '\n' : '') + '입금 계좌: ' + me.bank) : '');
  }
  function docSumAmt(d) { return d.type === 'rfq' && !num(d.total) ? '합계금액: 견적서로 회신 바랍니다' : '합계금액: 일금 ' + hangul(d.total) + '원정 (' + won(d.total) + '원)'; }
  function docSumText(d, T) { return (T.say || '') + '    ' + docSumAmt(d); }
  // 인쇄 창(A4 폭)에서는 글줄 바꿈이 달라 합계·메모가 내려갈 수 있다. 인쇄 직전에 끌어 놓은 사진이 중요한 칸과 겹치면 아래로 민다 (Grok 6차)
  var FREE_GUARD = '<script>(function(){function g(){var q=[].map.call(document.querySelectorAll(".sum,.memo,.two,.who,.meta,.foot,.xrows,h1,table.items thead,table.items tr.tot"),function(e){return e.getBoundingClientRect();});[].forEach.call(document.querySelectorAll("table.items tbody tr"),function(tr){if(!tr.classList.contains("tot")&&[].slice.call(tr.querySelectorAll("td"),1).some(function(td){return td.textContent.trim();}))q.push(tr.getBoundingClientRect());});[].forEach.call(document.querySelectorAll(".pfree figure"),function(f){for(var n=0;n<600;n++){var r=f.getBoundingClientRect();if(!q.some(function(b){return r.left<b.right-2&&r.right>b.left+2&&r.top<b.bottom-2&&r.bottom>b.top+2;}))break;f.style.top=(parseFloat(f.style.top)||0)+8+"px";}});}if(document.readyState==="complete")g();else window.addEventListener("load",g);})();<\/script>';
  function docHtml(d) { // 인쇄·미리보기·JPG·PDF의 원본. 엑셀·워드도 이 구성(제목·당사자 표·합계·품목)을 따른다.
    var B = docBundle(d), T = B.T, me = B.me, plan = B.plan, L = B.L, xc = B.xc, widths = B.widths, E = !!d._edit;
    function ed(f, ph) { return E ? ' contenteditable="true" spellcheck="false" data-f="' + f + '"' + (ph ? ' data-ph="' + esc(ph) + '"' : '') : ''; } // 문서 모양 위에서 바로 고치기(작성 창 미리보기에서만)
    var BM = !E && (S.meta || {}).blankmark !== 'off'; // 인쇄·PDF에서 비어 있는 칸을 연한 노랑으로(손으로 쓸 칸 표시) — 설정에서 끌 수 있음
    function bk(v, cls) { var b = BM && !String(v == null ? '' : v).trim(); return (cls || b) ? ' class="' + [cls || '', b ? 'blk' : ''].join(' ').trim() + '"' : ''; }
    function partyBox(p) {
      var o = p.o || {}, ceo = p.seal ? docCeoHtml(o.ceo) : '<span class="ceo-nm">' + esc(o.ceo || '') + '</span>';
      return '<table class="pt"><colgroup><col style="width:24px"><col style="width:58px"><col><col style="width:40px"><col class="ceo-col" style="width:136px"></colgroup>'
        + '<tr><th rowspan="4" class="v">' + esc(p.t) + '</th><th>등록번호</th><td colspan="3"' + bk(o.brn) + (E && p === B.left ? ed('pbrn', '누르고 쓰기') : '') + '>' + esc(o.brn || '') + '</td></tr>'
        + '<tr><th>상호</th><td' + bk(o.name) + (E && p === B.left ? ' data-pick="pid" data-ph="거래처 고르기" title="눌러서 거래처 고르기"' : '') + '>' + esc(o.name || '') + '</td><th>대표</th><td' + bk(o.ceo, 'ceo-td') + (E && p === B.left ? ed('pceo', '대표') : '') + '>' + ceo + '</td></tr>'
        + '<tr><th>주소</th><td colspan="3"' + bk(o.addr) + (E && p === B.left ? ed('paddr', '누르고 쓰기') : '') + '>' + esc(o.addr || '') + '</td></tr>'
        + '<tr><th>업태</th><td' + bk(o.biz) + (E && p === B.left ? ed('pbiz', '업태') : '') + '>' + esc(o.biz || '') + '</td><th>종목</th><td' + bk(o.item) + (E && p === B.left ? ed('pitem', '종목') : '') + '>' + esc(o.item || '') + '</td></tr></table>';
    }
    var cgrp = '<colgroup>' + widths.map(function (w) { return '<col style="width:' + (w / DOC_W * 100).toFixed(3) + '%">'; }).join('') + '</colgroup>';
    var iHead = '<tr>' + plan.map(function (c) { var mv = E && c.key !== 'no' && c.key !== 'sup' && c.key !== 'tax'; return '<th' + (E ? ' data-col="' + c.key + '"' + (mv ? ' class="mv" title="끌어서 칸 순서 바꾸기"' : '') : '') + '>' + (mv ? '<span class="grip">::</span>' : '') + esc(c.label) + '</th>'; }).join('') + '</tr>';
    function itemCells(l, idx, empty) {
      var xv = empty ? [] : lineXvals(l, xc.length);
      return plan.map(function (c) {
        var EK = E && (c.key === 'name' || c.key === 'spec' || c.key === 'note' || c.key === 'qty' || c.key === 'price' || c.kind === 'x');
        var ef = EK ? ed((empty ? 'n:' + (idx - L.length) : 'l:' + (l._ti != null ? l._ti : idx)) + ':' + c.key) : '';
        if (empty) return '<td' + (c.key === 'no' ? ' class="c"' : (EK && (c.key === 'qty' || c.key === 'price') ? ' class="n"' : '')) + ef + '>' + (c.key === 'no' ? '&nbsp;' : '') + '</td>';
        if (c.key === 'no') return '<td class="c"' + (E ? ' data-drag="' + (l._ti != null ? l._ti : idx) + '" title="끌어서 순서 바꾸기"' : '') + '>' + (E ? '<span class="grip">::</span>' : '') + (idx + 1) + '</td>';
        if (c.key === 'name') { var lph = clampH(l.pich), lim = l.pic && PIC[l.pic] ? '<img class="lpic" src="' + esc(PIC[l.pic]) + '" alt="' + esc(l.name || '품목 사진') + '"' + (lph ? ' style="height:' + lph + 'px;max-height:none;width:auto;max-width:100%"' : '') + '>' : ''; return '<td class="wrap"><div' + ef + '>' + esc(l.name || '') + '</div>' + (lim && E ? '<span class="pvl" data-lp="' + (l._ti != null ? l._ti : idx) + '">' + lim + '<b data-pvlp="del" title="줄 사진 빼기" role="button" tabindex="0">×</b><i class="pvrz" data-pvrz title="끌어서 크기 조절"></i><span class="pvsz">' + (lph || 90) + 'px</span></span>' : lim) + '</td>'; }
        if (c.key === 'spec') return '<td class="wrap"' + ef + '>' + esc(l.spec || '') + '</td>';
        if (c.key === 'note') return '<td class="wrap"' + ef + '>' + esc(l.note || '') + '</td>';
        if (c.kind === 'x') return '<td class="wrap"' + ef + '>' + esc(xv[+c.key.slice(1)] || '') + '</td>';
        if (c.key === 'qty') return '<td class="' + docNumCls(l.qty) + '"' + ef + '>' + won(l.qty) + '</td>';
        if (c.key === 'price') return '<td class="' + docNumCls(l.price) + '"' + ef + '>' + won(l.price) + '</td>';
        if (c.key === 'sup') return '<td class="' + docNumCls(l.sup) + '">' + won(l.sup) + '</td>';
        if (c.key === 'tax') return '<td class="' + docNumCls(l.tax) + '">' + won(l.tax) + '</td>';
        return '<td></td>';
      }).join('');
    }
    var rows = L.map(function (l, i) { return '<tr>' + itemCells(l, i, false) + '</tr>'; }).join('');
    for (var fi = L.length, fEnd = E ? Math.max(12, L.length + 1) + (d._pad || 0) : 12; fi < fEnd; fi++) rows += '<tr>' + itemCells(null, fi, true) + '</tr>';
    var supAt = 0; plan.forEach(function (c, i) { if (c.key === 'sup') supAt = i; });
    var tot = '<tr class="tot"><td colspan="' + supAt + '" class="c">합 계 (' + (E ? '<span data-pick="vat" title="눌러서 바꾸기">' : '') + '부가세 ' + esc(ENC.docs.vat[d.vat] || '') + (E ? '</span>' : '') + ')</td>';
    for (var ti = supAt; ti < plan.length; ti++) {
      var k = plan[ti].key;
      if (k === 'sup') tot += '<td class="' + docTotNumCls(d.sup) + '">' + won(d.sup) + '</td>';
      else if (k === 'tax') tot += '<td class="' + docTotNumCls(d.tax) + '">' + won(d.tax) + '</td>';
      else tot += '<td></td>';
    }
    tot += '</tr>';
    var who = E ? '<div class="who"><span>받는분: <span' + ed('rname', '성함') + '>' + esc(d.rname || '') + '</span> · <span' + ed('rtel', '번호') + '>' + esc(d.rtel || '') + '</span></span><span>작성: <span' + ed('wname', '성함') + '>' + esc(d.wname || '') + '</span> · <span' + ed('wtel', '번호') + '>' + esc(d.wtel || '') + '</span></span></div>' : BM ? '<div class="who"><span>받는분: ' + (d.rname ? esc(d.rname) : '<span class="blk bw">&nbsp;</span>') + ' · ' + (d.rtel ? esc(fTel(d.rtel)) : '<span class="blk bw">&nbsp;</span>') + '</span><span>작성: ' + (d.wname ? esc(d.wname) : '<span class="blk bw">&nbsp;</span>') + ' · ' + (d.wtel ? esc(fTel(d.wtel)) : '<span class="blk bw">&nbsp;</span>') + '</span></div>' : (d.wname || d.wtel || d.rname || d.rtel) ? '<div class="who"><span>' + ((d.rname || d.rtel) ? '받는분: ' + esc([d.rname, fTel(d.rtel)].filter(Boolean).join(' · ')) : '') + '</span><span>' + ((d.wname || d.wtel) ? '작성: ' + esc([d.wname, fTel(d.wtel)].filter(Boolean).join(' · ')) : '') + '</span></div>' : '';
    var xrowHtml = B.xrows.length ? '<div class="xrows">' + B.xrows.map(function (p) { return '<p><b>' + esc(p[0]) + '</b>: ' + esc(p[1]) + '</p>'; }).join('') + '</div>' : '';
    var css = '.blk{background:#fff8d6!important}.bw{display:inline-block;min-width:70px}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4;margin:12mm}html,body{overflow:visible}body{font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#111;font-size:12px;line-height:1.45;margin:0;padding:8px 28px 8px 12px}'
      + 'h1{text-align:center;font-size:26px;letter-spacing:8px;font-weight:800;margin:0 0 4px}.docsu{margin:0 0 10px;text-align:center;font-size:13px;font-weight:700}'
      + '.dt{margin:0 0 6px;font-size:13px;font-weight:700}.meta,.who{display:flex;justify-content:space-between;gap:12px;margin:0 0 6px;font-size:12px}'
      + '.two{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:stretch;overflow:visible}table{border-collapse:collapse;width:100%;overflow:visible}.pt{overflow:visible}'
      + 'th,td{border:1px solid #222;padding:4px 6px;vertical-align:middle;overflow:visible}'
      + 'th{background:#f1f3f6;font-weight:700}.v{width:24px;text-align:center;letter-spacing:2px;line-height:1.25;background:#f1f3f6;writing-mode:vertical-rl}'
      + '.pt{table-layout:fixed}.pt th{font-size:11px;white-space:nowrap;padding:4px}.pt td{font-size:12px;word-break:keep-all;overflow-wrap:anywhere}'
      + '.ceo-td{padding:4px 6px;vertical-align:middle;overflow:visible}.ceo-col{width:136px}'
      + '.ceo-seal{display:inline;line-height:1.35;overflow:visible}.ceo-nm{display:inline;word-break:keep-all;overflow-wrap:anywhere;vertical-align:baseline}'
      + '.inseal{position:relative;display:inline-block;line-height:inherit;vertical-align:baseline;overflow:visible;z-index:3;margin-left:10px}'
      + '.inmark{position:relative;z-index:1;color:#555}'
      + '.sealimg{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;z-index:2;opacity:.85;mix-blend-mode:multiply;pointer-events:none}'
      + '.sum{margin:8px 0;border:2px solid #111;background:#f7f5f0;padding:8px 12px;font-size:14px;display:flex;justify-content:space-between;gap:8px 16px;align-items:center;flex-wrap:wrap}'
      + '.sum b{font-size:15px;font-variant-numeric:tabular-nums}.items{table-layout:fixed}.items th{font-size:11px;text-align:center;white-space:normal;line-height:1.25}'
      + '.items td{font-size:11.5px}.wrap{white-space:normal;word-break:keep-all;overflow-wrap:anywhere}.c{text-align:center}'
      + '.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.n.sm{font-size:10px;padding:4px 2px}.n.xs{font-size:9px;letter-spacing:-0.2px;padding:4px 1px}'
      + '.tot td{font-weight:700;background:#fafafa}.xrows{margin:8px 0 0;font-size:12px}.xrows p{margin:2px 0}'
      + '.memo{margin-top:8px;border:1px solid #222;padding:8px;min-height:36px;white-space:pre-wrap;font-size:12px}.foot{margin:6px 0 0;color:#555;font-size:11px}'
      + (E ? '[contenteditable]{outline:1px dashed #8fb3e8;outline-offset:-2px;background:#fffdf0;cursor:text;min-width:8px}[contenteditable]:hover{background:#fff6cc}[contenteditable]:focus{outline:2px solid #2563eb;background:#fff}[contenteditable]:empty:before{content:attr(data-ph);color:#9aa3ad;font-weight:400}.memo .bk{display:block;color:#333}[data-pick]{outline:1px dashed #e0a43a;outline-offset:-2px;background:#fff6e0;cursor:pointer}[data-pick]:hover{background:#ffe9b8}[data-pick]:empty:before{content:attr(data-ph);color:#9aa3ad}.pvpop{position:absolute;z-index:10;background:#fff;border:1px solid #9aa3ad;box-shadow:0 4px 14px rgba(0,0,0,.18);padding:6px;font-size:12px;min-width:220px}.pvpop input{width:100%;box-sizing:border-box;font:inherit;padding:5px;margin-bottom:4px}.pvpop div[data-v]{padding:5px 8px;cursor:pointer}.pvpop div[data-v]:hover,.pvpop div.on{background:#e8f0fe}.pvtools{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:4px 0 8px;font-size:12px}.pvtools [data-pvact]{color:#1d4ed8;cursor:pointer;padding:3px 8px;border:1px dashed #8fb3e8;border-radius:4px;background:#f5f9ff}.pvtools .pvhint{color:#888}th.mv{cursor:grab;user-select:none;touch-action:none}th.mv .grip{color:#9aa3ad;font-size:10px;margin-right:2px;font-weight:700}th.dct{box-shadow:inset 3px 0 0 #2563eb}th.dcs{opacity:.45}[data-drag]{cursor:grab;user-select:none;touch-action:none}[data-drag] .grip{color:#9aa3ad;font-size:10px;margin-right:2px;font-weight:700}tr.dgt td{border-top:3px solid #2563eb}tr.dgs{opacity:.45}.pvac{position:absolute;z-index:9;background:#fff;border:1px solid #9aa3ad;box-shadow:0 4px 14px rgba(0,0,0,.18);min-width:220px;max-width:360px;font-size:12px}.pvac div{padding:5px 8px;cursor:pointer;display:flex;justify-content:space-between;gap:10px}.pvac div.on,.pvac div:hover{background:#e8f0fe}.pvac small{color:#666}' : '')
      + 'body{position:relative}.pfree figure{position:absolute;margin:0;z-index:5}.pfree figure img{width:100%;display:block}'
      + (E ? '.pvf{cursor:move;touch-action:none}.pfree .pvf{position:absolute}.pvf,.pvl{position:relative;outline:1px dashed #8fb3e8}.pvl{display:block;width:max-content;max-width:100%}.pvpc{position:absolute;top:4px;right:4px;display:flex;gap:3px}.pvpc b,.pvl b{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:6px;background:rgba(15,23,42,.78);color:#fff;font-size:14px;cursor:pointer;user-select:none}.pvl b{position:absolute;top:2px;right:2px}.pvrz{position:absolute;right:-7px;bottom:-7px;width:18px;height:18px;border-radius:50%;background:#2563eb;border:2px solid #fff;box-shadow:0 0 0 1px #2563eb;cursor:nwse-resize;touch-action:none}.pvsz{position:absolute;left:4px;bottom:4px;font-size:11px;background:rgba(255,255,255,.9);padding:1px 5px;border-radius:4px;color:#1e3a8a;display:none}.pvf:hover .pvsz,.pvl:hover .pvsz,.rzing .pvsz{display:block}.rzing{outline:2px solid #2563eb}' : '')
      + 'td>div[contenteditable]{min-height:16px}.lpic{display:block;max-width:100%;max-height:90px;margin-top:3px;object-fit:contain}.pics{display:flex;flex-wrap:wrap;gap:2%;margin:8px 0;page-break-inside:avoid}.pics figure{margin:0 0 6px;page-break-inside:avoid}.pics img{width:100%;height:auto;max-height:520px;object-fit:contain;border:1px solid #bbb;display:block}.pics figcaption{font-size:11px;text-align:center;color:#333;margin-top:2px}';
    return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(T.nm + '_' + (d.pname || '') + '_' + (d.no || '')) + '</title><style>' + css + '</style></head><body>'
      + '<h1>' + (d.ret === 'y' ? '반 품 ' : '') + T.title + '</h1>' + (d.sub || E ? '<p class="docsu"' + ed('sub', '부제목 (누르고 쓰기)') + '>' + esc(d.sub || '') + '</p>' : '')
      + '<div class="meta"><span>' + esc(docNoLabel(d.type)) + ': ' + esc(d.no || '') + '</span><span>' + esc(docDateLabel(d.type)) + ': ' + (E ? '<span data-pick="date" data-v="' + esc(d.date || '') + '" title="눌러서 날짜 바꾸기">' + dot(d.date) + '</span>' : dot(d.date)) + '</span></div>'
      + (d.title || E ? '<p class="dt">제목: <span' + ed('title', '누르고 쓰기') + '>' + esc(d.title || '') + '</span></p>' : '') + who
      + '<div class="two">' + partyBox(B.left) + partyBox(B.right) + '</div>'
      + picHtml(d, 'top')
      + '<div class="sum"><span>' + esc(T.say || '') + '</span><b>' + esc(docSumAmt(d)) + '</b></div>'
      + '<table class="items">' + cgrp + '<thead>' + iHead + '</thead><tbody>' + rows + tot + '</tbody></table>' + (E ? '<div class="pvtools"><span data-pvact="addrow" role="button" tabindex="0">+ 줄 추가</span><span data-pvact="addcol" role="button" tabindex="0">+ 칸 추가</span><span class="pvhint">제목 칸(::)을 끌면 칸 순서, 번호 칸을 끌면 줄 순서가 바뀝니다</span></div>' : '')
      + xrowHtml + picHtml(d, 'after')
      + (E ? '<div class="memo"><span' + ed('memo', '메모 (누르고 쓰기)') + ' style="display:block;min-height:18px">' + esc(d.memo || '') + '</span>' + (me.bank && d.type !== 'po' && d.type !== 'rfq' ? '<span class="bk">입금 계좌: ' + esc(me.bank) + '</span>' : '') + '</div>' : '<div class="memo">' + esc(docMemoText(d, me)) + '</div>') + picHtml(d, 'bottom')
      + (d.type === 'quote' ? '<p class="foot">견적 유효기간: 견적일로부터 30일</p>' : '')
      + '<p class="foot">도구박스 장부(dogubox.kr/ledger/)로 작성</p>' + picHtml(d, 'free') + (!E && /"free"/.test(d.pics || '') ? FREE_GUARD : '') + '</body></html>';
  }
  function placeSealsForCanvas(dd) { // 표 칸은 html2canvas가 잘라 내므로, 찍기 직전에 도장을 문서 위로 올려 넘친 부분까지 그린다.
    var body = dd.body;
    body.style.position = 'relative';
    body.style.overflow = 'visible';
    var origin = body.getBoundingClientRect();
    Array.prototype.forEach.call(dd.querySelectorAll('img.sealimg'), function (img) {
      var r = img.getBoundingClientRect();
      if (!(r.width > 0)) return;
      img.style.position = 'absolute';
      img.style.left = (r.left - origin.left) + 'px';
      img.style.top = (r.top - origin.top) + 'px';
      img.style.width = r.width + 'px';
      img.style.height = r.height + 'px';
      img.style.margin = '0';
      img.style.zIndex = '30';
      img.style.opacity = '1';
      var mk = img.parentNode && img.parentNode.querySelector && img.parentNode.querySelector('.inmark'); if (mk) mk.style.visibility = 'hidden'; // 그림 파일은 곱하기 섞기가 안 돼 (인) 글자가 도장 글자와 겹친다 (Grok QA #162-2)
      body.appendChild(img);
    });
  }
  function docCanvas(d) { return picsReady(d).then(function () { return docCanvas0(d); }); }
  function docCanvas0(d) { // 문서 HTML → 캔버스 (PDF·JPG·클립보드 공용). docHtml과 같은 날인·칸 순서를 그린다.
    return load('h2c').then(function () {
      return new Promise(function (res, rej) {
        var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.setAttribute('sandbox', 'allow-same-origin');
        f.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;background:#fff';
        document.body.appendChild(f);
        var done = false, fin = function (e, cv) { if (done) return; done = true; setTimeout(function () { f.remove(); }, 0); if (e) rej(e); else res(cv); };
        f.onload = function () {
          var dd = f.contentDocument, st = dd.createElement('style');
          st.textContent = 'html,body,.two,.pt,table,th,td,.ceo-td,.ceo-seal,.inseal{overflow:visible!important}body{padding:48px 46px;background:#fff;position:relative}.v{writing-mode:horizontal-tb!important;white-space:normal!important;width:14px;max-width:14px;letter-spacing:0!important;line-height:1.3;word-break:break-all;text-align:center;padding:4px 5px}';
          dd.head.appendChild(st);
          var go = function () {
            placeSealsForCanvas(dd);
            window.html2canvas(dd.body, {scale: 2, backgroundColor: '#ffffff', width: 794, windowWidth: 794, logging: false, useCORS: false}).then(function (cv) { fin(null, cv); }).catch(fin);
          };
          if (dd.fonts && dd.fonts.ready) dd.fonts.ready.then(go, go); else go();
        };
        f.srcdoc = docHtml(d);
        setTimeout(function () { fin(new Error('CANVAS_TIMEOUT')); }, 20000);
      });
    });
  }
  function cvToPdfBlob(d, cv) {
    var P = new window.jspdf.jsPDF({unit: 'mm', format: 'a4', compress: true}), pw = 210, ph = 297, pxPage = Math.floor(cv.width * ph / pw), y = 0, first = true;
    while (y < cv.height - 4) {
      var h = Math.min(pxPage, cv.height - y), part = document.createElement('canvas'); part.width = cv.width; part.height = h;
      part.getContext('2d').drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
      if (!first) P.addPage(); first = false;
      P.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, h * pw / cv.width);
      y += h;
    }
    P.setProperties({title: DOCT[d.type].nm + ' ' + d.no, creator: '도구박스 장부'});
    return P.output('blob');
  }
  function docPdf(d, cv) { // 견적서·거래명세서·발주서·입고 → A4 PDF 파일(Blob). 브라우저 안에서만 만듦
    return load('jspdf').then(function () { return (cv ? Promise.resolve(cv) : docCanvas(d)).then(function (c) { return cvToPdfBlob(d, c); }); });
  }
  function docJpg(d, cv) { return (cv ? Promise.resolve(cv) : docCanvas(d)).then(function (c) { return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('JPG_FAIL')); }, 'image/jpeg', 0.92); }); }); }
  function xmlEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function crc32Buf(data) {
    var t = crc32Buf.t; if (!t) { t = crc32Buf.t = new Uint32Array(256); for (var i = 0; i < 256; i++) { var c = i; for (var j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var k = 0; k < data.length; k++) crc = t[(crc ^ data[k]) & 255] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zipDosNow() {
    var d = new Date();
    return {time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()};
  }
  function zipStore(files, mime) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0, dos = zipDosNow();
    files.forEach(function (file) {
      var name = enc.encode(file.path), data = file.data, crc = crc32Buf(data), loc = new Uint8Array(30 + name.length + data.length), dv = new DataView(loc.buffer);
      loc[0] = 0x50; loc[1] = 0x4b; loc[2] = 3; loc[3] = 4; dv.setUint16(6, 20, true); dv.setUint16(8, 0, true); dv.setUint16(10, dos.time, true); dv.setUint16(12, dos.date, true); dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true); dv.setUint16(26, name.length, true);
      loc.set(name, 30); loc.set(data, 30 + name.length); parts.push(loc);
      var cen = new Uint8Array(46 + name.length), dv2 = new DataView(cen.buffer);
      cen[0] = 0x50; cen[1] = 0x4b; cen[2] = 1; cen[3] = 2; dv2.setUint16(6, 20, true); dv2.setUint16(8, 20, true); dv2.setUint16(10, 0, true); dv2.setUint16(12, dos.time, true); dv2.setUint16(14, dos.date, true); dv2.setUint32(16, crc, true); dv2.setUint32(20, data.length, true); dv2.setUint32(24, data.length, true); dv2.setUint16(28, name.length, true); dv2.setUint32(42, off, true);
      cen.set(name, 46); central.push(cen); off += loc.length;
    });
    var cenSize = central.reduce(function (s, x) { return s + x.length; }, 0), end = new Uint8Array(22), dv3 = new DataView(end.buffer);
    end[0] = 0x50; end[1] = 0x4b; end[2] = 5; end[3] = 6; dv3.setUint16(8, files.length, true); dv3.setUint16(10, files.length, true); dv3.setUint32(12, cenSize, true); dv3.setUint32(16, off, true);
    return new Blob(parts.concat(central, [end]), {type: mime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  // 엑셀·워드에 넣을 사진: 줄 사진(품명 칸)과 문서 사진(위·표 아래·맨 아래)을 JPEG로 바꿔 둔다 (2026-11-19)
  function picJpeg(url, maxPx) {
    return new Promise(function (res) {
      if (!url) return res(null);
      var im = new Image();
      im.onload = function () {
        try {
          var W = im.naturalWidth || im.width, H = im.naturalHeight || im.height; if (!W || !H) return res(null);
          var sc = Math.min(1, maxPx / Math.max(W, H)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(W * sc)); cv.height = Math.max(1, Math.round(H * sc));
          var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { if (!b) return res(null); b.arrayBuffer().then(function (ab) { res({bytes: new Uint8Array(ab), w: cv.width, h: cv.height}); }, function () { res(null); }); }, 'image/jpeg', 0.85);
        } catch (e) { res(null); }
      };
      im.onerror = function () { res(null); }; im.src = url;
    });
  }
  function docImgs(d) {
    var L = d._L || linesOf(d.id), A = picParse(d.pics);
    return picsReady(d).then(function () {
      return Promise.all([
        Promise.all(L.map(function (l) { return /^[gi]:[\w-]{4,80}$/.test(l.pic || '') && PIC[l.pic] ? picJpeg(PIC[l.pic], 900) : null; })),
        Promise.all(A.map(function (x) { return PIC[x.r] ? picJpeg(PIC[x.r], 1600).then(function (im) { return im ? {im: im, pos: x.pos === 'free' ? 'after' : x.pos, w: x.w, c: x.c} : null; }) : null; }))
      ]);
    }).then(function (r) { return {line: r[0], doc: r[1].filter(Boolean)}; }, function () { return {line: [], doc: []}; });
  }
  function docDocx(d) { return docImgs(d).then(function (I) { return docDocx0(d, I); }); }
  function docXlsx(d) { return docImgs(d).then(function (I) { return docXlsx0(d, I); }); }
  function docDocx0(d, I) {
    var B = docBundle(d), T = B.T, me = B.me, plan = B.plan, L = B.L, xc = B.xc, widths = B.widths;
    I = I || {line: [], doc: []}; var media = [];
    function inlineImg(im, cx, cy) { // 글자 줄 안에 들어가는 그림
      media.push(im); var n = media.length;
      return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + (100 + n) + '" name="사진 ' + n + '"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + (100 + n) + '" name="img' + n + '.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg' + n + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    }
    function fitEmu(im, maxW, maxH) { var cx = maxW, cy = Math.round(maxW * im.h / im.w); if (cy > maxH) { cy = maxH; cx = Math.round(maxH * im.w / im.h); } return [cx, cy]; }
    function docPicParas(pos) {
      return I.doc.filter(function (x) { return x.pos === pos; }).map(function (x) {
        var e = fitEmu(x.im, Math.round(DOC_W * 635 * x.w / 100), 8229600);
        return '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="40"/></w:pPr>' + inlineImg(x.im, e[0], e[1]) + '</w:p>' + (x.c ? '<w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + runsOf(x.c, {sz: 18, color: '555555'}) + '</w:p>' : '');
      }).join('');
    }
    var sealUrl = sealSafeDataUrl(sealDataUrl), sealBytes = null, wantSeal = false;
    if (sealUrl && sealWant()) {
      var sm = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(sealUrl);
      if (sm && typeof atob === 'function') {
        var bin = atob(sm[1]); sealBytes = new Uint8Array(bin.length);
        for (var si = 0; si < bin.length; si++) sealBytes[si] = bin.charCodeAt(si) & 255;
        wantSeal = sealBytes.length > 8;
      }
    }
    var emu = 438150;
    function wRPr(o) {
      o = o || {};
      var s = '<w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/>';
      if (o.bold) s += '<w:b/>';
      if (o.sz) s += '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>';
      if (o.color) s += '<w:color w:val="' + o.color + '"/>';
      return '<w:rPr>' + s + '</w:rPr>';
    }
    function runsOf(text, o) {
      o = o || {};
      var parts = String(text == null ? '' : text).split('\n'), out = '';
      parts.forEach(function (ln, i) {
        if (i) out += '<w:r>' + wRPr(o) + '<w:br/></w:r>';
        out += '<w:r>' + wRPr(o) + '<w:t xml:space="preserve">' + xmlEsc(ln) + '</w:t></w:r>';
      });
      return out || ('<w:r>' + wRPr(o) + '<w:t></w:t></w:r>');
    }
    function sealRun() {
      var pic = '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="seal.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdSeal"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + emu + '" cy="' + emu + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>';
      return '<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251658240" behindDoc="0" locked="0" layoutInCell="0" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="character"><wp:posOffset>-400000</wp:posOffset></wp:positionH><wp:positionV relativeFrom="line"><wp:posOffset>-160000</wp:posOffset></wp:positionV><wp:extent cx="' + emu + '" cy="' + emu + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="1" name="seal"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' + pic + '</wp:anchor></w:drawing></w:r>';
    }
    function wCell(o) {
      o = o || {};
      var pr = '<w:tcW w:w="' + o.w + '" w:type="dxa"/>';
      if (o.span) pr += '<w:gridSpan w:val="' + o.span + '"/>';
      if (o.vMerge) pr += '<w:vMerge' + (o.vMerge === 'restart' ? ' w:val="restart"' : '') + '/>';
      if (o.fill) pr += '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>';
      if (o.valign) pr += '<w:vAlign w:val="' + o.valign + '"/>';
      if (o.dir) pr += '<w:textDirection w:val="' + o.dir + '"/>';
      if (o.nowrap) pr += '<w:noWrap/>';
      var pPr = '';
      if (o.align || o.nowrap) pPr = '<w:pPr>' + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '') + (o.nowrap ? '<w:wordWrap w:val="off"/>' : '') + '</w:pPr>';
      return '<w:tc><w:tcPr>' + pr + '</w:tcPr><w:p>' + pPr + (o.runs || runsOf(o.t || '', o)) + '</w:p></w:tc>';
    }
    function wRow(cells, opt) {
      opt = opt || {};
      var tr = opt.h ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>';
      return '<w:tr>' + tr + cells.join('') + '</w:tr>';
    }
    function tblOpen(cols, opt) {
      opt = opt || {};
      var bw = opt.thick ? '12' : '4';
      var borders = opt.none
        ? '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
        : '<w:tblBorders><w:top w:val="single" w:sz="' + bw + '" w:color="222222"/><w:left w:val="single" w:sz="' + bw + '" w:color="222222"/><w:bottom w:val="single" w:sz="' + bw + '" w:color="222222"/><w:right w:val="single" w:sz="' + bw + '" w:color="222222"/><w:insideH w:val="single" w:sz="4" w:color="222222"/><w:insideV w:val="single" w:sz="4" w:color="222222"/></w:tblBorders>';
      var tw = cols.reduce(function (s, w) { return s + w; }, 0);
      var g = cols.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('');
      return '<w:tbl><w:tblPr><w:tblW w:w="' + tw + '" w:type="dxa"/><w:tblLayout w:type="fixed"/>' + borders
        + '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="50" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="50" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + g + '</w:tblGrid>';
    }
    function partyTbl(p) {
      var o = p.o || {};
      var cols = [400, 860, 1500, 520, 1986]; // 5266
      var spanW = cols[2] + cols[3] + cols[4];
      var ceoRuns = runsOf(o.ceo || '', {});
      if (p.seal && sealWant() && sealUrl) ceoRuns += runsOf('(인)', {color: '555555'});
      if (p.seal && wantSeal) ceoRuns += sealRun();
      var vOpt = {w: cols[0], fill: 'F1F3F6', bold: true, align: 'center', valign: 'center', dir: 'tbRl', sz: 18};
      function vCell(mode) { return wCell(Object.assign({vMerge: mode, t: mode === 'restart' ? p.t : ''}, vOpt)); }
      return tblOpen(cols) + wRow([
        vCell('restart'), wCell({t: '등록번호', w: cols[1], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({t: o.brn || '', w: spanW, span: 3, sz: 20})
      ]) + wRow([
        vCell('cont'), wCell({t: '상호', w: cols[1], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({t: o.name || '', w: cols[2], sz: 20}),
        wCell({t: '대표', w: cols[3], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({w: cols[4], runs: ceoRuns, valign: 'center'})
      ]) + wRow([
        vCell('cont'), wCell({t: '주소', w: cols[1], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({t: o.addr || '', w: spanW, span: 3, sz: 20})
      ]) + wRow([
        vCell('cont'), wCell({t: '업태', w: cols[1], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({t: o.biz || '', w: cols[2], sz: 20}),
        wCell({t: '종목', w: cols[3], fill: 'F1F3F6', bold: true, align: 'center', sz: 18}), wCell({t: o.item || '', w: cols[4], sz: 20})
      ]) + '</w:tbl>';
    }
    var half = DOC_W / 2;
    var outer = tblOpen([half, half], {none: true}) + '<w:tr>'
      + '<w:tc><w:tcPr><w:tcW w:w="' + half + '" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' + partyTbl(B.left) + '<w:p/></w:tc>'
      + '<w:tc><w:tcPr><w:tcW w:w="' + half + '" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' + partyTbl(B.right) + '<w:p/></w:tc>'
      + '</w:tr></w:tbl>';
    var hdr = plan.map(function (c, i) {
      var numH = c.key === 'qty' || c.key === 'price' || c.key === 'sup' || c.key === 'tax';
      return wCell({t: c.label, w: widths[i], fill: 'F1F3F6', bold: true, align: 'center', sz: 16, nowrap: numH});
    });
    function lineCells(l, idx, empty) {
      var xv = empty ? [] : lineXvals(l, xc.length);
      return plan.map(function (c, i) {
        var numC = c.key === 'qty' || c.key === 'price' || c.key === 'sup' || c.key === 'tax';
        var base = {w: widths[i], sz: numC ? 18 : 18, align: numC || c.key === 'no' ? (c.key === 'no' ? 'center' : 'right') : null, nowrap: !!numC};
        if (empty) return wCell(Object.assign(base, {t: ''}));
        if (c.key === 'no') return wCell(Object.assign(base, {t: String(idx + 1), align: 'center'}));
        if (c.key === 'name') { var lim = I.line[idx]; if (!lim) return wCell(Object.assign(base, {t: l.name || ''})); var e = fitEmu(lim, Math.max(200000, (widths[i] - 120) * 635), 914400); return wCell(Object.assign(base, {runs: runsOf(l.name || '', {sz: 18}) + '<w:r><w:br/></w:r>' + inlineImg(lim, e[0], e[1])})); }
        if (c.key === 'spec') return wCell(Object.assign(base, {t: l.spec || ''}));
        if (c.key === 'note') return wCell(Object.assign(base, {t: l.note || ''}));
        if (c.kind === 'x') return wCell(Object.assign(base, {t: xv[+c.key.slice(1)] || ''}));
        if (numC) {
          var raw = c.key === 'qty' ? l.qty : c.key === 'price' ? l.price : c.key === 'sup' ? l.sup : l.tax;
          return wCell(Object.assign(base, {t: won(raw), align: 'right', nowrap: true}));
        }
        return wCell(base);
      });
    }
    var itemRows = L.map(function (l, i) { return wRow(lineCells(l, i, false)); }).join('');
    for (var fi = L.length; fi < 12; fi++) itemRows += wRow(lineCells(null, fi, true));
    var supAt = 0; plan.forEach(function (c, i) { if (c.key === 'sup') supAt = i; });
    var sumW = 0; for (var sw = 0; sw < supAt; sw++) sumW += widths[sw];
    var sumCells = [wCell({t: '합 계 (부가세 ' + (ENC.docs.vat[d.vat] || '') + ')', w: sumW, span: supAt, bold: true, align: 'center', fill: 'FAFAFA', sz: 18})];
    for (var ti = supAt; ti < plan.length; ti++) {
      var key = plan[ti].key, money = key === 'sup' || key === 'tax';
      sumCells.push(wCell({t: key === 'sup' ? won(d.sup) : key === 'tax' ? won(d.tax) : '', w: widths[ti], bold: true, align: money ? 'right' : 'center', fill: 'FAFAFA', sz: 18, nowrap: money}));
    }
    var totRow = d.type === 'rfq' && !num(d.total) ? '' : wRow([wCell({t: '합계금액 (공급가액 + 세액)', w: sumW, span: supAt, bold: true, align: 'center', fill: 'F7F5F0', sz: 18}), wCell({t: won(d.total), w: DOC_W - sumW, span: plan.length - supAt, bold: true, align: 'right', fill: 'F7F5F0', sz: 20, nowrap: true})]);
    var who = '';
    if (d.rname || d.rtel) who += '받는분: ' + [d.rname, fTel(d.rtel)].filter(Boolean).join(' · ');
    if (d.wname || d.wtel) who += (who ? '    ' : '') + '작성: ' + [d.wname, fTel(d.wtel)].filter(Boolean).join(' · ');
    var meta = docNoLabel(d.type) + ' ' + (d.no || '') + '    ' + docDateLabel(d.type) + ' ' + String(d.date || '').replace(/-/g, '.');
    var sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="340" w:footer="340" w:gutter="0"/></w:sectPr>';
    var body = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'
      + '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="80"/></w:pPr><w:r>' + wRPr({bold: true, sz: 44}) + '<w:t>' + xmlEsc((d.ret === 'y' ? '반 품 ' : '') + T.title) + '</w:t></w:r></w:p>'
      + (d.sub ? '<w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + runsOf(d.sub, {bold: true, sz: 22}) + '</w:p>' : '')
      + '<w:p>' + runsOf(meta, {sz: 20}) + '</w:p>'
      + (d.title ? '<w:p>' + runsOf('제목: ' + d.title, {bold: true, sz: 22}) + '</w:p>' : '')
      + (who ? '<w:p>' + runsOf(who, {sz: 20}) + '</w:p>' : '')
      + outer + docPicParas('top')
      + '<w:p><w:pPr><w:spacing w:before="120" w:after="80"/></w:pPr></w:p>'
      + tblOpen([DOC_W], {thick: true}) + wRow([wCell({t: docSumText(d, T), w: DOC_W, bold: true, fill: 'F7F5F0', sz: 21})]) + '</w:tbl>'
      + '<w:p><w:pPr><w:spacing w:before="80" w:after="40"/></w:pPr></w:p>'
      + tblOpen(widths) + wRow(hdr, {h: true}) + itemRows + wRow(sumCells) + totRow + '</w:tbl>'
      + (B.xrows.length ? '<w:p>' + runsOf(B.xrows.map(function (p) { return p[0] + ': ' + p[1]; }).join('\n'), {sz: 20}) + '</w:p>' : '')
      + docPicParas('after')
      + (docMemoText(d, me) ? tblOpen([DOC_W]) + wRow([wCell({t: docMemoText(d, me), w: DOC_W, sz: 20})]) + '</w:tbl>' : '')
      + docPicParas('bottom')
      + (d.type === 'quote' ? '<w:p>' + runsOf('견적 유효기간: 견적일로부터 30일', {sz: 18, color: '555555'}) + '</w:p>' : '')
      + '<w:p>' + runsOf('도구박스 장부(dogubox.kr/ledger/)로 작성', {sz: 18, color: '555555'}) + '</w:p>'
      + sect + '</w:body></w:document>';
    var enc = new TextEncoder();
    var types = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + (wantSeal ? '<Default Extension="png" ContentType="image/png"/>' : '') + (media.length ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : '')
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
    var files = [
      {path: '[Content_Types].xml', data: enc.encode(types)},
      {path: '_rels/.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')},
      {path: 'word/document.xml', data: enc.encode(body)}
    ];
    if (wantSeal || media.length) {
      var IMGT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
      files.push({path: 'word/_rels/document.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + (wantSeal ? '<Relationship Id="rIdSeal" Type="' + IMGT + '" Target="media/seal.png"/>' : '') + media.map(function (m, i) { return '<Relationship Id="rIdImg' + (i + 1) + '" Type="' + IMGT + '" Target="media/img' + (i + 1) + '.jpg"/>'; }).join('') + '</Relationships>')});
      if (wantSeal) files.push({path: 'word/media/seal.png', data: sealBytes});
      media.forEach(function (m, i) { files.push({path: 'word/media/img' + (i + 1) + '.jpg', data: m.bytes}); });
    }
    return Promise.resolve(zipStore(files));
  }
  function docXlsx0(d, I) {
    var B = docBundle(d), T = B.T, me = B.me, plan = B.plan, L = B.L, xc = B.xc;
    var nItem = plan.length;
    var halfW = [4, 8, 8, 8, 8, 8, 8, 8, 8, 14];
    var widths = halfW.concat(halfW), n = widths.length, half = halfW.length;
    I = I || {line: [], doc: []}; var anchors = []; // 그림: {im, col, row, cx, cy}(EMU)
    function colPx(c) { return Math.floor(widths[c] * 7 + 5); }
    function spanPx(a, b) { var t = 0; for (var c = a; c <= b; c++) t += colPx(c); return t; }
    function docPicRows(pos) { // 문서 사진 한 장 = 한 줄(높이를 사진에 맞춤) + 설명 줄
      I.doc.filter(function (x) { return x.pos === pos; }).forEach(function (x) {
        var wpx = Math.round(spanPx(0, n - 1) * x.w / 100), hpx = Math.round(wpx * x.im.h / x.im.w);
        if (hpx > 540) { wpx = Math.round(wpx * 540 / hpx); hpx = 540; }
        var left = Math.max(0, Math.round((spanPx(0, n - 1) - wpx) / 2));
        merge(r, 0, r, n - 1); heights[r] = Math.ceil(hpx * 0.75) + 6; ensure(r);
        anchors.push({im: x.im, col: 0, off: left * 9525, row: r, rowOff: 3 * 9525, cx: wpx * 9525, cy: hpx * 9525}); r++;
        if (x.c) { put(r, 0, x.c, 10); merge(r, 0, r, n - 1); heights[r] = 16; r++; }
      });
    }
    function itemNeed(c) {
      if (c.key === 'no') return 5;
      if (c.key === 'name') return 16;
      if (c.key === 'spec') return 12;
      if (c.kind === 'x') return 10;
      if (c.key === 'qty') return 8;
      if (c.key === 'note') return 12;
      if (c.key === 'price' || c.key === 'sup' || c.key === 'tax') return 18;
      return 10;
    }
    function packSpans(needs) {
      var m = widths.length, cnt = needs.length, spans = [], at = 0;
      for (var k = 0; k < cnt; k++) {
        var start = at, acc = 0, remain = cnt - k - 1;
        if (k === cnt - 1) { spans.push([start, m - 1]); break; }
        while (at < m - remain) {
          acc += widths[at];
          at++;
          if (acc >= needs[k]) break;
        }
        if (at === start) at++;
        spans.push([start, at - 1]);
      }
      return spans;
    }
    var spans = packSpans(plan.map(itemNeed));
    var grid = [], merges = [], heights = {};
    function ensure(r) { while (grid.length <= r) grid.push([]); return grid[r]; }
    function put(r, c, v, s, num) { ensure(r)[c] = {v: v == null ? '' : v, s: s, num: !!num}; }
    function fill(r1, c1, r2, c2, s) {
      for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) { var row = ensure(r); if (!row[c]) row[c] = {v: '', s: s, num: false}; }
    }
    function merge(r1, c1, r2, c2) { if (r1 !== r2 || c1 !== c2) merges.push([r1, c1, r2, c2]); }
    function putSpan(row, span, v, s, num) {
      put(row, span[0], v, s, num);
      if (span[1] > span[0]) { merge(row, span[0], row, span[1]); fill(row, span[0], row, span[1], s); }
    }
    var r = 0;
    put(r, 0, (d.ret === 'y' ? '반 품 ' : '') + T.title, 1); merge(r, 0, r, n - 1); fill(r, 0, r, n - 1, 1); heights[r] = 32; r++;
    if (d.sub) { put(r, 0, d.sub, 2); merge(r, 0, r, n - 1); fill(r, 0, r, n - 1, 2); heights[r] = 20; r++; }
    put(r, 0, docNoLabel(d.type) + ': ' + (d.no || ''), 3);
    var dateAt = Math.max(1, n - 3);
    put(r, dateAt, docDateLabel(d.type) + ': ' + String(d.date || '').replace(/-/g, '.'), 3);
    merge(r, dateAt, r, n - 1); heights[r] = 18; r++;
    if (d.title) { put(r, 0, '제목: ' + d.title, 3); merge(r, 0, r, n - 1); heights[r] = 18; r++; }
    if (d.rname || d.rtel || d.wname || d.wtel) {
      if (d.rname || d.rtel) put(r, 0, '받는분: ' + [d.rname, d.rtel].filter(Boolean).join(' · '), 3);
      if (d.wname || d.wtel) { put(r, half, '작성: ' + [d.wname, d.wtel].filter(Boolean).join(' · '), 3); if (half < n - 1) merge(r, half, r, n - 1); }
      heights[r] = 18; r++;
    }
    var pr = r;
    function party(base, p) {
      var o = p.o || {};
      var ceo = (o.ceo || '') + (p.seal && sealWant() && sealSafeDataUrl(sealDataUrl) ? ' (인)' : '');
      var last = base + half - 1;
      put(pr, base, p.t, 13);
      put(pr, base + 1, '등록번호', 9); put(pr, base + 2, o.brn || '', 12); merge(pr, base + 2, pr, last);
      put(pr + 1, base + 1, '상호', 9); put(pr + 1, base + 2, o.name || '', 12); merge(pr + 1, base + 2, pr + 1, base + 6);
      put(pr + 1, base + 7, '대표', 9); put(pr + 1, base + 8, ceo, 12); merge(pr + 1, base + 8, pr + 1, last);
      put(pr + 2, base + 1, '주소', 9); put(pr + 2, base + 2, o.addr || '', 12); merge(pr + 2, base + 2, pr + 2, last);
      put(pr + 3, base + 1, '업태', 9); put(pr + 3, base + 2, o.biz || '', 12); merge(pr + 3, base + 2, pr + 3, base + 5);
      put(pr + 3, base + 6, '종목', 9); put(pr + 3, base + 7, o.item || '', 12); merge(pr + 3, base + 7, pr + 3, last);
      merge(pr, base, pr + 3, base);
      fill(pr, base, pr + 3, last, 12);
    }
    party(0, B.left); party(half, B.right);
    heights[pr] = 20; heights[pr + 1] = 36; heights[pr + 2] = 22; heights[pr + 3] = 20;
    r = pr + 4;
    docPicRows('top');
    r++;
    put(r, 0, docSumText(d, T), 8); merge(r, 0, r, n - 1); fill(r, 0, r, n - 1, 8); heights[r] = 36; r++;
    plan.forEach(function (c, i) { putSpan(r, spans[i], c.label, 4); });
    heights[r] = 22; r++;
    function isMoneyKey(k) { return k === 'qty' || k === 'price' || k === 'sup' || k === 'tax'; }
    var showN = Math.max(L.length, 12);
    for (var li = 0; li < showN; li++) {
      if (li < L.length) {
        var l = L[li], xv = lineXvals(l, xc.length);
        plan.forEach(function (c, i) {
          if (isMoneyKey(c.key)) {
            var raw = c.key === 'qty' ? l.qty : c.key === 'price' ? l.price : c.key === 'sup' ? l.sup : l.tax;
            putSpan(r, spans[i], Math.round(num(raw)), 6, true);
          } else if (c.key === 'no') putSpan(r, spans[i], String(li + 1), 11);
          else if (c.key === 'name') {
            putSpan(r, spans[i], l.name || '', 5);
            var lim = I.line[li];
            if (lim) { var mw = spanPx(spans[i][0], spans[i][1]) - 8, ih = Math.min(120, clampH(l.pich) || 64), iw = Math.round(ih * lim.w / lim.h); if (iw > mw * 0.5) { iw = Math.round(mw * 0.5); ih = Math.round(iw * lim.h / lim.w); } var ac = spans[i][0], ao = mw - iw + 4; while (ac < spans[i][1] && ao >= colPx(ac)) { ao -= colPx(ac); ac++; } /* 오프셋이 칸 폭을 넘지 않게 칸을 옮긴다 (Grok 3차) */ anchors.push({im: lim, col: ac, off: ao * 9525, row: r, rowOff: 3 * 9525, cx: iw * 9525, cy: ih * 9525}); heights[r] = Math.max(heights[r] || 0, Math.ceil(ih * 0.75) + 6); }
          }
          else if (c.key === 'spec') putSpan(r, spans[i], l.spec || '', 5);
          else if (c.key === 'note') putSpan(r, spans[i], l.note || '', 5);
          else if (c.kind === 'x') putSpan(r, spans[i], xv[+c.key.slice(1)] || '', 5);
          else putSpan(r, spans[i], '', 5);
        });
      } else plan.forEach(function (c, i) { putSpan(r, spans[i], '', 5); });
      heights[r] = Math.max(18, heights[r] || 0); r++;
    }
    var supAt = 0; plan.forEach(function (c, i) { if (c.key === 'sup') supAt = i; });
    var labelEnd = spans[supAt][0] - 1;
    put(r, 0, '합 계 (부가세 ' + (ENC.docs.vat[d.vat] || '') + ')', 4);
    if (labelEnd > 0) merge(r, 0, r, labelEnd);
    fill(r, 0, r, Math.max(0, labelEnd), 4);
    putSpan(r, spans[supAt], Math.round(num(d.sup)), 7, true);
    putSpan(r, spans[supAt + 1], Math.round(num(d.tax)), 7, true);
    for (var ti = supAt + 2; ti < nItem; ti++) putSpan(r, spans[ti], '', 5);
    heights[r] = 22; r++;
    if (!(d.type === 'rfq' && !num(d.total))) { // 부가세 포함 합계 줄 (Grok QA #162-4)
      put(r, 0, '합계금액 (공급가액 + 세액)', 4); if (labelEnd > 0) merge(r, 0, r, labelEnd); fill(r, 0, r, Math.max(0, labelEnd), 4);
      putSpan(r, [spans[supAt][0], spans[nItem - 1][1]], Math.round(num(d.total)), 7, true);
      heights[r] = 22; r++;
    }
    B.xrows.forEach(function (p) { put(r, 0, p[0] + ': ' + p[1], 3); merge(r, 0, r, n - 1); heights[r] = 18; r++; });
    docPicRows('after');
    var memo = docMemoText(d, me);
    if (memo) { put(r, 0, memo, 5); merge(r, 0, r, n - 1); fill(r, 0, r, n - 1, 5); heights[r] = 40; r++; }
    docPicRows('bottom');
    if (d.type === 'quote') { put(r, 0, '견적 유효기간: 견적일로부터 30일', 10); heights[r] = 16; r++; }
    put(r, 0, '도구박스 장부(dogubox.kr/ledger/)로 작성', 10); heights[r] = 16;
    function xEsc(s) { return xmlEsc(String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')); }
    var maxR = grid.length, maxC = n;
    var sheetRows = '';
    for (var rr = 0; rr < grid.length; rr++) {
      var cells = '', row = grid[rr] || [];
      for (var cc = 0; cc < row.length; cc++) {
        var cell = row[cc]; if (!cell) continue;
        var ref = colL(cc + 1) + (rr + 1);
        if (cell.num && cell.v !== '' && cell.v != null) cells += '<c r="' + ref + '" s="' + cell.s + '"><v>' + Number(cell.v) + '</v></c>';
        else cells += '<c r="' + ref + '" s="' + cell.s + '" t="inlineStr"><is><t xml:space="preserve">' + xEsc(cell.v) + '</t></is></c>';
      }
      var ht = heights[rr] ? ' ht="' + heights[rr] + '" customHeight="1"' : '';
      sheetRows += '<row r="' + (rr + 1) + '"' + ht + '>' + cells + '</row>';
    }
    var colXml = widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('');
    var mergeXml = merges.map(function (m) { return '<mergeCell ref="' + colL(m[1] + 1) + (m[0] + 1) + ':' + colL(m[3] + 1) + (m[2] + 1) + '"/>'; }).join('');
    var dim = 'A1:' + colL(maxC) + maxR;
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="' + dim + '"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>'
      + '<cols>' + colXml + '</cols><sheetData>' + sheetRows + '</sheetData>'
      + (merges.length ? '<mergeCells count="' + merges.length + '">' + mergeXml + '</mergeCells>' : '')
      + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' + (anchors.length ? '<drawing r:id="rIdDr1"/>' : '') + '</worksheet>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="5"><font><sz val="11"/><name val="맑은 고딕"/><family val="2"/></font><font><b/><sz val="20"/><name val="맑은 고딕"/><family val="2"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/><family val="2"/></font><font><b/><sz val="13"/><name val="맑은 고딕"/><family val="2"/></font><font><sz val="9"/><color rgb="FF666666"/><name val="맑은 고딕"/><family val="2"/></font></fonts>'
      + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F3F6"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF7F5F0"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF333333"/></left><right style="thin"><color rgb="FF333333"/></right><top style="thin"><color rgb="FF333333"/></top><bottom style="thin"><color rgb="FF333333"/></bottom><diagonal/></border><border><left style="medium"><color rgb="FF111111"/></left><right style="medium"><color rgb="FF111111"/></right><top style="medium"><color rgb="FF111111"/></top><bottom style="medium"><color rgb="FF111111"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
      + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>'
      + '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
      + '<xf numFmtId="3" fontId="2" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
      + '<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
      + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
      + '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
      + '</cellXfs></styleSheet>';
    var sheetName = String(T.nm || '문서').replace(/[\\/*?:\[\]]/g, ' ').slice(0, 31) || '문서';
    var enc = new TextEncoder();
    var files = [
      {path: '[Content_Types].xml', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + (anchors.length ? '<Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '') + '</Types>')},
      {path: '_rels/.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
      {path: 'xl/workbook.xml', data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(sheetName) + '" sheetId="1" r:id="rId1"/></sheets></workbook>')},
      {path: 'xl/_rels/workbook.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')},
      {path: 'xl/worksheets/sheet1.xml', data: enc.encode(sheet)},
      {path: 'xl/styles.xml', data: enc.encode(styles)}
    ];
    if (anchors.length) {
      var RNS = 'http://schemas.openxmlformats.org/package/2006/relationships', RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
      var dx = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' + RT.slice(0, -1) + '">'
        + anchors.map(function (an, i) {
          return '<xdr:oneCellAnchor><xdr:from><xdr:col>' + an.col + '</xdr:col><xdr:colOff>' + Math.max(0, Math.round(an.off)) + '</xdr:colOff><xdr:row>' + an.row + '</xdr:row><xdr:rowOff>' + an.rowOff + '</xdr:rowOff></xdr:from><xdr:ext cx="' + an.cx + '" cy="' + an.cy + '"/>'
            + '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 2) + '" name="사진 ' + (i + 1) + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdP' + (i + 1) + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + an.cx + '" cy="' + an.cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
        }).join('') + '</xdr:wsDr>';
      files.push({path: 'xl/worksheets/_rels/sheet1.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="' + RNS + '"><Relationship Id="rIdDr1" Type="' + RT + 'drawing" Target="../drawings/drawing1.xml"/></Relationships>')});
      files.push({path: 'xl/drawings/drawing1.xml', data: enc.encode(dx)});
      files.push({path: 'xl/drawings/_rels/drawing1.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="' + RNS + '">' + anchors.map(function (an, i) { return '<Relationship Id="rIdP' + (i + 1) + '" Type="' + RT + 'image" Target="../media/p' + (i + 1) + '.jpg"/>'; }).join('') + '</Relationships>')});
      anchors.forEach(function (an, i) { files.push({path: 'xl/media/p' + (i + 1) + '.jpg', data: an.im.bytes}); });
    }
    return Promise.resolve(zipStore(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
  }
  function docDownload(kind, d) {
    var ext = {jpg: 'jpg', pdf: 'pdf', xlsx: 'xlsx', docx: 'docx'}[kind], name = docFileName(d) + '.' + ext;
    var run = function () {
      var p = kind === 'jpg' ? docJpg(d) : kind === 'pdf' ? docPdf(d) : kind === 'xlsx' ? docXlsx(d) : docDocx(d);
      return p.then(function (b) { saveBlob(b, name); toast(name + ' 파일을 내려받았습니다.'); }, function () { toast('파일을 만들지 못했습니다. 잠시 뒤 다시 시도하거나 인쇄를 이용해 주세요.', true); });
    };
    return (kind === 'xlsx' ? run() : ensureSealThen(run));
  }
  function docFilesModal(d) {
    if (!d || !docExportable(d.type)) { ensureSealThen(function () { printDoc(d); }); return; }
    ensureSealThen(function () {
    function fb(k, t, sub) { return '<button type="button" class="lg-btn lg-fbig" data-dl="' + k + '">' + (k === 'print' ? ico('print') : '') + '<b>' + t + '</b><small>' + sub + '</small></button>'; }
    openModal(dlgHead('파일 받기 · ' + esc(DOCT[d.type].nm) + ' <span class="lg-no">' + esc(d.no) + '</span>') + '<div class="lg-filegrid">'
      + fb('print', '인쇄', '종이로 바로 출력') + fb('pdf', 'PDF', '보내기 좋은 파일 · 그림으로 저장돼 글자 검색은 안 됨') + fb('jpg', '사진(JPG)', '문자·카톡으로 보내기') + fb('xlsx', '엑셀', '숫자를 고치거나 다시 계산') + fb('docx', '워드', '글을 고쳐 쓰기')
      + '</div><div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button></div>', false);
    $$('[data-dl]', $('#lg-dlg')).forEach(function (btn) { btn.onclick = function () { var k = btn.getAttribute('data-dl'); if (k === 'print') { docView(d.id); printDoc(d); return; } docDownload(k, d); }; });
    });
  }
  function saveBlob(blob, name) { var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  function openOut(url) { var a = document.createElement('a'); a.href = url; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, MOBILE = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function canShareFile(fl) { try { return !!(navigator.share && navigator.canShare && navigator.canShare({files: [fl || new File(['x'], 'a.pdf', {type: 'application/pdf'})]})); } catch (e) { return false; } }
  function sendDoc(d) { // 보내기 창: 받는 사람·제목·본문을 고치고 문서를 미리 본 뒤 Gmail·메일 앱·문자·복사 중 고름. 서버로 보내지 않음
    if (!d || !docSendable(d.type)) return;
    ensureSealThen(function () { picsReady(d).then(function () { sendDocOpen(d); }); });
  }
  function sendDocOpen(d) {
    var pt = byId('partners', d.pid) || {}, msg = docMessage(d), T = DOCT[d.type], tel = String(pt.tel || '').replace(/[^\d+]/g, '');
    openModal(dlgHead(T.nm + ' 보내기', esc((pt.name || d.pname || '') + ' · ' + d.no + ' · 합계 ' + won(d.total) + '원')) + '<form class="lg-form" id="lg-send" novalidate>'
      + '<label class="wide"><span>받는 사람 이메일</span><input name="to" type="email" inputmode="email" autocomplete="email" maxlength="80" value="' + esc(pt.email || '') + '" placeholder="name@company.com"' + (pt.email ? '' : ' autofocus') + '></label>'
      + (pt.id ? '<label class="wide lg-chk sm" id="lg-send-keep"' + (pt.email ? ' hidden' : '') + '><input type="checkbox" name="keep" checked> 이 이메일을 거래처 "' + esc(pt.name || '') + '"에 저장</label>' : '')
      + fld('su', '제목', msg.subject, 'maxlength="120"', 'wide')
      + '<label class="wide"><span>본문 (고칠 수 있음)</span><textarea name="body" rows="6" maxlength="3000">' + esc(msg.body) + '</textarea></label>'
      + '<div class="wide lg-sendpv-h"><span>문서 미리보기 · 파일 <b id="lg-pdfname">' + esc(docFileName(d)) + '</b></span>' + zoomBar() + '<span class="lg-sendfiles">파일 받기: <button type="button" class="lg-link sm" data-send="jpg">사진</button><button type="button" class="lg-link sm" data-send="pdf">PDF</button><button type="button" class="lg-link sm" data-send="xlsx">엑셀</button><button type="button" class="lg-link sm" data-send="docx">워드</button></span></div>'
      + (d.st !== 'void' ? '<p class="wide lg-mute lg-sendpv-tip">점선 칸을 눌러 바로 고치면 장부에도 저장됩니다 · 번호 칸(::)을 끌어 순서 · 그림은 Ctrl+V</p>' : '') + '<div class="lg-sendpv" id="lg-sendpv"><div class="lg-sendpv-in" id="lg-sendpv-in"><iframe title="문서 미리보기 (눌러서 고치기)"' + (d.st === 'void' ? ' sandbox="" tabindex="-1"' : ' sandbox="allow-same-origin allow-modals" class="ed"') + '></iframe></div></div>'
      + '<p class="lg-err wide" hidden></p>'
      + '<p class="lg-mute wide" id="lg-send-how">' + (MOBILE ? '"PDF 첨부해서 보내기"를 누르고 Gmail(또는 메일·카카오톡)을 고르면 PDF가 붙은 채로 열립니다.' : '"Gmail로 보내기"를 누르면 PDF 파일을 내려받고 Gmail 작성 창이 열립니다. 화면 아래·오른쪽 위에 뜬 PDF 파일을 Gmail 창에 끌어다 놓거나 클립(첨부) 단추로 붙인 뒤 보내기를 누르세요.') + ' 도구박스는 문서를 대신 보내거나 보관하지 않습니다.</p>'
      + '<div class="lg-fa lg-sendbtns"><button type="button" class="lg-btn" data-act="close">닫기</button>'
      + '<span class="lg-copyrow"><button type="button" class="lg-btn" data-send="copy">내용 복사</button><button type="button" class="lg-link sm" data-send="copytxt">글자만 복사</button></span>'
      + (tel ? '<button type="button" class="lg-btn" data-send="sms">문자로</button>' : '')
      + (MOBILE ? (canShareFile() ? '<button type="button" class="lg-btn" data-send="mailto">메일 앱(본문만)</button><button type="button" class="lg-btn pri" data-send="share">PDF 첨부해서 보내기 (Gmail 등)</button>' : '<button type="button" class="lg-btn pri" data-send="mailto">메일 앱으로 보내기 (Gmail 등)</button>') // 휴대폰: 파일 공유로 Gmail 앱에 PDF 첨부
        : (canShareFile() ? '<button type="button" class="lg-btn" data-send="share">다른 앱으로(PDF)</button>' : '') + '<button type="button" class="lg-btn" data-send="mailto">메일 앱으로</button><button type="button" class="lg-btn pri" data-send="gmail">Gmail로 보내기 (PDF 받기)</button>') + '</div></form>', true);
    var canvasP = null, pdfP = null, pdfFile = null, pdfName = docPdfName(d), clipPack = null;
    function getDocCanvas() {
      if (!canvasP) canvasP = docCanvas(d).catch(function (e) { canvasP = null; throw e; });
      return canvasP;
    }
    function getPdf() {
      if (!pdfP) pdfP = getDocCanvas().then(function (cv) { return load('jspdf').then(function () { return cvToPdfBlob(d, cv); }); }).then(function (b) { pdfFile = new File([b], pdfName, {type: 'application/pdf'}); return pdfFile; }, function (e) { pdfP = null; throw e; });
      return pdfP;
    }
    var clipP = getDocCanvas().then(function (cv) { return new Promise(function (res, rej) { var dataUrl = cv.toDataURL('image/png'); cv.toBlob(function (b) { if (!b) { rej(new Error('PNG_FAIL')); return; } clipPack = {blob: b, dataUrl: dataUrl}; res(clipPack); }, 'image/png'); }); }).catch(function () { return null; });
    var shb = $('#lg-send [data-send=share]'), shLabel = shb ? shb.textContent : '';
    if (shb) { shb.disabled = true; shb.textContent = 'PDF 준비 중…'; }
    getPdf().then(function () { if (shb) { shb.disabled = false; shb.textContent = shLabel; } }, function () { if (shb) { shb.disabled = false; shb.textContent = 'PDF'; shb.setAttribute('data-send', 'pdf'); } }); // 창을 여는 동안 미리 만들어 둠(누르면 바로 첨부·공유)
    var form = $('#lg-send'), pv = $('#lg-sendpv'), inn = $('#lg-sendpv-in'), fr = inn && inn.querySelector('iframe');
    if (fr) {
      pvZoom(pv, inn, fr, $('#lg-send .lg-zoom'));
      fr.srcdoc = docHtml(d);
      if (d.st !== 'void') sendEditWire(fr);
    }
    // 보내기 창의 문서 모양 위에서 바로 고치기: 칸에서 나오면 장부(이 문서)에 바로 저장하고 PDF·그림을 다시 만든다
    function sendEditWire(fr) {
      var W = null, newAt = {}, ed = null, body0 = form.body.value, T0 = DOCT[d.type] || {};
      function work() { if (!W) { W = {title: d.title || '', sub: d.sub || '', memo: d.memo || '', pics: d.pics || '', date: d.date, vat: d.vat, pid: d.pid, rname: d.rname || '', rtel: d.rtel || '', wname: d.wname || '', wtel: d.wtel || '', xcols: d.xcols || '', xorder: d.xorder || '', _L: linesOf(d.id).map(function (l) { return Object.assign({}, l); })}; newAt = {}; } return W; }
      function lineOf(f) {
        var m = /^(l|n):(\d+):/.exec(f || ''); if (!m) return null; var w = work();
        if (m[1] === 'l') return w._L[+m[2]] || null;
        if (!newAt[m[2]]) { newAt[m[2]] = {did: d.id, name: '', spec: '', note: '', xvals: '[]', qty: '', price: 0}; w._L.push(newAt[m[2]]); }
        return newAt[m[2]];
      }
      var pad = 0;
      function redraw() { var x = Object.assign({}, d, {_edit: true, _pad: pad, _L: linesOf(d.id).map(function (l, i) { return Object.assign({}, l, {_ti: i}); })}); picsReady(x).then(function () { if (ed.editing()) return; ed.keepScroll(); fr.srcdoc = docHtml(x); }); }
      function save() {
        if (!W) return redraw();
        var w = W, rec = byId('docs', d.id) || d, s1 = 0, s2 = 0; W = null;
        var nl = w._L.filter(function (l) { return String(l.name || '').trim() || num(l.qty) || num(l.price) || l.pic; }).map(function (l, i) {
          var q = num(l.qty), pr = Math.round(num(l.price)), c = calcLine(Math.abs(q), pr, w.vat || rec.vat), neg = rec.ret === 'y' || q < 0;
          var o = strip(l); var pp = o.prod && byId('products', o.prod); if (pp && pp.name !== String(o.name || '').trim()) { var mp = S.products.filter(function (x) { return live(x) && x.name === String(o.name || '').trim() && String(x.spec || '') === String(o.spec || ''); })[0] || S.products.filter(function (x) { return live(x) && x.name === String(o.name || '').trim(); })[0]; o.prod = mp ? mp.id : ''; } /* 품명을 고치면 품목 연결도 다시 (Grok 3차) */ o.did = rec.id; o.n = i + 1; o.qty = neg ? -Math.abs(q) : q; o.price = pr; o.sup = neg ? -c.sup : c.sup; o.tax = neg ? -c.tax : c.tax; s1 += o.sup; s2 += o.tax; return o;
        });
        if (!nl.length) { toast('품목이 한 줄은 있어야 합니다. 고친 내용을 되돌렸습니다.', true); return redraw(); }
        var mmsg = moneyCheckMsg(rec, s1 + s2, w.pid || rec.pid);
        if (mmsg && !window.confirm(mmsg)) { toast('저장하지 않고 원래대로 되돌렸습니다.'); return redraw(); }
        var KS = ['title', 'sub', 'memo', 'pics', 'date', 'vat', 'pid', 'rname', 'rtel', 'wname', 'wtel', 'xcols', 'xorder'];
        function sig(L) { return JSON.stringify(KS.map(function (k) { return rec[k] || ''; }).concat([L])); }
        var before = sig(linesOf(rec.id).map(strip));
        KS.forEach(function (k) { if (w[k] != null) rec[k] = typeof w[k] === 'string' && k !== 'memo' ? w[k].trim() : w[k]; });
        var np = byId('partners', rec.pid); if (np) { rec.pname = np.name; pt = np; }
        if (rec.type === 'stmt' && rec.date) rec.due = addDays(rec.date, num((np || {}).term) || 0);
        rec.sup = s1; rec.tax = s2; rec.total = s1 + s2;
        if (sig(nl) === before) return redraw();
        S.lines = S.lines.filter(function (l) { return l.did !== rec.id; }).concat(nl);
        touch('docs', rec); touch('lines', rec.id); commit();
        if (rec !== d) Object.assign(d, strip(rec));
        canvasP = null; pdfP = null; pdfFile = null; clipPack = null; clipP = getDocCanvas().then(function (cv) { return new Promise(function (res) { var u = cv.toDataURL('image/png'); cv.toBlob(function (b) { clipPack = b ? {blob: b, dataUrl: u} : null; res(clipPack); }, 'image/png'); }); }).catch(function () { return null; });
        var m2 = docMessage(rec); if (form.body.value === body0) { form.body.value = m2.body; body0 = m2.body; } msg = m2;
        var sub = $('.lg-dh small', form.closest('.lg-dlg')); if (sub) sub.textContent = (pt.name || rec.pname || '') + ' · ' + rec.no + ' · 합계 ' + won(rec.total) + '원';
        getPdf().catch(function () {});
        var bb = (rec.type === 'stmt' || rec.type === 'rcpt') ? balances()[rec.pid] : null;
        toast('장부에 저장했습니다. 최종 합계 ' + won(rec.total) + '원' + (bb ? ' · ' + (rec.type === 'stmt' ? '미수금 ' : '미지급금 ') + (num(rec.type === 'stmt' ? bb.ar : bb.ap) < 0 ? won(-num(rec.type === 'stmt' ? bb.ar : bb.ap)) + '원 더 ' + (rec.type === 'stmt' ? '받음' : '줬음') : won(rec.type === 'stmt' ? bb.ar : bb.ap) + '원') : ''));
        redraw();
      }
      ed = pvEditable(fr, {
        side: T0.side,
        edit: function (f, v) {
          var w = work();
          if (/^(title|sub|memo|rname|rtel|wname|wtel|date|vat|pid)$/.test(f)) { w[f] = v; return; }
          var k = (/:(\w+)$/.exec(f || '') || [])[1], l = lineOf(f); if (!l || !k) return;
          if (k.charAt(0) === 'x') { var xs = []; try { xs = JSON.parse(l.xvals || '[]'); } catch (e) {} if (!Array.isArray(xs)) xs = []; xs[+k.slice(1)] = v.slice(0, 60); l.xvals = JSON.stringify(xs.map(function (z) { return z || ''; })); }
          else if (k === 'qty' || k === 'price') l[k] = String(v).replace(/[^\d.\-]/g, '');
          else if (/^(name|spec|unit|note)$/.test(k)) l[k] = v; // 그 밖의 칸(완료·반품 등)은 보내기 창에서 바꾸지 않는다
        },
        pick: function (f, p) { var l = lineOf(f); if (!l) return; l.prod = p.id; if (!l.spec) l.spec = p.spec || ''; var pr = T0.side === 'sale' ? p.price : p.cost; if (pr && !num(l.price)) l.price = pr; if (!num(l.qty)) l.qty = 1; },
        img: function (f, files, el) {
          toast('사진 넣는 중…'); if (el) el.blur();
          picStore(files[0]).then(function (r) {
            var l = f && lineOf(f);
            if (l) l.pic = r; else { var w = work(), a = picParse(w.pics); if (a.length >= PIC_MAX) { toast('사진은 문서마다 ' + PIC_MAX + '장까지입니다.', true); return; } a.push({r: r, pos: 'after', w: 100, c: ''}); w.pics = JSON.stringify(a); }
            save();
          }, function () { toast('사진을 저장하지 못했습니다.', true); });
        },
        pic: function (i, act, val) { var w = work(); w.pics = picOp(w.pics, i, act, val); save(); },
        lpic: function (ti, act, val) { var l = work()._L[ti]; if (!l) return; if (act === 'del') { l.pic = ''; l.pich = ''; } else l.pich = val; save(); },
        move: function (from, to) { var L = work()._L, it = L.splice(from, 1)[0]; if (!it) return; if (to == null) L.push(it); else L.splice(to > from ? to : to, 0, it); save(); toast('줄 순서를 바꿨습니다.'); },
        colMove: function (from, to) { var w = work(), xc = docXcols(d); w.xorder = JSON.stringify(normalizeColOrder(moveColTo(docXorder(d, xc, false), from, to), xc)); save(); toast('칸 순서를 바꿨습니다.'); },
        act: function (a) {
          if (a === 'addrow') { pad++; if (!W) redraw(); return; }
          if (a === 'addcol') {
            var xc = docXcols(d); if (xc.length >= XCOL_MAX) { toast('추가 칸은 ' + XCOL_MAX + '개까지입니다.', true); return; }
            var nm = trimStr(window.prompt('추가 칸 이름 (예: 단위, 색상, 납기)', ''), 20); if (!nm) return;
            var w = work(), ord = insertXKey(docXorder(d, xc, false), 'x' + xc.length); w.xcols = JSON.stringify(xc.concat([nm])); w.xorder = JSON.stringify(ord); save();
          }
        },
        done: save
      });
      redraw();
    }
    var keep = $('#lg-send-keep');
    form.to.oninput = function () { if (keep) keep.hidden = !EMAIL_RE.test(form.to.value.trim()) || form.to.value.trim() === String(pt.email || ''); };
    $$('[data-send]', form).forEach(function (btn) { btn.onclick = function () {
      var how = btn.getAttribute('data-send'), to = form.to.value.trim(), su = form.su.value.trim() || msg.subject, body = form.body.value, text = su + '\n\n' + body, err = $('.lg-err', form);
      err.hidden = true;
      if ((how === 'gmail' || how === 'mailto') && !EMAIL_RE.test(to)) { err.textContent = '받는 사람 이메일을 확인해 주세요. 예) name@company.com'; err.hidden = false; form.to.focus(); return; }
      if (to && EMAIL_RE.test(to) && pt.id && keep && !keep.hidden && form.keep && form.keep.checked && to !== pt.email) { pt.email = to; touch('partners', pt); commit(); }
      var pdfFail = function () { toast('PDF 파일을 만들지 못했습니다. 인터넷 연결을 확인하거나 "PDF로 저장(인쇄)"를 써 주세요.', true); };
      if (how === 'jpg') { getDocCanvas().then(function (cv) { return docJpg(d, cv); }).then(function (b) { saveBlob(b, docFileName(d) + '.jpg'); toast('사진 파일을 내려받았습니다.'); }, function () { toast('파일을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.', true); }); return; }
      if (how === 'xlsx' || how === 'docx') { docDownload(how, d); return; }
      if (how === 'pdf') { getPdf().then(function (fl) { saveBlob(fl, pdfName); toast(pdfName + ' 파일을 내려받았습니다.'); }, pdfFail); return; }
      if (how === 'copytxt') { copyText(text, function (copied) { if (copied) toast('글자만 복사했습니다.'); }); return; }
      if (how === 'copy') {
        var plain = (d.title ? d.title + '\n\n' : '') + text, htmlBody = esc(body).replace(/\n/g, '<br>');
        function richCopy(pack) {
          if (!(navigator.clipboard && window.ClipboardItem)) return Promise.reject(new Error('NO_CLIP'));
          var png = pack.blob, html = '<img src="' + pack.dataUrl + '"><div>' + htmlBody + '</div>';
          return navigator.clipboard.write([new ClipboardItem({'image/png': png, 'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([plain], {type: 'text/plain'})})]);
        }
        (clipPack ? Promise.resolve(clipPack) : clipP).then(function (pack) {
          return richCopy(pack).then(function () { toast('문서 그림과 내용을 복사했습니다. 메일·워드 등에 붙여 넣으세요.'); }, function () {
            return navigator.clipboard.write([new ClipboardItem({'image/png': pack.blob, 'text/plain': new Blob([plain], {type: 'text/plain'})})]).then(function () { toast('문서 그림을 복사했습니다. 글자는 "글자만 복사"를 이용해 주세요.'); });
          });
        }).catch(function () { copyText(plain, function (copied) { if (copied) toast('그림 복사가 안 되는 브라우저라 글자만 복사했습니다.'); }); });
        return;
      }
      if (how === 'share') {
        var sh = function (fl) { return navigator.share(fl ? {files: [fl], title: su, text: body} : {title: su, text: text}).then(function () { toast('보내는 창을 열었습니다. 받는 사람을 고르고 보내기를 눌러 주세요.'); }, function (e) { if (e && e.name !== 'AbortError') toast('공유 창을 열지 못했습니다. "PDF 파일 받기" 뒤 메일에 붙여 주세요.', true); }); };
        if (!pdfFile) { toast('PDF를 준비하는 중입니다. 잠시 뒤 다시 눌러 주세요.'); return; } // 공유는 누른 순간에만 허용 → 준비된 파일로만
        if (canShareFile(pdfFile)) sh(pdfFile); else { saveBlob(pdfFile, pdfName); toast('이 기기에서는 파일 공유가 안 되어 PDF를 내려받았습니다. 메일에 붙여 주세요.'); }
        return;
      }
      if (how === 'gmail') {
        var gu = function (b) { return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(b); };
        var gw = window.open('about:blank', '_blank'); // 누른 순간 탭을 열어 둠(나중에 열면 팝업 차단)
        if (!gw) { toast('새 탭을 열지 못했습니다. 주소창 오른쪽의 팝업 차단을 "허용"으로 바꾼 뒤 다시 눌러 주세요.', true); return; }
        try { gw.opener = null; } catch (e) {}
        var long = gu(body).length > 7000;
        var copied = long ? new Promise(function (r) { copyText(body, r); }) : Promise.resolve(null);
        var pdf = getPdf().then(function (fl) { saveBlob(fl, pdfName); return true; }, function () { return false; });
        Promise.all([copied, pdf]).then(function (r) {
          gw.location.href = gu(long ? '(내용이 길어 복사해 두었습니다. 여기에 붙여 넣어 주세요.)' : body);
          toast((r[1] ? 'PDF(' + pdfName + ')를 내려받고 ' : 'PDF를 만들지 못해 본문만 넣어 ') + 'Gmail 작성 창을 열었습니다.' + (long ? (r[0] ? ' 내용이 길어 복사해 두었으니 본문에 붙여 넣고,' : ' 복사한 내용을 본문에 붙여 넣고,') : '') + (r[1] ? ' PDF를 Gmail 창에 끌어다 놓거나 클립 단추로 붙인 뒤 보내기를 눌러 주세요.' : ' 확인 후 보내기를 눌러 주세요.'), !r[1]);
        });
        return;
      }
      if (how === 'mailto') {
        var mu = function (b) { return 'mailto:' + encodeURIComponent(to).replace('%40', '@') + '?subject=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(b); };
        if (mu(body).length > 1900) { copyText(body, function (copied) { openOut(mu('(내용이 길어 복사해 두었습니다. 여기에 붙여 넣어 주세요.)')); toast('메일 창을 열었습니다. ' + (copied ? '내용이 길어 복사해 두었으니' : '복사한 내용을') + ' 본문에 붙여 넣어 주세요.'); }); return; }
        openOut(mu(body)); toast('메일 창을 열었습니다. 앱에서 보내기를 눌러 주세요.'); return;
      }
      if (how === 'sms') { openOut('sms:' + tel + '?&body=' + encodeURIComponent(text)); toast('문자 창을 열었습니다. 앱에서 보내기를 눌러 주세요.'); return; }
    }; });
  }
  function copyText(text, done) { // done(true)=자동 복사됨, done(false)=복사 창에서 직접 복사
    function manual() { window.prompt('아래 내용을 복사하세요.', text); done(false); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }).catch(manual);
    else manual();
  }
  function printDoc(d) { picsReady(d).then(function () { printDoc0(d); }); }
  function printDoc0(d) {
    var html = docHtml(d);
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
      DATA.forEach(function (t) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([TABS[t].h].concat(S[t].map(function (r) { return toRow(t, r); }))), TABS[t].t); });
      var CO = costing(), stk = [['품명', '규격', '단위', '현재고', '안전재고', '매입단가', '평균원가', '재고금액(평균원가)']];
      S.products.filter(live).forEach(function (p) { var s = stockOf(p.id), a = CO.avg(p.id); stk.push([p.name, p.spec, p.unit, s, num(p.safe), num(p.cost), Math.round(a), Math.round(Math.max(0, s) * a)]); });
      var R = report(today().slice(0, 4) + '-01', today()), pl = [['월', '매출(공급가액)', '매출원가', '매출총이익', '이익률(%)', '비용', '영업이익', '매입(공급가액)', '수금', '지급']];
      R.months.forEach(function (m) { pl.push([m.label, m.sale, m.cogs, m.gp, m.sale ? Math.round(m.gp / m.sale * 1000) / 10 : '', m.opex, m.op, m.buy, m.pin, m.pout]); });
      pl.push(['합계', R.tot.sale, R.tot.cogs, R.tot.gp, R.tot.sale ? Math.round(R.tot.gp / R.tot.sale * 1000) / 10 : '', R.tot.opex, R.tot.op, R.tot.buy, R.tot.pin, R.tot.pout]);
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(pl), '월별 손익');
      var vy = +today().slice(0, 4), vt = [['기간', '매출 세금계산서분 세액', '카드·현금영수증 매출 세액', '기타 매출 세액', '매출세액', '세금계산서 매입세액', '카드·현금영수증 매입세액', '공제 매입세액', '납부(+)/환급(−) 예상', '신고 기한']];
      vatPeriods(vy).filter(function (x) { return /^q/.test(x[0]); }).forEach(function (x) { var V = vatCalc(x[2], x[3]); vt.push([vy + '년 ' + x[1], V.s_tax[1], V.s_card[1], V.s_etc[1], V.out, V.b_tax[1], V.b_card[1], V.inp, V.pay, x[5]]); });
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(vt), '부가세 초안');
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
    // 지난 5개월 기록(모두 결제 완료)과 이번 달 거래 — 차트·이번 달 숫자가 보이도록
    var i3 = {id: uid('I'), name: 'OPP 테이프 48mm', spec: '48mm x 80m', unit: '롤', price: 1500, cost: 900, open: 300, safe: 100, code: 'TP-48', memo: '', st: ''},
      c4 = {id: uid('C'), kind: 'sale', name: '우리마트', brn: '', ceo: '최우리', contact: '', tel: '02-555-1212', email: '', addr: '서울특별시 마포구 월드컵로 1', term: 0, memo: '', st: '', at: t};
    var c5 = {id: uid('C'), kind: 'buy', name: '서울지류', brn: '', ceo: '정서울', contact: '', tel: '02-777-3434', email: '', addr: '서울특별시 성동구 성수이로 1', term: 30, memo: '', st: '', at: t};
    S.products.push(i3); S.partners.push(c4, c5); touch('products', i3); touch('partners', c4); touch('partners', c5);
    function md(k, day) { var x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - k); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0'); }
    function payFor(d, kind, p, date) { var z = {id: uid('Y'), kind: kind, pid: p.id, pname: p.name, amt: d.total, date: date, method: '계좌이체', did: d.id, memo: '', st: ''}; S.pays.push(z); touch('pays', z); }
    [[5, 800, 1000], [4, 950, 900], [3, 870, 1000], [2, 1100, 1200], [1, 1020, 1000]].forEach(function (h) {
      var r = mk('rcpt', c5, md(h[0], 8), [[i3, h[2], 900]]); payFor(r, 'out', c5, md(h[0], 20));
      var st = mk('stmt', c4, md(h[0], 12), [[i3, h[1], 1500]]); payFor(st, 'in', c4, md(h[0], 25));
    });
    var cur = mk('stmt', c4, t, [[i3, 600, 1500]]); payFor(cur, 'in', c4, t);
    for (var mk2 = 0; mk2 < 6; mk2++) { var dx = md(mk2, 5) > t ? t : md(mk2, 5);
      [['임차료', 'tax', '김건물', 330000, 1], ['통신비', 'card', 'KT', 55000, 1], ['소모품비', 'card', '오피스마트', 44000, 1]].forEach(function (z) { var sp = splitVat(z[3], z[4]); var xr = {id: uid('X'), date: dx, side: 'buy', kind: z[1], cat: z[0], pname: z[2], sup: sp.sup, tax: sp.tax, ded: sp.tax ? 'y' : '', memo: '', st: ''}; S.ex.push(xr); touch('ex', xr); }); }
    var xs = [{id: uid('X'), date: t, side: 'sale', kind: 'card', cat: '카드 매출', pname: '매장 판매', sup: 200000, tax: 20000, ded: '', memo: '', st: ''}, {id: uid('X'), date: addDays(t, -3), side: 'buy', kind: 'card', cat: '접대비', pname: '한식당', sup: 120000, tax: 12000, ded: 'n', memo: '거래처 식사', st: ''}];
    xs.forEach(function (xr) { S.ex.push(xr); touch('ex', xr); });
    [[3, 'sale', '한빛상사 견적 회신 받기', 0], [5, 'buy', '대한포장 발주분 입고', 220000], [12, 'etc', '부가세 신고 자료 정리', 0]].forEach(function (z) { var c = {id: uid('E'), date: addDays(t, z[0]), kind: z[1], title: z[2], amt: z[3], done: '', memo: '', st: ''}; S.cal.push(c); touch('cal', c); });
    if (!S.meta.name) { S.meta.name = '도구상회 (예시)'; S.meta.ceo = '홍길동'; S.meta.addr = '서울특별시 종로구 세종대로 175'; S.meta.biz = '도소매'; S.meta.item = '포장자재'; }
    [c1, c2, c3].forEach(function (x) { touch('partners', x); }); [i1, i2].forEach(function (x) { touch('products', x); }); touch('pays', y); touch('info');
    commit(); toast('예시 데이터를 넣었습니다. 마음껏 눌러 보세요.');
  }

  // ---------- 시작 화면 ----------
  function startScreen(msg) {
    mode = null; S = empty(); document.body.classList.remove('lg-app-on', 'lg-lock'); root.classList.remove('lg-app');
    var hasDemo = !!lsGet(DEMO_KEY);
    var bars = [[48, 30], [62, 41], [55, 36], [74, 46], [68, 44], [86, 52]];
    root.innerHTML = '<div class="lg-start">' + (msg ? '<p class="lg-alert" role="alert">' + msg + '</p>' : '')
      + '<section class="lg-hero"><div class="lg-hero-t"><span class="lg-eyebrow">1~5인 사업자용 · 무료 웹 ERP</span><h2>견적부터 수금까지,<br>장부 하나로 끝.</h2>'
      + '<p>거래처·재고·받을 돈을 한 화면에서 관리하세요. 장부는 <b>내 구글 드라이브</b>에 저장되고, 엑셀로 언제든 꺼낼 수 있습니다.</p>'
      + '<div class="lg-pick"><button type="button" class="lg-big pri" data-act="g-start">' + ico('sheet') + '<span><b>구글 드라이브에 장부 만들기·열기</b><small>어느 기기에서나 · 내 시트에 저장 · 추천</small></span></button>'
      + '<button type="button" class="lg-big" data-act="demo">' + ico('home') + '<span><b>' + (hasDemo ? '체험 장부 이어서 하기' : '로그인 없이 체험하기') + '</b><small>이 브라우저에만 저장 · 나중에 시트로 옮기기</small></span></button></div>'
      + '<p class="lg-trust">' + ico('check') + '가입·설치 없음 ' + ico('check') + '장부 내용은 도구박스 서버에 저장 안 함 ' + ico('check') + '엑셀 내려받기</p></div>'
      + '<div class="lg-hero-v" aria-hidden="true"><div class="lg-mock"><div class="mk-side"><i></i><i class="on"></i><i></i><i></i><i></i></div><div class="mk-main"><div class="mk-kpi"><div><span>이번 달 매출</span><b>2,510만</b></div><div><span>받을 돈</span><b class="r">751만</b></div><div><span>재고 금액</span><b>2,207만</b></div></div>'
      + '<div class="mk-chart">' + bars.map(function (b) { return '<span><i style="height:' + b[0] + '%"></i><i class="b" style="height:' + b[1] + '%"></i></span>'; }).join('') + '</div>'
      + '<div class="mk-rows"><p><b>한빛상사</b><span class="r">연체</span></p><p><b>바다식품</b><span class="a">미수</span></p><p><b>대한포장</b><span class="g">입고</span></p></div></div></div></div></section>'
      + '<ul class="lg-why"><li>' + ico('sales') + '<b>견적서 → 거래명세서 한 번에</b><span>받을 돈과 재고가 자동으로 맞춰집니다</span></li><li>' + ico('pays') + '<b>받을 돈·연체 자동 계산</b><span>결제 기한이 지난 거래처를 먼저 알려 줍니다</span></li><li>' + ico('items') + '<b>재고·부족 알림</b><span>입고·출고에 따라 현재고가 바로 바뀝니다</span></li><li>' + ico('sheet') + '<b>내 데이터는 내 드라이브에</b><span>구글 시트로 열고, 엑셀로 내려받습니다</span></li></ul>'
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
      dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, cal: {}, ex: {}, hist: {}, staff: {}, classes: {}, students: {}, attn: {}, fees: {}, slog: {}, psheets: {}, sites: {}, appr: {}, daily: {}, lines: {}, info: false};
      // 저장 못 하고 닫았던 변경이 있으면 다시 적용
      if (cached && cached.dirty) {
        var cd = cached.data || {}, n = 0;
        RECS.forEach(function (t) { Object.keys(cached.dirty[t] || {}).forEach(function (rid) { var src = (cd[t] || []).filter(function (x) { return x.id === rid; })[0]; if (!src) return; var cur = byId(t, rid); if (cur) Object.assign(cur, src); else S[t].push(src); dirty[t][rid] = 1; n++; }); });
        Object.keys(cached.dirty.lines || {}).forEach(function (did) { S.lines = S.lines.filter(function (l) { return l.did !== did; }).concat((cd.lines || []).filter(function (l) { return l.did === did; })); dirty.lines[did] = 1; n++; });
        if (cached.dirty.info && cd.meta) { S.meta = cd.meta; dirty.info = true; n++; }
        if (n) setTimeout(function () { toast('저장되지 않았던 변경 ' + n + '건을 다시 저장합니다.'); }, 300);
      }
      stale = false; lsSet(LAST_KEY, id); lsSet(MODE_KEY, 'sheet'); shell(); view = NAV.some(function (x) { return '#' + x[0] === location.hash; }) ? location.hash.slice(1) : 'home';
      setSave('saved'); render(); cacheSave(); if (pendingCount()) schedule(); loadSealData().then(function () { if (view === 'settings') render(); });
      hashId(id).then(function (h) { evOnce('open', h); });
      if (fresh) toast('내 구글 드라이브 "' + FOLDER + '" 폴더에 장부를 만들었습니다.');
    }).catch(function (e) { if (e && e.code === 401) { tok = null; } startScreen(gErr(e)); });
  }
  function openDemo() {
    mode = 'demo'; stale = false; lsSet(MODE_KEY, 'demo'); S = empty();
    try { var d = JSON.parse(lsGet(DEMO_KEY) || 'null'); if (d) { S.meta = Object.assign(S.meta, d.meta || {}); DATA.forEach(function (t) { S[t] = d[t] || []; }); } } catch (e) {}
    var did = lsGet('dgb-ledger-demo-id'); if (!did) { did = uid('demo'); lsSet('dgb-ledger-demo-id', did); } evOnce('demo', did); setTimeout(picGc, 5000);
    shell(); view = NAV.some(function (x) { return '#' + x[0] === location.hash; }) ? location.hash.slice(1) : 'home'; demoSave(); render(); loadSealData().then(function () { if (view === 'settings') render(); });
  }
  function migrate() {
    var data = snapshot(), co = S.meta.name || '내 회사';
    toast('구글 계정 확인 중…');
    getToken().then(function () { return createSheet(co); }).then(function (r) {
      mode = 'sheet'; sheetId = r.id; sheetName = r.name;
      S.meta = data.meta; DATA.forEach(function (t) { S[t] = data[t] || []; });
      RECS.forEach(function (t) { S[t].forEach(function (x) { touch(t, x); }); });
      S.docs.forEach(function (d) { touch('lines', d.id); }); touch('info');
      lsSet(LAST_KEY, r.id); lsSet(MODE_KEY, 'sheet'); shell(); render(); cacheSave();
      return flush().then(function () {
        if (pendingCount()) { toast('일부를 아직 저장하지 못했습니다. 체험 데이터는 그대로 남겨 둡니다.', true); return; }
        lsDel(DEMO_KEY); hashId(r.id).then(function (h) { ev('migrate', h); }); toast('구글 시트로 옮겼습니다. 이제 어느 기기에서나 열 수 있습니다.');
      });
    }).catch(function (e) { toast(gErr(e), true); });
  }

  // ---------- 파일 읽기 공통 (엑셀 xlsx·xls, 은행 HTML-xls, CSV UTF-8·EUC-KR) ----------
  function readTable(file) {
    return load('xlsx').then(function () { return file.arrayBuffer(); }).then(function (ab) {
      var X = window.XLSX, u = new Uint8Array(ab), wb;
      var bin = (u[0] === 0x50 && u[1] === 0x4B) || (u[0] === 0xD0 && u[1] === 0xCF);
      if (bin) wb = X.read(ab, {type: 'array', cellDates: true});
      else {
        var txt; try { txt = new TextDecoder('utf-8', {fatal: true}).decode(u); } catch (e) { txt = new TextDecoder('euc-kr').decode(u); }
        txt = txt.replace(/^﻿/, '');
        wb = X.read(txt, {type: 'string', cellDates: true, raw: !/<table/i.test(txt)});
      }
      var sheets = wb.SheetNames.map(function (n) { return {name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], {header: 1, raw: true, defval: ''})}; });
      return sheets;
    });
  }
  function cellStr(v) { if (v instanceof Date) return ymd(v); return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function toDate(v) { // 은행·엑셀 날짜 → YYYY-MM-DD
    if (v instanceof Date && !isNaN(v)) { var x = new Date(v.getTime() + 60000); return ymd(x); }
    if (typeof v === 'number' && v > 20000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
    var s = String(v == null ? '' : v).trim(), m;
    if ((m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(s))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    if ((m = /^(\d{4})(\d{2})(\d{2})(?:\D|$)/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = /^(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:\D|$)/.exec(s))) return '20' + m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    return '';
  }
  function amt(v) { if (typeof v === 'number') return v; var s = String(v == null ? '' : v).replace(/[,\s원₩]/g, ''); if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1); var n = parseFloat(s); return isFinite(n) ? n : 0; }
  function nmNorm(s) { return String(s || '').toLowerCase().replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사|합자회사|\(\s*합\s*\)|\(\s*사\s*\)|사단법인|재단법인/g, '').replace(/[^0-9a-z가-힣]/g, ''); }
  function lcs(a, b) { var best = 0, prev = new Array(b.length + 1).fill(0); for (var i = 1; i <= a.length; i++) { var cur = [0]; for (var j = 1; j <= b.length; j++) { cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : 0; if (cur[j] > best) best = cur[j]; } prev = cur; } return best; }
  function telFix(t) { var d = String(t || '').replace(/[^\d]/g, ''); if (!d) return String(t || '').trim(); if (/^1\d{8,9}$/.test(d)) d = '0' + d; if (/^2\d{7,8}$/.test(d)) d = '0' + d;
    if (/^02/.test(d)) return d.length === 9 ? d.replace(/^(02)(\d{3})(\d{4})$/, '$1-$2-$3') : d.replace(/^(02)(\d{4})(\d{4})$/, '$1-$2-$3');
    return d.length === 11 ? d.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3') : d.length === 10 ? d.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3') : String(t).trim(); }
  function fileBtn(id, accept, multi, label, cls) { return '<label class="lg-btn ' + (cls || '') + ' lg-file">' + ico('dl', 'up') + '<span>' + label + '</span><input type="file" id="' + id + '" accept="' + accept + '"' + (multi ? ' multiple' : '') + '></label>'; }
  function dlBlob(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  // ---------- 사업자등록증 읽기 (PDF 글자층 → 없으면 브라우저 OCR, 서버 전송 없음) ----------
  var OCRCDN = {tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', tworker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js', tcore: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1', tlang: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/kor@1.0.0/4.0.0_best_int', pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', pdfw: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'};
  CDN.tess = OCRCDN.tess; CDN.pdfjs = OCRCDN.pdfjs; CDN.h2c = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; CDN.jspdf = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js'; CDN.heic = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
  var BRC_LBL = {no: ['등록번호'], name: ['법인명(단체명)', '법인명', '단체명', '상호'], ceo: ['대표자', '성명'], addr: ['사업장소재지', '본점소재지', '사업장주소', '소재지'], biz: ['업태'], item: ['종목']};
  var BRC_STOP = ['등록번호', '법인등록번호', '상호', '법인명', '성명', '대표자', '생년월일', '개업연월일', '법인등록', '사업장소재지', '본점소재지', '사업의종류', '업태', '종목', '발급사유', '공동사업자', '사업자단위', '전자세금계산서', '교부', '국세청', '세무서장', '주민등록번호'];
  function lre(label) { return new RegExp(Array.from(label).map(function (c) { return c.replace(/[()]/g, '\\$&'); }).join('\\s*')); }
  function squash(v) { var tk = v.split(/\s+/).filter(Boolean); if (tk.length > 2) { var one = tk.filter(function (t) { return /^[가-힣]$/.test(t); }).length; if (one / tk.length > 0.55) v = v.replace(/([가-힣])\s+(?=[가-힣])/g, '$1'); } return v.replace(/\s{2,}/g, ' ').trim(); }
  function cutStop(v, self) { var best = v.length; BRC_STOP.forEach(function (s) { if (self.indexOf(s) >= 0) return; var m = v.match(lre(s)); if (m && m.index > 0 && m.index < best) best = m.index; }); return v.slice(0, best); }
  function parseBRC(text) {
    var lines = text.split(/\n/).map(function (l) { return l.replace(/[|｜_]/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean), out = {};
    function grab(key) {
      var labels = BRC_LBL[key];
      for (var i = 0; i < lines.length; i++) { for (var j = 0; j < labels.length; j++) { var m = lines[i].match(lre(labels[j])); if (!m) continue;
        if (key === 'no' && /법\s*인\s*등\s*록/.test(lines[i].slice(Math.max(0, m.index - 6), m.index + m[0].length))) continue;
        var v = lines[i].slice(m.index + m[0].length).replace(/^[\s:：;.·,]+/, ''); v = cutStop(v, [labels[j]]); v = squash(v.replace(/^[\s:：;]+/, ''));
        if (key === 'addr' && lines[i + 1] && !BRC_STOP.some(function (s) { return lre(s).test(lines[i + 1]); }) && /[가-힣]/.test(lines[i + 1]) && lines[i + 1].length < 40 && v.length > 8) v += ' ' + squash(lines[i + 1]);
        if (v) return v; } }
      return '';
    }
    var flat = text.replace(/[ \t]/g, ''), m = null, nl = lines.filter(function (l) { return lre('등록번호').test(l) && !/법\s*인\s*등\s*록\s*번\s*호/.test(l); })[0];
    if (nl) { var dd = nl.replace(/\D/g, ''); if (dd.length >= 10) m = dd.slice(0, 10); }
    if (!m) { var mm = flat.match(/(\d{3})[-–—~]?(\d{2})[-–—~]?(\d{5})(?!\d)/); if (mm) m = mm[1] + mm[2] + mm[3]; }
    if (!m) { flat.replace(/\D/g, ' ').split(/\s+/).forEach(function (s) { for (var k = 0; !m && k + 10 <= s.length; k++) { if (brnOk(s.substr(k, 10))) m = s.substr(k, 10); } }); }
    if (m) out.brn = brnFmt(m);
    ['name', 'ceo', 'addr', 'biz', 'item'].forEach(function (k) { var v = grab(k); if (v) out[k] = v; });
    if (out.ceo) out.ceo = out.ceo.replace(/[^가-힣A-Za-z\s]/g, '').trim().split(/\s+/)[0] || out.ceo;
    if (out.name) out.name = out.name.replace(/^[^가-힣A-Za-z0-9(㈜]+/, '').trim().slice(0, 60);
    ['biz', 'item'].forEach(function (k) { if (out[k]) out[k] = out[k].replace(/[:：]/g, '').trim().slice(0, 40); });
    if (out.addr) out.addr = out.addr.slice(0, 120);
    return out;
  }
  var ocrWorker = null;
  function ocr(src, prog, psm) { // psm: 글자 배치 방식(tesseract.js 기본 6 = 한 덩어리, 4 = 표·영수증처럼 줄 단위)
    return load('tess').then(function () {
      if (!ocrWorker) ocrWorker = window.Tesseract.createWorker('kor', 1, {workerPath: OCRCDN.tworker, corePath: OCRCDN.tcore, langPath: OCRCDN.tlang, logger: function (m) { if (m && typeof m.progress === 'number' && prog) prog(m.status, m.progress); }});
      return ocrWorker;
    }).then(function (w) { return w.setParameters({tessedit_pageseg_mode: psm || '6'}).then(function () { return w.recognize(src); }); }).then(function (r) { return r.data.text || ''; });
  }
  function imgCanvas(file) {
    return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var k = Math.min(2.5, Math.max(1, 1800 / Math.max(im.naturalWidth, 1))), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('IMG')); }; im.src = u; });
  }
  function pdfText(file, prog, psm) {
    return load('pdfjs').then(function () { var L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = OCRCDN.pdfw; return file.arrayBuffer().then(function (b) { return L.getDocument({data: b, isEvalSupported: false}).promise; }); })
      .then(function (pdf) { return pdf.getPage(1).then(function (pg) { return pg.getTextContent().then(function (tc) {
        var rows = []; tc.items.forEach(function (it) { if (!it.str || !it.str.trim()) return; var y = it.transform[5], x = it.transform[4], r = rows.filter(function (q) { return Math.abs(q.y - y) < 4; })[0]; if (!r) { r = {y: y, it: []}; rows.push(r); } r.it.push({x: x, s: it.str, w: it.width || 0}); });
        rows.sort(function (a, b) { return b.y - a.y; }); var text = rows.map(function (r) { r.it.sort(function (a, b) { return a.x - b.x; }); var s = '', end = null; r.it.forEach(function (q) { if (end !== null && q.x - end > 1) s += ' '; s += q.s; end = q.x + q.w; }); return s; }).join('\n');
        if (text.replace(/\s/g, '').length >= 30) return {text: text, how: 'pdf'};
        var vp = pg.getViewport({scale: 2.5}), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        return pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise.then(function () { return ocr(psm ? deline(c) : c, prog, psm).then(function (t) { return {text: t, how: 'ocr'}; }); });
      }); }); });
  }
  var OCRST = {'loading tesseract core': '인식 엔진 내려받는 중', 'initializing tesseract': '인식 엔진 준비', 'loading language traineddata': '한국어 인식 자료 내려받는 중', 'initializing api': '인식 준비', 'recognizing text': '글자 읽는 중'};
  // 사업자등록증: Gemini 키가 있으면 AI로 모든 칸을 읽고(실패하면 브라우저 글자 인식으로), 없으면 브라우저 글자 인식만 쓴다
  function readBizSmart(file, prog) {
    var AI = window.DgbLedgerAi, key = AI && AI.readKey ? AI.readKey(lsGet) : '', mime = AI && AI.mimeOf ? AI.mimeOf(file) : '';
    if (!key || !mime || file.size > (AI.MAX_BYTES || 15e6)) return readBRC(file, prog);
    if (prog) prog('ai', 0.3);
    return file.arrayBuffer().then(function (buf) { return AI.runBiz({key: key, mime: mime, dataB64: AI.bufToB64(buf), fetchFn: fetch}); }).then(function (r) {
      if (r && r.ok) { var o = r.data; o._how = 'ai'; var n = ['name', 'brn', 'ceo', 'addr', 'biz', 'item'].filter(function (k) { return o[k]; }).length; if (n >= 4) return o;
        return readBRC(file, prog).then(function (b) { ['name', 'brn', 'ceo', 'addr', 'biz', 'item'].forEach(function (k) { if (!o[k] && b[k]) o[k] = b[k]; }); return o; }, function () { return o; }); }
      return readBRC(file, prog).then(function (b) { b._aiErr = r && r.error ? r.error.message : ''; return b; });
    }, function () { return readBRC(file, prog); });
  }
  function readBRC(file, prog) {
    if (!/^image\//.test(file.type) && file.type !== 'application/pdf' && !/\.(pdf|jpe?g|png|webp|heic|bmp)$/i.test(file.name)) return Promise.reject(new Error('TYPE'));
    if (file.size > 25 * 1024 * 1024) return Promise.reject(new Error('SIZE'));
    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    return (isPdf ? pdfText(file, prog) : imgCanvas(file).then(function (c) { return ocr(c, prog).then(function (t) { return {text: t, how: 'ocr'}; }); }))
      .then(function (r) { var f = parseBRC(r.text); f._how = r.how; return f; });
  }

  // ---------- 파일로 등록: 엑셀·CSV·PDF·사진 → 전표·수금지급·비용·거래처 (파일은 브라우저 안에서만 읽음) ----------
  var SM = {items: [], files: []};
  var SMH = [ // 제목 칸 별칭 (공백·* 지운 뒤 비교, 앞쪽이 우선)
    ['date', /^(날짜|일자|거래일자?|작성일자?|발행일자?|견적일자?|발주일자?|입고일자?|사용일자?|이용일자?|승인일자?|결제일자?|거래일시|승인일시|이용일시|사용일시|일시|수금일|지급일)$/],
    ['no', /^(문서번호|전표번호|번호|no\.?|견적번호|발주번호|명세서번호|승인번호)$/i],
    ['type', /^(종류|구분|문서종류|문서|거래구분|수금지급|입출구분|입출금구분)$/],
    ['brn', /^(사업자번호|사업자등록번호|등록번호)$/],
    ['name', /^(품명|품목|품목명|상품명|제품명|품명및규격|품목\/규격|품명\/규격)$/],
    ['spec', /^(규격|사양|단위|규격\/단위)$/],
    ['qty', /^(수량|qty)$/i],
    ['price', /^(단가|판매단가|매입단가|공급단가|단가\(원\))$/],
    ['tax', /^(세액|부가세|부가가치세|vat|세액\(원\))$/i],
    ['merchant', /^(가맹점|가맹점명|이용가맹점|이용하신곳|사용처|가맹점정보|이용처)$/],
    ['cat', /^(항목|비용항목|계정|계정과목|용도|분류)$/],
    ['pname', /^(거래처|거래처명|상호|상호명|업체명|업체|고객|고객명|공급받는자|공급자|매입처|매출처)$/],
    ['total', /^(합계|합계금액|총액|총금액|청구금액|결제금액|이용금액|승인금액|사용금액|금액합계|금액\(부가세포함\)|합계\(부가세포함\))$/],
    ['sup', /^(공급가액|공급가|금액|금액\(원\)|공급가액\(원\))$/],
    ['proof', /^(증빙|결제수단|결제방법|방법|카드구분|수단)$/],
    ['memo', /^(메모|비고|적요|내용|설명|비고\(메모\))$/]
  ];
  function smHead(row) { var m = {}, n = 0; (row || []).forEach(function (h, j) { var k = cellStr(h).replace(/[\s*]/g, ''); if (!k || k.length > 20) return; for (var i = 0; i < SMH.length; i++) { if (m[SMH[i][0]] == null && SMH[i][1].test(k)) { m[SMH[i][0]] = j; n++; break; } } }); m._n = n; return m; }
  function smFind(rows) { var best = null; for (var i = 0; i < Math.min(rows.length, 40); i++) { var m = smHead(rows[i]); if (m._n >= 2 && (!best || m._n > best.m._n)) best = {i: i, m: m}; } return best; }
  function isEx(memo) { return /^(예시|예\)|ex\b)/i.test(String(memo || '').trim()); }
  function smTypeOf(s, fname) { s = String(s || '').replace(/\s/g, '') + ' ' + String(fname || '');
    if (/견적/.test(s)) return 'quote'; if (/발주|주문서/.test(s)) return 'po'; if (/입고|매입명세|납품받/.test(s)) return 'rcpt'; if (/명세|납품|출고|세금계산서|계산서|판매/.test(s)) return 'stmt'; return ''; }
  function smPid(name, brn) {
    var d = brnDigits(brn), n = nmNorm(name), L = S.partners.filter(live);
    if (d.length === 10) { var a = L.filter(function (x) { return brnDigits(x.brn) === d; })[0]; if (a) return a.id; }
    if (n.length >= 2) { var b = L.filter(function (x) { return nmNorm(x.name) === n; })[0]; if (b) return b.id;
      var c = L.filter(function (x) { var xn = nmNorm(x.name); return xn.length >= 3 && n.length >= 3 && (xn.indexOf(n) >= 0 || n.indexOf(xn) >= 0); }); if (c.length === 1) return c[0].id; }
    return '';
  }
  var EXGUESS2 = [['통신비', /케이티|유플러스|에스케이텔레콤|sk브로드밴드|skb|헬로비전/i], ['차량유지비', /주유|오일|칼텍스|에쓰오일|s-oil|에너지|충전소|주차|하이패스|세차|정비/i], ['여비교통비', /택시|코레일|ktx|srt|고속버스|시외버스|카카오t|티머니|항공|호텔|숙박/i], ['소모품비', /다이소|오피스디포|문구|알파|모닝글로리|쿠팡|철물|마트/i], ['운반비', /택배|퀵|cj대한통운|한진|로젠|우체국/i]];
  function exGuessCat(t) { var g = EXGUESS.filter(function (x) { return x[1].test(t); })[0] || EXGUESS2.filter(function (x) { return x[1].test(t); })[0]; return g ? g[0] : ''; }
  function proofOf(s) { s = String(s || ''); return /세금\s*계산서|계산서/.test(s) ? 'tax' : /현금\s*영수증|지출\s*증빙|소득\s*공제/.test(s) ? 'cash' : /카드|신용|체크|승인/.test(s) ? 'card' : /없음|간이|현금/.test(s) ? 'none' : ''; }

  // 전표 후보 정리 (거래처 연결·중복·경고)
  function smDoc(o) {
    var c = {t: 'doc', type: DOCT[o.type] ? o.type : 'stmt', date: o.date || today(), pname: String(o.pname || '').trim().slice(0, 60), brn: o.brn || '', vat: o.vat || 'ex', memo: String(o.memo || '').slice(0, 200), _file: o._file || '', _how: o._how || '', _warn: (o._warn || []).slice(), sel: true,
      lines: (o.lines || []).filter(function (l) { return l && String(l.name || '').trim(); }).slice(0, 60).map(function (l) { return {name: String(l.name).trim().slice(0, 80), spec: String(l.spec || '').trim().slice(0, 40), qty: Math.round(num(l.qty) * 1000) / 1000 || 1, price: Math.round(num(l.price) * 100) / 100}; })};
    c.pid = smPid(c.pname, c.brn);
    if (!c.lines.length) c._warn.push('품목 없음');
    if (!c.pname) c._warn.push('거래처 확인');
    var tot = smDocTotal(c);
    var dup = S.docs.filter(function (d) { return live(d) && d.type === c.type && d.date === c.date && Math.round(num(d.total)) === Math.round(tot) && (!c.pid || d.pid === c.pid); })[0];
    if (dup) { c._dup = dup.no; c.sel = false; }
    if (!c.pname || !c.lines.length) c.sel = false;
    return c;
  }
  function smDocTotal(c) { var s = 0; c.lines.forEach(function (l) { var x = calcLine(l.qty, l.price, c.vat); s += x.sup + x.tax; }); return s; }
  function smPay(o) {
    var c = {t: 'pay', kind: o.kind === 'out' ? 'out' : 'in', date: o.date || today(), pname: String(o.pname || '').trim().slice(0, 60), amt: Math.round(Math.abs(num(o.amt))), method: o.method || '계좌이체', memo: String(o.memo || '').slice(0, 200), _file: o._file || '', _how: o._how || '', _warn: [], sel: true};
    c.pid = smPid(c.pname, o.brn); if (!c.pname) c._warn.push('거래처 확인'); if (!(c.amt > 0)) { c._warn.push('금액 없음'); c.sel = false; }
    if (S.pays.some(function (p) { return live(p) && p.kind === c.kind && p.date === c.date && Math.round(num(p.amt)) === c.amt && (!c.pid || p.pid === c.pid); })) { c._dup = 1; c.sel = false; }
    if (!c.pname) c.sel = false;
    return c;
  }
  function smEx(o) {
    var total = Math.round(Math.abs(num(o.total))), tax = o.tax == null || o.tax === '' ? null : Math.round(Math.abs(num(o.tax)));
    var c = {t: 'ex', side: o.side === 'sale' ? 'sale' : 'buy', kind: o.kind || 'card', cat: o.cat || '', date: o.date || today(), pname: String(o.pname || '').trim().slice(0, 60), total: total, tax: tax, vat: o.vat !== false, memo: String(o.memo || '').slice(0, 200), _file: o._file || '', _how: o._how || '', _warn: (o._warn || []).slice(), sel: true};
    if (c.side === 'buy' && !c.cat) { c.cat = exGuessCat(c.pname + ' ' + c.memo) || '기타'; c._warn.push('항목 확인'); }
    if (c.side === 'buy' && EXCAT.indexOf(c.cat) < 0) { var cc = String(c.cat).replace(/\s/g, ''), g = EXCAT.filter(function (x) { return cc && x.indexOf(cc.slice(0, 2)) === 0; })[0]; c.cat = g || exGuessCat(cc + ' ' + c.pname) || '기타'; }
    if (!(total > 0)) { c._warn.push('금액 없음'); c.sel = false; }
    if (S.ex.some(function (x) { return live(x) && x.date === c.date && Math.round(num(x.sup) + num(x.tax)) === total && (!c.pname || !x.pname || nmNorm(x.pname) === nmNorm(c.pname)); })) { c._dup = 1; c.sel = false; }
    return c;
  }

  // 엑셀 한 시트 → 후보
  function smSheet(rows, fname, sheetName) {
    rows = (rows || []).filter(function (r) { return r && r.some(function (v) { return cellStr(v); }); });
    if (!rows.length) return [];
    var f = smFind(rows), m = f ? f.m : {}, body = f ? rows.slice(f.i + 1) : [];
    var hint = String(sheetName || '') + ' ' + String(fname || '');
    // 0) 홈택스 전자세금계산서 목록(매출·매입) → 거래명세서·입고
    var hx = smHometax(rows, fname, hint); if (hx) return hx;
    // 1) 은행 거래내역 → 은행 맞추기로
    if (!(m.name != null && m.qty != null)) { var bt = parseBank(rows); if (bt && bt.length && m.merchant == null && m.cat == null && (m.pname == null || /입금|출금|잔액/.test(rows[f ? f.i : 0].map(cellStr).join(' ')))) return [{t: 'note', kind: 'bank', n: bt.length, _file: fname}]; }
    // 2) 품목이 있는 목록 → 전표 여러 건
    if (f && m.name != null && (m.qty != null || m.price != null) && (m.pname != null || m.date != null) && m.pname != null) {
      var groups = {}, order = [];
      body.forEach(function (r) {
        var memo = m.memo != null ? cellStr(r[m.memo]) : ''; if (isEx(memo)) return;
        var nm = cellStr(r[m.name]); if (!nm || /^(합계|소계|총계)$/.test(nm.replace(/\s/g, ''))) return;
        var d = m.date != null ? toDate(r[m.date]) : '', pn = m.pname != null ? cellStr(r[m.pname]) : '', no = m.no != null ? cellStr(r[m.no]) : '';
        var key = no || (d + '|' + pn); if (!groups[key]) { groups[key] = {type: smTypeOf(m.type != null ? cellStr(r[m.type]) : '', hint) || 'stmt', date: d, pname: pn, brn: m.brn != null ? cellStr(r[m.brn]) : '', lines: [], memo: memo, _file: fname, _how: 'xlsx', tax: 0, sup: 0}; order.push(key); }
        var g = groups[key], qty = m.qty != null ? amt(r[m.qty]) : 0, price = m.price != null ? amt(r[m.price]) : 0, sup = m.sup != null ? amt(r[m.sup]) : 0;
        if (!qty && price && sup) qty = Math.round(sup / price * 1000) / 1000; if (!qty) qty = 1; if (!price && sup) price = sup / qty;
        if (m.tax != null) g.tax += amt(r[m.tax]); g.sup += sup || qty * price;
        g.lines.push({name: nm, spec: m.spec != null ? cellStr(r[m.spec]) : '', qty: qty, price: price});
      });
      return order.map(function (k) { var g = groups[k]; if (m.tax != null) g.vat = g.tax === 0 ? 'none' : 'ex'; return smDoc(g); });
    }
    // 3) 비용 목록 (항목·계정 칸이 있으면)
    if (f && m.cat != null && (m.total != null || m.sup != null) && m.qty == null) {
      return body.map(function (r) { var memo = m.memo != null ? cellStr(r[m.memo]) : ''; if (isEx(memo)) return null; var a = amt(r[m.total != null ? m.total : m.sup]); if (m.total == null && m.tax != null) a += amt(r[m.tax]); if (!a) return null;
        var pr = m.proof != null ? proofOf(cellStr(r[m.proof])) : ''; return smEx({side: /매출/.test(cellStr(r[m.cat])) ? 'sale' : 'buy', kind: pr || 'card', date: toDate(r[m.date]) || today(), cat: cellStr(r[m.cat]), pname: m.pname != null ? cellStr(r[m.pname]) : (m.merchant != null ? cellStr(r[m.merchant]) : ''), total: a, tax: m.tax != null ? amt(r[m.tax]) : null, memo: memo, _file: fname, _how: 'xlsx'}); }).filter(Boolean);
    }
    // 4) 카드 이용내역 → 비용 (승인취소는 원래 승인과 짝지어 둘 다 뺌)
    if (f && m.merchant != null && (m.total != null || m.sup != null)) {
      var rowsC = body.map(function (r) { var d = toDate(r[m.date]), a = amt(r[m.total != null ? m.total : m.sup]); if (!d || !a) return null; var txt = r.map(cellStr).join(' '); return {r: r, d: d, a: a, cancel: a < 0 || /취소/.test(txt), pn: cellStr(r[m.merchant])}; }).filter(Boolean);
      rowsC.filter(function (x) { return x.cancel; }).forEach(function (cx) { var o = rowsC.filter(function (x) { return !x.cancel && !x.gone && x.pn === cx.pn && Math.abs(x.a) === Math.abs(cx.a); })[0]; if (o) o.gone = true; });
      return rowsC.filter(function (x) { return !x.cancel && !x.gone; }).map(function (x) { var r = x.r, pr = m.proof != null ? proofOf(cellStr(r[m.proof])) : '';
        return smEx({side: 'buy', kind: pr || 'card', date: x.d, pname: x.pn, total: x.a, tax: m.tax != null ? amt(r[m.tax]) : null, cat: m.cat != null ? cellStr(r[m.cat]) : '', memo: m.memo != null ? cellStr(r[m.memo]) : '', _file: fname, _how: 'xlsx'}); });
    }
    // 5) 수금·지급 목록
    if (f && m.pname != null && (m.total != null || m.sup != null) && m.qty == null && m.name == null) {
      var amtCol = m.total != null ? m.total : m.sup;
      if (m.brn != null && m.date == null && (m.type == null)) { /* 거래처 목록일 수 있음 → 아래 6) */ } else
      return body.map(function (r) { var memo = m.memo != null ? cellStr(r[m.memo]) : ''; if (isEx(memo)) return null; var a = amt(r[amtCol]); if (!a) return null; var ty = m.type != null ? cellStr(r[m.type]) : '';
        var out = /지급|출금|지출|매입|out/i.test(ty) || (!ty && a < 0) || (!ty && /지급/.test(hint));
        return smPay({kind: out ? 'out' : 'in', date: toDate(r[m.date]) || today(), pname: cellStr(r[m.pname]), amt: a, method: m.proof != null ? (cellStr(r[m.proof]) || '계좌이체') : '계좌이체', memo: memo, brn: m.brn != null ? cellStr(r[m.brn]) : '', _file: fname, _how: 'xlsx'}); }).filter(Boolean);
    }
    // 6) 거래처 목록
    var ps = rowsToPartners(rows).filter(function (o) { return o.name && (o.brn || o.ceo || o.tel || o.addr || o.biz); });
    if (ps.length && !(f && (m.qty != null || m.total != null || m.sup != null))) return ps.slice(0, 1000).map(function (o) { var c = cleanP(o); c.t = 'partner'; c.sel = !c._dup; c._file = fname; c._how = 'xlsx'; return c; });
    // 7) 견적서·거래명세서·발주서 양식 한 장
    var gd = smGrid(rows, fname, hint); if (gd) return [gd];
    return [{t: 'note', kind: 'unknown', _file: fname + (sheetName ? ' · ' + sheetName : '')}];
  }
  function smHometax(rows, fname, hint) {
    var hi = -1, H = null;
    for (var i = 0; i < Math.min(rows.length, 30); i++) { var hs = rows[i].map(function (v) { return cellStr(v).replace(/\s/g, ''); }); var a = hs.findIndex(function (h) { return /^공급자(사업자)?등록번호$/.test(h); }), b = hs.findIndex(function (h) { return /^공급받는자(사업자)?등록번호$/.test(h); }); if (a >= 0 && b >= 0) { hi = i; H = {hs: hs, a: a, b: b}; break; } }
    if (hi < 0) return null;
    var hs = H.hs; function col(re, from) { for (var j = from || 0; j < hs.length; j++) if (re.test(hs[j])) return j; return -1; }
    var c = {date: col(/^작성일자$/), no: col(/^승인번호$/), sn: col(/^상호$/, H.a), rn: col(/^상호$/, H.b), sup: col(/^공급가액$/), tax: col(/^세액$/), tot: col(/^합계금액$/), item: col(/^품목명$/), spec: col(/^품목규격$/), qty: col(/^품목수량$/), price: col(/^품목단가$/), isup: col(/^품목공급가액$/)};
    var ob = brnDigits(S.meta.brn), out = [], guess = false;
    if (ob.length !== 10) { // 우리 사업자번호가 없으면: 모든 줄에 나오는 번호가 우리 회사
      var cnt = {}, n = 0; rows.slice(hi + 1).forEach(function (r) { var a = brnDigits(r[H.a]), b = brnDigits(r[H.b]); if (!a && !b) return; n++; if (a) cnt[a] = (cnt[a] || 0) + 1; if (b && b !== a) cnt[b] = (cnt[b] || 0) + 1; });
      var all = Object.keys(cnt).filter(function (k) { return cnt[k] === n; }); if (n >= 2 && all.length === 1) { ob = all[0]; guess = true; }
    }
    rows.slice(hi + 1).forEach(function (r) {
      var sb = brnDigits(r[H.a]), rb = brnDigits(r[H.b]), d = toDate(r[c.date]); if (!d || (!sb && !rb)) return;
      var sale = ob.length === 10 ? sb === ob : !/매입/.test(hint), w = [];
      if (ob.length !== 10) w.push('매출·매입 확인(설정에 우리 사업자번호를 넣으면 자동)'); else if (guess) w.push('우리 회사 ' + brnFmt(ob) + '로 판단');
      var sup = amt(r[c.sup]), tax = c.tax >= 0 ? amt(r[c.tax]) : 0, q = c.qty >= 0 ? amt(r[c.qty]) : 0, pr = c.price >= 0 ? amt(r[c.price]) : 0, nm = c.item >= 0 ? cellStr(r[c.item]) : '';
      var lines = nm && q && pr && Math.abs(q * pr - sup) <= Math.max(2, sup * 0.01) ? [{name: nm, spec: c.spec >= 0 ? cellStr(r[c.spec]) : '', qty: q, price: pr}] : [{name: (nm || '세금계산서 품목') + (nm ? ' 외' : ''), spec: '', qty: 1, price: sup}];
      out.push(smDoc({type: sale ? 'stmt' : 'rcpt', date: d, pname: cellStr(r[sale ? c.rn : c.sn]), brn: sale ? rb : sb, vat: tax === 0 ? 'none' : 'ex', lines: lines, memo: '세금계산서 ' + (c.no >= 0 ? cellStr(r[c.no]) : ''), _file: fname, _how: 'xlsx', _warn: w}));
    });
    return out;
  }
  // 양식형 문서(칸이 흩어진 엑셀) → 전표 1건
  function smGrid(rows, fname, hint) {
    var hi = -1, m = null;
    for (var i = 0; i < Math.min(rows.length, 80); i++) { var x = smHead(rows[i]); if (x.name != null && (x.qty != null || x.price != null || x.sup != null)) { hi = i; m = x; break; } }
    if (hi < 0) return null;
    var lines = [], end = rows.length, blank = 0;
    for (var k = hi + 1; k < rows.length; k++) { var r = rows[k], joined = r.map(cellStr).join('').replace(/\s/g, '');
      if (/^(합계|소계|총계|계|합계금액|공급가액|이하여백|총합계)/.test(joined) || /이하여백/.test(joined)) { end = k; break; }
      var nm = cellStr(r[m.name]); if (!nm) { if (++blank > 6) { end = k; break; } continue; } blank = 0;
      var qty = m.qty != null ? amt(r[m.qty]) : 0, price = m.price != null ? amt(r[m.price]) : 0, sup = m.sup != null ? amt(r[m.sup]) : 0;
      if (!qty && price && sup) qty = Math.round(sup / price * 1000) / 1000; if (!qty && (price || sup)) qty = 1; if (!price && sup && qty) price = sup / qty;
      if (!price && !sup) continue;
      lines.push({name: nm, spec: m.spec != null ? cellStr(r[m.spec]) : '', qty: qty, price: price, sup: sup});
    }
    var txt = rows.slice(0, hi).map(function (r) { return r.map(cellStr).filter(Boolean).join(' '); }).join('\n') + '\n' + rows.slice(end, end + 12).map(function (r) { return r.map(cellStr).filter(Boolean).join(' '); }).join('\n');
    var h = smHeadInfo(txt, hint);
    var c = smDoc({type: h.type || smTypeOf('', hint) || 'stmt', date: h.date, pname: h.pname, brn: h.brn, vat: smVat(lines, h), lines: lines, _file: fname, _how: 'xlsx', _warn: h.warn});
    return c;
  }
  // 문서 머리말(제목·날짜·상대방·합계) 읽기 — 엑셀 칸을 이은 글자, PDF 글자, 사진 인식 글자 공통
  function smHeadInfo(text, hint) {
    var t = String(text || ''), flat = t.replace(/[ \t]+/g, ' '), out = {warn: []};
    out.type = smTypeOf(t.slice(0, 400), '') || smTypeOf(t, '') || smTypeOf('', hint);
    var dm = /(작\s*성|발\s*행|견\s*적|거\s*래|발\s*주|입\s*고|일\s*자|날\s*짜|년\s*월\s*일)[^\n\d]{0,12}((?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2})/.exec(flat) || /((?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2})/.exec(flat);
    if (dm) out.date = toDate((dm[2] || dm[1]).replace(/\s/g, '').replace(/[년월]/g, '-').replace(/일/g, ''));
    // 사업자번호들(나온 순서)
    var brns = [], seen = {}; var bre = /(^|\D)(\d{3}\s*[-–—]\s*\d{2}\s*[-–—]\s*\d{5}|\d{10})(?!\d)/g, bm; while ((bm = bre.exec(flat))) { var bd = bm[2].replace(/\D/g, ''); if (brnOk(bd) && !seen[bd]) { seen[bd] = 1; brns.push(bd); } }
    // 상호들(나온 순서)
    var names = [], re = /상\s*호(?:\s*\(\s*법\s*인\s*명\s*\))?\s*[:：]?\s*([^\n]+?)(?=\s*(?:성\s*명|대\s*표|등\s*록\s*번\s*호|주\s*소|사\s*업\s*장|업\s*태|종\s*목|전\s*화|T\s*E\s*L|팩\s*스|상\s*호|$))/gim, mm;
    while ((mm = re.exec(t)) && names.length < 4) { var v = mm[1].replace(/[|｜]/g, ' ').replace(/\s{2,}/g, ' ').trim(); if (v && v.length <= 40 && /[가-힣A-Za-z]/.test(v)) names.push(v); }
    var to = /([가-힣A-Za-z0-9()㈜&.\- ]{2,30}?)\s*(귀하|귀중|님\s*께|님 앞)/.exec(flat);
    var parties = []; for (var i = 0; i < Math.max(names.length, brns.length); i++) parties.push({name: names[i] || '', brn: brns[i] || ''});
    var ob = brnDigits(S.meta.brn), on = nmNorm(S.meta.name);
    function isUs(p) { return (ob.length === 10 && p.brn === ob) || (on.length >= 2 && p.name && nmNorm(p.name) === on); }
    var usI = -1; parties.forEach(function (p, i) { if (usI < 0 && isUs(p)) usI = i; });
    var other = parties.filter(function (p, i) { return i !== usI && (p.name || p.brn); });
    var pick = null, side = '';
    if (usI >= 0) { pick = other[0] || null; side = usI === 0 ? (out.type === 'po' ? 'buy' : 'sale') : (out.type === 'po' ? 'sale' : 'buy'); if (usI !== 0 && out.type === 'po') { out.type = 'stmt'; out.warn.push('받은 발주서 — 종류 확인'); } }
    if (to) to[1] = to[1].replace(/^.*(수\s*신|공\s*급\s*받\s*는\s*자|상\s*호|고\s*객|받\s*는\s*분)\s*[:：]?\s*/, '').trim();
    if (usI >= 0 && pick) {} else if (to && to[1].length >= 2 && !isUs({name: to[1], brn: ''})) { pick = {name: to[1].trim(), brn: ''}; side = out.type === 'po' ? 'buy' : 'sale'; var same = parties.filter(function (p) { return p.name && nmNorm(p.name) === nmNorm(pick.name); })[0]; if (same) pick.brn = same.brn; }
    else if (parties.length >= 2) { pick = parties[1]; out.warn.push('거래처 확인'); }
    else if (parties.length) { pick = parties[0]; out.warn.push('거래처 확인'); }
    if (pick) { out.pname = pick.name; out.brn = pick.brn ? brnFmt(pick.brn) : ''; if (!pick.name && pick.brn) { var ex = S.partners.filter(function (x) { return live(x) && brnDigits(x.brn) === pick.brn; })[0]; if (ex) out.pname = ex.name; } }
    if (side === 'buy' && out.type === 'stmt') out.type = 'rcpt';
    if (side === 'buy' && out.type === 'quote') { out.type = 'po'; out.warn.push('받은 견적서 → 발주서로 저장할지 확인'); }
    function money(re2) { var x = re2.exec(flat); return x ? amt(x[1]) : 0; }
    out.sup = money(/공\s*급\s*가\s*액(?:\s*합\s*계)?[^\d\n]{0,12}([\d,]{3,})/); out.tax = money(/세\s*액(?:\s*합\s*계)?[^\d\n]{0,12}([\d,]{2,})/); out.total = money(/(?:합\s*계\s*금\s*액|총\s*합\s*계|청\s*구\s*금\s*액|총\s*액|받\s*으\s*실\s*금\s*액)[^\d\n]{0,16}([\d,]{3,})/) || money(/합\s*계[^\d\n]{0,16}([\d,]{3,})/);
    out.free = /면\s*세/.test(flat) && !/과\s*세/.test(flat);
    return out;
  }
  function smVat(lines, h) {
    if (h.free) return 'none';
    var base = 0; lines.forEach(function (l) { base += num(l.qty) * num(l.price); });
    if (!base) return 'ex';
    if (h.tax === 0 && h.sup && Math.abs(h.sup - base) <= Math.max(2, base * 0.01) && h.total && Math.abs(h.total - base) <= Math.max(2, base * 0.01)) return 'none';
    if (h.sup && Math.abs(h.sup - base) <= Math.max(2, base * 0.01)) return h.tax === 0 && h.total && Math.abs(h.total - base) <= Math.max(2, base * 0.01) ? 'none' : 'ex';
    if (h.total && Math.abs(h.total - base) <= Math.max(2, base * 0.01) && h.tax > 0) return 'in';
    return 'ex';
  }
  // PDF·사진 글자 → 품목 줄
  function smTextLines(text) {
    var L = String(text || '').split(/\n/).map(function (l) { return l.replace(/[|｜]/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean), out = [], on = false;
    for (var i = 0; i < L.length; i++) { var l = L[i], f = l.replace(/\s/g, '');
      if (!on) { if (/품명|품목|상품명|내역/.test(f) && /수량|단가|금액/.test(f)) on = true; continue; }
      if (/^(합계|소계|총계|계|공급가액|이하여백|합계금액|총합계)/.test(f) || /이하여백/.test(f)) break;
      var tk = l.split(' '), nums = []; while (tk.length && /^-?[\d,]+(\.\d+)?원?$/.test(tk[tk.length - 1])) nums.unshift(amt(tk.pop()));
      if (tk.length && /^\d{1,3}$/.test(tk[0]) && tk.length > 1) tk.shift();
      var name = tk.join(' ').trim(); if (!name || !nums.length || !/[가-힣A-Za-z]/.test(name)) continue;
      var q = 0, p = 0, ok = false;
      for (var k = 0; k + 2 < nums.length && !ok; k++) { var a = nums[k], b = nums[k + 1], s = nums[k + 2]; if (a > 0 && b > 0 && s > 0 && Math.abs(a * b - s) <= Math.max(2, s * 0.01)) { q = a; p = b; ok = true; } }
      if (!ok) { if (nums.length >= 2 && nums[0] > 0 && nums[0] < 100000) { q = nums[0]; p = nums[1]; } else { q = 1; p = nums[nums.length - 1]; } }
      out.push({name: name, spec: '', qty: q, price: p, _chk: !ok});
    }
    return out;
  }
  function smTextDoc(text, fname, how) {
    var h = smHeadInfo(text, fname), lines = smTextLines(text);
    var w = h.warn.slice(); if (lines.some(function (l) { return l._chk; })) w.push('수량·단가 확인');
    if (!lines.length && (h.sup || h.total)) { lines = [{name: (DOCT[h.type || 'stmt'] || DOCT.stmt).nm + ' 품목', qty: 1, price: h.sup || Math.round(h.total / 1.1)}]; w.push('품목을 읽지 못해 합계로 1줄'); }
    var c = smDoc({type: h.type || 'stmt', date: h.date, pname: h.pname, brn: h.brn, vat: smVat(lines, h), lines: lines, _file: fname, _how: how, _warn: w});
    if (h.sup && Math.abs(smDocTotal(c) - (h.total || h.sup + h.tax)) > Math.max(10, (h.total || 1) * 0.01) && h.total) c._warn.push('합계가 문서(' + won(h.total) + '원)와 다름');
    return c;
  }
  // 영수증·카드전표 글자 → 비용 1건
  function smReceipt(text, fname, how) {
    var t = String(text || ''), flat = t.replace(/[ \t]+/g, ' '), L = flat.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var dm = /((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(flat) || /(?:^|\D)(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?!\d)/.exec(flat);
    var date = dm ? (dm[1].length === 2 ? '20' + dm[1] : dm[1]) + '-' + dm[2].padStart(2, '0') + '-' + dm[3].padStart(2, '0') : '';
    if (date && (+date.slice(5, 7) > 12 || +date.slice(8, 10) > 31)) date = '';
    function lineNum(re, not) { var best = 0; L.forEach(function (l) { var f = l.replace(/\s/g, ''); if (!re.test(f) || (not && not.test(f))) return; (l.match(/\d{1,3}(?:,\d{3})+|\d{3,}/g) || []).forEach(function (s) { var v = amt(s); if (v > best && v < 1e9 && !/^(19|20)\d{6}$/.test(s)) best = v; }); }); return best; }
    var total = lineNum(/합계|결제금액|승인금액|받을금액|청구금액|판매금액|총액|이용금액|총금액|카드결제|결제액/, /받은|거스름|잔돈|공급가|부가세|세액|면세|과세물품|할인/) || lineNum(/금액/, /받은|거스름|잔돈|공급가|부가세|세액|면세|과세물품|할인/);
    if (!total) { (flat.match(/\d{1,3}(?:,\d{3})+/g) || []).forEach(function (s) { var v = amt(s); if (v > total && v < 1e9) total = v; }); }
    var tax = lineNum(/부가세|부가가치세|세액|vat/i, /면세/); if (tax >= total || tax > total * 0.2) tax = 0;
    var mm = /(?:가맹점|상호|매장|점포|판매처)\s*(?:명)?\s*[:：]?\s*([^\n]{2,30})/.exec(flat), pname = mm ? mm[1].replace(/(사업자|대표|전화|주소|tel).*$/i, '').trim() : '';
    if (!pname) { var first = L.filter(function (l) { return /[가-힣]{2,}/.test(l) && !/영수증|매출전표|카드|승인|합계|일시|주소|전화|사업자|대표|부가|금액|고객/.test(l.replace(/\s/g, '')); })[0]; pname = first ? first.slice(0, 30) : ''; }
    var kind = proofOf(flat) || 'card'; if (/현금\s*영수증/.test(flat)) kind = 'cash';
    var w = []; if (!date) w.push('날짜 확인'); if (!pname) w.push('가맹점 확인');
    return smEx({side: 'buy', kind: kind, date: date || today(), pname: pname, total: total, tax: tax || null, vat: !/면\s*세/.test(flat), memo: '', _file: fname, _how: how, _warn: w});
  }
  function smTextKind(t) { var f = String(t || '').replace(/\s/g, '');
    if (/사업자등록증/.test(f) || (/개업연월일/.test(f) && /등록번호/.test(f))) return 'brc';
    if (/견적서|거래명세|발주서|입고|납품서|세금계산서|명세표/.test(f)) return 'doc';
    if (/품명|품목/.test(f) && /수량/.test(f) && /단가/.test(f)) return 'doc';
    return 'rcpt';
  }
  // 표 테두리(긴 가로·세로 선)를 지워 글자 인식을 돕는다
  function deline(c) {
    var x = c.getContext('2d'), w = c.width, h = c.height, im = x.getImageData(0, 0, w, h), d = im.data, dk = new Uint8Array(w * h), i, y, k, run;
    for (i = 0; i < w * h; i++) dk[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) < 150 ? 1 : 0;
    function wipe(p) { d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 255; }
    var minH = Math.max(80, Math.round(w * 0.2)), minV = Math.max(70, Math.round(h * 0.035));
    for (y = 0; y < h; y++) { run = 0; for (k = 0; k <= w; k++) { if (k < w && dk[y * w + k]) run++; else { if (run >= minH) for (var a = k - run; a < k; a++) wipe(y * w + a); run = 0; } } }
    for (k = 0; k < w; k++) { run = 0; for (y = 0; y <= h; y++) { if (y < h && dk[y * w + k]) run++; else { if (run >= minV) for (var b = y - run; b < y; b++) wipe(b * w + k); run = 0; } } }
    x.putImageData(im, 0, 0); return c;
  }
  function smText(file, prog) {
    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    return (isPdf ? pdfText(file, prog, '4') : imgCanvas(file).then(function (c) { return ocr(deline(c), prog, '4').then(function (t) { return {text: t, how: 'ocr'}; }); }))
      .then(function (r) { var k = smTextKind(r.text), how = r.how === 'pdf' ? 'pdf' : 'ocr';
        if (k === 'brc') { var p = cleanP(Object.assign({_kind: 'sale'}, parseBRC(r.text))); p.t = 'partner'; p.sel = !!p.name && !p._dup; p._file = file.name; p._how = how; return [p]; }
        if (k === 'doc') return [smTextDoc(r.text, file.name, how)];
        return [smReceipt(r.text, file.name, how)]; });
  }

  // 화면
  function smartForm(target) {
    SM = {items: [], target: target || '', files: []};
    openModal(dlgHead('파일로 등록', '거래명세서·견적서·발주서·영수증·카드내역·수금 목록·거래처 — 엑셀·PDF·사진') + '<div class="lg-imp">'
      + '<ol class="lg-steps"><li>엑셀(xlsx·xls·CSV), PDF, 사진(JPG·PNG)을 <b>여러 개 한 번에</b> 고르세요. 종류는 자동으로 알아봅니다.</li><li>아래 표에서 거래처·날짜·금액을 확인하고 고친 뒤 저장하세요. 이미 있는 것은 "중복"으로 표시하고 체크를 꺼 둡니다.</li><li>양식이 없으면 <button type="button" class="lg-link" data-act="sm-tpl">등록 양식(.xlsx) 받기</button> — 전표·수금지급·비용 시트가 들어 있습니다.</li></ol>'
      + '<div class="lg-drop" data-drop="sm">' + fileBtn('lg-sm-f', '.xlsx,.xls,.csv,.tsv,.txt,.pdf,image/*', true, '파일 고르기', 'pri') + '<span class="lg-mute">또는 끌어다 놓기 · 휴대폰은 카메라·구글 드라이브에서 고를 수 있습니다 · 파일은 이 브라우저 안에서만 읽고 서버로 보내지 않습니다</span></div>'
      + '<div id="lg-sm-prog" class="lg-prog" hidden><i></i><span></span></div><div id="lg-sm-prev"></div></div>', true);
    var f = $('#lg-sm-f'); f.onchange = function () { if (f.files.length) smFiles(Array.prototype.slice.call(f.files)); f.value = ''; };
    var z = $('.lg-drop'); z.ondragover = function (e) { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = function () { z.classList.remove('on'); }; z.ondrop = function (e) { e.preventDefault(); z.classList.remove('on'); var fs = Array.prototype.slice.call(e.dataTransfer.files || []); if (fs.length) smFiles(fs); };
  }
  function smFiles(files) {
    files = files.slice(0, 30); var pg = $('#lg-sm-prog'), i = 0;
    function bar(t, p) { if (!pg) return; pg.hidden = false; pg.querySelector('i').style.width = Math.max(3, Math.round(p * 100)) + '%'; pg.querySelector('span').textContent = t; }
    function key(c) { return c.t === 'doc' ? 'd|' + c.type + '|' + c.date + '|' + nmNorm(c.pname) + '|' + Math.round(smDocTotal(c)) : c.t === 'pay' ? 'p|' + c.kind + '|' + c.date + '|' + nmNorm(c.pname) + '|' + c.amt : c.t === 'ex' ? 'x|' + c.date + '|' + c.total + '|' + nmNorm(c.pname) : ''; }
    function add(list) { list.forEach(function (c) { var k = key(c); if (k && SM.items.some(function (o) { return key(o) === k; })) { c._dup = c._dup || '앞 파일과 같은 내용'; c.sel = false; } SM.items.push(c); }); smPrev(); }
    function next() {
      if (i >= files.length) { bar('다 읽었습니다 · 파일 ' + files.length + '개', 1); smPrev(); return; }
      var file = files[i], k = i; i++; bar((k + 1) + '/' + files.length + ' ' + file.name + ' 읽는 중…', k / files.length);
      if (file.size > 25 * 1024 * 1024) { add([{t: 'note', kind: 'size', _file: file.name}]); next(); return; }
      var sheet = /\.(xlsx|xls|csv|tsv|txt|htm|html)$/i.test(file.name) || /sheet|excel|csv/.test(file.type);
      var visual = /^image\//.test(file.type) || /\.(pdf|jpe?g|png|webp|bmp|heic)$/i.test(file.name) || file.type === 'application/pdf';
      var job = sheet ? readTable(file).then(function (shs) { var out = []; shs.forEach(function (s) { smSheet(s.rows, file.name, shs.length > 1 ? s.name : '').forEach(function (c) { if (c.kind === 'bank') { c.file = file; } out.push(c); }); }); var real = out.filter(function (c) { return c.t !== 'note' || c.kind !== 'unknown'; }); return real.length ? real : out.slice(0, 1); })
        : visual ? smText(file, function (s, p) { bar((k + 1) + '/' + files.length + ' ' + (OCRST[s] || '처리 중') + ' ' + Math.round(p * 100) + '%', (k + p) / files.length); })
        : Promise.resolve([{t: 'note', kind: 'type', _file: file.name}]);
      job.then(function (list) { add(list.length ? list : [{t: 'note', kind: 'unknown', _file: file.name}]); next(); })
        .catch(function () { add([{t: 'note', kind: 'fail', _file: file.name}]); next(); });
    }
    next();
  }
  var SMNOTE = {bank: '은행 거래내역 파일입니다', unknown: '전표·영수증·목록 형식을 찾지 못했습니다(제목 줄을 확인하세요)', fail: '파일을 읽지 못했습니다', size: '25MB 넘는 파일', type: '엑셀·PDF·사진만 읽을 수 있습니다'};
  function smBadge(c) { var b = c._dup ? '<span class="lg-b gray">중복' + (c._dup !== 1 && c._dup !== true ? ' ' + esc(c._dup) : '') + '</span>' : c.t === 'partner' ? (c.name ? '<span class="lg-b green">새 거래처</span>' : '<span class="lg-b red">상호 없음</span>') : (c.pid || c.t === 'ex' ? '<span class="lg-b green">새로 추가</span>' : c.pname ? '<span class="lg-b blue">새 거래처로 추가</span>' : '<span class="lg-b red">거래처 없음</span>');
    if (c._warn && c._warn.length) b += ' <span class="lg-b amber">' + esc(c._warn.join('·')) + '</span>';
    return b + '<small class="lg-mute">' + esc(c._file || '') + (c._how ? ' · ' + ({xlsx: '엑셀', pdf: 'PDF', ocr: '사진 인식'}[c._how] || '') : '') + '</small>'; }
  function smPrev() {
    var el = $('#lg-sm-prev'); if (!el) return; var I = SM.items;
    if (!I.length) { el.innerHTML = ''; return; }
    var docs = [], pays = [], exs = [], parts = [], notes = [];
    I.forEach(function (c, i) { c._i = i; (c.t === 'doc' ? docs : c.t === 'pay' ? pays : c.t === 'ex' ? exs : c.t === 'partner' ? parts : notes).push(c); });
    var plist = '<datalist id="lg-sm-pl">' + S.partners.filter(live).map(function (x) { return '<option value="' + esc(x.name) + '">'; }).join('') + '</datalist>';
    function inp(c, k, v, w, type) { return '<input data-sm="' + c._i + '" data-k="' + k + '" value="' + esc(v == null ? '' : v) + '"' + (type ? ' type="' + type + '"' : '') + ' style="min-width:' + w + 'px"' + (c._how === 'ocr' || c._how === 'pdf' ? ' class="ocr"' : '') + (k === 'pname' ? ' list="lg-sm-pl"' : '') + '>'; }
    function chk(c) { return '<input type="checkbox" data-sm-sel="' + c._i + '"' + (c.sel ? ' checked' : '') + ' aria-label="선택">'; }
    var nSel = I.filter(function (c) { return c.sel && c.t !== 'note'; }).length;
    var h = '<div class="lg-imp-sum"><b>' + (docs.length + pays.length + exs.length + parts.length) + '건</b>을 읽었습니다 — 전표 <b>' + docs.length + '</b> · 수금·지급 <b>' + pays.length + '</b> · 비용 <b>' + exs.length + '</b> · 거래처 <b>' + parts.length + '</b>' + (notes.length ? ' · 확인 필요 파일 ' + notes.length : '') + '<span class="lg-mute"> — 노란 칸은 사진·PDF에서 읽은 값이니 꼭 확인하세요</span></div>' + plist;
    if (notes.length) h += '<div class="lg-sm-notes">' + notes.map(function (c) { return '<p>' + ico('alert') + '<b>' + esc(c._file) + '</b> — ' + esc(SMNOTE[c.kind] || '확인 필요') + (c.kind === 'bank' ? ' <button type="button" class="lg-btn sm" data-act="sm-bank" data-i="' + c._i + '">은행 내역 맞추기로 열기</button>' : '') + '</p>'; }).join('') + '</div>';
    if (docs.length) h += '<h4 class="lg-sm-h">전표 (견적서·거래명세서·발주서·입고)</h4>' + docs.map(function (c) {
      var tot = smDocTotal(c);
      return '<div class="lg-smc' + (c.sel ? '' : ' off') + '"><div class="lg-smh">' + chk(c) + '<select data-sm="' + c._i + '" data-k="type">' + Object.keys(DOCT).map(function (k) { return '<option value="' + k + '"' + (c.type === k ? ' selected' : '') + '>' + DOCT[k].nm + '</option>'; }).join('') + '</select>'
        + inp(c, 'date', c.date, 130, 'date') + inp(c, 'pname', c.pname, 150) + '<select data-sm="' + c._i + '" data-k="vat"><option value="ex"' + (c.vat === 'ex' ? ' selected' : '') + '>부가세 별도</option><option value="in"' + (c.vat === 'in' ? ' selected' : '') + '>부가세 포함</option><option value="none"' + (c.vat === 'none' ? ' selected' : '') + '>면세</option></select>'
        + '<b class="lg-smt">' + won(tot) + '원</b></div><div class="lg-smb">' + smBadge(c) + '</div>'
        + '<div class="lg-tw"><table class="lg-itbl"><thead><tr><th>품명</th><th>규격</th><th class="n">수량</th><th class="n">단가</th><th class="n">합계</th><th></th></tr></thead><tbody>'
        + c.lines.map(function (l, j) { var x = calcLine(l.qty, l.price, c.vat); return '<tr><td><input data-sm="' + c._i + '" data-ln="' + j + '" data-k="name" value="' + esc(l.name) + '" style="min-width:150px"' + (c._how !== 'xlsx' ? ' class="ocr"' : '') + '></td><td><input data-sm="' + c._i + '" data-ln="' + j + '" data-k="spec" value="' + esc(l.spec) + '" style="min-width:70px"></td><td><input data-sm="' + c._i + '" data-ln="' + j + '" data-k="qty" value="' + l.qty + '" inputmode="decimal" style="min-width:60px;text-align:right"></td><td><input data-sm="' + c._i + '" data-ln="' + j + '" data-k="price" value="' + l.price + '" inputmode="decimal" style="min-width:90px;text-align:right"></td><td class="n">' + won(x.sup + x.tax) + '</td><td><button type="button" class="lg-x" data-act="sm-rm" data-i="' + c._i + '" data-j="' + j + '" aria-label="줄 삭제">×</button></td></tr>'; }).join('')
        + '</tbody></table></div><button type="button" class="lg-link" data-act="sm-add" data-i="' + c._i + '">+ 품목 줄 추가</button></div>';
    }).join('');
    if (pays.length) h += '<h4 class="lg-sm-h">수금·지급</h4><div class="lg-tw imp"><table class="lg-itbl"><thead><tr><th></th><th>상태</th><th>구분</th><th>날짜</th><th>거래처</th><th class="n">금액</th><th>방법</th><th>메모</th></tr></thead><tbody>' + pays.map(function (c) {
      return '<tr' + (c.sel ? '' : ' class="off"') + '><td>' + chk(c) + '</td><td class="st">' + smBadge(c) + '</td><td><select data-sm="' + c._i + '" data-k="kind"><option value="in"' + (c.kind === 'in' ? ' selected' : '') + '>수금</option><option value="out"' + (c.kind === 'out' ? ' selected' : '') + '>지급</option></select></td><td>' + inp(c, 'date', c.date, 130, 'date') + '</td><td>' + inp(c, 'pname', c.pname, 140) + '</td><td>' + inp(c, 'amt', c.amt, 100) + '</td><td><select data-sm="' + c._i + '" data-k="method">' + ['계좌이체', '현금', '카드', '어음', '기타'].map(function (x) { return '<option' + (c.method === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td><td>' + inp(c, 'memo', c.memo, 140) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (exs.length) h += '<h4 class="lg-sm-h">비용·영수증 · 카드·현금 매출</h4><div class="lg-tw imp"><table class="lg-itbl"><thead><tr><th></th><th>상태</th><th>날짜</th><th>구분</th><th>증빙</th><th>항목</th><th>거래처·가맹점</th><th class="n">금액(부가세 포함)</th><th>부가세</th><th>메모</th></tr></thead><tbody>' + exs.map(function (c) {
      return '<tr' + (c.sel ? '' : ' class="off"') + '><td>' + chk(c) + '</td><td class="st">' + smBadge(c) + '</td><td>' + inp(c, 'date', c.date, 130, 'date') + '</td><td><select data-sm="' + c._i + '" data-k="side"><option value="buy"' + (c.side === 'buy' ? ' selected' : '') + '>비용</option><option value="sale"' + (c.side === 'sale' ? ' selected' : '') + '>매출</option></select></td><td><select data-sm="' + c._i + '" data-k="kind">' + ['card', 'cash', 'tax', 'none'].map(function (k) { return '<option value="' + k + '"' + (c.kind === k ? ' selected' : '') + '>' + EXK[k] + '</option>'; }).join('') + '</select></td>'
        + '<td>' + (c.side === 'buy' ? '<select data-sm="' + c._i + '" data-k="cat">' + EXCAT.map(function (x) { return '<option' + (c.cat === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' : '<span class="lg-mute">매출</span>') + '</td><td>' + inp(c, 'pname', c.pname, 130) + '</td><td>' + inp(c, 'total', c.total, 100) + '</td><td><label class="lg-chk sm"><input type="checkbox" data-sm="' + c._i + '" data-k="vat"' + (c.vat ? ' checked' : '') + '><span>포함</span></label></td><td>' + inp(c, 'memo', c.memo, 120) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (parts.length) h += '<h4 class="lg-sm-h">거래처</h4><div class="lg-tw imp"><table class="lg-itbl"><thead><tr><th></th><th>상태</th><th>상호</th><th>사업자번호</th><th>대표자</th><th>전화</th><th>주소</th></tr></thead><tbody>' + parts.map(function (c) {
      return '<tr' + (c.sel ? '' : ' class="off"') + '><td>' + chk(c) + '</td><td class="st">' + (c._dup ? '<span class="lg-b gray">있음 → 빈 칸 채움</span><small class="lg-mute">' + esc(c._file || '') + '</small>' : smBadge(c)) + '</td><td>' + inp(c, 'name', c.name, 130) + '</td><td>' + inp(c, 'brn', c.brn, 110) + '</td><td>' + inp(c, 'ceo', c.ceo, 70) + '</td><td>' + inp(c, 'tel', c.tel, 110) + '</td><td>' + inp(c, 'addr', c.addr, 200) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button type="button" class="lg-btn pri" data-act="sm-go"' + (nSel ? '' : ' disabled') + '>' + ico('check') + '선택한 ' + nSel + '건 저장</button></div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-sm]').forEach(function (x) { x.onchange = function () {
      var c = SM.items[+x.getAttribute('data-sm')], k = x.getAttribute('data-k'), ln = x.getAttribute('data-ln'), v = x.type === 'checkbox' ? x.checked : x.value;
      if (ln != null) { var l = c.lines[+ln]; l[k] = k === 'qty' || k === 'price' ? num(v) : v; }
      else if (k === 'amt' || k === 'total') c[k] = Math.round(Math.abs(num(v)));
      else c[k] = v;
      if (k === 'pname' || k === 'name') { if (c.t === 'partner') { var p = cleanP(c); Object.assign(c, {_dup: p._dup, _warn: p._warn}); } else c.pid = smPid(c.pname, c.brn); }
      if (c.t === 'doc' && k === 'type' && c._warn) c._warn = c._warn.filter(function (w) { return !/발주서로 저장/.test(w); });
      if (k === 'side' && v === 'buy' && !c.cat) c.cat = '기타';
      if (k === 'total' && c.t === 'ex') c.tax = null;
      smPrev(); }; });
    el.querySelectorAll('[data-sm-sel]').forEach(function (x) { x.onchange = function () { SM.items[+x.getAttribute('data-sm-sel')].sel = x.checked; smPrev(); }; });
  }
  function smGo() {
    var made = {doc: 0, pay: 0, ex: 0, partner: 0, np: 0}, newP = {};
    function ensureP(name, brn, kind) {
      var id = smPid(name, brn); if (id) return byId('partners', id); var k = nmNorm(name); if (newP[k]) return newP[k];
      var d = brnDigits(brn), rec = {id: uid('C'), kind: kind, name: String(name).trim().slice(0, 60), brn: d.length === 10 ? brnFmt(d) : '', ceo: '', contact: '', tel: '', email: '', addr: '', term: 30, memo: '파일로 등록', st: '', at: today(), biz: '', item: ''};
      S.partners.push(rec); touch('partners', rec); newP[k] = rec; made.np++; return rec;
    }
    var bad = SM.items.filter(function (c) { return c.sel && ((c.t === 'doc' && (!c.pname || !c.lines.some(function (l) { return l.name && num(l.qty) > 0; }))) || (c.t === 'pay' && (!c.pname || !(c.amt > 0))) || (c.t === 'ex' && !(c.total > 0)) || (c.t === 'partner' && !c.name)); })[0];
    if (bad) { toast('체크한 줄 중 거래처·품목·금액이 비어 있는 것이 있습니다. 채우거나 체크를 꺼 주세요.', true); return; }
    var batchDocs = [];
    SM.items.forEach(function (c) {
      if (!c.sel || c.t !== 'doc') return;
      batchDocs.push({type: c.type, lines: (c.lines || []).filter(function (l) { return String(l.name || '').trim() && num(l.qty) > 0; }).map(function (l) {
        var mp = S.products.filter(function (x) { return live(x) && x.name === String(l.name).trim(); })[0];
        return {prod: mp ? mp.id : '', name: String(l.name).trim(), qty: num(l.qty)};
      })});
    });
    if (!confirmStock(stockShortfallsBatch(batchDocs))) return;
    SM.items.forEach(function (c) {
      if (!c.sel) return;
      if (c.t === 'partner') { if (c._dup) { var x = byId('partners', c._dup), ch = 0; ['brn', 'ceo', 'biz', 'item', 'tel', 'email', 'addr'].forEach(function (k) { if (!x[k] && c[k]) { x[k] = c[k]; ch++; } }); if (ch) touch('partners', x); return; }
        var pr = {id: uid('C'), kind: c.kind || 'sale', name: c.name, brn: c.brn, ceo: c.ceo, contact: c.contact || '', tel: c.tel, email: c.email || '', addr: c.addr, term: c.term || 30, memo: c.memo || '', st: '', at: today(), biz: c.biz || '', item: c.item || ''}; S.partners.push(pr); touch('partners', pr); made.partner++; return; }
      if (c.t === 'doc') {
        var side = DOCT[c.type].side, p = ensureP(c.pname, c.brn, side === 'buy' ? 'buy' : 'sale'), date = c.date || today(), vat = c.vat;
        var rec = {id: uid('D'), type: c.type, no: nextNo(c.type, date), st: '', src: ''}, s1 = 0, s2 = 0;
        var L = c.lines.filter(function (l) { return String(l.name || '').trim() && num(l.qty) > 0; }).map(function (l, i) {
          var cc = calcLine(l.qty, l.price, vat), mp = S.products.filter(function (x) { return live(x) && x.name === String(l.name).trim(); })[0]; s1 += cc.sup; s2 += cc.tax;
          return {did: rec.id, n: i + 1, prod: mp ? mp.id : '', name: String(l.name).trim(), spec: l.spec || '', qty: num(l.qty), price: Math.round(num(l.price)), sup: cc.sup, tax: cc.tax}; });
        rec.date = date; rec.pid = p.id; rec.pname = p.name; rec.vat = vat; rec.sup = s1; rec.tax = s2; rec.total = s1 + s2; rec.memo = (c.memo ? c.memo + ' · ' : '') + '파일: ' + String(c._file || '').slice(0, 60);
        rec.due = c.type === 'stmt' ? addDays(date, num(p.term) || 0) : '';
        S.docs.push(rec); S.lines = S.lines.concat(L); touch('docs', rec); touch('lines', rec.id); made.doc++; return; }
      if (c.t === 'pay') { var pp = ensureP(c.pname, '', c.kind === 'out' ? 'buy' : 'sale'), y = {id: uid('Y'), kind: c.kind, st: '', did: '', pid: pp.id, pname: pp.name, amt: c.amt, date: c.date || today(), method: c.method || '계좌이체', memo: (c.memo ? c.memo + ' · ' : '') + '파일: ' + String(c._file || '').slice(0, 60)};
        S.pays.push(y); touch('pays', y); made.pay++; return; }
      if (c.t === 'ex') { var sp = c.tax != null && c.vat && c.tax > 0 && c.tax < c.total ? {sup: c.total - c.tax, tax: c.tax} : splitVat(c.total, c.vat), side2 = c.side === 'sale' ? 'sale' : 'buy';
        var e = {id: uid('X'), side: side2, st: '', date: c.date || today(), kind: side2 === 'sale' && c.kind === 'tax' ? 'card' : c.kind, cat: side2 === 'sale' ? (c.kind === 'cash' ? '현금영수증 매출' : c.kind === 'none' ? '현금 매출' : '카드 매출') : (c.cat || '기타'), pname: c.pname, sup: sp.sup, tax: sp.tax,
          ded: side2 === 'buy' ? (sp.tax && c.kind !== 'none' && !NODED[c.cat] ? 'y' : (sp.tax ? 'n' : '')) : '', memo: (c.memo ? c.memo + ' · ' : '') + '파일: ' + String(c._file || '').slice(0, 60)};
        S.ex.push(e); touch('ex', e); made.ex++; }
    });
    var n = made.doc + made.pay + made.ex + made.partner;
    if (!n) { toast('저장할 것이 없습니다. 체크를 확인하세요.', true); return; }
    closeModal(); commit();
    toast('저장했습니다 — 전표 ' + made.doc + ' · 수금·지급 ' + made.pay + ' · 비용 ' + made.ex + ' · 거래처 ' + (made.partner + made.np) + (made.np ? '(새로 ' + made.np + ')' : ''));
    ev('smart_import', [made.doc, made.pay, made.ex, made.partner].join('-'));
  }
  function smTemplate() {
    load('xlsx').then(function () {
      var X = window.XLSX, wb = X.utils.book_new(), d = today();
      function sh(name, rows, w) { var ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = w.map(function (x) { return {wch: x}; }); X.utils.book_append_sheet(wb, ws, name); }
      sh('전표', [['종류', '날짜', '문서번호', '거래처', '사업자번호', '품명', '규격', '수량', '단가', '메모'], ['거래명세서', d, 'A-1', '한빛상사(주)', '124-81-00998', '볼펜', '0.7mm', 100, 500, '예시 — 이 줄은 지우고 쓰세요'], ['거래명세서', d, 'A-1', '한빛상사(주)', '124-81-00998', '노트', 'A4', 20, 1500, '예시'], ['견적서', d, 'B-1', '바다식품', '', '포장 박스', '대', 50, 1200, '예시'], ['발주서', d, 'C-1', '대한포장', '', '에어캡', '1롤', 10, 18000, '예시']], [11, 12, 10, 16, 14, 14, 9, 7, 10, 22]);
      sh('수금지급', [['구분', '날짜', '거래처', '금액', '방법', '메모'], ['수금', d, '한빛상사(주)', 55000, '계좌이체', '예시 — 이 줄은 지우고 쓰세요'], ['지급', d, '대한포장', 198000, '계좌이체', '예시']], [8, 12, 16, 12, 10, 26]);
      sh('비용', [['날짜', '항목', '거래처', '합계(부가세 포함)', '세액', '증빙', '메모'], [d, '통신비', 'KT', 55000, 5000, '카드', '예시 — 이 줄은 지우고 쓰세요'], [d, '소모품비', '문구점', 22000, '', '현금영수증', '예시']], [12, 12, 14, 11, 9, 10, 26]);
      sh('안내', [['도구박스 장부 — 파일로 등록 양식'], [''], ['1. 쓰는 시트만 채우면 됩니다. 메모에 "예시"라고 적힌 줄은 건너뜁니다.'], ['2. 전표: 같은 문서번호(없으면 같은 날짜+거래처)의 줄은 한 장의 전표로 묶습니다. 종류: 견적서·거래명세서·발주서·입고'], ['3. 단가는 부가세 별도 금액입니다. 거래처가 장부에 없으면 새로 만듭니다.'], ['4. 수금지급: 구분에 수금(받은 돈) 또는 지급(준 돈)'], ['5. 비용: 금액은 부가세 포함 금액. 세액을 비우면 10%로 나눕니다. 증빙: 카드·현금영수증·세금계산서·없음'], ['6. 카드사 이용내역 엑셀, 견적서·거래명세서 양식 엑셀, PDF, 사진도 그대로 올려도 됩니다.']], [90]);
      X.writeFile(wb, '도구박스장부_파일로등록_양식.xlsx');
    }).catch(function () { toast('엑셀 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }

  // ---------- 거래처 한 번에 등록 (엑셀 양식·CSV·붙여넣기·사업자등록증 여러 장) ----------
  var PCOLS = [['name', '상호 *'], ['kind', '구분'], ['brn', '사업자등록번호'], ['ceo', '대표자'], ['biz', '업태'], ['item', '종목'], ['contact', '담당자'], ['tel', '전화'], ['email', '이메일'], ['addr', '주소'], ['term', '결제기한(일)'], ['memo', '메모']];
  var PALIAS = {상호: 'name', 회사명: 'name', 거래처: 'name', 거래처명: 'name', 업체명: 'name', 상호명: 'name', '법인명(단체명)': 'name', 법인명: 'name', 구분: 'kind', 거래구분: 'kind', 사업자번호: 'brn', 사업자등록번호: 'brn', 등록번호: 'brn', 대표자: 'ceo', 대표: 'ceo', 대표자명: 'ceo', 성명: 'ceo',
    업태: 'biz', 종목: 'item', 담당자: 'contact', 담당: 'contact', 전화: 'tel', 전화번호: 'tel', 연락처: 'tel', 휴대폰: 'tel', 핸드폰: 'tel', 이메일: 'email', 메일: 'email', email: 'email', 주소: 'addr', 사업장주소: 'addr', 사업장소재지: 'addr', 소재지: 'addr', 결제기한: 'term', '결제기한(일)': 'term', 결제조건: 'term', 메모: 'memo', 비고: 'memo'};
  function kindOf(v) { v = String(v || ''); return /둘|both|매출.*매입|매입.*매출|양/.test(v) ? 'both' : /매입|구매|공급|buy/i.test(v) ? 'buy' : 'sale'; }
  function googleContactsRows(rows) { // 구글 주소록 내보내기(Google CSV, 영어·한국어 제목) → 거래처 후보
    var hi = -1, head = null, i;
    for (i = 0; i < Math.min(rows.length, 8); i++) {
      var h = rows[i].map(function (c) { return cellStr(c); });
      var blob = h.join('\n').toLowerCase();
      if (blob.indexOf('e-mail 1 - value') >= 0 || blob.indexOf('organization 1 - name') >= 0 || blob.indexOf('phone 1 - value') >= 0 || blob.indexOf('이메일 1 - 값') >= 0 || blob.indexOf('조직 1 - 이름') >= 0) { hi = i; head = h; break; }
    }
    if (!head) return null;
    function col(res) { for (var c = 0; c < head.length; c++) if (res.test(head[c])) return c; return -1; }
    function at(r, ix) { return ix < 0 ? '' : cellStr(r[ix]); }
    var iOrg = col(/^organization 1 - name$|^조직 1 - 이름$/i);
    var iName = col(/^name$|^이름$/i);
    var iGiven = col(/^given name$|^이름$/i);
    var iFamily = col(/^family name$|^성$/i);
    var iMail = col(/e-mail 1 - value|이메일 1 - 값/i);
    var iPhone = col(/phone 1 - value|전화 1 - 값/i);
    var iAddr = col(/address 1 - formatted|주소 1 - 서식|주소 1 - 전체/i);
    var iTitle = col(/^organization 1 - title$|^조직 1 - 직함$/i);
    if (iName >= 0 && iGiven === iName) iGiven = col(/^given name$/i);
    return rows.slice(hi + 1).map(function (r) {
      var org = at(r, iOrg), person = at(r, iName) || [at(r, iFamily), at(r, iGiven)].filter(Boolean).join('');
      var name = org || person;
      if (!name || /^my contacts$/i.test(name)) return null;
      return {name: name, contact: org && person && person !== org ? person : '', tel: at(r, iPhone), email: at(r, iMail), addr: at(r, iAddr), memo: at(r, iTitle), kind: 'both', term: 30};
    }).filter(Boolean);
  }
  function rowsToPartners(rows) { // 2차원 배열 → [{name,...}]
    var g = googleContactsRows(rows);
    if (g) return g.filter(function (o) { return o.name; });
    var hi = -1, map = null;
    for (var i = 0; i < Math.min(rows.length, 25) && hi < 0; i++) { var m = rows[i].map(function (h) { return PALIAS[cellStr(h).replace(/[\s*]/g, '')] || null; }); if (m.indexOf('name') >= 0 && m.filter(Boolean).length >= 2) { hi = i; map = m; } }
    if (hi < 0) { map = PCOLS.map(function (c) { return c[0]; }); hi = -1; }
    return rows.slice(hi + 1).map(function (r) { var o = {}; map.forEach(function (k, i) { if (k && o[k] == null) o[k] = cellStr(r[i]); }); return o; })
      .filter(function (o) { return o.name && !/^(예시|예\)|ex)/i.test(o.memo || ''); });
  }
  function cleanP(o) {
    var d = brnDigits(o.brn), p = {name: String(o.name || '').trim().slice(0, 60), kind: o.kind ? kindOf(o.kind) : (o._kind || 'sale'), brn: d.length === 10 ? brnFmt(d) : String(o.brn || '').trim(), ceo: String(o.ceo || '').trim().slice(0, 30), biz: String(o.biz || '').trim().slice(0, 40), item: String(o.item || '').trim().slice(0, 40),
      contact: String(o.contact || '').trim().slice(0, 30), tel: telFix(o.tel), email: String(o.email || '').trim().slice(0, 80), addr: String(o.addr || '').trim().slice(0, 120), term: o.term === '' || o.term == null ? 30 : Math.max(0, Math.min(365, Math.round(num(o.term)))), memo: String(o.memo || '').trim().slice(0, 200), _how: o._how || '', _file: o._file || ''};
    p._warn = []; if (p.brn && !brnOk(p.brn)) p._warn.push('사업자번호 확인'); if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) p._warn.push('이메일 확인');
    var dup = S.partners.filter(function (x) { return live(x) && ((d.length === 10 && brnDigits(x.brn) === d) || nmNorm(x.name) === nmNorm(p.name)); })[0]; p._dup = dup ? dup.id : '';
    return p;
  }
  function gcontactShow(list) {
    imp = {rows: list.map(cleanP).filter(function (r) { return r.name; }).slice(0, 800), tab: 'g'};
    openModal(dlgHead('주소록에서 거래처 고르기', '체크한 곳만 저장합니다. 이미 같은 상호가 있으면 빈 칸만 채웁니다.') + '<div class="lg-imp"><div id="lg-imp-prev"></div></div>', true);
    if (!imp.rows.length) { toast('가져올 이름이 없습니다.', true); return; }
    impPrev();
  }
  function gcontactForm() {
    openModal(dlgHead('구글 주소록 가져오기', '이름·전화·이메일·회사만 읽고, 고른 곳만 이 장부에 넣습니다.') + '<div class="lg-form">'
      + '<p class="lg-mute wide">주소록 파일은 이 브라우저 안에서만 읽고 도구박스 서버로 보내지 않습니다.</p>'
      + (CONTACTS_API ? '<div class="lg-fa" style="justify-content:flex-start"><button type="button" class="lg-btn pri" id="lg-gc-go">구글 계정에서 가져오기</button></div>' : '')
      + '<div class="lg-drop">' + fileBtn('lg-gc-f', '.csv,.tsv,.txt,.xlsx,.xls', false, '주소록 CSV 파일', '') + '<span class="lg-mute">contacts.google.com → 왼쪽 "내보내기" → Google CSV</span></div>'
      + '<p id="lg-gc-msg" class="lg-mute wide"></p></div>', true);
    var go = $('#lg-gc-go'); if (go) go.onclick = function () { gcontactPull(); };
    var f = $('#lg-gc-f'); if (f) f.onchange = function () { if (f.files[0]) gcontactFile(f.files[0]); };
  }
  function gcontactMsg(t, bad) { var el = $('#lg-gc-msg'); if (el) { el.textContent = t; el.className = bad ? 'lg-err wide' : 'lg-mute wide'; el.hidden = false; } else toast(t, !!bad); }
  function gcontactPull() {
    if (!CONTACTS_API) return;
    gcontactMsg('구글에 주소록 읽기를 요청하는 중…');
    getContactToken().then(function () {
      var out = [], page = '', guard = 0;
      function next() {
        if (guard++ > 8 || out.length >= 800) return Promise.resolve(out);
        var url = 'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations,addresses&pageSize=200&sortOrder=LAST_MODIFIED_DESCENDING' + (page ? '&pageToken=' + encodeURIComponent(page) : '');
        return fetch(url, {headers: {Authorization: 'Bearer ' + ctok}}).then(function (r) {
          if (r.status === 401) { ctok = null; ctokSave(); var e = new Error('AUTH'); e.code = 401; throw e; }
          if (!r.ok) return r.text().then(function (t) { var e = new Error('HTTP'); e.code = r.status; e.body = t.slice(0, 160); throw e; });
          return r.json();
        }).then(function (j) {
          (j.connections || []).forEach(function (p) {
            var nm = (p.names && p.names[0]) || {}, org = (p.organizations && p.organizations[0]) || {};
            var person = nm.displayName || [nm.familyName, nm.givenName].filter(Boolean).join('');
            var company = org.name || '';
            var mail = p.emailAddresses && p.emailAddresses[0] && p.emailAddresses[0].value;
            var tel = p.phoneNumbers && p.phoneNumbers[0] && p.phoneNumbers[0].value;
            var ad = p.addresses && p.addresses[0];
            var addr = ad ? (ad.formattedValue || [ad.streetAddress, ad.city, ad.region].filter(Boolean).join(' ')) : '';
            var name = String(company || person || '').trim();
            if (!name) return;
            out.push({name: name, contact: company && person && person !== company ? person : '', tel: tel || '', email: mail || '', addr: addr, memo: org.title || '', kind: 'both', term: 30});
          });
          page = j.nextPageToken || '';
          gcontactMsg(out.length + '명을 읽는 중…');
          if (!page) return out;
          return next();
        });
      }
      return next();
    }).then(function (list) { gcontactShow(list || []); }).catch(function (e) {
      var code = e && e.code;
      if (code === 403 || (e && e.body && /accessNotConfigured|PERMISSION_DENIED|insufficient/i.test(e.body))) gcontactMsg('구글이 주소록 읽기를 아직 허용하지 않았습니다. 아래 CSV 파일로 가져오세요.', true);
      else if (String(e && e.message) === 'DENIED') gcontactMsg('주소록 권한을 허용하지 않아 가져오지 않았습니다.', true);
      else gcontactMsg('주소록을 읽지 못했습니다. CSV 파일로 다시 시도하세요.', true);
    });
  }
  function gcontactFile(file) {
    if (file.size > 15 * 1024 * 1024) { toast('15MB 이하 파일만 읽을 수 있습니다.', true); return; }
    readTable(file).then(function (sheets) {
      var sh = sheets[0], rawRows = sh ? sh.rows : [], rows = googleContactsRows(rawRows) || rowsToPartners(rawRows);
      if (!rows.length) { gcontactMsg('주소록 형식을 찾지 못했습니다. Google CSV(이름, 이메일, 전화, 조직)로 내보내 주세요.', true); return; }
      gcontactShow(rows);
    }).catch(function () { gcontactMsg('파일을 읽지 못했습니다.', true); });
  }
  var imp = {rows: []};
  function importForm(start) {
    imp = {rows: [], tab: start || 'file'};
    openModal(dlgHead('거래처 한 번에 등록', '엑셀 양식 · 붙여넣기 · 사업자등록증 사진/PDF') + '<div class="lg-imp">'
      + '<div class="lg-tabs sm" role="tablist">' + [['file', '엑셀·CSV 파일'], ['brc', '사업자등록증 사진·PDF'], ['paste', '붙여넣기']].map(function (t) { return '<button type="button" role="tab" data-act="imp-tab" data-v="' + t[0] + '" aria-selected="' + (imp.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + '<div id="lg-imp-src"></div><div id="lg-imp-prev"></div></div>', true);
    impSrc();
  }
  function impSrc() {
    $$('[data-act=imp-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-v') === imp.tab); });
    var h = '';
    if (imp.tab === 'file') h = '<ol class="lg-steps"><li><button type="button" class="lg-link" data-act="imp-tpl">거래처 등록 양식(.xlsx) 받기</button> — 구글 시트로 열어 채워도 됩니다</li><li>상호·사업자번호·대표자 등을 한 줄에 한 곳씩 채워 저장</li><li>아래에서 파일 고르기 (엑셀 xlsx·xls, CSV, 구글 시트에서 받은 파일 모두 가능)</li></ol>'
      + '<div class="lg-drop" data-drop="file">' + fileBtn('lg-imp-f', '.xlsx,.xls,.csv,.tsv,.txt', false, '엑셀·CSV 파일 고르기', 'pri') + '<span class="lg-mute">또는 파일을 여기에 끌어다 놓기 · 휴대폰에서는 구글 드라이브의 파일도 고를 수 있습니다</span></div>';
    else if (imp.tab === 'brc') h = '<p class="lg-mute">사업자등록증 사진(JPG·PNG)이나 홈택스 PDF를 <b>여러 장 한 번에</b> 고르세요. 브라우저 안에서 글자를 읽고, 파일은 서버로 보내지 않습니다. 읽은 값은 저장 전에 아래 표에서 고칠 수 있습니다.</p>'
      + '<div class="lg-drop" data-drop="brc">' + fileBtn('lg-imp-b', 'image/*,application/pdf,.pdf', true, '등록증 사진·PDF 고르기', 'pri') + '<span class="lg-mute">휴대폰은 카메라로 바로 찍거나 구글 드라이브에서 고를 수 있습니다</span></div><div id="lg-imp-prog" class="lg-prog" hidden><i></i><span></span></div>';
    else h = '<p class="lg-mute">엑셀이나 구글 시트에서 표를 복사(Ctrl+C)해 붙여넣으세요. 첫 줄 제목(상호, 사업자번호, 대표자…)은 있어도 없어도 됩니다.</p><label class="lg-form"><textarea id="lg-imp-t" rows="6" placeholder="상호&#9;사업자번호&#9;대표자&#9;전화"></textarea></label>';
    $('#lg-imp-src').innerHTML = h; impPrev();
    var f = $('#lg-imp-f'); if (f) f.onchange = function () { if (f.files[0]) impFile(f.files[0]); };
    var bf = $('#lg-imp-b'); if (bf) bf.onchange = function () { if (bf.files.length) impBrc(Array.prototype.slice.call(bf.files)); };
    var t = $('#lg-imp-t'); if (t) t.oninput = function () { var rows = String(t.value).replace(/\r/g, '').split('\n').filter(function (r) { return r.trim(); }).map(function (r) { return r.indexOf('\t') >= 0 ? r.split('\t') : r.split(','); }); imp.rows = rowsToPartners(rows).map(cleanP); impPrev(); };
    $$('.lg-drop').forEach(function (z) { z.ondragover = function (e) { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = function () { z.classList.remove('on'); }; z.ondrop = function (e) { e.preventDefault(); z.classList.remove('on'); var fs = Array.prototype.slice.call(e.dataTransfer.files || []); if (!fs.length) return; if (z.getAttribute('data-drop') === 'brc') impBrc(fs); else impFile(fs[0]); }; });
  }
  function impFile(file) {
    if (file.size > 15 * 1024 * 1024) { toast('15MB 이하 파일만 읽을 수 있습니다.', true); return; }
    readTable(file).then(function (sheets) {
      var sh = sheets.filter(function (s) { return /거래처/.test(s.name); })[0] || sheets.filter(function (s) { return s.rows.length > 1; })[0] || sheets[0];
      imp.rows = rowsToPartners(sh ? sh.rows : []).slice(0, 1000).map(cleanP);
      if (!imp.rows.length) toast('"상호" 칸을 찾지 못했습니다. 양식의 첫 줄 제목을 확인하세요.', true);
      impPrev();
    }).catch(function () { toast('파일을 읽지 못했습니다. 엑셀(xlsx)이나 CSV로 저장해 다시 올려 주세요.', true); });
  }
  function impBrc(files) {
    files = files.slice(0, 30); var pg = $('#lg-imp-prog'), i = 0;
    function bar(t, p) { if (!pg) return; pg.hidden = false; pg.querySelector('i').style.width = Math.max(3, Math.round(p * 100)) + '%'; pg.querySelector('span').textContent = t; }
    function next() {
      if (i >= files.length) { bar('다 읽었습니다 · ' + files.length + '장', 1); impPrev(); return; }
      var f = files[i], k = i; i++;
      bar((k + 1) + '/' + files.length + ' ' + f.name + ' 읽는 중…', k / files.length);
      readBRC(f, function (s, p) { bar((k + 1) + '/' + files.length + ' ' + (OCRST[s] || '처리 중') + ' ' + Math.round(p * 100) + '%', (k + p) / files.length); })
        .then(function (o) { o._file = f.name; if (!o.name && !o.brn) { o.name = ''; o._fail = 1; } imp.rows.push(cleanP(Object.assign({_kind: 'sale'}, o))); impPrev(); next(); })
        .catch(function (e) { imp.rows.push(Object.assign(cleanP({name: '', _file: f.name}), {_fail: 1, _err: e && e.message === 'TYPE' ? 'PDF·사진만 읽을 수 있습니다' : e && e.message === 'SIZE' ? '25MB 넘는 파일' : '읽지 못함'})); impPrev(); next(); });
    }
    next();
  }
  function impPrev() {
    var el = $('#lg-imp-prev'); if (!el) return; var R = imp.rows;
    if (!R.length) { el.innerHTML = ''; return; }
    var seen = {}; R.forEach(function (r) { r._dupIn = false; if (!r.name || r._dup) return; var ks = [nmNorm(r.name)], d = brnDigits(r.brn); if (d.length === 10) ks.push(d); if (ks.some(function (k) { return seen[k]; })) r._dupIn = true; ks.forEach(function (k) { seen[k] = 1; }); });
    var nIn = R.filter(function (r) { return r._dupIn; }).length, nNew = R.filter(function (r) { return r.name && !r._dup && !r._dupIn; }).length, nDup = R.filter(function (r) { return r.name && r._dup; }).length, nBad = R.filter(function (r) { return !r.name; }).length;
    el.innerHTML = '<div class="lg-imp-sum"><b>' + R.length + '줄</b>을 읽었습니다 · 새 거래처 <b>' + nNew + '</b> · 이미 있는 거래처 <b>' + nDup + '</b>(빈 칸만 채움)' + (nIn ? ' · 같은 파일 안 중복 ' + nIn + '(건너뜀)' : '') + (nBad ? ' · <span class="red">상호 없음 ' + nBad + '</span>' : '') + '<span class="lg-mute"> — 칸을 눌러 고칠 수 있습니다</span></div>'
      + '<div class="lg-tw imp"><table class="lg-itbl"><thead><tr><th><input type="checkbox" id="lg-imp-all" checked aria-label="모두 선택"></th><th>상태</th><th>상호</th><th>구분</th><th>사업자번호</th><th>대표자</th><th>업태</th><th>종목</th><th>전화</th><th>이메일</th><th>주소</th></tr></thead><tbody>'
      + R.map(function (r, i) {
        var st = !r.name ? '<span class="lg-b red">' + esc(r._err || '상호 없음') + '</span>' : r._dupIn ? '<span class="lg-b gray">위 줄과 중복 → 건너뜀</span>' : r._dup ? '<span class="lg-b gray">있음 → 빈 칸 채움</span>' : '<span class="lg-b green">새로 추가</span>';
        if (r._warn && r._warn.length) st += ' <span class="lg-b amber">' + esc(r._warn.join('·')) + '</span>';
        if (r._how) st += ' <small class="lg-mute">' + (r._how === 'pdf' ? 'PDF' : '사진 인식') + '</small>';
        function inp(k, w) { return '<td><input data-i="' + i + '" data-k="' + k + '" value="' + esc(r[k]) + '" style="min-width:' + w + 'px"' + (r._how && k !== 'tel' ? ' class="ocr"' : '') + '></td>'; }
        return '<tr' + (!r.name ? ' class="bad"' : '') + '><td><input type="checkbox" data-sel="' + i + '"' + (r.name && !r._dupIn && r._skip !== true ? ' checked' : '') + (r._dupIn ? ' disabled' : '') + ' aria-label="' + esc(r.name || '줄 ' + (i + 1)) + ' 선택"></td><td class="st">' + st + (r._file ? '<small class="lg-mute">' + esc(r._file) + '</small>' : '') + '</td>' + inp('name', 130)
          + '<td><select data-i="' + i + '" data-k="kind" style="min-width:84px">' + [['sale', '매출처'], ['buy', '매입처'], ['both', '둘 다']].map(function (o) { return '<option value="' + o[0] + '"' + (r.kind === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td>'
          + inp('brn', 110) + inp('ceo', 70) + inp('biz', 80) + inp('item', 90) + inp('tel', 110) + inp('email', 160) + inp('addr', 200) + '</tr>';
      }).join('') + '</tbody></table></div>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button type="button" class="lg-btn pri" data-act="imp-go">' + ico('check') + '선택한 거래처 저장</button></div>';
    el.querySelectorAll('input[data-k],select[data-k]').forEach(function (inp) { inp.onchange = function () { var r = imp.rows[+inp.getAttribute('data-i')]; r[inp.getAttribute('data-k')] = inp.value; var c = cleanP(Object.assign({}, r, {kind: r.kind})); c._how = r._how; c._file = r._file; imp.rows[+inp.getAttribute('data-i')] = c; impPrev(); }; });
    var all = $('#lg-imp-all'); if (all) all.onchange = function () { el.querySelectorAll('[data-sel]').forEach(function (c) { c.checked = all.checked && !!imp.rows[+c.getAttribute('data-sel')].name; }); };
    el.querySelectorAll('[data-sel]').forEach(function (c) { c.onchange = function () { imp.rows[+c.getAttribute('data-sel')]._skip = !c.checked; }; });
  }
  function impGo() {
    var add = 0, upd = 0;
    imp.rows.forEach(function (r, i) {
      var cb = document.querySelector('[data-sel="' + i + '"]'); if (!r.name || r._dupIn || (cb && !cb.checked)) return;
      if (r._dup) { var x = byId('partners', r._dup), ch = 0; ['brn', 'ceo', 'biz', 'item', 'contact', 'tel', 'email', 'addr', 'memo'].forEach(function (k) { if (!x[k] && r[k]) { x[k] = r[k]; ch++; } }); if (ch) { touch('partners', x); upd++; } return; }
      var rec = {id: uid('C'), kind: r.kind, name: r.name, brn: r.brn, ceo: r.ceo, contact: r.contact, tel: r.tel, email: r.email, addr: r.addr, term: r.term, memo: r.memo, st: '', at: today(), biz: r.biz, item: r.item};
      S.partners.push(rec); touch('partners', rec); add++;
    });
    if (!add && !upd) { toast('저장할 거래처가 없습니다. 상호를 확인하세요.', true); return; }
    closeModal(); commit(); toast('거래처 ' + add + '곳을 추가' + (upd ? ', ' + upd + '곳의 빈 칸을 채웠습니다.' : '했습니다.'));
    ev('partners_import', String(add));
  }
  function impTemplate() {
    load('xlsx').then(function () {
      var X = window.XLSX, wb = X.utils.book_new();
      var a = [PCOLS.map(function (c) { return c[1]; }), ['한빛상사(주)', '매출처', '124-81-00998', '김한빛', '도소매', '포장자재', '박담당', '02-123-4567', 'order@example.com', '서울특별시 중구 세종대로 110', 30, '예시 — 이 줄은 지우고 쓰세요'], ['대한포장', '매입처', '', '박대한', '제조', '골판지', '', '031-777-8888', '', '경기도 성남시 분당구 판교역로 1', 30, '예시 — 이 줄은 지우고 쓰세요']];
      var ws = X.utils.aoa_to_sheet(a); ws['!cols'] = [18, 9, 15, 10, 10, 12, 10, 14, 22, 34, 11, 24].map(function (w) { return {wch: w}; });
      X.utils.book_append_sheet(wb, ws, '거래처');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['도구박스 장부 — 거래처 등록 양식'], [''], ['1. "거래처" 시트에 한 줄에 한 곳씩 적습니다. 상호만 꼭 필요합니다.'], ['2. 구분: 매출처(파는 곳) / 매입처(사는 곳) / 둘 다 — 비우면 매출처'], ['3. 사업자등록번호는 숫자 10자리. 하이픈은 있어도 없어도 됩니다(검증번호를 확인합니다).'], ['4. 결제기한(일): 거래명세서 날짜부터 며칠 안에 받을지. 비우면 30일'], ['5. 메모에 "예시"라고 적힌 줄은 자동으로 건너뜁니다.'], ['6. 저장 후 장부 → 거래처 → 한 번에 등록 → 엑셀·CSV 파일에서 올리세요. 이미 있는 거래처(같은 상호나 사업자번호)는 빈 칸만 채웁니다.'], ['구글 시트로 작성했다면 파일 → 다운로드 → Microsoft Excel(.xlsx)로 받아서 올리면 됩니다.']]), '작성 방법');
      X.writeFile(wb, '도구박스장부_거래처_등록양식.xlsx');
    }).catch(function () { toast('엑셀 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }

  // ---------- 거래처 원장 (받을 돈·줄 돈 흐름, 인쇄·엑셀) ----------
  var ledP = {id: '', side: '', from: '', to: ''};
  function ledgerRows(pid, side, from, to) {
    var ev2 = [];
    S.docs.forEach(function (d) { if (!live(d) || d.pid !== pid) return; if (side === 'sale' && d.type === 'stmt') ev2.push({date: d.date, o: 0, kind: '거래명세서', ref: d.no, did: d.id, plus: num(d.total), minus: 0, memo: linesOf(d.id).map(function (l) { return l.name; }).slice(0, 2).join(', ') + (linesOf(d.id).length > 2 ? ' 외' : '')}); if (side === 'buy' && d.type === 'rcpt') ev2.push({date: d.date, o: 0, kind: '입고', ref: d.no, did: d.id, plus: num(d.total), minus: 0, memo: linesOf(d.id).map(function (l) { return l.name; }).slice(0, 2).join(', ')}); });
    S.pays.forEach(function (p) { if (!live(p) || p.pid !== pid) return; if ((side === 'sale' && p.kind === 'in') || (side === 'buy' && p.kind === 'out')) ev2.push({date: p.date, o: 1, kind: side === 'sale' ? '수금' : '지급', ref: p.method || '', pid2: p.id, plus: 0, minus: num(p.amt), memo: p.memo || ''}); });
    ev2.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.o - b.o; });
    var bal = 0, open = 0, out = [], tp = 0, tm = 0;
    ev2.forEach(function (e) { bal += e.plus - e.minus; e.bal = bal; if (from && e.date < from) { open = bal; return; } if (to && e.date > to) return; tp += e.plus; tm += e.minus; out.push(e); });
    return {rows: out, open: open, close: open + tp - tm, plus: tp, minus: tm};
  }
  // ---------- 사진대지 연결 (2026-11-19): 거래처에서 [사진대지] → /photo-sheet/ 에서 PDF·JPG로 저장하면 이 거래처 기록에 남는다(사진은 그 브라우저에만) ----------
  var PS_LINK = 'dgb-ps-link', PS_LOG = 'dgb-ps-log';
  function psSync() {
    if (!S || !mode) return 0; if (!S.psheets) S.psheets = [];
    var log = hrLs(PS_LOG, []), n = 0; if (!Array.isArray(log) || !log.length) return 0;
    var keep = [];
    log.forEach(function (e) {
      if (!e || !e.id) return;
      if (S.psheets.some(function (g) { return g.id === e.id; })) return;
      var pt = e.pid ? byId('partners', e.pid) : null, ts = e.sid && S.sites ? byId('sites', e.sid) : null; if (!pt && !ts) { keep.push(e); return; }
      var g = {id: String(e.id).slice(0, 20), date: /^\d{4}-\d{2}-\d{2}$/.test(e.at || '') ? e.at : today(), pid: pt ? pt.id : '', pname: pt ? pt.name : '', site: String(e.site || '').slice(0, 80), pcnt: num(e.n), pages: num(e.pages), kind: e.kind === 'pdf' ? 'PDF' : e.kind === 'jpg' ? 'JPG' : '', memo: '', st: '', sid: ts ? ts.id : ''};
      S.psheets.push(g); touch('psheets', g); n++;
    });
    try { if (keep.length) localStorage.setItem(PS_LOG, JSON.stringify(keep.slice(-50))); else localStorage.removeItem(PS_LOG); } catch (e) {}
    if (n) { commit(); toast('사진대지 ' + n + '건을 거래처·현장 기록에 넣었습니다.'); }
    return n;
  }
  function psNew(pid) {
    var p = byId('partners', pid); if (!p) return;
    openModal(dlgHead('사진대지 · ' + esc(p.name), '사진대지 도구에서 만들고 PDF·JPG로 저장하면 이 거래처 기록에 남습니다') + '<form id="lg-psf" class="lg-form">'
      + fld('site', '공사명·현장명', '', 'maxlength="80" placeholder="예: OO빌딩 3층 인테리어 공사"', 'wide')
      + '<p class="lg-mute wide">사진은 사진대지 도구를 연 브라우저에만 저장되고, 장부(구글 시트)에는 날짜·현장·사진 수만 기록합니다.</p>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="ps-rec" data-pid="' + esc(pid) + '">이미 만든 사진대지 기록만</button><button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">사진대지 만들기</button></div></form>');
    $('#lg-psf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this);
      try { localStorage.setItem(PS_LINK, JSON.stringify({pid: p.id, pname: p.name, site: v.site || '', at: Date.now()})); } catch (x) {}
      closeModal(); embedTool('/photo-sheet/#ledger', '사진대지 · ' + p.name, function () { ledgerView(p.id); }); return;
    };
  }
  function psForm(g, pid, sid) {
    var isNew = !g, s0 = sid && S.sites ? byId('sites', sid) : null; g = g || {date: today(), pid: s0 ? s0.pid : pid, sid: s0 ? s0.id : '', site: s0 ? s0.name : '', pcnt: '', pages: '', kind: '', memo: ''};
    var gs = g.sid && S.sites ? byId('sites', g.sid) : null, p = byId('partners', g.pid) || {name: g.pname || (gs ? gs.name : '')};
    openModal(dlgHead((isNew ? '사진대지 기록 · ' : '사진대지 · ') + esc(gs ? gs.name : p.name || ''), '사진은 사진대지 도구를 쓴 브라우저에 있습니다') + '<form id="lg-pgf" class="lg-form">'
      + fld('date', '날짜', g.date, 'type="date" required') + fld('site', '공사명·현장명', g.site, 'maxlength="80"', 'wide') + fld('pcnt', '사진 수', g.pcnt ? won(g.pcnt) : '', 'inputmode="numeric" maxlength="5"') + fld('pages', '쪽수', g.pages ? won(g.pages) : '', 'inputmode="numeric" maxlength="4"') + fld('memo', '메모', g.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (!isNew ? '<button type="button" class="lg-btn danger" data-act="ps-del" data-id="' + esc(g.id) + '">지우기</button>' : '') + '<a class="lg-btn" href="/photo-sheet/" target="_blank" rel="noopener">사진대지 도구 ↗</a><button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-pgf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return err(this, '날짜를 고르세요.');
      var rec = isNew ? {id: uid('G'), pid: g.pid || '', pname: g.pid ? (p.name || '') : '', sid: g.sid || '', kind: '', st: ''} : byId('psheets', g.id);
      rec.date = v.date; rec.site = v.site; rec.pcnt = Math.round(num(v.pcnt)); rec.pages = Math.round(num(v.pages)); rec.memo = v.memo;
      if (isNew) S.psheets.push(rec); touch('psheets', rec); closeModal(); commit(); toast('사진대지를 기록했습니다.'); if (rec.sid) siteView(rec.sid); else if (rec.pid) ledgerView(rec.pid);
    };
  }
  function ledgerView(pid, side) {
    var p = byId('partners', pid); if (!p) return; psSync();
    if (ledP.id !== pid) ledP = {id: pid, side: side || (p.kind === 'buy' ? 'buy' : 'sale'), from: today().slice(0, 4) + '-01-01', to: today(), view: 'all', f: 'all', q: '', sel: {}};
    if (!ledP.view) ledP.view = 'all';
    if (side) ledP.side = side;
    var L = ledgerRows(pid, ledP.side, ledP.from, ledP.to), B = balances()[pid] || {}, sale = ledP.side === 'sale';
    var head = '<div class="lg-led-h"><dl class="lg-dl"><div><dt>사업자번호</dt><dd>' + esc(p.brn || '–') + '</dd></div><div><dt>대표자</dt><dd>' + esc(p.ceo || '–') + '</dd></div><div><dt>전화</dt><dd>' + esc(p.tel || '–') + '</dd></div><div><dt>결제 기한</dt><dd>' + won(p.term) + '일</dd></div>' + (p.biz || p.item ? '<div><dt>업태·종목</dt><dd>' + esc([p.biz, p.item].filter(Boolean).join(' · ')) + '</dd></div>' : '') + (p.addr ? '<div class="w"><dt>주소</dt><dd>' + esc(p.addr) + '</dd></div>' : '') + '</dl></div>';
    var kp = '<div class="lg-led-k"><div><span>' + (sale ? '받을 돈' : '줄 돈') + ' (현재)</span><b class="' + (sale ? (B.over > 0 ? 'red' : '') : '') + '">' + won(Math.max(0, sale ? B.ar || 0 : B.ap || 0)) + '원</b>' + (sale && B.over > 0 ? '<small class="red">연체 ' + won(B.over) + '원</small>' : '') + '</div><div><span>기간 ' + (sale ? '매출' : '매입') + '</span><b>' + won(L.plus) + '원</b></div><div><span>기간 ' + (sale ? '수금' : '지급') + '</span><b>' + won(L.minus) + '원</b></div></div>';
    var tabs = p.kind === 'both' ? '<div class="lg-seg">' + [['sale', '받을 돈 원장'], ['buy', '줄 돈 원장']].map(function (o) { return '<button type="button" data-act="led-side" data-v="' + o[0] + '" aria-selected="' + (ledP.side === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' : '';
    var per = '<div class="lg-led-p"><label>기간 <input type="date" data-act="led-from" value="' + ledP.from + '"></label><span>~</span><input type="date" data-act="led-to" value="' + ledP.to + '" aria-label="끝 날짜"><button type="button" class="lg-btn sm" data-act="led-all">전체 기간</button></div>';
    var tb = '<div class="lg-tw"><table class="lg-tbl lg-led"><thead><tr><th>날짜</th><th>내용</th><th class="n">' + (sale ? '매출' : '매입') + '</th><th class="n">' + (sale ? '수금' : '지급') + '</th><th class="n">잔액</th></tr></thead><tbody>'
      + '<tr class="open"><td>' + dot(ledP.from) + '</td><td>이월 잔액</td><td></td><td></td><td class="n">' + won(L.open) + '</td></tr>'
      + L.rows.map(function (e) { return '<tr' + (e.did ? ' data-act="doc-open" data-id="' + esc(e.did) + '" class="lk"' : e.pid2 ? ' data-act="pay-edit" data-id="' + esc(e.pid2) + '" class="lk"' : '') + '><td>' + dot(e.date) + '</td><td><b>' + e.kind + '</b> ' + esc(e.ref) + (e.memo ? '<small>' + esc(e.memo) + '</small>' : '') + '</td><td class="n">' + (e.plus ? won(e.plus) : '') + '</td><td class="n">' + (e.minus ? won(e.minus) : '') + '</td><td class="n"><b>' + won(e.bal) + '</b></td></tr>'; }).join('')
      + '</tbody><tfoot><tr><td colspan="2">기간 합계 · 기말 잔액</td><td class="n">' + won(L.plus) + '</td><td class="n">' + won(L.minus) + '</td><td class="n"><b>' + won(L.close) + '</b></td></tr></tfoot></table></div>'
      + (L.rows.length ? '' : '<p class="lg-mute pad">이 기간에 ' + (sale ? '거래명세서·수금' : '입고·지급') + ' 기록이 없습니다.</p>');
    var acts = (sale ? '<button type="button" class="lg-btn pri" data-act="pay-new" data-kind="in" data-pid="' + esc(pid) + '">' + ico('pays') + '수금 등록</button><button type="button" class="lg-btn" data-act="doc-new" data-type="stmt" data-pid="' + esc(pid) + '">' + ico('plus') + '거래명세서</button>' : '<button type="button" class="lg-btn pri" data-act="pay-new" data-kind="out" data-pid="' + esc(pid) + '">' + ico('pays') + '지급 등록</button>')
      + '<button type="button" class="lg-btn" data-act="led-print">' + ico('print') + '원장 인쇄·PDF</button><button type="button" class="lg-btn" data-act="led-xlsx">엑셀</button><button type="button" class="lg-btn" data-act="partner-edit" data-id="' + esc(pid) + '">정보 수정</button>';
    var vseg = '<div class="lg-seg lg-vseg" role="tablist" aria-label="보기">' + [['all', '전체 기록'], ['led', (sale ? '받을 돈' : '줄 돈') + ' 원장']].map(function (o) { return '<button type="button" role="tab" data-act="led-view" data-v="' + o[0] + '" aria-selected="' + (ledP.view === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
    var body = ledP.view === 'all' ? tlHtml(p) : tabs + per + tb;
    if (ledP.view === 'all') acts = '<button type="button" class="lg-btn pri" data-act="doc-new" data-type="' + (sale ? 'quote' : 'po') + '" data-pid="' + esc(pid) + '">' + ico('plus') + (sale ? '견적서' : '발주서') + '</button><button type="button" class="lg-btn" data-act="pay-new" data-kind="' + (sale ? 'in' : 'out') + '" data-pid="' + esc(pid) + '">' + ico('pays') + (sale ? '수금' : '지급') + '</button><button type="button" class="lg-btn" data-act="cal-new" data-pid="' + esc(pid) + '">' + ico('cal') + '일정</button><button type="button" class="lg-btn" data-act="ps-new" data-pid="' + esc(pid) + '">사진대지</button><button type="button" class="lg-btn" data-act="partner-edit" data-id="' + esc(pid) + '">정보 수정</button>';
    openModal(dlgHead(esc(p.name) + ' <span class="lg-no">' + esc(ENC.partners.kind[p.kind] || '') + '</span>', ledP.view === 'all' ? '거래처 한눈에 보기' : '거래처 원장') + '<div class="lg-dv lg-ledger">' + head + kp + vseg + body + '</div><div class="lg-fa sticky">' + acts + '</div>', false, true);
  }
  // ---------- 거래처 전체 기록 (2026-11-18): 견적·명세서·발주·입고·수금·지급·일정·비용을 한 화면에, 골라서 엑셀·CSV·PDF ----------
  var TLK = [['all', '전체'], ['quote', '견적'], ['stmt', '명세서'], ['po', '발주'], ['rcpt', '입고'], ['ret', '반품'], ['in', '수금'], ['out', '지급'], ['cal', '일정'], ['ps', '사진대지'], ['ex', '비용']];
  function tlRows(p) {
    var r = [];
    S.docs.forEach(function (d) {
      if (!live(d) || d.pid !== p.id || !DOCT[d.type]) return;
      var nm = linesOf(d.id).map(function (l) { return l.name; }).filter(Boolean);
      r.push({key: 'd' + d.id, k: d.ret === 'y' ? 'ret' : d.type, date: d.date, kind: d.ret === 'y' ? (d.type === 'stmt' ? '매출 반품' : '매입 반품') : DOCT[d.type].nm, ref: d.no, memo: nm.slice(0, 2).join(', ') + (nm.length > 2 ? ' 외 ' + (nm.length - 2) : '') + (d.track ? ' · 송장 ' + (d.ship || '') + ' ' + d.track : ''), amt: num(d.total), badge: badge(d), act: 'doc-open', id: d.id});
    });
    S.pays.forEach(function (y) {
      if (!live(y) || y.pid !== p.id) return;
      r.push({key: 'y' + y.id, k: y.kind === 'in' ? 'in' : 'out', date: y.date, kind: y.kind === 'in' ? '수금' : '지급', ref: y.method || '', memo: y.memo || '', amt: num(y.amt), badge: '<span class="lg-b ' + (y.kind === 'in' ? 'green' : 'gray') + '">' + (y.kind === 'in' ? '받음' : '줌') + '</span>', act: 'pay-edit', id: y.id});
    });
    S.cal.forEach(function (c) {
      if (!live(c) || !(c.pid === p.id || (!c.pid && p.name && String(c.title).indexOf(p.name) >= 0))) return;
      r.push({key: 'c' + c.id, k: 'cal', date: c.date, kind: '일정', ref: c.title, memo: c.memo || '', amt: num(c.amt), badge: c.done === 'y' ? '<span class="lg-b gray">완료</span>' : '<span class="lg-b blue">' + (c.date < today() ? '지남' : '예정') + '</span>', act: 'cal-edit', id: c.id});
    });
    (S.psheets || []).forEach(function (g) {
      if (!live(g) || g.pid !== p.id) return;
      r.push({key: 'g' + g.id, k: 'ps', date: g.date, kind: '사진대지', ref: g.site || '', memo: (g.pcnt ? num(g.pcnt) + '장' : '') + (g.pages ? ' · ' + num(g.pages) + '쪽' : '') + (g.kind ? ' · ' + g.kind : '') + (g.memo ? ' · ' + g.memo : ''), amt: 0, badge: '<span class="lg-b gray">사진</span>', act: 'ps-edit', id: g.id});
    });
    S.ex.forEach(function (x) {
      if (!live(x) || !p.name || x.pname !== p.name) return;
      r.push({key: 'x' + x.id, k: 'ex', date: x.date, kind: x.side === 'sale' ? '카드·현금 매출' : '비용', ref: x.cat || '', memo: x.memo || '', amt: num(x.sup) + num(x.tax), badge: '<span class="lg-b gray">' + esc(ENC.ex.kind[x.kind] || '') + '</span>', act: 'ex-edit', id: x.id});
    });
    return r.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  function tlPlain(h) { return String(h || '').replace(/<[^>]+>/g, '').trim(); }
  function tlCur(p) {
    var all = tlRows(p), f = ledP.f || 'all', q = String(ledP.q || '').trim().toLowerCase();
    var list = all.filter(function (e) { return (f === 'all' || e.k === f) && (!q || hit(e.kind + ' ' + e.ref + ' ' + e.memo, q)); });
    return {all: all, list: list};
  }
  function tlPicked(p) { var C = tlCur(p), sel = ledP.sel || {}, s = C.list.filter(function (e) { return sel[e.key]; }); return s.length ? s : C.list; }
  function tlCountText() { var n = Object.keys(ledP.sel || {}).length; return n ? n + '건 선택' : '선택 안 하면 보이는 목록 전체'; }
  function tlHtml(p) {
    var C = tlCur(p), cnt = {}; C.all.forEach(function (e) { cnt[e.k] = (cnt[e.k] || 0) + 1; });
    var sel = ledP.sel || {}, allOn = C.list.length && C.list.every(function (e) { return sel[e.key]; });
    var chips = '<div class="lg-chips lg-tlf" role="group" aria-label="기록 종류">' + TLK.filter(function (o) { return o[0] === 'all' || cnt[o[0]]; }).map(function (o) { return '<button type="button" data-act="tl-f" data-v="' + o[0] + '" aria-pressed="' + ((ledP.f || 'all') === o[0]) + '">' + o[1] + ' ' + (o[0] === 'all' ? C.all.length : cnt[o[0]]) + '</button>'; }).join('') + '</div>';
    var srch = '<label class="lg-search lg-tlq">' + ico('search') + '<input type="search" data-act="tl-q" placeholder="번호·품명·메모 검색" value="' + esc(ledP.q || '') + '" aria-label="기록 검색"></label>';
    if (!C.all.length) return chips + '<p class="lg-mute pad">아직 이 거래처와 주고받은 기록이 없습니다. 아래에서 견적서나 일정을 바로 추가하세요.</p>';
    var tb = '<div class="lg-tw"><table class="lg-tbl lg-tl"><thead><tr><th class="ck"><input type="checkbox" data-act="tl-all" aria-label="보이는 기록 모두 선택"' + (allOn ? ' checked' : '') + '></th><th>날짜</th><th>종류</th><th>내용</th><th class="n">금액</th><th>상태</th></tr></thead><tbody>'
      + C.list.map(function (e) { return '<tr class="lk" data-act="' + e.act + '" data-id="' + esc(e.id) + '"><td class="ck"><input type="checkbox" data-act="tl-ck" data-k="' + esc(e.key) + '" aria-label="' + esc(e.kind + ' ' + e.ref) + ' 선택"' + (sel[e.key] ? ' checked' : '') + '></td><td>' + dot(e.date) + '</td><td><b>' + esc(e.kind) + '</b></td><td>' + esc(e.ref) + (e.memo ? '<small>' + esc(e.memo) + '</small>' : '') + '</td><td class="n">' + (e.amt ? won(e.amt) : '') + '</td><td>' + e.badge + '</td></tr>'; }).join('')
      + '</tbody></table></div>' + (C.list.length ? '' : '<p class="lg-mute pad">조건에 맞는 기록이 없습니다.</p>');
    var ex = '<div class="lg-tlx"><span class="lg-mute" id="lg-tln">' + tlCountText() + '</span><button type="button" class="lg-btn sm" data-act="tl-xlsx">엑셀</button><button type="button" class="lg-btn sm" data-act="tl-csv">CSV</button><button type="button" class="lg-btn sm" data-act="tl-pdf">' + ico('print') + '인쇄·PDF</button></div>';
    return '<div class="lg-tlbar">' + chips + srch + '</div>' + ex + tb;
  }
  function tlCheck(t, da) {
    ledP.sel = ledP.sel || {};
    var tb = t.closest('table');
    if (da === 'tl-all') { $$('input[data-act="tl-ck"]', tb).forEach(function (c) { c.checked = t.checked; if (t.checked) ledP.sel[c.getAttribute('data-k')] = 1; else delete ledP.sel[c.getAttribute('data-k')]; }); }
    else { if (t.checked) ledP.sel[t.getAttribute('data-k')] = 1; else delete ledP.sel[t.getAttribute('data-k')]; var al = $('input[data-act="tl-all"]', tb), cs = $$('input[data-act="tl-ck"]', tb); if (al) al.checked = cs.length && cs.every(function (c) { return c.checked; }); }
    var n = $('#lg-tln'); if (n) n.textContent = tlCountText();
  }
  function tlTable(p) { return [['날짜', '종류', '번호·내용', '메모', '금액', '상태']].concat(tlPicked(p).map(function (e) { return [e.date, e.kind, e.ref, e.memo, e.amt || '', tlPlain(e.badge)]; })); }
  function tlName(p, ext) { return '거래처기록_' + p.name.replace(/[\\/:*?"<>|\s]/g, '') + '_' + today().replace(/-/g, '') + '.' + ext; }
  function tlExport(kind) {
    var p = byId('partners', ledP.id); if (!p) return; var a = tlTable(p);
    if (a.length < 2) { toast('내보낼 기록이 없습니다.', true); return; }
    if (kind === 'csv') {
      var csv = '﻿' + a.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (!/^-?\d[\d,]*(\.\d+)?$/.test(c) && /^[=+\-@\t\r]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
      var u = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})), l = document.createElement('a'); l.href = u; l.download = tlName(p, 'csv'); document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
      toast((a.length - 1) + '건을 CSV로 저장했습니다.'); return;
    }
    if (kind === 'xlsx') {
      load('xlsx').then(function () { var X = window.XLSX, wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet([['거래처 기록', p.name, p.brn || '', '출력 ' + today()], []].concat(a)); ws['!cols'] = [{wch: 11}, {wch: 10}, {wch: 26}, {wch: 30}, {wch: 13}, {wch: 12}]; X.utils.book_append_sheet(wb, ws, '거래처기록'); X.writeFile(wb, tlName(p, 'xlsx')); toast((a.length - 1) + '건을 엑셀로 저장했습니다.'); })
        .catch(function () { toast('엑셀 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', true); });
      return;
    }
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다. 팝업을 허용해 주세요.', true); return; }
    var me = S.meta || {}, sum = 0; a.slice(1).forEach(function (r) { if (r[1] !== '일정') sum += num(r[4]); });
    w.document.write('<!doctype html><meta charset="utf-8"><title>거래처 기록 - ' + esc(p.name) + '</title><style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;padding:26px;color:#111}h1{font-size:21px;text-align:center;letter-spacing:.2em;margin:0 0 14px}.hd{display:flex;justify-content:space-between;font-size:13px;margin-bottom:10px;line-height:1.6}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #999;padding:6px 7px;vertical-align:top}th{background:#f2f2f2}td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}p{font-size:11px;color:#666}@page{size:A4;margin:14mm}</style>'
      + '<h1>거래처 기록</h1><div class="hd"><div><b>' + esc(p.name) + '</b><br>사업자번호 ' + esc(p.brn || '-') + (p.tel ? ' · ' + esc(p.tel) : '') + '</div><div style="text-align:right"><b>' + esc(me.name || '') + '</b><br>출력 ' + dot(today()) + ' · ' + (a.length - 1) + '건</div></div>'
      + '<table><thead><tr>' + a[0].map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>'
      + a.slice(1).map(function (r) { return '<tr><td>' + dot(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td class="n">' + (r[4] ? won(r[4]) : '') + '</td><td>' + esc(r[5]) + '</td></tr>'; }).join('')
      + '</tbody></table><p>금액 칸은 각 기록의 합계입니다(견적·명세서·발주·입고·수금·지급이 섞여 있으면 단순 합계는 의미가 없습니다). — 도구박스 장부</p>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 250);
  }
  function ledgerPrint() {
    var p = byId('partners', ledP.id), L = ledgerRows(ledP.id, ledP.side, ledP.from, ledP.to), sale = ledP.side === 'sale', me = S.meta;
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다. 팝업을 허용해 주세요.', true); return; }
    var td = function (v) { return '<td style="text-align:right">' + (v ? won(v) : '') + '</td>'; };
    w.document.write('<!doctype html><meta charset="utf-8"><title>거래처 원장 - ' + esc(p.name) + '</title><style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;padding:26px;color:#111}h1{font-size:22px;text-align:center;letter-spacing:.3em;margin:0 0 16px}.hd{display:flex;justify-content:space-between;gap:20px;font-size:13px;margin:0 0 12px}.hd div{border:1px solid #999;padding:8px 10px;flex:1}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #aaa;padding:5px 7px}th{background:#f1f1f1}tfoot td{font-weight:700;background:#fafafa}p{font-size:12px;color:#555}</style>'
      + '<h1>거래처 원장</h1><div class="hd"><div><b>' + esc(p.name) + '</b> 귀하<br>사업자번호 ' + esc(p.brn || '-') + '<br>기간 ' + dot(ledP.from) + ' ~ ' + dot(ledP.to) + '</div><div><b>' + esc(me.name || '') + '</b><br>사업자번호 ' + esc(me.brn || '-') + ' · 대표 ' + esc(me.ceo || '') + '<br>' + esc(me.tel || '') + (me.bank ? '<br>입금계좌 ' + esc(me.bank) : '') + '</div></div>'
      + '<table><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th>' + (sale ? '매출' : '매입') + '</th><th>' + (sale ? '수금' : '지급') + '</th><th>잔액</th></tr></thead><tbody><tr><td>' + dot(ledP.from) + '</td><td>이월</td><td></td><td></td><td></td>' + td(L.open || '0') + '</tr>'
      + L.rows.map(function (e) { return '<tr><td>' + dot(e.date) + '</td><td>' + e.kind + '</td><td>' + esc(e.ref + (e.memo ? ' ' + e.memo : '')) + '</td>' + td(e.plus) + td(e.minus) + '<td style="text-align:right">' + won(e.bal) + '</td></tr>'; }).join('')
      + '</tbody><tfoot><tr><td colspan="3">합계 · ' + (sale ? '받을 금액' : '지급할 금액') + '</td>' + td(L.plus) + td(L.minus) + '<td style="text-align:right">' + won(L.close) + '</td></tr></tfoot></table>'
      + '<p>위 금액이 귀사 장부와 다르면 연락 주십시오. 출력 ' + dot(today()) + ' — 도구박스 장부</p>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 250);
  }
  function ledgerXlsx() {
    var p = byId('partners', ledP.id), L = ledgerRows(ledP.id, ledP.side, ledP.from, ledP.to), sale = ledP.side === 'sale';
    load('xlsx').then(function () { var X = window.XLSX, wb = X.utils.book_new(), a = [['거래처 원장', p.name, p.brn || '', dot(ledP.from) + ' ~ ' + dot(ledP.to)], [], ['날짜', '구분', '번호·방법', '메모', sale ? '매출' : '매입', sale ? '수금' : '지급', '잔액'], [ledP.from, '이월', '', '', '', '', L.open]];
      L.rows.forEach(function (e) { a.push([e.date, e.kind, e.ref, e.memo, e.plus || '', e.minus || '', e.bal]); }); a.push(['', '합계', '', '', L.plus, L.minus, L.close]);
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(a), '원장'); X.writeFile(wb, '거래처원장_' + p.name.replace(/[\\/:*?"<>|\s]/g, '') + '_' + ledP.to.replace(/-/g, '') + '.xlsx'); });
  }

  // ---------- 은행 거래내역 올려서 수금·지급 맞추기 (브라우저 안에서만) ----------
  var BH = {date: /^(거래)?(일시|일자|날짜|일)$|거래일시|거래일자|거래날짜|거래 ?일시|^일시$|^날짜$/, time: /^(거래)?시간$/, in: /입금액|입금\(?원?\)?$|^입금|맡기신|받으신금액|입금금액/, out: /출금액|출금\(?원?\)?$|^출금|찾으신|지급액|^지급|출금금액|지급\(원\)/, amount: /^거래 ?금액|^금액$|^거래금액\(원\)/, type: /^(입출금)?구분$|^거래 ?(유형|구분)$|입출구분/, bal: /잔액|거래후/, branch: /거래점|취급점|처리점|^지점|거래기관/};
  var EXGUESS = [['통신비', /kt|sk텔레콤|skt|lg유플|엘지유플|유플러스|통신|인터넷|kt알뜰/i], ['임차료', /월세|임대|임차|관리비/], ['급여·상여', /급여|월급|상여|임금/], ['4대보험(회사분)', /국민연금|건강보험|고용보험|산재|근로복지|4대보험/], ['세금과공과', /국세|지방세|세무서|홈택스|자동차세|부가세|재산세|위택스/], ['지급수수료', /수수료/], ['수도광열비', /한전|한국전력|전기|도시가스|가스|수도/], ['보험료', /보험/], ['광고선전비', /네이버|광고|구글|google|meta|페이스북|카카오광고/i], ['차량유지비', /주유|오일|sk에너지|gs칼텍스|s-oil|현대오일|주차/i]];
  function parseBank(rows) {
    var hi = -1, map = null;
    for (var i = 0; i < Math.min(rows.length, 30) && hi < 0; i++) {
      var hs = rows[i].map(function (h) { return cellStr(h).replace(/\s+/g, ''); }), m = {};
      hs.forEach(function (h, j) { if (!h) return; ['date', 'time', 'in', 'out', 'amount', 'type', 'bal', 'branch'].some(function (k) { if (m[k] == null && BH[k].test(h)) { if ((k === 'in' || k === 'out') && /잔액/.test(h)) return false; m[k] = j; return true; } return false; }); });
      if (m.date != null && ((m.in != null && m.out != null) || m.amount != null)) { hi = i; map = m; map._h = hs; }
    }
    if (hi < 0) return null;
    var used = {}; Object.keys(map).forEach(function (k) { if (k !== '_h') used[map[k]] = 1; });
    var txtCols = map._h.map(function (h, j) { return used[j] || !h || /번호|계좌$|순번|no\.?$/i.test(h) ? -1 : j; }).filter(function (j) { return j >= 0; });
    var out = [];
    rows.slice(hi + 1).forEach(function (r) {
      var d = toDate(r[map.date]); if (!d) return;
      var vin = map.in != null ? amt(r[map.in]) : 0, vout = map.out != null ? amt(r[map.out]) : 0;
      if (map.amount != null) { var a = amt(r[map.amount]), t = map.type != null ? cellStr(r[map.type]) : ''; if (/출금|지급|인출|out/i.test(t)) { vout = Math.abs(a); vin = 0; } else if (/입금|in/i.test(t)) { vin = Math.abs(a); vout = 0; } else if (a < 0) { vout = -a; vin = 0; } else { vin = a; vout = 0; } }
      if (!(vin > 0) && !(vout > 0)) return;
      var desc = txtCols.map(function (j) { return cellStr(r[j]); }).filter(function (s) { return s && !/^[-–]$/.test(s); });
      var seen = {}; desc = desc.filter(function (s) { if (seen[s]) return false; seen[s] = 1; return true; }).join(' · ').slice(0, 120);
      out.push({date: d, in: Math.round(vin), out: Math.round(vout), desc: desc});
    });
    return out;
  }
  function bankMatch(tx) {
    var B = balances(), parts = S.partners.filter(live);
    var openBy = {}; S.docs.forEach(function (d) { if (live(d) && d.type === 'stmt' && d._rem > 0) (openBy[d.pid] = openBy[d.pid] || []).push(d); });
    var used = {}, left = {}; // 같은 파일 안에서 같은 미수 전표·잔액을 두 번 쓰지 않게
    parts.forEach(function (p) { var b = B[p.id] || {}; left[p.id] = {in: Math.max(0, b.ar || 0), out: Math.max(0, b.ap || 0)}; });
    return tx.map(function (t) {
      var isIn = t.in > 0, a = isIn ? t.in : t.out, nd = nmNorm(t.desc), cands = [];
      parts.forEach(function (p) {
        if (isIn ? p.kind === 'buy' : p.kind === 'sale') return;
        var nn = nmNorm(p.name), cn = nmNorm(p.ceo), s = 0;
        if (nn.length >= 2 && nd.indexOf(nn) >= 0) s = 3; else if (nn.length >= 3) { var l = lcs(nn, nd); if (l >= 3 && l >= Math.ceil(nn.length * 0.6)) s = 2; }
        if (!s && cn.length >= 2 && nd.indexOf(cn) >= 0) s = 2;
        var bal = left[p.id][isIn ? 'in' : 'out'], exact = null;
        if (isIn) (openBy[p.id] || []).forEach(function (d) { if (!exact && !used[d.id] && Math.round(d._rem) === a) exact = d; });
        var as = exact || (bal && Math.round(bal) === a) ? 2 : bal >= a ? 1 : 0;
        if (s || as === 2) cands.push({p: p, s: s, as: as, exact: exact, bal: bal});
      });
      cands.sort(function (x, y) { return (y.s * 3 + y.as) - (x.s * 3 + x.as); });
      var c = cands[0], r = {t: t, isIn: isIn, a: a, act: 'skip', pid: '', did: '', conf: 'none', cat: ''};
      var dup = S.pays.filter(function (p) { return live(p) && p.date === t.date && Math.round(num(p.amt)) === a && p.kind === (isIn ? 'in' : 'out') && (p.memo || '').indexOf('은행') === 0; }).length || S.ex.filter(function (x) { return live(x) && x.date === t.date && Math.round(num(x.sup) + num(x.tax)) === a && (x.memo || '').indexOf('은행') === 0; }).length;
      if (dup) { r.conf = 'dup'; return r; }
      var tie = c && cands[1] && cands[1].s === c.s && cands[1].as === c.as;
      if (c && c.s >= 2 && c.as >= 1 && !tie) { r.act = 'pay'; r.pid = c.p.id; r.conf = 'sure'; }
      else if (c && c.s >= 2) { r.act = 'pay'; r.pid = c.p.id; r.conf = 'name'; r.off = true; r.note = tie ? '이름이 같은 거래처가 여럿' : (isIn ? '받을 돈보다 많음' : '줄 돈보다 많음'); }
      else if (c && c.as === 2 && cands.filter(function (x) { return x.as === 2; }).length === 1) { r.act = 'pay'; r.pid = c.p.id; r.conf = 'amt'; r.off = true; }
      if (r.pid && c.exact) { r.did = c.exact.id; used[c.exact.id] = 1; }
      if (r.pid) left[r.pid][isIn ? 'in' : 'out'] = Math.max(0, left[r.pid][isIn ? 'in' : 'out'] - a);
      if (!r.pid && !isIn) { var g = EXGUESS.filter(function (x) { return x[1].test(t.desc); })[0]; if (g) { r.cat = g[0]; r.act = 'ex'; r.conf = 'guess'; r.off = true; } }
      return r;
    });
  }
  var bk = {rows: []};
  function bankForm() {
    bk = {rows: []};
    openModal(dlgHead('은행 거래내역으로 수금·지급 맞추기', '인터넷뱅킹에서 받은 엑셀·CSV 파일을 올리세요') + '<div class="lg-imp">'
      + '<ol class="lg-steps"><li>인터넷뱅킹 → 거래내역 조회 → <b>엑셀(또는 CSV) 저장</b> (국민·신한·우리·하나·농협·기업·카카오·토스 등)</li><li>아래에 파일을 올리면 입금은 <b>거래처 수금</b>, 출금은 <b>지급·비용</b>으로 자동으로 짝을 찾습니다</li><li>표에서 확인·수정한 뒤 저장 — 같은 내역은 두 번 들어가지 않습니다</li></ol>'
      + '<div class="lg-drop" data-drop="bank">' + fileBtn('lg-bk-f', '.xlsx,.xls,.csv,.txt,.htm,.html', false, '거래내역 파일 고르기', 'pri') + '<span class="lg-mute">파일은 이 브라우저 안에서만 읽고 서버로 보내지 않습니다 · <button type="button" class="lg-link" data-act="bank-sample">예시 파일 받기</button></span></div>'
      + '<div id="lg-bk-prev"></div></div>', true);
    var f = $('#lg-bk-f'); f.onchange = function () { if (f.files[0]) bankFile(f.files[0]); };
    var z = $('.lg-drop'); z.ondragover = function (e) { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = function () { z.classList.remove('on'); }; z.ondrop = function (e) { e.preventDefault(); z.classList.remove('on'); if (e.dataTransfer.files[0]) bankFile(e.dataTransfer.files[0]); };
  }
  function bankFile(file) {
    if (file.size > 15 * 1024 * 1024) { toast('15MB 이하 파일만 읽을 수 있습니다.', true); return; }
    readTable(file).then(function (sheets) {
      var tx = null; sheets.some(function (s) { tx = parseBank(s.rows); return tx && tx.length; });
      if (!tx || !tx.length) { $('#lg-bk-prev').innerHTML = '<p class="lg-note warn">' + ico('alert') + '<span>거래일·입금·출금 칸을 찾지 못했습니다. 은행에서 받은 원래 파일인지 확인해 주세요. 계속 안 되면 첫 줄 제목을 <b>거래일자 · 내용 · 입금 · 출금</b>으로 바꿔서 올리면 됩니다.</span></p>'; return; }
      bk.rows = bankMatch(tx.slice(0, 3000)); bankPrev(); ev('bank_import', String(tx.length));
    }).catch(function () { toast('파일을 읽지 못했습니다. 엑셀(xlsx)이나 CSV로 다시 저장해 올려 주세요.', true); });
  }
  function bankPrev() {
    var el = $('#lg-bk-prev'); if (!el) return; var R = bk.rows, B = balances();
    var pin = S.partners.filter(function (p) { return live(p) && p.kind !== 'buy'; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); }), pout = S.partners.filter(function (p) { return live(p) && p.kind !== 'sale'; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    var n = {sure: 0, name: 0, amt: 0, guess: 0, none: 0, dup: 0}; R.forEach(function (r) { n[r.conf]++; });
    var sel = R.filter(function (r) { return r.act !== 'skip' && !r.off && r.conf !== 'dup'; });
    var CF = {sure: ['green', '확실'], name: ['amber', '이름만 일치'], amt: ['amber', '금액만 일치'], guess: ['amber', '비용 추정'], none: ['gray', '확인 필요'], dup: ['gray', '이미 기록됨']};
    el.innerHTML = '<div class="lg-imp-sum"><b>' + R.length + '건</b> · 입금 ' + R.filter(function (r) { return r.isIn; }).length + ' · 출금 ' + R.filter(function (r) { return !r.isIn; }).length + ' — <span class="green">확실 ' + n.sure + '</span> · 이름만 일치 ' + n.name + ' · 금액만 ' + n.amt + ' · 비용 추정 ' + n.guess + ' · 확인 필요 ' + n.none + (n.dup ? ' · 이미 기록 ' + n.dup : '') + '</div>'
      + '<div class="lg-chips"><button type="button" data-act="bk-f" data-v="all" class="on">전체</button><button type="button" data-act="bk-f" data-v="todo">확인 필요만</button></div>'
      + '<div class="lg-tw imp"><table class="lg-itbl lg-bk"><thead><tr><th><input type="checkbox" id="lg-bk-all" aria-label="모두 선택"></th><th>날짜</th><th>내용</th><th class="n">입금</th><th class="n">출금</th><th>어떻게 기록할까요</th><th>판단</th></tr></thead><tbody>'
      + R.map(function (r, i) {
        var opts = '<option value="skip"' + (r.act === 'skip' ? ' selected' : '') + '>기록 안 함</option>' + (r.isIn ? pin : pout).map(function (p) { var bb = B[p.id] || {}, bal = r.isIn ? bb.ar : bb.ap; return '<option value="p:' + esc(p.id) + '"' + (r.act === 'pay' && r.pid === p.id ? ' selected' : '') + '>' + (r.isIn ? '수금 ← ' : '지급 → ') + esc(p.name) + (bal > 0 ? ' (' + (r.isIn ? '받을' : '줄') + ' ' + man(bal) + ')' : '') + '</option>'; }).join('')
          + (!r.isIn ? '<optgroup label="비용으로 기록">' + EXCAT.map(function (c) { return '<option value="x:' + c + '"' + (r.act === 'ex' && r.cat === c ? ' selected' : '') + '>비용 · ' + c + '</option>'; }).join('') + '</optgroup>' : '');
        var on = r.act !== 'skip' && !r.off && r.conf !== 'dup';
        return '<tr data-row="' + i + '" class="' + (r.conf === 'dup' ? 'dup' : '') + (r.conf !== 'sure' && r.conf !== 'dup' ? ' todo' : '') + '"><td><input type="checkbox" data-bsel="' + i + '"' + (on ? ' checked' : '') + (r.conf === 'dup' ? ' disabled' : '') + ' aria-label="' + esc(r.t.desc) + ' 선택"></td><td>' + dot(r.t.date) + '</td><td class="ds">' + esc(r.t.desc || '-') + '</td><td class="n in">' + (r.isIn ? won(r.a) : '') + '</td><td class="n out">' + (r.isIn ? '' : won(r.a)) + '</td>'
          + '<td><select data-bact="' + i + '"' + (r.conf === 'dup' ? ' disabled' : '') + '>' + opts + '</select></td><td><span class="lg-b ' + CF[r.conf][0] + '">' + CF[r.conf][1] + '</span>' + (r.note ? ' <small class="lg-mute">' + esc(r.note) + '</small>' : '') + (r.did ? ' <small class="lg-mute">' + esc((byId('docs', r.did) || {}).no || '') + '</small>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>'
      + '<p class="lg-mute">확실 = 이름이 맞고 금액이 받을(줄) 돈 안에 있음 → 자동 체크 · 이름만 일치·금액만 일치·비용 추정은 확인 후 체크를 직접 켜야 저장됩니다. 비용으로 기록한 출금은 부가세 없음(증빙없음)으로 들어가니, 세금계산서·카드 영수증이 있으면 비용 화면에서 고쳐 주세요.</p>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button type="button" class="lg-btn pri" data-act="bank-go" id="lg-bk-go">' + ico('check') + '선택한 <b id="lg-bk-n">' + sel.length + '</b>건 기록</button></div>';
    function cnt() { $('#lg-bk-n').textContent = el.querySelectorAll('[data-bsel]:checked').length; }
    el.querySelectorAll('[data-bact]').forEach(function (s) { s.onchange = function () { var r = bk.rows[+s.getAttribute('data-bact')], v = s.value; if (v === 'skip') { r.act = 'skip'; } else if (v.indexOf('p:') === 0) { r.act = 'pay'; r.pid = v.slice(2); r.did = ''; } else { r.act = 'ex'; r.cat = v.slice(2); } var cb = el.querySelector('[data-bsel="' + s.getAttribute('data-bact') + '"]'); cb.checked = v !== 'skip'; cnt(); }; });
    el.querySelectorAll('[data-bsel]').forEach(function (c) { c.onchange = cnt; });
    $('#lg-bk-all').onchange = function () { var on = this.checked; el.querySelectorAll('[data-bsel]:not(:disabled)').forEach(function (c) { var r = bk.rows[+c.getAttribute('data-bsel')]; c.checked = on && r.act !== 'skip'; }); cnt(); };
  }
  function bankGo() {
    var np = 0, nx = 0, sp = 0, sx = 0;
    bk.rows.forEach(function (r, i) {
      var cb = document.querySelector('[data-bsel="' + i + '"]'); if (!cb || !cb.checked || r.act === 'skip' || r.conf === 'dup') return;
      var memo = ('은행 ' + (r.t.desc || '')).slice(0, 200);
      if (r.act === 'pay') { var p = byId('partners', r.pid); if (!p) return; var rec = {id: uid('Y'), kind: r.isIn ? 'in' : 'out', pid: p.id, pname: p.name, amt: r.a, date: r.t.date, method: '계좌이체', did: r.did || '', memo: memo, st: ''}; S.pays.push(rec); touch('pays', rec); np++; sp += r.a; }
      else if (r.act === 'ex') { var x = {id: uid('X'), date: r.t.date, side: 'buy', kind: 'none', cat: r.cat || '기타', pname: String(r.t.desc || '').slice(0, 60), sup: r.a, tax: 0, ded: '', memo: memo, st: ''}; S.ex.push(x); touch('ex', x); nx++; sx += r.a; }
    });
    if (!np && !nx) { toast('선택한 내역이 없습니다.', true); return; }
    closeModal(); commit(); toast('수금·지급 ' + np + '건(' + won(sp) + '원)' + (nx ? ', 비용 ' + nx + '건(' + won(sx) + '원)' : '') + '을 기록했습니다.');
  }
  function bankSample() { // 현재 장부의 받을 돈으로 시험용 은행 파일(국민은행 형식 비슷하게)을 만든다
    var B = balances(), rows = [['거래내역조회'], ['계좌번호', '123-456-789012'], ['조회기간', today()], [], ['거래일시', '적요', '보낸분/받는분', '송금메모', '출금액(원)', '입금액(원)', '잔액(원)', '거래점']], bal = 5000000, t = today();
    S.docs.filter(function (d) { return live(d) && d.type === 'stmt' && d._rem > 0; }).slice(0, 3).forEach(function (d, i) { var p = byId('partners', d.pid) || {name: d.pname}; bal += d._rem; rows.push([t.replace(/-/g, '.') + ' 1' + i + ':2' + i + ':00', '타행이체', (i === 1 && p.ceo ? p.ceo : p.name.replace(/\(주\)|㈜/g, '')), '', 0, d._rem, bal, '인터넷']); });
    rows.push([t.replace(/-/g, '.') + ' 09:00:00', '자동이체', 'KT통신요금', '', 55000, 0, bal -= 55000, '']);
    rows.push([t.replace(/-/g, '.') + ' 09:30:00', '타행이체', '김건물', '11월 월세', 330000, 0, bal -= 330000, '인터넷']);
    rows.push([t.replace(/-/g, '.') + ' 13:00:00', '체크카드', '편의점', '', 6500, 0, bal -= 6500, '']);
    var csv = rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    dlBlob('예시_은행거래내역.csv', new Blob(['﻿' + csv], {type: 'text/csv;charset=utf-8'}));
  }

  // ---------- 비용·영수증 (판매비와관리비, 카드·현금영수증 매출) ----------
  var EXCAT = ['임차료', '급여·상여', '4대보험(회사분)', '통신비', '수도광열비', '소모품비', '차량유지비', '여비교통비', '복리후생비', '접대비', '광고선전비', '지급수수료', '운반비', '보험료', '세금과공과', '수선비', '교육훈련비', '노무비(일용직)', '기타'];
  var EXK = {tax: '세금계산서', card: '카드', cash: '현금영수증', none: '증빙없음'};
  var NODED = {'급여·상여': 1, '4대보험(회사분)': 1, '접대비': 1, '세금과공과': 1, '보험료': 1};
  function exCost(x) { return num(x.sup) + (x.side === 'buy' && x.ded !== 'y' ? num(x.tax) : 0); } // 공제 못 받는 부가세는 비용에 포함
  function splitVat(total, has) { total = Math.round(num(total)); if (!has) return {sup: total, tax: 0}; var sup = Math.round(total / 1.1); return {sup: sup, tax: total - sup}; }
  var exF = {side: 'all', q: ''};
  function vEx() {
    var mon = today().slice(0, 7), qq = filter.q.trim().toLowerCase(), all = S.ex.filter(live), bm = 0, sm = 0, dm = 0;
    all.forEach(function (x) { if (String(x.date).slice(0, 7) !== mon) return; if (x.side === 'buy') { bm += exCost(x); if (x.ded === 'y') dm += num(x.tax); } else sm += num(x.sup) + num(x.tax); });
    var list = S.ex.filter(function (x) { return (exF.side === 'all' || x.side === exF.side) && (!qq || hit(x.cat + ' ' + x.pname + ' ' + x.memo, qq)); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    return '<div class="lg-stats">' + stat('이번 달 비용', won(bm) + '원', '공급가액 + 공제 안 되는 부가세', 'r') + stat('이번 달 카드·현금 매출', won(sm) + '원', '부가세 포함', 'g') + stat('이번 달 공제 매입세액', won(dm) + '원', '부가세에서 빼는 금액', 'b') + '</div>'
      + '<div class="lg-toolbar">' + search('항목·거래처·메모 검색') + '<div class="lg-chips">' + [['all', '전체'], ['buy', '비용'], ['sale', '카드·현금 매출']].map(function (o) { return '<button type="button" data-act="ex-f" data-v="' + o[0] + '"' + (exF.side === o[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + o[1] + '</button>'; }).join('') + '</div>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="sm-open">' + ico('up') + '영수증·카드내역 올리기</button><button type="button" class="lg-btn" data-act="ex-new" data-side="sale">' + ico('plus') + '카드·현금 매출</button><button type="button" class="lg-btn pri" data-act="ex-new" data-side="buy">' + ico('plus') + '비용</button></div></div>'
      + '<section class="lg-card flush">' + (list.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th>증빙</th><th class="n">금액 (부가세 포함)</th><th class="n">세액</th><th>공제</th></tr></thead><tbody>' + list.map(function (x) {
        var vd = x.st === 'void';
        return '<tr class="lg-row' + (vd ? ' void' : '') + '" data-act="ex-edit" data-id="' + esc(x.id) + '" tabindex="0"><td class="c-date">' + dot(x.date) + '</td><td class="c-kind">' + (x.side === 'sale' ? '<span class="lg-b green">매출</span>' : '<span class="lg-b amber">비용</span>') + '</td>'
          + '<td class="c-main"><b>' + esc(x.cat || '매출') + (x.pname ? ' · ' + esc(x.pname) : '') + '</b><small class="c-meta">' + dot(x.date) + ' · ' + (EXK[x.kind] || '') + (x.memo ? ' · ' + esc(x.memo) : '') + '</small>' + (x.memo ? '<small class="c-sub">' + esc(x.memo) + '</small>' : '') + '</td><td class="c-no">' + (EXK[x.kind] || '') + '</td>'
          + '<td class="n c-amt">' + won(num(x.sup) + num(x.tax)) + '원</td><td class="n">' + won(x.tax) + '</td><td class="c-st">' + (vd ? '<span class="lg-b gray">취소</span>' : x.side === 'sale' ? '' : x.ded === 'y' ? '<span class="lg-b blue">공제</span>' : num(x.tax) ? '<span class="lg-b gray">불공제</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : empt('ex', '아직 기록한 비용이 없습니다', '임차료·통신비·소모품 같은 비용과 카드·현금영수증 매출을 적으면 손익 보고서에 영업이익이, 부가세 초안에 공제 매입세액이 잡힙니다.', '<button type="button" class="lg-btn pri" data-act="ex-new" data-side="buy">' + ico('plus') + '첫 비용 기록</button>')) + '</section>'
      + '<p class="lg-mute lg-repnote">물건(재고) 매입은 <a href="#buy">구매 → 입고</a>로 적으세요. 여기는 재고가 아닌 비용과, 거래명세서 없이 카드·현금영수증으로 판 매출을 적는 곳입니다.</p>';
  }
  function exForm(o) {
    var x = o.id ? byId('ex', o.id) : null, side = x ? x.side : (o.side || 'buy'), d = x || {date: today(), kind: side === 'sale' ? 'card' : 'card', cat: side === 'sale' ? '카드 매출' : '', ded: ''};
    var total = x ? num(x.sup) + num(x.tax) : 0, hasVat = x ? num(x.tax) > 0 : true;
    openModal(dlgHead((x ? '' : '새 ') + (side === 'sale' ? '카드·현금영수증 매출' : '비용 (영수증)'), side === 'sale' ? '거래명세서 없이 카드·현금영수증으로 판 매출' : '재고가 아닌 비용 — 임차료·통신비·소모품 등') + '<form id="lg-xf" class="lg-form">'
      + fld('date', '날짜 *', d.date, 'type="date" required')
      + '<label><span>증빙</span><select name="kind">' + (side === 'sale' ? ['card', 'cash', 'none'] : ['card', 'cash', 'tax', 'none']).map(function (k) { return '<option value="' + k + '"' + (d.kind === k ? ' selected' : '') + '>' + (side === 'sale' && k === 'none' ? '현금 (증빙 없음)' : EXK[k]) + '</option>'; }).join('') + '</select></label>'
      + (side === 'buy' ? '<label><span>항목 *</span><select name="cat" required><option value="">항목 선택</option>' + EXCAT.map(function (c) { return '<option' + (d.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' : '<input type="hidden" name="cat" value="' + esc(d.cat || '카드 매출') + '">')
      + fld('pname', side === 'sale' ? '손님·내용' : '거래처·가맹점', d.pname, 'maxlength="60" placeholder="' + (side === 'sale' ? '예: 매장 판매' : '예: 건물주, KT') + '"')
      + fld('total', '금액 (부가세 포함) *', total ? won(total) : '', 'inputmode="numeric" class="lg-num" required autofocus')
      + '<label class="lg-chk"><input type="checkbox" name="vat"' + (hasVat ? ' checked' : '') + '><span>부가세 10% 포함</span></label>'
      + (side === 'buy' ? '<label class="lg-chk"><input type="checkbox" name="ded"' + (d.ded === 'y' ? ' checked' : '') + '><span>매입세액 공제 받기</span></label>' : '')
      + '<p class="lg-calc wide" id="lg-xc"></p>'
      + fld('memo', '메모', d.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (x ? (x.st === 'void' ? '<button type="button" class="lg-btn" data-act="ex-unvoid" data-id="' + esc(x.id) + '">취소 되돌리기</button>' : '<button type="button" class="lg-btn danger" data-act="ex-void" data-id="' + esc(x.id) + '">이 기록 취소</button>') : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    var form = $('#lg-xf'), touched = !!x;
    function autoDed() { if (side !== 'buy' || touched || !form.ded) return; form.ded.checked = form.vat.checked && form.kind.value !== 'none' && !NODED[form.cat.value]; }
    function calc() { var v = splitVat(form.total.value, form.vat.checked); $('#lg-xc').innerHTML = '공급가액 <b>' + won(v.sup) + '원</b> · 부가세 <b>' + won(v.tax) + '원</b>' + (side === 'buy' && form.ded ? (form.ded.checked ? ' · <span class="blue">부가세 신고 때 공제</span>' : v.tax ? ' · <span class="amber">공제 안 됨 → 비용에 포함</span>' : '') : ''); }
    form.addEventListener('input', function (e) { var t = e.target; if (t.classList.contains('lg-num')) { var n = String(t.value).replace(/[^\d]/g, ''); t.value = n ? (+n).toLocaleString('ko-KR') : ''; } if (t.name === 'ded') touched = true; if (t.name === 'kind' && t.value === 'none') form.vat.checked = side === 'sale'; if (t.name === 'cat' && (t.value === '급여·상여' || t.value === '4대보험(회사분)' || t.value === '세금과공과')) form.vat.checked = false; autoDed(); calc(); });
    form.addEventListener('change', function () { autoDed(); calc(); });
    autoDed(); calc();
    form.onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this), amt = Math.round(num(v.total));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return err(this, '날짜를 고르세요.'); if (side === 'buy' && !v.cat) return err(this, '항목을 고르세요.'); if (!(amt > 0)) return err(this, '금액을 입력하세요.');
      var sp = splitVat(amt, v.vat), rec = x || {id: uid('X'), side: side, st: ''};
      rec.date = v.date; rec.kind = v.kind; rec.cat = side === 'sale' ? (v.kind === 'cash' ? '현금영수증 매출' : v.kind === 'none' ? '현금 매출' : '카드 매출') : v.cat; rec.pname = v.pname; rec.sup = sp.sup; rec.tax = sp.tax;
      rec.ded = side === 'buy' ? (v.ded && sp.tax ? 'y' : (sp.tax ? 'n' : '')) : ''; rec.memo = v.memo;
      if (!x) S.ex.push(rec); touch('ex', rec); closeModal(); commit(); toast((side === 'sale' ? '매출 ' : '비용 ') + won(amt) + '원을 기록했습니다.');
    };
  }

  // ---------- 부가세 초안 (일반과세자, 신고 준비용) ----------
  var vatP = null;
  function vatPeriods(y) { return [['q1', '1~3월', y + '-01-01', y + '-03-31', '1기 예정', y + '-04-25'], ['q2', '4~6월', y + '-04-01', y + '-06-30', '1기 확정', y + '-07-25'], ['h1', '1기 (1~6월)', y + '-01-01', y + '-06-30', '1기 확정(개인 6개월)', y + '-07-25'],
    ['q3', '7~9월', y + '-07-01', y + '-09-30', '2기 예정', y + '-10-25'], ['q4', '10~12월', y + '-10-01', y + '-12-31', '2기 확정', (y + 1) + '-01-25'], ['h2', '2기 (7~12월)', y + '-07-01', y + '-12-31', '2기 확정(개인 6개월)', (y + 1) + '-01-25']]; }
  function vatCur() { if (vatP) return vatP; var t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7); return {y: y, k: m <= 3 ? 'q1' : m <= 6 ? 'q2' : m <= 9 ? 'q3' : 'q4'}; }
  function vatCalc(from, to) {
    var R = {s_tax: [0, 0], s_card: [0, 0], s_etc: [0, 0], s_free: [0, 0], b_tax: [0, 0], b_card: [0, 0], b_no: [0, 0], b_free: [0, 0]};
    function add(k, sup, tax) { R[k][0] += Math.round(num(sup)); R[k][1] += Math.round(num(tax)); }
    S.docs.forEach(function (d) { if (!live(d) || d.date < from || d.date > to) return;
      if (d.type === 'stmt') add(d.vat === 'none' ? 's_free' : 's_tax', d.sup, d.vat === 'none' ? 0 : d.tax);
      if (d.type === 'rcpt') add(d.vat === 'none' ? 'b_free' : 'b_tax', d.sup, d.vat === 'none' ? 0 : d.tax); });
    S.ex.forEach(function (x) { if (!live(x) || x.date < from || x.date > to) return;
      if (x.side === 'sale') add(x.kind === 'none' ? 's_etc' : 's_card', x.sup, x.tax);
      else if (x.ded === 'y' && num(x.tax)) add(x.kind === 'tax' ? 'b_tax' : 'b_card', x.sup, x.tax);
      else if (num(x.tax)) add('b_no', x.sup, x.tax); });
    R.out = R.s_tax[1] + R.s_card[1] + R.s_etc[1]; R.inp = R.b_tax[1] + R.b_card[1]; R.pay = R.out - R.inp;
    return R;
  }
  function vatView() {
    var c = vatCur(), P = vatPeriods(c.y), pr = P.filter(function (x) { return x[0] === c.k; })[0] || P[0], R = vatCalc(pr[2], pr[3]);
    function row(lbl, k, sub) { return '<tr><td>' + lbl + (sub ? '<small class="c-sub">' + sub + '</small>' : '') + '</td><td class="n">' + won(R[k][0]) + '</td><td class="n">' + won(R[k][1]) + '</td></tr>'; }
    var yr = +today().slice(0, 4);
    return '<div class="lg-toolbar"><select class="lg-sel" data-act="vat-y" aria-label="연도">' + [yr, yr - 1].map(function (y) { return '<option value="' + y + '"' + (y === c.y ? ' selected' : '') + '>' + y + '년</option>'; }).join('') + '</select>'
      + '<div class="lg-seg wrap" role="tablist" aria-label="신고 기간">' + P.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x[0] === c.k) + '" data-act="vat-p" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="vat-print">' + ico('print') + '인쇄</button><button type="button" class="lg-btn" data-act="xlsx">엑셀로 받기</button></div></div>'
      + '<div class="lg-stats">' + stat('매출세액', won(R.out) + '원', pr[1] + ' · ' + pr[4]) + stat('공제 매입세액', won(R.inp) + '원', '세금계산서·카드·현금영수증', 'b') + stat(R.pay >= 0 ? '납부 예상' : '환급 예상', won(Math.abs(R.pay)) + '원', '신고 기한 ' + dot(pr[5]), R.pay >= 0 ? 'r' : 'g') + '</div>'
      + '<section class="lg-card flush"><div class="lg-ch pad"><h3>' + c.y + '년 ' + pr[1] + ' 부가세 초안</h3><span class="lg-mute">원</span></div><div class="lg-tw rep"><table class="lg-table lg-rep lg-vat"><thead><tr><th>구분</th><th class="n">공급가액</th><th class="n">세액</th></tr></thead><tbody>'
      + '<tr class="grp"><td colspan="3">매출</td></tr>' + row('세금계산서 발급분', 's_tax', '거래명세서(과세) 기준 — 세금계산서를 발급했는지 확인') + row('카드·현금영수증 발행분', 's_card', '비용·영수증 화면의 카드·현금 매출') + row('기타 (증빙 없는 현금 매출)', 's_etc') + row('면세 매출', 's_free', '세액 없음')
      + '<tr class="sum"><td>매출세액 ⓐ</td><td class="n"></td><td class="n">' + won(R.out) + '</td></tr>'
      + '<tr class="grp"><td colspan="3">매입</td></tr>' + row('세금계산서 수취분', 'b_tax', '입고 + 세금계산서 비용') + row('카드·현금영수증 수취분 (공제)', 'b_card') + row('공제 안 되는 매입 (참고)', 'b_no', '접대비·증빙 없음 등 — 계산에서 뺌') + row('면세 매입 (계산서)', 'b_free', '세액 없음')
      + '<tr class="sum"><td>공제 매입세액 ⓑ</td><td class="n"></td><td class="n">' + won(R.inp) + '</td></tr>'
      + '<tr class="tot"><td>' + (R.pay >= 0 ? '납부할 세액 (ⓐ − ⓑ)' : '환급받을 세액 (ⓑ − ⓐ)') + '</td><td class="n"></td><td class="n">' + won(Math.abs(R.pay)) + '</td></tr>'
      + '</tbody></table></div></section>'
      + '<p class="lg-note">' + ico('alert') + '<span><b>신고 준비용 초안입니다.</b> 일반과세자 기준이며, 신용카드 매출 세액공제·의제매입세액·예정고지 납부액·가산세는 반영하지 않습니다. 실제 신고는 홈택스나 세무사를 통해 하세요. 개인 일반과세자는 보통 4·10월에 고지된 세액을 내고, 1·7월에 6개월 치를 확정 신고합니다(1기·2기 버튼).</span></p>';
  }
  function vatPrint() {
    var c = vatCur(), pr = vatPeriods(c.y).filter(function (x) { return x[0] === c.k; })[0], R = vatCalc(pr[2], pr[3]);
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다. 팝업을 허용해 주세요.', true); return; }
    function tr(l, k) { return '<tr><td>' + l + '</td><td style="text-align:right">' + won(R[k][0]) + '</td><td style="text-align:right">' + won(R[k][1]) + '</td></tr>'; }
    w.document.write('<!doctype html><meta charset="utf-8"><title>부가세 초안</title><style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#555;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #bbb;padding:6px 8px}th{background:#f1f1f1}.g td{background:#f6f6f6;font-weight:700}.t td{font-weight:700}</style>'
      + '<h1>' + esc(S.meta.name || '') + ' 부가세 초안</h1><p>' + c.y + '년 ' + pr[1] + ' (' + pr[4] + ') · 신고 기한 ' + dot(pr[5]) + ' · 사업자번호 ' + esc(S.meta.brn || '') + ' · 출력 ' + dot(today()) + '</p><table><thead><tr><th>구분</th><th>공급가액</th><th>세액</th></tr></thead><tbody>'
      + '<tr class="g"><td colspan="3">매출</td></tr>' + tr('세금계산서 발급분', 's_tax') + tr('카드·현금영수증 발행분', 's_card') + tr('기타(증빙 없음)', 's_etc') + tr('면세 매출', 's_free')
      + '<tr class="t"><td>매출세액</td><td></td><td style="text-align:right">' + won(R.out) + '</td></tr><tr class="g"><td colspan="3">매입</td></tr>' + tr('세금계산서 수취분', 'b_tax') + tr('카드·현금영수증 수취분', 'b_card') + tr('불공제(참고)', 'b_no') + tr('면세 매입', 'b_free')
      + '<tr class="t"><td>공제 매입세액</td><td></td><td style="text-align:right">' + won(R.inp) + '</td></tr><tr class="t"><td>' + (R.pay >= 0 ? '납부할 세액' : '환급받을 세액') + '</td><td></td><td style="text-align:right">' + won(Math.abs(R.pay)) + '</td></tr></tbody></table>'
      + '<p style="margin-top:12px">신고 준비용 초안(일반과세자). 신용카드 매출 세액공제·의제매입·예정고지·가산세 미반영. — 도구박스 장부</p>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 250);
  }

  // ---------- 원가·손익 보고서 ----------
  // 평균 원가(이동평균): 기초재고는 품목의 매입단가, 입고 때마다 (남은 수량×평균 + 입고 공급가액) ÷ 새 수량. 판매 원가 = 판매 수량 × 그때의 평균.
  function costing() {
    var ev = [], st = {}, avg = {}, cogs = {}, known = {};
    S.products.forEach(function (p) { st[p.id] = num(p.open); avg[p.id] = num(p.cost); known[p.id] = num(p.cost) > 0; });
    S.docs.forEach(function (d) { if (!live(d) || (d.type !== 'stmt' && d.type !== 'rcpt')) return; linesOf(d.id).forEach(function (l) { if (l.prod && st[l.prod] != null) ev.push({date: d.date, o: d.type === 'rcpt' ? 0 : 2, d: d, l: l}); }); });
    S.adj.forEach(function (a) { if (live(a) && st[a.prod] != null) ev.push({date: a.date, o: 1, a: a}); });
    ev.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : x.o - y.o; });
    ev.forEach(function (e) {
      if (e.a) { st[e.a.prod] += num(e.a.qty); return; }
      var pid = e.l.prod, q = num(e.l.qty);
      if (e.d.type === 'rcpt') {
        var have = Math.max(0, st[pid]), unit = q ? num(e.l.sup) / q : 0;
        avg[pid] = have + q > 0 ? (have * avg[pid] + q * unit) / (have + q) : unit; st[pid] += q; if (unit > 0) known[pid] = true;
      } else { cogs[e.d.id + ':' + e.l.n] = q * avg[pid]; st[pid] -= q; }
    });
    return {avg: function (pid) { return avg[pid] || 0; }, line: function (did, n) { return cogs[did + ':' + n]; }, known: function (pid) { return !!known[pid]; }};
  }
  function report(from, to) {
    var CO = costing(), M = [], idx = {}, tot = {sale: 0, cogs: 0, gp: 0, opex: 0, op: 0, buy: 0, pin: 0, pout: 0}, byP = {}, byI = {}, byC = {}, noCost = 0;
    var y = +from.slice(0, 4), m = +from.slice(5, 7) - 1, endK = to.slice(0, 7);
    for (var i = 0; i < 24; i++) { var x = new Date(y, m + i, 1), k = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); if (k > endK) break; idx[k] = M.length; M.push({key: k, label: x.getFullYear() + '.' + String(x.getMonth() + 1).padStart(2, '0'), sale: 0, cogs: 0, gp: 0, opex: 0, op: 0, buy: 0, pin: 0, pout: 0}); }
    function at(date) { return date >= from && date <= to && idx[String(date).slice(0, 7)] != null ? M[idx[String(date).slice(0, 7)]] : null; }
    S.docs.forEach(function (d) {
      if (!live(d)) return; var r = at(d.date); if (!r) return;
      if (d.type === 'rcpt') { r.buy += num(d.sup); return; }
      if (d.type !== 'stmt') return;
      var bp = byP[d.pid || d.pname] || (byP[d.pid || d.pname] = {name: d.pname, sale: 0, gp: 0});
      linesOf(d.id).forEach(function (l) {
        var c = l.prod ? CO.line(d.id, l.n) : undefined, sup = num(l.sup);
        if (c == null || (l.prod && !CO.known(l.prod))) { c = 0; noCost += sup; }
        r.sale += sup; r.cogs += c; bp.sale += sup; bp.gp += sup - c;
        var key = l.prod || ('n:' + l.name), bi = byI[key] || (byI[key] = {name: l.name || '(품명 없음)', qty: 0, sale: 0, gp: 0, noc: !l.prod || !CO.known(l.prod)});
        bi.qty += num(l.qty); bi.sale += sup; bi.gp += sup - c;
      });
    });
    S.pays.forEach(function (p) { if (!live(p)) return; var r = at(p.date); if (!r) return; if (p.kind === 'in') r.pin += num(p.amt); else r.pout += num(p.amt); });
    S.ex.forEach(function (x) { if (!live(x)) return; var r = at(x.date); if (!r) return;
      if (x.side === 'sale') { r.sale += num(x.sup); noCost += num(x.sup); var bs = byP['ex:' + x.cat] || (byP['ex:' + x.cat] = {name: x.cat, sale: 0, gp: 0}); bs.sale += num(x.sup); bs.gp += num(x.sup); }
      else { var cst = exCost(x); r.opex += cst; byC[x.cat] = (byC[x.cat] || 0) + cst; } });
    M.forEach(function (r) { r.sale = Math.round(r.sale); r.cogs = Math.round(r.cogs); r.gp = r.sale - r.cogs; r.opex = Math.round(r.opex); r.op = r.gp - r.opex; Object.keys(tot).forEach(function (k) { tot[k] += r[k]; }); });
    function top(o) { return Object.keys(o).map(function (k) { return o[k]; }).filter(function (v) { return v.sale; }).sort(function (a, b) { return b.sale - a.sale; }).slice(0, 5); }
    var cats = Object.keys(byC).map(function (k) { return {name: k, amt: Math.round(byC[k])}; }).sort(function (a, b) { return b.amt - a.amt; });
    return {months: M, tot: tot, partners: top(byP), items: top(byI), cats: cats, noCost: Math.round(noCost)};
  }
  var repP = 'year';
  function repRange() {
    var t = today(), y = +t.slice(0, 4);
    if (repP === 'last') return [(y - 1) + '-01-01', (y - 1) + '-12-31', (y - 1) + '년'];
    if (repP === '12m') { var x = new Date(y, +t.slice(5, 7) - 12, 1); return [x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-01', t, '최근 12개월']; }
    return [y + '-01-01', t, y + '년 (오늘까지)'];
  }
  function pct(a, b) { return b ? (Math.round(a / b * 1000) / 10) + '%' : '–'; }
  function repChart(M) {
    var max = 0; M.forEach(function (r) { max = Math.max(max, r.sale, Math.abs(r.gp)); });
    if (!max) return '<div class="lg-chart-empty">' + ico('chart', 'big') + '<p>이 기간에 거래명세서가 없습니다. 거래명세서를 쓰면 월별 매출과 이익이 여기에 그려집니다.</p></div>';
    var step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step, nar = window.innerWidth < 700, W = nar ? 560 : 1000, H = nar ? 300 : 260, L = 56, B = 28, T = 10, pw = (W - L - 8) / M.length, bw = Math.min(22, pw / 3.2), y0 = function (v) { return T + (H - T - B) * (1 - Math.max(0, v) / top); }, g = '';
    for (var i = 0; i <= 4; i++) { var v = top * i / 4, yy = y0(v); g += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + yy + '" y2="' + yy + '" class="gl"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end" class="ax">' + (v ? man(v) : '0') + '</text>'; }
    M.forEach(function (r, i) { var cx = L + pw * i + pw / 2;
      g += '<rect x="' + (cx - bw - 1) + '" y="' + y0(r.sale) + '" width="' + bw + '" height="' + Math.max(0, H - B - y0(r.sale)) + '" rx="3" class="bs"><title>' + r.label + ' 매출 ' + won(r.sale) + '원</title></rect>';
      g += '<rect x="' + (cx + 1) + '" y="' + y0(r.gp) + '" width="' + bw + '" height="' + Math.max(0, H - B - y0(r.gp)) + '" rx="3" class="bg"><title>' + r.label + ' 매출총이익 ' + won(r.gp) + '원</title></rect>';
      g += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + (+r.key.slice(5)) + '월</text>'; });
    return '<svg class="lg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="월별 매출과 매출총이익. ' + esc(M.map(function (r) { return r.label + ' 매출 ' + won(r.sale) + '원 이익 ' + won(r.gp) + '원'; }).join('. ')) + '">' + g + '</svg>';
  }
  var repTab = 'pl';
  function vReports() {
    var tabs = '<div class="lg-tabs" role="tablist" aria-label="보고서 종류">' + [['pl', '손익'], ['vat', '부가세 초안']].map(function (o) { return '<button type="button" role="tab" aria-selected="' + (repTab === o[0]) + '" data-act="rep-tab" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    return tabs + (repTab === 'vat' ? vatView() : vPL());
  }
  function vPL() {
    var rg = repRange(), R = report(rg[0], rg[1]), T = R.tot;
    var head = '<div class="lg-toolbar"><div class="lg-seg" role="tablist" aria-label="기간">' + [['year', '올해'], ['12m', '최근 12개월'], ['last', '작년']].map(function (o) { return '<button type="button" role="tab" aria-selected="' + (repP === o[0]) + '" data-act="rep-p" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="rep-print">' + ico('print') + '인쇄</button><button type="button" class="lg-btn" data-act="xlsx">엑셀로 받기</button></div></div>';
    var stats = '<div class="lg-stats rep">' + stat('매출 (공급가액)', won(T.sale) + '원', rg[2]) + stat('매출총이익', won(T.gp) + '원', '이익률 ' + pct(T.gp, T.sale), T.gp < 0 ? 'r' : 'g') + stat('영업이익', won(T.op) + '원', '비용 ' + won(T.opex) + '원 뺀 뒤 · ' + pct(T.op, T.sale), T.op < 0 ? 'r' : 'b') + '</div>';
    var warn = R.noCost ? '<p class="lg-note warn">' + ico('alert') + '원가를 모르는 매출 ' + won(R.noCost) + '원은 원가 0원으로 계산했습니다(품목 없이 적은 줄, 매입 단가·입고 기록이 없는 품목, 카드·현금 매출). 품목에 매입 단가를 넣으면 정확해집니다.</p>' : '';
    var rows = R.months.map(function (r) { return '<tr><td>' + r.label + '</td><td class="n">' + won(r.sale) + '</td><td class="n">' + won(r.cogs) + '</td><td class="n' + (r.gp < 0 ? ' red' : '') + '"><b>' + won(r.gp) + '</b></td><td class="n">' + pct(r.gp, r.sale) + '</td><td class="n">' + won(r.opex) + '</td><td class="n' + (r.op < 0 ? ' red' : '') + '"><b>' + won(r.op) + '</b></td><td class="n">' + won(r.buy) + '</td><td class="n">' + won(r.pin) + '</td><td class="n">' + won(r.pout) + '</td></tr>'; }).join('');
    var table = '<section class="lg-card flush"><div class="lg-ch pad"><h3>월별 손익</h3><span class="lg-mute">원 · 부가세 제외</span></div><div class="lg-tw rep"><table class="lg-table lg-rep"><thead><tr><th>월</th><th class="n">매출</th><th class="n">매출원가</th><th class="n">매출총이익</th><th class="n">이익률</th><th class="n">비용</th><th class="n">영업이익</th><th class="n">매입</th><th class="n">수금</th><th class="n">지급</th></tr></thead><tbody>' + rows
      + '</tbody><tfoot><tr><td>합계</td><td class="n">' + won(T.sale) + '</td><td class="n">' + won(T.cogs) + '</td><td class="n"><b>' + won(T.gp) + '</b></td><td class="n">' + pct(T.gp, T.sale) + '</td><td class="n">' + won(T.opex) + '</td><td class="n"><b>' + won(T.op) + '</b></td><td class="n">' + won(T.buy) + '</td><td class="n">' + won(T.pin) + '</td><td class="n">' + won(T.pout) + '</td></tr></tfoot></table></div></section>';
    function rank(list, kind) { return list.length ? '<ol class="lg-rank">' + list.map(function (x, i) { return '<li><span class="no">' + (i + 1) + '</span><span class="nm">' + esc(x.name) + (kind === 'i' && x.noc ? ' <small class="lg-mute">원가 없음</small>' : '') + '</span><span class="v"><b>' + won(x.sale) + '원</b><small>이익 ' + won(x.gp) + '원 · ' + pct(x.gp, x.sale) + '</small></span></li>'; }).join('') + '</ol>' : '<p class="lg-mute pad">이 기간 매출이 없습니다.</p>'; }
    return stats + head + warn
      + '<section class="lg-card"><div class="lg-ch"><h3>월별 매출과 매출총이익</h3><span class="lg-leg"><i class="s"></i>매출 <i class="g"></i>매출총이익</span></div>' + repChart(R.months) + '</section>'
      + table
      + '<div class="lg-grid2 eq"><section class="lg-card"><div class="lg-ch"><h3>거래처별 매출 TOP 5</h3></div>' + rank(R.partners, 'p') + '</section><section class="lg-card"><div class="lg-ch"><h3>품목별 매출 TOP 5</h3></div>' + rank(R.items, 'i') + '</section></div>'
      + '<section class="lg-card"><div class="lg-ch"><h3>비용 항목별</h3><a class="lg-link" href="#ex">비용 기록하기 →</a></div>' + (R.cats.length ? '<ol class="lg-rank">' + R.cats.map(function (x, i) { return '<li><span class="no">' + (i + 1) + '</span><span class="nm">' + esc(x.name) + '</span><span class="v"><b>' + won(x.amt) + '원</b><small>' + pct(x.amt, T.opex) + '</small></span></li>'; }).join('') + '</ol>' : '<p class="lg-mute pad">이 기간에 기록한 비용이 없습니다. 임차료·통신비 같은 비용을 적으면 영업이익이 정확해집니다.</p>') + '</section>'
      + '<p class="lg-mute lg-repnote">매출 = 거래명세서 공급가액 + 카드·현금영수증 매출(취소 제외). 매출원가 = 판매 수량 × 그때의 평균 원가(입고 단가 이동평균). 비용 = 비용·영수증 화면의 공급가액 + 공제 안 되는 부가세. 영업이익 = 매출총이익 − 비용. 감가상각·이자·법인세는 넣지 않습니다.</p>';
  }
  function repPrint() {
    var rg = repRange(), R = report(rg[0], rg[1]), T = R.tot;
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다. 팝업을 허용해 주세요.', true); return; }
    var td = function (v) { return '<td style="text-align:right">' + won(v) + '</td>'; };
    w.document.write('<!doctype html><meta charset="utf-8"><title>손익 보고서</title><style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#555;font-size:13px}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #bbb;padding:5px 7px}th{background:#f1f1f1}tfoot td{font-weight:700;background:#fafafa}</style>'
      + '<h1>' + esc(S.meta.name || '') + ' 손익 보고서</h1><p>' + esc(rg[2]) + ' · 단위 원 · 부가세 제외 · 출력 ' + dot(today()) + '</p><table><thead><tr><th>월</th><th>매출</th><th>매출원가</th><th>매출총이익</th><th>이익률</th><th>비용</th><th>영업이익</th><th>매입</th><th>수금</th><th>지급</th></tr></thead><tbody>'
      + R.months.map(function (r) { return '<tr><td>' + r.label + '</td>' + td(r.sale) + td(r.cogs) + td(r.gp) + '<td style="text-align:right">' + pct(r.gp, r.sale) + '</td>' + td(r.opex) + td(r.op) + td(r.buy) + td(r.pin) + td(r.pout) + '</tr>'; }).join('')
      + '</tbody><tfoot><tr><td>합계</td>' + td(T.sale) + td(T.cogs) + td(T.gp) + '<td style="text-align:right">' + pct(T.gp, T.sale) + '</td>' + td(T.opex) + td(T.op) + td(T.buy) + td(T.pin) + td(T.pout) + '</tr></tfoot></table>'
      + '<p style="margin-top:12px">매출원가는 입고 단가 이동평균 기준. 영업이익 = 매출총이익 − 기록한 비용. — 도구박스 장부</p>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 250);
  }

  // ---------- 일정·메모 (매출·매입 일정, 수금 예정 자동 표시, 구글 캘린더로 보내기) ----------
  // 구글 캘린더 권한은 받지 않는다: 일정마다 "구글 캘린더에 추가" 링크(사용자가 눌러 확인 후 저장) + .ics 파일(구글 캘린더 가져오기)
  var calM = today().slice(0, 7);
  var CK = {sale: ['매출', 'sale'], buy: ['매입', 'buy'], etc: ['메모', 'etc'], due: ['수금 예정', 'due']};
  function shiftM(ym, d) { var x = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + d, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); }
  function calEvents(from, to) { // from~to (YYYY-MM-DD, 포함)
    var out = [];
    S.cal.forEach(function (c) { if (live(c) && c.date >= from && c.date <= to) out.push({id: c.id, date: c.date, kind: c.kind || 'etc', title: c.title, amt: num(c.amt), done: c.done === 'y', memo: c.memo}); });
    balances();
    S.docs.forEach(function (d) { if (live(d) && d.type === 'stmt' && d._rem > 0 && d.due && d.due >= from && d.due <= to) out.push({did: d.id, date: d.due, kind: 'due', title: '수금 예정 · ' + d.pname, amt: d._rem, auto: true, over: d.due < today(), memo: d.no}); });
    for (var vy = +from.slice(0, 4); vy <= +to.slice(0, 4); vy++) [['01', '2기 확정'], ['04', '1기 예정'], ['07', '1기 확정'], ['10', '2기 예정']].forEach(function (z) { var dd = vy + '-' + z[0] + '-25'; if (dd >= from && dd <= to) out.push({vat: 1, date: dd, kind: 'etc', title: '부가세 신고·납부 기한 (' + z[1] + ')', amt: 0, auto: true, memo: '보고서 → 부가세 초안에서 금액 확인'}); });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.auto ? -1 : 1); });
  }
  function monthGrid(ym) { // 일요일 시작 6주
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), days = [];
    for (var i = 0; i < 42; i++) { var x = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); days.push({d: x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'), n: x.getDate(), out: x.getMonth() !== m, w: x.getDay()}); }
    if (days[35].out) days = days.slice(0, 35);
    return days;
  }
  function byDate(evs) { var o = {}; evs.forEach(function (e) { (o[e.date] = o[e.date] || []).push(e); }); return o; }
  function mLabel(ym) { return ym.slice(0, 4) + '년 ' + (+ym.slice(5, 7)) + '월'; }
  function miniCal() {
    if (!mode) return '';
    var G = monthGrid(calM), E = byDate(calEvents(G[0].d, G[G.length - 1].d)), t = today();
    var up = calEvents(t, addDays(t, 30)).filter(function (e) { return !e.done; }).slice(0, 3), od = calEvents('2000-01-01', addDays(t, -1)).filter(function (e) { return e.over; }).length;
    return '<div class="mc-h"><b>' + mLabel(calM) + '</b><span><button type="button" data-act="cal-m" data-d="-1" aria-label="이전 달">' + ico('left') + '</button><button type="button" data-act="cal-m" data-d="1" aria-label="다음 달">' + ico('right') + '</button></span></div>'
      + '<div class="mc-g" role="grid">' + '일월화수목금토'.split('').map(function (w, i) { return '<span class="wd' + (i === 0 ? ' su' : '') + '">' + w + '</span>'; }).join('')
      + G.map(function (x) { var e = E[x.d] || [], k = {}; e.forEach(function (v) { k[v.over ? 'over' : v.kind] = 1; });
          return '<button type="button" class="dd' + (x.out ? ' out' : '') + (x.d === t ? ' td' : '') + (x.w === 0 ? ' su' : '') + '" data-act="cal-day" data-date="' + x.d + '" aria-label="' + x.d + (e.length ? ' 일정 ' + e.length + '건' : '') + '">' + x.n
            + (e.length ? '<i>' + Object.keys(k).slice(0, 3).map(function (z) { return '<em class="' + z + '"></em>'; }).join('') + '</i>' : '') + '</button>'; }).join('') + '</div>'
      + '<div class="mc-up">' + (od ? '<a href="#cal" class="red">' + ico('alert') + '연체 수금 ' + od + '건</a>' : '')
      + (up.length ? up.map(function (e) { return '<button type="button" data-act="cal-day" data-date="' + e.date + '"><span class="dt">' + (+e.date.slice(5, 7)) + '/' + (+e.date.slice(8)) + '</span><span class="tx ' + e.kind + '">' + esc(e.title) + '</span></button>'; }).join('') : '<p>30일 안에 잡힌 일정이 없습니다.</p>')
      + '</div><div class="mc-a"><button type="button" data-act="cal-new">' + ico('plus') + '일정 메모</button><a href="#cal">' + ico('cal') + '달력 크게</a></div>';
  }
  function gcalUrl(e) {
    var d = e.date.replace(/-/g, ''), d2 = addDays(e.date, 1).replace(/-/g, '');
    var det = (CK[e.kind] ? CK[e.kind][0] : '메모') + (e.amt ? ' · ' + won(e.amt) + '원' : '') + (e.memo ? '\n' + e.memo : '') + '\n도구박스 장부에서 보냄';
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.title || '장부 일정') + '&dates=' + d + '/' + d2 + '&details=' + encodeURIComponent(det);
  }
  function evRow(e) {
    var tag = e.over ? '<span class="lg-b red">연체</span>' : '<span class="lg-b ' + ({sale: 'blue', buy: 'amber', etc: 'gray', due: 'green'}[e.kind] || 'gray') + '">' + (CK[e.kind] || CK.etc)[0] + '</span>';
    return '<div class="lg-ev' + (e.done ? ' done' : '') + '">' + (e.auto ? '<span class="ck auto" title="거래명세서 결제 기한에서 자동 표시">' + ico('sales') + '</span>' : '<button type="button" class="ck" data-act="cal-done" data-id="' + esc(e.id) + '" aria-label="' + (e.done ? '완료 취소' : '완료로 표시') + '" aria-pressed="' + e.done + '">' + (e.done ? ico('check') : '') + '</button>')
      + '<div class="m">' + tag + '<b>' + esc(e.title) + '</b>' + (e.amt ? '<span class="amt">' + won(e.amt) + '원</span>' : '') + (e.memo && !e.auto ? '<small>' + esc(e.memo) + '</small>' : '') + '</div>'
      + '<div class="r">' + (e.vat ? '<a class="lg-btn sm" href="#reports" data-act="rep-tab" data-v="vat">부가세 초안</a>' : e.auto ? '<button type="button" class="lg-btn sm" data-act="doc-open" data-id="' + esc(e.did) + '">명세서</button>' : '<button type="button" class="lg-btn sm" data-act="cal-edit" data-id="' + esc(e.id) + '">고치기</button>')
      + '<a class="lg-btn sm" href="' + esc(gcalUrl(e)) + '" target="_blank" rel="noopener" title="구글 캘린더에 이 일정을 추가합니다">' + ico('gcal') + '구글 캘린더</a></div></div>';
  }
  function dayView(date) {
    var e = calEvents(date, date), d = new Date(date + 'T00:00:00');
    openModal(dlgHead((d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + '일월화수목금토'.charAt(d.getDay()) + '요일', e.length ? '일정 ' + e.length + '건' : '잡힌 일정이 없습니다')
      + '<div class="lg-evs">' + (e.length ? e.map(evRow).join('') : '<p class="lg-mute">이 날에 매출·매입 일정이나 메모를 남겨 두세요.</p>') + '</div>'
      + '<div class="lg-fa"><button type="button" class="lg-btn" data-act="cal-new" data-date="' + date + '" data-kind="sale">+ 매출 일정</button><button type="button" class="lg-btn" data-act="cal-new" data-date="' + date + '" data-kind="buy">+ 매입 일정</button><button type="button" class="lg-btn pri" data-act="cal-new" data-date="' + date + '">+ 메모</button></div>', true);
  }
  function calForm(c) {
    c = c || {}; var isNew = !c.id;
    openModal(dlgHead(isNew ? '일정 메모 추가' : '일정 고치기', '장부와 함께 ' + (mode === 'sheet' ? '내 구글 시트 "일정" 탭' : '이 브라우저') + '에 저장됩니다') + '<form id="lg-cf" class="lg-form">'
      + fld('date', '날짜 *', c.date || today(), 'type="date" required')
      + '<label><span>구분</span><select name="kind">' + [['sale', '매출 (받을 일·납품)'], ['buy', '매입 (줄 일·입고)'], ['etc', '메모']].map(function (o) { return '<option value="' + o[0] + '"' + ((c.kind || 'etc') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
      + '<label><span>거래처 (선택)</span><select name="pid">' + partnerOptions(c.kind === 'buy' ? 'buy' : 'sale', c.pid || '').replace('거래처 선택', '없음') + '</select></label>'
      + fld('title', '내용 *', c.title, 'required maxlength="80" autofocus placeholder="예: 한빛상사 납품, 대한포장 잔금"', 'wide') + fld('amt', '금액 (선택)', c.amt ? won(c.amt) : '', 'inputmode="numeric" maxlength="15"')
      + '<label class="lg-chk"><input type="checkbox" name="done"' + (c.done === 'y' ? ' checked' : '') + '><span>완료</span></label>' + fld('memo', '메모', c.memo, 'maxlength="200"', 'wide')
      + (c.share ? '<div class="wide lg-sub"><b>업체 회신</b><p id="lg-share-st">확인 중…</p></div>' : '')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (!isNew ? '<button type="button" class="lg-btn danger" data-act="cal-del" data-id="' + esc(c.id) + '">지우기</button>' : '') + (!isNew && c.pid ? '<button type="button" class="lg-btn" data-act="item-share" data-tab="cal" data-id="' + esc(c.id) + '">거래처에 일정 보내기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    if (c.share) shareStatus(c);
    $('#lg-cf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return err(this, '날짜를 고르세요.'); if (!v.title) return err(this, '내용을 입력하세요.');
      var rec = isNew ? {id: uid('E'), st: ''} : byId('cal', c.id);
      rec.date = v.date; rec.kind = v.kind; rec.title = v.title; rec.amt = Math.round(num(v.amt)); rec.done = v.done ? 'y' : ''; rec.memo = v.memo; var cp = v.pid ? byId('partners', v.pid) : null; rec.pid = cp ? cp.id : ''; rec.pname = cp ? cp.name : '';
      if (isNew) S.cal.push(rec); touch('cal', rec); calM = rec.date.slice(0, 7);
      closeModal(); commit(); toast(isNew ? '일정을 저장했습니다.' : '일정을 고쳤습니다.'); if (c._back) { ledP.f = 'all'; ledP.q = ''; ledgerView(c._back); }
    };
  }
  // ---------- 인사·현장 (2026-11-18): 근로계약서(링크 서명)·직원 명부·현장 출퇴근을 장부 안에서 ----------
  // 근로계약서·출퇴근 화면(/labor-contract/·/attend/)이 이 브라우저에 남긴 목록을 읽어 보여 주고, 서명이 끝난 계약은 '직원' 탭에 자동 기록한다.
  var LC_TYPES = {reg: '정규직', fix: '계약직', day: '일용직', part: '단시간'}, hrState = {};
  function hrLs(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function hrPrefill() {
    var me = S.meta || {};
    try { var co = hrLs('dgb-lc-co', {}); ['coName:name', 'coCeo:ceo', 'coBrn:brn', 'coAddr:addr', 'coTel:tel'].forEach(function (x) { var a = x.split(':'); if (me[a[1]]) co[a[0]] = me[a[1]]; }); localStorage.setItem('dgb-lc-co', JSON.stringify(co)); } catch (e) {}
    try { if (me.name) localStorage.setItem('dgb-att-me-co', JSON.stringify({co: me.name})); } catch (e) {}
  }
  var hrRetry = {};
  function hrSync() {
    if (!S.staff) S.staff = [];
    // 보낸 근로계약서마다 서명 상태를 확인하고, 서명된 계약은 직원 명부에 한 번만 넣는다
    var sent = hrLs('dgb-lc-sent', []); if (!sent.length || !(window.crypto && crypto.subtle)) return;
    sent.forEach(function (x) {
      var st0 = hrState[x.id]; if (st0 && !(st0 === 'err' && Date.now() - (hrRetry[x.id] || 0) > 60000)) return; hrState[x.id] = 'load'; hrRetry[x.id] = Date.now(); // 실패하면 1분 뒤에만 다시 (무한 요청 방지, Grok 2차)
      xapi('/api/esign/doc?id=' + x.id).then(function (r) {
        if (r.state === 'NOT_FOUND') { hrState[x.id] = 'gone'; return hrPaint(); }
        if (r.state !== 'OK') { hrState[x.id] = 'err'; return hrPaint(); }
        if (!r.signed) { hrState[x.id] = 'wait'; return hrPaint(); }
        return xopen(x.k, r.sct, r.siv).then(function (sg) { // 서명 본문을 풀어 형식을 확인한 뒤에만 '서명됨' (Grok 2차)
          if (!sg || !String(sg.wn || '').trim() || !/^data:image\/png;base64,/.test(String(sg.ws || ''))) { hrState[x.id] = 'bad'; return hrPaint(); }
          hrState[x.id] = 'signed';
          if (S.staff.some(function (s) { return s.cid === x.id; })) return hrPaint();
          return xopen(x.k, r.ct, r.iv).then(function (doc) {
          var d = doc.d || {}, rec = {id: uid('W'), name: d.wName || x.n, tel: d.wTel || '', job: d.job || '', ctype: d.type || x.t || '', start: d.start || '', end: d.end || '', paytype: d.payType || '', pay: num(d.pay), place: d.place || '', signed: r.sat > 0 ? new Date(r.sat * 1000 + 9 * 3600e3).toISOString().slice(0, 10) : today(), cid: x.id, memo: '', st: ''};
          if (S.staff.some(function (s) { return s.cid === x.id; })) return;
          S.staff.push(rec); touch('staff', rec); commit(); toast(rec.name + ' 님 근로계약 서명 확인 → 직원 명부에 넣었습니다.');
        }).then(hrPaint);
        });
      }).catch(function () { hrState[x.id] = 'err'; hrPaint(); });
    });
  }
  function hrPaint() { if (view === 'hr') render(); }

  // ---------- 현장 (2026-11-19): 인사(본사)와 분리. 현장 개설 → 그 현장의 근로자·근로계약서·출퇴근·출력일보·사진대지·품의서·관련 문서·비용 ----------
  var SITE_ST = {plan: ['예정', 'gray'], run: ['진행', 'blue'], done: ['완료', 'green']};
  function siteInit() { ['sites', 'appr', 'psheets', 'staff', 'daily'].forEach(function (t) { if (!S[t]) S[t] = []; }); }
  function siteNorm(v) { return String(v || '').replace(/\s+/g, '').toLowerCase(); }
  function staffSite(w) { siteInit(); if (w.sid) { var a = byId('sites', w.sid); if (a && live(a)) return a; } var n = siteNorm(w.place); if (!n) return null; return S.sites.filter(function (x) { return live(x) && siteNorm(x.name) === n; })[0] || null; }
  function siteStaff(t) { return S.staff.filter(function (w) { return live(w) && staffSite(w) === t; }); }
  function siteAtt(t) { var n = siteNorm(t.name); return hrLs('dgb-att-sites', []).filter(function (x) { return x && siteNorm(x.n) === n; }); }
  function sitePs(t) { return S.psheets.filter(function (g) { return live(g) && (g.sid === t.id || (!g.sid && g.site && siteNorm(g.site) === siteNorm(t.name))); }); }
  function siteAppr(t) { return S.appr.filter(function (a) { return live(a) && a.sid === t.id; }); }
  function siteDocs(t) { var n = siteNorm(t.name); if (n.length < 3) return []; return S.docs.filter(function (d) { return live(d) && DOCT[d.type] && (siteNorm(d.title).indexOf(n) >= 0 || siteNorm(d.sub).indexOf(n) >= 0 || siteNorm(d.memo).indexOf(n) >= 0); }); }
  function siteEx(t) { var n = siteNorm(t.name); if (n.length < 3) return []; return S.ex.filter(function (x) { return live(x) && (siteNorm(x.pname) === n || siteNorm(x.memo).indexOf(n) >= 0); }); }
  function siteBadge(t) { var b = SITE_ST[t.state] || SITE_ST.run; return '<span class="lg-b ' + b[1] + '">' + b[0] + '</span>'; }
  function vSite() {
    siteInit(); setTimeout(hrSync, 0);
    var sf = filter.site || 'open', qq = filter.q.trim(), att = hrLs('dgb-att-sites', []);
    var all = S.sites.filter(live), list = all.filter(function (t) { return sf === 'all' || (sf === 'open' ? t.state !== 'done' : t.state === sf); }).filter(function (t) { return !qq || hit(t.name + ' ' + t.pname + ' ' + t.addr + ' ' + t.mgr, qq); })
      .sort(function (a, b) { return (a.state === 'done') - (b.state === 'done') || String(b.start || b.at).localeCompare(String(a.start || a.at)); });
    var run = all.filter(function (t) { return t.state !== 'done'; }).length, workers = 0, apm = 0, mon = today().slice(0, 7);
    all.forEach(function (t) { if (t.state !== 'done') workers += siteStaff(t).length; });
    S.appr.forEach(function (a) { if (live(a) && String(a.date).slice(0, 7) === mon) apm += num(a.amt); });
    var named = {}; all.forEach(function (t) { named[siteNorm(t.name)] = 1; });
    var loose = att.filter(function (x) { return x && !named[siteNorm(x.n)]; });
    var cnt = {open: run, plan: all.filter(function (t) { return t.state === 'plan'; }).length, done: all.filter(function (t) { return t.state === 'done'; }).length, all: all.length};
    return laborBanner() + '<div class="lg-stats">' + stat('진행 현장', run + '곳', '전체 ' + all.length + '곳') + stat('현장 근로자', workers + '명', '진행 현장 기준') + stat('이번 달 품의', won(apm) + '원', S.appr.filter(function (a) { return live(a) && String(a.date).slice(0, 7) === mon; }).length + '건') + '</div>'
      + '<div class="lg-toolbar"><div class="lg-chips" role="group" aria-label="보기">' + [['open', '진행·예정'], ['done', '완료'], ['all', '전체']].map(function (c) { return '<button type="button" data-act="site-f" data-v="' + c[0] + '" aria-pressed="' + (sf === c[0]) + '">' + c[1] + ' ' + cnt[c[0]] + '</button>'; }).join('') + '</div>' + search('현장명·발주처·주소·담당 검색')
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="appr-new">' + ico('sheet') + '품의서</button><button type="button" class="lg-btn pri" data-act="site-new">' + ico('plus') + '현장 개설</button></div></div>'
      + '<section class="lg-card flush">' + (list.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>현장</th><th>발주처</th><th>공사 기간</th><th class="n">근로자</th><th class="n">사진대지</th><th class="n">품의</th><th>진행</th></tr></thead><tbody>'
        + list.map(function (t) { return '<tr class="lg-row" data-act="site-open" data-id="' + esc(t.id) + '"><td class="c-main"><b>' + esc(t.name) + '</b>' + (t.addr || t.mgr ? '<small class="c-meta">' + esc([t.addr, t.mgr ? '담당 ' + t.mgr : ''].filter(Boolean).join(' · ')) + '</small>' : '') + '</td><td>' + esc(t.pname || '–') + '</td><td>' + (t.start ? dot(t.start) : '') + (t.start || t.end ? ' ~ ' : '') + (t.end ? dot(t.end) : '') + '</td><td class="n">' + siteStaff(t).length + '</td><td class="n">' + sitePs(t).length + '</td><td class="n">' + siteAppr(t).length + '</td><td>' + siteBadge(t) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="lg-empty">' + ico('site', 'big') + '<b>' + (all.length ? '조건에 맞는 현장이 없습니다' : '아직 개설한 현장이 없습니다') + '</b><p>현장을 개설하면 근로계약서·출퇴근·출력일보·사진대지·품의서를 현장별로 모아 봅니다.</p><button type="button" class="lg-btn pri" data-act="site-new">' + ico('plus') + '현장 개설</button></div>') + '</section>'
      + (loose.length ? '<section class="lg-card"><h3 class="lg-ch">현장에 연결되지 않은 출퇴근 링크 <small>이 브라우저에서 만든 것</small></h3><ul class="lg-hrl">' + loose.map(function (x) { return '<li><a href="/attend/#m=' + esc(x.id + '.' + x.k + '.' + x.a) + '" target="_blank" rel="noopener"><b>' + esc(x.n) + '</b> <span class="lg-mute">' + esc(x.d) + ' 만듦</span></a><button type="button" class="lg-btn sm" data-act="site-new" data-name="' + esc(x.n) + '">이 이름으로 현장 개설</button></li>'; }).join('') + '</ul></section>' : '');
  }
  function siteForm(t, name) {
    siteInit(); var isNew = !t; t = t || {name: name || '', pid: '', addr: '', start: today(), end: '', mgr: S.meta.ceo || '', state: 'run', memo: ''};
    openModal(dlgHead(isNew ? '현장 개설' : '현장 정보 고치기', '현장 이름은 근로계약서 근무장소·출퇴근 현장명·사진대지 현장명과 같게 쓰면 자동으로 묶입니다') + '<form id="lg-stf" class="lg-form">'
      + fld('name', '현장명 *', t.name, 'required maxlength="60" autofocus placeholder="예: OO빌딩 3층 인테리어 공사"', 'wide')
      + '<label class="wide2"><span>발주처 (선택)</span><select name="pid">' + partnerOptions('sale', t.pid || '').replace('거래처 선택', '없음') + '</select></label>'
      + fld('addr', '현장 주소', t.addr, 'maxlength="120"', 'wide') + fld('start', '착공일', t.start, 'type="date"') + fld('end', '준공(예정)일', t.end, 'type="date"') + fld('mgr', '현장 담당', t.mgr, 'maxlength="30"')
      + '<label><span>진행</span><select name="state">' + Object.keys(SITE_ST).map(function (k) { return '<option value="' + k + '"' + ((t.state || 'run') === k ? ' selected' : '') + '>' + SITE_ST[k][0] + '</option>'; }).join('') + '</select></label>'
      + fld('memo', '메모', t.memo, 'maxlength="300"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (!isNew ? '<button type="button" class="lg-btn danger" data-act="site-del" data-id="' + esc(t.id) + '">현장 지우기</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">' + (isNew ? '개설' : '저장') + '</button></div></form>');
    $('#lg-stf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this), nm = String(v.name || '').trim();
      if (!nm) return err(this, '현장명을 적어 주세요.');
      if (v.end && v.start && v.end < v.start) return err(this, '준공일이 착공일보다 빠릅니다.');
      if (S.sites.some(function (x) { return live(x) && x.id !== t.id && siteNorm(x.name) === siteNorm(nm); })) return err(this, '같은 이름의 현장이 이미 있습니다.');
      var rec = isNew ? {id: uid('T'), at: today(), st: ''} : byId('sites', t.id), pt = v.pid ? byId('partners', v.pid) : null;
      rec.name = nm; rec.pid = pt ? pt.id : ''; rec.pname = pt ? pt.name : ''; rec.addr = v.addr; rec.start = v.start; rec.end = v.end; rec.mgr = v.mgr; rec.state = v.state || 'run'; rec.memo = v.memo;
      if (isNew) S.sites.push(rec); touch('sites', rec); closeModal(); commit(); toast(isNew ? '현장 "' + nm + '"을(를) 개설했습니다.' : '현장 정보를 고쳤습니다.'); siteView(rec.id);
    };
  }
  function siteView(id) {
    siteInit(); var t = byId('sites', id); if (!t) return;
    var W = siteStaff(t), A = siteAtt(t), G = sitePs(t).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }), R = siteAppr(t).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }), D = siteDocs(t), X = siteEx(t);
    var exSum = X.reduce(function (s2, x) { return s2 + num(x.sup) + num(x.tax); }, 0), apSum = R.filter(function (a) { return a.state === 'ok'; }).reduce(function (s2, a) { return s2 + num(a.amt); }, 0);
    var sec = function (title, sub, body, btns) { return '<div class="lg-sub lg-sitesec"><div class="lg-sitesh"><b>' + title + '</b>' + (sub ? ' <small class="lg-mute">' + sub + '</small>' : '') + '<span class="lg-acts">' + btns + '</span></div>' + body + '</div>'; };
    var none = function (t2) { return '<p class="lg-mute">' + t2 + '</p>'; };
    var wBody = W.length ? '<ul class="lg-hrl">' + W.map(function (w) { return '<li><button type="button" class="lg-link" data-act="staff-edit" data-id="' + esc(w.id) + '"><b>' + esc(w.name) + '</b></button> <span class="lg-mute">' + esc([w.job, LC_TYPES[w.ctype] || '', w.paytype && num(w.pay) ? w.paytype + ' ' + won(w.pay) + '원' : ''].filter(Boolean).join(' · ')) + '</span>' + (w.signed ? '<span class="lg-b green">계약 서명 ' + dot(w.signed) + '</span>' : '<span class="lg-b gray">계약서 없음</span>') + '</li>'; }).join('') + '</ul>' : none('근로계약서의 근무장소를 "' + esc(t.name) + '"(으)로 쓰면 서명된 근로자가 여기에 들어옵니다.');
    var aBody = A.length ? '<div class="lg-attd" id="lg-attd" data-sid="' + esc(t.id) + '"><div class="lg-attbar"><input type="date" data-attday value="' + today() + '" aria-label="출력일보 날짜"><button type="button" class="lg-btn sm" data-att="reload">새로고침</button><button type="button" class="lg-btn sm pri" data-att="okall">모두 승인</button><button type="button" class="lg-btn sm" data-att="print">출력일보 인쇄</button><button type="button" class="lg-btn sm" data-att="labor">이 달 노무비로 넣기</button></div><div class="lg-attbody"><p class="lg-mute">근로자가 보낸 출퇴근을 불러오는 중…</p></div>'
      + '<details class="lg-attlinks"><summary>근로자에게 보낼 링크 ' + A.length + '개</summary><ul class="lg-hrl">' + A.map(function (x) { var wl = location.origin + '/attend/#w=' + x.id + '.' + x.k; return '<li><b>' + esc(x.n) + '</b> <span class="lg-mute">' + esc(x.d) + ' 만듦</span><button type="button" class="lg-btn sm" data-att="copy" data-v="' + esc(wl) + '">근로자 링크 복사</button><a class="lg-link" href="/attend/#m=' + esc(x.id + '.' + x.k + '.' + x.a) + '" target="_blank" rel="noopener">설정·공지</a></li>'; }).join('') + '</ul></details></div>' : none('출퇴근 링크를 만들면 근로자가 휴대폰으로 출근·퇴근(사진)을 찍고, 날짜별 출력일보와 월 공수표가 자동으로 만들어집니다.');
    var gBody = G.length ? '<ul class="lg-hrl">' + G.map(function (g) { return '<li><button type="button" class="lg-link" data-act="ps-edit" data-id="' + esc(g.id) + '"><b>' + dot(g.date) + '</b> ' + esc(g.site || '') + '</button><span class="lg-mute">' + (g.pcnt ? num(g.pcnt) + '장' : '') + (g.pages ? ' · ' + num(g.pages) + '쪽' : '') + (g.kind ? ' · ' + esc(g.kind) : '') + '</span></li>'; }).join('') + '</ul>' : none('사진대지를 만들어 PDF·JPG로 저장하면 날짜·사진 수가 여기에 기록됩니다(사진은 그 브라우저에만).');
    var rBody = R.length ? '<ul class="lg-hrl">' + R.map(function (a) { return '<li><button type="button" class="lg-link" data-act="appr-edit" data-id="' + esc(a.id) + '"><b>' + esc(a.title) + '</b></button><span class="lg-mute">' + dot(a.date) + ' · ' + won(a.amt) + '원</span>' + apprBadge(a) + '</li>'; }).join('') + '</ul>' : none('자재 구입·장비 임차·외주 등 결재가 필요한 일을 품의서로 남기고 인쇄·PDF로 결재받으세요.');
    var dBody = D.length || X.length ? '<ul class="lg-hrl">' + D.map(function (d) { return '<li><button type="button" class="lg-link" data-act="doc-open" data-id="' + esc(d.id) + '"><b>' + esc(DOCT[d.type].nm) + '</b> ' + esc(d.no) + '</button><span class="lg-mute">' + dot(d.date) + ' · ' + esc(d.pname) + ' · ' + won(d.total) + '원</span></li>'; }).join('') + X.map(function (x) { return '<li><button type="button" class="lg-link" data-act="ex-edit" data-id="' + esc(x.id) + '"><b>비용</b> ' + esc(x.cat || '') + '</button><span class="lg-mute">' + dot(x.date) + ' · ' + won(num(x.sup) + num(x.tax)) + '원</span></li>'; }).join('') + '</ul>' : none('견적서·명세서·발주서의 제목(또는 메모)에 현장명을 쓰면 여기에 모입니다. 출퇴근 공수표로 넣은 노무비도 여기에 모입니다.');
    openModal(dlgHead(esc(t.name) + ' ' + siteBadge(t), '현장') + '<div class="lg-dv lg-site">'
      + '<dl class="lg-dl"><div><dt>발주처</dt><dd>' + (t.pid ? '<button type="button" class="lg-link" data-act="partner-view" data-id="' + esc(t.pid) + '">' + esc(t.pname) + '</button>' : '–') + '</dd></div><div><dt>공사 기간</dt><dd>' + (t.start ? dot(t.start) : '–') + ' ~ ' + (t.end ? dot(t.end) : '') + '</dd></div><div><dt>현장 담당</dt><dd>' + esc(t.mgr || '–') + '</dd></div>' + (t.addr ? '<div class="w"><dt>주소</dt><dd>' + esc(t.addr) + '</dd></div>' : '') + (t.memo ? '<div class="w"><dt>메모</dt><dd>' + esc(t.memo) + '</dd></div>' : '') + '</dl>'
      + '<div class="lg-led-k"><div><span>근로자</span><b>' + W.length + '명</b></div><div><span>승인된 품의</span><b>' + won(apSum) + '원</b></div><div><span>현장 비용(노무비 등)</span><b>' + won(exSum) + '원</b></div></div>'
      + sec('근로자·근로계약서', W.length + '명', wBody, '<button type="button" class="lg-btn sm pri" data-act="site-lc" data-id="' + esc(t.id) + '">근로계약서 쓰기</button><button type="button" class="lg-btn sm" data-act="site-staff" data-id="' + esc(t.id) + '">직접 추가</button>')
      + sec('출퇴근·출력일보', A.length ? A.length + '개 링크' : '', aBody, '<button type="button" class="lg-btn sm" data-act="site-att" data-id="' + esc(t.id) + '">출퇴근 링크 만들기</button>')
      + sec('사진대지', G.length + '건', gBody, '<button type="button" class="lg-btn sm" data-act="site-ps" data-id="' + esc(t.id) + '">사진대지 만들기</button><button type="button" class="lg-btn sm" data-act="site-psrec" data-id="' + esc(t.id) + '">기록만</button>')
      + sec('품의서', R.length + '건', rBody, '<button type="button" class="lg-btn sm" data-act="appr-new" data-sid="' + esc(t.id) + '">품의서 작성</button>')
      + sec('관련 문서·비용', (D.length + X.length) + '건', dBody, '')
      + '</div><div class="lg-fa sticky"><button type="button" class="lg-btn" data-act="site-edit" data-id="' + esc(t.id) + '">정보 수정</button><button type="button" class="lg-btn" data-act="site-state" data-id="' + esc(t.id) + '">' + (t.state === 'done' ? '진행으로 되돌리기' : '공사 완료로') + '</button><button type="button" class="lg-btn" data-act="close">닫기</button></div>', false, true);
    if (A.length) attWire(t);
  }
  // ---------- 출퇴근 → 출력일보 (2026-11-19) ----------
  // 근로자가 링크에서 출근·퇴근을 누르면 서버에 암호문으로 쌓인다. 현장 화면을 열면 이 브라우저에 있는 열쇠로 풀어 날짜별로 보여 주고,
  // 업체가 '승인'하면 장부의 출력일보(daily)에 들어간다. 승인한 출력일보로 인쇄·월 노무비를 만든다. 1분마다 다시 불러온다.
  function attU8(sv) { sv = String(sv).replace(/-/g, '+').replace(/_/g, '/'); while (sv.length % 4) sv += '='; var b = atob(sv), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function attOpen(raw, ct, iv) { return crypto.subtle.importKey('raw', attU8(raw), {name: 'AES-GCM'}, false, ['decrypt']).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: attU8(iv)}, k, attU8(ct)); }).then(function (pl) { return JSON.parse(new TextDecoder().decode(pl)); }); }
  function attKd(sec) { return new Date((sec + 9 * 3600) * 1000).toISOString().slice(0, 10); }
  function attKt(sec) { return new Date((sec + 9 * 3600) * 1000).toISOString().slice(11, 16); }
  function attD0(d) { return Math.floor(Date.parse(d + 'T00:00:00+09:00') / 1000); }
  function attHm(tx) { var m = String(tx || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function attJson(r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }
  function attFetch(L, d0, d1) {
    return fetch('/api/att/site?id=' + encodeURIComponent(L.id), {cache: 'no-store', credentials: 'same-origin'}).then(attJson).then(function (r) {
      if (r.state !== 'OK') return {cfg: null, rows: [], gone: true};
      return attOpen(L.k, r.ct, r.iv).then(function (cfg) {
        var acc = [];
        function page(after, k) { return fetch('/api/att/list', {method: 'POST', headers: {'content-type': 'application/json'}, credentials: 'same-origin', body: JSON.stringify({id: L.id, admin: L.a, from: d0, to: d1, after: after})}).then(attJson).then(function (q) { if (q.state === 'OK') { acc = acc.concat(q.rows || []); if (q.more && k < 30 && q.next > after) return page(q.next, k + 1); q.rows = acc; } return q; }); }
        return page(0, 0).then(function (q) {
          if (q.state !== 'OK') return {cfg: cfg, rows: []};
          return Promise.all((q.rows || []).map(function (x) { return attOpen(L.k, x.ct, x.iv).then(function (o) { o.ts = x.ts; o.src = L.id; return o; }, function () { return null; }); })).then(function (rows) { return {cfg: cfg, rows: rows.filter(Boolean)}; });
        });
      });
    });
  }
  function attImg(s2) { s2 = String(s2 || ''); return s2.length < 700000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(s2) ? s2 : ''; } // 근로자가 보낸 사진은 data URL만(외부 주소 차단, Grok 6차)
  function attPeople(cfg, rows, day) { // 사람별로 하루 묶기: 가장 이른 출근·가장 늦은 퇴근, 공수 = (퇴근-출근-휴게)/1공수시간
    var by = {}; cfg = cfg || {};
    var d0 = attD0(day), nightIn = {}; // 야간: 그날 출근만 있고 퇴근이 없는 사람은 다음 날 정오 전 퇴근을 짝지운다
    rows.forEach(function (o) { var k2 = String(o.name || '').replace(/\s+/g, ''); if (o.t === 'in' && attKd(o.ts) === day) nightIn[k2] = 1; if (o.t === 'out' && attKd(o.ts) === day) nightIn[k2] = 0; });
    rows.filter(function (o) { return attKd(o.ts) === day || (o.t === 'out' && o.ts >= d0 + 86400 && o.ts < d0 + 86400 + 12 * 3600 && nightIn[String(o.name || '').replace(/\s+/g, '')]); }).forEach(function (o) {
      var nm = String(o.name || '').trim(), k = nm.replace(/\s+/g, ''); if (!k) return; var p = by[k] || (by[k] = {name: nm, job: '', inT: null, outT: null, notes: [], photos: [], src: o.src, cfg: cfg});
      if (o.job) p.job = o.job;
      if (o.t === 'in' && (p.inT == null || o.ts < p.inT)) p.inT = o.ts;
      if (o.t === 'out' && (p.outT == null || o.ts > p.outT)) p.outT = o.ts;
      if (o.note) p.notes.push(attKt(o.ts) + ' ' + o.note);
      var ph = attImg(o.photo); if (ph) p.photos.push({src: ph, t: (o.t === 'in' ? '출근 ' : o.t === 'out' ? '퇴근 ' : '') + attKt(o.ts)});
    });
    return Object.keys(by).map(function (k) {
      var p = by[k], c = p.cfg; p.tin = p.inT != null ? attKt(p.inT) : ''; p.tout = p.outT != null ? attKt(p.outT) : ''; p.gong = '';
      if (p.inT != null && p.outT != null && p.outT > p.inT) { var span = Math.round((p.outT - p.inT) / 60), mins = Math.max(0, span - (span > 5 * 60 ? (num(c.brk) || 0) : 0)); p.mins = mins; p.gong = Math.round(mins / 60 / (num(c.unit) || 8) * 20) / 20; } // 5시간 이하 근무는 휴게를 빼지 않음, 0.05공수 단위 (Grok 6차)
      var ti = attHm(c.tin); p.late = p.inT != null && ti != null && attHm(p.tin) > ti + 10;
      return p;
    }).sort(function (a, b) { return (a.inT || 9e9) - (b.inT || 9e9); });
  }
  function attRec(t, day, name) { return (S.daily || []).filter(function (x) { return live(x) && x.sid === t.id && x.date === day && x.name === name; })[0] || null; }
  function attSame(r, p) { return r && r.tin === p.tin && r.tout === p.tout && String(r.gong) === String(p.gong) && (r.note || '') === p.notes.join(' / '); }
  function attApprove(t, day, p) {
    var r = attRec(t, day, p.name), isNew = !r; if (isNew) r = {id: uid('D'), st: ''};
    r.date = day; r.sid = t.id; r.sname = t.name; r.name = p.name; r.job = p.job; r.tin = p.tin; r.tout = p.tout; r.gong = p.gong; r.note = p.notes.join(' / '); r.src = p.src || ''; r.okat = today();
    if (isNew) S.daily.push(r); touch('daily', r);
    var w = S.staff.filter(function (x) { return live(x) && x.name === p.name; })[0];
    if (!w) { w = {id: uid('W'), name: p.name, job: p.job, ctype: 'day', place: t.name, sid: t.id, start: day, memo: '출퇴근 승인으로 자동 등록', st: ''}; S.staff.push(w); touch('staff', w); }
  }
  function attWire(t) {
    var box = $('#lg-attd'); if (!box) return; var cur = {day: today(), P: []}, timer = null;
    function paint() {
      var b = $('.lg-attbody', box); if (!b) return; var P = cur.P, day = cur.day;
      var ok = P.filter(function (p) { return attSame(attRec(t, day, p.name), p); }).length;
      var only = (S.daily || []).filter(function (x) { return live(x) && x.sid === t.id && x.date === day && !P.some(function (p) { return p.name === x.name; }); });
      if (!P.length && !only.length) { b.innerHTML = '<p class="lg-mute">' + dot(day) + '에 근로자가 보낸 출퇴근이 없습니다. 아래 "근로자 링크 복사"로 링크를 보내면 근로자가 휴대폰에서 출근·퇴근을 누르고, 여기에 바로 나타납니다.</p>'; return; }
      b.innerHTML = '<p class="lg-mute">' + dot(day) + ' · 보낸 사람 ' + P.length + '명 · 승인 ' + ok + '명 · 공수 ' + Math.round((S.daily || []).filter(function (x) { return live(x) && x.sid === t.id && x.date === day; }).reduce(function (s2, x) { return s2 + num(x.gong); }, 0) * 10) / 10 + '</p>'
        + '<div class="lg-tw"><table class="lg-tbl lg-atttbl"><thead><tr><th>성명</th><th>직종</th><th>출근</th><th>퇴근</th><th class="n">공수</th><th>특이사항·사진</th><th>출력일보</th></tr></thead><tbody>'
        + P.map(function (p, i) {
          var r = attRec(t, day, p.name), same = attSame(r, p);
          var stc = same ? '<span class="lg-b green">승인됨</span> <button type="button" class="lg-link" data-att="undo" data-i="' + i + '">취소</button>' : r ? '<span class="lg-b amber">바뀜</span> <button type="button" class="lg-btn sm pri" data-att="ok" data-i="' + i + '">다시 승인</button>' : '<button type="button" class="lg-btn sm pri" data-att="ok" data-i="' + i + '">승인</button>';
          return '<tr><td><b>' + esc(p.name) + '</b></td><td>' + esc(p.job) + '</td><td>' + (p.tin ? esc(p.tin) + (p.late ? ' <small class="lg-warn">지각</small>' : '') : '<small class="lg-mute">없음</small>') + '</td><td>' + (p.tout ? esc(p.tout) : '<small class="lg-mute">' + (day === today() ? '근무 중' : '퇴근 누락') + '</small>') + '</td><td class="n">' + (p.gong !== '' ? p.gong : '') + '</td><td>' + p.notes.map(esc).join('<br>') + (p.photos.length ? '<div class="lg-attph">' + p.photos.map(function (x) { return '<figure><img src="' + esc(x.src) + '" alt="' + esc(p.name + ' ' + x.t) + '"><figcaption>' + esc(x.t) + '</figcaption></figure>'; }).join('') + '</div>' : '') + '</td><td>' + stc + '</td></tr>';
        }).join('')
        + only.map(function (x) { return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(x.job) + '</td><td>' + esc(x.tin) + '</td><td>' + esc(x.tout) + '</td><td class="n">' + esc(x.gong) + '</td><td>' + esc(x.note) + '</td><td><span class="lg-b green">승인됨</span> <small class="lg-mute">링크 기록 없음</small></td></tr>'; }).join('')
        + '</tbody></table></div>';
    }
    function load() {
      if (!box.isConnected) { clearInterval(timer); return; }
      var A = siteAtt(t), day = cur.day, d0 = attD0(day), b = $('.lg-attbody', box), my = cur.seq = (cur.seq || 0) + 1;
      if (!window.crypto || !crypto.subtle) { b.innerHTML = '<p class="lg-err">이 브라우저는 암호를 풀 수 없어 출퇴근을 불러오지 못합니다. 최신 크롬·엣지·사파리를 쓰세요.</p>'; return; }
      Promise.all(A.map(function (L) { return attFetch(L, d0, d0 + 86400 + 12 * 3600).catch(function () { return {cfg: null, rows: [], fail: true}; }); })).then(function (res) {
        if (my !== cur.seq) return; // 늦게 끝난 옛 응답은 버린다 (Grok 6차)
        var cfg0 = (res.filter(function (r2) { return r2.cfg; })[0] || {}).cfg, rows = [].concat.apply([], res.map(function (r2) { return r2.rows || []; })); // 링크가 여럿이어도 기록을 합친 뒤 한 번에 계산
        if (cfg0 && !cur.unit) cur.unit = num(cfg0.unit) || 8;
        cur.P = cfg0 ? attPeople(cfg0, rows, day) : [];
        paint(); if (res.some(function (r2) { return r2.fail; })) toast('일부 출퇴근 링크를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', true);
      });
    }
    function printDaily() {
      var day = cur.day, rs = (S.daily || []).filter(function (x) { return live(x) && x.sid === t.id && x.date === day; }).sort(function (a, b2) { return String(a.tin).localeCompare(String(b2.tin)); });
      if (!rs.length) { toast('이 날 승인한 출력일보가 없습니다. 먼저 승인하세요.', true); return; }
      var tot = Math.round(rs.reduce(function (s2, x) { return s2 + num(x.gong); }, 0) * 10) / 10;
      var html = '<!doctype html><meta charset="utf-8"><title>출력일보 ' + esc(t.name) + ' ' + esc(day) + '</title><style>body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;margin:24px;color:#111}h1{text-align:center;letter-spacing:.5em;font-size:24px}table{width:100%;border-collapse:collapse;font-size:13px}td,th{border:1px solid #333;padding:6px 8px}th{background:#f3f4f6}.n{text-align:right}.m td,.m th{text-align:left}@media print{body{margin:0}}</style>'
        + '<h1>출 력 일 보</h1><table class="m"><tr><th>현장명</th><td>' + esc(t.name) + '</td><th>일자</th><td>' + dot(day) + '</td></tr><tr><th>업체명</th><td>' + esc(S.meta.name || '') + '</td><th>인원 · 공수</th><td>' + rs.length + '명 · ' + tot + '공수</td></tr></table><br>'
        + '<table><thead><tr><th>번호</th><th>성명</th><th>직종</th><th>출근</th><th>퇴근</th><th>공수</th><th>특이사항</th></tr></thead><tbody>' + rs.map(function (x, i) { return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.job) + '</td><td>' + esc(x.tin) + '</td><td>' + esc(x.tout) + '</td><td class="n">' + esc(x.gong) + '</td><td>' + esc(x.note) + '</td></tr>'; }).join('') + '</tbody></table><p style="font-size:11px;color:#555">근로자 출퇴근 기록(서버 시각)을 업체가 승인한 내용입니다. 도구박스 장부(dogubox.kr/ledger/)로 작성</p>';
      var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
      var dd = f.contentWindow.document; dd.open(); dd.write(html); dd.close();
      setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 3000); }, 250);
    }
    function toLabor() {
      var m = cur.day.slice(0, 7), P = {}, rs = (S.daily || []).filter(function (x) { return live(x) && x.sid === t.id && String(x.date).slice(0, 7) === m; });
      if (!rs.length) { toast(m + '에 승인한 출력일보가 없습니다.', true); return; }
      rs.forEach(function (x) { var q = P[x.name] || (P[x.name] = {name: x.name, job: x.job, days: 0, gong: 0, open: 0}); q.days++; q.gong += num(x.gong); if (!x.tout) q.open++; });
      var unit = cur.unit || 8;
      lsSet('dgb-att-labor', JSON.stringify({site: t.name, sid: t.id, co: S.meta.name || '', unit: unit, month: m, at: Date.now(), rows: Object.keys(P).sort().map(function (k) { var q = P[k]; q.gong = Math.round(q.gong * 100) / 100; return q; })}));
      laborModal();
    }
    box.addEventListener('change', function (e) { if (e.target.hasAttribute('data-attday')) { cur.day = e.target.value || today(); $('.lg-attbody', box).innerHTML = '<p class="lg-mute">불러오는 중…</p>'; load(); } });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-att]'); if (!b) return; var a = b.getAttribute('data-att'), i = +b.getAttribute('data-i');
      if (a === 'reload') load();
      else if (a === 'ok') { attApprove(t, cur.day, cur.P[i]); commit(); paint(); toast(cur.P[i].name + ' 님을 ' + dot(cur.day) + ' 출력일보에 넣었습니다.'); }
      else if (a === 'okall') { var n = 0; cur.P.forEach(function (p) { if (!attSame(attRec(t, cur.day, p.name), p)) { attApprove(t, cur.day, p); n++; } }); if (!n) { toast('새로 승인할 사람이 없습니다.'); return; } commit(); paint(); toast(n + '명을 출력일보에 넣었습니다.'); }
      else if (a === 'undo') { var r = attRec(t, cur.day, cur.P[i].name); if (r) { r.st = 'void'; touch('daily', r); commit(); paint(); toast('승인을 취소했습니다.'); } }
      else if (a === 'print') printDaily();
      else if (a === 'copy') { var v = b.getAttribute('data-v'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('근로자 링크를 복사했습니다. 문자·카톡으로 보내세요.'); }, function () { window.prompt('이 링크를 복사해 근로자에게 보내세요.', v); }); }
      else if (a === 'labor') toLabor();
    });
    load(); timer = setInterval(function () { if (!box.isConnected) { clearInterval(timer); return; } if (document.visibilityState === 'visible') load(); }, 60000);
  }
  function siteOpenOut(kind, t) {
    var url = kind === 'lc' ? '/labor-contract/' : kind === 'att' ? '/attend/' : '/photo-sheet/#ledger';
    try {
      if (kind === 'lc') localStorage.setItem('dgb-lc-pre', JSON.stringify({place: t.name, at: Date.now()}));
      else if (kind === 'att') localStorage.setItem('dgb-att-pre', JSON.stringify({site: t.name, co: S.meta.name || '', at: Date.now()}));
      else localStorage.setItem(PS_LINK, JSON.stringify({pid: t.pid || '', pname: t.pname || t.name, site: t.name, sid: t.id, sname: t.name, at: Date.now()}));
    } catch (e) {}
    embedTool(url, (kind === 'lc' ? '근로계약서' : kind === 'att' ? '출퇴근·출력일보' : '사진대지') + ' · ' + t.name, function () { siteView(t.id); });
  }
  // 품의서: 현장에서 결재받을 일(자재 구입·장비 임차·외주 등). 장부에 남기고 결재란 있는 양식으로 인쇄·PDF
  var APPR_ST = {draft: ['작성', 'gray'], ok: ['승인', 'green'], no: ['반려', 'red']};
  function apprBadge(a) { var b = APPR_ST[a.state] || APPR_ST.draft; return '<span class="lg-b ' + b[1] + '">' + b[0] + '</span>'; }
  function apprNo(date) { var p = 'A-' + String(date || today()).slice(2).replace(/-/g, '') + '-', n = 0; S.appr.forEach(function (a) { if (a.no && a.no.indexOf(p) === 0) { var k = parseInt(a.no.slice(p.length), 10); if (k > n) n = k; } }); return p + String(n + 1).padStart(2, '0'); }
  // 품의서 양식 HTML (작성 창 미리보기·인쇄 공통). 사진은 내용 위(top)·내용 아래(after)·의견 아래(bottom)
  var APPR_CSS = '.lg-apdoc{position:relative}.lg-apdoc .pfree figure{position:absolute;margin:0;z-index:5}.lg-apdoc .pfree figure img{width:100%;display:block}.lg-apdoc .pvf{cursor:move;touch-action:none}.lg-apdoc{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#111;background:#fff}.lg-apdoc h1{font-size:26px;text-align:center;letter-spacing:.5em;margin:6px 0 18px}.lg-apdoc table{width:100%;border-collapse:collapse}.lg-apdoc td,.lg-apdoc th{border:1px solid #333;padding:8px 10px;font-size:14px;vertical-align:top;text-align:left}.lg-apdoc th{background:#f2f4f7;width:96px;text-align:center;font-weight:600}.lg-apdoc .sg{width:auto;margin:0 0 16px auto}.lg-apdoc .sg td,.lg-apdoc .sg th{width:74px;text-align:center}.lg-apdoc .sg td{height:54px}.lg-apdoc .body{white-space:pre-wrap;min-height:200px}.lg-apdoc .pics{display:flex;flex-wrap:wrap;gap:2%;margin:6px 0}.lg-apdoc figure{margin:0 0 8px}.lg-apdoc figure img{width:100%;display:block;border:1px solid #ccc}.lg-apdoc figcaption{font-size:12px;color:#444;text-align:center;margin-top:3px}.lg-apdoc .ft{margin-top:14px;font-size:12px;color:#555;text-align:right}.lg-apdoc .ph{color:#9aa3af}.lg-apdoc .pvf{position:relative;outline:1px dashed #8fb3e8}.lg-apdoc .pvpc{position:absolute;top:4px;right:4px;display:flex;gap:3px}.lg-apdoc .pvpc b{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:6px;background:rgba(15,23,42,.78);color:#fff;font-size:14px;cursor:pointer;user-select:none}.lg-apdoc .pvrz{position:absolute;right:-7px;bottom:-7px;width:20px;height:20px;border-radius:50%;background:#2563eb;border:2px solid #fff;box-shadow:0 0 0 1px #2563eb;cursor:nwse-resize;touch-action:none}.lg-apdoc .pvsz{position:absolute;left:4px;bottom:4px;font-size:11px;background:rgba(255,255,255,.9);padding:1px 5px;border-radius:4px;color:#1e3a8a;display:none}.lg-apdoc .pvf:hover .pvsz,.lg-apdoc .rzing .pvsz{display:block}.lg-apdoc .rzing{outline:2px solid #2563eb}';
  function apprHtml(a) {
    var me = S.meta || {}, t = a.sid ? byId('sites', a.sid) : null, ph = function (v, p) { return v ? esc(v) : '<span class="ph">' + p + '</span>'; };
    return '<div class="lg-apdoc"><table class="sg"><tr><th rowspan="2" style="width:26px">결<br>재</th><th>담당</th><th>검토</th><th>승인</th></tr><tr><td></td><td></td><td>' + (a.state === 'ok' ? '<b style="color:#b91c1c">승인</b>' : a.state === 'no' ? '<b style="color:#b91c1c">반려</b>' : '') + '</td></tr></table>'
      + '<h1>품의서</h1><table><tr><th>문서번호</th><td>' + ph(a.no, '저장 때 번호') + '</td><th>품의일</th><td>' + dot(a.date) + '</td></tr>'
      + '<tr><th>현장</th><td>' + esc(t ? t.name : a.sname || '본사') + '</td><th>기안자</th><td>' + ph(a.by, '기안자') + '</td></tr>'
      + '<tr><th>제목</th><td colspan="3"><b>' + ph(a.title, '제목') + '</b></td></tr>'
      + '<tr><th>금액</th><td colspan="3">' + (num(a.amt) ? '일금 ' + hangul(a.amt) + '원정 (₩' + won(a.amt) + ')' : '<span class="ph">금액</span>') + '</td></tr>'
      + '<tr><th>내용</th><td colspan="3">' + picHtml(a, 'top') + '<div class="body">' + ph(a.body, '목적·품목·수량·업체·지급 방법') + '</div>' + picHtml(a, 'after') + '</td></tr>'
      + '<tr><th>결재 의견</th><td colspan="3">' + esc(a.memo || '') + picHtml(a, 'bottom') + '</td></tr></table>'
      + '<p class="ft">' + esc(me.name || '') + ' · 도구박스 장부</p>' + picHtml(a, 'free') + '</div>';
  }
  function apprForm(a, sid) {
    siteInit(); var isNew = !a; a = a || {date: today(), sid: sid || '', title: '', body: '', amt: '', state: 'draft', by: S.meta.ceo || '', memo: '', pics: '[]'};
    var opts = '<option value="">현장 없음 (본사)</option>' + S.sites.filter(live).map(function (t) { return '<option value="' + esc(t.id) + '"' + (a.sid === t.id ? ' selected' : '') + '>' + esc(t.name) + (t.state === 'done' ? ' (완료)' : '') + '</option>'; }).join('');
    openModal(dlgHead(isNew ? '품의서 작성' : '품의서 <span class="lg-no">' + esc(a.no) + '</span> ' + apprBadge(a), '왼쪽(휴대폰은 위) 문서 모양을 보며 씁니다 · 사진은 이 창 아무 곳에서 Ctrl+V') + '<style>' + APPR_CSS + '</style><div class="lg-apsplit"><div class="lg-appv" id="lg-appv" tabindex="0" aria-label="품의서 미리보기"></div><form id="lg-apf" class="lg-form">'
      + fld('date', '품의일 *', a.date, 'type="date" required') + '<label><span>현장</span><select name="sid">' + opts + '</select></label>'
      + fld('title', '제목 *', a.title, 'required maxlength="80" placeholder="예: 3층 경량천장 자재 추가 구입"', 'wide')
      + '<label class="wide"><span>내용 (목적·품목·수량·업체·지급 방법 등)</span><textarea name="body" rows="6" maxlength="2000" placeholder="1. 목적:&#10;2. 품목·수량:&#10;3. 업체·금액:&#10;4. 지급 방법·일정:">' + esc(a.body) + '</textarea></label>'
      + fld('amt', '금액 (원)', a.amt ? won(a.amt) : '', 'inputmode="numeric" class="lg-num" maxlength="15"') + fld('by', '기안자', a.by, 'maxlength="30"')
      + '<label><span>결재</span><select name="state">' + Object.keys(APPR_ST).map(function (k) { return '<option value="' + k + '"' + ((a.state || 'draft') === k ? ' selected' : '') + '>' + APPR_ST[k][0] + '</option>'; }).join('') + '</select></label>'
      + fld('memo', '메모 (결재 의견 등)', a.memo, 'maxlength="300"', 'wide')
      + picsBox(a)
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (!isNew ? '<button type="button" class="lg-btn danger" data-act="appr-del" data-id="' + esc(a.id) + '">지우기</button><button type="button" class="lg-btn" data-act="appr-print" data-id="' + esc(a.id) + '">' + ico('print') + '인쇄·PDF</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form></div>', true);
    var f = $('#lg-apf'), pv = $('#lg-appv'), tm = 0;
    function cur() { var v = formVals(f), t = v.sid ? byId('sites', v.sid) : null; return {_edit: true, no: a.no || '', date: v.date, sid: v.sid, sname: t ? t.name : '', title: v.title, body: v.body, amt: Math.round(num(v.amt)), state: v.state, by: v.by, memo: v.memo, pics: f.elements.pics.value}; }
    function draw() { if (!pv) return; var c = cur(); pv.innerHTML = apprHtml(c); }
    function later() { clearTimeout(tm); tm = setTimeout(draw, 120); }
    f._pos = [['after', '내용 아래'], ['top', '내용 위'], ['bottom', '결재 의견 아래'], ['free', '끌어 놓은 자리']]; picsWire(f);
    f.addEventListener('input', function (e) { var x = e.target; if (x.classList && x.classList.contains('lg-num')) { var n = String(x.value).replace(/[^\d]/g, ''); x.value = n ? (+n).toLocaleString('ko-KR') : ''; } later(); });
    f.addEventListener('change', later);
    if (pv) wirePicCtl(pv, {pic: function (i, act, val) { var hid = f.elements.pics; hid.value = picOp(hid.value, i, act, val); if (f._picPaint) f._picPaint(); draw(); if (act === 'w') toast('사진 크기를 ' + val + '%로 바꿨습니다.'); }});
    if (pv) pv.addEventListener('paste', function (e) { var fs = clipImgs(e); if (fs.length && f._picAdd) { e.preventDefault(); f._picAdd(fs); } });
    picsReady(a).then(draw, draw); draw();
    f.onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return err(this, '품의일을 고르세요.'); if (!String(v.title || '').trim()) return err(this, '제목을 적어 주세요.');
      var rec = isNew ? {id: uid('A'), no: apprNo(v.date), st: ''} : byId('appr', a.id), t = v.sid ? byId('sites', v.sid) : null;
      var prevA = isNew ? null : {t: rec.title, b: rec.body, m: rec.amt, s: rec.state};
      rec.date = v.date; rec.sid = t ? t.id : ''; rec.sname = t ? t.name : ''; rec.title = String(v.title).trim(); rec.body = v.body || ''; rec.amt = Math.round(num(v.amt)); rec.by = v.by; rec.state = v.state || 'draft'; rec.memo = v.memo; rec.pics = JSON.stringify(picParse(f.elements.pics.value));
      var reA = prevA && prevA.s === 'ok' && rec.state === 'ok' && (prevA.t !== rec.title || prevA.b !== rec.body || num(prevA.m) !== rec.amt); if (reA) rec.state = 'draft'; // 승인된 품의서를 고치면 다시 '작성'으로 (Grok 5차)
      if (isNew) S.appr.push(rec); touch('appr', rec); closeModal(); commit(); toast(reA ? '승인된 품의서의 제목·내용·금액을 고쳐 다시 "작성" 상태로 돌렸습니다. 다시 결재받으세요.' : '품의서 ' + rec.no + '을(를) 저장했습니다.', reA);
      if (rec.sid) siteView(rec.sid); else apprForm(rec);
    };
  }
  function apprPrint(a) {
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다. 팝업을 허용해 주세요.', true); return; }
    w.document.write('<!doctype html><meta charset="utf-8"><title>품의서 ' + esc(a.no) + '</title><body style="margin:0;padding:28px"><p>품의서를 준비하는 중…</p></body>');
    picsReady(a).then(function () {}, function () {}).then(function () {
      w.document.open();
      w.document.write('<!doctype html><meta charset="utf-8"><title>품의서 ' + esc(a.no) + '</title><style>body{margin:0;padding:28px}@media print{body{padding:0}}' + APPR_CSS + '</style><body>' + apprHtml(a) + '<script>setTimeout(function(){print()},400)<\/script></body>');
      w.document.close();
    });
  }
  function vHr() {
    if (!S.staff) S.staff = [];
    hrPrefill(); setTimeout(hrSync, 0);
    var sent = hrLs('dgb-lc-sent', []), qq = filter.q.trim(), hf = filter.hr || 'hq';
    var onSite = function (s) { return !!staffSite(s); };
    var staff = S.staff.filter(live).filter(function (s) { return hf === 'all' || (hf === 'site' ? onSite(s) : !onSite(s)); }).filter(function (s) { return !qq || hit(s.name + ' ' + s.job + ' ' + s.place + ' ' + s.tel, qq); }).sort(function (a, b) { return String(b.start).localeCompare(String(a.start)); });
    var nHq = S.staff.filter(function (s) { return live(s) && !onSite(s); }).length, nSite = S.staff.filter(function (s) { return live(s) && onSite(s); }).length;
    var t = today(), active = S.staff.filter(function (s) { return live(s) && (!s.end || s.end >= t); }).length, wait = sent.filter(function (x) { return hrState[x.id] === 'wait'; }).length;
    var stLabel = function (k) { return {load: '<span class="lg-b gray">확인 중</span>', wait: '<span class="lg-b blue">서명 대기</span>', signed: '<span class="lg-b green">서명 완료</span>', gone: '<span class="lg-b gray">만료(30일)</span>', err: '<span class="lg-b gray">확인 실패</span>', bad: '<span class="lg-b red">서명 내용 이상</span>'}[k] || '<span class="lg-b gray">확인 중</span>'; };
    return '<div class="lg-stats">' + stat('본사 직원', nHq + '명', '근무 중 ' + active + '명(전체)') + stat('서명 대기', wait + '건', '보낸 계약서 ' + sent.length + '건', wait ? 'b' : '') + stat('현장 근로자', nSite + '명', '현장 메뉴에서 관리') + '</div>'
      + '<div class="lg-toolbar"><div class="lg-chips" role="group" aria-label="보기">' + [['hq', '본사 ' + nHq], ['site', '현장 근로자 ' + nSite], ['all', '전체']].map(function (c) { return '<button type="button" data-act="hr-f" data-v="' + c[0] + '" aria-pressed="' + (hf === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' + search('이름·직종·현장·전화 검색') + '<div class="lg-acts"><a class="lg-btn" href="#site">' + ico('site') + '현장으로</a><a class="lg-btn pri" href="/labor-contract/" target="_blank" rel="noopener">' + ico('plus') + '근로계약서 보내기</a></div></div>'
      + '<section class="lg-card flush"><h3 class="lg-ch">' + (hf === 'site' ? '현장 근로자' : hf === 'all' ? '직원 명부 (전체)' : '본사 직원 명부') + ' <small>서명이 끝난 근로계약은 자동으로 들어옵니다 · 근무장소가 현장 이름과 같으면 현장 근로자</small></h3>' + (staff.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>성명</th><th>계약</th><th>직종·현장</th><th>기간</th><th class="n">임금</th><th>서명일</th></tr></thead><tbody>' + staff.map(function (s) {
        var on = !s.end || s.end >= t;
        return '<tr class="lg-row" data-act="staff-edit" data-id="' + esc(s.id) + '"><td class="c-main"><b>' + esc(s.name) + '</b>' + (s.tel ? '<small class="c-meta">' + esc(s.tel) + '</small>' : '') + '</td><td>' + esc(LC_TYPES[s.ctype] || s.ctype || '') + (on ? '' : ' <span class="lg-b gray">종료</span>') + '</td><td>' + esc(s.job) + (staffSite(s) ? '<small class="c-meta">현장 · ' + esc(staffSite(s).name) + '</small>' : s.place ? '<small class="c-meta">' + esc(s.place) + '</small>' : '') + '</td><td>' + dot(s.start) + (s.end ? ' ~ ' + dot(s.end) : ' ~') + '</td><td class="n">' + esc(s.paytype || '') + ' ' + won(s.pay) + '</td><td>' + (s.signed ? dot(s.signed) : '<span class="lg-mute">직접 입력</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="lg-empty">' + (qq ? '조건에 맞는 직원이 없습니다.' : '아직 직원이 없습니다. <b>근로계약서 보내기</b>로 서명을 받으면 여기에 자동으로 들어옵니다. <button type="button" class="lg-link" data-act="staff-new">직접 추가</button>') + '</div>')
      + (staff.length ? '<p class="lg-mute pad"><button type="button" class="lg-link" data-act="staff-new">직원 직접 추가</button> · <button type="button" class="lg-link" data-act="staff-csv">명부 CSV</button></p>' : '') + '</section>'
      + '<div class="lg-grid2"><section class="lg-card"><h3 class="lg-ch">보낸 근로계약서 <small>이 브라우저에서 보낸 것</small></h3>' + (sent.length ? '<ul class="lg-hrl">' + sent.map(function (x) { return '<li><a href="/labor-contract/#m=' + esc(x.id + '.' + x.k + '.' + x.a) + '" target="_blank" rel="noopener"><b>' + esc(x.n) + '</b> <span class="lg-mute">' + esc(LC_TYPES[x.t] || '') + ' · ' + esc(x.d) + '</span></a>' + stLabel(hrState[x.id]) + '</li>'; }).join('') + '</ul>' : '<p class="lg-mute">아직 없습니다. 사업주 정보는 장부 설정의 회사 정보로 자동 채워집니다.</p>') + '</section>'
      + '<section class="lg-card"><h3 class="lg-ch">현장 서류는 현장 메뉴에서 <small>근로계약서·출퇴근·출력일보·사진대지·품의서</small></h3><p class="lg-mute">현장을 개설하면 그 현장의 근로자·출퇴근 링크·출력일보·사진대지·품의서를 한 화면에서 봅니다. 이 화면은 본사 직원 명부와 근로계약서 위주입니다.</p><p><a class="lg-btn" href="#site">' + ico('site') + '현장 메뉴 열기</a></p></section></div>';
  }
// 현장 출퇴근 월 공수표 → 비용(노무비) (2026-11-18). /attend/ 관리자 화면이 같은 브라우저에 남긴 'dgb-att-labor'를 읽는다.
  function laborPending() { var o = hrLs('dgb-att-labor', null); return o && o.rows && o.rows.length && Date.now() - (o.at || 0) < 14 * 86400e3 ? o : null; }
  function laborBanner() {
    var o = laborPending(); if (!o) return '';
    return '<div class="lg-note lg-labor"><b>출퇴근 공수표가 도착했습니다</b> ' + esc(o.site) + ' · ' + esc(o.month) + ' · ' + o.rows.length + '명 · ' + Math.round(o.rows.reduce(function (s, x) { return s + num(x.gong); }, 0) * 10) / 10 + '공수 <span class="lg-acts"><button type="button" class="lg-btn pri sm" data-act="labor-open">노무비로 넣기</button><button type="button" class="lg-btn sm" data-act="labor-drop">버리기</button></span></div>';
  }
  function laborModal() {
    var o = laborPending(); if (!o) { toast('가져올 공수표가 없습니다.', true); return; }
    var lkey = '[노무:' + o.site + '|' + o.month + ']', ldone = S.ex.filter(function (x) { return live(x) && String(x.memo || '').indexOf(lkey) >= 0; }); // 같은 달·현장 노무비 이중 기록 막기 (Grok 6차)
    if (ldone.length && !window.confirm(o.site + ' ' + o.month + ' 노무비가 이미 ' + ldone.length + '건 기록돼 있습니다. 또 넣으면 이중으로 잡힙니다. 그래도 넣을까요?')) return;
    var wage = function (n) { var st = S.staff.filter(function (x) { return live(x) && x.name === n && num(x.pay) > 0; }).sort(function (a, b) { return String(b.start).localeCompare(String(a.start)); })[0]; if (!st) return 0; return st.paytype === '시급' ? Math.round(num(st.pay) * (num(o.unit) || 8)) : st.paytype === '월급' ? 0 : num(st.pay); };
    var last = o.month + '-' + ('0' + new Date(+o.month.slice(0, 4), +o.month.slice(5, 7), 0).getDate()).slice(-2), t = today();
    openModal(dlgHead('노무비로 넣기', esc(o.site) + ' · ' + esc(o.month) + ' 공수표') + '<form id="lg-lbf" class="lg-form"><div class="wide lg-tw"><table class="lg-tbl lg-lbt"><thead><tr><th>성명</th><th class="n">출근일</th><th class="n">공수</th><th class="n">일당(1공수)</th><th class="n">금액</th></tr></thead><tbody>'
      + o.rows.map(function (x, i) { var w = wage(x.name); return '<tr><td><b>' + esc(x.name) + '</b>' + (x.job ? '<small>' + esc(x.job) + '</small>' : '') + (x.open ? '<small class="lg-warn">퇴근 누락 ' + x.open + '일</small>' : '') + '</td><td class="n">' + x.days + '</td><td class="n"><input class="lg-num" data-g="' + i + '" inputmode="decimal" value="' + esc(x.gong) + '" aria-label="' + esc(x.name) + ' 공수"></td><td class="n"><input class="lg-num" data-w="' + i + '" inputmode="numeric" value="' + (w ? won(w) : '') + '" placeholder="일당" aria-label="' + esc(x.name) + ' 일당"></td><td class="n" data-a="' + i + '">0</td></tr>'; }).join('')
      + '</tbody><tfoot><tr><td>합계</td><td></td><td class="n" id="lg-lbg">0</td><td></td><td class="n" id="lg-lbs">0</td></tr></tfoot></table></div>'
      + '<p class="lg-mute wide">일당은 직원 명부(일급·시급)에서 채웠습니다. 비어 있으면 적어 주세요. 금액 = 공수 × 일당(원 단위 반올림). 원천징수(일용근로소득세)는 빼지 않은 지급 총액이니 실제 지급액·신고는 따로 확인하세요.</p>'
      + fld('date', '기록 날짜', last < t ? last : t, 'type="date" required') + '<label><span>기록 방법</span><select name="how"><option value="each">근로자별로 한 줄씩</option><option value="one">현장 합계 한 줄</option></select></label>'
      + '<p class="lg-err" hidden></p><div class="lg-fa"><button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">비용(노무비)으로 기록</button></div></form>', false, true);
    var f = $('#lg-lbf');
    function calc() { var g = 0, s = 0; o.rows.forEach(function (x, i) { var q = num($('[data-g="' + i + '"]', f).value), w = num($('[data-w="' + i + '"]', f).value), a = Math.round(q * w); g += q; s += a; $('[data-a="' + i + '"]', f).textContent = won(a); }); $('#lg-lbg').textContent = Math.round(g * 10) / 10; $('#lg-lbs').textContent = won(s); return s; }
    f.addEventListener('input', calc); calc();
    f.onsubmit = function (e) {
      e.preventDefault(); var v = formVals(f), items = [];
      o.rows.forEach(function (x, i) { var q = num($('[data-g="' + i + '"]', f).value), w = num($('[data-w="' + i + '"]', f).value), a = Math.round(q * w); if (q > 0 && a > 0) items.push({name: x.name, q: q, w: w, a: a}); });
      if (!items.length) return err(f, '공수와 일당을 한 명 이상 채워 주세요.');
      var miss = o.rows.length - items.length;
      if (miss && !f.getAttribute('data-ok')) { f.setAttribute('data-ok', '1'); return err(f, miss + '명은 일당이 없어 빠집니다. 그대로 기록하려면 한 번 더 누르세요.'); }
      var recs = v.how === 'one' ? [{id: uid('X'), date: v.date, side: 'buy', kind: 'none', cat: '노무비(일용직)', pname: o.site, sup: items.reduce(function (s, x) { return s + x.a; }, 0), tax: 0, ded: 'n', memo: o.month + ' 공수표 ' + items.length + '명 ' + Math.round(items.reduce(function (s, x) { return s + x.q; }, 0) * 100) / 100 + '공수 ' + lkey, st: ''}]
        : items.map(function (x) { return {id: uid('X'), date: v.date, side: 'buy', kind: 'none', cat: '노무비(일용직)', pname: x.name, sup: x.a, tax: 0, ded: 'n', memo: o.site + ' ' + o.month + ' ' + x.q + '공수 × ' + won(x.w) + ' ' + lkey, st: ''}; });
      recs.forEach(function (r) { S.ex.push(r); touch('ex', r); });
      try { localStorage.removeItem('dgb-att-labor'); } catch (x) {}
      closeModal(); commit(); toast('노무비 ' + recs.length + '건(' + won(recs.reduce(function (s, r) { return s + r.sup; }, 0)) + '원)을 비용·영수증에 기록했습니다.');
    };
  }
  function staffForm(s, site) {
    siteInit(); var sc = s && s.cid ? hrLs('dgb-lc-sent', []).filter(function (x) { return x.id === s.cid; })[0] : null;
    s = s || {id: '', name: '', tel: '', job: '', ctype: site ? 'day' : 'reg', start: today(), end: '', paytype: site ? '일급' : '월급', pay: '', place: site ? site.name : '', sid: site ? site.id : '', memo: ''};
    var cur = staffSite(s), sopts = '<option value=>본사 (현장 아님)</option>' + S.sites.filter(live).map(function (t) { return '<option value="' + esc(t.id) + '"' + (cur && cur.id === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('');
    openModal(dlgHead(s.id ? '직원 정보' : '직원 추가', s.cid ? '서명된 근로계약에서 들어온 직원입니다' : '') + '<form id="lg-wf" class="lg-form">'
      + fld('name', '성명 *', s.name, 'required maxlength="30"') + fld('tel', '연락처', s.tel, 'maxlength="20" inputmode="tel"')
      + '<label><span>계약 종류</span><select name="ctype">' + Object.keys(LC_TYPES).map(function (k) { return '<option value="' + k + '"' + (s.ctype === k ? ' selected' : '') + '>' + LC_TYPES[k] + '</option>'; }).join('') + '</select></label>'
      + fld('job', '직종', s.job, 'maxlength="30"') + '<label><span>소속</span><select name="sid">' + sopts + '</select></label>' + fld('place', '근무장소', s.place, 'maxlength="60"') + fld('start', '시작일', s.start, 'type="date"') + fld('end', '종료일', s.end, 'type="date"')
      + '<label><span>임금 형태</span><select name="paytype">' + ['일급', '시급', '월급'].map(function (k) { return '<option' + (s.paytype === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label>' + fld('pay', '임금 (원)', s.pay ? won(s.pay) : '', 'inputmode="numeric"') + fld('memo', '메모', s.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-mute wide">주민등록번호는 장부에 적지 마세요. 4대보험 신고 등은 공단 사이트에서 직접 하세요.</p><p class="lg-err" hidden></p>'
      + '<div class="lg-fa">' + (s.id ? '<button type="button" class="lg-btn danger" data-act="staff-del" data-id="' + esc(s.id) + '">삭제</button>' : '') + (sc ? '<a class="lg-btn" href="/labor-contract/#m=' + esc(sc.id + '.' + sc.k + '.' + sc.a) + '" target="_blank" rel="noopener">계약서 보기</a>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-wf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this);
      if (!v.name) return err(this, '성명을 적어 주세요.');
      if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(JSON.stringify(v))) return err(this, '주민등록번호처럼 보이는 숫자가 있습니다. 지워 주세요.');
      if (v.end && v.start && v.end < v.start) return err(this, '종료일이 시작일보다 빠릅니다.');
      var rec = s.id ? s : {id: uid('W'), signed: '', cid: '', st: ''};
      ['name', 'tel', 'job', 'ctype', 'place', 'start', 'end', 'paytype', 'memo'].forEach(function (k) { rec[k] = v[k] || ''; }); rec.pay = num(v.pay);
      var ns = v.sid ? byId('sites', v.sid) : null; rec.sid = ns ? ns.id : ''; var byNm = function (pl) { var n2 = siteNorm(pl); return !!n2 && S.sites.some(function (x) { return live(x) && siteNorm(x.name) === n2; }); }; if (ns) { if (!rec.place || byNm(rec.place)) rec.place = ns.name; } else if (byNm(rec.place)) rec.place = ''; // 본사로 옮기면 현장명 근무장소를 비운다
      if (!s.id) S.staff.push(rec); touch('staff', rec); closeModal(); commit(); toast(s.id ? '직원 정보를 고쳤습니다.' : '직원을 추가했습니다.'); if (ns && site) siteView(ns.id);
    };
  }
  function staffCsv() {
    var a = [['성명', '연락처', '계약', '직종', '근무장소', '시작일', '종료일', '임금형태', '임금', '서명일', '메모']].concat(S.staff.filter(live).map(function (s) { return [s.name, s.tel, LC_TYPES[s.ctype] || s.ctype, s.job, s.place, s.start, s.end, s.paytype, num(s.pay), s.signed, s.memo]; }));
    var csv = '﻿' + a.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (!/^-?\d[\d,]*(\.\d+)?$/.test(c) && /^[=+\-@\t\r]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    var u = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})), l = document.createElement('a'); l.href = u; l.download = '직원명부_' + today().replace(/-/g, '') + '.csv'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
  }
  // ---------- 출석부 (학원·문화센터·교습소, 2026-11-19) ----------
  // 강좌(반) → 수강생 → 날짜별 출결(○ 출석 · △ 지각 · ◇ 조퇴 · × 결석) → 수강생 이력카드(출결·수강료·상담 기록)
  var ATT_MARK = {o: ['출석', '○'], l: ['지각', '△'], e: ['조퇴', '◇'], x: ['결석', '×']}, ATT_CYCLE = ['', 'o', 'l', 'e', 'x'], ATT_DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var clsM = today().slice(0, 7), clsSel = '';
  function acadInit() { ['classes', 'students', 'attn', 'fees', 'slog'].forEach(function (t) { if (!S[t]) S[t] = []; }); }
  function clsDays(c) { return String((c && c.days) || '').split(/[,\s]+/).filter(function (x) { return ATT_DAYS.indexOf(x) >= 0; }); }
  function stuCls(s) { return String(s.cids || '').split(',').filter(Boolean); }
  function monDates(mon, c) { // 그 달에서 강좌 요일에 맞는 날짜(요일이 없으면 날마다)
    var y = +mon.slice(0, 4), m = +mon.slice(5, 7), n = new Date(y, m, 0).getDate(), dd = clsDays(c), out = [];
    for (var i = 1; i <= n; i++) { var dt = new Date(y, m - 1, i), w = ATT_DAYS[dt.getDay()]; if (!dd.length || dd.indexOf(w) >= 0) out.push({d: mon + '-' + String(i).padStart(2, '0'), w: w, n: i}); }
    return out;
  }
  function attOf(cid, sid, d) { for (var i = S.attn.length - 1; i >= 0; i--) { var a = S.attn[i]; if (a.cid === cid && a.sid === sid && a.date === d && live(a)) return a; } return null; }
  function attCount(sid, from, to, cid) { var o = {o: 0, l: 0, e: 0, x: 0}; S.attn.forEach(function (a) { if (live(a) && a.sid === sid && (!cid || a.cid === cid) && a.date >= from && a.date <= to && o[a.mark] != null) o[a.mark]++; }); return o; }
  function feePaid(sid, mon) { return S.fees.filter(function (f) { return live(f) && f.sid === sid && f.mon === mon; }); }
  function feeDone(s, mon) { var due = stuFee(s), got = feePaid(s.id, mon).reduce(function (a, f) { return a + num(f.amt); }, 0); return {got: got, due: due, full: due > 0 ? got >= due : got > 0, left: Math.max(0, due - got)}; } // 일부만 낸 것은 완납으로 보지 않는다 (Grok 2차)
  function stuFee(s) { var t = 0; stuCls(s).forEach(function (cid) { var c = byId('classes', cid); if (c && live(c)) t += num(c.fee); }); return t; }
  function vClass() {
    acadInit();
    var qq = filter.q.trim().toLowerCase(), cls = S.classes.filter(live).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); });
    if (clsSel && !cls.some(function (c) { return c.id === clsSel; })) clsSel = '';
    if (!clsSel && cls.length) clsSel = cls[0].id;
    var c = byId('classes', clsSel), t = today(), mon = clsM;
    var studs = S.students.filter(function (s) { return live(s) && s.state !== 'out'; });
    var inCls = c ? studs.filter(function (s) { return stuCls(s).indexOf(c.id) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); }) : [];
    var unpaid = studs.filter(function (s) { return s.state !== 'pause' && stuFee(s) > 0 && !feeDone(s, t.slice(0, 7)).full; });
    var todayN = 0, todayO = 0; S.attn.forEach(function (a) { if (live(a) && a.date === t && ATT_MARK[a.mark]) { todayN++; if (a.mark !== 'x') todayO++; } });
    var dates = c ? monDates(mon, c) : [];
    var grid = !c ? '' : (inCls.length ? '<div class="lg-tw"><table class="lg-att"><thead><tr><th class="nm">이름</th>' + dates.map(function (x) { return '<th class="' + (x.d === t ? 'td' : '') + (x.w === '일' ? ' sun' : x.w === '토' ? ' sat' : '') + '"><b>' + x.n + '</b><small>' + x.w + '</small></th>'; }).join('') + '<th class="sm">출석</th><th class="sm">결석</th></tr></thead><tbody>'
      + inCls.map(function (s) {
        var o = 0, xn = 0;
        return '<tr><th class="nm"><button type="button" class="lg-link" data-act="stu-card" data-id="' + esc(s.id) + '">' + esc(s.name) + '</button>' + (s.state === 'pause' ? ' <span class="lg-b gray">휴원</span>' : '') + '</th>' + dates.map(function (x) {
          var a = attOf(c.id, s.id, x.d), mk = a ? a.mark : ''; if (mk === 'x') xn++; else if (mk) o++;
          return '<td><button type="button" class="att m-' + (mk || 'n') + (x.d === t ? ' td' : '') + '" data-act="att-mark" data-s="' + esc(s.id) + '" data-d="' + x.d + '" aria-label="' + esc(s.name) + ' ' + x.n + '일 ' + (mk ? ATT_MARK[mk][0] : '기록 없음') + ' (눌러서 바꾸기)">' + (mk ? ATT_MARK[mk][1] : '') + '</button></td>';
        }).join('') + '<td class="sm">' + o + '</td><td class="sm' + (xn ? ' bad' : '') + '">' + xn + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="lg-empty"><b>이 강좌에 수강생이 없습니다</b><p>수강생을 추가할 때 강좌를 고르면 출석부에 나옵니다.</p><button type="button" class="lg-btn pri" data-act="stu-new">' + ico('plus') + '수강생 추가</button></div>');
    var rows = studs.concat(S.students.filter(function (s) { return live(s) && s.state === 'out'; })).filter(function (s) { return !qq || hit(s.name + ' ' + (s.tel || '') + ' ' + (s.gname || '') + ' ' + (s.org || ''), qq); });
    return '<div class="lg-stats">' + stat('수강생', studs.length + '명', '휴원 ' + studs.filter(function (s) { return s.state === 'pause'; }).length + '명 포함') + stat('오늘 출석', todayN ? todayO + '/' + todayN : '기록 없음', dot(t), todayN ? 'g' : '') + stat('이번 달 수강료 미납', unpaid.length + '명', unpaid.length ? unpaid.slice(0, 3).map(function (s) { return s.name; }).join(', ') + (unpaid.length > 3 ? ' 외' : '') : '모두 납부', unpaid.length ? 'a' : '') + '</div>'
      + '<div class="lg-toolbar">' + search('이름·연락처·보호자·학교 검색') + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="cls-new">' + ico('plus') + '강좌·반</button><button type="button" class="lg-btn" data-act="stu-csv">명부 CSV</button><button type="button" class="lg-btn pri" data-act="stu-new">' + ico('plus') + '수강생</button></div></div>'
      + '<section class="lg-card"><div class="lg-atth"><h3 class="lg-ch">출석부</h3>'
      + (cls.length ? '<div class="lg-chips" role="group" aria-label="강좌 고르기">' + cls.map(function (x) { return '<button type="button" aria-pressed="' + (x.id === clsSel) + '" data-act="cls-pick" data-id="' + esc(x.id) + '">' + esc(x.name) + (x.days ? ' <small>' + esc(x.days) + '</small>' : '') + '</button>'; }).join('') + '</div>' : '')
      + (c ? '<div class="lg-attbar"><button type="button" class="lg-btn sm" data-act="cls-mon" data-d="-1" aria-label="이전 달">‹</button><b>' + mon.replace('-', '년 ') + '월</b><button type="button" class="lg-btn sm" data-act="cls-mon" data-d="1" aria-label="다음 달">›</button>'
        + '<button type="button" class="lg-btn sm" data-act="att-all">오늘 모두 출석</button><button type="button" class="lg-btn sm" data-act="att-print">출석부 인쇄</button><button type="button" class="lg-btn sm" data-act="att-csv">출석부 CSV</button><button type="button" class="lg-link sm" data-act="cls-edit" data-id="' + esc(c.id) + '">강좌 고치기</button></div>'
        + '<p class="lg-mute">칸을 누를 때마다 ○ 출석 → △ 지각 → ◇ 조퇴 → × 결석 → 빈칸으로 바뀝니다. ' + (c.days ? '수업 요일(' + esc(c.days) + ')만 보입니다.' : '요일을 정하면 수업 날만 보입니다.') + (c.time ? ' 시간 ' + esc(c.time) : '') + (c.teacher ? ' · 강사 ' + esc(c.teacher) : '') + '</p>' : '')
      + '</div>' + (cls.length ? grid : '<div class="lg-empty"><b>먼저 강좌(반)를 만드세요</b><p>예: 초등 영어 A반 · 월수금 · 16:00 · 수강료 150,000원</p><button type="button" class="lg-btn pri" data-act="cls-new">' + ico('plus') + '강좌 만들기</button></div>') + '</section>'
      + '<section class="lg-card flush"><h3 class="lg-ch">수강생 명부 <small>이름을 누르면 이력카드(출결·수강료·상담 기록)</small></h3>' + (rows.length ? '<div class="lg-tw"><table class="lg-table"><thead><tr><th>이름</th><th>강좌</th><th>보호자·연락처</th><th>등록일</th><th class="n">이번 달 출석</th><th>이번 달 수강료</th><th>상태</th></tr></thead><tbody>' + rows.map(function (s) {
        var cc = attCount(s.id, mon + '-01', mon + '-31'), fee = stuFee(s), paid = feePaid(s.id, t.slice(0, 7)), cn = stuCls(s).map(function (id) { var x = byId('classes', id); return x && live(x) ? x.name : ''; }).filter(Boolean).join(', ');
        return '<tr class="lg-row' + (s.state === 'out' ? ' void' : '') + '" data-act="stu-card" data-id="' + esc(s.id) + '" tabindex="0"><td class="c-main"><b>' + esc(s.name) + '</b><small class="c-meta">' + esc(cn || '강좌 없음') + (s.gtel || s.tel ? ' · ' + esc(s.gtel || s.tel) : '') + (fee ? ' · 이번 달 수강료 ' + ((function (fd) { return fd.full ? '납부' : fd.got > 0 ? '일부(' + won(fd.left) + '원 남음)' : '미납'; })(feeDone(s, t.slice(0, 7)))) : '') + '</small></td><td class="c-no">' + esc(cn || '—') + '</td><td class="c-no">' + esc([s.gname, s.gtel || s.tel].filter(Boolean).join(' · ') || '—') + '</td><td class="c-date">' + dot(s.start) + '</td><td class="n c-amt"><b>' + (cc.o + cc.l + cc.e) + '</b><small> / 결석 ' + cc.x + '</small></td><td class="c-no">' + (fee ? (feeDone(s, t.slice(0, 7)).full ? '<span class="lg-b green">납부</span>' : '<button type="button" class="lg-btn sm" data-act="fee-quick" data-id="' + esc(s.id) + '">' + won(fee) + '원 받음</button>') : '—') + '</td><td class="c-st"><span class="lg-b ' + (s.state === 'out' ? 'gray">퇴원' : s.state === 'pause' ? 'amber">휴원' : 'green">수강') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="lg-empty">' + (qq ? '조건에 맞는 수강생이 없습니다.' : '아직 수강생이 없습니다.') + '</div>') + '</section>';
  }
  function clsForm(c) {
    acadInit();
    c = c || {id: '', name: '', days: '', time: '', teacher: '', fee: '', cap: '', memo: ''};
    var dd = clsDays(c);
    openModal(dlgHead(c.id ? '강좌·반 고치기' : '강좌·반 만들기') + '<form id="lg-clf" class="lg-form">' + fld('name', '강좌·반 이름 *', c.name, 'required maxlength="40" placeholder="예: 초등 영어 A반"', 'wide')
      + '<fieldset class="wide lg-days"><legend>수업 요일</legend>' + ATT_DAYS.map(function (w) { return '<label class="lg-ck"><input type="checkbox" name="d_' + w + '"' + (dd.indexOf(w) >= 0 ? ' checked' : '') + '> ' + w + '</label>'; }).join('') + '</fieldset>'
      + fld('time', '시간', c.time, 'maxlength="30" placeholder="예: 16:00~17:30"') + fld('teacher', '강사', c.teacher, 'maxlength="30"') + fld('fee', '월 수강료 (원)', c.fee ? won(c.fee) : '', 'inputmode="numeric"') + fld('cap', '정원', c.cap || '', 'inputmode="numeric"') + fld('memo', '메모', c.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-err" hidden></p><div class="lg-fa">' + (c.id ? '<button type="button" class="lg-btn danger" data-act="cls-del" data-id="' + esc(c.id) + '">삭제</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-clf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '강좌 이름을 적어 주세요.');
      var rec = c.id ? c : {id: uid('K'), st: ''};
      rec.name = v.name; rec.days = ATT_DAYS.filter(function (w) { return v['d_' + w]; }).join(','); rec.time = v.time || ''; rec.teacher = v.teacher || ''; rec.fee = num(v.fee); rec.cap = num(v.cap); rec.memo = v.memo || '';
      if (!c.id) S.classes.push(rec); clsSel = rec.id; touch('classes', rec); closeModal(); commit(); toast(c.id ? '강좌를 고쳤습니다.' : '강좌를 만들었습니다.');
    };
  }
  function stuForm(s) {
    acadInit();
    var cls = S.classes.filter(live);
    s = s || {id: '', name: '', tel: '', gname: '', gtel: '', org: '', cids: clsSel || '', start: today(), state: '', memo: ''};
    var my = stuCls(s);
    openModal(dlgHead(s.id ? '수강생 정보' : '수강생 추가') + '<form id="lg-suf" class="lg-form">' + fld('name', '이름 *', s.name, 'required maxlength="30"') + fld('tel', '본인 연락처', s.tel, 'maxlength="20" inputmode="tel"')
      + fld('gname', '보호자', s.gname, 'maxlength="30" placeholder="학생이면 보호자 이름"') + fld('gtel', '보호자 연락처', s.gtel, 'maxlength="20" inputmode="tel"') + fld('org', '학교·소속', s.org, 'maxlength="40"') + fld('start', '등록일', s.start, 'type="date"')
      + '<fieldset class="wide lg-days"><legend>수강 강좌</legend>' + (cls.length ? cls.map(function (c) { return '<label class="lg-ck"><input type="checkbox" name="c_' + esc(c.id) + '"' + (my.indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.name) + '</label>'; }).join('') : '<span class="lg-mute">강좌가 없습니다. 먼저 강좌·반을 만드세요.</span>') + '</fieldset>'
      + '<label><span>상태</span><select name="state"><option value="">수강 중</option><option value="pause"' + (s.state === 'pause' ? ' selected' : '') + '>휴원</option><option value="out"' + (s.state === 'out' ? ' selected' : '') + '>퇴원</option></select></label>'
      + fld('memo', '메모', s.memo, 'maxlength="200"', 'wide')
      + '<p class="lg-mute wide">주민등록번호·생년월일·건강 정보는 적지 마세요. 연락에 필요한 것만 적습니다. 이 정보는 내 구글 시트(또는 체험 모드면 이 브라우저)에만 저장됩니다.</p><p class="lg-err" hidden></p>'
      + '<div class="lg-fa">' + (s.id ? '<button type="button" class="lg-btn danger" data-act="stu-del" data-id="' + esc(s.id) + '">삭제</button>' : '') + '<button type="button" class="lg-btn" data-act="close">닫기</button><button class="lg-btn pri" type="submit">저장</button></div></form>');
    $('#lg-suf').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.name) return err(this, '이름을 적어 주세요.');
      if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(JSON.stringify(v))) return err(this, '주민등록번호처럼 보이는 숫자가 있습니다. 지워 주세요.');
      var rec = s.id ? s : {id: uid('U'), st: ''};
      ['name', 'tel', 'gname', 'gtel', 'org', 'start', 'state', 'memo'].forEach(function (k) { rec[k] = v[k] || ''; });
      rec.cids = cls.filter(function (c) { return v['c_' + c.id]; }).map(function (c) { return c.id; }).join(',');
      if (!s.id) S.students.push(rec); touch('students', rec); closeModal(); commit(); toast(s.id ? '수강생 정보를 고쳤습니다.' : rec.name + ' 수강생을 추가했습니다.');
    };
  }
  function stuCardHtml(s, forPrint) {
    var cn = stuCls(s).map(function (id) { var x = byId('classes', id); return x && live(x) ? x : null; }).filter(Boolean), t = today(), months = [];
    for (var i = 0; i < 6; i++) { var d = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1 - i, 1); months.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
    var fees = S.fees.filter(function (f) { return live(f) && f.sid === s.id; }).sort(function (a, b) { return String(b.mon + b.paid).localeCompare(String(a.mon + a.paid)); });
    var logs = S.slog.filter(function (l) { return live(l) && l.sid === s.id; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return '<div class="lg-scard">'
      + '<table class="kv"><tr><th>이름</th><td>' + esc(s.name) + '</td><th>상태</th><td>' + (s.state === 'out' ? '퇴원' : s.state === 'pause' ? '휴원' : '수강 중') + '</td></tr>'
      + '<tr><th>학교·소속</th><td>' + esc(s.org || '') + '</td><th>등록일</th><td>' + dot(s.start) + '</td></tr>'
      + '<tr><th>본인 연락처</th><td>' + esc(s.tel || '') + '</td><th>보호자</th><td>' + esc([s.gname, s.gtel].filter(Boolean).join(' · ')) + '</td></tr>'
      + '<tr><th>수강 강좌</th><td colspan="3">' + (cn.map(function (c) { return esc(c.name) + (c.days ? ' (' + esc(c.days) + (c.time ? ' ' + esc(c.time) : '') + ')' : ''); }).join(', ') || '—') + '</td></tr>'
      + (s.memo ? '<tr><th>메모</th><td colspan="3">' + esc(s.memo) + '</td></tr>' : '') + '</table>'
      + '<h4>최근 6개월 출결</h4><table class="grid"><thead><tr><th>월</th><th>출석</th><th>지각</th><th>조퇴</th><th>결석</th><th>수강료</th></tr></thead><tbody>' + months.map(function (m) { var c = attCount(s.id, m + '-01', m + '-31'), p = feePaid(s.id, m); return '<tr><td>' + m.replace('-', '.') + '</td><td>' + c.o + '</td><td>' + c.l + '</td><td>' + c.e + '</td><td>' + c.x + '</td><td>' + (p.length ? won(p.reduce(function (a, f) { return a + num(f.amt); }, 0)) + '원 납부' : '—') + '</td></tr>'; }).join('') + '</tbody></table>'
      + '<h4>수강료 기록</h4>' + (fees.length ? '<table class="grid"><thead><tr><th>대상 월</th><th>금액</th><th>납부일</th><th>방법</th><th>메모</th>' + (forPrint ? '' : '<th></th>') + '</tr></thead><tbody>' + fees.slice(0, 24).map(function (f) { return '<tr><td>' + esc(String(f.mon).replace('-', '.')) + '</td><td class="n">' + won(f.amt) + '</td><td>' + dot(f.paid) + '</td><td>' + esc(f.method || '') + '</td><td>' + esc(f.memo || '') + '</td>' + (forPrint ? '' : '<td><button type="button" class="lg-x sm" data-act="fee-del" data-id="' + esc(f.id) + '" aria-label="이 기록 지우기">×</button></td>') + '</tr>'; }).join('') + '</tbody></table>' : '<p class="mute">기록 없음</p>')
      + '<h4>상담·진도 기록</h4>' + (logs.length ? '<ul class="logs">' + logs.slice(0, 40).map(function (l) { return '<li><b>' + dot(l.date) + '</b> <span class="k">' + esc(l.kind || '상담') + '</span> ' + esc(l.text) + (forPrint ? '' : ' <button type="button" class="lg-x sm" data-act="slog-del" data-id="' + esc(l.id) + '" aria-label="이 기록 지우기">×</button>') + '</li>'; }).join('') + '</ul>' : '<p class="mute">기록 없음</p>')
      + '</div>';
  }
  function stuCard(s) {
    acadInit(); if (!s) return;
    var fee = stuFee(s), t = today();
    openModal(dlgHead(esc(s.name) + ' 이력카드', '출결·수강료·상담 기록을 한 장에 모읍니다') + '<div class="lg-form"><div class="wide" id="lg-scard">' + stuCardHtml(s) + '</div>'
      + '<form id="lg-fee" class="wide lg-inl"><b>수강료 받기</b><input name="mon" type="month" value="' + t.slice(0, 7) + '" aria-label="대상 월"><input name="amt" inputmode="numeric" value="' + (fee ? won(fee) : '') + '" placeholder="금액" aria-label="금액"><select name="method" aria-label="방법"><option>계좌이체</option><option>카드</option><option>현금</option></select><input name="paid" type="date" value="' + t + '" aria-label="납부일"><button class="lg-btn sm pri" type="submit">기록</button></form>'
      + '<form id="lg-slog" class="wide lg-inl"><b>상담·진도</b><select name="kind" aria-label="구분"><option>상담</option><option>진도</option><option>보강</option><option>기타</option></select><input name="text" maxlength="300" placeholder="예: 3단원 마침, 다음 주 보강 약속" aria-label="내용" style="flex:1 1 220px"><input name="date" type="date" value="' + t + '" aria-label="날짜"><button class="lg-btn sm pri" type="submit">기록</button></form>'
      + '<p class="lg-err wide" hidden></p><div class="lg-fa"><button type="button" class="lg-btn" data-act="stu-edit" data-id="' + esc(s.id) + '">정보 고치기</button><button type="button" class="lg-btn" data-act="stu-print" data-id="' + esc(s.id) + '">이력카드 인쇄</button><button type="button" class="lg-btn" data-act="close">닫기</button></div></div>', true);
    $('#lg-fee').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!/^\d{4}-\d{2}$/.test(v.mon) || !num(v.amt)) return err(this.parentNode, '대상 월과 금액을 적어 주세요.');
      var f = {id: uid('F'), sid: s.id, sname: s.name, mon: v.mon, amt: num(v.amt), paid: v.paid || t, method: v.method, memo: '', st: ''}; S.fees.push(f); touch('fees', f); commit(); stuCard(s); toast(v.mon.replace('-', '년 ') + '월 수강료 ' + won(f.amt) + '원을 기록했습니다.');
    };
    $('#lg-slog').onsubmit = function (e) {
      e.preventDefault(); var v = formVals(this); if (!v.text) return err(this.parentNode, '내용을 적어 주세요.');
      var l = {id: uid('L'), date: v.date || t, sid: s.id, sname: s.name, kind: v.kind, text: v.text, st: ''}; S.slog.push(l); touch('slog', l); commit(); stuCard(s); toast('기록했습니다.');
    };
  }
  function acadPrint(html, title) {
    var doc = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font:12px/1.45 "Noto Sans KR","Malgun Gothic",sans-serif;color:#111;margin:14mm}h1{font-size:20px;text-align:center;margin:0 0 10px}h4{margin:14px 0 6px;font-size:13px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #333;padding:4px 6px;text-align:center}.kv th{background:#f1f3f6;width:15%}.kv td{text-align:left}.grid th{background:#f1f3f6}.n{text-align:right}.logs{padding-left:16px}.logs .k{color:#555}.mute{color:#666}.att th.nm,.att td.nm{text-align:left;white-space:nowrap}.att th small{display:block;color:#666;font-weight:400}.sun{color:#c00}.sat{color:#05c}@page{size:A4 ' + (/출석부/.test(title) ? 'landscape' : 'portrait') + ';margin:10mm}</style></head><body><h1>' + esc(title) + '</h1>' + html + '<p class="mute">도구박스 장부(dogubox.kr/ledger/)로 작성 · ' + dot(today()) + '</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
    var dd = f.contentWindow.document; dd.open(); dd.write(doc); dd.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 3000); }, 250);
  }
  function attSheet(c, mon) { // 인쇄·CSV 공용: [헤더행, 행들]
    var dates = monDates(mon, c), studs = S.students.filter(function (s) { return live(s) && s.state !== 'out' && stuCls(s).indexOf(c.id) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    return {dates: dates, rows: studs.map(function (s) { var o = 0, x = 0; var cells = dates.map(function (d) { var a = attOf(c.id, s.id, d.d), mk = a ? a.mark : ''; if (mk === 'x') x++; else if (mk) o++; return mk ? ATT_MARK[mk][1] : ''; }); return {s: s, cells: cells, o: o, x: x}; })};
  }
  function dlCsv(rows, name) {
    var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (!/^-?\d[\d,]*(\.\d+)?$/.test(c) && /^[=+\-@\t\r]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    var u = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
  }
  function acadAct(act, b, id) {
    acadInit(); var t = today();
    switch (act) {
      case 'cls-new': clsForm(); return true;
      case 'cls-edit': clsForm(byId('classes', id)); return true;
      case 'cls-pick': clsSel = id; render(); return true;
      case 'cls-mon': var d0 = new Date(+clsM.slice(0, 4), +clsM.slice(5, 7) - 1 + (+b.getAttribute('data-d')), 1); clsM = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0'); render(); return true;
      case 'cls-del': var cd = byId('classes', id); if (cd && window.confirm(cd.name + ' 강좌를 지울까요? 출결 기록은 남습니다.')) { cd.st = 'void'; touch('classes', cd); closeModal(); commit(); } return true;
      case 'stu-new': stuForm(); return true;
      case 'stu-edit': stuForm(byId('students', id)); return true;
      case 'stu-card': stuCard(byId('students', id)); return true;
      case 'stu-del': var sd = byId('students', id); if (sd && window.confirm(sd.name + ' 수강생을 명부에서 지울까요? (퇴원 처리는 상태에서 고르세요)')) { sd.st = 'void'; touch('students', sd); closeModal(); commit(); } return true;
      case 'stu-print': var sp = byId('students', id); if (sp) acadPrint(stuCardHtml(sp, true), sp.name + ' 이력카드'); return true;
      case 'stu-csv':
        dlCsv([['이름', '본인 연락처', '보호자', '보호자 연락처', '학교·소속', '강좌', '등록일', '상태', '메모']].concat(S.students.filter(live).map(function (s) { return [s.name, s.tel, s.gname, s.gtel, s.org, stuCls(s).map(function (k) { var x = byId('classes', k); return x ? x.name : ''; }).join(' / '), s.start, s.state === 'out' ? '퇴원' : s.state === 'pause' ? '휴원' : '수강', s.memo]; })), '수강생명부_' + t.replace(/-/g, '') + '.csv'); return true;
      case 'att-mark':
        var cm = byId('classes', clsSel), sid = b.getAttribute('data-s'), dd = b.getAttribute('data-d'); if (!cm) return true;
        var a = attOf(cm.id, sid, dd), cur = a ? a.mark : '', nx = ATT_CYCLE[(ATT_CYCLE.indexOf(cur) + 1) % ATT_CYCLE.length], st = byId('students', sid);
        if (a && !nx) { a.st = 'void'; touch('attn', a); } else if (a) { a.mark = nx; touch('attn', a); } else { a = {id: uid('A'), date: dd, cid: cm.id, sid: sid, sname: st ? st.name : '', mark: nx, memo: '', st: ''}; S.attn.push(a); touch('attn', a); }
        commit(); var again = document.querySelector('[data-act="att-mark"][data-s="' + sid + '"][data-d="' + dd + '"]'); if (again) again.focus(); return true;
      case 'att-all':
        var ca = byId('classes', clsSel); if (!ca) return true;
        if (monDates(t.slice(0, 7), ca).every(function (x) { return x.d !== t; }) && !window.confirm('오늘은 이 강좌 수업 요일이 아닙니다. 그래도 오늘 출석으로 기록할까요?')) return true;
        var n = 0; S.students.filter(function (s) { return live(s) && !s.state && stuCls(s).indexOf(ca.id) >= 0; }).forEach(function (s) { if (attOf(ca.id, s.id, t)) return; var r = {id: uid('A'), date: t, cid: ca.id, sid: s.id, sname: s.name, mark: 'o', memo: '', st: ''}; S.attn.push(r); touch('attn', r); n++; });
        if (clsM !== t.slice(0, 7)) clsM = t.slice(0, 7); commit(); toast(n ? n + '명을 오늘 출석으로 기록했습니다. 결석·지각만 눌러서 바꾸세요.' : '이미 모두 기록되어 있습니다.'); return true;
      case 'att-print': case 'att-csv':
        var cp = byId('classes', clsSel); if (!cp) return true; var A = attSheet(cp, clsM);
        if (act === 'att-csv') { dlCsv([['이름'].concat(A.dates.map(function (d) { return d.n + '(' + d.w + ')'; }), ['출석', '결석'])].concat(A.rows.map(function (r) { return [r.s.name].concat(r.cells, [r.o, r.x]); })), '출석부_' + cp.name + '_' + clsM + '.csv'); return true; }
        acadPrint('<p>' + esc(cp.name) + (cp.days ? ' · ' + esc(cp.days) : '') + (cp.time ? ' ' + esc(cp.time) : '') + (cp.teacher ? ' · 강사 ' + esc(cp.teacher) : '') + ' · ○ 출석 △ 지각 ◇ 조퇴 × 결석</p><table class="att"><thead><tr><th class="nm">이름</th>' + A.dates.map(function (d) { return '<th class="' + (d.w === '일' ? 'sun' : d.w === '토' ? 'sat' : '') + '">' + d.n + '<small>' + d.w + '</small></th>'; }).join('') + '<th>출석</th><th>결석</th></tr></thead><tbody>' + A.rows.map(function (r) { return '<tr><td class="nm">' + esc(r.s.name) + '</td>' + r.cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '<td>' + r.o + '</td><td>' + r.x + '</td></tr>'; }).join('') + '</tbody></table>', clsM.replace('-', '년 ') + '월 출석부'); return true;
      case 'fee-quick':
        var sq = byId('students', id); if (!sq) return true; var fa = stuFee(sq);
        var fq = {id: uid('F'), sid: sq.id, sname: sq.name, mon: t.slice(0, 7), amt: fa, paid: t, method: '계좌이체', memo: '', st: ''}; S.fees.push(fq); touch('fees', fq); commit(); toast(sq.name + ' ' + t.slice(5, 7) + '월 수강료 ' + won(fa) + '원 받음으로 기록했습니다.'); return true;
      case 'fee-del': var fd = byId('fees', id); if (fd && window.confirm('이 수강료 기록을 지울까요?')) { fd.st = 'void'; touch('fees', fd); commit(); var s1 = byId('students', fd.sid); if (s1) stuCard(s1); } return true;
      case 'slog-del': var ld = byId('slog', id); if (ld && window.confirm('이 기록을 지울까요?')) { ld.st = 'void'; touch('slog', ld); commit(); var s2 = byId('students', ld.sid); if (s2) stuCard(s2); } return true;
    }
    return false;
  }
  function vCal() {
    var G = monthGrid(calM), E = byDate(calEvents(G[0].d, G[G.length - 1].d)), t = today(), list = calEvents(calM + '-01', calM + '-31');
    var sum = {sale: 0, buy: 0, due: 0}; list.forEach(function (e) { if (sum[e.kind] != null && !e.done) sum[e.kind] += e.amt; });
    return '<div class="lg-stats">' + stat('이달 매출 일정', won(sum.sale) + '원', '완료 안 된 일정 금액', 'g') + stat('이달 매입 일정', won(sum.buy) + '원', '완료 안 된 일정 금액', 'b') + stat('이달 수금 예정', won(sum.due) + '원', '거래명세서 결제 기한 기준') + '</div>'
      + '<div class="lg-toolbar"><div class="lg-mnav"><button type="button" class="lg-btn" data-act="cal-m" data-d="-1" aria-label="이전 달">' + ico('left') + '</button><b>' + mLabel(calM) + '</b><button type="button" class="lg-btn" data-act="cal-m" data-d="1" aria-label="다음 달">' + ico('right') + '</button>'
      + (calM !== t.slice(0, 7) ? '<button type="button" class="lg-btn" data-act="cal-today">이번 달</button>' : '') + '</div>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="ics">' + ico('dl') + '.ics 받기</button><button type="button" class="lg-btn pri" data-act="cal-new">' + ico('plus') + '일정 메모</button></div></div>'
      + '<section class="lg-card"><div class="lg-bcal" role="grid">' + '일월화수목금토'.split('').map(function (w, i) { return '<span class="wd' + (i === 0 ? ' su' : i === 6 ? ' sa' : '') + '">' + w + '</span>'; }).join('')
      + G.map(function (x) { var e = E[x.d] || [];
          return '<button type="button" class="bd' + (x.out ? ' out' : '') + (x.d === t ? ' td' : '') + (x.w === 0 ? ' su' : '') + '" data-act="cal-day" data-date="' + x.d + '"><span class="n">' + x.n + '</span>'
            + e.slice(0, 3).map(function (v) { return '<span class="chip ' + (v.over ? 'over' : v.kind) + (v.done ? ' done' : '') + '">' + esc(v.title) + '</span>'; }).join('') + (e.length > 3 ? '<span class="more">+' + (e.length - 3) + '건</span>' : '') + '</button>'; }).join('')
      + '</div></section>'
      + '<section class="lg-card"><div class="lg-ch"><h3>' + (+calM.slice(5)) + '월 일정 목록</h3><span class="lg-mute">' + list.length + '건</span></div><div class="lg-evs">' + (list.length ? list.map(evRow).join('') : '<p class="lg-mute">이 달에는 일정이 없습니다. 날짜를 눌러 매출·매입 일정이나 메모를 남겨 보세요.</p>') + '</div></section>'
      + '<section class="lg-card lg-gcal"><div class="lg-ch"><h3>' + ico('gcal') + '구글 캘린더와 함께 쓰기</h3></div>'
      + '<p>① 일정마다 있는 <b>구글 캘린더</b> 단추를 누르면 구글 캘린더에 그 일정이 채워진 화면이 열립니다. <b>저장</b>만 누르면 휴대폰 알림까지 받습니다.</p>'
      + '<p>② 여러 개를 한 번에 옮기려면 아래 파일을 받은 뒤, 구글 캘린더 → 설정 → <b>가져오기</b>에서 올리세요.</p>'
      + '<div class="lg-acts"><button type="button" class="lg-btn" data-act="ics">' + ico('dl') + '앞으로 1년 일정 파일(.ics) 받기</button><a class="lg-btn" href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener">구글 캘린더 가져오기 화면 ↗</a></div>'
      + '<p class="lg-mute">도구박스는 구글 캘린더 권한을 받지 않습니다. 일정은 사용자가 단추를 누를 때만 구글 캘린더로 갑니다.</p></section>';
  }
  function icsDownload() {
    var t = today(), evs = calEvents(addDays(t, -30), addDays(t, 365)).filter(function (e) { return !e.done; });
    if (!evs.length) { toast('보낼 일정이 없습니다.', true); return; }
    function x(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    var st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dogubox.kr//ledger//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:도구박스 장부'];
    evs.forEach(function (e) {
      L.push('BEGIN:VEVENT', 'UID:' + (e.id || (e.vat ? 'vat-' + e.date : e.did + '-due')) + '@dogubox.kr', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + e.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + addDays(e.date, 1).replace(/-/g, ''),
        'SUMMARY:' + x(e.title), 'DESCRIPTION:' + x((CK[e.kind] || CK.etc)[0] + (e.amt ? ' ' + won(e.amt) + '원' : '') + (e.memo ? ' / ' + e.memo : '')), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.join('\r\n')], {type: 'text/calendar;charset=utf-8'})); a.download = '도구박스장부_일정_' + t.replace(/-/g, '') + '.ics';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('일정 ' + evs.length + '건을 파일로 받았습니다.');
    ev('ics', '');
  }

  // ---------- 클릭 처리 ----------
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (b.tagName === 'INPUT') return;
    if (a === 'ai-test') { aiTestKey(); return; }
    if (a === 'ai-del') { aiDeleteKey(); return; }
    switch (a) {
      case 'g-start': sheetPicker(); break;
      case 'exit': closeModal(); exitApp(); break;
      case 'new-menu': var mn = $('#lg-newmenu'); mn.hidden = !mn.hidden; b.setAttribute('aria-expanded', String(!mn.hidden)); if (!mn.hidden) { var f0 = mn.querySelector('button'); if (f0) f0.focus(); } break;
      case 'new': closeMenu(); var w = b.getAttribute('data-what'); if (w === 'file') smartForm(); else if (DOCT[w]) docForm(w); else if (w === 'pin' || w === 'pout') payForm({kind: w === 'pin' ? 'in' : 'out'}); else if (w === 'partner') partnerForm(); else if (w === 'item') itemForm(); else if (w === 'cal') calForm({date: today()}); else if (w === 'exb' || w === 'exs') exForm({side: w === 'exs' ? 'sale' : 'buy'}); else if (w === 'ship') shipPick(); else if (w === 'stu') acadAct('stu-new'); else if (w === 'class' || w === 'hr' || w === 'site') go(w); else if (w === 'appr') apprForm(); break;
      case 'quick-edit': quickEdit(); break;
      case 'more': openModal(dlgHead('더보기') + '<div class="lg-morelist">' + [['items', '품목·재고'], ['pays', '수금·지급'], ['ex', '비용·영수증'], ['reports', '보고서'], ['cal', '일정·메모'], ['settings', '설정']].map(function (n) { return '<a href="#' + n[0] + '">' + ico(n[0] === 'reports' ? 'chart' : n[0]) + n[1] + '</a>'; }).join('') + (mode === 'sheet' ? '<a href="https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit" target="_blank" rel="noopener">' + ico('sheet') + '구글 시트 열기 ↗</a>' : '') + '<button type="button" data-act="exit">' + ico('out') + '도구박스로 나가기</button></div>'); break;
      case 'g-open': openSheet(id, b.getAttribute('data-name')); break;
      case 'demo': openDemo(); break;
      case 'close': closeModal(); break;
      case 'sample': sample(); break;
      case 'settings-co': go('settings'); break;
      case 'partner-new': partnerForm(); break;
      case 'partner-edit': partnerForm(byId('partners', id)); break;
      case 'partner-view': ledgerView(id); break;
      case 'led-side': ledgerView(ledP.id, b.getAttribute('data-v')); break;
      case 'led-all': ledP.from = '2000-01-01'; ledP.to = today(); ledgerView(ledP.id); break;
      case 'led-print': ledgerPrint(); break;
      case 'led-view': ledP.view = b.getAttribute('data-v'); ledgerView(ledP.id); break;
      case 'tl-f': ledP.f = b.getAttribute('data-v'); ledP.sel = {}; ledgerView(ledP.id); break;
      case 'tl-xlsx': tlExport('xlsx'); break;
      case 'tl-csv': tlExport('csv'); break;
      case 'tl-pdf': tlExport('pdf'); break;
      case 'led-xlsx': ledgerXlsx(); break;
      case 'imp-open': importForm(); break;
      case 'gcontact': gcontactForm(); break;
      case 'sm-open': smartForm(); break;
      case 'sm-tpl': smTemplate(); break;
      case 'sm-go': smGo(); break;
      case 'sm-add': var sa = SM.items[+b.getAttribute('data-i')]; if (sa) { sa.lines.push({name: '', spec: '', qty: 1, price: 0}); smPrev(); } break;
      case 'sm-rm': var sr = SM.items[+b.getAttribute('data-i')]; if (sr) { sr.lines.splice(+b.getAttribute('data-j'), 1); smPrev(); } break;
      case 'sm-bank': var sb = SM.items[+b.getAttribute('data-i')]; if (sb && sb.file) { var bf0 = sb.file; bankForm(); bankFile(bf0); } break;
      case 'imp-tab': imp.tab = b.getAttribute('data-v'); impSrc(); break;
      case 'imp-tpl': impTemplate(); break;
      case 'imp-go': impGo(); break;
      case 'bank-open': bankForm(); break;
      case 'bank-go': bankGo(); break;
      case 'bank-sample': bankSample(); break;
      case 'bk-f': var tbl = $('.lg-bk'); if (tbl) tbl.classList.toggle('todo', b.getAttribute('data-v') === 'todo'); $$('[data-act=bk-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); break;
      case 'partner-del': var p = byId('partners', id); if (confirm('"' + p.name + '"을(를) 목록에서 숨길까요? 지난 거래 기록은 그대로 남습니다.')) { p.st = 'void'; touch('partners', p); closeModal(); commit(); toast('거래처를 숨겼습니다.', false, function () { p.st = ''; touch('partners', p); commit(); }); } break;
      case 'item-new': itemForm(); break;
      case 'pb-open': pbForm(); break;
      case 'item-edit': itemForm(byId('products', id)); break;
      case 'item-del': var it = byId('products', id); if (confirm('"' + it.name + '"을(를) 목록에서 숨길까요? 지난 거래 기록은 그대로 남습니다.')) { it.st = 'void'; touch('products', it); closeModal(); commit(); toast('품목을 숨겼습니다.', false, function () { it.st = ''; touch('products', it); commit(); }); } break;
      case 'adj': adjForm(id); break;
      case 'doc-new': docForm(b.getAttribute('data-type')); var dpid = b.getAttribute('data-pid'), dsl = dpid && $('#lg-df [name=pid]'); if (dsl) { dsl.value = dpid; dsl.dispatchEvent(new Event('change', {bubbles: true})); } break;
      case 'doc-open': docView(id); break;
      case 'staff-new': staffForm(); break;
      case 'cls-new': case 'cls-edit': case 'cls-pick': case 'cls-mon': case 'cls-del': case 'stu-new': case 'stu-edit': case 'stu-card': case 'stu-del': case 'stu-print': case 'stu-csv': case 'att-mark': case 'att-all': case 'att-print': case 'att-csv': case 'fee-quick': case 'fee-del': case 'slog-del': acadAct(a, b, id); break;
      case 'labor-open': laborModal(); break;
      case 'labor-drop': if (window.confirm('가져온 공수표를 버릴까요? 출퇴근 화면에서 다시 보낼 수 있습니다.')) { try { localStorage.removeItem('dgb-att-labor'); } catch (x) {} render(); } break;
      case 'staff-edit': staffForm(byId('staff', id)); break;
      case 'staff-csv': staffCsv(); break;
      case 'staff-del': var sd0 = byId('staff', id); if (sd0 && window.confirm(sd0.name + ' 님을 직원 명부에서 지울까요?')) { sd0.st = 'void'; touch('staff', sd0); closeModal(); commit(); toast('직원 명부에서 지웠습니다.'); } break;
      case 'share': shareDoc(byId('docs', id)); break;
      case 'share-copy': var sv = b.getAttribute('data-v'); (navigator.clipboard ? navigator.clipboard.writeText(sv) : Promise.reject()).then(function () { toast('링크를 복사했습니다. 카톡·문자에 붙여넣으세요.'); }, function () { var si = $('.lg-share-in'); if (si) { si.focus(); si.select(); } toast('위 칸을 길게 눌러 복사하세요.'); }); break;
      case 'share-native': navigator.share({text: b.getAttribute('data-v')}).catch(function () {}); break;
      case 'in-ans': inAnswer(b.getAttribute('data-v') === '1'); break;
      case 'in-import': inImport(); break;
      case 'in-close': inCur = null; closeModal(); break;
      case 'ret-new': returnForm(byId('docs', id)); break;
      case 'ship-edit': shipForm(byId('docs', id)); break;
      case 'ship-clear': var sd = byId('docs', id); sd.ship = ''; sd.track = ''; touch('docs', sd); commit(); toast('운송장을 지웠습니다.'); docView(id); break;
      case 'ship-copy': var sc = byId('docs', id); try { navigator.clipboard.writeText(sc.track).then(function () { toast('송장번호를 복사했습니다.'); }, function () { toast('복사하지 못했습니다. 번호를 길게 눌러 복사하세요.', true); }); } catch (x) { toast('복사하지 못했습니다.', true); } break;
      case 'doc-edit': docForm(byId('docs', id).type, byId('docs', id)); break;
      case 'copy': docForm(byId('docs', id).type, null, byId('docs', id), true); break;
      case 'convert': convertDoc(byId('docs', id)); break;
      case 'print': docFilesModal(byId('docs', id)); break;
      case 'send': sendDoc(byId('docs', id)); break;
      case 'void': var vd = byId('docs', id); var vhits = stockShortfalls({type: vd.type, docId: vd.id, op: 'void'}); if (vhits.length ? !confirmStock(vhits) : !confirm(DOCT[vd.type].nm + ' ' + vd.no + '을(를) 취소할까요? 기록은 "취소"로 남고 합계·재고에서 빠집니다.')) break; vd.st = 'void'; touch('docs', vd); closeModal(); commit(); toast('취소했습니다.', false, function () { if (!confirmStock(stockShortfalls({type: vd.type, docId: vd.id, op: 'unvoid'}))) return; vd.st = ''; touch('docs', vd); commit(); }); break;
      case 'unvoid': var ud = byId('docs', id); if (!confirmStock(stockShortfalls({type: ud.type, docId: ud.id, op: 'unvoid'}))) break; ud.st = ''; touch('docs', ud); commit(); docView(id); toast('취소를 되돌렸습니다.'); break;
      case 'pay-new': payForm({kind: b.getAttribute('data-kind'), pid: b.getAttribute('data-pid'), did: b.getAttribute('data-did'), amt: b.getAttribute('data-amt')}); break;
      case 'pay-edit': payForm({id: id}); break;
      case 'pay-void': var py = byId('pays', id); py.st = 'void'; touch('pays', py); closeModal(); commit(); toast('기록을 취소했습니다.', false, function () { py.st = ''; touch('pays', py); commit(); }); break;
      case 'pay-unvoid': var pu = byId('pays', id); pu.st = ''; touch('pays', pu); closeModal(); commit(); toast('취소를 되돌렸습니다.'); break;
      case 'paste': pasteForm(b.getAttribute('data-tab')); break;
      case 'filter': filter[b.getAttribute('data-side')] = b.getAttribute('data-v'); render(); break;
      case 'line-add': $('#lg-lb').insertAdjacentHTML('beforeend', lineRow({}, formXcols(), formOrder())); bindLineTas($('#lg-df')); $('#lg-lb tr:last-child .l-name').focus(); break;
      case 'seal-change': sealModal(function () { loadSealData(true).then(function () { render(); }); }); break;
      case 'seal-del': if (confirm('날인을 지울까요? 드라이브 파일은 휴지통으로 보냅니다.')) sealDelete(); break;
      case 'lpic-del': linePicSet(b.closest('tr'), ''); break;
      case 'line-del': var tb = $('#lg-lb'); b.closest('tr').remove(); if (!tb.rows.length) tb.insertAdjacentHTML('beforeend', lineRow({})); $('#lg-df').dispatchEvent(new Event('input', {bubbles: true})); break;
      case 'xlsx': exportXlsx(); break;
      case 'cal-m': calM = shiftM(calM, +b.getAttribute('data-d')); render(); break;
      case 'cal-today': calM = today().slice(0, 7); render(); break;
      case 'cal-day': dayView(b.getAttribute('data-date')); break;
      case 'cal-new': var cpp = byId('partners', b.getAttribute('data-pid') || ''); calForm({date: b.getAttribute('data-date') || today(), kind: b.getAttribute('data-kind') || (cpp ? (cpp.kind === 'buy' ? 'buy' : 'sale') : 'etc'), pid: cpp ? cpp.id : '', _back: cpp ? cpp.id : ''}); break;
      case 'cal-edit': calForm(byId('cal', id)); break;
      case 'item-share': var stb = b.getAttribute('data-tab'); shareItem(stb, byId(stb, id)); break;
      case 'ps-new': psNew(b.getAttribute('data-pid')); break;
      case 'ps-rec': psForm(null, b.getAttribute('data-pid')); break;
      case 'ps-edit': psForm(byId('psheets', id)); break;
      case 'ps-del': var pg = byId('psheets', id); if (pg && window.confirm('이 사진대지 기록을 지울까요? (사진 파일은 지워지지 않습니다)')) { pg.st = 'void'; touch('psheets', pg); closeModal(); commit(); if (pg.sid) siteView(pg.sid); else if (pg.pid) ledgerView(pg.pid); } break;
      case 'hr-f': filter.hr = b.getAttribute('data-v'); render(); break;
      case 'site-f': filter.site = b.getAttribute('data-v'); render(); break;
      case 'site-new': siteForm(null, b.getAttribute('data-name') || ''); break;
      case 'site-open': siteView(id); break;
      case 'site-edit': siteForm(byId('sites', id)); break;
      case 'site-state': var tst = byId('sites', id); if (tst) { tst.state = tst.state === 'done' ? 'run' : 'done'; if (tst.state === 'done' && !tst.end) tst.end = today(); touch('sites', tst); commit(); toast(tst.state === 'done' ? '공사 완료로 바꿨습니다.' : '진행 중으로 되돌렸습니다.'); siteView(id); } break;
      case 'site-del': var tdl = byId('sites', id); if (tdl && window.confirm('현장 "' + tdl.name + '"을(를) 지울까요? 근로자·품의서·사진대지 기록은 그대로 남습니다.')) { tdl.st = 'void'; touch('sites', tdl); closeModal(); commit(); toast('현장을 지웠습니다.'); } break;
      case 'site-lc': siteOpenOut('lc', byId('sites', id)); break;
      case 'site-att': siteOpenOut('att', byId('sites', id)); break;
      case 'site-ps': siteOpenOut('ps', byId('sites', id)); break;
      case 'site-psrec': psForm(null, '', id); break;
      case 'site-staff': var tsf = byId('sites', id); staffForm(null, tsf); break;
      case 'appr-new': apprForm(null, b.getAttribute('data-sid') || ''); break;
      case 'appr-edit': apprForm(byId('appr', id)); break;
      case 'appr-print': apprPrint(byId('appr', id)); break;
      case 'appr-del': var adl = byId('appr', id); if (adl && window.confirm('품의서 ' + adl.no + '을(를) 지울까요?')) { adl.st = 'void'; touch('appr', adl); closeModal(); commit(); if (adl.sid) siteView(adl.sid); } break;
      case 'cal-done': var cd0 = byId('cal', id); cd0.done = cd0.done === 'y' ? '' : 'y'; touch('cal', cd0); commit(); if (!$('#lg-modal').hidden) dayView(cd0.date); break;
      case 'cal-del': var cv = byId('cal', id); cv.st = 'void'; touch('cal', cv); closeModal(); commit(); toast('일정을 지웠습니다.', false, function () { cv.st = ''; touch('cal', cv); commit(); }); break;
      case 'ics': icsDownload(); break;
      case 'rep-p': repP = b.getAttribute('data-v'); render(); break;
      case 'rep-tab': repTab = b.getAttribute('data-v'); render(); break;
      case 'vat-p': var vc = vatCur(); vatP = {y: vc.y, k: b.getAttribute('data-v')}; render(); break;
      case 'vat-print': vatPrint(); break;
      case 'ex-new': exForm({side: b.getAttribute('data-side')}); break;
      case 'ex-edit': exForm({id: id}); break;
      case 'ex-f': exF.side = b.getAttribute('data-v'); render(); break;
      case 'ex-void': var xv = byId('ex', id); xv.st = 'void'; touch('ex', xv); closeModal(); commit(); toast('기록을 취소했습니다.', false, function () { xv.st = ''; touch('ex', xv); commit(); }); break;
      case 'ex-unvoid': var xu = byId('ex', id); xu.st = ''; touch('ex', xu); closeModal(); commit(); toast('취소를 되돌렸습니다.'); break;
      case 'rep-print': repPrint(); break;
      case 'switch': if (pendingCount()) { toast('저장이 끝난 뒤 다시 눌러 주세요.', true); break; } startScreen(); sheetPicker(); break;
      case 'migrate': migrate(); break;
      case 'wipe': if (saving || pendingCount()) { toast('아직 시트에 저장하지 않은 내용이 있습니다. "저장됨" 표시가 뜬 뒤 다시 눌러 주세요.', true); break; }
        if (confirm('이 브라우저에 남은 장부 사본, 구글 연결 정보, AI 키를 지울까요? 구글 시트의 장부는 그대로 남습니다.')) { wipeLocal(); exitApp(); toast('이 브라우저에서 장부 사본을 지웠습니다.'); } break;
      case 'local-wipe': if (confirm('이 브라우저에 남은 출퇴근·근로계약·사진대지 링크와 임시저장을 지울까요?\n지운 링크의 출퇴근 기록은 이 브라우저에서 더 볼 수 없습니다(근로자 링크는 계속 작동).')) { var wk = [], wre = /^dgb-(att-|lc-|ps-|photo-sheet|draft|ledger-draft|ledger-in$|ledger-pics)/; try { for (var wi = 0; wi < localStorage.length; wi++) { var kk = localStorage.key(wi); if (kk && wre.test(kk)) wk.push(kk); } wk.forEach(function (kk) { localStorage.removeItem(kk); }); sessionStorage.clear(); } catch (e) {} toast(wk.length + '개 항목을 지웠습니다.'); render(); } break; // 공용 PC 흔적 지우기 (Grok 1차)
      case 'demo-reset': if (confirm('체험 데이터를 모두 지울까요? 되돌릴 수 없습니다.')) { lsDel(DEMO_KEY); openDemo(); toast('체험 데이터를 지웠습니다.'); } break;
      case 'reauth': tok = null; tokSave(); getToken().then(function () { if (stale) openSheet(sheetId, sheetName); else flush(); }).catch(function (x) { toast(gErr(x), true); }); break;
      case 'retry': fails = 0; flush(); break;
    }
  });
  root.addEventListener('change', function (e) { var da = e.target.getAttribute('data-act'); if (da === 'tl-ck' || da === 'tl-all') { tlCheck(e.target, da); return; } if ((da === 'led-from' || da === 'led-to') && e.target.value) { ledP[da === 'led-from' ? 'from' : 'to'] = e.target.value; ledgerView(ledP.id); return; } if (e.target.getAttribute('data-act') === 'vat-y') { var vc = vatCur(); vatP = {y: +e.target.value, k: vc.k}; render(); } });
  root.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-act') === 'tl-q') { ledP.q = e.target.value; ledP.sel = {}; var tp = e.target.selectionStart; ledgerView(ledP.id); var tq = $('[data-act="tl-q"]'); if (tq) { tq.focus(); try { tq.setSelectionRange(tp, tp); } catch (x) {} } return; }
    if (e.target.getAttribute('data-act') === 'q') { filter.q = e.target.value; var pos = e.target.selectionStart; render(); var n = $('.lg-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }
    if (e.target.form && e.target.form.id === 'lg-co-form' && e.target.name === 'brn') { var v = brnFmt(e.target.value); if (v !== e.target.value) e.target.value = v; }
  });
  root.addEventListener('submit', function (e) {
    if (e.target.id === 'lg-ai-form') { e.preventDefault(); aiSaveKey(e.target); return; }
    if (e.target.id !== 'lg-co-form') return; e.preventDefault();
    var v = formVals(e.target); if (!v.name) return toast('상호를 입력하세요.', true);
    if (v.brn && !brnOk(v.brn)) return toast('사업자등록번호가 맞지 않습니다. 숫자 10자리를 확인하세요.', true);
    INFO.forEach(function (p) { if (p[0] !== 'schema' && v[p[0]] != null) S.meta[p[0]] = v[p[0]]; });
    var cseal = $('#lg-co-seal'); if (cseal) S.meta.sealoff = cseal.checked ? '' : '1'; var cblk = $('#lg-co-blank'); if (cblk) S.meta.blankmark = cblk.checked ? '' : 'off';
    touch('info'); commit(); toast('회사 정보를 저장했습니다.');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { var mm = $('#lg-modal'); if (mm && !mm.hidden) closeModal(); else closeMenu(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.tagName === 'TR' && e.target.hasAttribute('data-act') && root.contains(e.target)) { e.preventDefault(); e.target.click(); }
  });
  document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.lg-newwrap')) closeMenu(); });
  root.addEventListener('mousedown', function (e) { if (e.target.id === 'lg-modal') { var dg = $('#lg-modal .lg-dlg'); if (dg) { dg.classList.remove('lg-nudge'); void dg.offsetWidth; dg.classList.add('lg-nudge'); } } }); // 바깥을 눌러도 닫히지 않는다(닫기는 × 또는 Esc). 쓰던 내용은 임시저장
  window.addEventListener('focus', function () { if (mode === 'sheet' && pendingCount() && saveState !== 'auth') flush(); });
  window.addEventListener('focus', function () { if (mode && !stale) { try { psSync(); } catch (e) {} } }); // 사진대지 도구에서 저장하고 돌아오면 거래처 기록에 넣는다

  // 시험용 훅 (화면 동작에는 영향 없음)
  window.__dgbLedger = {state: function () { return S; }, sm: function () { return SM; }, smHeadInfo: smHeadInfo, smReceipt: smReceipt, smTextLines: smTextLines, smSheet: smSheet, rawText: function (file) { var isPdf = /\.pdf$/i.test(file.name); return isPdf ? pdfText(file) : imgCanvas(file).then(function (c) { return ocr(deline(c), null, '4'); }).then(function (t) { return {text: t}; }); }, balances: balances, report: report, costing: costing, parseBank: parseBank, bankMatch: bankMatch, parseBRC: parseBRC, rowsToPartners: rowsToPartners, toDate: toDate, stockOf: stockOf, calcLine: calcLine, parsePaste: parsePaste, stockShortfalls: stockShortfalls, stockShortfallsBatch: stockShortfallsBatch, stockWarnMessage: stockWarnMessage, listMoney: listMoney, listMoneyLabel: listMoneyLabel, pending: pendingCount, mode: function () { return mode; }, save: function () { return saveState; }, flush: flush, docHtml: docHtml, docCanvas: docCanvas, docDocx: docDocx, docXlsx: docXlsx, docColPlan: docColPlan, docXorder: docXorder, docXcols: docXcols, normalizeColOrder: normalizeColOrder, moveColKey: moveColKey, moveColKeyBy: moveColKeyBy, defaultColOrder: defaultColOrder, docItemColWidths: docItemColWidths, docExportable: docExportable, docSendable: docSendable, setSeal: function (u) { sealDataUrl = u; }, sheetFields: function () { return {docs: TABS.docs.f.slice(), docsH: TABS.docs.h.slice(), info: INFO.map(function (p) { return p[0]; })}; }, DOC_W: DOC_W};
  if (window.DgbFill) window.__dgbLedger.fill = window.DgbFill;
  // 새로고침·다시 방문 시 이어서 열기: 체험 장부, 또는 마지막 구글 시트 장부
  function resumeCached(id) {
    var c = null; try { c = JSON.parse(lsGet(CACHE_PRE + id) || 'null'); } catch (e) {}
    if (!c || !c.data) return false;
    load('gis').catch(function () {}); // "다시 연결"을 누르면 바로 구글 창이 뜨도록 미리 불러 둠
    S = empty(); S.meta = Object.assign(S.meta, c.data.meta || {}); DATA.forEach(function (t) { S[t] = c.data[t] || []; });
    mode = 'sheet'; sheetId = id; sheetName = c.name || ''; stale = true;
    dirty = {partners: {}, products: {}, docs: {}, pays: {}, adj: {}, cal: {}, ex: {}, hist: {}, staff: {}, classes: {}, students: {}, attn: {}, fees: {}, slog: {}, psheets: {}, sites: {}, appr: {}, daily: {}, lines: {}, info: false};
    if (c.dirty) Object.keys(dirty).forEach(function (t) { if (c.dirty[t]) dirty[t] = c.dirty[t]; });
    shell(); view = NAV.some(function (x) { return '#' + x[0] === location.hash; }) ? location.hash.slice(1) : 'home';
    render(); setSave('auth');
    setTimeout(function () { toast('지난번 장부를 이어서 열었습니다. 다른 기기에서 바꾼 내용까지 보려면 위쪽 "다시 연결"을 누르세요. 지금 입력한 것은 연결 뒤 시트에 저장됩니다.'); }, 300);
    return true;
  }
  (function () { var m = location.hash.match(/^#in=([\w-]{22}\.[\w-]{43})$/); if (!m) return; try { sessionStorage.setItem(INBOX, m[1]); } catch (e) {} try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} })();
  (function resume() {
    if (/[?&]demo=1(&|$)/.test(location.search)) { startScreen(); return; }
    var m = lsGet(MODE_KEY), last = lsGet(LAST_KEY);
    if (m === 'demo' && lsGet(DEMO_KEY)) { openDemo(); return; }
    if (m === 'sheet' && last) {
      if (tok) { startScreen(); openSheet(last, ''); return; }
      if (resumeCached(last)) return;
    }
    startScreen();
  })();
  // 홈의 "예시로 둘러보기": /ledger/?demo=1 → 체험 장부를 바로 열고, 비어 있으면 예시 데이터를 넣는다
  if (/[?&]demo=1(&|$)/.test(location.search)) { openDemo(); if (!S.docs.length && !S.partners.length) sample(); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
  if (inPending()) setTimeout(inShow, 400);
})();
