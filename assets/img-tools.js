/* 도구박스 이미지 도구 — 모든 처리는 사용자의 브라우저 안에서만 합니다. 사진은 서버로 전송되지 않습니다. */
(function () {
  'use strict';
  var root = document.getElementById('yh-img');
  if (!root) return;
  var TOOL = root.getAttribute('data-tool'), PRESET = root.getAttribute('data-preset') || '';

  // ---------- 라이브러리 (필요할 때만 불러옴) ----------
  var CDN = {
    zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    heic: 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js',
    gif: '{{asset:gifenc.js}}'
  };
  var loading = {};
  function load(k) {
    if (!loading[k]) loading[k] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = CDN[k]; s.async = true; s.onload = res;
      s.onerror = function () { delete loading[k]; rej(new Error('필요한 프로그램을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.')); };
      document.head.appendChild(s);
    });
    return loading[k];
  }
  function ZIP() { return load('zip').then(function () { return window.JSZip; }); }

  // ---------- 스타일 ----------
  var CHK = 'background-color:#fff;background-image:linear-gradient(45deg,#e9ecef 25%,transparent 25%),linear-gradient(-45deg,#e9ecef 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e9ecef 75%),linear-gradient(-45deg,transparent 75%,#e9ecef 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0';
  var css = '' +
    '#yh-img{max-width:900px;margin:0 auto;font-size:15px}#yh-img *{box-sizing:border-box}' +
    '.yi-card{border:1px solid #e3e6ea;border-radius:14px;background:#fff;padding:18px;margin:14px 0}' +
    '.yi-drop{border:2px dashed #c3c9d0;border-radius:14px;background:#fbfbfc;padding:28px 16px;text-align:center;cursor:pointer;transition:.15s}' +
    '.yi-drop:hover,.yi-drop.on{border-color:#d0281c;background:#fff4f3}.yi-drop b{display:block;font-size:17px;margin-bottom:4px}.yi-drop span{color:#5d6570;font-size:14px}' +
    '.yi-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 16px;border-radius:10px;border:1px solid #d0281c;background:#fff;color:#d0281c;font-size:15px;font-weight:700;cursor:pointer}' +
    '.yi-btn.pri{background:#d0281c;color:#fff}.yi-btn:disabled{opacity:.45;cursor:not-allowed}.yi-btn.sm{padding:6px 10px;font-size:13px;border-color:#cfd4da;color:#1f2328;background:#fff}' +
    '.yi-btn.sm.on{border-color:#d0281c;color:#d0281c;background:#fff4f3}' +
    '.yi-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}' +
    '.yi-opt{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px 14px;margin-top:12px}' +
    '.yi-opt>div>label:first-child,.yi-lb{display:block;font-size:13px;font-weight:700;color:#5d6570;margin-bottom:4px}' +
    '.yi-opt select,.yi-opt input[type=text],.yi-opt input[type=number],.yi-in{width:100%;padding:9px 10px;border:1px solid #cfd4da;border-radius:8px;font-size:15px;background:#fff}' +
    '.yi-opt input[type=range]{width:100%}.yi-opt .v{float:right;font-weight:400;color:#1f2328}' +
    '.yi-seg{display:flex;flex-wrap:wrap;gap:6px}.yi-seg button{flex:1 1 auto;padding:7px 10px;border:1px solid #cfd4da;border-radius:8px;background:#fff;font-weight:700;color:#5d6570;cursor:pointer;font-size:14px}' +
    '.yi-seg button.on{border-color:#d0281c;background:#fff4f3;color:#d0281c}' +
    '.yi-list{list-style:none;margin:12px 0 0;padding:0}.yi-list li{display:flex;align-items:center;gap:10px;border:1px solid #e3e6ea;border-radius:10px;padding:8px 10px;margin:6px 0;background:#fff}' +
    '.yi-list li.over{outline:2px dashed #d0281c}.yi-list .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}' +
    '.yi-list li{flex-wrap:wrap}.yi-list .nm{flex:1 1 140px}.yi-list .meta{color:#5d6570;font-size:13px;overflow-wrap:anywhere}.yi-list .ok{color:#0a7a3d}.yi-list .bad{color:#b42318}' +
    '.yi-list img,.yi-list canvas{width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e3e6ea;flex:0 0 44px;' + CHK + '}' +
    '.yi-msg{margin-top:12px;font-size:14px;min-height:1.3em}.yi-msg.err{color:#b42318}.yi-msg.ok{color:#0a7a3d}' +
    '.yi-bar{height:8px;background:#eceef1;border-radius:6px;overflow:hidden;margin-top:10px;display:none}.yi-bar i{display:block;height:100%;width:0;background:#d0281c;transition:width .15s}' +
    '.yi-res{margin-top:12px;padding:14px;border-radius:12px;background:#f1faf4;border:1px solid #b7e1c4;display:none}.yi-res b{color:#0a7a3d}' +
    '.yi-chk{' + CHK + '}' +
    '.yi-pv{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}@media(max-width:640px){.yi-pv{grid-template-columns:1fr}}' +
    '.yi-pv figure{margin:0;border:1px solid #e3e6ea;border-radius:10px;overflow:hidden;background:#f6f7f9}.yi-pv figcaption{font-size:12px;color:#5d6570;padding:6px 10px;border-top:1px solid #e3e6ea;background:#fff}' +
    '.yi-pv .box{display:grid;place-items:center;min-height:180px;max-height:460px;padding:8px}.yi-pv canvas,.yi-pv img{max-width:100%;max-height:440px;display:block}' +
    '.yi-stage{position:relative;margin-top:12px;border:1px solid #e3e6ea;border-radius:10px;overflow:hidden;touch-action:none;user-select:none}' +
    '.yi-stage canvas{display:block;max-width:100%;margin:0 auto}' +
    '.yi-sw{display:inline-flex;align-items:center;gap:6px;border:1px solid #cfd4da;border-radius:20px;padding:3px 8px 3px 4px;font-size:13px;background:#fff}.yi-sw i{width:18px;height:18px;border-radius:50%;border:1px solid rgba(0,0,0,.2);display:inline-block}' +
    '.yi-sw button{border:0;background:none;cursor:pointer;color:#8a9199;font-size:14px;padding:0 2px}' +
    '.yi-tbl{width:100%;border-collapse:collapse;font-size:14px;margin-top:8px}.yi-tbl th,.yi-tbl td{border-bottom:1px solid #eceef1;padding:6px 8px;text-align:left;vertical-align:top}.yi-tbl th{width:34%;color:#5d6570;font-weight:600}' +
    '.yi-warn{background:#fff7e6;border:1px solid #f3d9a4;border-radius:10px;padding:10px 12px;font-size:14px;margin-top:10px}' +
    '.yi-note{color:#5d6570;font-size:13px;margin:8px 0 0}' +
    '[hidden]{display:none!important}';
  var stEl = document.createElement('style'); stEl.textContent = css; document.head.appendChild(stEl);

  // ---------- 공통 도우미 ----------
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function fmt(n) { return n < 1024 ? n + 'B' : n < 1048576 ? (n / 1024).toFixed(0) + 'KB' : (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + 'MB'; }
  function base(name) { return (name || 'image').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'image'; }
  function save(data, name, type) {
    var b = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function ui() {
    var msg = h('div', { class: 'yi-msg', role: 'status' }), bar = h('div', { class: 'yi-bar' }, [h('i')]), res = h('div', { class: 'yi-res' });
    return {
      msg: msg, bar: bar, res: res,
      say: function (t, kind) { msg.textContent = t || ''; msg.className = 'yi-msg' + (kind ? ' ' + kind : ''); },
      prog: function (p) { if (p == null) { bar.style.display = 'none'; return; } bar.style.display = 'block'; bar.firstChild.style.width = Math.round(p * 100) + '%'; },
      done: function (html) { res.innerHTML = html; res.style.display = html ? 'block' : 'none'; },
      fail: function (e) { this.prog(null); this.say((e && e.message) || '처리 중 문제가 생겼습니다. 다른 파일로 다시 시도해 보세요.', 'err'); if (window.console) console.error(e); }
    };
  }
  var IMG_EXT = /\.(jpe?g|jfif|png|webp|gif|bmp|svg|heic|heif|avif|ico)$/i;
  function isImg(f) { return /^image\//.test(f.type) || IMG_EXT.test(f.name); }
  function isHeic(f) { return /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name); }
  function isSvg(f) { return /svg/i.test(f.type) || /\.svg$/i.test(f.name); }
  function kindOf(f) {
    var n = f.name.toLowerCase(), t = (f.type || '').toLowerCase();
    if (isHeic(f)) return 'heic'; if (isSvg(f)) return 'svg';
    if (/jpe?g|jfif/.test(t) || /\.(jpe?g|jfif)$/.test(n)) return 'jpg';
    if (/png/.test(t) || /\.png$/.test(n)) return 'png';
    if (/webp/.test(t) || /\.webp$/.test(n)) return 'webp';
    if (/gif/.test(t) || /\.gif$/.test(n)) return 'gif';
    if (/bmp/.test(t) || /\.bmp$/.test(n)) return 'bmp';
    if (/avif/.test(t) || /\.avif$/.test(n)) return 'avif';
    if (/icon|ico/.test(t) || /\.ico$/.test(n)) return 'ico';
    return 'img';
  }
  var KNAME = { jpg: 'JPG', png: 'PNG', webp: 'WebP', gif: 'GIF', bmp: 'BMP', heic: 'HEIC', svg: 'SVG', avif: 'AVIF', ico: 'ICO', img: '이미지' };
  function dropzone(opt) {
    var inp = h('input', { type: 'file', accept: opt.accept || 'image/*,.heic,.heif', multiple: opt.multiple || false, hidden: true });
    var z = h('div', { class: 'yi-drop', tabindex: '0', role: 'button' }, [
      h('b', { text: opt.title || '사진을 여기로 끌어오거나 눌러서 선택하세요' }),
      h('span', { text: opt.sub || '사진은 이 기기에서만 처리되고 어디에도 올라가지 않습니다.' }), inp]);
    function take(list) {
      var fs = Array.prototype.slice.call(list || []).filter(function (f) { return opt.filter ? opt.filter(f) : isImg(f); });
      if (!fs.length) { if (opt.onBad) opt.onBad(); return; }
      opt.onFiles(opt.multiple ? fs : [fs[0]]);
    }
    z.addEventListener('click', function () { inp.click(); });
    z.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
    inp.addEventListener('change', function () { take(inp.files); inp.value = ''; });
    z.addEventListener('dragover', function (e) { e.preventDefault(); z.classList.add('on'); });
    z.addEventListener('dragleave', function () { z.classList.remove('on'); });
    z.addEventListener('drop', function (e) { e.preventDefault(); z.classList.remove('on'); take(e.dataTransfer.files); });
    z.input = inp;
    return z;
  }
  // 붙여넣기(Ctrl+V)로 사진 넣기
  function onPaste(cb) {
    document.addEventListener('paste', function (e) {
      var fs = []; Array.prototype.forEach.call((e.clipboardData && e.clipboardData.files) || [], function (f) { if (isImg(f)) fs.push(new File([f], f.name && f.name !== 'image.png' ? f.name : '붙여넣은 이미지.png', { type: f.type })); });
      if (fs.length) { e.preventDefault(); cb(fs); }
    });
  }
  function seg(opts, val, onChange) {
    var box = h('div', { class: 'yi-seg', role: 'group' });
    opts.forEach(function (o) {
      var b = h('button', { type: 'button', class: o[0] === val ? 'on' : '', 'data-v': o[0] }, [o[1]]);
      b.onclick = function () { box.querySelectorAll('button').forEach(function (x) { x.className = ''; }); b.className = 'on'; box.value = o[0]; onChange && onChange(o[0]); };
      box.appendChild(b);
    });
    box.value = val;
    box.set = function (v) { box.value = v; box.querySelectorAll('button').forEach(function (x) { x.className = x.getAttribute('data-v') === v ? 'on' : ''; }); };
    return box;
  }
  function field(label, el, id) { if (id) el.id = id; return h('div', null, [h('label', { for: id || null, text: label }), el]); }
  function slider(label, min, max, val, step, unit, onInput) {
    var v = h('span', { class: 'v', text: val + (unit || '') });
    var inp = h('input', { type: 'range', min: min, max: max, value: val, step: step || 1 });
    inp.addEventListener('input', function () { v.textContent = inp.value + (unit || ''); onInput && onInput(+inp.value); });
    var wrap = h('div', null, [h('label', null, [label, v]), inp]); wrap.input = inp;
    Object.defineProperty(wrap, 'value', { get: function () { return +inp.value; }, set: function (x) { inp.value = x; v.textContent = x + (unit || ''); } });
    return wrap;
  }
  function sel(options, val) {
    var s = h('select'); options.forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if (o[0] === val) op.selected = true; s.appendChild(op); }); return s;
  }

  // ---------- 이미지 읽기 ----------
  function blobImage(blob) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { res(im); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('이미지를 열 수 없습니다. 손상되었거나 이 브라우저가 지원하지 않는 형식입니다.')); };
      im.decoding = 'async'; im.src = u; im._url = u;
    });
  }
  function svgSize(text) {
    // width·height가 %(예: 100%)이거나 없으면 viewBox 기준으로 크기를 정함 (stroke-width 등은 무시)
    var m = /<svg\b[^>]*>/i.exec(text) || [''], tag = m[0], w = /\swidth\s*=\s*["']?\s*([\d.]+)\s*(px|pt|mm|cm|in|%)?/i.exec(tag), hh = /\sheight\s*=\s*["']?\s*([\d.]+)\s*(px|pt|mm|cm|in|%)?/i.exec(tag);
    var vb = /\bviewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([\d.eE]+)[\s,]+([\d.eE]+)/i.exec(tag);
    var U = { px: 1, pt: 4 / 3, mm: 3.7795, cm: 37.795, in: 96 };
    var W = w && w[2] !== '%' ? +w[1] * (U[(w[2] || 'px').toLowerCase()] || 1) : 0, H = hh && hh[2] !== '%' ? +hh[1] * (U[(hh[2] || 'px').toLowerCase()] || 1) : 0, abs = !!(W && H);
    if (vb) { var vw = +vb[3], vh = +vb[4]; if (vw && vh) { if (!W && !H) { W = vw; H = vh; } else if (!W) W = H * vw / vh; else if (!H) H = W * vh / vw; } }
    return { w: W || 0, h: H || 0, tag: tag, abs: abs };
  }
  // 파일 → {el(그릴 수 있는 이미지), w, h, kind, note}
  function decode(file) {
    var k = kindOf(file);
    if (k === 'heic') {
      // Safari는 HEIC를 바로 엽니다. 다른 브라우저는 변환 프로그램(heic2any)을 이 기기에서 실행합니다.
      return blobImage(file).then(function (im) { return { el: im, w: im.naturalWidth, h: im.naturalHeight, kind: k }; }, function () {
        return load('heic').then(function () {
          return window.heic2any({ blob: file, toType: 'image/png', multiple: false }).catch(function (e) {
            throw new Error('HEIC 사진을 읽지 못했습니다. ' + (e && e.message ? '(' + e.message + ')' : '') + ' 손상된 파일이거나 지원하지 않는 HEIC 형식일 수 있습니다.');
          });
        }).then(function (b) { return blobImage(Array.isArray(b) ? b[0] : b); }).then(function (im) { return { el: im, w: im.naturalWidth, h: im.naturalHeight, kind: k }; });
      });
    }
    if (k === 'svg') {
      return file.text().then(function (t) {
        var s = svgSize(t), txt = t;
        var W = Math.round(s.w) || 1024, H = Math.round(s.h) || Math.round(W * 0.75);
        // 크기가 %이거나 없으면 그리기용 픽셀 크기로 바꿔 넣음 (기존 width·height 속성은 빼서 중복을 막음)
        if (!s.abs && s.tag) { var tag2 = s.tag.replace(/(\s)(width|height)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1').replace(/<svg\b/i, '<svg width="' + W + '" height="' + H + '"'); txt = txt.replace(s.tag, function () { return tag2; }); }
        if (!/xmlns\s*=/.test(s.tag)) txt = txt.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        return blobImage(new Blob([txt], { type: 'image/svg+xml' })).then(function (im) { return { el: im, w: W, h: H, kind: k, vector: true }; });
      });
    }
    return blobImage(file).then(function (im) { return { el: im, w: im.naturalWidth, h: im.naturalHeight, kind: k }; });
  }
  function canvas(w, hh) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; }
  // 고품질 축소: 절반씩 줄여 계단 현상 방지
  function draw(src, sw, sh, w, hh, bg) {
    var cur = src, cw = sw, ch = sh;
    while (cw / 2 >= w * 1.05 && ch / 2 >= hh * 1.05 && !(src.vector)) {
      var t = canvas(cw / 2, ch / 2), g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, cw, ch, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
    var c = canvas(w, hh), x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, cw, ch, 0, 0, c.width, c.height);
    return c;
  }
  function toCanvas(d, maxSide, bg) {
    var s = maxSide && Math.max(d.w, d.h) > maxSide ? maxSide / Math.max(d.w, d.h) : 1;
    var el = d.el; if (d.vector) el.vector = true;
    return draw(el, d.w, d.h, Math.round(d.w * s), Math.round(d.h * s), bg);
  }
  var MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  var EXT = { jpg: 'jpg', png: 'png', webp: 'webp' };
  function encode(c, fmtk, q) {
    return new Promise(function (res, rej) {
      c.toBlob(function (b) {
        if (!b) return rej(new Error('이미지를 저장하지 못했습니다. 크기가 너무 크면 줄여서 다시 시도하세요.'));
        if (fmtk === 'webp' && b.type !== 'image/webp') return rej(new Error('이 브라우저는 WebP 저장을 지원하지 않습니다. JPG나 PNG를 고르거나 크롬·엣지에서 사용하세요.'));
        res(b);
      }, MIME[fmtk], q);
    });
  }
  function hasAlpha(c) {
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (var i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
    return false;
  }
  function trimAlpha(c, pad) {
    var w = c.width, hh = c.height, d = c.getContext('2d').getImageData(0, 0, w, hh).data, x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (var y = 0; y < hh; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c;
    var p = pad || 0, o = canvas(x1 - x0 + 1 + p * 2, y1 - y0 + 1 + p * 2);
    o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, p, p, x1 - x0 + 1, y1 - y0 + 1);
    o._trim = [x0, y0, x1, y1];
    return o;
  }
  function thumb(src, w, hh, size) {
    var s = Math.min(1, (size || 88) / Math.max(w, hh)), c = canvas(w * s, hh * s); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function zipAll(items, zipName, U) {
    return ZIP().then(function (Z) {
      var z = new Z(), used = {};
      items.forEach(function (it) { var n = it.name, k = 2; while (used[n.toLowerCase()]) n = it.name.replace(/(\.[^.]+)?$/, '(' + (k++) + ')$1'); used[n.toLowerCase()] = 1; z.file(n, it.blob); });
      return z.generateAsync({ type: 'blob' }, function (m) { if (U) U.prog(m.percent / 100); });
    }).then(function (b) { save(b, zipName); return b; });
  }
  function hex2rgb(s) { s = s.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }

  var T = {};

  // =====================================================================
  // 메타데이터(EXIF·DPI) — 사진을 다시 압축하지 않고 파일 바이트만 고칩니다(무손실).
  function u8str(u8, s, n) { var t = ''; for (var i = 0; i < n && s + i < u8.length; i++) t += String.fromCharCode(u8[s + i]); return t; }
  function rd32(u8, i) { return ((u8[i] << 24) | (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3]) >>> 0; }
  function wr32(u8, i, v) { u8[i] = v >>> 24 & 255; u8[i + 1] = v >>> 16 & 255; u8[i + 2] = v >>> 8 & 255; u8[i + 3] = v & 255; }
  function cat(parts) {
    var n = 0; parts.forEach(function (p) { n += p.length; });
    var o = new Uint8Array(n), k = 0; parts.forEach(function (p) { o.set(p, k); k += p.length; }); return o;
  }
  var CRC_T = null;
  function crc32(u8, s, e) {
    if (!CRC_T) { CRC_T = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var i = s; i < e; i++) crc = CRC_T[(crc ^ u8[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // ---- JPEG ----
  function jpegSegs(u8) {
    if (u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
    var segs = [{ m: 0xD8, s: 0, e: 2 }], i = 2;
    while (i + 3 < u8.length) {
      if (u8[i] !== 0xFF) return null;
      var m = u8[i + 1];
      if (m === 0xFF) { i++; continue; }
      if ((m >= 0xD0 && m <= 0xD7) || m === 0x01) { segs.push({ m: m, s: i, e: i + 2 }); i += 2; continue; }
      if (m === 0xD9) { segs.push({ m: m, s: i, e: i + 2 }); break; }
      var len = (u8[i + 2] << 8) | u8[i + 3], e = i + 2 + len;
      segs.push({ m: m, s: i, e: e, d: i + 4 });
      if (m === 0xDA) {
        // 압축 데이터 뒤의 첫 FF D9 = 기본 이미지의 끝
        var j = e; while (j + 1 < u8.length && !(u8[j] === 0xFF && u8[j + 1] === 0xD9)) j++;
        segs.push({ m: -1, s: e, e: Math.min(u8.length, j + 2), eoi: j + 2 });
        if (j + 2 < u8.length) segs.push({ m: -2, s: j + 2, e: u8.length });   // 뒤에 붙은 데이터(보조 이미지 등)
        break;
      }
      i = e;
    }
    return segs;
  }
  function segKind(u8, sg) {
    if (sg.m === 0xE1) { if (u8str(u8, sg.d, 6) === 'Exif\0\0') return 'exif'; if (u8str(u8, sg.d, 28) === 'http://ns.adobe.com/xap/1.0/') return 'xmp'; if (u8str(u8, sg.d, 34) === 'http://ns.adobe.com/xmp/extension/') return 'xmp'; return 'app1'; }
    if (sg.m === 0xE0 && u8str(u8, sg.d, 5) === 'JFIF\0') return 'jfif';
    if (sg.m === 0xE2 && u8str(u8, sg.d, 12) === 'ICC_PROFILE\0') return 'icc';
    if (sg.m === 0xE2 && u8str(u8, sg.d, 4) === 'MPF\0') return 'mpf';
    if (sg.m === 0xED) return 'iptc';
    if (sg.m === 0xFE) return 'com';
    if (sg.m >= 0xE3 && sg.m <= 0xEF) return 'app';
    return '';
  }

  // ---- TIFF(EXIF) 읽기 ----
  var TSZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  function tiffParse(u8, off, len) {
    if (off + 8 > u8.length) return null;
    len = Math.min(len, u8.length - off);
    var dv = new DataView(u8.buffer, u8.byteOffset + off, len), bo = dv.getUint16(0), le = bo === 0x4949;
    if ((bo !== 0x4949 && bo !== 0x4D4D) || dv.getUint16(2, le) !== 42) return null;
    function val(type, cnt, p) {
      var sz = TSZ[type] || 1;
      if (type === 2) { var s = ''; for (var i = 0; i < cnt && p + i < len; i++) { var c = dv.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } try { s = decodeURIComponent(escape(s)); } catch (e) { } return s.trim(); }
      var out = [];
      for (var k = 0; k < Math.min(cnt, 64); k++) {
        var q = p + k * sz; if (q + sz > len) break;
        if (type === 3) out.push(dv.getUint16(q, le)); else if (type === 4) out.push(dv.getUint32(q, le));
        else if (type === 5) { var d = dv.getUint32(q + 4, le); out.push(d ? dv.getUint32(q, le) / d : 0); }
        else if (type === 10) { var d2 = dv.getInt32(q + 4, le); out.push(d2 ? dv.getInt32(q, le) / d2 : 0); }
        else if (type === 9) out.push(dv.getInt32(q, le)); else if (type === 8) out.push(dv.getInt16(q, le));
        else out.push(dv.getUint8(q));
      }
      return cnt === 1 ? out[0] : out;
    }
    function ifd(p) {
      var o = {}; if (!p || p + 2 > len) return o;
      var n = dv.getUint16(p, le); if (n > 1000) return o;
      for (var i = 0; i < n; i++) {
        var e = p + 2 + i * 12; if (e + 12 > len) break;
        var tag = dv.getUint16(e, le), type = dv.getUint16(e + 2, le), cnt = dv.getUint32(e + 4, le), sz = (TSZ[type] || 0) * cnt;
        if (!TSZ[type]) continue;
        var vp = sz <= 4 ? e + 8 : dv.getUint32(e + 8, le);
        if (vp + sz > len) continue;
        o[tag] = { tag: tag, type: type, cnt: cnt, e: off + e, vp: off + vp, raw: u8.subarray(off + vp, off + vp + sz), v: val(type, cnt, vp) };
      }
      o._next = p + 2 + n * 12 + 4 <= len ? dv.getUint32(p + 2 + n * 12, le) : 0;
      return o;
    }
    var i0 = ifd(dv.getUint32(4, le)), ex = i0[0x8769] ? ifd(i0[0x8769].v) : {}, gps = i0[0x8825] ? ifd(i0[0x8825].v) : {};
    return { le: le, off: off, ifd0: i0, exif: ex, gps: gps, ifd1: i0._next ? ifd(i0._next) : {} };
  }
  // TIFF(EXIF) 쓰기: entries = [{tag,type,cnt,raw}]
  function tiffWrite(le, ifd0, exif) {
    function sizeOf(list) { var n = 2 + list.length * 12 + 4, d = 0; list.forEach(function (e) { if (e.raw.length > 4) d += e.raw.length + (e.raw.length & 1); }); return [n, d]; }
    ifd0 = ifd0.slice().sort(function (a, b) { return a.tag - b.tag; });
    exif = (exif || []).slice().sort(function (a, b) { return a.tag - b.tag; });
    var hasEx = exif.length > 0;
    if (hasEx) ifd0.push({ tag: 0x8769, type: 4, cnt: 1, raw: new Uint8Array(4), ptr: 1 });
    ifd0.sort(function (a, b) { return a.tag - b.tag; });
    var s0 = sizeOf(ifd0), s1 = hasEx ? sizeOf(exif) : [0, 0], total = 8 + s0[0] + s0[1] + s1[0] + s1[1];
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint16(0, le ? 0x4949 : 0x4D4D); dv.setUint16(2, 42, le); dv.setUint32(4, 8, le);
    function put(list, p, dataAt, exifAt) {
      dv.setUint16(p, list.length, le); var d = dataAt;
      list.forEach(function (e, i) {
        var q = p + 2 + i * 12; dv.setUint16(q, e.tag, le); dv.setUint16(q + 2, e.type, le); dv.setUint32(q + 4, e.cnt, le);
        if (e.ptr) dv.setUint32(q + 8, exifAt, le);
        else if (e.raw.length <= 4) out.set(e.raw, q + 8);
        else { dv.setUint32(q + 8, d, le); out.set(e.raw, d); d += e.raw.length + (e.raw.length & 1); }
      });
      dv.setUint32(p + 2 + list.length * 12, 0, le);
    }
    var p1 = 8 + s0[0] + s0[1];
    put(ifd0, 8, 8 + s0[0], p1);
    if (hasEx) put(exif, p1, p1 + s1[0], 0);
    return out;
  }
  function shortRaw(le, v) { var r = new Uint8Array(2); new DataView(r.buffer).setUint16(0, v, le); return r; }
  function app1Exif(tiff) {
    var n = tiff.length + 8; if (n > 65535) return null;
    return cat([new Uint8Array([0xFF, 0xE1, n >> 8 & 255, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]), tiff]);   // 길이 = 길이 2바이트 + 'Exif\0\0' 6바이트 + TIFF
  }

  // ---- PNG ----
  function pngChunks(u8) {
    if (u8.length < 8 || u8[0] !== 137 || u8[1] !== 80 || u8[2] !== 78 || u8[3] !== 71) return null;
    var out = [], i = 8;
    while (i + 12 <= u8.length) {
      var n = rd32(u8, i), t = u8str(u8, i + 4, 4); out.push({ t: t, s: i, e: i + 12 + n, d: i + 8, n: n }); i += 12 + n; if (t === 'IEND') break;
    }
    return out;
  }
  function pngChunk(type, data) {
    var o = new Uint8Array(12 + data.length); wr32(o, 0, data.length);
    for (var i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
    o.set(data, 8); wr32(o, 8 + data.length, crc32(o, 4, 8 + data.length)); return o;
  }
  // ---- WebP ----
  function webpChunks(u8) {
    if (u8str(u8, 0, 4) !== 'RIFF' || u8str(u8, 8, 4) !== 'WEBP') return null;
    var out = [], i = 12;
    while (i + 8 <= u8.length) { var n = u8[i + 4] | u8[i + 5] << 8 | u8[i + 6] << 16 | u8[i + 7] << 24; var e = i + 8 + n + (n & 1); out.push({ t: u8str(u8, i, 4), s: i, e: Math.min(e, u8.length), d: i + 8, n: n }); i = e; }
    return out;
  }
  function webpBuild(u8, chunks) {
    var body = cat(chunks.map(function (c) { return u8.subarray(c.s, c.e); })), head = new Uint8Array(12);
    head.set([82, 73, 70, 70]); var n = body.length + 4; head[4] = n & 255; head[5] = n >> 8 & 255; head[6] = n >> 16 & 255; head[7] = n >> 24 & 255; head.set([87, 69, 66, 80], 8);
    return cat([head, body]);
  }

  // ---- EXIF 찾기 (JPEG·PNG·WebP·HEIC) ----
  function findExif(u8, k) {
    var i, s;
    if (k === 'jpg') { s = jpegSegs(u8); if (s) for (i = 0; i < s.length; i++) if (segKind(u8, s[i]) === 'exif') return tiffParse(u8, s[i].d + 6, s[i].e - s[i].d - 6); return null; }
    if (k === 'png') { s = pngChunks(u8); if (s) for (i = 0; i < s.length; i++) if (s[i].t === 'eXIf') return tiffParse(u8, s[i].d, s[i].n); return null; }
    if (k === 'webp') { s = webpChunks(u8); if (s) for (i = 0; i < s.length; i++) if (s[i].t === 'EXIF') { var o = s[i].d + (u8str(u8, s[i].d, 6) === 'Exif\0\0' ? 6 : 0); return tiffParse(u8, o, s[i].n); } return null; }
    // HEIC 등: 파일 안에서 EXIF 머리말을 찾음
    var lim = Math.min(u8.length - 10, 64 * 1048576);
    for (i = 0; i < lim; i++) if (u8[i] === 0x45 && u8[i + 1] === 0x78 && u8[i + 2] === 0x69 && u8[i + 3] === 0x66 && u8[i + 4] === 0 && u8[i + 5] === 0 && (u8[i + 6] === 0x4D || u8[i + 6] === 0x49)) return tiffParse(u8, i + 6, u8.length - i - 6);
    return null;
  }
  function hasXmp(u8, k) {
    if (k === 'jpg') { var s = jpegSegs(u8) || []; return s.some(function (g) { return segKind(u8, g) === 'xmp'; }); }
    if (k === 'png') return (pngChunks(u8) || []).some(function (c) { return c.t === 'iTXt' && u8str(u8, c.d, 17) === 'XML:com.adobe.xmp'; });
    if (k === 'webp') return (webpChunks(u8) || []).some(function (c) { return c.t === 'XMP '; });
    return false;
  }
  function gpsOf(t) {
    if (!t || !t.gps || !t.gps[2] || !t.gps[4]) return null;
    function deg(a) { a = [].concat(a); return (a[0] || 0) + (a[1] || 0) / 60 + (a[2] || 0) / 3600; }
    var lat = deg(t.gps[2].v), lon = deg(t.gps[4].v);
    if (t.gps[1] && /S/i.test(t.gps[1].v)) lat = -lat; if (t.gps[3] && /W/i.test(t.gps[3].v)) lon = -lon;
    if (!lat && !lon) return null;
    return { lat: lat, lon: lon, alt: t.gps[6] ? +t.gps[6].v : null };
  }
  // 실제 정보 항목 수: 다음 IFD 위치(_next)와 하위 묶음을 가리키는 포인터(EXIF·GPS·Interop)는 세지 않음
  var EXIF_PTR = { 34665: 1, 34853: 1, 40965: 1 };
  function exifCount(t) {
    var n = 0; if (!t) return 0;
    [t.ifd0, t.exif, t.gps].forEach(function (o) { for (var k in o || {}) if (k !== '_next' && !EXIF_PTR[k]) n++; });
    return n;
  }
  function exifSummary(t) {
    if (!t) return [];
    var i0 = t.ifd0, ex = t.exif, rows = [];
    function g(o, k) { return o[k] ? o[k].v : null; }
    var mk = g(i0, 0x010F), md = g(i0, 0x0110);
    if (mk || md) rows.push(['카메라·휴대폰', [mk, md && mk && String(md).indexOf(mk) === 0 ? String(md).slice(mk.length).trim() : md].filter(Boolean).join(' ')]);
    var dt = g(ex, 0x9003) || g(i0, 0x0132); if (dt) rows.push(['찍은 날짜', String(dt).replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3') + (g(ex, 0x9011) ? ' (' + g(ex, 0x9011) + ')' : '')]);
    var gp = gpsOf(t); if (gp) rows.push(['위치(GPS)', gp.lat.toFixed(6) + ', ' + gp.lon.toFixed(6) + (gp.alt != null ? ' · 고도 ' + Math.round(gp.alt) + 'm' : '')]);
    var ln = g(ex, 0xA434); if (ln) rows.push(['렌즈', ln]);
    var et = g(ex, 0x829A), fn = g(ex, 0x829D), iso = g(ex, 0x8827), fl = g(ex, 0x920A), parts = [];
    if (et) parts.push(et >= 1 ? et + '초' : '1/' + Math.round(1 / et) + '초'); if (fn) parts.push('f/' + (+fn).toFixed(1)); if (iso) parts.push('ISO ' + [].concat(iso)[0]); if (fl) parts.push((+fl).toFixed(0) + 'mm');
    if (parts.length) rows.push(['촬영 설정', parts.join(' · ')]);
    var sw = g(i0, 0x0131); if (sw) rows.push(['소프트웨어', sw]);
    var ar = g(i0, 0x013B); if (ar) rows.push(['작성자', ar]);
    var cp = g(i0, 0x8298); if (cp) rows.push(['저작권', cp]);
    var sn = g(ex, 0xA431); if (sn) rows.push(['기기 일련번호', sn]);
    var or = g(i0, 0x0112); if (or && or !== 1) rows.push(['회전 정보', ({ 3: '180°', 6: '시계 방향 90°', 8: '반시계 방향 90°', 2: '좌우 반전', 4: '상하 반전', 5: '반전+회전', 7: '반전+회전' })[or] || String(or)]);
    var n = exifCount(t);
    rows.push(['전체 항목 수', n + '개' + (t.ifd1 && t.ifd1[0x0201] ? ' (+ 미리보기 썸네일)' : '')]);
    return rows;
  }

  // ---- 메타데이터 지우기 (무손실) ----
  // mode: 'all' 전부 삭제(회전 정보만 남김) / 'gps' 위치·썸네일·제조사 메모만 삭제
  function stripMeta(u8, k, mode) {
    var t, s, i, orient = 1;
    if (k === 'jpg') {
      s = jpegSegs(u8); if (!s) throw new Error('JPG 구조를 읽지 못했습니다.');
      var keep = [], ex = null;
      s.forEach(function (g) {
        var kd = segKind(u8, g);
        if (g.m === -2) return;                                   // 뒤에 붙은 보조 이미지(원본 사진·깊이 정보 등)는 버림
        if (kd === 'exif') { ex = g; return; }
        if (kd === 'xmp' || kd === 'iptc' || kd === 'com' || kd === 'mpf') return;
        if (mode === 'all' && (kd === 'app' || kd === 'app1')) return;
        keep.push(g);
      });
      var app = null;
      if (ex) {
        t = tiffParse(u8, ex.d + 6, ex.e - ex.d - 6);
        if (t) {
          if (t.ifd0[0x0112]) orient = +t.ifd0[0x0112].v || 1;
          if (mode === 'gps') {
            var DROP0 = { 0x8825: 1, 0x8769: 1, 0xA005: 1, 0x02BC: 1, 0x83BB: 1, 0x8649: 1, 0x8773: 1 }, DROPX = { 0x927C: 1, 0xA005: 1 };
            var l0 = [], lx = [];
            Object.keys(t.ifd0).forEach(function (kk) { var e = t.ifd0[kk]; if (kk !== '_next' && !DROP0[e.tag]) l0.push({ tag: e.tag, type: e.type, cnt: e.cnt, raw: e.raw }); });
            Object.keys(t.exif).forEach(function (kk) { var e = t.exif[kk]; if (kk !== '_next' && !DROPX[e.tag]) lx.push({ tag: e.tag, type: e.type, cnt: e.cnt, raw: e.raw }); });
            app = app1Exif(tiffWrite(t.le, l0, lx));
          }
        }
      }
      if (!app && orient !== 1) app = app1Exif(tiffWrite(false, [{ tag: 0x0112, type: 3, cnt: 1, raw: shortRaw(false, orient) }]));
      var at = 0; keep.forEach(function (g, idx) { if (segKind(u8, g) === 'jfif') at = idx; });   // EXIF는 SOI(또는 JFIF) 바로 뒤에
      var parts = [];
      keep.forEach(function (g, idx) { parts.push(u8.subarray(g.s, g.e)); if (app && idx === at) parts.push(app); });
      return cat(parts);
    }
    if (k === 'png') {
      s = pngChunks(u8); if (!s) throw new Error('PNG 구조를 읽지 못했습니다.');
      var DROP = { eXIf: 1, tEXt: 1, zTXt: 1, iTXt: 1, tIME: 1 };
      return cat([u8.subarray(0, 8)].concat(s.filter(function (c) { return !DROP[c.t]; }).map(function (c) { return u8.subarray(c.s, c.e); })));
    }
    if (k === 'webp') {
      s = webpChunks(u8); if (!s) throw new Error('WebP 구조를 읽지 못했습니다.');
      var ks = s.filter(function (c) { return c.t !== 'EXIF' && c.t !== 'XMP '; }), out = webpBuild(u8, ks);
      var vx = webpChunks(out).filter(function (c) { return c.t === 'VP8X'; })[0]; if (vx) out[vx.d] &= ~0x0C;
      return out;
    }
    throw new Error('이 형식은 무손실로 정보를 지울 수 없습니다.');
  }

  // ---- DPI 읽기·쓰기 (무손실) ----
  function readDpi(u8, k) {
    var s, i;
    if (k === 'jpg') {
      s = jpegSegs(u8) || []; var jf = null, ex = null;
      s.forEach(function (g) { var kd = segKind(u8, g); if (kd === 'jfif' && !jf) jf = g; if (kd === 'exif' && !ex) ex = g; });
      if (ex) { var t = tiffParse(u8, ex.d + 6, ex.e - ex.d - 6); if (t && t.ifd0[0x011A]) { var u = t.ifd0[0x0128] ? t.ifd0[0x0128].v : 2, x = +t.ifd0[0x011A].v; if (x) return { dpi: Math.round(u === 3 ? x * 2.54 : x), from: 'EXIF' }; } }
      if (jf) { var un = u8[jf.d + 7], xd = (u8[jf.d + 8] << 8) | u8[jf.d + 9]; if (un === 1) return { dpi: xd, from: 'JFIF' }; if (un === 2) return { dpi: Math.round(xd * 2.54), from: 'JFIF' }; }
      return null;
    }
    if (k === 'png') {
      s = pngChunks(u8) || [];
      for (i = 0; i < s.length; i++) if (s[i].t === 'pHYs' && u8[s[i].d + 8] === 1) return { dpi: Math.round(rd32(u8, s[i].d) * 0.0254), from: 'pHYs' };
      return null;
    }
    return null;
  }
  function writeDpi(u8, k, dpi) {
    dpi = Math.max(1, Math.min(65535, Math.round(dpi)));
    var s, i;
    if (k === 'jpg') {
      var out = u8.slice(); s = jpegSegs(out); if (!s) throw new Error('JPG 구조를 읽지 못했습니다.');
      var jf = null, ex = null;
      s.forEach(function (g) { var kd = segKind(out, g); if (kd === 'jfif' && !jf) jf = g; if (kd === 'exif' && !ex) ex = g; });
      if (ex) {
        var t = tiffParse(out, ex.d + 6, ex.e - ex.d - 6);
        if (t) {
          var dv = new DataView(out.buffer);
          [0x011A, 0x011B].forEach(function (tg) { var e = t.ifd0[tg]; if (e && e.type === 5) { dv.setUint32(e.vp, dpi, t.le); dv.setUint32(e.vp + 4, 1, t.le); } });
          var ru = t.ifd0[0x0128]; if (ru && ru.type === 3) dv.setUint16(ru.e + 8, 2, t.le);
        }
      }
      if (jf) { out[jf.d + 7] = 1; out[jf.d + 8] = dpi >> 8; out[jf.d + 9] = dpi & 255; out[jf.d + 10] = dpi >> 8; out[jf.d + 11] = dpi & 255; return out; }
      var app0 = new Uint8Array([0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]);
      return cat([out.subarray(0, 2), app0, out.subarray(2)]);
    }
    if (k === 'png') {
      s = pngChunks(u8); if (!s) throw new Error('PNG 구조를 읽지 못했습니다.');
      var ppm = Math.round(dpi / 0.0254), d = new Uint8Array(9); wr32(d, 0, ppm); wr32(d, 4, ppm); d[8] = 1;
      var ph = pngChunk('pHYs', d), parts = [u8.subarray(0, 8)], done = false;
      s.forEach(function (c) { if (c.t === 'pHYs') return; if (!done && (c.t === 'IDAT')) { parts.push(ph); done = true; } parts.push(u8.subarray(c.s, c.e)); });
      return cat(parts);
    }
    throw new Error('DPI는 JPG와 PNG에만 기록할 수 있습니다.');
  }

  // 사진 한 장을 여는 공통 틀
  function singleImage(setup) {
    var U = ui(), cur = null;
    var head = h('div', { class: 'yi-row', style: 'margin-top:0', hidden: true }), body = h('div', { hidden: true });
    var dz = dropzone({ accept: setup.accept, title: setup.title, sub: setup.sub, filter: setup.filter, onBad: function () { U.say(setup.bad || '사진 파일만 올릴 수 있습니다.', 'err'); }, onFiles: function (fs) { open(fs[0]); } });
    root.appendChild(h('div', { class: 'yi-card' }, [dz, head, body, U.bar, U.msg, U.res]));
    onPaste(function (fs) { open(fs[0]); });
    function open(f) {
      U.say('사진을 여는 중…'); U.done(''); U.prog(null);
      decode(f).then(function (d) {
        cur = { file: f, d: d, name: base(f.name), kind: d.kind };
        dz.hidden = true; head.hidden = false; body.hidden = false; head.innerHTML = '';
        head.appendChild(h('b', { text: f.name, style: 'word-break:break-all' }));
        head.appendChild(h('span', { style: 'color:#5d6570;font-size:14px', text: d.w + '×' + d.h + ' · ' + fmt(f.size) }));
        head.appendChild(h('button', { class: 'yi-btn sm', type: 'button', onclick: reset }, ['다른 사진']));
        body.innerHTML = ''; U.say('');
        return setup.ready(cur, body, U);
      }).catch(function (e) { U.fail(e); });
    }
    function reset() { cur = null; dz.hidden = false; head.hidden = true; body.hidden = true; body.innerHTML = ''; U.say(''); U.done(''); U.prog(null); }
    return U;
  }
  function copyPng(c, U) {
    if (!(navigator.clipboard && window.ClipboardItem)) { U.say('이 브라우저는 이미지 복사를 지원하지 않습니다. PNG 저장을 이용하세요.', 'err'); return; }
    c.toBlob(function (b) { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { U.say('복사했습니다. 한글·워드·PPT에 붙여넣기(Ctrl+V) 하세요.', 'ok'); }, function () { U.say('복사하지 못했습니다. PNG 저장을 이용하세요.', 'err'); }); }, 'image/png');
  }

  // =====================================================================
  // 도장·서명 배경 투명하게
  // 종이 색(조명 얼룩 포함)을 칸별로 추정한 뒤, 잉크가 종이보다 얼마나 빛을 흡수했는지로 투명도를 정합니다.
  function paperModel(px, W, H) {
    var B = Math.max(8, Math.round(Math.max(W, H) / 48)), gw = Math.ceil(W / B), gh = Math.ceil(H / B), n = gw * gh;
    var R = new Float32Array(n), G = new Float32Array(n), Bl = new Float32Array(n), L = new Float32Array(n);
    var i, x, y, bx, by, lum = new Uint8Array(W * H);
    for (i = 0; i < W * H; i++) lum[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;
    // 전체 종이 색: 가장 밝은 5% 평균
    var hist = new Uint32Array(256); for (i = 0; i < W * H; i++) hist[lum[i]]++;
    var need = W * H * 0.05, acc = 0, t95 = 255; for (t95 = 255; t95 > 0; t95--) { acc += hist[t95]; if (acc >= need) break; }
    var gR = 0, gG = 0, gB = 0, gn = 0; for (i = 0; i < W * H; i++) if (lum[i] >= t95) { gR += px[i * 4]; gG += px[i * 4 + 1]; gB += px[i * 4 + 2]; gn++; }
    gR /= gn || 1; gG /= gn || 1; gB /= gn || 1; var gL = (gR * 77 + gG * 150 + gB * 29) / 256;
    // 칸별 밝은 쪽(상위 15%) 평균 색
    for (by = 0; by < gh; by++) for (bx = 0; bx < gw; bx++) {
      var hh2 = new Uint16Array(64), cnt = 0, x0 = bx * B, y0 = by * B, x1 = Math.min(W, x0 + B), y1 = Math.min(H, y0 + B);
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { hh2[lum[y * W + x] >> 2]++; cnt++; }
      var nd = cnt * 0.15, a2 = 0, tb = 63; for (tb = 63; tb > 0; tb--) { a2 += hh2[tb]; if (a2 >= nd) break; }
      var r = 0, g = 0, b = 0, m = 0;
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { var k = y * W + x; if (lum[k] >> 2 >= tb) { r += px[k * 4]; g += px[k * 4 + 1]; b += px[k * 4 + 2]; m++; } }
      var j = by * gw + bx; R[j] = r / m; G[j] = g / m; Bl[j] = b / m; L[j] = (R[j] * 77 + G[j] * 150 + Bl[j] * 29) / 256;
    }
    // 잉크로 가득 찬 칸은 주변(반경 2칸)에서 가장 밝은 칸 색으로 바꿈
    var R2 = new Float32Array(n), G2 = new Float32Array(n), B2 = new Float32Array(n);
    for (by = 0; by < gh; by++) for (bx = 0; bx < gw; bx++) {
      // 주변 5×5칸의 중간 밝기보다 확연히 어두운 칸(= 잉크로 덮인 칸)만 가장 밝은 이웃 색으로 바꿈. 완만한 그림자는 그대로 둠
      var best = -1, bj = by * gw + bx, nb = [];
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) { var yy = by + dy, xx = bx + dx; if (yy < 0 || xx < 0 || yy >= gh || xx >= gw) continue; var q = yy * gw + xx; nb.push(L[q]); if (L[q] > best) { best = L[q]; bj = q; } }
      nb.sort(function (p1, p2) { return p1 - p2; });
      var o = by * gw + bx, med = nb[nb.length >> 1];
      if (L[o] >= med * 0.9) bj = o;
      R2[o] = R[bj]; G2[o] = G[bj]; B2[o] = Bl[bj];
      var sat = Math.max(R2[o], G2[o], B2[o]) - Math.min(R2[o], G2[o], B2[o]);
      if ((R2[o] * 77 + G2[o] * 150 + B2[o] * 29) / 256 < gL * 0.6 || sat > 60) { R2[o] = gR; G2[o] = gG; B2[o] = gB; }
    }
    // 부드럽게 (3×3 평균 두 번)
    function blur(A) { var O = new Float32Array(n); for (by = 0; by < gh; by++) for (bx = 0; bx < gw; bx++) { var s = 0, c = 0; for (var dy2 = -1; dy2 <= 1; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) { var y3 = by + dy2, x3 = bx + dx2; if (y3 < 0 || x3 < 0 || y3 >= gh || x3 >= gw) continue; s += A[y3 * gw + x3]; c++; } O[by * gw + bx] = s / c; } return O; }
    R2 = blur(blur(R2)); G2 = blur(blur(G2)); B2 = blur(blur(B2));
    return { B: B, gw: gw, gh: gh, R: R2, G: G2, Bl: B2, paper: [gR, gG, gB] };
  }
  function stampScores(px, W, H, pm) {
    var n = W * H, dR = new Float32Array(n), dG = new Float32Array(n), dB = new Float32Array(n), B = pm.B, gw = pm.gw, gh = pm.gh;
    for (var y = 0; y < H; y++) {
      var fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / B - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (var x = 0; x < W; x++) {
        var fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / B - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        var a = y0 * gw + x0, b = y0 * gw + x1, c = y1 * gw + x0, d = y1 * gw + x1;
        var w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
        var br = pm.R[a] * w00 + pm.R[b] * w10 + pm.R[c] * w01 + pm.R[d] * w11, bg = pm.G[a] * w00 + pm.G[b] * w10 + pm.G[c] * w01 + pm.G[d] * w11, bb = pm.Bl[a] * w00 + pm.Bl[b] * w10 + pm.Bl[c] * w01 + pm.Bl[d] * w11;
        var i = y * W + x, p = i * 4;
        dR[i] = Math.max(0, Math.min(1, (br - px[p]) / Math.max(br, 40))); dG[i] = Math.max(0, Math.min(1, (bg - px[p + 1]) / Math.max(bg, 40))); dB[i] = Math.max(0, Math.min(1, (bb - px[p + 2]) / Math.max(bb, 40)));
      }
    }
    return { dR: dR, dG: dG, dB: dB };
  }
  function inkScore(ink, r, g, b) {
    if (ink === 'red') return Math.min(g, b) - r;
    if (ink === 'blue') return Math.min(r, g) - b;
    var mn = Math.min(r, g, b), mx = Math.max(r, g, b); return mn - 0.5 * (mx - mn);
  }
  function detectInk(sc) {
    var c = { red: 0, blue: 0, black: 0 }, n = sc.dR.length, step = Math.max(1, Math.floor(n / 400000));
    for (var i = 0; i < n; i += step) {
      var r = sc.dR[i], g = sc.dG[i], b = sc.dB[i];
      if (Math.min(g, b) - r > 0.3) c.red++; else if (Math.min(r, g) - b > 0.3) c.blue++; else if (inkScore('black', r, g, b) > 0.4) c.black++;
    }
    // 빨간 도장은 검은 글씨와 함께 찍힌 경우가 많아 조금 우대
    var k = 'black'; if (c.red * 1.6 >= c.black && c.red >= c.blue && c.red > 0) k = 'red'; else if (c.blue * 1.3 >= c.black && c.blue > c.red && c.blue > 0) k = 'blue';
    return { ink: k, counts: c };
  }
  function stampAlpha(sc, W, H, st, inkKind) {
    var n = W * H, A = new Float32Array(n), s = st.sens / 100;
    var lo = inkKind === 'black' ? 0.40 - 0.25 * s : 0.30 - 0.18 * s, hi = lo + (inkKind === 'black' ? 0.22 : 0.18);
    var gam = Math.pow(2, (50 - st.dark) / 35);
    for (var i = 0; i < n; i++) {
      var v = inkScore(inkKind, sc.dR[i], sc.dG[i], sc.dB[i]), a = v <= lo ? 0 : v >= hi ? 1 : (v - lo) / (hi - lo);
      a = a * a * (3 - 2 * a); A[i] = a > 0 ? Math.pow(a, gam) : 0;
    }
    // 잡티 제거: 진한 픽셀끼리 이어진 덩어리 중 작은 것을 지움
    var lab = new Int32Array(n).fill(-1), sizes = [], stack = new Int32Array(n), ink = 0, x, y, i2;
    for (i2 = 0; i2 < n; i2++) if (A[i2] > 0.5) ink++;
    for (i2 = 0; i2 < n; i2++) {
      if (A[i2] <= 0.5 || lab[i2] >= 0) continue;
      var id = sizes.length, sp = 0, cnt = 0; stack[sp++] = i2; lab[i2] = id;
      while (sp) {
        var q = stack[--sp]; cnt++; x = q % W; y = (q - x) / W;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          var r = yy * W + xx; if (lab[r] < 0 && A[r] > 0.5) { lab[r] = id; stack[sp++] = r; }
        }
      }
      sizes.push(cnt);
    }
    var minA = st.clean > 0 ? Math.max(3, st.clean / 100 * 0.02 * ink) : 0, keep = sizes.map(function (c) { return c >= minA; });
    var kept = 0, removed = 0; keep.forEach(function (k, j) { if (k) kept++; else removed++; });
    for (i2 = 0; i2 < n; i2++) {
      if (A[i2] <= 0) continue;
      if (lab[i2] >= 0) { if (!keep[lab[i2]]) A[i2] = 0; continue; }
      // 옅은 가장자리 픽셀: 이웃에 남긴 덩어리가 있을 때만 유지
      x = i2 % W; y = (i2 - x) / W; var ok = false;
      for (var dy2 = -1; dy2 <= 1 && !ok; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) { var x3 = x + dx2, y3 = y + dy2; if (x3 < 0 || y3 < 0 || x3 >= W || y3 >= H) continue; var l2 = lab[y3 * W + x3]; if (l2 >= 0 && keep[l2]) { ok = true; break; } }
      if (!ok) A[i2] = 0;
    }
    return { A: A, parts: kept, removed: removed };
  }
  var INK = { red: [216, 30, 30], blue: [31, 63, 168], black: [17, 17, 17] };
  function vivid(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, hh = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
    s = Math.min(1, s * 1.3); l = Math.min(l, 0.45);
    function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
    if (!s) return [l * 255, l * 255, l * 255];
    var q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q2;
    return [f(p2, q2, hh + 1 / 3) * 255, f(p2, q2, hh) * 255, f(p2, q2, hh - 1 / 3) * 255];
  }

  T.stamp = function () {
    singleImage({
      title: '도장·서명 사진을 여기로 끌어오거나 눌러서 선택하세요',
      sub: '종이에 찍은 도장·서명을 휴대폰으로 찍은 사진도 됩니다. 사진은 이 기기에서만 처리됩니다.',
      ready: function (cur, body, U) {
        var src = toCanvas(cur.d, 2000, '#ffffff'), W = src.width, H = src.height;
        var px = src.getContext('2d').getImageData(0, 0, W, H).data;
        U.say('종이 색과 잉크를 분석하는 중…');
        return tick().then(function () {
          var pm = paperModel(px, W, H), sc = stampScores(px, W, H, pm), det = detectInk(sc);
          var st = { ink: 'auto', sens: 50, clean: 15, color: 'ink', dark: 50, op: 100, size: 'orig', bg: 'chk' }, last = null;
          var inkSeg = seg([['auto', '자동'], ['red', '빨강'], ['blue', '파랑'], ['black', '검정']], 'auto', function (v) { st.ink = v; go(); });
          var colSeg = seg([['ink', '잉크색 선명하게'], ['orig', '원래 질감'], ['red', '빨강'], ['blue', '파랑'], ['black', '검정']], 'ink', function (v) { st.color = v; go(); });
          var sens = slider('민감도', 0, 100, 50, 1, '', function (v) { st.sens = v; go(); });
          var clean = slider('잡티 제거', 0, 100, 15, 1, '', function (v) { st.clean = v; go(); });
          var dark = slider('진하기', 0, 100, 50, 1, '', function (v) { st.dark = v; go(); });
          var op = slider('불투명도', 10, 100, 100, 1, '%', function (v) { st.op = v; go(); });
          var size = sel([['orig', '잘라낸 원래 크기'], ['300', '가로 300px'], ['600', '가로 600px'], ['1000', '가로 1000px']], 'orig'); size.onchange = function () { st.size = size.value; go(); };
          var info = h('p', { class: 'yi-note' });
          body.appendChild(h('div', { class: 'yi-opt' }, [field('잉크 색 찾기', inkSeg), field('결과 색', colSeg), sens, clean, dark, op, field('저장 크기', size, 'yi-stsize')]));
          body.appendChild(info);
          var before = h('div', { class: 'box' }), after = h('div', { class: 'box yi-chk' });
          var bgSeg = seg([['chk', '투명 확인'], ['white', '흰 종이'], ['doc', '문서 위']], 'chk', function (v) { st.bg = v; paintBg(); });
          function paintBg() { after.className = 'box' + (st.bg === 'chk' ? ' yi-chk' : ''); after.style.background = st.bg === 'white' ? '#fff' : st.bg === 'doc' ? 'repeating-linear-gradient(#fff 0 22px,#d9dde2 22px 23px)' : ''; }
          body.appendChild(h('div', { class: 'yi-pv' }, [h('figure', null, [before, h('figcaption', { text: '원본' })]), h('figure', null, [after, h('figcaption', null, ['결과 (투명 PNG) ', bgSeg])])]));
          var pv0 = thumb(src, W, H, 700); before.appendChild(pv0);
          var bSave = h('button', { class: 'yi-btn pri', type: 'button', onclick: function () { if (!last) return; last.toBlob(function (b) { save(b, cur.name + '_투명.png'); U.done('<b>완료!</b> 투명 배경 PNG를 저장했습니다 (' + last.width + '×' + last.height + ', ' + fmt(b.size) + '). '); }, 'image/png'); } }, ['투명 PNG 저장']);
          var bCopy = h('button', { class: 'yi-btn', type: 'button', onclick: function () { if (last) copyPng(last, U); } }, ['이미지 복사']);
          body.appendChild(h('div', { class: 'yi-row' }, [bSave, bCopy]));
          var go = debounce(run, 90);
          function run() {
            var kind = st.ink === 'auto' ? det.ink : st.ink;
            var r = stampAlpha(sc, W, H, st, kind), A = r.A, out = canvas(W, H), g = out.getContext('2d'), im = g.createImageData(W, H), o = im.data;
            var col = INK[st.color], sum = [0, 0, 0], sn = 0, i;
            if (st.color === 'ink') {
              for (i = 0; i < W * H; i++) if (A[i] > 0.85) { sum[0] += px[i * 4]; sum[1] += px[i * 4 + 1]; sum[2] += px[i * 4 + 2]; sn++; }
              col = sn ? vivid([sum[0] / sn, sum[1] / sn, sum[2] / sn]) : INK[kind];
            }
            var opf = st.op / 100, paper = pm.paper, found = 0;
            for (i = 0; i < W * H; i++) {
              var a = A[i]; if (a <= 0) continue; found++;
              var p = i * 4;
              if (st.color === 'orig') { var aa = Math.max(a, 0.2); o[p] = Math.max(0, Math.min(255, paper[0] - (paper[0] - px[p]) / aa)); o[p + 1] = Math.max(0, Math.min(255, paper[1] - (paper[1] - px[p + 1]) / aa)); o[p + 2] = Math.max(0, Math.min(255, paper[2] - (paper[2] - px[p + 2]) / aa)); }
              else { o[p] = col[0]; o[p + 1] = col[1]; o[p + 2] = col[2]; }
              o[p + 3] = Math.round(a * opf * 255);
            }
            g.putImageData(im, 0, 0);
            if (!found) { last = null; after.innerHTML = '<span style="color:#5d6570;font-size:14px">잉크를 찾지 못했습니다. 잉크 색을 직접 고르거나 민감도를 높여 보세요.</span>'; bSave.disabled = bCopy.disabled = true; info.textContent = ''; return; }
            var t = trimAlpha(out, Math.round(Math.max(W, H) * 0.02)), bb = t._trim;
            if (st.size !== 'orig') { var tw = +st.size, s2 = tw / t.width; t = draw(t, t.width, t.height, tw, Math.max(1, Math.round(t.height * s2))); }
            last = t; bSave.disabled = bCopy.disabled = false;
            after.innerHTML = ''; after.appendChild(thumb(t, t.width, t.height, 700)); paintBg();
            info.textContent = '찾은 잉크: ' + ({ red: '빨강', blue: '파랑', black: '검정' })[kind] + (st.ink === 'auto' ? ' (자동)' : '') + ' · 결과 ' + t.width + '×' + t.height + 'px' + (r.removed ? ' · 잡티 ' + r.removed + '개 지움' : '') + '. 흰 부분이 남으면 민감도를 낮추고, 도장이 끊기면 민감도를 높이세요.';
            window.__yhImg = { tool: 'stamp', ink: kind, w: t.width, h: t.height, removed: r.removed, parts: r.parts, bbox: bb, scale: W / cur.d.w };
          }
          U.say(''); run();
        });
      }
    });
  };

  // =====================================================================
  // 배경색 지우기 (누른 색과 비슷한 색을 투명하게)
  T.bgcolor = function () {
    singleImage({
      title: '배경을 지울 사진을 여기로 끌어오거나 눌러서 선택하세요',
      sub: '흰 배경 상품 사진, 스캔한 서명·로고처럼 배경색이 단순할수록 깔끔합니다. 사진은 이 기기에서만 처리됩니다.',
      ready: function (cur, body, U) {
        var src = toCanvas(cur.d, 2500), W = src.width, H = src.height, sd = src.getContext('2d').getImageData(0, 0, W, H).data;
        var st = { mode: PRESET === 'global' ? 'global' : 'flood', tol: 22, feather: 30, choke: 0, fill: 'none', fillc: '#ffffff', trim: false }, picks = [], showOrig = false, last = null;
        var view = canvas(W, H); view.style.maxHeight = '62vh'; view.style.cursor = 'crosshair'; view.className = 'yi-chk';
        var stage = h('div', { class: 'yi-stage' }, [view]);
        var sw = h('div', { class: 'yi-row', style: 'margin-top:8px' });
        var modeSeg = seg([['flood', '누른 곳과 이어진 배경만'], ['global', '사진 전체에서 같은 색']], st.mode, function (v) { st.mode = v; go(); });
        var tol = slider('허용 범위', 0, 100, st.tol, 1, '', function (v) { st.tol = v; go(); });
        var fe = slider('가장자리 부드럽게', 0, 100, st.feather, 1, '', function (v) { st.feather = v; go(); });
        var ch = slider('가장자리 깎기', 0, 3, 0, 1, 'px', function (v) { st.choke = v; go(); });
        var fillSel = sel([['none', '투명하게 (PNG)'], ['#ffffff', '흰색으로 채우기'], ['#000000', '검은색으로 채우기'], ['custom', '다른 색으로 채우기']], 'none');
        var fillC = h('input', { type: 'color', value: '#ffffff', hidden: true, style: 'width:100%;height:38px;border:1px solid #cfd4da;border-radius:8px' });
        fillSel.onchange = function () { st.fill = fillSel.value; fillC.hidden = st.fill !== 'custom'; go(); }; fillC.oninput = function () { go(); };
        var trim = h('input', { type: 'checkbox' }); trim.onchange = function () { st.trim = trim.checked; };
        body.appendChild(h('p', { class: 'yi-note', style: 'margin-top:0', html: '<b>지울 배경을 사진에서 누르세요.</b> 여러 번 누르면 여러 색을 함께 지웁니다. 가장자리 색이 단순하면 <b>자동 선택</b>이 편합니다.' }));
        var bAuto = h('button', { class: 'yi-btn sm', type: 'button', onclick: autoPick }, ['배경 자동 선택']);
        var bUndo = h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { picks.pop(); drawSw(); go(); } }, ['되돌리기']);
        var bClr = h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { picks = []; drawSw(); go(); } }, ['모두 취소']);
        var bOrig = h('button', { class: 'yi-btn sm', type: 'button' }, ['원본 비교(누르고 있기)']);
        ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { bOrig.addEventListener(ev, function () { showOrig = ev === 'pointerdown'; paint(); }); });
        body.appendChild(h('div', { class: 'yi-row', style: 'margin-top:0' }, [bAuto, bUndo, bClr, bOrig]));
        body.appendChild(stage); body.appendChild(sw);
        body.appendChild(h('div', { class: 'yi-opt' }, [field('지우는 방식', h('div', null, [modeSeg, h('p', { class: 'yi-note', style: 'margin:4px 0 0', text: '도장·글자 안쪽처럼 둘러싸인 배경이 남으면 "사진 전체에서 같은 색"을 고르세요.' })])), tol, fe, ch, h('div', null, [h('label', { text: '지운 자리' }), fillSel, fillC])]));
        body.appendChild(h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px' }, [trim, '저장할 때 빈 여백 잘라내기']));
        var bSave = h('button', { class: 'yi-btn pri', type: 'button', disabled: true, onclick: saveIt }, ['PNG 저장']);
        var bCopy = h('button', { class: 'yi-btn', type: 'button', disabled: true, onclick: function () { if (last) copyPng(outCanvas(), U); } }, ['이미지 복사']);
        body.appendChild(h('div', { class: 'yi-row' }, [bSave, bCopy]));
        view.getContext('2d').drawImage(src, 0, 0);
        view.addEventListener('click', function (e) {
          var r = view.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H);
          if (x < 0 || y < 0 || x >= W || y >= H) return;
          var p = (y * W + x) * 4; if (sd[p + 3] < 10) return;
          picks.push({ c: [sd[p], sd[p + 1], sd[p + 2]], seeds: [y * W + x] }); drawSw(); go();
        });
        function drawSw() {
          sw.innerHTML = '';
          picks.forEach(function (pk, i) {
            var b = h('button', { type: 'button', title: '이 색 빼기', text: '×' }); b.onclick = function () { picks.splice(i, 1); drawSw(); go(); };
            sw.appendChild(h('span', { class: 'yi-sw' }, [h('i', { style: 'background:' + rgb2hex(pk.c) }), rgb2hex(pk.c).toUpperCase() + (pk.auto ? ' (자동)' : ''), b]));
          });
          bSave.disabled = bCopy.disabled = !picks.length;
        }
        function autoPick() {
          // 테두리 픽셀에서 가장 많은 색
          var cnt = {}, best = null, bn = 0, seeds = [], i, x, y;
          function add(k) { var p = k * 4; if (sd[p + 3] < 10) return; var key = (sd[p] >> 4) + ',' + (sd[p + 1] >> 4) + ',' + (sd[p + 2] >> 4); var e = cnt[key] = cnt[key] || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += sd[p]; e.g += sd[p + 1]; e.b += sd[p + 2]; if (e.n > bn) { bn = e.n; best = e; } }
          for (x = 0; x < W; x++) { add(x); add((H - 1) * W + x); } for (y = 0; y < H; y++) { add(y * W); add(y * W + W - 1); }
          if (!best) { U.say('가장자리가 이미 투명합니다.', 'err'); return; }
          var c = [best.r / best.n, best.g / best.n, best.b / best.n], lim = 60 * 60;
          function near(k) { var p = k * 4, dr = sd[p] - c[0], dg = sd[p + 1] - c[1], db = sd[p + 2] - c[2]; return dr * dr + dg * dg + db * db < lim; }
          for (x = 0; x < W; x++) { if (near(x)) seeds.push(x); if (near((H - 1) * W + x)) seeds.push((H - 1) * W + x); }
          for (y = 0; y < H; y++) { if (near(y * W)) seeds.push(y * W); if (near(y * W + W - 1)) seeds.push(y * W + W - 1); }
          picks.push({ c: c, seeds: seeds, auto: true }); drawSw(); go(); U.say('');
        }
        var A = new Float32Array(W * H), go = debounce(run, 60);
        function run() {
          var n = W * H, i, k, T2 = st.tol / 100 * 200, band = Math.max(1, st.feather / 100 * 120);
          A.fill(1);
          if (picks.length) {
            var D = new Float32Array(n);
            for (i = 0; i < n; i++) {
              var p = i * 4, best = 1e9;
              for (k = 0; k < picks.length; k++) { var c = picks[k].c, dr = sd[p] - c[0], dg = sd[p + 1] - c[1], db = sd[p + 2] - c[2], d = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (d < best) best = d; }
              D[i] = Math.sqrt(best / 3);
            }
            var lim = T2 + band;
            function av(d) { return d <= T2 ? 0 : d >= lim ? 1 : (d - T2) / band; }
            if (st.mode === 'global') { for (i = 0; i < n; i++) A[i] = av(D[i]); }
            else {
              var seen = new Uint8Array(n), q = new Int32Array(n), qs = 0, qe = 0;
              picks.forEach(function (pk) { pk.seeds.forEach(function (s) { if (!seen[s] && D[s] < lim) { seen[s] = 1; q[qe++] = s; } }); });
              while (qs < qe) {
                var j = q[qs++], x = j % W; A[j] = av(D[j]);
                if (D[j] > T2) continue;                             // 부드러운 가장자리에서 멈춤
                if (x > 0 && !seen[j - 1] && D[j - 1] < lim) { seen[j - 1] = 1; q[qe++] = j - 1; }
                if (x < W - 1 && !seen[j + 1] && D[j + 1] < lim) { seen[j + 1] = 1; q[qe++] = j + 1; }
                if (j >= W && !seen[j - W] && D[j - W] < lim) { seen[j - W] = 1; q[qe++] = j - W; }
                if (j < n - W && !seen[j + W] && D[j + W] < lim) { seen[j + W] = 1; q[qe++] = j + W; }
              }
            }
            if (st.feather > 0) {
              // 가장자리 다듬기: 물체 쪽 이웃 색과 비교해 섞인 비율만큼만 남김(흰 테두리·번짐 방지)
              var A2 = new Float32Array(A), n0 = Math.min(T2 * 0.25, 10);
              for (i = 0; i < n; i++) {
                if (A2[i] <= 0) continue;
                var ex = i % W, ey = (i - ex) / W;
                if (!((ex > 0 && A2[i - 1] < 1) || (ex < W - 1 && A2[i + 1] < 1) || (ey > 0 && A2[i - W] < 1) || (ey < H - 1 && A2[i + W] < 1))) continue;
                var dm = D[i];
                for (var yy = Math.max(0, ey - 2); yy <= Math.min(H - 1, ey + 2); yy++) for (var x2 = Math.max(0, ex - 2); x2 <= Math.min(W - 1, ex + 2); x2++) { var dd = D[yy * W + x2]; if (dd > dm) dm = dd; }
                if (dm > lim) A[i] = Math.min(A2[i], Math.max(0, Math.min(1, (D[i] - n0) / (dm - n0))));
              }
            }
            for (var s2 = 0; s2 < st.choke; s2++) {
              var B2 = new Float32Array(A);
              for (i = 0; i < n; i++) { if (A[i] <= 0) continue; var xx = i % W, m = A[i]; if (xx > 0 && B2[i - 1] < m) m = B2[i - 1]; if (xx < W - 1 && B2[i + 1] < m) m = B2[i + 1]; if (i >= W && B2[i - W] < m) m = B2[i - W]; if (i < n - W && B2[i + W] < m) m = B2[i + W]; A[i] = m; }
            }
          }
          last = true; paint();
          var gone = 0; for (i = 0; i < n; i++) if (A[i] < 0.5) gone++;
          window.__yhImg = { tool: 'bgcolor', picks: picks.length, removedPct: Math.round(gone / n * 1000) / 10 };
          if (picks.length) U.say('배경 ' + (Math.round(gone / n * 1000) / 10) + '%를 지웠습니다. 물체가 같이 지워지면 허용 범위를 낮추고, 배경이 남으면 높이세요.');
        }
        function compose(fillColor) {
          var out = canvas(W, H), g = out.getContext('2d'), im = g.createImageData(W, H), o = im.data, n = W * H;
          for (var i = 0; i < n; i++) {
            var p = i * 4, a = A[i] * sd[p + 3] / 255, r = sd[p], gg = sd[p + 1], b = sd[p + 2];
            if (a > 0 && a < 1 && picks.length) {
              // 가장자리 색 번짐 제거: 섞인 배경색을 빼서 원래 색을 복원
              var best = 1e9, bc = picks[0].c;
              for (var k = 0; k < picks.length; k++) { var c = picks[k].c, d = (r - c[0]) * (r - c[0]) + (gg - c[1]) * (gg - c[1]) + (b - c[2]) * (b - c[2]); if (d < best) { best = d; bc = c; } }
              var aa = Math.max(a, 0.15); r = (r - (1 - aa) * bc[0]) / aa; gg = (gg - (1 - aa) * bc[1]) / aa; b = (b - (1 - aa) * bc[2]) / aa;
            }
            if (fillColor) { o[p] = r * a + fillColor[0] * (1 - a); o[p + 1] = gg * a + fillColor[1] * (1 - a); o[p + 2] = b * a + fillColor[2] * (1 - a); o[p + 3] = 255; }
            else { o[p] = r; o[p + 1] = gg; o[p + 2] = b; o[p + 3] = Math.round(a * 255); }
          }
          g.putImageData(im, 0, 0); return out;
        }
        function fillRgb() { return st.fill === 'none' ? null : hex2rgb(st.fill === 'custom' ? fillC.value : st.fill); }
        function paint() { var g = view.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(showOrig || !picks.length ? src : compose(fillRgb()), 0, 0); }
        function outCanvas() { var c = compose(fillRgb()); return st.trim && !fillRgb() ? trimAlpha(c, 2) : c; }
        function saveIt() {
          var c = outCanvas(), f = fillRgb(), type = f ? 'jpg' : 'png';
          encode(c, f ? 'jpg' : 'png', 0.92).then(function (b) {
            save(b, cur.name + (f ? '_배경변경.jpg' : '_배경제거.png'));
            U.done('<b>완료!</b> ' + (f ? '배경을 바꾼 JPG' : '투명 배경 PNG') + '를 저장했습니다 (' + c.width + '×' + c.height + ', ' + fmt(b.size) + '). ');
            window.__yhImg.saved = { type: type, w: c.width, h: c.height };
          }).catch(function (e) { U.fail(e); });
        }
      }
    });
  };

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
    var qBox = q, bgBox = field('투명 부분 채울 색 (JPG)', bg), quantBox = h('div', null, [h('label', { text: 'PNG 용량 줄이기' }), h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;font-weight:400;color:#1f2328' }, [quant, '색상 수 줄이기 (TinyPNG 방식)']), colors]);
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
    var opt = h('div', { class: 'yi-opt' }, [field('저장 형식', fmtSeg), qBox, sizeBox, bgBox, PRESET === 'compress' ? quantBox : null, PRESET === 'compress' ? targetBox : null, field('파일 이름 뒤에 붙일 말', suffix)]);
    var upRow = h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px' }, [noUp, '원본보다 크게 키우지 않기']);
    var btn = h('button', { class: 'yi-btn pri', type: 'button', disabled: true, onclick: run }, [P.btn]);
    var zipB = h('button', { class: 'yi-btn', type: 'button', hidden: true }, ['모두 저장 (ZIP)']);
    var note = h('p', { class: 'yi-note', text: PRESET === 'heic' ? '아이폰에서 바로 JPG로 저장되게 하려면: 설정 → 카메라 → 포맷 → 높은 호환성.' : PRESET === 'compress' ? 'JPG·WebP는 품질을 낮추고, PNG는 색상 수를 줄여 용량을 줄입니다. 결과가 원본보다 크면 원본을 그대로 둡니다.' : PRESET === 'svg' ? 'SVG는 벡터라서 배율을 키워도 깨지지 않습니다. 투명 배경은 PNG·WebP에서 유지됩니다.' : '여러 장을 한 번에 바꿀 수 있습니다. 사진 속 촬영 정보(EXIF·위치)는 변환하면서 지워집니다.' });
    root.appendChild(h('div', { class: 'yi-card' }, [dz, list, cmpBox, lvRow, tgRow, opt, upRow, note, h('div', { class: 'yi-row' }, [btn, zipB, h('button', { class: 'yi-btn sm', type: 'button', onclick: function () { items = []; draw(); U.done(''); U.say(''); } }, ['목록 비우기'])]), U.bar, U.msg, U.res]));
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
      // HEIC 변환에 HEIC가 아닌 사진을 넣으면 알려 줌(그대로 JPG로 다시 저장되므로) — 이슈 #62
      var notHeic = PRESET === 'heic' ? fs.filter(function (f) { return !isHeic(f); }).length : 0;
      if (notHeic) U.say('HEIC가 아닌 사진(' + notHeic + '장)은 JPG로 다시 저장만 됩니다. 다른 형식으로 바꾸려면 사진 형식 변환(dogubox.kr/image-convert/)을 쓰세요.');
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

  // =====================================================================
  if (T[TOOL]) {
    try { T[TOOL](); }
    catch (e) { root.appendChild(h('p', { class: 'yi-msg err', text: '도구를 시작하지 못했습니다. 브라우저를 최신으로 업데이트한 뒤 다시 시도하세요.' })); if (window.console) console.error(e); }
  }
})();
