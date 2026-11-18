/* 도구박스 사진대지 (2026-11-18 Claude)
 * 현장 사진을 찍거나 고르면 목록으로 정리(촬영일시·공종·위치·내용)하고, A4 사진대지를 PDF·JPG로 만든다.
 * 사진과 입력 내용은 이 브라우저(IndexedDB)에만 저장한다. 도구박스 서버로 보내지 않는다.
 * 한글 글꼴 문제를 피하려고 쪽마다 캔버스에 그린 뒤 그림으로 PDF에 넣는다. */
(function () {
  'use strict';
  var root = document.getElementById('ps'); if (!root) return;
  var DB = 'dgb-photo-sheet', STORE = 'photos', META_KEY = 'dgb-photo-sheet-meta', MAXPX = 1600, MAXN = 300;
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
    root.innerHTML = '<div class="ps-top"><label>공사명·현장명<input id="ps-site" value="' + esc(meta.site) + '" placeholder="예: ○○빌딩 3층 인테리어 공사"></label>'
      + '<label>업체명<input id="ps-co" value="' + esc(meta.company) + '" placeholder="예: (주)○○"></label>'
      + '<label>배치<select id="ps-lay">' + lay.map(function (l) { return '<option value="' + l[0] + '"' + (meta.layout === l[0] ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select></label></div>'
      + '<div class="ps-add"><label class="ps-btn pri">사진 찍기<input type="file" accept="image/*" capture="environment" multiple hidden id="ps-cam"></label>'
      + '<label class="ps-btn">사진 고르기<input type="file" accept="image/*,.heic,.heif" multiple hidden id="ps-pick"></label>'
      + (items.length ? '<button type="button" class="ps-btn" data-a="sort">촬영 순서로 정렬</button><button type="button" class="ps-btn" data-a="sortwork">공종별로 묶기</button>' : '') + '</div>'
      + '<p class="ps-msg" role="status" aria-live="polite">' + (busy ? '사진을 정리하는 중입니다…' : items.length ? '사진 ' + items.length + '장 · 이 브라우저에만 저장됩니다.' : '현장에서 사진을 찍거나, 찍어 둔 사진을 여러 장 한 번에 고르세요. 사진은 서버로 보내지 않습니다.') + '</p>'
      + dl + (items.length ? '<ol class="ps-list">' + rows + '</ol>' : '<div class="ps-empty">아직 사진이 없습니다.<br>위의 <b>사진 찍기</b>(휴대폰 카메라) 또는 <b>사진 고르기</b>를 누르세요.</div>')
      + (items.length ? '<div class="ps-out"><button type="button" class="ps-btn pri" data-a="pdf">사진대지 PDF 받기</button><button type="button" class="ps-btn" data-a="jpg">쪽마다 JPG 받기</button><button type="button" class="ps-btn" data-a="csv">목록 엑셀(CSV) 받기</button><button type="button" class="ps-btn danger" data-a="clear">목록 비우기</button></div>' : '');
  }
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'ps-site') { meta.site = t.value; lsSet(); return; }
    if (t.id === 'ps-co') { meta.company = t.value; lsSet(); return; }
    var row = t.closest('.ps-row'); if (!row || !t.dataset.k) return;
    var it = items.find(function (x) { return x.id === row.dataset.id; }); if (!it) return;
    it[t.dataset.k] = t.value; put(it);
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'ps-lay') { meta.layout = t.value; lsSet(); return; }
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
  });
  root.addEventListener('dragover', function (e) { e.preventDefault(); });
  root.addEventListener('drop', function (e) { e.preventDefault(); addFiles(e.dataTransfer && e.dataTransfer.files); });

  // ---------- A4 쪽 그리기 (150dpi: 1240×1754) ----------
  var PW = 1240, PH = 1754, M = 60, FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
  function fit(ctx, im, x, y, w, h) {
    ctx.fillStyle = '#f3f4f6'; ctx.fillRect(x, y, w, h);
    var s = Math.min(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }
  function text(ctx, s, x, y, w, size, bold) {
    ctx.font = (bold ? '700 ' : '400 ') + size + 'px ' + FONT; ctx.fillStyle = '#111827';
    s = String(s || ''); while (s && ctx.measureText(s).width > w) s = s.slice(0, -1);
    ctx.fillText(s, x, y);
  }
  function cells(ctx, x, y, w, rows, rh, lw) {
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
    rows.forEach(function (r, k) {
      var yy = y + k * rh;
      ctx.fillStyle = '#eef1f6'; ctx.fillRect(x, yy, lw, rh); ctx.strokeRect(x, yy, lw, rh); ctx.strokeRect(x + lw, yy, w - lw, rh);
      text(ctx, r[0], x + 14, yy + rh / 2 + 9, lw - 20, 26, true); text(ctx, r[1], x + lw + 14, yy + rh / 2 + 9, w - lw - 24, 26, false);
    });
  }
  function header(ctx, page, pages) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
    text(ctx, '사 진 대 지', PW / 2 - 110, M + 52, 400, 54, true);
    text(ctx, '공사명: ' + (meta.site || ''), M, M + 112, PW - 2 * M - 220, 28, false);
    text(ctx, (meta.company || ''), M, M + 152, PW - 2 * M - 220, 28, false);
    text(ctx, page + ' / ' + pages + '쪽', PW - M - 150, M + 152, 150, 26, false);
    return M + 180;
  }
  function info(it, n) { return [['번호', String(n)], ['공종', it.work], ['위치', it.place], ['일시', it.shot], ['내용', it.note]]; }
  function drawPage(ctx, group, start, page, pages, ims) {
    var top = header(ctx, page, pages), L = meta.layout, W = PW - 2 * M, H = PH - top - M;
    if (L === '2') {
      var sh = H / 2;
      group.forEach(function (it, k) { var y = top + k * sh, ph = sh - 5 * 44 - 30; fit(ctx, ims[k], M, y, W, ph); cells(ctx, M, y + ph, W, info(it, start + k), 44, 140); });
    } else if (L === '3') {
      var sh3 = H / 3, iw = W * 0.6;
      group.forEach(function (it, k) { var y = top + k * sh3; fit(ctx, ims[k], M, y, iw, sh3 - 24); cells(ctx, M + iw, y, W - iw, info(it, start + k), (sh3 - 24) / 5, 110); });
    } else {
      var cw = W / 2, ch = H / 3;
      group.forEach(function (it, k) {
        var x = M + (k % 2) * cw, y = top + Math.floor(k / 2) * ch;
        fit(ctx, ims[k], x + 6, y, cw - 12, ch - 110);
        text(ctx, (start + k) + '. ' + [it.work, it.place].filter(Boolean).join(' · '), x + 10, y + ch - 72, cw - 20, 26, true);
        text(ctx, [it.shot, it.note].filter(Boolean).join(' · '), x + 10, y + ch - 36, cw - 20, 24, false);
      });
    }
  }
  function pagesOf() { var n = +meta.layout || 2, out = []; for (var i = 0; i < items.length; i += n) out.push(items.slice(i, i + n)); return out; }
  function fileBase() { return ('사진대지_' + (meta.site || '현장') + '_' + fmtTime(Date.now()).slice(0, 10)).replace(/[\\/:*?"<>|]+/g, '_'); }
  function render1(group, start, page, pages) {
    return Promise.all(group.map(function (it) { return toImage(it.blob); })).then(function (rs) {
      var c = document.createElement('canvas'); c.width = PW; c.height = PH;
      drawPage(c.getContext('2d'), group, start, page, pages, rs.map(function (r) { return r.im; }));
      rs.forEach(function (r) { URL.revokeObjectURL(r.u); });
      return c;
    });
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
      busy = false; msg((kind === 'pdf' ? 'PDF' : 'JPG') + ' ' + ps.length + '쪽을 저장했습니다.');
    }).catch(function (e) { busy = false; msg(e.message || '만들지 못했습니다.', true); });
  }
  function csv() {
    var q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = [['번호', '촬영일시', '공종', '위치', '내용', '원본 파일'].join(',')].concat(items.map(function (it, i) { return [i + 1, it.shot, it.work, it.place, it.note, it.name].map(q).join(','); }));
    save(new Blob(['﻿' + lines.join('\r\n')], {type: 'text/csv;charset=utf-8'}), fileBase() + '_목록.csv');
  }

  // ---------- 시작 ----------
  var m0 = lsGet(); if (m0) meta = Object.assign(meta, m0);
  render();
  openDb().then(all).then(function (list) { items = list.sort(function (a, b) { return (a.ord || 0) - (b.ord || 0); }); render(); });
  window.__dgbPhotoSheet = {exifDate: exifDate, pagesOf: pagesOf, items: function () { return items; }, meta: function () { return meta; }};
})();
