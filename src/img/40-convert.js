
  // =====================================================================
  // 변환·압축·크기 변경·HEIC·SVG (같은 엔진, 페이지마다 기본값만 다름)
  function deflate(u8) {
    if (!window.CompressionStream) return Promise.reject(new Error('no-cs'));
    return new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  // 색상 수를 줄인 8비트 PNG (투명도 유지) — 스크린샷·그림·로고에 효과가 큼
  function pngQuant(c, colors) {
    return load('gif').then(function () {
      var G = window.gifenc, w = c.width, hh = c.height, data = c.getContext('2d').getImageData(0, 0, w, hh).data, alpha = false;
      for (var i = 3; i < data.length; i += 4) if (data[i] < 255) { alpha = true; break; }
      var fmtq = alpha ? 'rgba4444' : 'rgb565', pal = G.quantize(data, colors, { format: fmtq }), idx = G.applyPalette(data, pal, fmtq);
      var raw = new Uint8Array((w + 1) * hh);
      for (var y = 0; y < hh; y++) raw.set(idx.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
      return deflate(raw).then(function (z) {
        var ih = new Uint8Array(13); wr32(ih, 0, w); wr32(ih, 4, hh); ih[8] = 8; ih[9] = 3;
        var pl = new Uint8Array(pal.length * 3), tr = new Uint8Array(pal.length), lastA = -1;
        pal.forEach(function (p, k) { pl[k * 3] = p[0]; pl[k * 3 + 1] = p[1]; pl[k * 3 + 2] = p[2]; tr[k] = p.length > 3 ? p[3] : 255; if (tr[k] < 255) lastA = k; });
        var parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ih), pngChunk('PLTE', pl)];
        if (lastA >= 0) parts.push(pngChunk('tRNS', tr.subarray(0, lastA + 1)));
        parts.push(pngChunk('IDAT', z), pngChunk('IEND', new Uint8Array(0)));
        return new Blob([cat(parts)], { type: 'image/png' });
      });
    });
  }
  function targetSize(w, hh, o) {
    var W = w, H = hh, r = w / hh, v = +o.val || 0, v2 = +o.val2 || 0, up = !o.noUp;
    if (o.rmode === 'long' && v) { if (w >= hh) { W = v; H = v / r; } else { H = v; W = v * r; } }
    else if (o.rmode === 'width' && v) { W = v; H = v / r; }
    else if (o.rmode === 'height' && v) { H = v; W = v * r; }
    else if (o.rmode === 'percent' && v) { W = w * v / 100; H = hh * v / 100; }
    else if (o.rmode === 'exact' && v && v2) { W = v; H = v2; }
    else if (o.rmode === 'scale' && v) { W = w * v; H = hh * v; }
    if (!up && o.rmode !== 'scale' && (W > w || H > hh) && o.rmode !== 'exact') { W = w; H = hh; }
    return [Math.max(1, Math.round(W)), Math.max(1, Math.round(H))];
  }
  function render(d, o) {
    var t = targetSize(d.w, d.h, o), W = t[0], H = t[1];
    if (o.rmode === 'exact' && o.fit !== 'stretch') {
      var c = canvas(W, H), g = c.getContext('2d'), s = o.fit === 'cover' ? Math.max(W / d.w, H / d.h) : Math.min(W / d.w, H / d.h);
      var dw = Math.round(d.w * s), dh = Math.round(d.h * s), tmp = draw(d.el, d.w, d.h, dw, dh);
      // 여백은 투명으로 둠: JPG는 저장할 때 flatten()이 고른 색(o.bg)으로 채우고, PNG·WebP는 여백·원본 투명 부분을 그대로 유지
      g.drawImage(tmp, Math.round((W - dw) / 2), Math.round((H - dh) / 2)); return c;
    }
    var el = d.el; if (d.vector) el.vector = true;
    return draw(el, d.w, d.h, W, H);
  }
  function flatten(c, bg) { var o = canvas(c.width, c.height), g = o.getContext('2d'); g.fillStyle = bg || '#ffffff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; }
  function outKind(o, k, c) {
    if (o.fmt !== 'same') return o.fmt;
    if (k === 'jpg' || k === 'png' || k === 'webp') return k;
    if (k === 'heic') return 'jpg';
    return 'png';
  }
  function encodeTo(c, fk, o, orig) {
    if (fk === 'jpg') c = flatten(c, o.bg || '#ffffff');
    if (fk === 'png' && o.quant) return pngQuant(c, o.colors || 256).catch(function () { return encode(c, 'png'); });
    if ((fk === 'jpg' || fk === 'webp') && o.target) {
      // 목표 용량에 맞춰 품질을 찾음 (필요하면 크기도 조금씩 줄임)
      var goal = o.target * 1024, cc = c, tries = 0;
      function search() {
        var lo = 0.35, hi = 0.95, best = null, it = 0;
        function step() {
          if (it++ >= 7) return Promise.resolve(best);
          var q = (lo + hi) / 2;
          return encode(cc, fk, q).then(function (b) { if (b.size <= goal) { best = b; lo = q; } else hi = q; return step(); });
        }
        return step().then(function (b) {
          if (b || tries++ >= 6) return b || encode(cc, fk, 0.35);
          cc = draw(cc, cc.width, cc.height, Math.round(cc.width * 0.85), Math.round(cc.height * 0.85)); return search();
        });
      }
      return search();
    }
    return encode(c, fk, o.q / 100);
  }

  var PRE = {
    convert: { fmt: 'jpg', q: 90, rmode: 'none', suffix: '', title: '변환할 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: '변환하기' },
    compress: { fmt: 'same', q: 75, rmode: 'none', quant: true, colors: 256, suffix: '_압축', keepSmaller: true, title: '용량을 줄일 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: '용량 줄이기' },
    resize: { fmt: 'same', q: 92, rmode: 'long', val: 1920, suffix: '_크기변경', title: '크기를 바꿀 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: '크기 바꾸기' },
    heic: { fmt: 'jpg', q: 92, rmode: 'none', suffix: '', title: '아이폰 HEIC 사진을 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', btn: 'JPG로 변환', accept: '.heic,.heif,image/heic,image/heif,image/*' },
    svg: { fmt: 'png', q: 92, rmode: 'scale', val: 2, suffix: '', title: 'SVG 파일을 여기로 끌어오거나 눌러서 선택하세요 (여러 개 가능)', btn: 'PNG로 변환', accept: '.svg,image/svg+xml' }
  };
  T.convert = function () {
    var P = PRE[PRESET] || PRE.convert, U = ui(), items = [];
    var o = { fmt: P.fmt, q: P.q, rmode: P.rmode, val: P.val || '', val2: '', fit: 'contain', bg: '#ffffff', noUp: PRESET !== 'svg', quant: !!P.quant, colors: P.colors || 256, target: '', suffix: P.suffix };
    var list = h('ul', { class: 'yi-list' });
    var dz = dropzone({ multiple: true, accept: P.accept, title: P.title, filter: PRESET === 'svg' ? isSvg : PRESET === 'heic' ? function (f) { return isHeic(f) || isImg(f); } : isImg, onBad: function () { U.say(PRESET === 'svg' ? 'SVG 파일만 올릴 수 있습니다.' : '사진 파일만 올릴 수 있습니다.', 'err'); }, onFiles: add });
    onPaste(add);
    var fmtSeg = seg((PRESET === 'heic' ? [] : [['same', '같은 형식']]).concat([['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]), o.fmt, function (v) { o.fmt = v; sync(); });
    var q = slider('품질', 10, 100, o.q, 1, '', function (v) { o.q = v; });
    var rsel = sel([['none', '원래 크기 그대로'], ['long', '긴 변을 맞춤 (px)'], ['width', '가로를 맞춤 (px)'], ['height', '세로를 맞춤 (px)'], ['percent', '비율로 (%)'], ['exact', '정확한 크기 (가로×세로)']].concat(PRESET === 'svg' ? [['scale', '배율 (1x·2x·4x…)']] : []), o.rmode);
    var v1 = h('input', { type: 'number', min: 1, value: o.val, class: 'yi-in', placeholder: '예: 1920' }), v2 = h('input', { type: 'number', min: 1, class: 'yi-in', placeholder: '세로', hidden: true });
    var fitSel = sel([['contain', '비율 유지 + 여백 채우기'], ['cover', '비율 유지 + 넘치는 부분 자르기'], ['stretch', '늘려서 맞추기']], 'contain'); fitSel.hidden = true;
    var presets = h('div', { class: 'yi-row', style: 'margin-top:6px;gap:6px' });
    [['1080', '인스타 1080'], ['1280', '1280'], ['1920', 'FHD 1920'], ['2560', '2560'], ['800', '블로그 800']].forEach(function (p) { presets.appendChild(h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { rsel.value = PRESET === 'resize' ? 'long' : rsel.value === 'none' ? 'long' : rsel.value; v1.value = p[0]; sync(); } }, [p[1]])); });
    // SVG는 벡터라 키워도 화질 손실이 없으므로 SVG→PNG에서는 확대를 기본 허용
    var noUp = h('input', { type: 'checkbox', checked: PRESET !== 'svg' }), bg = h('input', { type: 'color', value: '#ffffff', style: 'width:100%;height:38px;border:1px solid #cfd4da;border-radius:8px' });
    var quant = h('input', { type: 'checkbox', checked: o.quant }), colors = sel([['256', '256색 (화질 우선)'], ['128', '128색'], ['64', '64색 (용량 우선)']], String(o.colors));
    var target = h('input', { type: 'number', min: 10, class: 'yi-in', placeholder: '비워두면 품질 값 사용' });
    var suffix = h('input', { type: 'text', class: 'yi-in', value: o.suffix, placeholder: '예: _변환' });
    var sizeBox = h('div', null, [h('label', { text: PRESET === 'svg' ? '크기' : '크기 바꾸기' }), rsel, h('div', { style: 'display:flex;gap:6px;margin-top:6px' }, [v1, v2]), fitSel, PRESET === 'resize' || PRESET === 'convert' ? presets : null]);
    var qBox = q, bgBox = field('투명 부분 채울 색 (JPG)', bg), quantBox = h('div', null, [h('label', { text: 'PNG 용량 줄이기' }), h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;font-weight:400;color:#1f2328;word-break:keep-all;line-height:1.4' }, [quant, '색상 수 줄이기 (TinyPNG 방식)']), colors]);
    var targetBox = field('목표 용량 KB (JPG·WebP, 선택)', target);
    // 용량 줄이기 전용: 강도 3단계(품질·크기 한 번에) + 목표 용량 빠른 버튼 + 원본·결과 비교
    var lvRow = null, tgRow = null, cmpBox = null;
    if (PRESET === 'compress') {
      var LV = [['약하게 (화질 우선)', 85, 0], ['보통 (추천)', 75, 0], ['강하게 (용량 우선)', 60, 1920]];
      lvRow = h('div', { class: 'yi-row', style: 'margin-top:10px;gap:6px;flex-wrap:wrap' }, [h('span', { class: 'yi-lb', style: 'margin:0 4px 0 0', text: '압축 강도' })]);
      LV.forEach(function (l, k) {
        var b = h('button', { class: 'yi-btn sm' + (k === 1 ? ' on' : ''), type: 'button', onclick: function () {
          [].forEach.call(lvRow.querySelectorAll('button'), function (x) { x.classList.remove('on'); }); b.classList.add('on');
          q.value = l[1]; o.q = l[1];
          if (l[2]) { rsel.value = 'long'; v1.value = l[2]; noUp.checked = true; } else if (rsel.value === 'long' && v1.value === '1920') { rsel.value = 'none'; v1.value = ''; }
          sync();
        } }, [l[0]]);
        lvRow.appendChild(b);
      });
      tgRow = h('div', { class: 'yi-row', style: 'margin-top:6px;gap:6px;flex-wrap:wrap' }, [h('span', { class: 'yi-lb', style: 'margin:0 4px 0 0', text: '목표 용량' })]);
      [['', '정하지 않음'], ['100', '100KB 이하'], ['200', '200KB 이하'], ['300', '300KB 이하'], ['500', '500KB 이하'], ['1024', '1MB 이하']].forEach(function (t) {
        tgRow.appendChild(h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { target.value = t[0]; if (t[0] && o.fmt === 'png') { o.fmt = 'jpg'; fmtSeg.set && fmtSeg.set('jpg'); } sync(); U.say(t[0] ? '목표 ' + t[1] + ': JPG·WebP는 품질을 자동으로 찾아 맞춥니다.' : ''); } }, [t[1]]));
      });
      cmpBox = h('div', { hidden: true, style: 'margin-top:12px;border:1px solid #e3e6ea;border-radius:12px;padding:12px;background:#fbfbfc' });
    }
    var upRow = h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px' }, [noUp, '원본보다 크게 키우지 않기']);
    var opt, adv = null;
    if (PRESET === 'compress') {
      opt = h('div', { class: 'yi-opt' }, [field('저장 형식', fmtSeg), targetBox]);
      adv = h('details', { class: 'yi-adv' }, [h('summary', { text: '고급 설정' }), h('div', { class: 'yi-opt' }, [qBox, sizeBox, bgBox, quantBox, field('파일 이름 뒤에 붙일 말', suffix)]), upRow]);
    } else {
      opt = h('div', { class: 'yi-opt' }, [field('저장 형식', fmtSeg), qBox, sizeBox, bgBox, field('파일 이름 뒤에 붙일 말', suffix)]);
    }
    var btn = h('button', { class: 'yi-btn pri', type: 'button', disabled: true, onclick: run }, [P.btn]);
    var zipB = h('button', { class: 'yi-btn', type: 'button', hidden: true }, ['모두 저장 (ZIP)']);
    var note = h('p', { class: 'yi-note', text: PRESET === 'heic' ? '아이폰에서 바로 JPG로 저장되게 하려면: 설정 → 카메라 → 포맷 → 높은 호환성.' : PRESET === 'compress' ? 'JPG·WebP는 품질을 낮추고, PNG는 색상 수를 줄여 용량을 줄입니다. 결과가 원본보다 크면 원본을 그대로 둡니다.' : PRESET === 'svg' ? 'SVG는 벡터라서 배율을 키워도 깨지지 않습니다. 투명 배경은 PNG·WebP에서 유지됩니다.' : '여러 장을 한 번에 바꿀 수 있습니다. 사진 속 촬영 정보(EXIF·위치)는 변환하면서 지워집니다.' });
    root.appendChild(h('div', { class: 'yi-card' }, [dz, list, cmpBox, lvRow, tgRow, opt, adv, adv ? null : upRow, note, h('div', { class: 'yi-row' }, [btn, zipB, h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { items = []; draw(); U.done(''); U.say(''); } }, ['목록 비우기'])]), U.bar, U.msg, U.res]));
    rsel.onchange = sync; v1.oninput = sync; v2.oninput = sync; fitSel.onchange = sync; noUp.onchange = sync; bg.oninput = sync; quant.onchange = sync; colors.onchange = sync; target.oninput = sync; suffix.oninput = sync;
    function sync() {
      o.rmode = rsel.value; o.val = v1.value; o.val2 = v2.value; o.fit = fitSel.value; o.noUp = noUp.checked; o.bg = bg.value; o.quant = quant.checked; o.colors = +colors.value; o.target = +target.value || 0; o.suffix = suffix.value;
      v1.hidden = o.rmode === 'none'; v2.hidden = o.rmode !== 'exact'; fitSel.hidden = o.rmode !== 'exact';
      v1.placeholder = o.rmode === 'percent' ? '예: 50' : o.rmode === 'scale' ? '예: 2' : o.rmode === 'exact' ? '가로' : '예: 1920';
      qBox.hidden = o.fmt === 'png'; bgBox.hidden = !(o.fmt === 'jpg' || (o.fmt === 'same' && items.some(function (it) { return it.kind === 'heic'; })));
      upRow.hidden = o.rmode === 'none' || o.rmode === 'scale';
      draw();
    }
    function add(fs) {
      U.done(''); U.say('');
      fs.forEach(function (f) { items.push({ f: f, kind: kindOf(f), st: '', out: null }); });
      draw();
      // 미리보기용 크기 읽기
      items.forEach(function (it) {
        if (it.d || it.loading) return; it.loading = true;
        decode(it.f).then(function (d) { it.d = d; it.th = thumb(d.el, d.w, d.h, 88); draw(); }, function (e) { it.err = e.message; draw(); });
      });
    }
    function draw() {
      list.innerHTML = ''; btn.disabled = !items.length; zipB.hidden = true;
      items.forEach(function (it, i) {
        var meta = KNAME[it.kind] + ' · ' + fmt(it.f.size) + (it.d ? ' · ' + it.d.w + '×' + it.d.h : '');
        if (it.d && !it.out) { var t = targetSize(it.d.w, it.d.h, o), fk = outKind(o, it.kind); meta += ' → ' + (KNAME[fk] || fk.toUpperCase()) + (o.rmode !== 'none' ? ' ' + t[0] + '×' + t[1] : ''); }
        var res = it.err ? h('span', { class: 'meta bad', text: it.err.slice(0, 60) }) : it.out ? h('span', { class: 'meta ' + (it.out.miss ? 'bad' : it.out.kept ? '' : 'ok'), text: (it.out.kept ? '원본이 더 작아 그대로 둠' : '→ ' + fmt(it.out.blob.size) + (it.out.pct != null ? ' (' + (it.out.pct > 0 ? '-' : '+') + Math.abs(it.out.pct) + '%)' : '')) + (it.out.miss ? ' · 목표 ' + it.out.miss + 'KB에 못 맞춤(결과 ' + fmt(it.out.blob.size) + ')' : '') }) : null;
        var li = h('li', null, [it.th || h('canvas', { width: 44, height: 44 }), h('span', { class: 'nm', text: it.f.name, title: it.f.name }), h('span', { class: 'meta', text: meta }), res,
          it.out && cmpBox && !it.out.kept && it.d ? h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { compare(it); } }, ['비교']) : null,
          it.out ? h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { save(it.out.blob, it.out.name); } }, ['저장']) : null,
          h('button', { class: 'yi-btn sm', type: 'button', title: '빼기', onclick: function () { items.splice(i, 1); draw(); } }, ['×'])]);
        list.appendChild(li);
      });
      if (items.filter(function (x) { return x.out; }).length > 1) zipB.hidden = false;
    }
    var cmpUrl = null;
    function compare(it) {
      if (cmpUrl) { URL.revokeObjectURL(cmpUrl); cmpUrl = null; }
      cmpBox.innerHTML = ''; cmpBox.hidden = false;
      var W = it.out.w, H = it.out.h, oc = document.createElement('canvas'); oc.width = W; oc.height = H;
      try { oc.getContext('2d').drawImage(it.d.el, 0, 0, W, H); } catch (e) {}
      cmpUrl = URL.createObjectURL(it.out.blob);
      var img = h('img', { src: cmpUrl, alt: '결과', style: 'display:block;width:100%;height:auto' });
      oc.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;clip-path:inset(0 50% 0 0)';
      var line = h('div', { style: 'position:absolute;top:0;bottom:0;left:50%;width:2px;background:#d0281c;pointer-events:none' });
      var stage = h('div', { style: 'position:relative;width:100%;line-height:0' }, [img, oc, line]);
      var wrap = h('div', { style: 'max-height:70vh;overflow:auto;border-radius:8px;background:#eceef1' }, [stage]);
      var rng = h('input', { type: 'range', min: 0, max: 100, value: 50, style: 'width:100%', 'aria-label': '원본·결과 나눔 위치' });
      rng.oninput = function () { oc.style.clipPath = 'inset(0 ' + (100 - rng.value) + '% 0 0)'; line.style.left = rng.value + '%'; };
      var z = false, zb = h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { z = !z; stage.style.width = z ? W + 'px' : '100%'; zb.textContent = z ? '화면에 맞추기' : '실제 크기로 보기 (100%)'; } }, ['실제 크기로 보기 (100%)']);
      cmpBox.appendChild(h('div', { class: 'yi-row', style: 'justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:8px;font-size:13px' }, [
        h('b', { text: it.f.name }), h('span', { text: '왼쪽: 원본 ' + fmt(it.f.size) + ' · 오른쪽: 결과 ' + fmt(it.out.blob.size) })]));
      cmpBox.appendChild(wrap); cmpBox.appendChild(rng);
      cmpBox.appendChild(h('div', { class: 'yi-row', style: 'gap:6px;margin-top:6px' }, [zb, h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { cmpBox.hidden = true; cmpBox.innerHTML = ''; if (cmpUrl) { URL.revokeObjectURL(cmpUrl); cmpUrl = null; } } }, ['비교 닫기'])]));
      cmpBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    zipB.onclick = function () { var outs = items.filter(function (x) { return x.out; }).map(function (x) { return x.out; }); zipAll(outs, (PRESET === 'compress' ? '압축' : PRESET === 'resize' ? '크기변경' : '변환') + '_사진_' + outs.length + '장.zip', U).then(function () { U.prog(null); }); };
    function run() {
      btn.disabled = true; U.done(''); U.say('처리 중…'); U.prog(0);
      var i = 0, okN = 0, before = 0, after = 0;
      function next() {
        if (i >= items.length) return Promise.resolve();
        var it = items[i++]; it.out = null; it.err = null;
        return (it.d ? Promise.resolve(it.d) : decode(it.f).then(function (d) { it.d = d; return d; })).then(function (d) {
          var c = render(d, o), fk = outKind(o, it.kind);
          return encodeTo(c, fk, o).then(function (b) {
            var name = base(it.f.name) + (o.suffix || '') + '.' + EXT[fk], kept = false;
            if (P.keepSmaller && b.size >= it.f.size && fk === it.kind && o.rmode === 'none') { b = it.f; kept = true; name = it.f.name; }
            // 목표 용량(JPG·WebP)을 최저 품질·축소 재시도 후에도 못 맞췄으면 표시
            var miss = o.target && (fk === 'jpg' || fk === 'webp') && b.size > o.target * 1024 ? o.target : 0;
            it.out = { blob: b, name: name, w: c.width, h: c.height, kind: fk, kept: kept, pct: Math.round((1 - b.size / it.f.size) * 100), miss: miss };
            okN++; before += it.f.size; after += b.size;
          });
        }).catch(function (e) { it.err = (e && e.message) || '실패'; }).then(function () { U.prog(i / items.length); draw(); return tick().then(next); });
      }
      next().then(function () {
        btn.disabled = false; U.prog(null); U.say('');
        var outs = items.filter(function (x) { return x.out; });
        window.__yhImg = { tool: 'convert', preset: PRESET, n: outs.length, fail: items.length - outs.length, outs: outs.map(function (x) { return { name: x.out.name, size: x.out.blob.size, w: x.out.w, h: x.out.h, kept: x.out.kept, miss: x.out.miss }; }) };
        if (!outs.length) { U.say('변환하지 못했습니다. 파일을 확인해 주세요.', 'err'); return; }
        var sum = PRESET === 'compress' || PRESET === 'resize' ? ' 전체 ' + fmt(before) + ' → ' + fmt(after) + (before ? ' (' + Math.round((1 - after / before) * 100) + '% ' + (after <= before ? '줄어듦' : '늘어남') + ')' : '') + '.' : '';
        var missed = outs.filter(function (x) { return x.out.miss; });
        if (missed.length) U.say(outs.length === 1 ? '목표 ' + missed[0].out.miss + 'KB에 못 맞춤(결과 ' + fmt(missed[0].out.blob.size) + '). 최저 품질과 크기 축소까지 해도 더 줄지 않았습니다. 크기를 직접 줄이거나 목표 용량을 다시 정하세요.' : '목표 ' + missed[0].out.miss + 'KB에 못 맞춘 사진 ' + missed.length + '장이 있습니다(목록에 표시). 크기를 직접 줄이거나 목표 용량을 다시 정하세요.', 'err');
        if (outs.length === 1) { save(outs[0].out.blob, outs[0].out.name); U.done('<b>완료!</b> ' + outs[0].out.name + ' (' + fmt(outs[0].out.blob.size) + ')를 저장했습니다.' + sum + (items.length > 1 ? ' 실패 ' + (items.length - 1) + '장.' : '')); }
        else U.done('<b>완료!</b> ' + outs.length + '장을 처리했습니다.' + sum + (items.length > outs.length ? ' 실패 ' + (items.length - outs.length) + '장.' : '') + ' 각 파일의 "저장"을 누르거나 "모두 저장 (ZIP)"을 누르세요.');
      });
    }
    sync();
  };
