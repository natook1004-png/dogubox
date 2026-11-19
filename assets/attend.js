/* 현장 출퇴근 → 출력일보 (2026-11-18)
 * 관리자: 현장 만들기(현장명·업체·기준 시각·공지) → 근로자 링크 공유 → 날짜별 출력일보(출근·퇴근·근무시간·공수·특이사항·사진), 월별 공수표, 인쇄·CSV
 * 근로자: 링크 열기 → 공지 확인 → 이름 → [출근]/[퇴근] (사진 선택) · 특이사항
 * 모든 내용은 브라우저에서 AES-GCM 암호화, 열쇠는 링크 # 뒤에만. 기록 시각은 서버 시계. 위치(GPS)는 받지 않음.
 */
(function () {
  'use strict';
  var root = document.getElementById('at'); if (!root) return;
  var SITES = 'dgb-att-sites', ME = 'dgb-att-me', MINE = 'dgb-att-mine';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function kdate(sec) { return new Date((sec + 9 * 3600) * 1000).toISOString().slice(0, 10); }
  function ktime(sec) { return new Date((sec + 9 * 3600) * 1000).toISOString().slice(11, 16); }
  function todayK() { return kdate(Math.floor(Date.now() / 1000)); }
  function dayStart(d) { return Math.floor(Date.parse(d + 'T00:00:00+09:00') / 1000); }
  function msg(t, bad) { var m = $('#at-msg'); if (!m) return; m.textContent = t || ''; m.className = 'at-msg' + (bad ? ' bad' : ''); m.hidden = !t; }
  // ---------- 암호화 ----------
  function b64u(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function keyOf(raw) { return crypto.subtle.importKey('raw', unb64u(raw), {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); }
  function seal(raw, o) { var iv = rnd(12); return keyOf(raw).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, new TextEncoder().encode(JSON.stringify(o))); }).then(function (c) { return {ct: b64u(new Uint8Array(c)), iv: b64u(iv)}; }); }
  function open(raw, ct, iv) { return keyOf(raw).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64u(iv)}, k, unb64u(ct)); }).then(function (p) { return JSON.parse(new TextDecoder().decode(p)); }); }
  function api(path, body) { return fetch(path, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body), credentials: 'same-origin'} : {cache: 'no-store', credentials: 'same-origin'}).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); }); }
  function parse() { var m = location.hash.match(/^#([wm])=([\w-]{22})\.([\w-]{43})(?:\.([\w-]{32}))?$/); return m ? {mode: m[1], id: m[2], key: m[3], admin: m[4] || ''} : null; }
  function wlink(L) { return location.origin + '/attend/#w=' + L.id + '.' + L.key; }
  function shrink(file, max) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.72)); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u;
    });
  }

  // ---------- 관리자: 현장 만들기 ----------
  var attPre = (function () { var p = lsGet('dgb-att-pre', null); if (p && Date.now() - (p.at || 0) < 864e5) { try { localStorage.removeItem('dgb-att-pre'); } catch (e) {} return p; } return {}; })(); // 장부 현장에서 열면 현장명을 채운다
  function vHome() {
    var list = lsGet(SITES, []);
    root.innerHTML = '<div class="at-two"><form id="at-new" class="at-card" novalidate><h2>현장 만들기</h2>'
      + '<label><span>현장명 *</span><input name="site" maxlength="60" placeholder="예: OO아파트 101동 내장" value="' + esc(attPre.site || '') + '"></label>'
      + '<label><span>업체명 *</span><input name="co" maxlength="60" value="' + esc((lsGet(ME + '-co', {})).co || '') + '"></label>'
      + '<div class="at-c2"><label><span>출근 기준</span><input name="tin" type="time" value="07:00"></label><label><span>퇴근 기준</span><input name="tout" type="time" value="17:00"></label>'
      + '<label><span>휴게 (분)</span><input name="brk" inputmode="numeric" value="60" maxlength="3"></label><label><span>1공수 시간</span><input name="unit" inputmode="decimal" value="8" maxlength="4"></label></div>'
      + '<label class="at-chk"><input type="checkbox" name="photo"> 출근할 때 사진 필수</label>'
      + '<label><span>관리자 전달사항 (근로자 화면 맨 위에 표시)</span><textarea name="notice" maxlength="500" rows="3" placeholder="예: 내일 07시 안전교육, 안전모 필수"></textarea></label>'
      + '<p class="at-note">위치(GPS) 확인은 위치정보법 신고 확인 뒤에 켭니다. 지금은 서버 시각 + 사진으로 확인합니다.</p>'
      + '<p id="at-msg" class="at-msg" hidden role="status" aria-live="polite"></p><button type="submit" class="at-btn pri">현장 링크 만들기</button></form>'
      + '<section class="at-card"><h2>내 현장</h2><p class="at-note"><a href="/ledger/#hr">장부 ERP의 인사·현장</a>에서도 열 수 있습니다.</p>' + (list.length ? '<ul class="at-list">' + list.map(function (x) { return '<li><a href="#m=' + esc(x.id + '.' + x.k + '.' + x.a) + '"><b>' + esc(x.n) + '</b><span>' + esc(x.d) + ' 만듦</span></a></li>'; }).join('') + '</ul>' : '<p class="at-note">아직 만든 현장이 없습니다. 왼쪽에서 만들면 여기에 쌓입니다(이 브라우저).</p>') + '</section></div>';
    $('#at-new').onsubmit = function (e) {
      e.preventDefault(); var f = this, v = {site: f.site.value.trim(), co: f.co.value.trim(), tin: f.tin.value, tout: f.tout.value, brk: Math.max(0, +f.brk.value || 0), unit: Math.max(1, +f.unit.value || 8), photo: f.photo.checked, notice: f.notice.value.trim(), nat: Date.now()};
      if (!v.site || !v.co) return msg('현장명과 업체명을 적어 주세요.', true);
      if (!(window.crypto && crypto.subtle)) return msg('이 브라우저는 암호화를 지원하지 않습니다.', true);
      lsSet(ME + '-co', {co: v.co});
      var key = b64u(rnd(32)), btn = f.querySelector('button[type=submit]'); btn.disabled = true; msg('만드는 중…');
      seal(key, v).then(function (c) { return api('/api/att/site', c); }).then(function (r) {
        btn.disabled = false;
        if (r.state !== 'OK') return msg(r.state === 'TOO_MANY' ? '오늘 만들 수 있는 현장 수를 넘었습니다.' : '만들지 못했습니다. 잠시 뒤 다시 해 주세요.', true);
        var s = lsGet(SITES, []); s.unshift({id: r.id, k: key, a: r.admin, n: v.site, d: todayK()}); lsSet(SITES, s.slice(0, 30));
        location.hash = 'm=' + r.id + '.' + key + '.' + r.admin;
      }).catch(function () { btn.disabled = false; msg('만들지 못했습니다. 인터넷 연결을 확인하세요.', true); });
    };
  }

  // ---------- 관리자: 현장 화면 (출력일보) ----------
  var CUR = null;
  function vManage(L) {
    root.innerHTML = '<p class="at-msg">불러오는 중…</p>';
    api('/api/att/site?id=' + L.id).then(function (r) {
      if (r.state !== 'OK') { root.innerHTML = '<div class="at-empty"><b>현장을 찾을 수 없습니다</b><p>180일이 지났거나 지운 현장입니다.</p><a class="at-btn" href="#">처음으로</a></div>'; return; }
      return open(L.key, r.ct, r.iv).then(function (cfg) { CUR = {L: L, cfg: cfg, rows: [], exp: r.exp, day: todayK()}; drawManage(); loadRows(); });
    }).catch(function () { root.innerHTML = '<div class="at-empty"><b>링크가 잘렸거나 맞지 않습니다</b></div>'; });
  }
  function drawManage() {
    var c = CUR.cfg, wl = wlink(CUR.L), txt = c.site + ' 출퇴근 링크입니다. 출근·퇴근 때 눌러 주세요.\n' + wl;
    root.innerHTML = '<div class="at-head"><div><h2>' + esc(c.site) + '</h2><p class="at-note">' + esc(c.co) + ' · 기준 ' + esc(c.tin) + '~' + esc(c.tout) + ' · 휴게 ' + c.brk + '분 · 1공수 ' + c.unit + '시간 · ' + kdate(CUR.exp) + '까지 보관</p></div><a class="at-btn" href="#">내 현장 목록</a></div>'
      + '<details class="at-card at-share"><summary><b>근로자에게 보낼 링크</b></summary><input readonly value="' + esc(wl) + '" onclick="this.select()" aria-label="근로자 링크"><div class="at-acts"><button type="button" class="at-btn pri" data-a="copy" data-v="' + esc(txt) + '">링크 복사</button><a class="at-btn" href="sms:?&body=' + encodeURIComponent(txt) + '">문자로</a>' + (navigator.share ? '<button type="button" class="at-btn" data-a="share" data-v="' + esc(txt) + '">카톡 등 공유</button>' : '') + '</div><p class="at-note">링크를 가진 사람은 출퇴근을 남길 수 있습니다. 기록 목록은 이 관리자 화면에서만 볼 수 있습니다.</p></details>'
      + '<details class="at-card"><summary><b>관리자 전달사항</b> ' + (c.notice ? '<span class="at-note">' + esc(c.notice.slice(0, 40)) + (c.notice.length > 40 ? '…' : '') + '</span>' : '<span class="at-note">없음</span>') + '</summary><textarea id="at-notice" maxlength="500" rows="3">' + esc(c.notice || '') + '</textarea><div class="at-acts"><button type="button" class="at-btn pri" data-a="notice">저장 (근로자 화면에 바로 표시)</button></div></details>'
      + '<div class="at-bar"><label>날짜 <input type="date" id="at-day" value="' + CUR.day + '"></label><button type="button" class="at-btn sm" data-a="reload">새로 고침</button><span class="at-sp"></span><button type="button" class="at-btn sm" data-a="print">출력일보 인쇄·PDF</button><button type="button" class="at-btn sm" data-a="csv">이 날 CSV</button><button type="button" class="at-btn sm" data-a="month">월 공수표 CSV</button><button type="button" class="at-btn sm pri" data-a="toledger">장부 노무비로 보내기</button></div>'
      + '<div id="at-print"><p class="at-msg">기록 불러오는 중…</p></div>'
      + '<p class="at-del"><button type="button" class="at-btn sm danger" data-a="del">현장과 기록 모두 지우기</button></p>';
    $('#at-day').onchange = function () { CUR.day = this.value || todayK(); loadRows(); };
  }
  function loadRows() {
    var d = CUR.day, y = +d.slice(0, 4), mo = +d.slice(5, 7), nx = (mo === 12 ? (y + 1) + '-01' : y + '-' + ('0' + (mo + 1)).slice(-2)) + '-01';
    var all = [];
    function page(after, k) { return api('/api/att/list', {id: CUR.L.id, admin: CUR.L.admin, from: dayStart(d.slice(0, 7) + '-01'), to: dayStart(nx), after: after}).then(function (r) { if (r.state === 'OK') { all = all.concat(r.rows || []); if (r.more && k < 30 && r.next > after) return page(r.next, k + 1); } return r; }); } // 크면 나눠 받기
    page(0, 0).then(function (r) {
      if (r.state !== 'OK') { $('#at-print').innerHTML = '<p class="at-msg bad">기록을 불러오지 못했습니다(' + esc(r.state || r._status) + ').</p>'; return; }
      r.rows = all;
      return Promise.all(r.rows.map(function (x) { return open(CUR.L.key, x.ct, x.iv).then(function (o) { o.ts = x.ts; return o; }, function () { return null; }); })).then(function (rows) { CUR.rows = rows.filter(Boolean); drawDay(); });
    }).catch(function () { $('#at-print').innerHTML = '<p class="at-msg bad">인터넷 연결을 확인하세요.</p>'; });
  }
  function hm(t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function dayRows(day) {
    var c = CUR.cfg, by = {};
    CUR.rows.filter(function (o) { return kdate(o.ts) === day; }).forEach(function (o) {
      var k = String(o.name || '').trim(); if (!k) return; var p = by[k] || (by[k] = {name: k, job: '', inT: null, outT: null, notes: [], photos: [], ack: false});
      if (o.job) p.job = o.job; if (o.ack) p.ack = true;
      if (o.t === 'in' && (p.inT == null || o.ts < p.inT)) p.inT = o.ts;
      if (o.t === 'out' && (p.outT == null || o.ts > p.outT)) p.outT = o.ts;
      if (o.note) p.notes.push(ktime(o.ts) + ' ' + o.note);
      if (o.photo && o.photo.length < 700000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(o.photo)) p.photos.push({src: o.photo, t: (o.t === 'in' ? '출근 ' : o.t === 'out' ? '퇴근 ' : '') + ktime(o.ts)});
    });
    return Object.keys(by).sort(function (a, b) { return (by[a].inT || 9e9) - (by[b].inT || 9e9); }).map(function (k) {
      var p = by[k];
      if (p.inT != null && p.outT != null && p.outT > p.inT) { var span = Math.round((p.outT - p.inT) / 60), mins = Math.max(0, span - (span > 300 ? (c.brk || 0) : 0)); p.mins = mins; p.gong = Math.round(mins / 60 / (c.unit || 8) * 20) / 20; } // 장부와 같은 규칙: 5시간 이하는 휴게 안 뺌, 0.05공수
      var ti = hm(c.tin); p.late = p.inT != null && ti != null && hm(ktime(p.inT)) > ti + 10;
      return p;
    });
  }
  function hhmm(m) { return m == null ? '' : Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : ''); }
  function drawDay() {
    var c = CUR.cfg, rows = dayRows(CUR.day), tot = rows.reduce(function (s, p) { return s + (p.gong || 0); }, 0);
    $('#at-print').innerHTML = '<article class="at-paper"><h3>출 력 일 보</h3><table class="at-meta"><tr><th>현장명</th><td>' + esc(c.site) + '</td><th>일자</th><td>' + esc(CUR.day.replace(/-/g, '.')) + '</td></tr><tr><th>업체명</th><td>' + esc(c.co) + '</td><th>인원 · 공수</th><td>' + rows.length + '명 · ' + (Math.round(tot * 10) / 10) + '공수</td></tr></table>'
      + (rows.length ? '<table class="at-tbl"><thead><tr><th>번호</th><th>성명</th><th>직종</th><th>출근</th><th>퇴근</th><th>근무</th><th>공수</th><th>특이사항</th></tr></thead><tbody>' + rows.map(function (p, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.name) + (p.ack ? '<small class="at-ack">공지 확인</small>' : '') + '</td><td>' + esc(p.job) + '</td><td>' + (p.inT != null ? ktime(p.inT) + (p.late ? ' <em>지각</em>' : '') : '<em>없음</em>') + '</td><td>' + (p.outT != null ? ktime(p.outT) : '<em>없음</em>') + '</td><td>' + hhmm(p.mins) + '</td><td class="n">' + (p.gong != null ? p.gong : '') + '</td><td>' + p.notes.map(esc).join('<br>') + (p.photos.length ? '<div class="at-ph">' + p.photos.map(function (x) { return '<figure><img src="' + esc(x.src) + '" alt="' + esc(p.name + ' ' + x.t) + '"><figcaption>' + esc(x.t) + '</figcaption></figure>'; }).join('') + '</div>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="at-empty">이 날 출퇴근 기록이 없습니다. 근로자에게 링크를 보내 출근을 누르게 하세요.</p>')
      + '<p class="at-ft">기록 시각은 도구박스 서버 시계(한국시간)입니다. 근무 = 퇴근 − 출근 − 휴게 ' + c.brk + '분(5시간 넘게 일한 날만), 1공수 = ' + c.unit + '시간, 0.05공수 단위. 출력 ' + esc(todayK().replace(/-/g, '.')) + '</p></article>';
  }
  function csvOut(name, a) {
    var s = '﻿' + a.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (!/^-?\d[\d,]*(\.\d+)?$/.test(v) && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var u = URL.createObjectURL(new Blob([s], {type: 'text/csv;charset=utf-8'})), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
  }
  function fname(s) { return String(s).replace(/[\\/:*?"<>|\s]/g, ''); }
  function monthRows() {
    var m = CUR.day.slice(0, 7), days = {}, P = {};
    CUR.rows.forEach(function (o) { var d = kdate(o.ts); if (d.slice(0, 7) === m) days[d] = 1; });
    Object.keys(days).sort().forEach(function (d) { dayRows(d).forEach(function (p) { var pk = p.name.replace(/\s+/g, '') + '|' + (p.job || ''), x = P[pk] || (P[pk] = {name: p.name, job: '', days: 0, gong: 0, open: 0}); if (p.job) x.job = p.job; if (p.gong != null) { x.gong += p.gong; if (p.gong > 0) x.days++; } else x.open++; }); });
    return {month: m, rows: Object.keys(P).sort().map(function (k) { var x = P[k]; x.gong = Math.round(x.gong * 100) / 100; return x; })};
  }
  function toLedger() {
    var M = monthRows(); if (!M.rows.length) { window.alert('이 달 출퇴근 기록이 없습니다.'); return; }
    var open = M.rows.filter(function (x) { return x.open; }).length;
    if (open && !window.confirm('퇴근을 누르지 않아 공수가 빠진 날이 있는 근로자가 ' + open + '명 있습니다. 그대로 보낼까요? (장부에서 공수를 고칠 수 있습니다)')) return;
    lsSet('dgb-att-labor', {site: CUR.cfg.site, co: CUR.cfg.co, unit: CUR.cfg.unit, month: M.month, at: Date.now(), rows: M.rows});
    var w = window.open('/ledger/#hr', '_blank'); if (!w) location.href = '/ledger/#hr';
  }
  function monthCsv() {
    var m = CUR.day.slice(0, 7), days = {}, names = {};
    CUR.rows.forEach(function (o) { var d = kdate(o.ts); if (d.slice(0, 7) === m) days[d] = 1; });
    Object.keys(days).forEach(function (d) { dayRows(d).forEach(function (p) { (names[p.name] || (names[p.name] = {}))[d] = p.gong != null ? p.gong : 0; }); });
    var ds = Object.keys(days).sort(), a = [['성명'].concat(ds.map(function (d) { return d.slice(5).replace('-', '/'); })).concat(['합계'])];
    Object.keys(names).sort().forEach(function (n) { var t = 0; a.push([n].concat(ds.map(function (d) { var g = names[n][d]; if (g) t += g; return g == null ? '' : g; })).concat([Math.round(t * 10) / 10])); });
    if (a.length < 2) { window.alert('이 달 기록이 없습니다.'); return; }
    csvOut('공수표_' + fname(CUR.cfg.site) + '_' + m + '.csv', a);
  }

  // ---------- 근로자 화면 ----------
  function vWorker(L) {
    root.innerHTML = '<p class="at-msg">불러오는 중…</p>';
    api('/api/att/site?id=' + L.id).then(function (r) {
      if (r.state !== 'OK') { root.innerHTML = '<div class="at-empty"><b>현장 링크가 만료되었습니다</b><p>관리자에게 새 링크를 받아 주세요.</p></div>'; return; }
      return open(L.key, r.ct, r.iv).then(function (c) { drawWorker(L, c); });
    }).catch(function () { root.innerHTML = '<div class="at-empty"><b>링크가 잘렸거나 맞지 않습니다</b><p>받은 링크 전체(# 뒤까지)를 그대로 여세요.</p></div>'; });
  }
  function drawWorker(L, c) {
    var me = lsGet(ME, {}), mine = (lsGet(MINE, {})[L.id] || []).filter(function (x) { return kdate(x.ts) === todayK(); });
    var ackKey = L.id + ':' + (c.nat || 0), acked = (lsGet(ME + '-ack', {}))[ackKey];
    root.innerHTML = '<div class="at-one"><h2>' + esc(c.site) + '</h2><p class="at-note">' + esc(c.co) + ' · 출근 ' + esc(c.tin) + ' · 퇴근 ' + esc(c.tout) + '</p>'
      + (c.notice ? '<div class="at-notice' + (acked ? ' ok' : '') + '" role="note"><b>관리자 전달사항</b><p>' + esc(c.notice).replace(/\n/g, '<br>') + '</p>' + (acked ? '<small>확인함</small>' : '<button type="button" class="at-btn sm" data-a="ack" data-k="' + esc(ackKey) + '">확인했습니다</button>') + '</div>' : '')
      + '<form id="at-w" class="at-card" novalidate><div class="at-c2"><label><span>이름 *</span><input name="name" maxlength="20" autocomplete="name" value="' + esc(me.name || '') + '"></label><label><span>직종</span><input name="job" maxlength="20" placeholder="예: 목공" value="' + esc(me.job || '') + '"></label></div>'
      + '<label class="at-file"><span>사진' + (c.photo ? ' * (출근 때 필수)' : ' (선택)') + '</span><input type="file" name="photo" accept="image/*" capture="user"></label>'
      + '<label><span>특이사항 (선택)</span><textarea name="note" maxlength="300" rows="2" placeholder="예: 자재 부족, 오후 2시 조기 퇴근"></textarea></label>'
      + '<p id="at-msg" class="at-msg" hidden role="status" aria-live="polite"></p>'
      + '<div class="at-big"><button type="button" class="at-btn in" data-a="punch" data-t="in">출근</button><button type="button" class="at-btn out" data-a="punch" data-t="out">퇴근</button></div>'
      + '<button type="button" class="at-btn sm" data-a="punch" data-t="note">특이사항만 보내기</button></form>'
      + '<section class="at-card"><h3>오늘 내 기록 <small>이 휴대폰에만 표시</small></h3>' + (mine.length ? '<ul class="at-mine">' + mine.map(function (x) { return '<li><b>' + ({in: '출근', out: '퇴근', note: '특이사항'}[x.t] || '') + '</b> ' + ktime(x.ts) + (x.note ? ' · ' + esc(x.note) : '') + '</li>'; }).join('') + '</ul>' : '<p class="at-note">아직 없습니다.</p>') + '</section>'
      + '<p class="at-note">기록 시각은 서버 시계로 남습니다. 이름·사진·특이사항은 암호화되어 관리자만 볼 수 있고, 180일 뒤 지워집니다. 위치(GPS)는 수집하지 않습니다.</p></div>';
    CUR = {L: L, cfg: c};
  }
  function punch(t) {
    var f = $('#at-w'), name = f.name.value.trim(), job = f.job.value.trim(), note = f.note.value.trim(), file = f.photo.files && f.photo.files[0], c = CUR.cfg;
    if (!name) return msg('이름을 적어 주세요.', true);
    if (t === 'note' && !note) return msg('특이사항을 적어 주세요.', true);
    if (t === 'in' && c.photo && !file) return msg('출근 사진을 찍어 주세요.', true);
    lsSet(ME, {name: name, job: job});
    var ackKey = CUR.L.id + ':' + (c.nat || 0), ack = !!(lsGet(ME + '-ack', {}))[ackKey];
    $$('[data-a=punch]').forEach(function (b) { b.disabled = true; }); msg('보내는 중…');
    (file ? shrink(file, 640) : Promise.resolve('')).then(function (ph) {
      return seal(CUR.L.key, {t: t, name: name, job: job, note: note, photo: ph, ack: ack, at: new Date().toISOString()});
    }).then(function (x) { return api('/api/att/punch', {id: CUR.L.id, ct: x.ct, iv: x.iv}); }).then(function (r) {
      $$('[data-a=punch]').forEach(function (b) { b.disabled = false; });
      if (r.state !== 'OK') return msg(r.state === 'TOO_MANY' ? '오늘 보낼 수 있는 횟수를 넘었습니다.' : r.state === 'FULL' ? '현장 기록이 가득 찼습니다. 관리자에게 알려 주세요.' : '보내지 못했습니다. 잠시 뒤 다시 눌러 주세요.', true);
      var m = lsGet(MINE, {}); (m[CUR.L.id] = m[CUR.L.id] || []).push({t: t, ts: r.ts, note: note}); m[CUR.L.id] = m[CUR.L.id].slice(-60); lsSet(MINE, m);
      drawWorker(CUR.L, CUR.cfg); msg((t === 'in' ? '출근' : t === 'out' ? '퇴근' : '특이사항') + ' ' + ktime(r.ts) + ' 기록했습니다.');
    }).catch(function () { $$('[data-a=punch]').forEach(function (b) { b.disabled = false; }); msg('보내지 못했습니다. 인터넷 연결을 확인하세요.', true); });
  }

  // ---------- 이벤트 ----------
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'punch') punch(b.getAttribute('data-t'));
    else if (a === 'ack') { var k = lsGet(ME + '-ack', {}); k[b.getAttribute('data-k')] = 1; lsSet(ME + '-ack', k); drawWorker(CUR.L, CUR.cfg); }
    else if (a === 'copy') { var v = b.getAttribute('data-v'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { b.textContent = '복사했습니다'; setTimeout(function () { b.textContent = '링크 복사'; }, 1800); }, function () { var i = $('.at-share input'); if (i) { i.focus(); i.select(); } }); }
    else if (a === 'share') navigator.share({text: b.getAttribute('data-v')}).catch(function () {});
    else if (a === 'reload') loadRows();
    else if (a === 'print') window.print();
    else if (a === 'csv') { var rs = dayRows(CUR.day); if (!rs.length) { window.alert('이 날 기록이 없습니다.'); return; } csvOut('출력일보_' + fname(CUR.cfg.site) + '_' + CUR.day + '.csv', [['일자', '성명', '직종', '출근', '퇴근', '근무(분)', '공수', '특이사항']].concat(rs.map(function (p) { return [CUR.day, p.name, p.job, p.inT != null ? ktime(p.inT) : '', p.outT != null ? ktime(p.outT) : '', p.mins == null ? '' : p.mins, p.gong == null ? '' : p.gong, p.notes.join(' / ')]; }))); }
    else if (a === 'month') monthCsv();
    else if (a === 'toledger') toLedger();
    else if (a === 'notice') {
      var c = Object.assign({}, CUR.cfg, {notice: $('#at-notice').value.trim(), nat: Date.now()});
      seal(CUR.L.key, c).then(function (x) { return api('/api/att/site/update', {id: CUR.L.id, admin: CUR.L.admin, ct: x.ct, iv: x.iv}); }).then(function (r) { if (r.state !== 'OK') { window.alert('저장하지 못했습니다.'); return; } CUR.cfg = c; var rows = CUR.rows; drawManage(); CUR.rows = rows; drawDay(); });
    }
    else if (a === 'del') {
      if (!window.confirm('이 현장 설정과 모든 출퇴근 기록을 서버에서 지웁니다. 되돌릴 수 없습니다. 필요한 출력일보는 먼저 인쇄·CSV로 저장하세요. 지울까요?')) return;
      api('/api/att/site/del', {id: CUR.L.id, admin: CUR.L.admin}).then(function (r) { if (r.state !== 'OK') { window.alert('지우지 못했습니다.'); return; } lsSet(SITES, lsGet(SITES, []).filter(function (x) { return x.id !== CUR.L.id; })); location.hash = ''; });
    }
  });
  function route() { var L = parse(); document.body.classList.toggle('at-linked', !!L); if (!L) vHome(); else if (L.mode === 'm' && L.admin) vManage(L); else vWorker(L); }
  window.addEventListener('hashchange', route);
  route();
})();
