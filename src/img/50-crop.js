
  // =====================================================================
  // 사진 자르기·회전·반전
  T.crop = function () {
    singleImage({
      title: '자를 사진을 여기로 끌어오거나 눌러서 선택하세요',
      ready: function (cur, body, U) {
        var src = toCanvas(cur.d, 8000), box = { x: 0, y: 0, w: src.width, h: src.height }, ratio = 0, shape = 'rect';
        var cv = canvas(10, 10), ov = h('div', { style: 'position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.45);cursor:move;touch-action:none' });
        var HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'], CUR = { nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw', n: 'ns', s: 'ns', e: 'ew', w: 'ew' };
        HANDLES.forEach(function (k) {
          var s = 'position:absolute;width:16px;height:16px;background:#fff;border:2px solid #d0281c;border-radius:50%;cursor:' + CUR[k] + '-resize;';
          s += (k.indexOf('n') >= 0 ? 'top:-9px;' : k.indexOf('s') >= 0 ? 'bottom:-9px;' : 'top:calc(50% - 8px);') + (k.indexOf('w') >= 0 ? 'left:-9px;' : k.indexOf('e') >= 0 ? 'right:-9px;' : 'left:calc(50% - 8px);');
          ov.appendChild(h('i', { 'data-h': k, style: s }));
        });
        var circ = h('div', { style: 'position:absolute;inset:0;border-radius:50%;border:2px dashed rgba(255,255,255,.9);pointer-events:none', hidden: true }); ov.appendChild(circ);
        var wrap = h('div', { style: 'position:relative;display:inline-block;max-width:100%;line-height:0' }, [cv, ov]);
        var stage = h('div', { class: 'yi-stage', style: 'text-align:center;background:#2b2f33;padding:10px' }, [wrap]);
        var sizeTxt = h('b', { style: 'font-size:14px' });
        var rat = seg([['0', '자유'], ['1', '1:1'], ['1.3333', '4:3'], ['0.75', '3:4'], ['1.7778', '16:9'], ['0.5625', '9:16'], ['0.7778', '여권 35×45'], ['0.75', '증명 3×4']].map(function (x, i) { return [x[0] + (i === 7 ? 'b' : ''), x[1]]; }), '0', function (v) { ratio = parseFloat(v) || 0; if (ratio) fitRatio(); show(); });
        var shp = seg([['rect', '사각형'], ['circle', '원형 (PNG)']], 'rect', function (v) { shape = v; circ.hidden = v !== 'circle'; if (v === 'circle' && !ratio) { rat.set('1'); ratio = 1; fitRatio(); } show(); });
        var outSel = sel([['same', '같은 형식'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'same');
        function rot(dir) { var c = canvas(src.height, src.width), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2); src = c; reset(); }
        function flip(hz) { var c = canvas(src.width, src.height), g = c.getContext('2d'); if (hz) { g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); } g.drawImage(src, 0, 0); src = c; paintSrc(); show(); }
        body.appendChild(h('div', { class: 'yi-row', style: 'margin-top:0' }, [
          h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { rot(-1); } }, ['⟲ 왼쪽으로']), h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { rot(1); } }, ['⟳ 오른쪽으로']),
          h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { flip(true); } }, ['좌우 반전']), h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { flip(false); } }, ['상하 반전']),
          h('button', { class: 'yi-btn sm', type: 'button', onclick: reset }, ['전체 선택'])]));
        body.appendChild(stage);
        body.appendChild(h('div', { class: 'yi-opt' }, [field('비율', rat), field('모양', shp), field('저장 형식', outSel)]));
        var bSave = h('button', { class: 'yi-btn pri', type: 'button', onclick: saveIt }, ['자른 사진 저장']);
        body.appendChild(h('div', { class: 'yi-row' }, [bSave, sizeTxt]));
        var sc = 1;
        function paintSrc() {
          var maxW = Math.min(stage.clientWidth - 20 || 800, 1600), maxH = Math.max(240, Math.round(window.innerHeight * 0.62));
          sc = Math.min(1, maxW / src.width, maxH / src.height);
          cv.width = Math.round(src.width * sc); cv.height = Math.round(src.height * sc);
          cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
        }
        function reset() { box = { x: 0, y: 0, w: src.width, h: src.height }; paintSrc(); if (ratio) fitRatio(); show(); }
        function fitRatio() { var cx = box.x + box.w / 2, cy = box.y + box.h / 2, w = box.w, hh = w / ratio; if (hh > box.h) { hh = box.h; w = hh * ratio; } if (w > src.width) { w = src.width; hh = w / ratio; } if (hh > src.height) { hh = src.height; w = hh * ratio; } box = clamp({ x: cx - w / 2, y: cy - hh / 2, w: w, h: hh }); }
        function clamp(b) { b.w = Math.min(b.w, src.width); b.h = Math.min(b.h, src.height); b.x = Math.max(0, Math.min(src.width - b.w, b.x)); b.y = Math.max(0, Math.min(src.height - b.h, b.y)); return b; }
        function show() {
          ov.style.left = box.x * sc + 'px'; ov.style.top = box.y * sc + 'px'; ov.style.width = box.w * sc + 'px'; ov.style.height = box.h * sc + 'px';
          sizeTxt.textContent = Math.round(box.w) + ' × ' + Math.round(box.h) + ' px';
          window.__yhImg = { tool: 'crop', box: { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, src: [src.width, src.height], scale: sc };
        }
        var drag = null;
        ov.addEventListener('pointerdown', function (e) {
          e.preventDefault(); ov.setPointerCapture(e.pointerId);
          drag = { k: e.target.getAttribute('data-h') || 'move', x: e.clientX, y: e.clientY, b: { x: box.x, y: box.y, w: box.w, h: box.h } };
        });
        ov.addEventListener('pointermove', function (e) {
          if (!drag) return;
          var dx = (e.clientX - drag.x) / sc, dy = (e.clientY - drag.y) / sc, b = drag.b, k = drag.k, n = { x: b.x, y: b.y, w: b.w, h: b.h }, MIN = 8;
          if (k === 'move') { n.x = b.x + dx; n.y = b.y + dy; box = clamp(n); show(); return; }
          var L = b.x, R = b.x + b.w, Tp = b.y, Bt = b.y + b.h;
          if (k.indexOf('w') >= 0) L = Math.max(0, Math.min(R - MIN, b.x + dx)); if (k.indexOf('e') >= 0) R = Math.min(src.width, Math.max(L + MIN, R + dx));
          if (k.indexOf('n') >= 0) Tp = Math.max(0, Math.min(Bt - MIN, b.y + dy)); if (k.indexOf('s') >= 0) Bt = Math.min(src.height, Math.max(Tp + MIN, Bt + dy));
          var w = R - L, hh = Bt - Tp;
          if (ratio) {
            if (k === 'n' || k === 's') { w = hh * ratio; } else if (k === 'e' || k === 'w') { hh = w / ratio; } else { if (w / hh > ratio) w = hh * ratio; else hh = w / ratio; }
            if (w > src.width) { w = src.width; hh = w / ratio; } if (hh > src.height) { hh = src.height; w = hh * ratio; }
            if (k.indexOf('w') >= 0) L = R - w; else if (k === 'n' || k === 's') L = b.x + (b.w - w) / 2;
            if (k.indexOf('n') >= 0) Tp = Bt - hh; else if (k === 'e' || k === 'w') Tp = b.y + (b.h - hh) / 2;
          }
          box = clamp({ x: L, y: Tp, w: w, h: hh }); show();
        });
        ['pointerup', 'pointercancel'].forEach(function (ev) { ov.addEventListener(ev, function () { drag = null; }); });
        window.addEventListener('resize', debounce(function () { paintSrc(); show(); }, 150));
        function saveIt() {
          var bx = { x: Math.round(box.x), y: Math.round(box.y), w: Math.max(1, Math.round(box.w)), h: Math.max(1, Math.round(box.h)) };
          var c = canvas(bx.w, bx.h), g = c.getContext('2d');
          if (shape === 'circle') { g.beginPath(); g.ellipse(bx.w / 2, bx.h / 2, bx.w / 2, bx.h / 2, 0, 0, Math.PI * 2); g.clip(); }
          g.drawImage(src, bx.x, bx.y, bx.w, bx.h, 0, 0, bx.w, bx.h);
          var fk = shape === 'circle' ? (outSel.value === 'webp' ? 'webp' : 'png') : outSel.value === 'same' ? (cur.kind === 'jpg' || cur.kind === 'png' || cur.kind === 'webp' ? cur.kind : cur.kind === 'heic' ? 'jpg' : 'png') : outSel.value;
          encode(fk === 'jpg' ? flatten(c) : c, fk, 0.92).then(function (b) { save(b, cur.name + '_자름.' + EXT[fk]); U.done('<b>완료!</b> ' + bx.w + '×' + bx.h + ' 크기로 저장했습니다 (' + fmt(b.size) + '). '); window.__yhImg.saved = { w: bx.w, h: bx.h, kind: fk }; }).catch(function (e) { U.fail(e); });
        }
        setTimeout(reset, 0);
      }
    });
  };
