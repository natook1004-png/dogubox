
  // 여러 파일 목록 공통 틀
  function batch(setup) {
    var U = ui(), items = [], list = h('ul', { class: 'yi-list' });
    var dz = dropzone({ multiple: true, accept: setup.accept, title: setup.title, sub: setup.sub, filter: setup.filter, onBad: function () { U.say(setup.bad || '사진 파일만 올릴 수 있습니다.', 'err'); }, onFiles: add });
    onPaste(add);
    var zipB = h('button', { class: 'yi-btn', type: 'button', hidden: true }, ['모두 저장 (ZIP)']);
    var btn = h('button', { class: 'yi-btn pri', type: 'button', disabled: true }, [setup.btn]);
    var clr = h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { items.length = 0; draw(); U.done(''); U.say(''); if (setup.changed) setup.changed(); } }, ['목록 비우기']);
    var opt = h('div'), card = h('div', { class: 'yi-card' }, [dz, list, opt, h('div', { class: 'yi-row' }, [btn, zipB, clr]), U.bar, U.msg, U.res]);
    root.appendChild(card);
    function add(fs) {
      U.done(''); U.say('');
      Promise.all(fs.map(function (f) {
        var it = { f: f, kind: kindOf(f), name: base(f.name) }; items.push(it);
        return f.arrayBuffer().then(function (b) { it.u8 = new Uint8Array(b); return setup.inspect ? setup.inspect(it) : null; }).catch(function (e) { it.err = e.message; });
      })).then(function () { draw(); if (setup.changed) setup.changed(); });
      draw();
    }
    function draw() {
      list.innerHTML = ''; btn.disabled = !items.length; zipB.hidden = items.filter(function (x) { return x.out; }).length < 2;
      items.forEach(function (it, i) {
        var li = h('li', null, [h('span', { class: 'nm', text: it.f.name, title: it.f.name }), h('span', { class: 'meta', text: KNAME[it.kind] + ' · ' + fmt(it.f.size) })]);
        if (setup.row) setup.row(it, li);
        if (it.err) li.appendChild(h('span', { class: 'meta bad', text: it.err.slice(0, 70) }));
        if (it.out) li.appendChild(h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { save(it.out.blob, it.out.name); } }, ['저장']));
        li.appendChild(h('button', { class: 'yi-btn sm', type: 'button', title: '빼기', onclick: function () { items.splice(i, 1); draw(); if (setup.changed) setup.changed(); } }, ['×']));
        list.appendChild(li);
      });
    }
    btn.onclick = function () {
      var stop = setup.before ? setup.before() : '';   // 처리 전 확인 (예: 로고 파일 없음)
      if (stop) { U.done(''); U.say(stop, 'err'); return; }
      btn.disabled = true; U.done(''); U.prog(0); U.say('처리 중…');
      var i = 0;
      function next() {
        if (i >= items.length) return Promise.resolve();
        var it = items[i++]; it.out = null; it.err = null;
        return Promise.resolve().then(function () { return setup.process(it); }).then(function (out) { it.out = out; }, function (e) { it.err = (e && e.message) || '실패'; })
          .then(function () { U.prog(i / items.length); draw(); return tick().then(next); });
      }
      next().then(function () {
        btn.disabled = false; U.prog(null); U.say('');
        var outs = items.filter(function (x) { return x.out; });
        if (setup.after) setup.after(items);
        if (!outs.length) { U.say('처리하지 못했습니다. 파일을 확인해 주세요.', 'err'); return; }
        if (outs.length === 1) { save(outs[0].out.blob, outs[0].out.name); U.done('<b>완료!</b> ' + outs[0].out.name + ' (' + fmt(outs[0].out.blob.size) + ')를 저장했습니다.' + (setup.doneNote ? ' ' + setup.doneNote(items) : '')); }
        else U.done('<b>완료!</b> ' + outs.length + '개 파일을 처리했습니다.' + (items.length > outs.length ? ' 실패 ' + (items.length - outs.length) + '개.' : '') + (setup.doneNote ? ' ' + setup.doneNote(items) : '') + ' "모두 저장 (ZIP)"을 누르세요.');
      });
    };
    zipB.onclick = function () { var outs = items.filter(function (x) { return x.out; }).map(function (x) { return x.out; }); zipAll(outs, setup.zip + '_' + outs.length + '개.zip', U).then(function () { U.prog(null); }); };
    return { U: U, items: items, opt: opt, draw: draw, card: card };
  }

  // =====================================================================
  // 사진 DPI 바꾸기 (픽셀은 그대로, 인쇄 해상도 정보만 바꿈 — 무손실)
  T.dpi = function () {
    var dpi = 300, conv = null;
    var B = batch({
      title: 'DPI를 바꿀 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: 'DPI 바꾸기', zip: 'DPI변경',
      inspect: function (it) {
        it.cur = readDpi(it.u8, it.kind);
        if (it.kind === 'jpg' || it.kind === 'png') return decode(it.f).then(function (d) { it.w = d.w; it.h = d.h; });
        return decode(it.f).then(function (d) { it.w = d.w; it.h = d.h; it.d = d; });
      },
      row: function (it, li) {
        var t = (it.cur ? '현재 ' + it.cur.dpi + 'DPI' : '현재 DPI 정보 없음(보통 72·96으로 보임)');
        if (it.w) t += ' · ' + it.w + '×' + it.h + ' → ' + (it.w / dpi * 2.54).toFixed(1) + '×' + (it.h / dpi * 2.54).toFixed(1) + 'cm';
        if (it.kind !== 'jpg' && it.kind !== 'png') t += ' · ' + (conv.checked ? 'PNG로 바꿔서 기록' : 'JPG·PNG만 가능');
        li.insertBefore(h('span', { class: 'meta', text: t }), li.children[2] || null);
      },
      process: function (it) {
        var k = it.kind, p = Promise.resolve(it.u8);
        if (k !== 'jpg' && k !== 'png') {
          if (!conv.checked) throw new Error('JPG·PNG만 DPI를 기록할 수 있습니다.');
          k = 'png'; p = (it.d ? Promise.resolve(it.d) : decode(it.f)).then(function (d) { return encode(toCanvas(d), 'png'); }).then(function (b) { return b.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); });
        }
        return p.then(function (u8) {
          var out = writeDpi(u8, k, dpi), chk = readDpi(out, k);
          if (!chk || chk.dpi !== dpi) throw new Error('DPI 기록을 확인하지 못했습니다.');
          return { blob: new Blob([out], { type: MIME[k] }), name: it.name + '_' + dpi + 'dpi.' + EXT[k], dpi: chk.dpi };
        });
      },
      doneNote: function () { return '사진의 픽셀(화질)은 그대로이고 인쇄 해상도 정보만 ' + dpi + 'DPI로 바뀌었습니다.'; },
      after: function (items) { window.__yhImg = { tool: 'dpi', dpi: dpi, outs: items.map(function (x) { return x.out ? { name: x.out.name, size: x.out.blob.size, dpi: x.out.dpi } : { err: x.err }; }) }; }
    });
    var custom = h('input', { type: 'number', min: 1, max: 65535, class: 'yi-in', value: 300, hidden: true });
    var dsg = seg([['72', '72'], ['96', '96'], ['150', '150'], ['200', '200'], ['300', '300'], ['350', '350'], ['600', '600'], ['c', '직접 입력']], '300', function (v) { custom.hidden = v !== 'c'; dpi = v === 'c' ? (+custom.value || 300) : +v; B.draw(); });
    custom.oninput = function () { dpi = Math.max(1, Math.min(65535, +custom.value || 300)); B.draw(); };
    conv = h('input', { type: 'checkbox', checked: true }); conv.onchange = B.draw;
    B.opt.appendChild(h('div', { class: 'yi-opt' }, [h('div', { style: 'grid-column:1/-1' }, [h('label', { class: 'yi-lb', text: '새 DPI (인쇄용은 보통 300)' }), dsg, custom])]));
    B.opt.appendChild(h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px' }, [conv, 'JPG·PNG가 아닌 사진(WebP·HEIC 등)은 PNG로 바꿔서 기록']));
    B.opt.appendChild(h('p', { class: 'yi-note', text: 'DPI를 바꿔도 사진의 가로·세로 픽셀과 화질은 변하지 않습니다. 인쇄할 때의 크기(cm)만 달라집니다. 파일을 다시 압축하지 않습니다.' }));
  };

  // =====================================================================
  // 사진 워터마크 (글자·로고)
  T.watermark = function () {
    var st = { type: 'text', text: '© 도구박스', size: 5, color: '#ffffff', op: 50, pos: 'br', angle: 0, margin: 3, logo: null, lsize: 20, fmt: 'same', shadow: true };
    var prevBox = h('div', { class: 'yi-stage yi-chk', style: 'text-align:center;padding:8px;min-height:120px' });
    var B = batch({
      title: '워터마크를 넣을 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: '워터마크 넣기', zip: '워터마크',
      changed: function () { preview(); },
      before: function () {
        if (st.type !== 'logo' || st.logo) return '';
        return st.logoBusy ? '로고 파일을 아직 읽는 중입니다. 미리보기에 로고가 보이면 다시 눌러 주세요.' : '로고 파일을 먼저 고르세요. 로고 없이 저장하면 워터마크가 들어가지 않습니다.';
      },
      process: function (it) {
        return decode(it.f).then(function (d) {
          var c = toCanvas(d); mark(c);
          var fk = st.fmt === 'same' ? (it.kind === 'jpg' || it.kind === 'png' || it.kind === 'webp' ? it.kind : it.kind === 'heic' ? 'jpg' : 'png') : st.fmt;
          return encode(fk === 'jpg' ? flatten(c) : c, fk, 0.92).then(function (b) { return { blob: b, name: it.name + '_워터마크.' + EXT[fk] }; });
        });
      },
      after: function (items) { window.__yhImg = { tool: 'watermark', outs: items.map(function (x) { return x.out ? { name: x.out.name, size: x.out.blob.size } : { err: x.err }; }) }; }
    });
    function mark(c) {
      var g = c.getContext('2d'), W = c.width, H = c.height, m = Math.round(Math.min(W, H) * st.margin / 100), obj;
      g.save(); g.globalAlpha = st.op / 100;
      if (st.type === 'text') {
        var fs = Math.max(8, Math.round(Math.min(W, H) * st.size / 100 * 1.6));
        g.font = '700 ' + fs + 'px -apple-system,"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
        var tw = g.measureText(st.text).width; obj = { w: tw, h: fs };
        g.fillStyle = st.color; g.textBaseline = 'middle';
        if (st.shadow) { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = Math.max(2, fs / 12); }
      } else {
        if (!st.logo) { g.restore(); return; }
        var lw = Math.round(W * st.lsize / 100), lh = Math.round(lw * st.logo.h / st.logo.w); obj = { w: lw, h: lh };
      }
      function put(cx, cy) {
        g.save(); g.translate(cx, cy); g.rotate(st.angle * Math.PI / 180);
        if (st.type === 'text') g.fillText(st.text, -obj.w / 2, 0); else g.drawImage(st.logo.el, -obj.w / 2, -obj.h / 2, obj.w, obj.h);
        g.restore();
      }
      if (st.pos === 'tile') {
        var sx = obj.w * 1.8 + m * 2, sy = obj.h * 3.2 + m;
        for (var y = sy / 2, r = 0; y < H + sy; y += sy, r++) for (var x = (r % 2 ? sx / 2 : 0); x < W + sx; x += sx) put(x, y);
      } else {
        var p = st.pos, cx = p.indexOf('l') === 1 ? m + obj.w / 2 : p.indexOf('r') === 1 ? W - m - obj.w / 2 : W / 2, cy = p[0] === 't' ? m + obj.h / 2 : p[0] === 'b' ? H - m - obj.h / 2 : H / 2;
        put(cx, cy);
      }
      g.restore();
    }
    var pv = debounce(preview, 80);
    function preview() {
      var it = B.items[0]; prevBox.innerHTML = '';
      if (!it) { prevBox.appendChild(h('span', { style: 'color:#5d6570;font-size:14px;line-height:100px', text: '사진을 올리면 첫 장에 미리 보여 줍니다.' })); return; }
      (it.pd ? Promise.resolve(it.pd) : decode(it.f).then(function (d) { it.pd = d; return d; })).then(function (d) {
        var c = toCanvas(d, 1000); mark(c); c.style.maxWidth = '100%'; c.style.maxHeight = '420px'; prevBox.innerHTML = ''; prevBox.appendChild(c);
      }).catch(function () { });
    }
    var typeSeg = seg([['text', '글자'], ['logo', '로고 이미지']], 'text', function (v) { st.type = v; tBox.hidden = v !== 'text'; lBox.hidden = v !== 'logo'; pv(); });
    var txt = h('input', { type: 'text', class: 'yi-in', value: st.text }); txt.oninput = function () { st.text = txt.value; pv(); };
    var col = h('input', { type: 'color', value: st.color, style: 'width:100%;height:38px;border:1px solid #cfd4da;border-radius:8px' }); col.oninput = function () { st.color = col.value; pv(); };
    var size = slider('글자 크기', 1, 20, st.size, 1, '', function (v) { st.size = v; pv(); });
    var logoIn = h('input', { type: 'file', accept: 'image/*', class: 'yi-in' });
    logoIn.onchange = function () { var f = logoIn.files[0]; if (!f) return; st.logoBusy = true; decode(f).then(function (d) { st.logoBusy = false; st.logo = { el: toCanvas(d, 2000), w: d.w, h: d.h }; st.logo.w = st.logo.el.width; st.logo.h = st.logo.el.height; B.U.say(''); pv(); }, function (e) { st.logoBusy = false; B.U.say('로고 파일을 열지 못했습니다. ' + ((e && e.message) || ''), 'err'); }); };
    var lsize = slider('로고 크기 (사진 가로 대비)', 3, 80, st.lsize, 1, '%', function (v) { st.lsize = v; pv(); });
    var op = slider('불투명도', 5, 100, st.op, 1, '%', function (v) { st.op = v; pv(); });
    var ang = slider('기울기', -60, 60, 0, 5, '°', function (v) { st.angle = v; pv(); });
    var mg = slider('가장자리 여백', 0, 15, st.margin, 1, '%', function (v) { st.margin = v; pv(); });
    var posSeg = seg([['tl', '↖'], ['tc', '↑'], ['tr', '↗'], ['ml', '←'], ['mc', '가운데'], ['mr', '→'], ['bl', '↙'], ['bc', '↓'], ['br', '↘'], ['tile', '바둑판 반복']], 'br', function (v) { st.pos = v; pv(); });
    var fmtSel = sel([['same', '같은 형식'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'same'); fmtSel.onchange = function () { st.fmt = fmtSel.value; };
    var tBox = h('div', { style: 'display:contents' }, [field('글자', txt), field('색', col), size]);
    var lBox = h('div', { style: 'display:contents', hidden: true }, [field('로고 파일 (투명 PNG 추천)', logoIn), lsize]);
    B.opt.appendChild(h('div', { class: 'yi-opt' }, [field('종류', typeSeg), tBox, lBox, op, ang, mg, h('div', { style: 'grid-column:1/-1' }, [h('label', { class: 'yi-lb', text: '위치' }), posSeg]), field('저장 형식', fmtSel)]));
    B.opt.appendChild(prevBox); preview();
  };
