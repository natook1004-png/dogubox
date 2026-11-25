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
    '.yi-btn.pri{background:#d0281c;color:#fff}.yi-btn:disabled,.yi-btn.pri:disabled{opacity:1;background:#e5e7eb;border-color:#d1d5db;color:#4b5563;cursor:not-allowed}.yi-btn.sm{padding:6px 10px;font-size:13px;border-color:#cfd4da;color:#1f2328;background:#fff}' +
    '.yi-btn.sm.on{border-color:#d0281c;color:#d0281c;background:#fff4f3}' +
    '.yi-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}' +
    '.yi-opt{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px 14px;margin-top:12px}' +
    '.yi-opt>div>label:first-child,.yi-lb{display:block;font-size:13px;font-weight:700;color:#5d6570;margin-bottom:4px}' +
    '.yi-opt select,.yi-opt input[type=text],.yi-opt input[type=number],.yi-in{width:100%;padding:9px 10px;border:1px solid #cfd4da;border-radius:8px;font-size:15px;background:#fff}' +
    '.yi-opt input[type=range]{width:100%}.yi-opt .v{float:right;font-weight:400;color:#1f2328}' +
    '.yi-seg{display:flex;flex-wrap:wrap;gap:5px}.yi-seg button{flex:1 1 auto;padding:7px 8px;border:1px solid #cfd4da;border-radius:8px;background:#fff;font-weight:700;color:#5d6570;cursor:pointer;font-size:13.5px;white-space:nowrap}' +
    '.yi-seg button.on{border-color:#d0281c;background:#fff4f3;color:#d0281c}' +
    '.yi-adv{margin-top:12px;border:1px solid #e3e6ea;border-radius:10px;padding:10px 12px;background:#fbfbfc}.yi-adv summary{cursor:pointer;font-size:14px;font-weight:700;color:#30363d;user-select:none}.yi-adv[open] summary{margin-bottom:8px}.yi-adv .yi-opt{margin-top:4px}' +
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
