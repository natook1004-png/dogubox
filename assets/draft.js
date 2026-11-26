/* 도구박스 임시저장 (2026-11-18)
   무료 도구에서 쓰던 입력값을 이 브라우저(localStorage)에만 자동으로 남기고, 다시 열면 [불러오기]를 보여 준다.
   서버로 보내지 않는다. 주민번호·계좌·카드·비밀번호·키 같은 칸과 파일은 담지 않는다. 14일 지나면 지운다. */
(function () {
  'use strict';
  var root = document.querySelector('main'); if (!root) return;
  var KEY = 'dgb-draft:' + location.pathname, DAYS = 14, tmr = null, base = null, bar = null;
  var NO = /주민|외국인등록|rrn|ssn|resident|계좌|acct|account|bank|card|카드|비밀|passw|pwd|\bpw\b|\bpin\b|otp|cvc|cvv|csc|api.?key|token|열쇠|secret|인증번호|생년월일|birth|passport|여권|면허|cc-(number|csc|exp)|one-time-code/i;
  var VAL_NO = /\d{6}\s*-?\s*[1-8]\d{6}|\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/; // 주민·외국인등록번호, 카드번호 모양의 값은 칸 이름과 상관없이 담지 않는다 (Grok 1차)
  var SKIP = /^(file|password|hidden|submit|button|reset|image|range|color)$/;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function label(e) { var l = e.id && document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(e.id) : e.id) + '"]'); if (l) return l.textContent; var p = e.closest('label'); return p ? p.textContent : ''; }
  function ok(e) {
    if (e.disabled || e.readOnly || e.closest('[data-nodraft],form[role="search"],.yh-top,#yh-sf,.yh-more,.yh-after')) return false;
    if (SKIP.test(String(e.type || '').toLowerCase())) return false;
    return !NO.test([e.name, e.id, e.placeholder, e.getAttribute('aria-label'), e.getAttribute('autocomplete'), label(e)].join(' '));
  }
  function first(c) { return String(c || '').split(/\s+/).filter(Boolean)[0] || ''; }
  function key(e, i) {
    if (e.id) return '#' + e.id;
    var tb = e.closest('tbody[id],[data-rows][id]');
    if (tb) {
      var tr = e.closest('tr,[data-row]') || e, ri = [].indexOf.call(tb.children, tr), cls = first(e.className) || e.tagName;
      var sib = [].filter.call(tr.querySelectorAll('input,textarea,select'), function (x) { return (first(x.className) || x.tagName) === cls; }).indexOf(e);
      return tb.id + '|' + ri + '|' + cls + '|' + sib;
    }
    if (e.name) { var same = root.querySelectorAll('[name="' + e.name.replace(/"/g, '') + '"]'); return 'n:' + e.name + '|' + [].indexOf.call(same, e) + (e.type === 'radio' ? '|' + e.value : ''); }
    return '@' + i;
  }
  function fields() { return [].filter.call(root.querySelectorAll('input,textarea,select'), ok); }
  function snap() {
    var f = {}, rows = {};
    fields().forEach(function (e, i) { if (e.type !== 'checkbox' && e.type !== 'radio' && VAL_NO.test(e.value || '')) return; f[key(e, i)] = (e.type === 'checkbox' || e.type === 'radio') ? e.checked : e.value; });
    [].forEach.call(root.querySelectorAll('tbody[id],[data-rows][id]'), function (tb) { rows[tb.id] = tb.children.length; });
    return {f: f, rows: rows};
  }
  try { for (var si = localStorage.length - 1; si >= 0; si--) { var sk = localStorage.key(si); if (sk && sk.indexOf('dgb-draft:') === 0 && sk !== KEY) { var so = null; try { so = JSON.parse(localStorage.getItem(sk) || 'null'); } catch (e2) {} if (!so || !so.t || Date.now() - so.t > DAYS * 864e5) localStorage.removeItem(sk); } } } catch (e) {} // 다른 도구의 지난 임시저장도 정리
  function load() { try { var o = JSON.parse(ls(KEY) || 'null'); if (!o || !o.t || Date.now() - o.t > DAYS * 864e5) { if (o) ls(KEY, null); return null; } return o; } catch (e) { return null; } }
  function same(a, b) { return JSON.stringify(a.f) === JSON.stringify(b.f); }
  function save() {
    if (!base) return; var s = snap();
    if (same(s, base)) { ls(KEY, null); return; } // 처음 그대로면 남기지 않는다
    s.t = Date.now(); ls(KEY, JSON.stringify(s));
  }
  function addRows(id, n) {
    var tb = document.getElementById(id); if (!tb) return;
    var pre = id.replace(/-?(rows?|list|body|tb)$/i, ''), btn = document.querySelector('[data-draft-add="' + id + '"]') || document.getElementById(pre + '-add') || document.getElementById(pre + 'add');
    for (var k = 0; btn && tb.children.length < n && k < 60; k++) btn.click();
  }
  function apply(o) {
    Object.keys(o.rows || {}).forEach(function (id) { addRows(id, o.rows[id]); });
    var map = {}; fields().forEach(function (e, i) { map[key(e, i)] = e; });
    Object.keys(o.f || {}).forEach(function (k) {
      var e = map[k]; if (!e) return; var v = o.f[k];
      if (e.type === 'checkbox' || e.type === 'radio') { if (e.checked === !!v) return; e.checked = !!v; } else { if (e.value === v) return; e.value = v; }
      e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true}));
    });
  }
  function css() {
    if (document.getElementById('dgb-draft-css')) return;
    var st = document.createElement('style'); st.id = 'dgb-draft-css';
    st.textContent = '.dgb-draft{position:fixed;left:12px;right:12px;bottom:12px;margin:0 auto;width:fit-content;z-index:9999;display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:800px;padding:10px 14px;border:1px solid #f0c36d;background:#fff8e6;color:#222;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.15);font-size:14px}'
      + '.dgb-draft button{min-height:40px;padding:0 14px;border-radius:8px;border:1px solid #c9ccd1;background:#fff;font:inherit;cursor:pointer}.dgb-draft button.p{background:#1f2937;color:#fff;border-color:#1f2937}.dgb-draft button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}';
    document.head.appendChild(st);
  }
  function offer(o) {
    css(); var d = new Date(o.t);
    bar = document.createElement('div'); bar.className = 'dgb-draft'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '에 쓰던 내용이 이 브라우저에 임시저장되어 있습니다.</span><button type="button" class="p" data-d="load">불러오기</button><button type="button" data-d="drop">지우기</button><button type="button" data-d="later" aria-label="알림 닫기(임시저장은 남김)">나중에</button>';
    document.body.appendChild(bar);
    // 알림이 떠 있는 동안 페이지 맨 아래 버튼(품목 추가·합계 등)을 가리지 않게 아래 여백을 준다
    var pad0 = document.body.style.paddingBottom;
    document.body.style.paddingBottom = (bar.offsetHeight + 32) + 'px';
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-d]'); if (!b) return;
      var a = b.getAttribute('data-d');
      if (a === 'load') apply(o); else if (a === 'drop') ls(KEY, null);
      bar.remove(); bar = null; document.body.style.paddingBottom = pad0;
    });
  }
  function start() {
    var old = load();
    setTimeout(function () { // 페이지가 처음 채우는 값(기본값·오늘 날짜 등)은 바뀐 것으로 치지 않는다
      base = snap();
      if (old && !same(old, base)) offer(old); else if (old) ls(KEY, null);
    }, 900);
    function on(e) { if (!e.isTrusted || !base) return; clearTimeout(tmr); tmr = setTimeout(save, 700); }
    root.addEventListener('input', on, true); root.addEventListener('change', on, true);
    window.addEventListener('pagehide', function () { if (tmr) { clearTimeout(tmr); save(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
