/* 도구박스 사진대지 (2026-11-18 Claude)
 * 현장 사진을 찍거나 고르면 목록으로 정리(촬영일시·공종·위치·내용)하고, A4 사진대지를 PDF·JPG로 만든다.
 * 사진과 입력 내용은 이 브라우저(IndexedDB)에만 저장한다. 도구박스 서버로 보내지 않는다.
 * 한글 글꼴 문제를 피하려고 쪽마다 캔버스에 그린 뒤 그림으로 PDF에 넣는다. */
(function () {
  'use strict';
  var root = document.getElementById('ps'); if (!root) return;
  var LINK = null, DB = 'dgb-photo-sheet', STORE = 'photos', META_KEY = 'dgb-photo-sheet-meta', MAXPX = 1600, MAXN = 300;
  var CDN = {
    jspdf: ['https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js', 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3'],
    heic: ['https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js', 'sha384-OTofQ0MEeiSgh62havBcemCIK0gqj809wX6UA0uPISNMRnR6NZyCdGzX3SbLrgwL']
  };
  var items = [], meta = {site: '', company: '', layout: '2'}, busy = false, db = null, loaded = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function load(k) {
    if (loaded[k]) return loaded[k];
    loaded[k] = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = CDN[k][0]; s.integrity = CDN[k][1]; s.crossOrigin = 'anonymous';
      s.onload = ok; s.onerror = function () { loaded[k] = null; no(new Error('라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요.')); };
      document.head.appendChild(s);
    });
    return loaded[k];
  }
  function lsGet() { try { return JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch (e) { return null; } }
  function lsSet() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }

  // ---------- IndexedDB (사진 저장, 없으면 메모리만) ----------
  function openDb() {
    return new Promise(function (ok) {
      try {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore(STORE, {keyPath: 'id'}); };
        r.onsuccess = function () { db = r.result; ok(); };
        r.onerror = function () { db = null; ok(); };
      } catch (e) { db = null; ok(); }
    });
  }
  function tx(mode) { return db.transaction(STORE, mode).objectStore(STORE); }
  function put(it) { if (!db) return Promise.resolve(); return new Promise(function (ok) { var r = tx('readwrite').put(it); r.onsuccess = r.onerror = function () { ok(); }; }); }
  function del(id) { if (!db) return Promise.resolve(); return new Promise(function (ok) { var r = tx('readwrite').delete(id); r.onsuccess = r.onerror = function () { ok(); }; }); }
  function all() { if (!db) return Promise.resolve([]); return new Promise(function (ok) { var r = tx('readonly').getAll(); r.onsuccess = function () { ok(r.result || []); }; r.onerror = function () { ok([]); }; }); }
  function saveOrder() { items.forEach(function (it, i) { it.ord = i; put(it); }); }

  // ---------- 촬영일시: JPEG EXIF DateTimeOriginal (없으면 파일 수정 시각) ----------
  function exifDate(buf) {
    try {
      var v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return '';
      var o = 2;
      while (o + 4 < v.byteLength) {
        var mk = v.getUint16(o), len = v.getUint16(o + 2);
        if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiffDate(v, o + 10);
        if ((mk & 0xFF00) !== 0xFF00) break;
        o += 2 + len;
      }
    } catch (e) {}
    return '';
  }
  function tiffDate(v, t) {
    var le = v.getUint16(t) === 0x4949, g16 = function (p) { return v.getUint16(p, le); }, g32 = function (p) { return v.getUint32(p, le); };
    function str(p, n) { var s = ''; for (var i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; }
    function find(ifd, tag) { var n = g16(t + ifd); for (var i = 0; i < n; i++) { var e = t + ifd + 2 + i * 12; if (g16(e) === tag) return e; } return 0; }
    var ifd0 = g32(t + 4), exifP = find(ifd0, 0x8769), d = '';
    if (exifP) { var sub = g32(exifP + 8), e = find(sub, 0x9003); if (e) d = str(t + g32(e + 8), 20); }
    if (!d) { var e2 = find(ifd0, 0x0132); if (e2) d = str(t + g32(e2 + 8), 20); }
    var m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(d);
    return m ? m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] : '';
  }
  function fmtTime(ms) { var d = new Date(ms + 9 * 3600e3); return d.toISOString().slice(0, 16).replace('T', ' '); }

  // ---------- 사진 읽기·줄이기 ----------
  function toImage(blob) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { ok({im: im, u: u}); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('사진을 열 수 없습니다')); };
      im.src = u;
    });
  }
  function shrink(blob) {
    return toImage(blob).then(function (r) {
      var w = r.im.naturalWidth, h = r.im.naturalHeight, s = Math.min(1, MAXPX / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
      c.getContext('2d').drawImage(r.im, 0, 0, c.width, c.height); URL.revokeObjectURL(r.u);
      return new Promise(function (ok) { c.toBlob(function (b) { ok({blob: b, w: c.width, h: c.height}); }, 'image/jpeg', 0.85); });
    });
  }
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []).filter(function (f) { return /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name); });
    if (!files.length) return;
    if (items.length + files.length > MAXN) { msg('사진은 한 번에 ' + MAXN + '장까지 정리할 수 있습니다.', true); files = files.slice(0, Math.max(0, MAXN - items.length)); }
    busy = true; render();
    var last = items.length ? items[items.length - 1] : null, done = 0;
    var chain = Promise.resolve();
    files.forEach(function (f) {
      chain = chain.then(function () {
        return f.slice(0, 256 * 1024).arrayBuffer().then(function (buf) {
          var shot = exifDate(buf) || fmtTime(f.lastModified || Date.now());
          var src = /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type)
            ? load('heic').then(function () { return window.heic2any({blob: f, toType: 'image/jpeg', quality: 0.9}); }).then(function (b) { return Array.isArray(b) ? b[0] : b; })
            : Promise.resolve(f);
          return src.then(shrink).then(function (s) {
            var it = {id: uid(), blob: s.blob, w: s.w, h: s.h, shot: shot, name: f.name, work: last ? last.work : '', place: last ? last.place : '', note: '', ord: items.length};
            items.push(it); last = it; done++; msg('사진 ' + done + '/' + files.length + '장 정리 중…');
            return put(it);
          });
        }).catch(function (e) { msg(f.name + ': ' + e.message, true); });
      });
    });
    chain.then(function () { busy = false; msg(done + '장을 목록에 넣었습니다. 공종·위치·내용을 적고 사진대지를 만드세요.'); render(); });
  }

  // ---------- 화면 ----------
  var thumbs = {};
  function thumb(it) { if (!thumbs[it.id]) thumbs[it.id] = URL.createObjectURL(it.blob); return thumbs[it.id]; }
  function msg(t, bad) { var m = root.querySelector('.ps-msg'); if (m) { m.textContent = t; m.className = 'ps-msg' + (bad ? ' bad' : ''); } }
  function works() { var s = {}; items.forEach(function (it) { if (it.work) s[it.work] = 1; }); return Object.keys(s); }
  function places() { var s = {}; items.forEach(function (it) { if (it.place) s[it.place] = 1; }); return Object.keys(s); }
  function render() {
    var lay = [['2', '한 장에 2장 (사진 크게)'], ['3', '한 장에 3장 (사진 + 설명 옆)'], ['6', '한 장에 6장 (요약)']];
    var dl = '<datalist id="ps-work">' + works().map(function (w) { return '<option value="' + esc(w) + '">'; }).join('') + '</datalist>'
      + '<datalist id="ps-place">' + places().map(function (w) { return '<option value="' + esc(w) + '">'; }).join('') + '</datalist>';
    var rows = items.map(function (it, i) {
      return '<li class="ps-row" data-id="' + it.id + '"><span class="ps-no">' + (i + 1) + '</span><img src="' + thumb(it) + '" alt="' + (i + 1) + '번 사진" loading="lazy">'
        + '<div class="ps-f"><label>촬영일시<input data-k="shot" value="' + esc(it.shot) + '" inputmode="numeric"></label>'
        + '<label>공종<input data-k="work" list="ps-work" placeholder="예: 경량철골 천장" value="' + esc(it.work) + '"></label>'
        + '<label>위치<input data-k="place" list="ps-place" placeholder="예: 3층 복도" value="' + esc(it.place) + '"></label>'
        + '<label class="wide">내용<input data-k="note" placeholder="예: 앵커 설치 전 / 시공 후" value="' + esc(it.note) + '"></label></div>'
        + '<div class="ps-b"><button type="button" data-a="up" aria-label="' + (i + 1) + '번 위로"' + (i ? '' : ' disabled') + '>↑</button><button type="button" data-a="down" aria-label="' + (i + 1) + '번 아래로"' + (i < items.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" data-a="del" aria-label="' + (i + 1) + '번 빼기">×</button></div></li>';
    }).join('');
    root.innerHTML = (LINK ? '<p class="ps-link">장부 거래처 <b>' + esc(LINK.pname || '') + '</b> 기록에 남깁니다 (PDF·JPG로 저장할 때 날짜·현장·사진 수만, 사진은 이 브라우저에만). <button type="button" class="ps-btn" data-a="unlink">연결 끊기</button></p>' : '') + '<div class="ps-top"><label>공사명·현장명<input id="ps-site" value="' + esc(meta.site) + '" placeholder="예: ○○빌딩 3층 인테리어 공사"></label>'
      + '<label>업체명<input id="ps-co" value="' + esc(meta.company) + '" placeholder="예: (주)○○"></label>'
      + '<label>배치<select id="ps-lay">' + lay.map(function (l) { return '<option value="' + l[0] + '"' + (meta.layout === l[0] ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select></label></div>'
      + '<div class="ps-add"><label class="ps-btn pri">사진 찍기<input type="file" accept="image/*" capture="environment" multiple hidden id="ps-cam"></label>'
      + '<label class="ps-btn">사진 고르기<input type="file" accept="image/*,.heic,.heif" multiple hidden id="ps-pick"></label>'
      + (items.length ? '<button type="button" class="ps-btn" data-a="sort">촬영 순서로 정렬</button><button type="button" class="ps-btn" data-a="sortwork">공종별로 묶기</button>' : '') + '</div>'
      + '<p class="ps-msg" role="status" aria-live="polite">' + (busy ? '사진을 정리하는 중입니다…' : items.length ? '사진 ' + items.length + '장 · 이 브라우저에만 저장됩니다.' : '현장에서 사진을 찍거나, 찍어 둔 사진을 여러 장 한 번에 고르세요. 복사한 사진은 Ctrl+V로 붙여넣어도 됩니다. 사진은 서버로 보내지 않습니다.') + '</p>'
      + dl + (items.length ? '<ol class="ps-list">' + rows + '</ol>' : '<div class="ps-empty">아직 사진이 없습니다.<br>위의 <b>사진 찍기</b>(휴대폰 카메라) 또는 <b>사진 고르기</b>를 누르거나, 복사한 사진을 <b>Ctrl+V</b>로 붙여넣으세요.</div>')
      + (items.length ? '<section class="ps-pv" aria-live="polite"></section>' : '')
      + (items.length ? '<div class="ps-out"><button type="button" class="ps-btn pri" data-a="pdf">사진대지 PDF 받기</button><button type="button" class="ps-btn" data-a="jpg">쪽마다 JPG 받기</button><button type="button" class="ps-btn" data-a="csv">목록 엑셀(CSV) 받기</button><button type="button" class="ps-btn danger" data-a="clear">목록 비우기</button></div>' : '');
    if (items.length && !busy) preview();
  }
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'ps-site') { meta.site = t.value; lsSet(); preview(); return; }
    if (t.id === 'ps-co') { meta.company = t.value; lsSet(); preview(); return; }
    var row = t.closest('.ps-row'); if (!row || !t.dataset.k) return;
    var it = items.find(function (x) { return x.id === row.dataset.id; }); if (!it) return;
    it[t.dataset.k] = t.value; put(it); preview();
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'ps-lay') { meta.layout = t.value; lsSet(); preview(); return; }
    if (t.id === 'ps-cam' || t.id === 'ps-pick') { addFiles(t.files); t.value = ''; }
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b || busy) return;
    var a = b.dataset.a, row = b.closest('.ps-row'), i = row ? items.findIndex(function (x) { return x.id === row.dataset.id; }) : -1;
    if (a === 'up' && i > 0) { items.splice(i - 1, 0, items.splice(i, 1)[0]); saveOrder(); render(); }
    else if (a === 'down' && i >= 0 && i < items.length - 1) { items.splice(i + 1, 0, items.splice(i, 1)[0]); saveOrder(); render(); }
    else if (a === 'del' && i >= 0) { var x = items.splice(i, 1)[0]; if (thumbs[x.id]) URL.revokeObjectURL(thumbs[x.id]); delete thumbs[x.id]; del(x.id); saveOrder(); render(); }
    else if (a === 'sort') { items.sort(function (p, q) { return String(p.shot).localeCompare(String(q.shot)); }); saveOrder(); render(); }
    else if (a === 'sortwork') { var first = {}; items.forEach(function (x, k) { if (!(x.work in first)) first[x.work] = k; }); items.sort(function (p, q) { return first[p.work] - first[q.work] || String(p.shot).localeCompare(String(q.shot)); }); saveOrder(); render(); }
    else if (a === 'clear') { if (!confirm('목록의 사진 ' + items.length + '장을 이 브라우저에서 지울까요? 원본 사진은 휴대폰·PC에 그대로 남습니다.')) return; items.forEach(function (x) { del(x.id); if (thumbs[x.id]) URL.revokeObjectURL(thumbs[x.id]); }); items = []; thumbs = {}; render(); }
    else if (a === 'pdf' || a === 'jpg') out(a);
    else if (a === 'csv') csv();
    else if (a === 'unlink') { LINK = null; try { localStorage.removeItem('dgb-ps-link'); } catch (e) {} render(); }
  });
  root.addEventListener('dragover', function (e) { e.preventDefault(); });
  root.addEventListener('drop', function (e) { e.preventDefault(); addFiles(e.dataTransfer && e.dataTransfer.files); });

  // ---------- A4 쪽 그리기 (200dpi: 1654×2339) — 관공서·원청 제출용 표 양식 ----------
  var PW = 1654, PH = 2339, M = 96, FONT = '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
  var INK = '#111111', HEAD = '#eef0f3', LINE = 2, OUT = 4;
  function font(ctx, size, bold) { ctx.font = (bold ? '700 ' : '400 ') + size + 'px ' + FONT; }
  function clip1(ctx, s, w) { s = String(s == null ? '' : s); if (ctx.measureText(s).width <= w) return s; while (s && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
  function lines(ctx, s, w, max) { // 한글은 글자 단위로 줄바꿈
    var out = [], cur = ''; String(s == null ? '' : s).replace(/\s+/g, ' ').trim().split('').forEach(function (ch) { if (ctx.measureText(cur + ch).width > w && cur) { out.push(cur); cur = ch.trim() ? ch : ''; } else cur += ch; });
    if (cur) out.push(cur);
    if (out.length > max) { out = out.slice(0, max); out[max - 1] = clip1(ctx, out[max - 1] + '…', w); }
    return out;
  }
  function box(ctx, x, y, w, h, fill, lw) { if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); } ctx.strokeStyle = INK; ctx.lineWidth = lw || LINE; ctx.strokeRect(x, y, w, h); }
  function label(ctx, s, x, y, w, h, size) { box(ctx, x, y, w, h, HEAD); font(ctx, size, true); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(clip1(ctx, s, w - 12), x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left'; }
  function value(ctx, s, x, y, w, h, size, maxLines) {
    box(ctx, x, y, w, h); font(ctx, size, false); ctx.fillStyle = INK; ctx.textBaseline = 'middle';
    var ls = lines(ctx, s, w - 28, maxLines || 1), lh = size * 1.35, y0 = y + h / 2 - (ls.length - 1) * lh / 2 + 1;
    ls.forEach(function (t, i) { ctx.fillText(t, x + 14, y0 + i * lh); });
  }
  function photo(ctx, im, x, y, w, h) {
    box(ctx, x, y, w, h, '#ffffff');
    var pad = 10, s = Math.min((w - 2 * pad) / im.naturalWidth, (h - 2 * pad) / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function header(ctx, page, pages) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
    font(ctx, 64, true); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    var t = '사 진 대 지'; ctx.fillText(t, PW / 2, M + 66);
    var tw = ctx.measureText(t).width; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(PW / 2 - tw / 2 - 20, M + 90); ctx.lineTo(PW / 2 + tw / 2 + 20, M + 90); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(PW / 2 - tw / 2 - 20, M + 98); ctx.lineTo(PW / 2 + tw / 2 + 20, M + 98); ctx.stroke();
    ctx.textAlign = 'left';
    var y = M + 136, W = PW - 2 * M, rh = 66, lw = 200, pw = 150, pv = 190;
    label(ctx, '공 사 명', M, y, lw, rh, 28); value(ctx, meta.site, M + lw, y, W - lw, rh, 28);
    label(ctx, '업 체 명', M, y + rh, lw, rh, 28); value(ctx, meta.company, M + lw, y + rh, W - lw - pw - pv, rh, 28);
    label(ctx, '쪽', M + W - pw - pv, y + rh, pw, rh, 28); value(ctx, page + ' / ' + pages, M + W - pv, y + rh, pv, rh, 28);
    box(ctx, M, y, W, rh * 2, null, OUT);
    return y + rh * 2 + 36;
  }
  function drawPage(ctx, group, start, page, pages, ims) {
    var top = header(ctx, page, pages), L = meta.layout, W = PW - 2 * M, H = PH - top - M;
    if (L === '2') {
      var gap = 36, bh = (H - gap) / 2, rh = 64, lw = 150, vw = (W - 3 * lw) / 3;
      group.forEach(function (it, k) {
        var y = top + k * (bh + gap), ph = bh - rh * 2, n = start + k;
        photo(ctx, ims[k], M, y, W, ph);
        var r1 = y + ph, r2 = r1 + rh;
        label(ctx, '번 호', M, r1, lw, rh, 27); value(ctx, String(n), M + lw, r1, vw, rh, 27);
        label(ctx, '공 종', M + lw + vw, r1, lw, rh, 27); value(ctx, it.work, M + 2 * lw + vw, r1, vw, rh, 27);
        label(ctx, '위 치', M + 2 * lw + 2 * vw, r1, lw, rh, 27); value(ctx, it.place, M + 3 * lw + 2 * vw, r1, vw, rh, 27);
        label(ctx, '일 시', M, r2, lw, rh, 27); value(ctx, it.shot, M + lw, r2, vw, rh, 27);
        label(ctx, '내 용', M + lw + vw, r2, lw, rh, 27); value(ctx, it.note, M + 2 * lw + vw, r2, W - 2 * lw - vw, rh, 27);
        box(ctx, M, y, W, bh, null, OUT);
      });
    } else if (L === '3') {
      var gap3 = 30, bh3 = (H - 2 * gap3) / 3, pw3 = Math.round(W * 0.6), tw3 = W - pw3, lw3 = 132, rh3 = Math.round(bh3 / 6);
      group.forEach(function (it, k) {
        var y = top + k * (bh3 + gap3), x = M + pw3;
        photo(ctx, ims[k], M, y, pw3, bh3);
        [['번 호', String(start + k)], ['공 종', it.work], ['위 치', it.place], ['일 시', it.shot]].forEach(function (r, j) { label(ctx, r[0], x, y + j * rh3, lw3, rh3, 26); value(ctx, r[1], x + lw3, y + j * rh3, tw3 - lw3, rh3, 26); });
        var ny = y + 4 * rh3, nh = bh3 - 4 * rh3;
        label(ctx, '내 용', x, ny, lw3, nh, 26); value(ctx, it.note, x + lw3, ny, tw3 - lw3, nh, 26, 3);
        box(ctx, M, y, W, bh3, null, OUT);
      });
    } else {
      var gx = 28, gy = 28, cw = (W - gx) / 2, ch = (H - 2 * gy) / 3, rh6 = 56, lw6 = 104;
      group.forEach(function (it, k) {
        var x = M + (k % 2) * (cw + gx), y = top + Math.floor(k / 2) * (ch + gy), ph = ch - 2 * rh6;
        photo(ctx, ims[k], x, y, cw, ph);
        var r1 = y + ph, half = (cw - 2 * lw6) / 2;
        label(ctx, '번호', x, r1, lw6, rh6, 24); value(ctx, String(start + k), x + lw6, r1, half, rh6, 24);
        label(ctx, '공종', x + lw6 + half, r1, lw6, rh6, 24); value(ctx, it.work, x + 2 * lw6 + half, r1, half, rh6, 24);
        label(ctx, '위치·내용', x, r1 + rh6, lw6 + 40, rh6, 22); value(ctx, [it.place, it.note].filter(Boolean).join(' · '), x + lw6 + 40, r1 + rh6, cw - lw6 - 40, rh6, 24);
        box(ctx, x, y, cw, ch, null, OUT);
      });
    }
    font(ctx, 20, false); ctx.fillStyle = '#6b7280'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'right';
    ctx.fillText('dogubox.kr 사진대지', PW - M, PH - M / 2); ctx.textAlign = 'left';
  }
  function pagesOf() { var n = +meta.layout || 2, out = []; for (var i = 0; i < items.length; i += n) out.push(items.slice(i, i + n)); return out; }
  function fileBase() { return ('사진대지_' + (meta.site || '현장') + '_' + fmtTime(Date.now()).slice(0, 10)).replace(/[\\/:*?"<>|]+/g, '_'); }
  function render1(group, start, page, pages, scale) {
    return Promise.all(group.map(function (it) { return toImage(it.blob); })).then(function (rs) {
      var s = scale || 1, c = document.createElement('canvas'); c.width = Math.round(PW * s); c.height = Math.round(PH * s);
      var ctx = c.getContext('2d'); ctx.scale(s, s);
      drawPage(ctx, group, start, page, pages, rs.map(function (r) { return r.im; }));
      rs.forEach(function (r) { URL.revokeObjectURL(r.u); });
      return c;
    });
  }
  // ---------- 미리보기 (입력이 멈추고 0.6초 뒤 다시 그림, 앞 4쪽) ----------
  var pvTimer = null, pvTok = 0;
  function preview() {
    clearTimeout(pvTimer);
    pvTimer = setTimeout(function () {
      var el = root.querySelector('.ps-pv'); if (!el) return;
      var ps = pagesOf(), n = +meta.layout || 2, tok = ++pvTok, show = ps.slice(0, 4);
      if (!ps.length) { el.innerHTML = ''; return; }
      var chain = Promise.resolve(), cv = [];
      show.forEach(function (g, p) { chain = chain.then(function () { return render1(g, p * n + 1, p + 1, ps.length, 0.42); }).then(function (c) { cv.push(c); }); });
      chain.then(function () {
        if (tok !== pvTok) return;
        el.innerHTML = '<div class="ps-pvh"><b>미리보기</b><span>' + ps.length + '쪽' + (ps.length > 4 ? ' · 앞 4쪽만 보여 줍니다' : '') + ' · 받는 파일은 더 선명합니다</span></div><div class="ps-pvg"></div>';
        var g = el.querySelector('.ps-pvg');
        cv.forEach(function (c, i) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', (i + 1) + '쪽 미리보기'); g.appendChild(c); });
      });
    }, 600);
  }
  function save(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function out(kind) {
    if (!items.length) return;
    busy = true; msg('사진대지를 만드는 중입니다…');
    var ps = pagesOf(), n = +meta.layout || 2, chain = Promise.resolve(), pdf = null;
    var pre = kind === 'pdf' ? load('jspdf').then(function () { pdf = new window.jspdf.jsPDF({unit: 'mm', format: 'a4', compress: true}); }) : Promise.resolve();
    pre.then(function () {
      ps.forEach(function (g, p) {
        chain = chain.then(function () { return render1(g, p * n + 1, p + 1, ps.length); }).then(function (c) {
          msg('쪽 ' + (p + 1) + '/' + ps.length + ' 만드는 중…');
          if (kind === 'pdf') { if (p) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297); }
          else return new Promise(function (ok) { c.toBlob(function (b) { save(b, fileBase() + '_' + (p + 1) + '쪽.jpg'); setTimeout(ok, 350); }, 'image/jpeg', 0.9); });
        });
      });
      return chain;
    }).then(function () {
      if (kind === 'pdf') pdf.save(fileBase() + '.pdf');
      busy = false; var logged = LINK ? psLog(kind, ps.length) : false; msg((kind === 'pdf' ? 'PDF' : 'JPG') + ' ' + ps.length + '쪽을 저장했습니다.' + (logged ? ' 장부의 ' + LINK.pname + ' 기록에도 남겼습니다(장부 화면을 열면 반영).' : ''));
    }).catch(function (e) { busy = false; msg(e.message || '만들지 못했습니다.', true); });
  }
  function csv() {
    var q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = [['번호', '촬영일시', '공종', '위치', '내용', '원본 파일'].join(',')].concat(items.map(function (it, i) { return [i + 1, it.shot, it.work, it.place, it.note, it.name].map(q).join(','); }));
    save(new Blob(['﻿' + lines.join('\r\n')], {type: 'text/csv;charset=utf-8'}), fileBase() + '_목록.csv');
  }

  // ---------- 장부 거래처 연결 (2026-11-19): 장부에서 [사진대지]로 열면 저장할 때 기록을 남긴다 ----------
  function psLog(kind, pages) {
    try {
      var log = JSON.parse(localStorage.getItem('dgb-ps-log') || '[]'); if (!Array.isArray(log)) log = [];
      var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      log.push({id: 'G' + Date.now().toString(36), at: d.toISOString().slice(0, 10), pid: LINK.pid || '', sid: LINK.sid || '', pname: LINK.pname, site: meta.site || '', n: items.length, pages: pages, kind: kind});
      localStorage.setItem('dgb-ps-log', JSON.stringify(log.slice(-50))); return true;
    } catch (e) { return false; }
  }

  // ---------- 시작 ----------
  var m0 = lsGet(); if (m0) meta = Object.assign(meta, m0);
  if (location.hash === '#ledger') {
    try { var lk = JSON.parse(localStorage.getItem('dgb-ps-link') || 'null'); if (lk && (lk.pid || lk.sid) && Date.now() - (lk.at || 0) < 864e5) { LINK = lk; if (lk.site) { meta.site = lk.site; lsSet(); } } } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  render();
  openDb().then(all).then(function (list) { items = list.sort(function (a, b) { return (a.ord || 0) - (b.ord || 0); }); render(); });
  window.__dgbPhotoSheet = {exifDate: exifDate, pagesOf: pagesOf, items: function () { return items; }, meta: function () { return meta; }};
})();
