/* 도구박스 전체 검색 (상단 검색창 + /search/ 전체 메뉴). 2026-11-05 Claude
 * 색인: /assets/sindex.json (빌드할 때 모든 한국어 페이지의 제목·설명·키워드로 만듦). 검색어는 서버로 보내지 않고 브라우저에서 찾는다. */
(function () {
  'use strict';
  var f = document.getElementById('yh-sf'); if (!f) return;
  var inp = f.querySelector('input[name=q]'), sel = f.querySelector('select[name=c]'), box = document.getElementById('yh-sl');
  var CAT = {erp: '장부', form: '업무 서식', tool: '문서 도구', kw: '키워드 분석', guide: '가이드', etc: '안내'};
  var IC = {
    erp: '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M8 3v18M11.5 8h5.5M11.5 12h5.5M11.5 16h3.5"/>',
    form: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5"/>',
    tool: '<path d="M3.5 9h17v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z"/><path d="M8.5 9V6.5A1.5 1.5 0 0 1 10 5h4a1.5 1.5 0 0 1 1.5 1.5V9M3.5 13.5h17"/>',
    kw: '<path d="M3.5 20.5h17"/><path d="M6.5 17v-4M11 17V8.5M15.5 17v-6M20 17V5"/>',
    guide: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    etc: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.2"/>',
    go: '<path d="M5 12h14M13 6l6 6-6 6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s·\-()]/g, ''); }
  var IDX = null, loading = null;
  function load() {
    if (IDX) return Promise.resolve(IDX);
    if (!loading) loading = fetch(f.getAttribute('data-idx')).then(function (r) { return r.json(); }).then(function (j) { IDX = j.map(function (x) { x._t = norm(x.t); x._k = norm(x.k); x._d = norm(x.d); return x; }); return IDX; }).catch(function () { loading = null; return []; });
    return loading;
  }
  function score(x, q) {
    var toks = q.toLowerCase().split(/\s+/).filter(Boolean), tot = 0, ok = true, nq = norm(q);
    toks.forEach(function (tk) { var t = norm(tk), s = 0; if (!t) return;
      if (x._t.indexOf(t) >= 0) s = 10; else if (x._k.indexOf(t) >= 0) s = 7; else if (x._d.indexOf(t) >= 0) s = 3;
      if (!s) ok = false; tot += s; });
    if (!ok) return 0;
    if (x._t === nq) tot += 12; else if (x._t.indexOf(nq) === 0) tot += 6;
    return tot + (x.w || 0);
  }
  function find(q, c) { if (!IDX) return []; return IDX.filter(function (x) { return !c || x.c === c; }).map(function (x) { return [x, score(x, q)]; }).filter(function (p) { return p[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (p) { return p[0]; }); }
  function row(x, id) {
    return '<a class="it" role="option" id="' + id + '" href="' + esc(x.u) + '"><span class="ic ' + esc(x.c) + '">' + svg(x.c) + '</span><span class="tx"><b>' + esc(x.t) + '</b><small>' + esc(x.d) + '</small></span><span class="ct">' + esc(CAT[x.c] || '') + '</span></a>';
  }
  var QUICK = [['/ledger/', '장부 ERP', 'erp'], ['/quotation/', '견적서 만들기', 'form'], ['/pdf-merge/', 'PDF 합치기', 'tool'], ['/keyword/rank/', '쇼핑 키워드 랭킹', 'kw'], ['/forms/download/', '서식 자료실', 'form']];
  var act = -1;
  function opts() { return Array.prototype.slice.call(box.querySelectorAll('[role=option]')); }
  function setAct(i) { var o = opts(); act = o.length ? (i + o.length) % o.length : -1; o.forEach(function (e, j) { e.classList.toggle('on', j === act); e.setAttribute('aria-selected', j === act ? 'true' : 'false'); }); if (act >= 0) { inp.setAttribute('aria-activedescendant', o[act].id); o[act].scrollIntoView({block: 'nearest'}); } else inp.removeAttribute('aria-activedescendant'); }
  function open(html) { box.innerHTML = html; box.hidden = false; inp.setAttribute('aria-expanded', 'true'); act = -1; }
  function close() { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); act = -1; }
  function render() {
    var q = inp.value.trim(), c = sel ? sel.value : '';
    if (!q) { open('<p class="gh">바로 가기</p>' + QUICK.map(function (x, i) { return '<a class="it" role="option" id="yh-o' + i + '" href="' + x[0] + '"><span class="ic ' + x[2] + '">' + svg(x[2]) + '</span><span class="tx"><b>' + x[1] + '</b></span><span class="ct">' + CAT[x[2]] + '</span></a>'; }).join('') + '<a class="ft" role="option" id="yh-oall" href="/search/' + (c ? '?c=' + c : '') + '">' + svg('etc') + '전체 메뉴 한눈에 보기' + svg('go') + '</a>'); return; }
    load().then(function () {
      if (inp.value.trim() !== q) return;
      var r = find(q, c), top = r.slice(0, 8), n = 0, html = '';
      var cats = []; top.forEach(function (x) { if (cats.indexOf(x.c) < 0) cats.push(x.c); });
      cats.forEach(function (k) { var g = top.filter(function (x) { return x.c === k; }); if (!g.length) return; html += '<p class="gh">' + CAT[k] + '</p>' + g.map(function (x) { return row(x, 'yh-o' + (n++)); }).join(''); });
      if (!r.length) html += '<p class="none">"' + esc(q) + '"' + (c ? ' (' + CAT[c] + ')' : '') + '에 맞는 메뉴가 없습니다.</p>';
      if (r.length > top.length) html += '<a class="ft" role="option" id="yh-oall" href="/search/?q=' + encodeURIComponent(q) + (c ? '&c=' + c : '') + '">' + svg('search') + '검색 결과 ' + r.length + '개 모두 보기' + svg('go') + '</a>';
      html += '<a class="ft kw" role="option" id="yh-okw" href="/keyword/?q=' + encodeURIComponent(q) + '">' + svg('kw') + '"' + esc(q) + '" 키워드 검색량 분석하기' + svg('go') + '</a>';
      open(html);
    });
  }
  var tmr = null;
  inp.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(render, 80); });
  inp.addEventListener('focus', function () { load(); render(); });
  if (sel) sel.addEventListener('change', function () { if (document.activeElement === sel || inp.value) render(); });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (box.hidden) render(); else setAct(act + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(act - 1); }
    else if (e.key === 'Escape') { close(); }
    else if (e.key === 'Enter' && act >= 0) { e.preventDefault(); location.href = opts()[act].getAttribute('href'); }
  });
  f.addEventListener('submit', function (e) { if (!inp.value.trim()) { e.preventDefault(); inp.focus(); } });
  document.addEventListener('click', function (e) { if (!f.contains(e.target)) close(); });
  box.addEventListener('mousedown', function (e) { e.preventDefault(); });
  // 휴대폰: 돋보기 단추로 검색창 열기
  var hdr = document.querySelector('.yh-top'), tg = document.querySelector('.yh-sbtn');
  if (tg && hdr) tg.addEventListener('click', function () { var on = !hdr.classList.contains('yh-sopen'); hdr.classList.toggle('yh-sopen', on); tg.setAttribute('aria-expanded', String(on)); if (on) inp.focus(); });

  // /search/ 전체 메뉴 페이지: 주소의 q·c로 결과 표시 (없으면 서버가 그린 전체 메뉴 그대로)
  var page = document.getElementById('srch'); if (!page) return;
  var P = new URLSearchParams(location.search), q0 = (P.get('q') || '').slice(0, 40), c0 = P.get('c') || '';
  if (sel && CAT[c0]) sel.value = c0; if (q0) inp.value = q0;
  var out = document.getElementById('srch-res'), all = document.getElementById('srch-all');
  Array.prototype.forEach.call(document.querySelectorAll('.srch-chips a'), function (a) { var v = a.getAttribute('data-c'); if (v === c0) a.setAttribute('aria-current', 'true'); });
  if (!q0 && !c0) return;
  if (!q0 && c0) { Array.prototype.forEach.call(all.querySelectorAll('section[data-c]'), function (s) { s.hidden = s.getAttribute('data-c') !== c0; }); return; }
  load().then(function () {
    var r = find(q0, CAT[c0] ? c0 : '');
    all.hidden = true; out.hidden = false;
    out.innerHTML = '<h2>"' + esc(q0) + '" 검색 결과 <small>' + r.length + '개' + (CAT[c0] ? ' · ' + CAT[c0] : '') + '</small></h2>'
      + (r.length ? '<div class="srch-list">' + r.map(function (x, i) { return row(x, 'sr' + i); }).join('') + '</div>' : '<p class="none">맞는 메뉴가 없습니다. 다른 말로 찾아보거나 아래 키워드 분석을 이용하세요.</p>')
      + '<p class="srch-kw"><a href="/keyword/?q=' + encodeURIComponent(q0) + '">' + svg('kw') + '"' + esc(q0) + '" 키워드 검색량 분석하기 →</a> · <a href="/search/">전체 메뉴 보기</a></p>';
    Array.prototype.forEach.call(out.querySelectorAll('[role=option]'), function (a) { a.removeAttribute('role'); });
  });
})();
