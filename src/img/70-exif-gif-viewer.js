
  // =====================================================================
  // 사진 정보(EXIF·위치) 확인·삭제
  T.exif = function () {
    var mode = 'all';
    var B = batch({
      title: '정보를 확인하거나 지울 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: '정보 지우고 저장', zip: '정보삭제',
      inspect: function (it) { try { it.t = findExif(it.u8, it.kind); it.gps = gpsOf(it.t); it.xmp = hasXmp(it.u8, it.kind); } catch (e) { it.t = null; } },
      row: function (it, li) {
        var rows = exifSummary(it.t), box = h('div', { style: 'flex-basis:100%;order:9' });
        li.style.flexWrap = 'wrap';
        if (!rows.length && !it.xmp) box.appendChild(h('span', { class: 'meta ok', text: '촬영 정보(EXIF) 없음' }));
        else {
          var tb = h('table', { class: 'yi-tbl' });
          rows.forEach(function (r) { tb.appendChild(h('tr', null, [h('th', { text: r[0] }), h('td', null, [r[1]])])); });
          if (it.xmp) tb.appendChild(h('tr', null, [h('th', { text: 'XMP 정보' }), h('td', { text: '있음 (편집 프로그램 기록 등)' })]));
          // 좌표는 글자로만 보여 줌 (외부 지도 링크 없음 — 좌표가 다른 사이트로 전송되지 않게)
          if (it.gps) {
            var ll = it.gps.lat.toFixed(6) + ', ' + it.gps.lon.toFixed(6), cpB = h('button', { class: 'yi-btn sm', type: 'button' }, ['좌표 복사']);
            cpB.onclick = function () {
              var ok = function () { cpB.textContent = '복사됨'; }, no = function () { cpB.textContent = '복사 안 됨 — 위 좌표를 직접 선택하세요'; };
              if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ll).then(ok, no); else no();
            };
            tb.appendChild(h('tr', null, [h('th', { text: '좌표 복사' }), h('td', null, [cpB])]));
          }
          box.appendChild(tb);
        }
        if (it.gps) li.insertBefore(h('span', { class: 'meta bad', text: '⚠ 위치 정보 있음' }), li.children[2] || null);
        if (it.out) box.appendChild(h('div', { class: 'meta ok', style: 'margin-top:4px', text: '→ ' + it.out.check }));
        li.appendChild(box);
      },
      process: function (it) {
        var k = it.kind;
        if (k === 'jpg' || k === 'png' || k === 'webp') {
          var out = stripMeta(it.u8, k, mode), t2 = findExif(out, k), g2 = gpsOf(t2), x2 = hasXmp(out, k);
          if (g2) throw new Error('위치 정보가 남아 있어 저장하지 않았습니다.');
          var left = exifCount(t2);
          return { blob: new Blob([out], { type: MIME[k] }), name: it.name + '_정보삭제.' + EXT[k], check: '저장본 확인: 위치 없음' + (x2 ? '' : ', XMP 없음') + (left ? ', 남은 항목 ' + left + '개' + (mode === 'all' ? '(회전 정보)' : '') : ', 촬영 정보 없음') + ' · 화질 손실 없음', left: left };
        }
        // HEIC·GIF 등은 다시 저장하면서 정보를 모두 지움
        return decode(it.f).then(function (d) {
          var c = toCanvas(d), fk = k === 'heic' ? 'jpg' : 'png';
          return encode(fk === 'jpg' ? flatten(c) : c, fk, 0.95).then(function (b) { return { blob: b, name: it.name + '_정보삭제.' + EXT[fk], check: KNAME[k] + '는 ' + KNAME[fk] + '로 다시 저장하면서 모든 정보를 지웠습니다', left: 0 }; });
        });
      },
      doneNote: function () { return mode === 'all' ? '촬영 정보·위치·편집 기록을 지웠습니다(사진이 돌아가지 않도록 회전 정보만 남김).' : '위치 정보와 제조사 메모·미리보기 썸네일을 지웠습니다(카메라·날짜는 남김).'; },
      after: function (items) { window.__yhImg = { tool: 'exif', mode: mode, outs: items.map(function (x) { return x.out ? { name: x.out.name, size: x.out.blob.size, left: x.out.left } : { err: x.err }; }) }; }
    });
    var ms = seg([['all', '모든 정보 지우기'], ['gps', '위치 정보만 지우기']], 'all', function (v) { mode = v; });
    B.opt.appendChild(h('div', { class: 'yi-opt' }, [h('div', { style: 'grid-column:1/-1' }, [h('label', { class: 'yi-lb', text: '지울 범위' }), ms])]));
    B.opt.appendChild(h('p', { class: 'yi-note', text: 'JPG·PNG·WebP는 사진을 다시 압축하지 않고 정보만 떼어내므로 화질이 그대로입니다. 사진 속 위치 좌표는 이 화면에서만 보이며 어디에도 전송되지 않습니다.' }));
  };

  // =====================================================================
  // 움짤(GIF) 만들기
  T.gif = function () {
    var U = ui(), items = [], list = h('ul', { class: 'yi-list' }), st = { w: 480, delay: 500, loop: 0, colors: 256, bg: '#ffffff' }, last = null;
    var dz = dropzone({ multiple: true, title: 'GIF로 만들 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장)', onBad: function () { U.say('사진 파일만 올릴 수 있습니다.', 'err'); }, onFiles: add });
    onPaste(add);
    var wSel = sel([['240', '가로 240px'], ['320', '가로 320px'], ['480', '가로 480px'], ['640', '가로 640px'], ['800', '가로 800px']], '480'); wSel.onchange = function () { st.w = +wSel.value; };
    var dl = slider('장면 넘김 간격', 50, 3000, 500, 50, 'ms', function (v) { st.delay = v; });
    var lp = sel([['0', '무한 반복'], ['1', '1번 재생'], ['3', '3번 반복']], '0'); lp.onchange = function () { st.loop = +lp.value; };
    var cl = sel([['256', '256색 (화질 우선)'], ['128', '128색'], ['64', '64색 (용량 우선)']], '256'); cl.onchange = function () { st.colors = +cl.value; };
    var bg = h('input', { type: 'color', value: '#ffffff', style: 'width:100%;height:38px;border:1px solid #cfd4da;border-radius:8px' }); bg.oninput = function () { st.bg = bg.value; };
    var btn = h('button', { class: 'yi-btn pri', type: 'button', disabled: true, onclick: run }, ['GIF 만들기']);
    var sv = h('button', { class: 'yi-btn', type: 'button', hidden: true, onclick: function () { if (last) save(last, 'animation.gif'); } }, ['GIF 다시 저장']);
    var out = h('div', { class: 'yi-stage yi-chk', style: 'text-align:center;padding:8px', hidden: true });
    root.appendChild(h('div', { class: 'yi-card' }, [dz, list, h('div', { class: 'yi-opt' }, [field('크기', wSel), dl, field('반복', lp), field('색상 수', cl), field('비율이 다를 때 여백 색', bg)]),
      h('p', { class: 'yi-note', text: '목록을 끌거나 ↑↓로 순서를 바꿀 수 있습니다. 크기는 첫 장의 비율을 따릅니다. 최대 100장.' }), h('div', { class: 'yi-row' }, [btn, sv]), U.bar, U.msg, U.res, out]));
    function add(fs) {
      fs.slice(0, 100 - items.length).forEach(function (f) { var it = { f: f }; items.push(it); decode(f).then(function (d) { it.d = d; it.th = thumb(d.el, d.w, d.h, 88); draw(); }, function (e) { it.err = e.message; draw(); }); });
      draw();
    }
    var dragFrom = null;
    function draw() {
      list.innerHTML = ''; btn.disabled = items.filter(function (x) { return x.d; }).length < 2;
      items.forEach(function (it, i) {
        var li = h('li', { draggable: 'true' }, [h('span', { class: 'meta', style: 'width:22px;text-align:center', text: String(i + 1) }), it.th || h('canvas', { width: 44, height: 44 }), h('span', { class: 'nm', text: it.f.name }), it.err ? h('span', { class: 'meta bad', text: it.err.slice(0, 50) }) : null,
          h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { mv(i, i - 1); } }, ['↑']), h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { mv(i, i + 1); } }, ['↓']),
          h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { items.splice(i, 1); draw(); } }, ['×'])]);
        li.addEventListener('dragstart', function () { dragFrom = i; }); li.addEventListener('dragover', function (e) { e.preventDefault(); li.classList.add('over'); });
        li.addEventListener('dragleave', function () { li.classList.remove('over'); }); li.addEventListener('drop', function (e) { e.preventDefault(); if (dragFrom != null) mv(dragFrom, i); dragFrom = null; });
        list.appendChild(li);
      });
    }
    function mv(a, b) { if (b < 0 || b >= items.length) return; var x = items.splice(a, 1)[0]; items.splice(b, 0, x); draw(); }
    function run() {
      var fr = items.filter(function (x) { return x.d; }); if (fr.length < 2) return;
      btn.disabled = true; U.done(''); U.say('GIF를 만드는 중…'); U.prog(0);
      load('gif').then(function () {
        var G = window.gifenc, enc = G.GIFEncoder(), W = st.w, H = Math.max(1, Math.round(W * fr[0].d.h / fr[0].d.w)), i = 0;
        function next() {
          if (i >= fr.length) return Promise.resolve();
          var d = fr[i].d, c = canvas(W, H), g = c.getContext('2d'), s = Math.min(W / d.w, H / d.h), dw = Math.round(d.w * s), dh = Math.round(d.h * s);
          g.fillStyle = st.bg; g.fillRect(0, 0, W, H); g.drawImage(draw2(d, dw, dh), Math.round((W - dw) / 2), Math.round((H - dh) / 2));
          var data = g.getImageData(0, 0, W, H).data, pal = G.quantize(data, st.colors), idx = G.applyPalette(data, pal);
          enc.writeFrame(idx, W, H, { palette: pal, delay: st.delay, repeat: i === 0 ? (st.loop === 0 ? 0 : st.loop === 1 ? -1 : st.loop - 1) : undefined });
          i++; U.prog(i / fr.length); return tick().then(next);
        }
        return next().then(function () {
          enc.finish(); var b = new Blob([enc.bytes()], { type: 'image/gif' }); last = b;
          save(b, 'animation.gif'); U.prog(null); U.say(''); btn.disabled = false; sv.hidden = false;
          out.hidden = false; out.innerHTML = ''; var im = h('img', { alt: '만든 GIF 미리보기', style: 'max-width:100%' }); im.src = URL.createObjectURL(b); out.appendChild(im);
          U.done('<b>완료!</b> ' + fr.length + '장면 GIF를 저장했습니다 (' + W + '×' + H + ', ' + fmt(b.size) + '). ');
          window.__yhImg = { tool: 'gif', frames: fr.length, w: W, h: H, size: b.size };
        });
      }).catch(function (e) { btn.disabled = false; U.fail(e); });
    }
    function draw2(d, w, hh) { var el = d.el; if (d.vector) el.vector = true; return drawImg(el, d.w, d.h, w, hh); }
  };
  function drawImg(el, sw, sh, w, hh) { return draw(el, sw, sh, w, hh); }

  // =====================================================================
  // 이미지 뷰어
  T.viewer = function () {
    var U = ui(), items = [], ix = 0, v = { s: 1, x: 0, y: 0, r: 0 }, bgMode = 'chk';
    var dz = dropzone({ multiple: true, title: '볼 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', sub: 'JPG·PNG·WebP·GIF·SVG·BMP·HEIC·AVIF를 열 수 있습니다. 사진은 이 기기에서만 열립니다.', onBad: function () { U.say('사진 파일만 열 수 있습니다.', 'err'); }, onFiles: add });
    onPaste(add);
    var img = h('img', { alt: '', draggable: 'false', style: 'position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;user-select:none;image-rendering:auto' });
    var stage = h('div', { class: 'yi-stage yi-chk', style: 'height:62vh;min-height:320px;cursor:grab', tabindex: '0' }, [img]);
    var cap = h('div', { style: 'font-size:14px;color:#5d6570' });
    var strip = h('div', { style: 'display:flex;gap:6px;overflow-x:auto;margin-top:10px;padding-bottom:4px' });
    var info = h('table', { class: 'yi-tbl' });
    function B(t, f, title) { return h('button', { class: 'yi-btn sm', type: 'button', title: title || t, onclick: f }, [t]); }
    var bar = h('div', { class: 'yi-row', style: 'margin-top:10px' }, [B('◀', function () { go(ix - 1); }, '이전 (←)'), B('▶', function () { go(ix + 1); }, '다음 (→)'), B('＋', function () { zoomAt(1.25); }, '확대 (+)'), B('－', function () { zoomAt(0.8); }, '축소 (-)'),
      B('화면 맞춤', fit), B('원래 크기', function () { one(); }), B('⟳ 회전', function () { v.r = (v.r + 90) % 360; fit(); }), B('배경', function () { bgMode = bgMode === 'chk' ? 'dark' : bgMode === 'dark' ? 'white' : 'chk'; paintBg(); }),
      B('전체 화면', function () { var el = stage; (el.requestFullscreen || el.webkitRequestFullscreen || function () { }).call(el); }), cap]);
    var wrap = h('div', { hidden: true }, [stage, bar, strip, h('h3', { style: 'font-size:16px;margin:16px 0 0', text: '사진 정보' }), info]);
    root.appendChild(h('div', { class: 'yi-card' }, [dz, wrap, U.msg]));
    function paintBg() { stage.className = 'yi-stage' + (bgMode === 'chk' ? ' yi-chk' : ''); stage.style.background = bgMode === 'dark' ? '#1b1e21' : bgMode === 'white' ? '#fff' : ''; }
    function add(fs) {
      var start = items.length;
      fs.forEach(function (f) { items.push({ f: f, kind: kindOf(f) }); });
      wrap.hidden = false; dz.querySelector('b').textContent = '사진 더 추가하기'; drawStrip(); go(start);
      items.forEach(function (it) { ensure(it).then(drawStrip, function () { }); });
    }
    function drawStrip() {
      strip.innerHTML = '';
      items.forEach(function (it, i) {
        var t = it.th || h('div', { style: 'width:64px;height:64px;background:#eceef1;border-radius:6px' });
        var b = h('button', { type: 'button', title: it.f.name, style: 'flex:0 0 auto;padding:0;border:2px solid ' + (i === ix ? '#d0281c' : 'transparent') + ';border-radius:8px;background:none;cursor:pointer' }, [t]);
        b.onclick = function () { go(i); }; strip.appendChild(b);
      });
    }
    function ensure(it) {
      if (it.p) return it.p;
      it.p = decode(it.f).then(function (d) {
        it.d = d; var c = thumb(d.el, d.w, d.h, 64); c.style.cssText = 'width:64px;height:64px;object-fit:contain;display:block;border-radius:6px;' + CHK; it.th = c;
        return it.f.arrayBuffer().then(function (b) { var u8 = new Uint8Array(b); try { it.t = findExif(u8, it.kind); } catch (e) { } it.dpi = readDpi(u8, it.kind); return it; });
      });
      return it.p;
    }
    function go(i) {
      if (!items.length) return; ix = (i + items.length) % items.length; var it = items[ix];
      U.say('여는 중…');
      ensure(it).then(function () {
        U.say(''); img.src = it.d.el.src; v.r = 0; drawStrip();
        cap.textContent = (ix + 1) + ' / ' + items.length + ' · ' + it.f.name;
        info.innerHTML = '';
        var rows = [['파일 이름', it.f.name], ['형식', KNAME[it.kind] + (it.kind === 'gif' ? ' (움직이는 GIF는 그대로 재생)' : '')], ['해상도', it.d.w + ' × ' + it.d.h + ' px (' + (it.d.w * it.d.h / 1e6).toFixed(1) + 'MP)'], ['용량', fmt(it.f.size)]];
        if (it.dpi) rows.push(['DPI', it.dpi.dpi + ' (' + (it.d.w / it.dpi.dpi * 2.54).toFixed(1) + '×' + (it.d.h / it.dpi.dpi * 2.54).toFixed(1) + 'cm로 인쇄)']);
        if (it.f.lastModified) rows.push(['수정한 날짜', new Date(it.f.lastModified).toLocaleString('ko-KR')]);
        rows = rows.concat(exifSummary(it.t));
        rows.forEach(function (r) { info.appendChild(h('tr', null, [h('th', { text: r[0] }), h('td', { text: String(r[1]) })])); });
        if (img.complete) fit(); else img.onload = fit;
        window.__yhImg = { tool: 'viewer', ix: ix, n: items.length, w: it.d.w, h: it.d.h, rows: rows.length };
      }).catch(function (e) { U.fail(e); });
    }
    function dims() { var it = items[ix]; if (!it || !it.d) return [1, 1]; return v.r % 180 ? [it.d.h, it.d.w] : [it.d.w, it.d.h]; }
    function apply() {
      var it = items[ix]; if (!it || !it.d) return;
      img.style.width = it.d.w + 'px'; img.style.height = it.d.h + 'px';
      var w = it.d.w, hh = it.d.h, rot = v.r, ox = rot === 90 ? hh : rot === 180 ? w : 0, oy = rot === 180 ? hh : rot === 270 ? w : 0;
      img.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.s + ') translate(' + ox + 'px,' + oy + 'px) rotate(' + rot + 'deg)';
    }
    function fit() { var d = dims(), W = stage.clientWidth, H = stage.clientHeight; v.s = Math.min(W / d[0], H / d[1], 1) * 0.98; v.x = (W - d[0] * v.s) / 2; v.y = (H - d[1] * v.s) / 2; apply(); }
    function one() { var d = dims(), W = stage.clientWidth, H = stage.clientHeight; v.s = 1; v.x = (W - d[0]) / 2; v.y = (H - d[1]) / 2; apply(); }
    function zoomAt(f, cx, cy) {
      var W = stage.clientWidth, H = stage.clientHeight; if (cx == null) { cx = W / 2; cy = H / 2; }
      var ns = Math.max(0.02, Math.min(40, v.s * f)); f = ns / v.s; v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.s = ns; apply();
    }
    stage.addEventListener('wheel', function (e) { e.preventDefault(); var r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    var pts = {}, last = null;
    stage.addEventListener('pointerdown', function (e) { stage.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; stage.style.cursor = 'grabbing'; last = null; });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return; var ids = Object.keys(pts);
      if (ids.length === 1) { v.x += e.clientX - pts[e.pointerId].x; v.y += e.clientY - pts[e.pointerId].y; pts[e.pointerId] = { x: e.clientX, y: e.clientY }; apply(); return; }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = stage.getBoundingClientRect();
      if (last) zoomAt(d / last, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); last = d;
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { stage.addEventListener(ev, function (e) { delete pts[e.pointerId]; last = null; stage.style.cursor = 'grab'; }); });
    stage.addEventListener('dblclick', function (e) { var r = stage.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
    document.addEventListener('keydown', function (e) {
      if (wrap.hidden || /input|textarea|select/i.test((e.target.tagName || ''))) return;
      if (e.key === 'ArrowLeft') go(ix - 1); else if (e.key === 'ArrowRight') go(ix + 1); else if (e.key === '+' || e.key === '=') zoomAt(1.25); else if (e.key === '-') zoomAt(0.8); else if (e.key === '0') fit(); else if (e.key === 'r' || e.key === 'R') { v.r = (v.r + 90) % 360; fit(); } else return;
      e.preventDefault();
    });
    window.addEventListener('resize', debounce(fit, 150));
    document.addEventListener('fullscreenchange', function () { setTimeout(fit, 50); });
  };
