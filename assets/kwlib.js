/* 도구박스 키워드 분석 공통 (관심 목록·비교 담기·그래프). 저장은 이 기기 브라우저(localStorage)에만. 서버로 보내지 않음. */
(function (W) {
  var K = {};
  K.COL = ['#d0281c', '#2563eb', '#0f8a5f', '#8b5cf6', '#d97706', '#0891b2', '#be185d', '#4d7c0f', '#7c2d12', '#334155'];
  K.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  K.num = function (n) { return n == null ? '측정 안 됨' : Number(n).toLocaleString('ko-KR'); };
  K.vol = function (r) { if (!r || r.total == null) return '측정 안 됨'; return r.lt10 && r.total < 20 ? '10 미만' : Number(r.total).toLocaleString('ko-KR'); };
  K.pct = function (n) { return n == null ? '측정 안 됨' : (Math.round(n * 10) / 10) + '%'; };
  K.comp = function (c) { return c === '높음' || c === 'HIGH' ? '높음' : c === '중간' || c === 'MID' ? '중간' : c === '낮음' || c === 'LOW' ? '낮음' : (c || '측정 안 됨'); };
  K.clean = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 30); };
  function load(k) { try { var a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function save(k, a) { try { localStorage.setItem(k, JSON.stringify(a)); if (K._dirty) K._dirty(k); return true; } catch (e) { return false; } }
  K.CMP_MAX = 20;
  K.cmp = function () { return load('dgb_cmp').filter(function (x) { return typeof x === 'string' && x; }).slice(0, K.CMP_MAX); };
  K.cmpHas = function (q) { return K.cmp().indexOf(q) >= 0; };
  K.cmpAdd = function (q) { q = K.clean(q); if (!q) return 'EMPTY'; var a = K.cmp(); if (a.indexOf(q) >= 0) return 'DUP'; if (a.length >= K.CMP_MAX) return 'FULL'; a.push(q); var ok = save('dgb_cmp', a); K.cmpEv(); return ok ? 'OK' : 'NOSTORE'; };
  K.cmpDel = function (q) { save('dgb_cmp', K.cmp().filter(function (x) { return x !== q; })); K.cmpEv(); };
  K.cmpSet = function (a) { save('dgb_cmp', a.slice(0, K.CMP_MAX)); K.cmpEv(); };
  K.cmpEv = function () { try { W.dispatchEvent(new Event('kx-cmp')); } catch (e) {} };
  K.cmpMsg = function (r) { return {OK: '선택 비교에 담았습니다', DUP: '이미 비교 목록에 있습니다', FULL: '선택 비교는 최대 20개까지입니다. 비교 화면에서 하나를 빼 주세요', NOSTORE: '이 브라우저에서는 저장할 수 없습니다', EMPTY: '키워드를 입력하세요'}[r] || r; };
  // 관심 목록: [{k, memo, at}] — 키워드와 직접 쓴 메모만 저장(네이버 수치는 저장하지 않고 열 때 다시 조회)
  K.fav = function () { return load('dgb_fav').filter(function (x) { return x && typeof x.k === 'string'; }); };
  K.favHas = function (q) { return K.fav().some(function (x) { return x.k === q; }); };
  K.favToggle = function (q) { q = K.clean(q); var a = K.fav(), i = -1; a.forEach(function (x, j) { if (x.k === q) i = j; });
    if (i >= 0) { a.splice(i, 1); save('dgb_fav', a); return false; } a.unshift({k: q, memo: '', at: new Date().toISOString().slice(0, 10)}); save('dgb_fav', a.slice(0, 200)); return true; };
  K.favMemo = function (q, m) { var a = K.fav(); a.forEach(function (x) { if (x.k === q) x.memo = String(m || '').slice(0, 200); }); save('dgb_fav', a); };
  K.favDel = function (q) { save('dgb_fav', K.fav().filter(function (x) { return x.k !== q; })); };
  K.toast = function (msg) { var t = document.getElementById('kx-toast'); if (!t) { t = document.createElement('div'); t.id = 'kx-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.className = 'on'; clearTimeout(t._h); t._h = setTimeout(function () { t.className = ''; }, 2400); };
  // 선 그래프(SVG). series: [{name,color,points:[[label,value|null]]}]
  K.line = function (series, o) {
    o = o || {}; var w = 760, h = o.h || 240, pl = 46, pr = 12, pt = 12, pb = 28, n = 0, max = 0;
    series.forEach(function (s) { n = Math.max(n, s.points.length); s.points.forEach(function (p) { if (p[1] != null && p[1] > max) max = p[1]; }); });
    if (!n || !max) return '<p class="kx-empty">그래프로 그릴 값이 없습니다.</p>';
    var nice = Math.pow(10, Math.floor(Math.log10(max))); var top = Math.ceil(max / nice) * nice;
    var X = function (i) { return pl + (n === 1 ? (w - pl - pr) / 2 : i * (w - pl - pr) / (n - 1)); }, Y = function (v) { return pt + (h - pt - pb) * (1 - v / top); };
    var g = '';
    for (var k = 0; k <= 4; k++) { var v = top * k / 4, y = Y(v); g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + y + '" y2="' + y + '" stroke="#e5e9f0"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" font-size="11" text-anchor="end" fill="#64748b">' + (o.yfmt ? o.yfmt(v) : Math.round(v).toLocaleString('ko-KR')) + '</text>'; }
    var lab = series[0].points, step = Math.max(1, Math.ceil(n / 8));
    lab.forEach(function (p, i) { if (i % step === 0 || i === n - 1) g += '<text x="' + X(i) + '" y="' + (h - 8) + '" font-size="11" text-anchor="middle" fill="#64748b">' + K.esc(o.xfmt ? o.xfmt(p[0]) : p[0]) + '</text>'; });
    series.forEach(function (s) { var d = '', pen = false; s.points.forEach(function (p, i) { if (p[1] == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1) + ' '; pen = true; });
      g += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'; });
    var leg = series.length > 1 || o.legend ? '<div class="kx-leg">' + series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + K.esc(s.name) + '</span>'; }).join('') + '</div>' : '';
    return '<svg class="kx-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + K.esc(o.label || '추세 그래프') + '">' + g + '</svg>' + leg;
  };
  K.csvCell = function (v) { var s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  K.download = function (name, rows) { var csv = '﻿' + rows.map(function (r) { return r.map(K.csvCell).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  // 랭킹 표 (rank-api 응답의 daily/weekly/monthly 배열)
  K.CATS = [['50000003', '디지털/가전'], ['50000000', '패션의류'], ['50000001', '패션잡화'], ['50000002', '화장품/미용'], ['50000004', '가구/인테리어'], ['50000005', '출산/육아'], ['50000006', '식품'], ['50000007', '스포츠/레저'], ['50000008', '생활/건강'], ['50000009', '여가/생활편의'], ['50005542', '도서']];
  K.move = function (r) { if (r.prevRank == null) return '<span class="kx-new" title="직전 같은 기간 클릭 0">NEW</span>'; var d = r.prevRank - r.rank;
    return d > 0 ? '<span class="kx-up">▲' + d + '</span>' : d < 0 ? '<span class="kx-down">▼' + (-d) + '</span>' : '<span class="kx-flat">–</span>'; };
  K.rankTable = function (rows, o) { o = o || {};
    return '<div class="kx-tw"><table class="kx-tbl kx-rank"><thead><tr><th>순위</th><th>변동</th><th class="l kcol">키워드</th><th class="l" style="min-width:120px">클릭 지수</th>' + (o.full ? '<th>직전 대비</th><th>월 검색수</th><th>광고 경쟁</th>' + (o.pick ? '' : '<th>담기</th>') : '<th>월 검색수</th>') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr' + (r.rank <= 3 ? ' class="top"' : '') + '><td>' + (o.pick ? K.pk(r.kw, o.pick) + ' ' : '') + '<b class="rk">' + r.rank + '</b></td><td>' + K.move(r) + '</td><td class="l kcol"><a href="' + (o.link || '/keyword/rank/?view=kw&q=') + encodeURIComponent(r.kw) + '">' + K.esc(r.kw) + '</a></td>' +
        '<td class="l"><span class="kx-ib"><i style="width:' + Math.max(2, r.idx) + '%"></i></span><em>' + r.idx + '</em></td>' +
        (o.full ? '<td>' + (r.chgPct == null ? '<span class="kx-note">비교 불가</span>' : (r.chgPct > 0 ? '<span class="kx-up">+' + r.chgPct + '%</span>' : r.chgPct < 0 ? '<span class="kx-down">' + r.chgPct + '%</span>' : '0%')) + '</td><td>' + K.esc(K.vol(r)) + '</td><td>' + K.esc(K.comp(r.comp)) + '</td>' + (o.pick ? '' : '<td><button class="kx-mini' + (K.cmpHas(r.kw) ? ' on' : '') + '" data-c="' + K.esc(r.kw) + '">' + (K.cmpHas(r.kw) ? '✓ 비교' : '＋ 비교') + '</button></td>') : '<td>' + K.esc(K.vol(r)) + '</td>') + '</tr>'; }).join('') + '</tbody></table></div>'; };
  K.PER = {d: ['daily', '일간', '하루'], w: ['weekly', '주간', '최근 7일'], m: ['monthly', '월별', '최근 30일']};
  // 홈·분석 화면 '예시' 칸을 실시간 집계 키워드로 교체 (쇼핑 3개 분야 일간 상위). 실패하면 기존 예시 유지
  K.liveChips = function (el, m) { if (!el) return; var C = ['50000003', '50000008', '50000006'];
    Promise.all(C.map(function (c) { return fetch('/api/rank?cid=' + c).then(function (r) { return r.json(); }).catch(function () { return null; }); })).then(function (a) {
      var seen = {}, out = [], day = ''; for (var i = 0; i < 4; i++) a.forEach(function (j) { if (!j || j.state !== 'OK' || !j.daily[i]) return; day = j.asOf; var k = j.daily[i].kw; if (!seen[k] && out.length < 10) { seen[k] = 1; out.push(k); } });
      if (out.length < 3) return;
      el.innerHTML = '<span title="네이버 쇼핑인사이트 분야 내 클릭 기준, 도구박스 집계">지금 많이 찾는 · ' + K.esc(day.slice(5).replace('-', '.')) + '</span>' + out.map(function (k) { return '<a draggable="true" data-kw="' + K.esc(k) + '" href="' + (document.getElementById('v-kw') ? location.pathname + '?view=kw&q=' : '/keyword/?m=' + (m || 'shop') + '&q=') + encodeURIComponent(k) + '">' + K.esc(k) + '</a>'; }).join(''); }); };
  // 랭킹 화면 '선택 → 비교' (페이지마다 따로, 최대 5개). o.go(선택 배열) 호출
  // 랭킹 화면 체크 → 공용 '선택 비교' 목록(이 기기 저장, 최대 20)에 담기. 하단 바에서 비교 페이지로 이동
  K.picker = function (o) { o = o || {}; var bar = document.createElement('div'); bar.className = 'kx-pbar';
    bar.innerHTML = '<span class="t"></span><span class="b"><a class="g" href="/keyword/compare/">선택 비교 보기 →</a></span>';
    (o.mount || document.body).appendChild(bar);
    function sync() { var a = K.cmp(); bar.querySelector('.t').textContent = '선택 비교 ' + a.length + '/' + K.CMP_MAX + ' · ' + a.join(', '); bar.hidden = !a.length;
      [].forEach.call(document.querySelectorAll('input[data-pk]'), function (c) { c.checked = a.indexOf(c.getAttribute('data-pk')) >= 0; }); }
    sync(); W.addEventListener('kx-cmp', sync); K.dropZone(bar);
    return {has: function (k) { return K.cmpHas(k); }, sync: sync,
      bind: function (root) { [].forEach.call((root || document).querySelectorAll('input[data-pk]'), function (c) { c.checked = K.cmpHas(c.getAttribute('data-pk'));
        c.onchange = function () { var k = c.getAttribute('data-pk');
          if (c.checked) { var r = K.cmpAdd(k); if (r !== 'OK' && r !== 'DUP') { c.checked = false; K.toast(K.cmpMsg(r)); } } else K.cmpDel(k); }; }); }}; };
  K.pk = function (kw, p) { return '<input type="checkbox" class="kx-pk" data-pk="' + K.esc(kw) + '"' + (p && p.has(kw) ? ' checked' : '') + ' aria-label="' + K.esc(kw) + ' 선택">'; };
  K.dir = function (s) { if (!s) return '-'; var c = s.changePct; return s.direction === 'UP' ? '<span class="kx-up">▲ 상승' + (c != null ? ' ' + c + '%' : '') + '</span>' : s.direction === 'DOWN' ? '<span class="kx-down">▼ 하락' + (c != null ? ' ' + c + '%' : '') + '</span>' : '<span class="kx-flat">보합</span>'; };
  // 블로그 기회 지수(0~100): 검색수 점수 40% + 글 1개당 검색수 점수 60% (blog-rank API와 같은 식)
  K.bidx = function (total, docs) { if (total == null || docs == null || total <= 0) return null; var cl = function (x) { return Math.max(0, Math.min(1, x)); }, r = docs / total;
    var v = cl((Math.log10(total) - 3) / 2), s = cl((Math.log10(30) - Math.log10(Math.max(r, 1e-6))) / (Math.log10(30) - Math.log10(0.1))); return Math.round((0.4 * v + 0.6 * s) * 1000) / 10; };
  K.trendChart = function (D) { if (!D.trend || D.trend.state !== 'MEASURED') return '<p class="kx-note">검색 추세를 가져오지 못했습니다.</p>';
    return K.line(D.trend.series.map(function (s) { return {name: s.keyword, color: K.COL[Math.max(0, D.keywords.indexOf(s.keyword))], points: s.data}; }), {h: 240, legend: true, label: '키워드 검색 추세 비교', xfmt: function (x) { return String(x).slice(2, 7).replace('-', '.'); }}) +
      '<p class="kx-note">최근 1년 주간 네이버 검색 추세 · 선택한 키워드끼리 같은 기준(최댓값=100)으로 잰 상대값</p>'; };
  // 키워드 끌어다 놓기: K.dragKw(영역) 안의 링크·칩을 끌면 키워드가 실림, K.dropZone(대상)에 놓으면 선택 비교에 담김
  K.kwOf = function (el) { if (!el) return ''; var k = el.getAttribute && el.getAttribute('data-kw'); if (k) return K.clean(k);
    var h = el.getAttribute && el.getAttribute('href'); if (h && h.indexOf('q=') >= 0) { try { var u = new URL(h, location.href), q = u.searchParams.get('q'); if (q) return K.clean(q); } catch (e) {} }
    return K.clean((el.textContent || '').replace(/[×✓☆★＋+]/g, '')); };
  K.dragKw = function (root) { if (!root || root._dk) return; root._dk = 1;
    root.addEventListener('dragstart', function (e) { var a = e.target && e.target.closest ? e.target.closest('a,[data-kw]') : null; if (!a || !root.contains(a)) return; var k = K.kwOf(a); if (!k) return;
      try { e.dataTransfer.setData('text/x-kw', k); e.dataTransfer.setData('text/plain', k); e.dataTransfer.effectAllowed = 'copy'; } catch (x) {} document.body.classList.add('kx-dragging'); });
    root.addEventListener('dragend', function () { document.body.classList.remove('kx-dragging'); }); };
  K.dropZone = function (el) { if (!el || el._dz) return; el._dz = 1;
    el.addEventListener('dragover', function (e) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (x) {} el.classList.add('kx-drop-on'); });
    el.addEventListener('dragleave', function () { el.classList.remove('kx-drop-on'); });
    el.addEventListener('drop', function (e) { e.preventDefault(); el.classList.remove('kx-drop-on'); document.body.classList.remove('kx-dragging'); var k = '';
      try { k = e.dataTransfer.getData('text/x-kw') || ''; if (!k) { var t = e.dataTransfer.getData('text/plain') || ''; k = /^https?:/.test(t) ? K.kwOf({getAttribute: function (n) { return n === 'href' ? t : null; }, textContent: ''}) : K.clean(t); } } catch (x) {}
      if (!k) return; var r = K.cmpAdd(k); K.toast(r === 'OK' ? '‘' + k + '’ 선택 비교에 담았습니다' : K.cmpMsg(r)); }); };
  // 계정 저장(선택): 구글 로그인했을 때만 관심 목록·선택 비교를 서버(/api/user/kw)와 맞춤. 로그인 안 하면 지금처럼 이 기기에만.
  K.favSave = function (a) { save('dgb_fav', a.slice(0, 200)); };
  K.li = function () { return /(?:^|;\s*)dgb_li=1(?:;|$)/.test(document.cookie); };
  var syncT = 0, syncing = false;
  function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  K._dirty = function (k) { if (syncing || (k !== 'dgb_fav' && k !== 'dgb_cmp')) return; lset('dgb_upd', String(Date.now())); if (!K.li()) return; clearTimeout(syncT); syncT = setTimeout(K.push, 800); };
  K._out = function () { document.cookie = 'dgb_li=; Path=/; Max-Age=0; Secure; SameSite=Lax'; };
  K.push = function () { if (!K.li()) return Promise.resolve(false); var upd = +(lget('dgb_upd') || 0) || Date.now();
    return fetch('/api/user/kw', {method: 'PUT', headers: {'content-type': 'application/json'}, body: JSON.stringify({fav: K.fav(), cmp: K.cmp(), upd: upd})})
      .then(function (r) { if (r.status === 401) K._out(); if (r.ok) K.syncAt = new Date(); return r.ok; }).catch(function () { return false; }); };
  K.me = null; K.onSync = [];
  function fire(j) { K.cmpEv(); K.onSync.forEach(function (f) { try { f(j); } catch (e) {} }); }
  K.sync = function () { if (!K.li()) return Promise.resolve(null);
    return fetch('/api/user/kw', {cache: 'no-store'}).then(function (r) { if (r.status === 401) { K._out(); return null; } return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.login) return null; K.me = j; K.syncAt = new Date();
      var lupd = +(lget('dgb_upd') || 0);
      if (lget('dgb_sync_who') !== j.who) {   // 이 기기에서 이 계정과 처음 맞출 때: 서버 목록 + 이 기기 목록 합치기
        var fav = (j.fav || []).slice(), by = {}; fav.forEach(function (x) { by[x.k] = x; });
        K.fav().forEach(function (x) { var s = by[x.k]; if (!s) { fav.push(x); by[x.k] = x; } else { if (!s.memo && x.memo) s.memo = x.memo; if (s.v0 == null && x.v0 != null) { s.v0 = x.v0; s.v0at = x.v0at; } } });
        var cmp = (j.cmp || []).slice(); K.cmp().forEach(function (k) { if (cmp.indexOf(k) < 0 && cmp.length < K.CMP_MAX) cmp.push(k); });
        syncing = true; save('dgb_fav', fav.slice(0, 200)); save('dgb_cmp', cmp); syncing = false;
        lset('dgb_upd', String(Date.now())); lset('dgb_sync_who', j.who); fire(j); return K.push().then(function () { return j; });
      }
      if (j.upd > lupd) { syncing = true; save('dgb_fav', j.fav || []); save('dgb_cmp', j.cmp || []); syncing = false; lset('dgb_upd', String(j.upd)); fire(j); }
      else if (lupd > j.upd) K.push();
      return j; }).catch(function () { syncing = false; return null; }); };
  K.syncP = K.li() ? K.sync() : Promise.resolve(null);
  W.KX = K;
})(window);
