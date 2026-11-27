/* 근로계약서 작성·서명 링크 (2026-11-18)
 * - 작성: 표준근로계약서 4종(정규·기간제·일용·단시간) → 미리보기, 인쇄·PDF
 * - 서명 링크: 계약서+사업주 서명을 브라우저에서 AES-GCM 암호화 → /api/esign/new 에 암호문만 저장.
 *   열쇠는 링크의 # 뒤에만 있어 서버로 가지 않는다. 근로자가 링크에서 서명하면 같은 열쇠로 암호화해 저장.
 * - 주민등록번호는 받지 않는다(입력하면 막음). 서버 보관 30일, 이후 자동 삭제 → 사업주는 PDF로 3년 보관(근로기준법 제42조).
 */
(function () {
  'use strict';
  var root = document.getElementById('lc'); if (!root) return;
  var SENT = 'dgb-lc-sent', CO = 'dgb-lc-co';
  var TYPES = {reg: ['정규직', '기간의 정함이 없는 경우'], fix: ['계약직(기간제)', '기간의 정함이 있는 경우'], day: ['일용직', '일용근로자'], part: ['단시간(아르바이트)', '단시간근로자']};
  var RRN = /\d{6}\s*-?\s*[1-8]\d{6}/;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function dot(s) { return s ? esc(String(s).replace(/-/g, '.')) : '&nbsp;&nbsp;&nbsp;&nbsp;.&nbsp;&nbsp;&nbsp;.&nbsp;&nbsp;&nbsp;'; }
  function won(v) { var n = Math.round(Number(String(v || '').replace(/[^\d.]/g, '')) || 0); return n ? n.toLocaleString('ko-KR') : ''; }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function msg(t, bad) { var m = $('#lc-msg'); if (!m) return; m.textContent = t || ''; m.className = 'lc-msg' + (bad ? ' bad' : ''); m.hidden = !t; }

  // ---------- 암호화 ----------
  var enc = new TextEncoder(), dec = new TextDecoder();
  function b64u(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function keyOf(raw) { return crypto.subtle.importKey('raw', unb64u(raw), {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); }
  function seal(raw, obj) { var iv = rnd(12); return keyOf(raw).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, enc.encode(JSON.stringify(obj))); }).then(function (c) { return {ct: b64u(new Uint8Array(c)), iv: b64u(iv)}; }); }
  function open(raw, ct, iv) { return keyOf(raw).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64u(iv)}, k, unb64u(ct)); }).then(function (p) { return JSON.parse(dec.decode(p)); }); }
  function sha(s) { return crypto.subtle.digest('SHA-256', enc.encode(s)).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }); }
  function api(path, body) {
    return fetch(path, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body), credentials: 'same-origin'} : {credentials: 'same-origin', cache: 'no-store'})
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }

  // ---------- 최저임금 확인 (고용노동부 고시: 2026년 10,320원, 2027년 10,700원) ----------
  var MINW = {2026: 10320, 2027: 10700};
  function minFor(y) { var ys = Object.keys(MINW).map(Number).sort(); if (!y || y < ys[0]) return null; var u = y > ys[ys.length - 1] ? ys[ys.length - 1] : y; return {y: u, h: MINW[u], exact: u === y}; }
  function wageNeed(d, m) {
    if (d.payType === '시급') return {n: m.h, u: '시급'};
    if (d.payType === '일급') return {n: m.h * 8, u: '일급(하루 8시간 기준)'};
    if (d.type === 'part') return null; // 단시간 월급은 시간이 제각각이라 비교하지 않는다
    return {n: m.h * 209, u: '월급(주 40시간·209시간 기준)'};
  }
  function wageWarn(d) {
    var amt = Number(String(d.pay || '').replace(/[^\d]/g, '')); if (!amt) return '';
    var y0 = parseInt(String(d.start || '').slice(0, 4), 10) || new Date().getFullYear();
    var y1 = d.end ? (parseInt(String(d.end).slice(0, 4), 10) || y0) : y0 + 1; // 종료일이 없으면 다음 해 근무도 있다고 본다
    var out = [];
    for (var y = y0; y <= Math.min(y1, y0 + 1); y++) {
      var m = minFor(y); if (!m) continue; var w = wageNeed(d, m); if (!w || amt >= w.n) continue;
      out.push((y > y0 ? y + '년 1월 1일 근무분부터는 ' : y + '년 ') + '최저임금 기준 ' + w.u + ' ' + w.n.toLocaleString('ko-KR') + '원보다 낮습니다' + (m.exact ? '' : ' (' + m.y + '년 고시 금액으로 비교)') + '.');
    }
    return out.length ? out.join(' ') + ' 금액을 확인하세요. 식대 등 수당 포함 여부에 따라 달라질 수 있습니다.' : '';
  }

  // ---------- 계약서 본문 ----------
  function defaults() {
    var co = lsGet(CO, {}), pre = lsGet('dgb-lc-pre', null);
    if (pre && Date.now() - (pre.at || 0) < 864e5) { try { localStorage.removeItem('dgb-lc-pre'); } catch (e) {} } else pre = null; // 장부 현장에서 열면 근무장소를 채운다
    return {type: 'reg', coName: co.coName || '', coCeo: co.coCeo || '', coBrn: co.coBrn || '', coAddr: co.coAddr || '', coTel: co.coTel || '', wName: '', wTel: '', wBirth: '', wAddr: '',
      start: today(), end: '', place: (pre && pre.place) || co.place || '', job: '', tStart: '09:00', tEnd: '18:00', brk: '12:00~13:00 (60분)', days: '월~금 (주 5일)', hol: '일요일', partHours: '',
      payType: '월급', pay: '', bonus: '없음', allow: '', payDay: '매월 10일', payWay: '근로자 명의 예금통장에 입금', ins: {emp: 1, acc: 1, pen: 1, hea: 1}, etc: '', cdate: today()};
  }
  function docHtml(d, s) {
    s = s || {}; var T = TYPES[d.type] || TYPES.reg, fixed = d.type !== 'reg';
    var i = 0; function art(t, body) { i++; return '<div class="a"><b>' + i + '. ' + t + '</b>' + body + '</div>'; }
    var ins = [['emp', '고용보험'], ['acc', '산재보험'], ['pen', '국민연금'], ['hea', '건강보험']].map(function (x) { return (d.ins && d.ins[x[0]] ? '☑ ' : '☐ ') + x[1]; }).join('&nbsp;&nbsp; ');
    var sig = function (img, alt) { return img ? '<img class="sg" src="' + esc(img) + '" alt="' + alt + '">' : '<span class="sgp">(서명)</span>'; };
    // 2026-11-27: 사업주 도장(인감)을 올리면 서명 옆에 겹쳐 찍는다. 서명이 없고 도장만 있어도 된다.
    var esig = function () { var st = s.st && /^data:image\/png;base64,/.test(s.st) ? '<img class="sg st" src="' + esc(s.st) + '" alt="사업주 도장">' : ''; return (s.es || !st ? sig(s.es, '사업주 서명') : '') + st; };
    return '<article class="lc-paper" aria-label="근로계약서">'
      + '<h2>표준근로계약서<small>(' + T[1] + ')</small></h2>'
      + '<p class="in"><u>' + (esc(d.coName) || '&nbsp;'.repeat(16)) + '</u>(이하 "사업주"라 함)과(와) <u>' + (esc(d.wName) || '&nbsp;'.repeat(12)) + '</u>(이하 "근로자"라 함)은 다음과 같이 근로계약을 체결한다.</p>'
      + art('근로계약기간', '<p>' + dot(d.start) + ' 부터 ' + (fixed ? dot(d.end) + ' 까지' : '근로를 시작함') + '</p>')
      + art('근무장소', '<p>' + esc(d.place) + '</p>')
      + art('업무의 내용', '<p>' + esc(d.job) + '</p>')
      + art('소정근로시간', '<p>' + esc(d.tStart) + ' 부터 ' + esc(d.tEnd) + ' 까지 (휴게시간: ' + esc(d.brk) + ')</p>' + (d.type === 'part' && d.partHours ? '<p>근로일별 근로시간: ' + esc(d.partHours) + '</p>' : ''))
      + art('근무일·휴일', '<p>매주 ' + esc(d.days) + ' 근무, 주휴일 매주 ' + esc(d.hol) + '</p>')
      + art('임금', '<p>' + esc(d.payType) + ': <b>' + (won(d.pay) || '&nbsp;'.repeat(10)) + '원</b></p><p>상여금: ' + esc(d.bonus || '없음') + '</p><p>기타 급여(제수당 등): ' + esc(d.allow || '없음') + '</p><p>임금지급일: ' + esc(d.payDay) + ' (휴일의 경우 전일 지급)</p><p>지급방법: ' + esc(d.payWay) + '</p>')
      + art('연차유급휴가', '<p>연차유급휴가는 근로기준법에서 정하는 바에 따라 부여함' + (d.type === 'part' ? ' (통상근로자의 근로시간에 비례하여 부여)' : '') + '</p>')
      + art('사회보험 적용여부', '<p>' + ins + '</p>')
      + art('근로계약서 교부', '<p>사업주는 근로계약을 체결함과 동시에 본 계약서를 사본하여 근로자의 교부요구와 관계없이 근로자에게 교부함 (근로기준법 제17조 이행)</p>')
      + art('근로계약, 취업규칙 등의 성실한 이행의무', '<p>사업주와 근로자는 각자가 근로계약, 취업규칙, 단체협약을 지키고 성실하게 이행하여야 함</p>')
      + art('기타', (d.etc ? '<p>' + esc(d.etc) + '</p>' : '') + '<p>이 계약에 정함이 없는 사항은 근로기준법령에 의함</p>')
      + '<p class="dt">' + dot(d.cdate) + '</p>'
      + '<table class="sgt"><tr><th rowspan="3">(사업주)</th><td>사업체명: ' + esc(d.coName) + (d.coBrn ? ' (사업자번호 ' + esc(d.coBrn) + ')' : '') + '</td><td>전화: ' + esc(d.coTel) + '</td></tr><tr><td colspan="2">주소: ' + esc(d.coAddr) + '</td></tr><tr><td colspan="2">대표자: ' + esc(d.coCeo) + ' ' + esig() + '</td></tr>'
      + '<tr><th rowspan="3">(근로자)</th><td colspan="2">주소: ' + esc(d.wAddr) + '</td></tr><tr><td>연락처: ' + esc(d.wTel) + '</td><td>생년월일: ' + esc(d.wBirth) + '</td></tr><tr><td colspan="2">성명: ' + esc(s.wn || d.wName) + ' ' + sig(s.ws, '근로자 서명') + '</td></tr></table>'
      + (s.foot ? '<p class="ft">' + s.foot + '</p>' : '')
      + '</article>';
  }

  // ---------- 서명 칸 ----------
  function pad(box) {
    var c = document.createElement('canvas'); c.width = 900; c.height = 300; c.className = 'lc-pad'; c.setAttribute('aria-label', '여기에 손가락이나 마우스로 서명하세요'); box.innerHTML = ''; box.appendChild(c);
    var x = c.getContext('2d'), down = false, last = null, ink = false;
    x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#111';
    function pt(e) { var r = c.getBoundingClientRect(); return {x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height}; }
    c.addEventListener('pointerdown', function (e) { down = true; last = pt(e); try { c.setPointerCapture(e.pointerId); } catch (x2) {} e.preventDefault(); });
    c.addEventListener('pointermove', function (e) { if (!down) return; var p = pt(e); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); last = p; ink = true; e.preventDefault(); });
    var cb = null; // 2026-11-27: 한 획을 끝낼 때마다 미리보기를 바로 고친다
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { c.addEventListener(t, function () { var was = down; down = false; if (was && ink && cb) cb(); }); });
    return {clear: function () { x.clearRect(0, 0, c.width, c.height); ink = false; if (cb) cb(); }, has: function () { return ink; }, png: function () { return c.toDataURL('image/png'); }, on: function (f) { cb = f; }};
  }

  // ---------- 작성 화면 ----------
  var D = defaults(), P1 = null, STAMP = lsGet('dgb-lc-stamp', '') || '';
  if (!/^data:image\/png;base64,/.test(STAMP)) STAMP = '';
  function cur() { return {es: P1 && P1.has() ? P1.png() : '', st: STAMP}; }
  function f(name, label, attrs, cls) { return '<label class="' + (cls || '') + '"><span>' + label + '</span><input name="' + name + '" value="' + esc(D[name]) + '" ' + (attrs || '') + '></label>'; }
  function vForm() {
    var sent = lsGet(SENT, []);
    root.innerHTML = '<div class="lc-grid"><form id="lc-f" class="lc-f" autocomplete="off" novalidate>'
      + '<fieldset><legend>계약 종류</legend><div class="lc-seg" role="radiogroup">' + Object.keys(TYPES).map(function (k) { return '<label><input type="radio" name="type" value="' + k + '"' + (D.type === k ? ' checked' : '') + '><span>' + TYPES[k][0] + '</span></label>'; }).join('') + '</div></fieldset>'
      + '<fieldset><legend>사업주 <small>이 브라우저에 기억</small></legend><div class="lc-c2">' + f('coName', '사업체명 *', 'maxlength="60" required') + f('coCeo', '대표자 *', 'maxlength="30" required') + f('coBrn', '사업자등록번호', 'maxlength="12" inputmode="numeric"') + f('coTel', '전화', 'maxlength="20" inputmode="tel"') + f('coAddr', '주소', 'maxlength="120"', 'w') + '</div></fieldset>'
      + '<fieldset><legend>근로자 <small>주민등록번호는 받지 않습니다</small></legend><div class="lc-c2">' + f('wName', '성명 *', 'maxlength="30" required') + f('wTel', '연락처', 'maxlength="20" inputmode="tel"') + f('wBirth', '생년월일 (선택)', 'maxlength="10" placeholder="예: 1985.03.02"') + f('wAddr', '주소 (선택)', 'maxlength="120"') + '</div></fieldset>'
      + '<fieldset><legend>근무</legend><div class="lc-c2">' + f('start', '시작일 *', 'type="date" required') + f('end', '종료일', 'type="date"', 'lc-end') + f('place', '근무장소 *', 'maxlength="80" required placeholder="예: OO아파트 신축현장"') + f('job', '업무 내용 *', 'maxlength="80" required placeholder="예: 내장 목공"')
      + f('tStart', '시작 시각', 'type="time"') + f('tEnd', '끝 시각', 'type="time"') + f('brk', '휴게시간', 'maxlength="40"') + f('days', '근무일', 'maxlength="40"') + f('hol', '주휴일', 'maxlength="20"') + f('partHours', '근로일별 근로시간 (단시간)', 'maxlength="80" placeholder="예: 월·수·금 4시간, 토 6시간"', 'lc-part') + '</div></fieldset>'
      + '<fieldset><legend>임금</legend><div class="lc-c2"><label><span>형태</span><select name="payType">' + ['월급', '일급', '시급'].map(function (o) { return '<option' + (D.payType === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>' + f('pay', '금액 (원) *', 'inputmode="numeric" maxlength="15" required') + f('bonus', '상여금', 'maxlength="40"') + f('allow', '기타 수당', 'maxlength="80" placeholder="예: 식대 월 20만원"') + f('payDay', '지급일', 'maxlength="30"') + f('payWay', '지급방법', 'maxlength="40"') + '</div><p id="lc-wage" class="lc-msg bad" hidden role="status" aria-live="polite"></p>'
      + '<div class="lc-ins">' + [['emp', '고용보험'], ['acc', '산재보험'], ['pen', '국민연금'], ['hea', '건강보험']].map(function (x) { return '<label><input type="checkbox" name="ins_' + x[0] + '"' + (D.ins[x[0]] ? ' checked' : '') + '>' + x[1] + '</label>'; }).join('') + '</div></fieldset>'
      + '<fieldset><legend>기타</legend><div class="lc-c2">' + f('etc', '기타 약정 (선택)', 'maxlength="200"', 'w') + f('cdate', '계약일', 'type="date"') + '</div></fieldset>'
      + '<fieldset><legend>사업주 서명·도장 <small>링크를 보낼 때 둘 중 하나 필요 · 쓰는 즉시 미리보기에 보임</small></legend><div id="lc-p1"></div><div class="lc-acts" style="margin:0"><button type="button" class="lc-btn sm" data-a="p1-clear">서명 다시 쓰기</button><label class="lc-btn sm" style="flex-direction:row;font-size:13px;color:#172033">도장 이미지 올리기<input id="lc-stamp" type="file" accept="image/*" hidden></label><button type="button" class="lc-btn sm" data-a="st-clear"' + (STAMP ? '' : ' hidden') + '>도장 빼기</button></div><p class="lc-note">흰 배경 도장 사진도 됩니다. 흰 배경은 자동으로 투명하게 바꾸고 이 브라우저에만 저장합니다. <a href="/dojang/">도장 만들기</a> · <a href="/stamp-transparent/">도장 배경 지우기</a></p></fieldset>'
      + '<p id="lc-msg" class="lc-msg" hidden role="status" aria-live="polite"></p>'
      + '<div class="lc-acts"><button type="button" class="lc-btn pri" data-a="link">근로자에게 서명 링크 보내기</button><button type="button" class="lc-btn" data-a="print">인쇄·PDF (종이에 서명)</button></div>'
      + '<div id="lc-out"></div>'
      + (sent.length ? '<section class="lc-sent"><h3>보낸 계약서 <small>이 브라우저에서 보낸 것 · 서버 보관 30일 · <a href="/ledger/#hr">장부 인사·현장에서 직원 명부로 관리</a></small></h3><ul>' + sent.map(function (x) { return '<li><a href="#m=' + esc(x.id + '.' + x.k + '.' + x.a) + '"><b>' + esc(x.n) + '</b> <span>' + esc(TYPES[x.t] ? TYPES[x.t][0] : '') + ' · ' + esc(x.d) + '</span></a></li>'; }).join('') + '</ul></section>' : '')
      + '</form><div class="lc-pv"><div class="lc-pvh">미리보기</div><div id="lc-print">' + docHtml(D, {st: STAMP}) + '</div></div></div>';
    P1 = pad($('#lc-p1')); P1.on(sync); sync();
  }
  function read() {
    var fm = $('#lc-f'), o = {}; if (!fm) return D;
    Object.keys(D).forEach(function (k) { if (k === 'ins') return; var el = fm.elements[k]; if (!el) return; if (el.length && el[0] && el[0].type === 'radio') { o[k] = (fm.querySelector('input[name="' + k + '"]:checked') || {}).value || D[k]; } else o[k] = String(el.value || '').trim(); });
    o.ins = {}; ['emp', 'acc', 'pen', 'hea'].forEach(function (k) { o.ins[k] = fm.elements['ins_' + k].checked ? 1 : 0; });
    return o;
  }
  function sync() {
    D = read(); $('#lc-print').innerHTML = docHtml(D, cur());
    root.classList.toggle('t-reg', D.type === 'reg'); root.classList.toggle('t-part', D.type === 'part');
    if (D.type === 'day' && D.payType === '월급') { $('#lc-f').elements.payType.value = '일급'; D.payType = '일급'; }
    var ww = $('#lc-wage'); if (ww) { var wt = wageWarn(D); ww.textContent = wt; ww.hidden = !wt; }
    lsSet(CO, {coName: D.coName, coCeo: D.coCeo, coBrn: D.coBrn, coAddr: D.coAddr, coTel: D.coTel, place: D.place});
  }
  function check(forLink) {
    D = read();
    var all = JSON.stringify(D); if (RRN.test(all)) return '주민등록번호처럼 보이는 숫자가 있습니다. 이 서식에는 주민등록번호를 넣지 않습니다. 지워 주세요.';
    var need = [['coName', '사업체명'], ['coCeo', '대표자'], ['wName', '근로자 성명'], ['start', '시작일'], ['place', '근무장소'], ['job', '업무 내용'], ['pay', '임금 금액']].filter(function (x) { return !D[x[0]]; });
    if (forLink && need.length) return need.map(function (x) { return x[1]; }).join(', ') + '을(를) 채워 주세요.';
    if (D.type !== 'reg' && forLink && !D.end) return '계약직·일용직·단시간은 종료일을 적어 주세요.';
    if (D.end && D.start && D.end < D.start) return '종료일이 시작일보다 빠릅니다.';
    if (forLink && !P1.has() && !STAMP) return '아래 "사업주 서명·도장" 칸에 서명하거나 도장 이미지를 올려 주세요.';
    return '';
  }
  function makeLink() {
    var e = check(true); if (e) { msg(e, true); return; }
    if (!(window.crypto && crypto.subtle)) { msg('이 브라우저는 암호화를 지원하지 않아 링크를 만들 수 없습니다. 최신 크롬·사파리를 쓰세요.', true); return; }
    var b = $('[data-a="link"]'); b.disabled = true; msg('링크를 만드는 중…');
    var key = b64u(rnd(32)), body = {v: 1, d: D, es: P1.has() ? P1.png() : '', st: STAMP, at: new Date().toISOString()};
    seal(key, body).then(function (c) { return api('/api/esign/new', c); }).then(function (r) {
      b.disabled = false;
      if (r.state !== 'OK') { msg(r.state === 'TOO_MANY' ? '오늘 만들 수 있는 링크 수(30건)를 넘었습니다. 내일 다시 해 주세요.' : '링크를 만들지 못했습니다. 잠시 뒤 다시 해 주세요. (' + (r.state || r._status) + ')', true); return; }
      var wl = location.origin + '/labor-contract/#s=' + r.id + '.' + key, ml = '#m=' + r.id + '.' + key + '.' + r.admin;
      var sent = lsGet(SENT, []); sent.unshift({id: r.id, k: key, a: r.admin, n: D.wName, t: D.type, d: today()}); lsSet(SENT, sent.slice(0, 50));
      msg('');
      $('#lc-out').innerHTML = shareBox(wl, D.wName) + '<p><a class="lc-btn" href="' + esc(ml) + '">서명 상태 보기</a></p>';
    }).catch(function () { b.disabled = false; msg('링크를 만들지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }
  function shareBox(wl, name) {
    var txt = (name ? name + '님, ' : '') + '근로계약서를 확인하고 서명해 주세요.\n' + wl;
    return '<div class="lc-share"><b>근로자에게 보낼 링크</b><input readonly value="' + esc(wl) + '" aria-label="서명 링크" onclick="this.select()">'
      + '<div class="lc-acts"><button type="button" class="lc-btn pri" data-a="copy" data-v="' + esc(txt) + '">링크 복사</button><a class="lc-btn" href="sms:?&body=' + encodeURIComponent(txt) + '">문자로 보내기</a>' + (navigator.share ? '<button type="button" class="lc-btn" data-a="share" data-v="' + esc(txt) + '">카톡 등 공유</button>' : '') + '</div>'
      + '<p class="lc-note">링크를 가진 사람만 계약서를 열 수 있습니다. 계약서 내용은 암호화되어 저장되고 열쇠는 링크에만 있어 도구박스도 읽을 수 없습니다. <b>30일 뒤 자동 삭제</b>되니, 서명이 끝나면 PDF로 저장해 3년간 보관하세요.</p><p class="lc-note">이 서명은 링크로 남기는 <b>간이 동의 기록</b>이며 공인인증서·본인확인을 거친 전자서명이 아닙니다. 링크를 가진 사람은 누구나 서명할 수 있으니 근로자 본인에게만 보내고, 서명본은 서로 따로 보관하세요.</p></div>';
  }

  // ---------- 링크로 연 화면 (근로자 서명 / 사업주 상태) ----------
  function parse() { var m = location.hash.match(/^#([sm])=([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})(?:\.([A-Za-z0-9_-]{32}))?$/); return m ? {mode: m[1], id: m[2], key: m[3], admin: m[4] || ''} : null; }
  function vLoad(L) {
    root.innerHTML = '<p class="lc-msg">계약서를 불러오는 중…</p>';
    api('/api/esign/doc?id=' + L.id).then(function (r) {
      if (r.state === 'NOT_FOUND') { root.innerHTML = '<div class="lc-empty"><b>계약서를 찾을 수 없습니다</b><p>링크가 만료(30일)되었거나 사업주가 지웠습니다. 사업주에게 새 링크를 받아 주세요.</p></div>'; return; }
      if (r.state !== 'OK') { root.innerHTML = '<div class="lc-empty"><b>잠시 불러오지 못했습니다</b><p>잠시 뒤 새로고침해 주세요.</p></div>'; return; }
      return open(L.key, r.ct, r.iv).then(function (doc) {
        var plain = JSON.stringify(doc.d);
        return sha(plain).then(function (h) {
          if (!r.signed) return L.mode === 's' ? vSign(L, doc, h) : vWait(L, doc);
          return open(L.key, r.sct, r.siv).then(function (sg) { vDone(L, doc, sg, r.sat, h); });
        });
      }).catch(function () { root.innerHTML = '<div class="lc-empty"><b>링크가 잘렸거나 맞지 않습니다</b><p>문자·카톡으로 받은 링크 전체(# 뒤까지)를 그대로 열어 주세요.</p></div>'; });
    }).catch(function () { root.innerHTML = '<div class="lc-empty"><b>인터넷 연결을 확인하세요</b></div>'; });
  }
  function vSign(L, doc, h) {
    root.innerHTML = '<div class="lc-one"><p class="lc-lead"><b>' + esc(doc.d.coName) + '</b>에서 보낸 근로계약서입니다. 내용을 끝까지 확인한 뒤 맨 아래에서 서명하세요.</p>'
      + '<div id="lc-print">' + docHtml(doc.d, {es: doc.es, st: doc.st}) + '</div>'
      + '<p class="lc-note">이 서명은 간이 동의 기록입니다(공인인증서·본인확인 전자서명 아님). 서명한 뒤 계약서를 PDF로 저장해 두세요.</p><form id="lc-sf" class="lc-f lc-sign" novalidate><fieldset><legend>근로자 서명</legend>'
      + '<label><span>성명 *</span><input name="wn" maxlength="30" autocomplete="name" value=""></label>'
      + '<label class="lc-agree"><input type="checkbox" name="ok"> 위 근로조건을 확인했고 이 계약에 동의합니다.</label>'
      + '<div id="lc-p2"></div><button type="button" class="lc-btn sm" data-a="p2-clear">다시 쓰기</button></fieldset>'
      + '<p id="lc-msg" class="lc-msg" hidden role="status" aria-live="polite"></p><div class="lc-acts"><button type="submit" class="lc-btn pri">서명하고 제출</button></div>'
      + '<p class="lc-note">제출하면 바꿀 수 없습니다. 제출 뒤 이 화면에서 계약서 PDF를 저장해 보관하세요(근로계약서 교부).</p></form></div>';
    var P2 = pad($('#lc-p2'));
    $('[data-a="p2-clear"]').onclick = function () { P2.clear(); };
    $('#lc-sf').onsubmit = function (e) {
      e.preventDefault(); var fm = this, wn = fm.wn.value.trim();
      if (!wn) return msg('성명을 적어 주세요.', true);
      if (doc.d.wName && nm(wn) !== nm(doc.d.wName)) return msg('계약서의 근로자 이름(' + doc.d.wName + ')과 다릅니다. 본인이 맞는지 확인하세요.', true);
      if (!fm.ok.checked) return msg('동의 칸에 체크해 주세요.', true);
      if (!P2.has()) return msg('서명 칸에 서명해 주세요.', true);
      var btn = fm.querySelector('button[type=submit]'); btn.disabled = true; msg('제출하는 중…');
      seal(L.key, {wn: wn, ws: P2.png(), at: new Date().toISOString(), h: h}).then(function (c) { return api('/api/esign/sign', {id: L.id, sct: c.ct, siv: c.iv}); }).then(function (r) {
        if (r.state === 'OK' || r.state === 'ALREADY_SIGNED') { vLoad(L); return; }
        btn.disabled = false; msg('제출하지 못했습니다. 잠시 뒤 다시 해 주세요. (' + (r.state || r._status) + ')', true);
      }).catch(function () { btn.disabled = false; msg('제출하지 못했습니다. 인터넷 연결을 확인하세요.', true); });
    };
  }
  function nm(v) { v = String(v || ''); try { v = v.normalize('NFC'); } catch (e) {} return v.replace(/\s/g, '').toLowerCase(); }
  function kst(sec) { var d = new Date((sec + 9 * 3600) * 1000); return d.toISOString().slice(0, 16).replace('T', ' ').replace(/-/g, '.'); }
  function vWait(L, doc) {
    root.innerHTML = '<div class="lc-one"><div class="lc-state wait"><b>아직 서명 전입니다</b><p>' + esc(doc.d.wName) + '님에게 아래 링크를 보내 주세요.</p></div>'
      + shareBox(location.origin + '/labor-contract/#s=' + L.id + '.' + L.key, doc.d.wName)
      + '<div class="lc-acts"><button type="button" class="lc-btn" data-a="reload">다시 확인</button><a class="lc-btn" href="#">새 계약서</a>' + (L.admin ? '<button type="button" class="lc-btn danger" data-a="del">서버에서 지우기</button>' : '') + '</div>'
      + '<div id="lc-print">' + docHtml(doc.d, {es: doc.es, st: doc.st}) + '</div></div>';
  }
  function vDone(L, doc, sg, sat, h) {
    var ok = sg.h === h;
    var foot = '전자서명: 근로자 ' + esc(sg.wn) + ' · 서명 시각 ' + kst(sat) + ' (도구박스 서버 기록, 한국시간) · 문서 확인값 ' + esc(h.slice(0, 16)) + (ok ? ' (서명 당시 내용과 일치)' : ' (불일치 — 사업주에게 문의)');
    root.innerHTML = '<div class="lc-one"><div class="lc-state ' + (ok ? 'done' : 'bad') + '"><b>' + (ok ? '서명이 끝났습니다' : '확인이 필요합니다') + '</b><p>' + (L.mode === 's' ? '아래 [PDF로 저장]을 눌러 계약서를 보관하세요. 이 링크는 30일 뒤 지워집니다.' : '[PDF로 저장]으로 계약서를 받아 3년간 보관하세요. 근로자에게도 PDF가 교부되었는지 확인하세요.') + '</p></div>'
      + '<div class="lc-acts"><button type="button" class="lc-btn pri" data-a="print">PDF로 저장 (인쇄)</button>' + (L.mode === 'm' ? '<a class="lc-btn" href="#">새 계약서</a>' + (L.admin ? '<button type="button" class="lc-btn danger" data-a="del">서버에서 지우기</button>' : '') : '') + '</div>'
      + '<div id="lc-print">' + docHtml(doc.d, {es: doc.es, st: doc.st, ws: sg.ws, wn: sg.wn, foot: foot}) + '</div></div>';
  }

  // ---------- 이벤트 ----------
  root.addEventListener('input', function (e) { if (e.target.form && e.target.form.id === 'lc-f') sync(); });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'lc-stamp') { loadStamp(e.target.files && e.target.files[0]); e.target.value = ''; return; }
    if (e.target.form && e.target.form.id === 'lc-f') sync();
  });
  // 도장 이미지: 최대 240px로 줄이고 흰 배경을 투명하게 (링크 암호문 크기를 작게 유지)
  function loadStamp(file) {
    if (!file) return; if (!/^image\//.test(file.type)) { msg('이미지 파일(PNG·JPG)을 골라 주세요.', true); return; }
    if (file.size > 10 * 1024 * 1024) { msg('도장 이미지는 10MB 이하로 올려 주세요.', true); return; }
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, 240 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url);
      try { var px = x.getImageData(0, 0, w, h), a = px.data; for (var i = 0; i < a.length; i += 4) { if (a[i] > 235 && a[i + 1] > 235 && a[i + 2] > 235) a[i + 3] = 0; } x.putImageData(px, 0, 0); } catch (e2) {}
      STAMP = c.toDataURL('image/png'); lsSet('dgb-lc-stamp', STAMP); var cb = $('[data-a="st-clear"]'); if (cb) cb.hidden = false; msg(''); sync();
    };
    im.onerror = function () { URL.revokeObjectURL(url); msg('이미지를 읽지 못했습니다. 다른 파일을 골라 주세요.', true); };
    im.src = url;
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'p1-clear') P1.clear();
    else if (a === 'st-clear') { STAMP = ''; lsSet('dgb-lc-stamp', ''); b.hidden = true; sync(); }
    else if (a === 'link') makeLink();
    else if (a === 'print') { var er = $('#lc-f') ? check(false) : ''; if (er) { msg(er, true); return; } window.print(); }
    else if (a === 'copy') { var v = b.getAttribute('data-v'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { b.textContent = '복사했습니다'; setTimeout(function () { b.textContent = '링크 복사'; }, 1800); }, function () { var i = root.querySelector('.lc-share input'); if (i) { i.focus(); i.select(); } }); }
    else if (a === 'share') { navigator.share({text: b.getAttribute('data-v')}).catch(function () {}); }
    else if (a === 'reload') { var L1 = parse(); if (L1) vLoad(L1); }
    else if (a === 'del') {
      var L2 = parse(); if (!L2 || !L2.admin) return;
      if (!window.confirm('서버에 있는 이 계약서(암호문)와 서명을 지웁니다. 근로자 링크도 더 이상 열리지 않습니다. 저장한 PDF는 그대로입니다. 지울까요?')) return;
      api('/api/esign/del', {id: L2.id, admin: L2.admin}).then(function (r) { if (r.state !== 'OK') { window.alert('지우지 못했습니다. 잠시 뒤 다시 해 주세요.'); return; } lsSet(SENT, lsGet(SENT, []).filter(function (x) { return x.id !== L2.id; })); location.hash = ''; });
    }
  });
  function route() { var L = parse(); document.body.classList.toggle('lc-linked', !!L); if (L) vLoad(L); else vForm(); }
  window.addEventListener('hashchange', route);
  route();
})();
