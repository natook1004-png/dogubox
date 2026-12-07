/* 도구박스 PDF 도구 — 모든 처리는 사용자의 브라우저 안에서만 합니다. 파일은 서버로 전송되지 않습니다. */
(function () {
  'use strict';
  var root = document.getElementById('yh-pdf');
  if (!root) return;
  var TOOL = root.getAttribute('data-tool');

  // ---------- 라이브러리 (필요할 때만 불러옴) ----------
  var V = '3.11.174';
  var CDN = {
    lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
    pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + V + '/pdf.min.js',
    worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + V + '/pdf.worker.min.js',
    cmaps: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + V + '/cmaps/',
    fonts: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + V + '/standard_fonts/',
    zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    h2c: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    xlsx: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    pptx: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
    docxp: 'https://cdn.jsdelivr.net/npm/docx-preview@0.3.2/dist/docx-preview.min.js',
    hwp: '{{asset:hwp.js}}',
    libc: 'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js'
  };
  var loading = {}, SRI = {'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js': 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e', 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js': 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F'}; // 외부 스크립트 무결성(SRI)
  function load(k) {
    if (!loading[k]) loading[k] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = CDN[k]; if (SRI[CDN[k]]) { s.integrity = SRI[CDN[k]]; s.crossOrigin = 'anonymous'; } s.async = true;
      s.onload = res;
      s.onerror = function () { delete loading[k]; rej(new Error('필요한 프로그램을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.')); };
      document.head.appendChild(s);
    });
    return loading[k];
  }
  function PL() { return load('lib').then(function () { return window.PDFLib; }); }
  function PJ() { return load('pdfjs').then(function () { var p = window.pdfjsLib; p.GlobalWorkerOptions.workerSrc = CDN.worker; return p; }); }
  function ZIP() { return load('zip').then(function () { return window.JSZip; }); }
  function openJs(buf) {
    return PJ().then(function (p) {
      // CMap·표준 글꼴은 pdf.js 3.11.174 와 같은 판. 끝 슬래시가 없으면 Adobe-Korea1·UniKS 같은 CID 한글이 깨진다.
      function slash(u) { return u && u.charAt(u.length - 1) === '/' ? u : u + '/'; }
      return p.getDocument({ data: new Uint8Array(buf.slice(0)), cMapUrl: slash(CDN.cmaps), cMapPacked: true, standardFontDataUrl: slash(CDN.fonts), useWorkerFetch: true, isEvalSupported: false, disableAutoFetch: false }).promise;
    });
  }
  function openLib(buf) {
    return PL().then(function (L) {
      return L.PDFDocument.load(buf, { ignoreEncryption: true }).then(function (d) {
        if (d.isEncrypted) { var e = new Error('암호가 걸린 PDF입니다. 비밀번호를 알고 있다면 도구박스의 "PDF 비밀번호 해제"(dogubox.kr/pdf-unlock/)에서 먼저 풀어 주세요.'); e.enc = true; throw e; }
        return d;
      });
    });
  }

  // ---------- 스타일 ----------
  var css = '' +
    '#yh-pdf{max-width:860px;margin:0 auto;font-size:15px}#yh-pdf *{box-sizing:border-box}' +
    '.yp-card{border:1px solid #e3e6ea;border-radius:14px;background:#fff;padding:18px;margin:14px 0}' +
    '.yp-drop{border:2px dashed #c3c9d0;border-radius:14px;background:#fbfbfc;padding:28px 16px;text-align:center;cursor:pointer;transition:.15s}' +
    '.yp-drop:hover,.yp-drop.on{border-color:#d0281c;background:#fff4f3}' +
    '.yp-drop b{display:block;font-size:17px;margin-bottom:4px}.yp-drop span{color:#5d6570;font-size:14px}' +
    '.yp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 16px;border-radius:10px;border:1px solid #d0281c;background:#fff;color:#d0281c;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none;line-height:1.3}' +
    '.yp-btn.pri{background:#d0281c;color:#fff}.yp-btn:disabled,.yp-btn.pri:disabled{opacity:1;background:#e5e7eb;border-color:#d1d5db;color:#4b5563;cursor:not-allowed}' +
    '.yp-btn.sm{padding:6px 10px;font-size:13px;border-color:#cfd4da;color:#1f2328;background:#fff}' +
    '.yp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}' +
    '.yp-list{list-style:none;margin:12px 0 0;padding:0}.yp-list li{display:flex;align-items:center;gap:10px;border:1px solid #e3e6ea;border-radius:10px;padding:8px 10px;margin:6px 0;background:#fff}' +
    '.yp-list li.drag{opacity:.4}.yp-list .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}' +
    '.yp-list .meta{color:#5d6570;font-size:13px;white-space:nowrap}.yp-list img{width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e3e6ea}' +
    '.yp-list .no{width:24px;text-align:center;color:#8a9199;font-size:13px}' +
    '.yp-opt{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:12px}' +
    '.yp-opt label{display:block;font-size:13px;font-weight:700;color:#5d6570;margin-bottom:4px}' +
    '.yp-opt select,.yp-opt input[type=text],.yp-opt input[type=number]{width:100%;padding:9px 10px;border:1px solid #cfd4da;border-radius:8px;font-size:15px;background:#fff}' +
    '.yp-radio{display:flex;flex-direction:column;gap:8px;margin-top:10px}.yp-radio label{display:flex;gap:8px;align-items:flex-start;cursor:pointer}' +
    '.yp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:12px;margin-top:12px}' +
    '.yp-pg{position:relative;border:1px solid #e3e6ea;border-radius:10px;background:#f6f7f9;padding:8px;text-align:center;user-select:none}' +
    '.yp-pg .th{height:150px;display:grid;place-items:center;overflow:hidden}.yp-pg canvas,.yp-pg img{max-width:100%;max-height:150px;box-shadow:0 1px 3px rgba(0,0,0,.2);background:#fff;transition:transform .2s}' +
    '.yp-pg .cap{font-size:12px;color:#5d6570;margin-top:6px}.yp-pg.sel{border-color:#d0281c;background:#fff4f3;box-shadow:0 0 0 2px rgba(208,40,28,.25)}' +
    '.yp-pg.del .th{opacity:.25}.yp-pg.del .cap{color:#b42318;font-weight:700}.yp-pg .tools{display:flex;justify-content:center;gap:4px;margin-top:6px;flex-wrap:wrap}' +
    '.yp-pg .tools button{border:1px solid #cfd4da;background:#fff;border-radius:6px;padding:3px 7px;font-size:13px;cursor:pointer}' +
    '.yp-pg.dragging{opacity:.4}.yp-pg.over{outline:2px dashed #d0281c}' +
    '.yp-msg{margin-top:12px;font-size:14px;min-height:1.3em}.yp-msg.err{color:#b42318}.yp-msg.ok{color:#0a7a3d}' +
    '.yp-bar{height:8px;background:#eceef1;border-radius:6px;overflow:hidden;margin-top:10px;display:none}.yp-bar i{display:block;height:100%;width:0;background:#d0281c;transition:width .15s}' +
    '.yp-res{margin-top:12px;padding:14px;border-radius:12px;background:#f1faf4;border:1px solid #b7e1c4;display:none}.yp-res b{color:#0a7a3d}' +
    '.yp-view{position:relative;margin:12px auto 0;touch-action:none;box-shadow:0 1px 6px rgba(0,0,0,.18);background:#fff;max-width:100%}' +
    '.yp-view canvas{display:block;width:100%;height:auto}.yp-view .ly{position:absolute;inset:0}' +
    '.yp-stamp{position:absolute;border:1px dashed transparent;touch-action:none}.yp-stamp img{width:100%;height:100%;display:block;pointer-events:none}' +
    '.yp-stamp.act{border-color:#d0281c;background:rgba(208,40,28,.05);cursor:move}' +
    '.yp-stamp .hd{position:absolute;right:-9px;bottom:-9px;width:18px;height:18px;border-radius:50%;background:#d0281c;border:2px solid #fff;cursor:nwse-resize}' +
    '.yp-stamp .x{position:absolute;right:-10px;top:-10px;width:20px;height:20px;border-radius:50%;background:#1f2328;color:#fff;border:0;font-size:12px;line-height:20px;padding:0;cursor:pointer}' +
    '.yp-pad{border:1px dashed #b9c0c8;border-radius:10px;background:#fff;touch-action:none}.yp-pad canvas{display:block;width:100%;height:160px}' +
    '.yp-tabs{display:flex;gap:6px;margin-bottom:10px}.yp-tabs button{flex:1;padding:8px;border:1px solid #cfd4da;border-radius:8px;background:#fff;font-weight:700;color:#5d6570;cursor:pointer}' +
    '.yp-tabs button.on{border-color:#d0281c;background:#fff4f3;color:#d0281c}' +
    '.yp-text{width:100%;min-height:260px;padding:12px;border:1px solid #cfd4da;border-radius:10px;font-size:14px;line-height:1.6;resize:vertical}' +
    '.yp-mlist li{flex-wrap:wrap}.yp-mlist .nm{flex:1 1 120px}@media(max-width:560px){.yp-mlist li input{order:9;flex:1 1 60px;min-width:0;width:auto!important}.yp-mlist li .yp-btn{order:10}}' +
    '[hidden]{display:none!important}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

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
  function base(name) { return (name || 'document').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'document'; }
  function save(data, name, type) {
    var b = data instanceof Blob ? data : new Blob([data], { type: type || 'application/pdf' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function canvasBlob(c, type, q) { return new Promise(function (r) { c.toBlob(r, type, q); }); }
  function blobBytes(b) { return b.arrayBuffer().then(function (x) { return new Uint8Array(x); }); }

  function ui() {
    var msg = h('div', { class: 'yp-msg', role: 'status' });
    var bar = h('div', { class: 'yp-bar' }, [h('i')]);
    var res = h('div', { class: 'yp-res' });
    return {
      msg: msg, bar: bar, res: res,
      say: function (t, kind) { msg.textContent = t || ''; msg.className = 'yp-msg' + (kind ? ' ' + kind : ''); },
      prog: function (p) { if (p == null) { bar.style.display = 'none'; return; } bar.style.display = 'block'; bar.firstChild.style.width = Math.round(p * 100) + '%'; },
      done: function (html) { res.innerHTML = html; res.style.display = html ? 'block' : 'none'; },
      fail: function (e) { this.prog(null); this.say((e && e.message) || '처리 중 문제가 생겼습니다. 다른 파일로 다시 시도해 보세요.', 'err'); if (window.console) console.error(e); }
    };
  }

  function dropzone(opt) {
    var inp = h('input', { type: 'file', accept: opt.accept, multiple: opt.multiple || false, hidden: true });
    var z = h('div', { class: 'yp-drop', tabindex: '0', role: 'button' }, [
      h('b', { text: opt.title || '파일을 여기로 끌어오거나 눌러서 선택하세요' }),
      h('span', { text: opt.sub || '파일은 이 기기에서만 처리되고 어디에도 올라가지 않습니다.' }), inp]);
    function take(list) {
      var fs = Array.prototype.slice.call(list || []).filter(function (f) { return opt.filter ? opt.filter(f) : true; });
      if (!fs.length) { if (opt.onBad) opt.onBad(); return; }
      opt.onFiles(opt.multiple ? fs : [fs[0]]);
    }
    z.addEventListener('click', function () { inp.click(); });
    z.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
    inp.addEventListener('change', function () { take(inp.files); inp.value = ''; });
    z.addEventListener('dragover', function (e) { e.preventDefault(); z.classList.add('on'); });
    z.addEventListener('dragleave', function () { z.classList.remove('on'); });
    z.addEventListener('drop', function (e) { e.preventDefault(); z.classList.remove('on'); take(e.dataTransfer.files); });
    return z;
  }
  function isPdf(f) { return /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name); }
  function isImg(f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name); }

  // "1-3, 5, 8-" → [[1,2,3],[5],[8..n]]
  function parseRanges(s, n) {
    var out = [];
    String(s || '').replace(/[~–—]/g, '-').split(/[,\s]+/).forEach(function (part) {
      if (!part) return;
      var m = part.match(/^(\d*)-(\d*)$/), a, b;
      if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      else if (/^\d+$/.test(part)) { a = b = +part; }
      else throw new Error('"' + part + '" 부분을 이해하지 못했습니다. 예: 1-3, 5, 8-10');
      if (a < 1 || b < 1 || a > n || b > n) throw new Error('페이지 번호는 1부터 ' + n + ' 사이로 입력하세요. ("' + part + '")');
      var r = []; if (a <= b) for (var i = a; i <= b; i++) r.push(i); else for (var j = a; j >= b; j--) r.push(j);
      out.push(r);
    });
    if (!out.length) throw new Error('페이지 범위를 입력하세요. 예: 1-3, 5');
    return out;
  }
  function toRanges(nums) {
    nums = nums.slice().sort(function (a, b) { return a - b; });
    var out = [], s = null, p = null;
    nums.forEach(function (x) { if (s === null) { s = p = x; } else if (x === p + 1) { p = x; } else { out.push(s === p ? '' + s : s + '-' + p); s = p = x; } });
    if (s !== null) out.push(s === p ? '' + s : s + '-' + p);
    return out.join(', ');
  }

  function renderPage(doc, no, width, rotate) {
    return doc.getPage(no).then(function (pg) {
      var v1 = pg.getViewport({ scale: 1, rotation: (pg.rotate + (rotate || 0)) % 360 });
      var sc = width / v1.width, vp = pg.getViewport({ scale: sc, rotation: (pg.rotate + (rotate || 0)) % 360 });
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { pg.cleanup(); return c; });
    });
  }
  // 썸네일을 차례로 그림 (한꺼번에 그리면 휴대폰이 느려짐)
  function thumbs(doc, slots, width) {
    var i = 0;
    function next() {
      if (i >= slots.length) return Promise.resolve();
      var s = slots[i++];
      return renderPage(doc, s.no, width || 160).then(function (c) { s.box.innerHTML = ''; s.box.appendChild(c); }, function () { s.box.textContent = '미리보기 불가'; }).then(next);
    }
    return next();
  }

  // 화면 좌표(회전 반영)의 사각형에 PNG를 올바른 방향으로 그림
  function placeImage(L, page, vp, img, vx, vy, vw, vh, opacity) {
    var p = vp.convertToPdfPoint(vx, vy + vh);            // 이미지의 왼쪽 아래
    var rot = (vp.rotation || 0) % 360;
    page.drawImage(img, { x: p[0], y: p[1], width: vw / vp.scale, height: vh / vp.scale, rotate: L.degrees(rot), opacity: opacity == null ? 1 : opacity });
  }
  // 글자를 PNG로 (한글 글꼴 문제 없이 PDF에 넣기 위함)
  function textPng(text, opt) {
    var s = 4, fs = (opt.size || 12) * s, font = (opt.bold ? '700 ' : '') + fs + 'px ' + (opt.family || '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif');
    var c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font;
    var w = Math.ceil(g.measureText(text).width) + fs * 0.2, hh = Math.ceil(fs * 1.35);
    var ang = (opt.angle || 0) * Math.PI / 180, cw = Math.ceil(Math.abs(w * Math.cos(ang)) + Math.abs(hh * Math.sin(ang))), ch = Math.ceil(Math.abs(w * Math.sin(ang)) + Math.abs(hh * Math.cos(ang)));
    c.width = Math.max(1, cw); c.height = Math.max(1, ch); g = c.getContext('2d');
    g.translate(cw / 2, ch / 2); g.rotate(-ang); g.font = font; g.fillStyle = opt.color || '#000'; g.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, fs * 0.05);
    return { canvas: c, w: cw / s, h: ch / s };
  }

  // 목록 끌어서 순서 바꾸기 (데스크톱) + 버튼(휴대폰)
  function sortable(container, itemSel, onMove) {
    var from = null;
    container.addEventListener('dragstart', function (e) { var it = e.target.closest(itemSel); if (!it) return; from = it; it.classList.add('dragging', 'drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', ''); } catch (x) { } });
    container.addEventListener('dragend', function () { if (from) from.classList.remove('dragging', 'drag'); from = null; container.querySelectorAll('.over').forEach(function (x) { x.classList.remove('over'); }); });
    container.addEventListener('dragover', function (e) { if (!from) return; e.preventDefault(); var it = e.target.closest(itemSel); container.querySelectorAll('.over').forEach(function (x) { x.classList.remove('over'); }); if (it && it !== from) it.classList.add('over'); });
    container.addEventListener('drop', function (e) {
      if (!from) return; e.preventDefault(); var it = e.target.closest(itemSel); if (!it || it === from) return;
      var items = Array.prototype.slice.call(container.querySelectorAll(itemSel));
      onMove(items.indexOf(from), items.indexOf(it));
    });
  }
  function move(arr, a, b) { if (b < 0 || b >= arr.length) return; var x = arr.splice(a, 1)[0]; arr.splice(b, 0, x); }

  function resultLinks(files, zipName) {
    // files: [{name, blob}]
    var wrap = h('div');
    if (files.length > 1) {
      wrap.appendChild(h('div', { class: 'yp-row', style: 'margin-top:0' }, [
        h('b', { text: files.length + '개 파일을 만들었습니다.' }),
        h('button', { class: 'yp-btn pri', type: 'button', onclick: function () {
          var b = this; b.disabled = true; b.textContent = '압축 중…';
          ZIP().then(function (Z) { var z = new Z(); files.forEach(function (f) { z.file(f.name, f.blob); }); return z.generateAsync({ type: 'blob' }); })
            .then(function (zb) { save(zb, zipName, 'application/zip'); b.disabled = false; b.textContent = '전체 ZIP 다운로드'; }, function (e) { b.disabled = false; b.textContent = '전체 ZIP 다운로드'; alertErr(e); });
        } }, ['전체 ZIP 다운로드'])]));
    }
    var ul = h('ul', { class: 'yp-list' });
    files.forEach(function (f) {
      ul.appendChild(h('li', null, [h('span', { class: 'nm', text: f.name }), h('span', { class: 'meta', text: fmt(f.blob.size) }),
        h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(f.blob, f.name); } }, ['저장'])]));
    });
    wrap.appendChild(ul);
    return wrap;
  }
  function alertErr(e) { var m = root.querySelector('.yp-msg'); if (m) { m.textContent = (e && e.message) || '오류가 생겼습니다.'; m.className = 'yp-msg err'; } }

  // 한 개의 PDF를 받아서 처리하는 도구의 공통 틀
  function singlePdf(setup) {
    var U = ui(), cur = null;
    var head = h('div', { class: 'yp-row', style: 'margin-top:0', hidden: true });
    var body = h('div', { hidden: true });
    var dz = dropzone({ accept: 'application/pdf,.pdf', filter: isPdf, onBad: function () { U.say('PDF 파일만 올릴 수 있습니다.', 'err'); }, onFiles: function (fs) { openFile(fs[0]); } });
    var card = h('div', { class: 'yp-card' }, [dz, head, body, U.bar, U.msg, U.res]);
    root.appendChild(card);
    function openFile(f) {
      U.say('파일을 여는 중…'); U.done(''); U.prog(null);
      f.arrayBuffer().then(function (buf) {
        return Promise.all([openJs(buf), setup.needLib === false ? null : openLib(buf)]).then(function (r) {
          cur = { file: f, buf: buf, js: r[0], lib: r[1], n: r[0].numPages, name: base(f.name) };
          dz.hidden = true; head.hidden = false; body.hidden = false;
          head.innerHTML = '';
          head.appendChild(h('b', { text: f.name, style: 'word-break:break-all' }));
          head.appendChild(h('span', { class: 'meta', style: 'color:#5d6570;font-size:14px', text: cur.n + '쪽 · ' + fmt(f.size) }));
          head.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: reset }, ['다른 파일']));
          body.innerHTML = ''; U.say('');
          setup.ready(cur, body, U);
        });
      }).catch(function (e) {
        if (e && e.name === 'PasswordException') e = new Error('암호가 걸린 PDF입니다. 비밀번호를 알고 있다면 도구박스의 "PDF 비밀번호 해제"(dogubox.kr/pdf-unlock/)에서 먼저 풀어 주세요.');
        else if (e && /Invalid PDF|PDF header|parse/i.test(e.message || '')) e = new Error('PDF 파일을 읽을 수 없습니다. 손상된 파일인지 확인하세요.');
        U.fail(e);
      });
    }
    function reset() { if (cur && cur.js) cur.js.destroy(); cur = null; dz.hidden = false; head.hidden = true; body.hidden = true; body.innerHTML = ''; U.say(''); U.done(''); U.prog(null); }
    return U;
  }

  // =====================================================================
  var T = {};

  // ---------- PDF 합치기 (PDF + 사진 섞어서, 파일별 쪽 선택, 첫 쪽 미리보기) ----------
  T.merge = function () {
    var U = ui(), items = [], thq = Promise.resolve();
    var list = h('ul', { class: 'yp-list yp-mlist' });
    var btn = h('button', { class: 'yp-btn pri', type: 'button', disabled: true, onclick: run }, ['PDF 합치기']);
    var sortBtn = h('button', { class: 'yp-btn sm', type: 'button', hidden: true, onclick: function () { items.sort(function (a, b) { return a.f.name.localeCompare(b.f.name, 'ko', { numeric: true }); }); draw(); } }, ['이름순 정렬']);
    var isz = h('select', null, [h('option', { value: 'a4', selected: true }, ['A4 크기에 맞춤']), h('option', { value: 'fit' }, ['사진 크기 그대로'])]);
    var iopt = h('div', { class: 'yp-opt', hidden: true }, [h('div', null, [h('label', { text: '사진 페이지 크기' }), isz])]);
    var add = dropzone({ accept: 'application/pdf,.pdf,image/*,.heic,.heif', multiple: true, filter: function (f) { return isPdf(f) || isImg(f) || /\.hei[cf]$/i.test(f.name); }, title: 'PDF·사진 파일을 여기로 끌어오거나 눌러서 선택하세요 (여러 개 가능)', sub: 'PDF와 사진(JPG·PNG·WEBP)을 섞어서 한 파일로 합칠 수 있습니다. 암호 PDF·HEIC는 먼저 변환·해제 후 올려 주세요. 파일은 이 기기에서만 처리됩니다.', onBad: function () { U.say('PDF나 사진(JPG·PNG 등) 파일만 올릴 수 있습니다.', 'err'); }, onFiles: addFiles });
    root.appendChild(h('div', { class: 'yp-card' }, [add, list, iopt, h('div', { class: 'yp-row' }, [btn, sortBtn, h('span', { style: 'color:#5d6570;font-size:13px', text: '끌어서 또는 ↑↓ 버튼으로 순서를 바꿀 수 있습니다. 쪽 칸에 "1-3, 5"처럼 쓰면 그 쪽만 넣습니다.' })]), U.bar, U.msg, U.res]));
    sortable(list, 'li', function (a, b) { move(items, a, b); draw(); });
    function loadImg(url) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('사진을 읽지 못했습니다.')); }; im.src = url; }); }
    function addFiles(fs) {
      U.done(''); U.say('');
      var heic = fs.filter(function (f) { return /\.hei[cf]$/i.test(f.name) || /hei[cf]/i.test(f.type); });
      fs = fs.filter(function (f) { return heic.indexOf(f) < 0; });
      Promise.all(fs.map(function (f) {
        if (!isPdf(f)) {
          var url = URL.createObjectURL(f);
          return loadImg(url).then(function () { return { f: f, img: true, url: url, th: url, n: 1, rng: '' }; })
            .catch(function () { URL.revokeObjectURL(url); U.say(f.name + ': 읽을 수 없는 사진이라 건너뜁니다.', 'err'); return null; });
        }
        return f.arrayBuffer().then(function (buf) { return openLib(buf).then(function (d) { return { f: f, buf: buf, n: d.getPageCount(), rng: '' }; }); })
          .catch(function (e) { U.say(f.name + ': ' + (e.enc ? '암호가 걸린 PDF라 건너뜁니다.' : '읽을 수 없는 PDF라 건너뜁니다.'), 'err'); return null; });
      })).then(function (r) {
        r.forEach(function (x) { if (x) { items.push(x); if (!x.img) thumb(x); } });
        draw();
        if (heic.length) U.say('아이폰 HEIC 사진(' + heic.length + '개)은 먼저 JPG로 바꿔 주세요: dogubox.kr/heic-to-jpg/', 'err');
      });
    }
    // PDF 첫 쪽 미리보기 (차례로 하나씩)
    function thumb(it) {
      thq = thq.then(function () {
        return openJs(it.buf).then(function (doc) {
          return renderPage(doc, 1, 88).then(function (c) { it.th = c.toDataURL('image/jpeg', 0.8); doc.destroy(); var im = list.querySelector('[data-k="' + items.indexOf(it) + '"]'); if (im) im.src = it.th; });
        }).catch(function () {});
      });
    }
    function sel(it) { if (it.img || !it.rng.trim()) return it.n; try { return parseRanges(it.rng, it.n).reduce(function (s, r) { return s + r.length; }, 0); } catch (e) { return -1; } }
    function sum() {
      var tot = 0, bad = false;
      items.forEach(function (x) { var k = sel(x); if (k < 0) bad = true; else tot += k; });
      btn.disabled = items.length < 2 || bad;
      U.say(items.length ? items.length + '개 파일, 총 ' + tot + '쪽' + (bad ? ' · 쪽 칸을 확인하세요 (예: 1-3, 5)' : items.length < 2 ? ' · 파일을 하나 더 추가하세요.' : '') : '', bad ? 'err' : '');
    }
    function draw() {
      list.innerHTML = '';
      items.forEach(function (it, i) {
        var rng = it.img || it.n < 2 ? null : h('input', { type: 'text', value: it.rng, placeholder: '전체 ' + it.n + '쪽', title: '넣을 쪽 (비우면 전체)', style: 'width:96px;padding:5px 7px;border:1px solid #cfd4da;border-radius:8px;font-size:13px', oninput: function () { it.rng = this.value; sum(); } });
        list.appendChild(h('li', { draggable: 'true' }, [
          h('span', { class: 'no', text: String(i + 1) }),
          it.th ? h('img', { src: it.th, alt: '', 'data-k': String(i) }) : h('img', { alt: '', 'data-k': String(i), style: 'background:#f1f3f5' }),
          h('span', { class: 'nm', text: it.f.name }), h('span', { class: 'meta', text: (it.img ? '사진' : it.n + '쪽') + ' · ' + fmt(it.f.size) }), rng,
          h('button', { class: 'yp-btn sm', type: 'button', title: '위로', onclick: function () { move(items, i, i - 1); draw(); } }, ['↑']),
          h('button', { class: 'yp-btn sm', type: 'button', title: '아래로', onclick: function () { move(items, i, i + 1); draw(); } }, ['↓']),
          h('button', { class: 'yp-btn sm', type: 'button', title: '빼기', onclick: function () { if (it.url) URL.revokeObjectURL(it.url); items.splice(i, 1); draw(); } }, ['✕'])]));
      });
      sortBtn.hidden = items.length < 2;
      iopt.hidden = !items.some(function (x) { return x.img; });
      sum();
    }
    function addImage(L, out, it) {
      return loadImg(it.url).then(function (im) {
        var w = im.naturalWidth, hh = im.naturalHeight, k = Math.min(1, 4000 / Math.max(w, hh));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
        var g = c.getContext('2d'), png = /png|gif|webp/i.test(it.f.type);
        if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
        g.drawImage(im, 0, 0, c.width, c.height);
        return canvasBlob(c, png ? 'image/png' : 'image/jpeg', 0.92).then(blobBytes).then(function (b) { return png ? out.embedPng(b) : out.embedJpg(b); }).then(function (img) {
          var iw = w * 0.75, ih = hh * 0.75, pw, ph, m = 18;
          if (isz.value === 'fit') { pw = iw; ph = ih; m = 0; } else { var land = w > hh; pw = land ? 841.89 : 595.28; ph = land ? 595.28 : 841.89; }
          var r = Math.min((pw - m * 2) / iw, (ph - m * 2) / ih), dw = iw * r, dh = ih * r;
          out.addPage([pw, ph]).drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          c.width = c.height = 1;
        });
      });
    }
    function run() {
      var plan;
      try { plan = items.map(function (it) { return it.img || !it.rng.trim() ? null : [].concat.apply([], parseRanges(it.rng, it.n)).map(function (x) { return x - 1; }); }); }
      catch (e) { U.say(e.message, 'err'); return; }
      btn.disabled = true; U.done(''); U.say('합치는 중…'); U.prog(0);
      var pages = 0;
      PL().then(function (L) {
        return L.PDFDocument.create().then(function (out) {
          var i = 0;
          function next() {
            if (i >= items.length) return out.save();
            var it = items[i], idx = plan[i]; i++;
            var step = it.img ? addImage(L, out, it).then(function () { pages++; }) :
              L.PDFDocument.load(it.buf, { ignoreEncryption: true }).then(function (src) { return out.copyPages(src, idx || src.getPageIndices()); })
                .then(function (ps) { ps.forEach(function (p) { out.addPage(p); }); pages += ps.length; });
            return step.then(function () { U.prog(i / items.length); return tick(); }).then(next);
          }
          return next();
        });
      }).then(function (bytes) {
        var name = base(items[0].f.name) + '_합침.pdf';
        save(bytes, name); U.prog(null); U.say('');
        U.done('<b>완료!</b> ' + items.length + '개 파일을 ' + pages + '쪽 PDF 하나로 합쳤습니다 (' + fmt(bytes.length) + '). 다운로드가 시작되지 않으면 ');
        U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
        btn.disabled = false;
      }).catch(function (e) { btn.disabled = false; U.fail(e); });
    }
  };

  // ---------- PDF 나누기 ----------
  T.split = function () {
    singlePdf({
      ready: function (cur, body, U) {
        var sel = {};
        var mode = 'extract';
        var rng = h('input', { type: 'text', placeholder: '예: 1-3, 5, 8-10' });
        var every = h('input', { type: 'number', min: '1', value: '1' });
        function radio(v, t, d) {
          return h('label', null, [h('input', { type: 'radio', name: 'yp-sm', value: v, checked: v === mode, onchange: function () { mode = v; sync(); } }), h('span', null, [h('b', { text: t }), h('br'), h('small', { style: 'color:#5d6570', text: d })])]);
        }
        var rngWrap = h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '페이지 범위' }), rng])]);
        var evWrap = h('div', { class: 'yp-opt', hidden: true }, [h('div', null, [h('label', { text: '몇 쪽씩 나눌까요?' }), every])]);
        var grid = h('div', { class: 'yp-grid' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['나누기']);
        body.appendChild(h('div', { class: 'yp-radio' }, [
          radio('extract', '원하는 페이지만 뽑아서 PDF 1개로', '입력한 범위의 페이지를 순서대로 모아 하나의 파일로 만듭니다.'),
          radio('ranges', '범위마다 따로 저장', '"1-3, 4-6"처럼 입력하면 범위마다 파일이 하나씩 생깁니다.'),
          radio('each', '모든 페이지를 낱장으로', cur.n + '쪽 → PDF ' + cur.n + '개 (ZIP으로 한번에 저장)'),
          radio('every', 'N쪽씩 나누기', '예: 2를 넣으면 1-2, 3-4, … 로 나눕니다.')]));
        body.appendChild(rngWrap); body.appendChild(evWrap);
        body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0', text: '아래 미리보기를 눌러 페이지를 고를 수도 있습니다.' }));
        body.appendChild(grid); body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        var slots = [];
        for (var i = 1; i <= cur.n; i++) (function (no) {
          var box = h('div', { class: 'th', text: '…' });
          var card = h('div', { class: 'yp-pg', onclick: function () { if (mode !== 'extract' && mode !== 'ranges') return; pick(no); } }, [box, h('div', { class: 'cap', text: no + '쪽' })]);
          grid.appendChild(card); slots.push({ no: no, box: box, card: card });
        })(i);
        function syncSel() {
          sel = {}; try { parseRanges(rng.value, cur.n).forEach(function (r) { r.forEach(function (x) { sel[x] = true; }); }); } catch (e) { }
          slots.forEach(function (s) { s.card.classList.toggle('sel', !!sel[s.no]); });
        }
        rng.addEventListener('input', syncSel);
        // 미리보기 누르기: 그 쪽만 넣거나 빼고, 사용자가 쓴 범위의 순서·묶음은 그대로 둠
        function run2(a, b) { return a === b ? '' + a : a + '-' + b; }
        function pick(no) {
          var toks = String(rng.value || '').split(/[,\s]+/).filter(Boolean), groups;
          try { groups = toks.length ? parseRanges(rng.value, cur.n) : []; }
          catch (e) { // 범위 칸을 해석할 수 없으면 예전처럼 누른 쪽 기준으로 다시 채움
            sel[no] = !sel[no]; rng.value = toRanges(Object.keys(sel).filter(function (k) { return sel[k]; }).map(Number)); syncSel(); return;
          }
          var out = [];
          if (!sel[no]) {
            out = toks.slice();
            var last = groups[groups.length - 1];
            // 마지막 범위 바로 다음 쪽이면 그 범위를 늘림 (1 → 1-2 → 1-3), 아니면 뒤에 덧붙임
            if (last && last[last.length - 1] === no - 1 && (last.length === 1 || last[1] > last[0])) out[out.length - 1] = run2(last[0], no);
            else out.push('' + no);
          } else {
            groups.forEach(function (g, k) {
              if (g.indexOf(no) < 0) { out.push(toks[k]); return; }
              var rest = g.filter(function (x) { return x !== no; }); if (!rest.length) return;
              var d = g.length > 1 && g[1] < g[0] ? -1 : 1, s = rest[0], p = rest[0];
              for (var q = 1; q < rest.length; q++) { if (rest[q] === p + d) p = rest[q]; else { out.push(run2(s, p)); s = p = rest[q]; } }
              out.push(run2(s, p));
            });
          }
          rng.value = out.join(', '); syncSel();
        }
        thumbs(cur.js, slots.slice(0, 200), 150);
        function sync() { rngWrap.hidden = !(mode === 'extract' || mode === 'ranges'); evWrap.hidden = mode !== 'every'; }
        function run() {
          var groups;
          try {
            if (mode === 'extract') groups = [[].concat.apply([], parseRanges(rng.value, cur.n))];
            else if (mode === 'ranges') groups = parseRanges(rng.value, cur.n);
            else if (mode === 'each') { groups = []; for (var i = 1; i <= cur.n; i++) groups.push([i]); }
            else { var k = Math.max(1, parseInt(every.value, 10) || 1); groups = []; for (var j = 1; j <= cur.n; j += k) { var g = []; for (var q = j; q < j + k && q <= cur.n; q++) g.push(q); groups.push(g); } }
          } catch (e) { U.say(e.message, 'err'); return; }
          btn.disabled = true; U.done(''); U.say('나누는 중…'); U.prog(0);
          PL().then(function (L) {
            var files = [], i = 0;
            function next() {
              if (i >= groups.length) return files;
              var g = groups[i++];
              return L.PDFDocument.create().then(function (out) {
                return out.copyPages(cur.lib, g.map(function (x) { return x - 1; })).then(function (ps) { ps.forEach(function (p) { out.addPage(p); }); return out.save(); });
              }).then(function (bytes) {
                var label = g.length === 1 ? g[0] + '쪽' : toRanges(g).replace(/, /g, '_') + '쪽';
                files.push({ name: cur.name + '_' + label + '.pdf', blob: new Blob([bytes], { type: 'application/pdf' }) });
                U.prog(i / groups.length); return tick().then(next);
              });
            }
            return next();
          }).then(function (files) {
            U.prog(null); U.say(''); btn.disabled = false;
            if (files.length === 1) save(files[0].blob, files[0].name);
            U.done('<b>완료!</b> '); U.res.appendChild(resultLinks(files, cur.name + '_나눔.zip'));
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- 페이지 정리 (회전·삭제·순서) ----------
  T.organize = function () {
    singlePdf({
      ready: function (cur, body, U) {
        var pages = []; for (var i = 1; i <= cur.n; i++) pages.push({ no: i, rot: 0, del: false });
        var grid = h('div', { class: 'yp-grid' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['변경 내용 저장']);
        body.appendChild(h('div', { class: 'yp-row', style: 'margin-top:0' }, [
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { pages.forEach(function (p) { p.rot = (p.rot + 90) % 360; }); paint(); } }, ['전체 오른쪽 회전']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { pages.reverse(); draw(); } }, ['순서 뒤집기']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { pages.sort(function (a, b) { return a.no - b.no; }); pages.forEach(function (p) { p.rot = 0; p.del = false; }); draw(); } }, ['처음 상태로'])]));
        body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0', text: '페이지마다 ⟲ ⟳ 로 회전, 🗑 로 삭제, ◀ ▶ 또는 끌어서 순서를 바꿉니다.' }));
        body.appendChild(grid); body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        var cache = {};
        sortable(grid, '.yp-pg', function (a, b) { move(pages, a, b); draw(); });
        function draw() {
          grid.innerHTML = '';
          pages.forEach(function (p, idx) {
            var box = cache[p.no] || (cache[p.no] = h('div', { class: 'th', text: '…' }));
            var card = h('div', { class: 'yp-pg', draggable: 'true' }, [box, h('div', { class: 'cap' }),
              h('div', { class: 'tools' }, [
                h('button', { type: 'button', title: '왼쪽으로 회전', onclick: function () { p.rot = (p.rot + 270) % 360; paint(); } }, ['⟲']),
                h('button', { type: 'button', title: '오른쪽으로 회전', onclick: function () { p.rot = (p.rot + 90) % 360; paint(); } }, ['⟳']),
                h('button', { type: 'button', title: '삭제/복구', onclick: function () { p.del = !p.del; paint(); } }, ['🗑']),
                h('button', { type: 'button', title: '앞으로', onclick: function () { move(pages, idx, idx - 1); draw(); } }, ['◀']),
                h('button', { type: 'button', title: '뒤로', onclick: function () { move(pages, idx, idx + 1); draw(); } }, ['▶'])])]);
            p.card = card; grid.appendChild(card);
          });
          paint();
        }
        function paint() {
          var k = 0;
          pages.forEach(function (p) {
            if (!p.card) return;
            if (!p.del) k++;
            p.card.classList.toggle('del', p.del);
            p.card.querySelector('.cap').textContent = p.del ? '삭제됨 (원래 ' + p.no + '쪽)' : k + '쪽' + (p.no !== k ? ' (원래 ' + p.no + ')' : '') + (p.rot ? ' · ' + p.rot + '°' : '');
            var c = p.card.querySelector('canvas'); if (c) c.style.transform = 'rotate(' + p.rot + 'deg)' + (p.rot % 180 ? ' scale(.75)' : '');
          });
          btn.disabled = !pages.some(function (p) { return !p.del; });
          U.say('남는 페이지 ' + k + '쪽 / 원래 ' + cur.n + '쪽');
        }
        draw();
        thumbs(cur.js, pages.map(function (p) { return { no: p.no, box: cache[p.no] }; }).slice(0, 300), 150).then(paint);
        function run() {
          var keep = pages.filter(function (p) { return !p.del; });
          btn.disabled = true; U.done(''); U.say('저장하는 중…');
          PL().then(function (L) {
            return L.PDFDocument.create().then(function (out) {
              return out.copyPages(cur.lib, keep.map(function (p) { return p.no - 1; })).then(function (ps) {
                ps.forEach(function (pg, i) { var r = keep[i].rot; if (r) pg.setRotation(L.degrees((pg.getRotation().angle + r) % 360)); out.addPage(pg); });
                return out.save();
              });
            });
          }).then(function (bytes) {
            var name = cur.name + '_정리.pdf'; save(bytes, name); btn.disabled = false; U.say('');
            U.done('<b>완료!</b> ' + keep.length + '쪽짜리 PDF를 저장했습니다 (' + fmt(bytes.length) + '). ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- PDF 용량 줄이기 ----------
  T.compress = function () {
    singlePdf({
      needLib: true,
      ready: function (cur, body, U) {
        // 강도: [사진 최대 픽셀, JPEG 품질, (사진 방식) dpi, (사진 방식) 품질]
        var LV = { low: [2400, 0.82, 150, 0.7], mid: [1700, 0.72, 110, 0.6], high: [1150, 0.55, 80, 0.45] };
        var lv = h('select', null, [
          h('option', { value: 'low' }, ['약하게 — 화질 우선']),
          h('option', { value: 'mid', selected: true }, ['보통 — 추천']),
          h('option', { value: 'high' }, ['강하게 — 용량 우선'])]);
        var mode = h('select', null, [
          h('option', { value: 'keep', selected: true }, ['글자 그대로 두고 사진만 압축 (추천)']),
          h('option', { value: 'raster' }, ['모든 쪽을 사진으로 다시 저장 (스캔본·최대 압축)'])]);
        var gray = h('input', { type: 'checkbox' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: function () { run(mode.value); } }, ['용량 줄이기']);
        var note = h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0' });
        function sync() { note.textContent = mode.value === 'keep' ? '글자·표·선은 그대로 두고 문서 안의 사진만 다시 압축합니다. 글자 선택·검색·복사가 원본처럼 됩니다.' : '각 쪽을 사진처럼 다시 저장합니다. 용량은 가장 많이 줄지만 글자 선택·검색이 안 됩니다. 스캔한 서류에 알맞습니다.'; }
        mode.addEventListener('change', sync); sync();
        body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '압축 방식' }), mode]), h('div', null, [h('label', { text: '압축 강도' }), lv]),
          h('div', null, [h('label', { text: '옵션' }), h('label', { style: 'font-weight:400;color:#1f2328;display:flex;gap:6px;align-items:center' }, [gray, '흑백으로 (더 작아짐)'])])]));
        body.appendChild(note);
        body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        var N = function (n) { return window.PDFLib.PDFName.of(n); };
        function num(d, k) { var v = d.lookup(N(k)); return v && v.asNumber ? v.asNumber() : (v && typeof v.value === 'function' ? v.value() : NaN); }
        function inflate(bytes) { return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
        // 사진 객체 하나: 지원 형식이면 [채널 수, 'jpg'|'raw'] 아니면 null
        function kind(L, d) {
          var f = d.lookup(N('Filter')), fn = f instanceof L.PDFArray ? (f.size() === 1 ? f.lookup(0) : null) : f;
          if (!fn || !(fn instanceof L.PDFName)) return null;
          if (d.get(N('ImageMask')) || d.get(N('Decode')) || num(d, 'BitsPerComponent') !== 8) return null;
          var cs = d.lookup(N('ColorSpace')), ch = 0;
          if (cs === N('DeviceRGB')) ch = 3; else if (cs === N('DeviceGray')) ch = 1;
          else if (cs instanceof L.PDFArray && cs.lookup(0) === N('ICCBased')) { var icc = cs.lookup(1); var n = icc && icc.dict ? num(icc.dict, 'N') : 0; ch = n === 3 ? 3 : n === 1 ? 1 : 0; }
          if (!ch) return null;
          if (fn === N('DCTDecode')) return [ch, 'jpg'];
          if (fn === N('FlateDecode')) { var dp = d.lookup(N('DecodeParms')); if (dp && dp instanceof L.PDFDict && num(dp, 'Predictor') > 1) return null; return [ch, 'raw']; }
          return null;
        }
        function toCanvas(k, d, bytes) {
          var w = num(d, 'Width'), hh = num(d, 'Height');
          if (k[1] === 'jpg') return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })).then(function (bm) { if (bm.width !== w || bm.height !== hh) { bm.close(); throw new Error('orient'); } return [bm, w, hh]; });
          return inflate(bytes).then(function (px) {
            if (px.length < w * hh * k[0]) throw new Error('size');
            var c = document.createElement('canvas'); c.width = w; c.height = hh; var g = c.getContext('2d'), id = g.createImageData(w, hh), o = id.data;
            for (var p = 0, q = 0; p < w * hh; p++) { if (k[0] === 3) { o[q] = px[p * 3]; o[q + 1] = px[p * 3 + 1]; o[q + 2] = px[p * 3 + 2]; } else { o[q] = o[q + 1] = o[q + 2] = px[p]; } o[q + 3] = 255; q += 4; }
            g.putImageData(id, 0, 0); return [c, w, hh];
          });
        }
        function keepText(L, cfg) {
          return L.PDFDocument.load(cur.buf, { ignoreEncryption: true, updateMetadata: false }).then(function (doc) {
            var ctx = doc.context, list = ctx.enumerateIndirectObjects().filter(function (e) { return e[1] instanceof L.PDFRawStream && e[1].dict.get(N('Subtype')) === N('Image'); });
            // 다른 사진의 투명도 마스크(SMask/Mask)로 쓰이는 사진은 건드리지 않음
            var masks = {};
            list.forEach(function (e) { ['SMask', 'Mask'].forEach(function (k) { var r = e[1].dict.get(N(k)); if (r instanceof L.PDFRef) masks[r.toString()] = 1; }); });
            list = list.filter(function (e) { return !masks[e[0].toString()]; });
            var stat = { imgs: list.length, done: 0 }, i = 0;
            function next() {
              if (i >= list.length) return null;
              var ref = list[i][0], st = list[i][1], d = st.dict, k = kind(L, d); i++;
              U.prog(i / Math.max(1, list.length));
              if (!k) return tick().then(next);
              return toCanvas(k, d, st.contents).then(function (r) {
                var src = r[0], w = r[1], hh = r[2], sc = Math.min(1, cfg[0] / Math.max(w, hh)), nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(hh * sc));
                var c = document.createElement('canvas'); c.width = nw; c.height = nh; var g = c.getContext('2d');
                g.fillStyle = '#fff'; g.fillRect(0, 0, nw, nh); g.drawImage(src, 0, 0, nw, nh); if (src.close) src.close();
                if (gray.checked || k[0] === 1) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, nw, nh); g.globalCompositeOperation = 'source-over'; }
                return canvasBlob(c, 'image/jpeg', cfg[1]).then(blobBytes).then(function (jb) {
                  c.width = c.height = 1;
                  if (jb.length >= st.contents.length * 0.92) return;
                  var nd = d.clone(ctx);
                  nd.set(N('Filter'), N('DCTDecode')); nd.set(N('ColorSpace'), N('DeviceRGB')); nd.set(N('BitsPerComponent'), ctx.obj(8));
                  nd.set(N('Width'), ctx.obj(nw)); nd.set(N('Height'), ctx.obj(nh)); nd.delete(N('DecodeParms')); nd.delete(N('Length'));
                  ctx.assign(ref, L.PDFRawStream.of(nd, jb)); stat.done++;
                });
              }).catch(function () {}).then(tick).then(next);
            }
            return Promise.resolve(next()).then(function () {
              try { doc.catalog.delete(N('Metadata')); doc.catalog.delete(N('PieceInfo')); doc.getPages().forEach(function (p) { p.node.delete(N('Thumb')); p.node.delete(N('PieceInfo')); }); } catch (e) {}
              return doc.save({ useObjectStreams: true }).then(function (b) { return { bytes: b, stat: stat }; });
            });
          });
        }
        function raster(L, cfg) {
          var dpi = cfg[2], q = cfg[3];
          return L.PDFDocument.create().then(function (out) {
            var i = 0;
            function next() {
              if (i >= cur.n) return out.save();
              var no = ++i;
              return cur.js.getPage(no).then(function (pg) {
                var v1 = pg.getViewport({ scale: 1 }), sc = dpi / 72, lim = 4200 / Math.max(v1.width, v1.height);
                var vp = pg.getViewport({ scale: Math.min(sc, lim) });
                var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
                var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
                return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () {
                  if (gray.checked) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
                  pg.cleanup(); return canvasBlob(c, 'image/jpeg', q);
                }).then(blobBytes).then(function (jb) { return out.embedJpg(jb); }).then(function (img) {
                  var p = out.addPage([v1.width, v1.height]); p.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
                  c.width = c.height = 1; U.prog(no / cur.n); return tick().then(next);
                });
              });
            }
            return next();
          }).then(function (b) { return { bytes: b, stat: null }; });
        }
        function run(m) {
          var cfg = LV[lv.value];
          btn.disabled = true; U.done(''); U.say(m === 'keep' ? '문서 안의 사진을 압축하는 중…' : '페이지를 다시 저장하는 중… (쪽수가 많으면 시간이 걸립니다)'); U.prog(0);
          PL().then(function (L) { return m === 'keep' ? keepText(L, cfg) : raster(L, cfg); }).then(function (r) {
            U.prog(null); U.say(''); btn.disabled = false;
            var bytes = r.bytes, before = cur.file.size, after = bytes.length, pct = Math.min(99, Math.round((1 - after / before) * 100));
            var name = cur.name + '_압축.pdf', info = !r.stat ? ' · 모든 쪽을 사진으로 저장' : r.stat.imgs ? ' · 사진 ' + r.stat.imgs + '개 중 ' + r.stat.done + '개 압축, 글자 그대로' : ' · 사진 없음, 문서 구조만 정리 (글자 그대로)';
            var more = m === 'keep' ? h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { mode.value = 'raster'; sync(); run('raster'); } }, ['사진 방식으로 더 줄여 보기']) : null;
            if (after >= before * 0.98) {
              U.done('<b>더 줄일 것이 거의 없습니다.</b> 결과(' + fmt(after) + ')가 원본(' + fmt(before) + ')과 비슷해 저장하지 않았습니다' + (r.stat ? ' (사진 ' + r.stat.imgs + '개 중 ' + r.stat.done + '개 압축)' : '') + '. ');
              if (more) U.res.appendChild(more);
              return;
            }
            save(bytes, name);
            U.done('<b>완료!</b> ' + fmt(before) + ' → <b>' + fmt(after) + '</b> (' + pct + '% 줄어듦)' + info + ' ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
            if (more && pct < 30) { U.res.appendChild(document.createTextNode(' ')); U.res.appendChild(more); }
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- PDF → 이미지 ----------
  T.toimage = function () {
    singlePdf({
      needLib: false,
      ready: function (cur, body, U) {
        var fmtSel = h('select', null, [h('option', { value: 'png' }, ['PNG (선명, 용량 큼)']), h('option', { value: 'jpg', selected: true }, ['JPG (용량 작음)'])]);
        var res = h('select', null, [h('option', { value: '1' }, ['보통 (72dpi)']), h('option', { value: '2', selected: true }, ['선명 (144dpi) — 추천']), h('option', { value: '3' }, ['인쇄용 (216dpi)'])]);
        var rng = h('input', { type: 'text', placeholder: '비우면 전체 (예: 1-3, 5)' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['이미지로 변환']);
        body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '파일 형식' }), fmtSel]), h('div', null, [h('label', { text: '해상도' }), res]), h('div', null, [h('label', { text: '페이지 (선택)' }), rng])]));
        body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        var grid = h('div', { class: 'yp-grid' }); body.appendChild(grid);
        function run() {
          var list;
          try { list = rng.value.trim() ? [].concat.apply([], parseRanges(rng.value, cur.n)) : Array.apply(null, { length: cur.n }).map(function (_, i) { return i + 1; }); } catch (e) { U.say(e.message, 'err'); return; }
          // 같은 쪽을 여러 번 적어도 이미지는 한 번만 만듦 (ZIP 안에서 같은 이름으로 덮어써지지 않게)
          list = list.filter(function (x, k) { return list.indexOf(x) === k; });
          var type = fmtSel.value, mime = type === 'png' ? 'image/png' : 'image/jpeg', sc = +res.value;
          btn.disabled = true; U.done(''); grid.innerHTML = ''; U.say('변환 중…'); U.prog(0);
          var files = [], i = 0;
          function next() {
            if (i >= list.length) return Promise.resolve(files);
            var no = list[i++];
            return cur.js.getPage(no).then(function (pg) {
              var v1 = pg.getViewport({ scale: 1 }), s = Math.min(sc, 6000 / Math.max(v1.width, v1.height)), vp = pg.getViewport({ scale: s });
              var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
              var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
              return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { pg.cleanup(); return canvasBlob(c, mime, 0.9); }).then(function (b) {
                var name = cur.name + '_' + no + '쪽.' + type; files.push({ name: name, blob: b });
                var url = URL.createObjectURL(b);
                grid.appendChild(h('div', { class: 'yp-pg' }, [h('div', { class: 'th' }, [h('img', { src: url, alt: no + '쪽' })]), h('div', { class: 'cap', text: no + '쪽 · ' + fmt(b.size) }),
                  h('div', { class: 'tools' }, [h('button', { type: 'button', onclick: function () { save(b, name); } }, ['저장'])])]));
                c.width = c.height = 1; U.prog(i / list.length); return tick().then(next);
              });
            });
          }
          next().then(function (files) {
            U.prog(null); U.say(''); btn.disabled = false;
            if (files.length === 1) save(files[0].blob, files[0].name);
            U.done('<b>완료!</b> '); U.res.appendChild(resultLinks(files, cur.name + '_이미지.zip'));
            U.res.querySelector('.yp-list').hidden = true;
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- 이미지 → PDF ----------
  T.fromimage = function () {
    var U = ui(), items = [];
    var list = h('ul', { class: 'yp-list' });
    var size = h('select', null, [h('option', { value: 'a4', selected: true }, ['A4']), h('option', { value: 'letter' }, ['Letter (미국)']), h('option', { value: 'fit' }, ['이미지 크기 그대로'])]);
    var ori = h('select', null, [h('option', { value: 'auto', selected: true }, ['자동 (이미지에 맞춤)']), h('option', { value: 'p' }, ['세로']), h('option', { value: 'l' }, ['가로'])]);
    var mar = h('select', null, [h('option', { value: '0' }, ['없음']), h('option', { value: '18', selected: true }, ['좁게']), h('option', { value: '40' }, ['넓게'])]);
    var btn = h('button', { class: 'yp-btn pri', type: 'button', disabled: true, onclick: run }, ['PDF 만들기']);
    var dz = dropzone({ accept: 'image/*', multiple: true, filter: isImg, title: '사진·이미지를 여기로 끌어오거나 눌러서 선택하세요 (여러 장 가능)', sub: 'JPG, PNG, WEBP 등. 휴대폰 사진도 바로 됩니다.', onBad: function () { U.say('이미지 파일만 올릴 수 있습니다.', 'err'); }, onFiles: function (fs) { fs.forEach(function (f) { items.push({ f: f, url: URL.createObjectURL(f) }); }); draw(); } });
    root.appendChild(h('div', { class: 'yp-card' }, [dz, list,
      h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '용지 크기' }), size]), h('div', null, [h('label', { text: '방향' }), ori]), h('div', null, [h('label', { text: '여백' }), mar])]),
      h('div', { class: 'yp-row' }, [btn]), U.bar, U.msg, U.res]));
    sortable(list, 'li', function (a, b) { move(items, a, b); draw(); });
    function draw() {
      list.innerHTML = '';
      items.forEach(function (it, i) {
        list.appendChild(h('li', { draggable: 'true' }, [h('span', { class: 'no', text: String(i + 1) }), h('img', { src: it.url, alt: '' }), h('span', { class: 'nm', text: it.f.name }), h('span', { class: 'meta', text: fmt(it.f.size) }),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { move(items, i, i - 1); draw(); } }, ['↑']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { move(items, i, i + 1); draw(); } }, ['↓']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { URL.revokeObjectURL(it.url); items.splice(i, 1); draw(); } }, ['✕'])]));
      });
      btn.disabled = !items.length; U.say(items.length ? items.length + '장 → PDF ' + items.length + '쪽' : '');
    }
    function loadImg(url) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('이미지를 읽지 못했습니다. (HEIC 등 일부 형식은 JPG로 바꿔서 올려 주세요)')); }; im.src = url; }); }
    function run() {
      btn.disabled = true; U.done(''); U.say('PDF를 만드는 중…'); U.prog(0);
      var PS = { a4: [595.28, 841.89], letter: [612, 792] }, m = +mar.value;
      PL().then(function (L) {
        return L.PDFDocument.create().then(function (out) {
          var i = 0;
          function next() {
            if (i >= items.length) return out.save();
            var it = items[i++];
            return loadImg(it.url).then(function (im) {
              var w = im.naturalWidth, hh = im.naturalHeight, k = Math.min(1, 4000 / Math.max(w, hh));
              var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
              var g = c.getContext('2d'); var png = /png|gif|webp/i.test(it.f.type);
              if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
              g.drawImage(im, 0, 0, c.width, c.height);
              return canvasBlob(c, png ? 'image/png' : 'image/jpeg', 0.92).then(blobBytes).then(function (b) { return png ? out.embedPng(b) : out.embedJpg(b); }).then(function (img) {
                var iw = w * 0.75, ih = hh * 0.75, pw, ph;
                if (size.value === 'fit') { pw = iw + m * 2; ph = ih + m * 2; }
                else { var s = PS[size.value]; var land = ori.value === 'l' || (ori.value === 'auto' && w > hh); pw = land ? s[1] : s[0]; ph = land ? s[0] : s[1]; }
                var aw = pw - m * 2, ah = ph - m * 2, r = Math.min(aw / iw, ah / ih, size.value === 'fit' ? 1 : 99), dw = iw * r, dh = ih * r;
                var p = out.addPage([pw, ph]); p.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
                c.width = c.height = 1; U.prog(i / items.length); return tick().then(next);
              });
            });
          }
          return next();
        });
      }).then(function (bytes) {
        var name = base(items[0].f.name) + (items.length > 1 ? '_외' + (items.length - 1) + '장' : '') + '.pdf';
        save(bytes, name); U.prog(null); U.say(''); btn.disabled = false;
        U.done('<b>완료!</b> ' + items.length + '쪽 PDF를 만들었습니다 (' + fmt(bytes.length) + '). ');
        U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
      }).catch(function (e) { btn.disabled = false; U.fail(e); });
    }
  };

  // ---------- PDF에 서명·글자·도장 넣기 ----------
  T.sign = function () {
    singlePdf({
      ready: function (cur, body, U) {
        var src = null;          // {url, w, h} 현재 넣을 이미지
        var placed = [];         // {page, fx, fy, fw, fh, url}
        var page = 1, view = null, active = null;

        // 1) 넣을 것 만들기
        var tabs = h('div', { class: 'yp-tabs' });
        var pDraw = h('div'), pText = h('div', { hidden: true }), pImg = h('div', { hidden: true });
        [['draw', '서명 그리기'], ['text', '글자 넣기'], ['img', '이미지·도장']].forEach(function (t, i) {
          tabs.appendChild(h('button', { type: 'button', class: i ? '' : 'on', onclick: function () {
            tabs.querySelectorAll('button').forEach(function (b) { b.className = ''; }); this.className = 'on';
            pDraw.hidden = t[0] !== 'draw'; pText.hidden = t[0] !== 'text'; pImg.hidden = t[0] !== 'img'; if (t[0] === 'draw') sizePad();
          } }, [t[1]]));
        });
        // 서명 패드
        var pad = h('canvas'), padBox = h('div', { class: 'yp-pad' }, [pad]), strokes = [], stroke = null, pcolor = '#111111';
        var pg = pad.getContext('2d');
        function sizePad() { var r = pad.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (!r.width) return; pad.width = r.width * d; pad.height = r.height * d; pg.setTransform(d, 0, 0, d, 0, 0); redrawPad(); }
        function redrawPad() {
          var r = pad.getBoundingClientRect(); pg.clearRect(0, 0, r.width, r.height); pg.lineCap = pg.lineJoin = 'round';
          strokes.forEach(function (s) { pg.strokeStyle = s.c; pg.lineWidth = s.w; pg.beginPath(); s.p.forEach(function (q, i) { if (i) pg.lineTo(q[0], q[1]); else pg.moveTo(q[0], q[1]); }); if (s.p.length === 1) pg.lineTo(s.p[0][0] + .1, s.p[0][1]); pg.stroke(); });
        }
        function ppt(e) { var r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
        pad.addEventListener('pointerdown', function (e) { e.preventDefault(); pad.setPointerCapture(e.pointerId); stroke = { c: pcolor, w: 2.6, p: [ppt(e)] }; strokes.push(stroke); redrawPad(); });
        pad.addEventListener('pointermove', function (e) { if (!stroke) return; stroke.p.push(ppt(e)); redrawPad(); });
        function endPad() { if (stroke) { stroke = null; } }
        pad.addEventListener('pointerup', endPad); pad.addEventListener('pointercancel', endPad);
        function padPng() {
          if (!strokes.length) return null;
          var r = pad.getBoundingClientRect(), s = 3, c = document.createElement('canvas'); c.width = r.width * s; c.height = r.height * s;
          var g = c.getContext('2d'); g.scale(s, s); g.lineCap = g.lineJoin = 'round';
          strokes.forEach(function (st) { g.strokeStyle = st.c; g.lineWidth = st.w; g.beginPath(); st.p.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (st.p.length === 1) g.lineTo(st.p[0][0] + .1, st.p[0][1]); g.stroke(); });
          return trimCanvas(c);
        }
        var colors = h('span', { style: 'display:flex;gap:6px' });
        [['#111111', '검정'], ['#1a3fa8', '파랑'], ['#c8102e', '빨강']].forEach(function (c, i) {
          colors.appendChild(h('button', { type: 'button', title: c[1], style: 'width:26px;height:26px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 ' + (i ? '1px #cfd4da' : '2px #d0281c') + ';background:' + c[0] + ';cursor:pointer', onclick: function () {
            pcolor = c[0]; strokes.forEach(function (s) { s.c = c[0]; }); redrawPad(); colors.querySelectorAll('button').forEach(function (b) { b.style.boxShadow = '0 0 0 1px #cfd4da'; }); this.style.boxShadow = '0 0 0 2px #d0281c';
          } }));
        });
        pDraw.appendChild(padBox);
        pDraw.appendChild(h('div', { class: 'yp-row' }, [colors,
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { strokes.pop(); redrawPad(); } }, ['되돌리기']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { strokes = []; redrawPad(); } }, ['지우기']),
          h('button', { class: 'yp-btn pri', type: 'button', onclick: function () { var c = padPng(); if (!c) { U.say('먼저 서명을 그려 주세요.', 'err'); return; } useSrc(c); } }, ['이 서명 사용'])]));
        // 글자
        var tIn = h('input', { type: 'text', placeholder: '예: 홍길동 / 2026. 9. 28. / 확인함' });
        var tSize = h('select', null, [10, 12, 14, 18, 24, 32].map(function (s) { return h('option', { value: s, selected: s === 14 }, [s + 'pt']); }));
        var tColor = h('select', null, [h('option', { value: '#111111' }, ['검정']), h('option', { value: '#1a3fa8' }, ['파랑']), h('option', { value: '#c8102e' }, ['빨강'])]);
        var tBold = h('input', { type: 'checkbox' });
        pText.appendChild(h('div', { class: 'yp-opt', style: 'margin-top:0' }, [h('div', null, [h('label', { text: '넣을 글자' }), tIn]), h('div', null, [h('label', { text: '크기' }), tSize]), h('div', null, [h('label', { text: '색' }), tColor])]));
        var today = new Date();
        pText.appendChild(h('div', { class: 'yp-row' }, [h('label', { style: 'display:flex;gap:6px;align-items:center' }, [tBold, '굵게']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { tIn.value = today.getFullYear() + '. ' + (today.getMonth() + 1) + '. ' + today.getDate() + '.'; } }, ['오늘 날짜']),
          h('button', { class: 'yp-btn pri', type: 'button', onclick: function () {
            if (!tIn.value.trim()) { U.say('넣을 글자를 입력하세요.', 'err'); return; }
            var t = textPng(tIn.value.trim(), { size: +tSize.value, color: tColor.value, bold: tBold.checked }); useSrc(t.canvas, t.w, t.h);
          } }, ['이 글자 사용'])]));
        // 이미지
        pImg.appendChild(dropzone({ accept: 'image/png,image/jpeg,image/webp', filter: isImg, title: '서명·도장 이미지를 선택하세요', sub: '배경이 투명한 PNG가 가장 자연스럽습니다. (도구박스의 도장 만들기·전자서명 만들기로 만들 수 있어요)', onBad: function () { U.say('이미지 파일만 가능합니다.', 'err'); }, onFiles: function (fs) {
          var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); var k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); useSrc(c); }; im.src = URL.createObjectURL(fs[0]);
        } }));

        body.appendChild(h('div', { class: 'yp-card', style: 'margin-top:14px' }, [h('b', { text: '① 넣을 서명·글자·도장 만들기' }), h('div', { style: 'height:10px' }), tabs, pDraw, pText, pImg]));

        // 2) 페이지에 배치
        var info = h('span', { style: 'font-size:14px;color:#5d6570' });
        var nav = h('div', { class: 'yp-row' }, [
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { go(page - 1); } }, ['◀ 이전']), info,
          h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { go(page + 1); } }, ['다음 ▶']),
          h('button', { class: 'yp-btn sm', type: 'button', onclick: allPages }, ['모든 페이지에 넣기'])]);
        // 모든 페이지에 넣기: 페이지마다 크기·방향(/Rotate 포함)이 다를 수 있으므로
        // 비율을 그대로 복사하지 않고, 실제 크기(pt)는 같게·가운데 위치는 같은 비율로 옮김 (모양이 늘어나지 않게)
        function pageSize(no) { return cur.js.getPage(no).then(function (pg) { var v = pg.getViewport({ scale: 1 }); return { w: v.width, h: v.height }; }); }
        function allPages() {
          if (!active) { U.say('먼저 이 페이지에서 넣을 위치를 잡은 뒤 누르세요.', 'err'); return; }
          var a = active, nos = []; for (var p = 1; p <= cur.n; p++) if (p !== a.page) nos.push(p);
          active = null; placed.push(a);
          Promise.all([pageSize(a.page)].concat(nos.map(pageSize))).then(function (sz) {
            var s0 = sz[0], wpt = a.fw * s0.w, hpt = a.fh * s0.h, cx = a.fx + a.fw / 2, cy = a.fy + a.fh / 2;
            nos.forEach(function (no, k) {
              var s = sz[k + 1], m = Math.min(1, s.w / wpt, s.h / hpt), fw = wpt * m / s.w, fh = hpt * m / s.h;
              placed.push({ page: no, fx: Math.max(0, Math.min(1 - fw, cx - fw / 2)), fy: Math.max(0, Math.min(1 - fh, cy - fh / 2)), fw: fw, fh: fh, url: a.url });
            });
            paintLayer(); U.say('모든 페이지의 같은 위치에 넣었습니다.', 'ok');
          }).catch(function (e) { U.fail(e); });
        }
        var viewBox = h('div', { class: 'yp-view' }), layer = h('div', { class: 'ly' });
        var saveBtn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['PDF 저장']);
        body.appendChild(h('div', { class: 'yp-card' }, [h('b', { text: '② 페이지에서 위치 잡기' }),
          h('p', { style: 'color:#5d6570;font-size:13px;margin:6px 0 0', text: '페이지를 누르면 그 자리에 들어갑니다. 끌어서 옮기고, 오른쪽 아래 빨간 점으로 크기를 바꿉니다.' }),
          nav, viewBox, h('div', { class: 'yp-row' }, [saveBtn])]));

        function useSrc(c, wpt, hpt) {
          src = { url: c.toDataURL('image/png'), ar: c.width / c.height, wpt: wpt };
          if (active) { placed.push(active); active = null; }   // 2026-10-12: 새로 만든 것이 이미 놓은 항목을 덮어쓰지 않게 — 기존 것은 확정하고 새 위치를 누르게 함
          U.say('이제 ②의 페이지에서 넣을 위치를 누르세요.', 'ok'); paintLayer();
          viewBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        function go(p) {
          if (p < 1 || p > cur.n) return;
          if (active) { placed.push(active); active = null; }
          page = p; info.textContent = page + ' / ' + cur.n + '쪽';
          var w = Math.min(760, body.clientWidth - 4 || 600);
          renderPage(cur.js, page, w * Math.min(2, window.devicePixelRatio || 1)).then(function (c) {
            viewBox.innerHTML = ''; viewBox.style.width = w + 'px'; viewBox.appendChild(c); viewBox.appendChild(layer);
            view = { w: w, h: w * c.height / c.width }; paintLayer();
          });
        }
        // 미리보기 위에서는 화면을 손가락으로 밀어 움직일 수 있게 하고(스크롤·확대), 짧게 누른 '탭'일 때만 넣음
        viewBox.style.touchAction = 'pan-x pan-y pinch-zoom';
        var tap = null;
        viewBox.addEventListener('pointerdown', function (e) {
          if (!e.isPrimary || e.target.closest('.yp-stamp')) { tap = null; return; }   // 두 손가락이면 탭이 아님
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), touch: e.pointerType !== 'mouse' };
        });
        viewBox.addEventListener('pointermove', function (e) {
          if (tap && tap.id === e.pointerId && Math.abs(e.clientX - tap.x) + Math.abs(e.clientY - tap.y) > 10) tap = null;
        });
        viewBox.addEventListener('pointercancel', function () { tap = null; });
        viewBox.addEventListener('pointerup', function (e) {
          var t = tap; tap = null;
          if (!t || t.id !== e.pointerId || e.target.closest('.yp-stamp')) return;
          if (Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y) > 10 || (t.touch && Date.now() - t.t > 600)) return;
          placeAt(t.x, t.y);
        });
        function placeAt(cx, cy) {
          if (!src) { U.say('먼저 ①에서 넣을 서명·글자·도장을 만드세요.', 'err'); return; }
          var r = viewBox.getBoundingClientRect(), fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
          if (active) placed.push(active);
          var fw = src.wpt ? Math.min(0.9, src.wpt / pageW()) : 0.25, fh = fw * (r.width / r.height) / src.ar;
          active = { page: page, fx: Math.max(0, Math.min(1 - fw, fx - fw / 2)), fy: Math.max(0, Math.min(1 - fh, fy - fh / 2)), fw: fw, fh: fh, url: src.url };
          paintLayer();
        }
        var pw1 = {};
        function pageW() { return pw1[page] || 595; }
        function paintLayer() {
          if (!view) return;
          layer.innerHTML = '';
          placed.filter(function (p) { return p.page === page; }).forEach(function (p) { layer.appendChild(stampEl(p, false)); });
          if (active && active.page === page) layer.appendChild(stampEl(active, true));
          var cnt = placed.length + (active ? 1 : 0); saveBtn.disabled = !cnt;
          saveBtn.textContent = cnt ? 'PDF 저장 (' + cnt + '곳)' : 'PDF 저장';
        }
        function stampEl(p, act) {
          var d = h('div', { class: 'yp-stamp' + (act ? ' act' : ''), style: 'left:' + p.fx * 100 + '%;top:' + p.fy * 100 + '%;width:' + p.fw * 100 + '%;height:' + p.fh * 100 + '%' }, [h('img', { src: p.url, alt: '' })]);
          var x = h('button', { class: 'x', type: 'button', title: '빼기', onclick: function (e) { e.stopPropagation(); if (p === active) active = null; else placed.splice(placed.indexOf(p), 1); paintLayer(); } }, ['✕']);
          d.appendChild(x);
          if (!act) { d.addEventListener('pointerdown', function (e) { if (e.target === x) return; e.stopPropagation(); if (active) placed.push(active); placed.splice(placed.indexOf(p), 1); active = p; paintLayer(); }); return d; }
          var hd = h('div', { class: 'hd' }); d.appendChild(hd);
          var mode = null, sx, sy, o;
          function down(e, m) { if (e.target === x) return; e.preventDefault(); e.stopPropagation(); mode = m; sx = e.clientX; sy = e.clientY; o = { fx: p.fx, fy: p.fy, fw: p.fw, fh: p.fh }; d.setPointerCapture(e.pointerId); }
          d.addEventListener('pointerdown', function (e) { down(e, e.target === hd ? 'size' : 'move'); });
          d.addEventListener('pointermove', function (e) {
            if (!mode) return; var r = viewBox.getBoundingClientRect(), dx = (e.clientX - sx) / r.width, dy = (e.clientY - sy) / r.height;
            if (mode === 'move') { p.fx = Math.max(0, Math.min(1 - p.fw, o.fx + dx)); p.fy = Math.max(0, Math.min(1 - p.fh, o.fy + dy)); }
            else { var nw = Math.max(0.03, Math.min(1 - p.fx, o.fw + dx)); p.fw = nw; p.fh = o.fh * nw / o.fw; }
            d.style.left = p.fx * 100 + '%'; d.style.top = p.fy * 100 + '%'; d.style.width = p.fw * 100 + '%'; d.style.height = p.fh * 100 + '%';
          });
          d.addEventListener('pointerup', function () { mode = null; });
          return d;
        }
        cur.js.getPage(1).then(function () { });
        for (var q = 1; q <= cur.n && q <= 400; q++) (function (no) { cur.js.getPage(no).then(function (pg) { pw1[no] = pg.getViewport({ scale: 1 }).width; }); })(q);
        setTimeout(function () { sizePad(); go(1); }, 30);
        window.addEventListener('resize', function () { sizePad(); });

        function run() {
          if (active) { placed.push(active); active = null; }
          if (!placed.length) return;
          saveBtn.disabled = true; U.done(''); U.say('저장하는 중…');
          PL().then(function (L) {
            var embeds = {};
            var jobs = placed.map(function (p) {
              var e = embeds[p.url] || (embeds[p.url] = fetch(p.url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return cur.lib.embedPng(b); }));
              return Promise.all([e, cur.js.getPage(p.page)]).then(function (r) {
                var vp = r[1].getViewport({ scale: 1 });
                placeImage(L, cur.lib.getPage(p.page - 1), vp, r[0], p.fx * vp.width, p.fy * vp.height, p.fw * vp.width, p.fh * vp.height);
              });
            });
            return Promise.all(jobs).then(function () { return cur.lib.save(); });
          }).then(function (bytes) {
            var name = cur.name + '_서명.pdf'; save(bytes, name); U.say(''); saveBtn.disabled = false; paintLayer();
            U.done('<b>완료!</b> ' + placed.length + '곳에 넣은 PDF를 저장했습니다 (' + fmt(bytes.length) + '). ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
            // 같은 문서를 계속 편집할 수 있게 저장본을 다시 불러옴
            return PL().then(function (L) { return L.PDFDocument.load(bytes); }).then(function (d) { cur.lib = d; return openJs(bytes); }).then(function (j) { cur.js = j; placed = []; go(page); });
          }).catch(function (e) { saveBtn.disabled = false; U.fail(e); });
        }
      }
    });
  };
  function trimCanvas(c) {
    var g = c.getContext('2d'), w = c.width, hh = c.height, d = g.getImageData(0, 0, w, hh).data, x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (var y = 0; y < hh; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c;
    var p = 12, o = document.createElement('canvas'); o.width = x1 - x0 + 1 + p * 2; o.height = y1 - y0 + 1 + p * 2;
    o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, p, p, x1 - x0 + 1, y1 - y0 + 1); return o;
  }

  // ---------- 워터마크·페이지 번호 ----------
  T.watermark = function () {
    singlePdf({
      ready: function (cur, body, U) {
        var onNum = h('input', { type: 'checkbox', checked: true }), onWm = h('input', { type: 'checkbox' });
        var nPos = h('select', null, [['bc', '아래 가운데'], ['br', '아래 오른쪽'], ['bl', '아래 왼쪽'], ['tc', '위 가운데'], ['tr', '위 오른쪽']].map(function (o) { return h('option', { value: o[0] }, [o[1]]); }));
        var nFmt = h('select', null, [['n', '1'], ['nt', '1 / 10'], ['dash', '- 1 -'], ['page', '1쪽'], ['pageT', '1 / 10쪽']].map(function (o) { return h('option', { value: o[0] }, [o[1]]); }));
        var nStart = h('input', { type: 'number', value: '1', min: '0' }), nSize = h('select', null, [9, 10, 11, 12, 14].map(function (s) { return h('option', { value: s, selected: s === 10 }, [s + 'pt']); }));
        var nSkip = h('input', { type: 'checkbox' });
        var wText = h('input', { type: 'text', value: '대외비', maxlength: '40' });
        var wSize = h('select', null, [24, 36, 48, 64, 80].map(function (s) { return h('option', { value: s, selected: s === 48 }, [s + 'pt']); }));
        var wAlpha = h('select', null, [[0.1, '아주 연하게'], [0.2, '연하게'], [0.35, '보통'], [0.55, '진하게']].map(function (o) { return h('option', { value: o[0], selected: o[0] === 0.2 }, [o[1]]); }));
        var wAngle = h('select', null, [[45, '대각선'], [0, '가로']].map(function (o) { return h('option', { value: o[0] }, [o[1]]); }));
        var wColor = h('select', null, [['#6b7280', '회색'], ['#c8102e', '빨강'], ['#1a3fa8', '파랑'], ['#000000', '검정']].map(function (o) { return h('option', { value: o[0] }, [o[1]]); }));
        var wTile = h('select', null, [['c', '가운데 1개'], ['t', '바둑판 (여러 개)']].map(function (o) { return h('option', { value: o[0] }, [o[1]]); }));
        var rng = h('input', { type: 'text', placeholder: '비우면 전체' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['적용해서 저장']);
        body.appendChild(h('div', { class: 'yp-card', style: 'margin-top:14px' }, [h('label', { style: 'display:flex;gap:8px;align-items:center;font-weight:700' }, [onNum, '페이지 번호 넣기']),
          h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '위치' }), nPos]), h('div', null, [h('label', { text: '모양' }), nFmt]), h('div', null, [h('label', { text: '시작 번호' }), nStart]), h('div', null, [h('label', { text: '글자 크기' }), nSize])]),
          h('label', { style: 'display:flex;gap:6px;align-items:center;margin-top:10px;font-size:14px' }, [nSkip, '첫 페이지(표지)에는 번호를 넣지 않기'])]));
        body.appendChild(h('div', { class: 'yp-card' }, [h('label', { style: 'display:flex;gap:8px;align-items:center;font-weight:700' }, [onWm, '워터마크(글자) 넣기']),
          h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '글자' }), wText]), h('div', null, [h('label', { text: '크기' }), wSize]), h('div', null, [h('label', { text: '진하기' }), wAlpha]),
            h('div', null, [h('label', { text: '방향' }), wAngle]), h('div', null, [h('label', { text: '색' }), wColor]), h('div', null, [h('label', { text: '배치' }), wTile])])]));
        body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '적용할 페이지 (선택)' }), rng])]));
        var prev = h('div', { class: 'yp-view', style: 'width:260px' });
        body.appendChild(h('div', { class: 'yp-row' }, [btn, h('button', { class: 'yp-btn', type: 'button', onclick: preview }, ['1쪽 미리보기'])]));
        body.appendChild(prev);
        function label(i, total) {
          var n = i, t = total;
          return { n: '' + n, nt: n + ' / ' + t, dash: '- ' + n + ' -', page: n + '쪽', pageT: n + ' / ' + t + '쪽' }[nFmt.value];
        }
        function pageList() {
          return rng.value.trim() ? [].concat.apply([], parseRanges(rng.value, cur.n)) : Array.apply(null, { length: cur.n }).map(function (_, i) { return i + 1; });
        }
        function build(L, doc, jsdoc, onlyFirst) {
          var list = pageList();
          var start = parseInt(nStart.value, 10); if (isNaN(start)) start = 1;
          var numbered = list.filter(function (p) { return !(nSkip.checked && p === 1); });
          var total = numbered.length + start - 1;
          // 미리보기: 실제로 적용될 첫 쪽 한 장만 그리되, 번호·전체 쪽수는 저장본과 같게 계산
          if (onlyFirst) list = [list[0]];
          var wm = null, cache = {};
          function png(canvas) { var u = canvas.toDataURL('image/png'); return cache[u] || (cache[u] = doc.embedPng(u)); }
          if (onWm.checked && wText.value.trim()) wm = textPng(wText.value.trim(), { size: +wSize.value, color: wColor.value, alpha: +wAlpha.value, angle: +wAngle.value, bold: true });
          var i = 0;
          function next() {
            if (i >= list.length) return Promise.resolve();
            var no = list[i++];
            return jsdoc.getPage(no).then(function (pg) {
              var vp = pg.getViewport({ scale: 1 }), page = doc.getPage(onlyFirst ? 0 : no - 1), jobs = [];
              if (wm) {
                var pts = [];
                if (wTile.value === 'c') pts.push([vp.width / 2, vp.height / 2]);
                else { var sx = wm.w * 1.3 + 40, sy = wm.h * 1.6 + 40; for (var y = sy / 2; y < vp.height + sy / 2; y += sy) for (var x = sx / 2 + ((Math.round(y / sy) % 2) ? sx / 2 : 0); x < vp.width + sx / 2; x += sx) pts.push([x, y]); }
                jobs.push(png(wm.canvas).then(function (img) { pts.forEach(function (q) { placeImage(L, page, vp, img, q[0] - wm.w / 2, q[1] - wm.h / 2, wm.w, wm.h); }); }));
              }
              if (onNum.checked && !(nSkip.checked && no === 1)) {
                var idx = numbered.indexOf(no) + start, t = textPng(label(idx, total), { size: +nSize.value, color: '#222' }), m = 24, pos = nPos.value, x, y;
                x = pos[1] === 'c' ? (vp.width - t.w) / 2 : pos[1] === 'r' ? vp.width - m - t.w : m;
                y = pos[0] === 'b' ? vp.height - m - t.h : m;
                jobs.push(png(t.canvas).then(function (img) { placeImage(L, page, vp, img, x, y, t.w, t.h); }));
              }
              return Promise.all(jobs);
            }).then(function () { U.prog(i / list.length); return tick(); }).then(next);
          }
          return next();
        }
        function preview() {
          var first;
          try { first = pageList()[0]; } catch (e) { U.say(e.message, 'err'); return; }
          PL().then(function (L) {
            return L.PDFDocument.create().then(function (d) { return d.copyPages(cur.lib, [first - 1]).then(function (ps) { d.addPage(ps[0]); return build(L, d, cur.js, true).then(function () { return d.save(); }); }); });
          }).then(function (b) { U.prog(null); return openJs(b); }).then(function (j) { return renderPage(j, 1, 520); }).then(function (c) { prev.innerHTML = ''; prev.appendChild(c); })
            .catch(function (e) { U.fail(e); });
        }
        function run() {
          if (!onNum.checked && !(onWm.checked && wText.value.trim())) { U.say('페이지 번호나 워터마크 중 하나 이상을 켜 주세요.', 'err'); return; }
          try { if (rng.value.trim()) parseRanges(rng.value, cur.n); } catch (e) { U.say(e.message, 'err'); return; }
          // 파일 이름: 넣은 것에 맞춰 _번호 / _워터마크 / _번호_워터마크
          var sfx = (onNum.checked ? '_번호' : '') + (onWm.checked && wText.value.trim() ? '_워터마크' : '');
          btn.disabled = true; U.done(''); U.say('적용하는 중…'); U.prog(0);
          PL().then(function (L) { return L.PDFDocument.load(cur.buf, { ignoreEncryption: true }).then(function (d) { return build(L, d, cur.js, false).then(function () { return d.save(); }); }); })
            .then(function (bytes) {
              var name = cur.name + sfx + '.pdf'; save(bytes, name); U.prog(null); U.say(''); btn.disabled = false;
              U.done('<b>완료!</b> 저장했습니다 (' + fmt(bytes.length) + '). ');
              U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
            }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- PDF 텍스트 추출 ----------
  T.totext = function () {
    singlePdf({
      needLib: false,
      ready: function (cur, body, U) {
        var ta = h('textarea', { class: 'yp-text', readonly: true, placeholder: '추출한 글자가 여기에 나옵니다.' });
        var mark = h('input', { type: 'checkbox', checked: true });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['글자 추출']);
        var cp = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: function () { navigator.clipboard.writeText(ta.value).then(function () { U.say('복사했습니다.', 'ok'); }, function () { ta.select(); U.say('Ctrl+C로 복사하세요.'); }); } }, ['전체 복사']);
        var dl = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: function () { save(new Blob(['\ufeff' + ta.value], { type: 'text/plain;charset=utf-8' }), cur.name + '.txt'); } }, ['TXT 저장']);
        body.appendChild(h('div', { class: 'yp-row' }, [btn, cp, dl, h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px' }, [mark, '페이지 구분 표시'])]));
        body.appendChild(ta);
        function run() {
          btn.disabled = true; U.say('추출하는 중…'); U.prog(0); var out = [], i = 0, chars = 0;
          function next() {
            if (i >= cur.n) return Promise.resolve();
            var no = ++i;
            return cur.js.getPage(no).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
              var s = '', lastY = null;
              tc.items.forEach(function (it) {
                if (!('str' in it)) return;
                var y = it.transform ? Math.round(it.transform[5]) : null;
                if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && !/\n$/.test(s)) s += '\n';
                s += it.str; if (it.hasEOL) s += '\n'; lastY = y;
              });
              s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); chars += s.length;
              out.push((mark.checked ? '──── ' + no + '쪽 ────\n' : '') + s);
              U.prog(no / cur.n); return tick().then(next);
            });
          }
          next().then(function () {
            ta.value = out.join('\n\n'); U.prog(null); btn.disabled = false; cp.disabled = dl.disabled = !chars;
            if (!chars) U.say('글자를 찾지 못했습니다. 스캔한 이미지로 된 PDF는 글자 정보가 없어 추출할 수 없습니다.', 'err');
            else U.say(cur.n + '쪽에서 ' + chars.toLocaleString('ko-KR') + '자를 추출했습니다.', 'ok');
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // =====================================================================
  // 문서 변환 (워드·파워포인트·한글·엑셀) — 역시 모두 브라우저 안에서 처리
  function H2C() { return load('h2c').then(function () { return window.html2canvas; }); }
  function XL() { return load('xlsx').then(function () { return window.XLSX; }); }
  function PPTX() { return load('pptx').then(function () { return window.PptxGenJS; }); }
  function DOCXP() { return ZIP().then(function () { return load('docxp'); }).then(function () { return window.docx; }); }
  function HWP() { return load('hwp').then(function () { return window.HWPjs; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function xmlText(s) { return esc(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }

  // 한 개의 일반 파일(워드·한글·엑셀)을 받는 틀
  function singleFile(opt) {
    var U = ui();
    var head = h('div', { class: 'yp-row', style: 'margin-top:0', hidden: true });
    var body = h('div', { hidden: true });
    var dz = dropzone({ accept: opt.accept, title: opt.title, sub: opt.sub, filter: opt.filter, onBad: function () { U.say(opt.bad, 'err'); }, onFiles: function (fs) { go(fs[0]); } });
    root.appendChild(h('div', { class: 'yp-card' }, [dz, head, body, U.bar, U.msg, U.res]));
    function go(f) {
      U.say('파일을 여는 중…'); U.done('');
      dz.hidden = true; head.hidden = false; body.hidden = false; head.innerHTML = ''; body.innerHTML = '';
      head.appendChild(h('b', { text: f.name, style: 'word-break:break-all' }));
      head.appendChild(h('span', { style: 'color:#5d6570;font-size:14px', text: fmt(f.size) }));
      head.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { dz.hidden = false; head.hidden = true; body.hidden = true; body.innerHTML = ''; U.say(''); U.done(''); U.prog(null); } }, ['다른 파일']));
      f.arrayBuffer().then(function (buf) { return opt.ready({ file: f, buf: buf, name: base(f.name) }, body, U); }).catch(function (e) { U.fail(e); });
    }
  }
  function previewBox() { return h('div', { class: 'yp-prevbox', style: 'margin-top:12px;max-height:620px;overflow:auto;background:#e8eaed;border-radius:12px;padding:16px;border:1px solid #e3e6ea' }); }

  // 화면에 그려진 페이지 요소들을 PDF로 (긴 요소는 A4 높이로 잘라서 여러 쪽)
  function domToPdf(els, U, opt) {
    opt = opt || {};
    return Promise.all([H2C(), PL()]).then(function (r) {
      var h2c = r[0], L = r[1];
      return L.PDFDocument.create().then(function (out) {
        var i = 0;
        function next() {
          if (i >= els.length) {
            opt.pageCount = out.getPageCount();
            opt.imagePdf = true; opt.scaleUsed = Math.max(2, +opt.scale || 2);
            try {
              out.setSubject('이미지 PDF (글자 선택 불가)');
              out.setProducer('dogubox-image-pdf');
              out.setCreator('dogubox.kr');
              out.setKeywords(['image-pdf', '텍스트 선택 불가', '2x']);
            } catch (e) { /* 메타데이터는 표시용 */ }
            return out.save();
          }
          var el = els[i++];
          var scale = Math.max(2, +opt.scale || 2);
          return h2c(el, { scale: scale, backgroundColor: '#ffffff', useCORS: true, logging: false }).then(function (c) {
            var pw = opt.pageW || 595.28, ph = opt.pageH || 841.89;
            var ratio = opt.pageRatio ? opt.pageRatio(el) : 0;   // 쪽 높이/너비 (요소가 한 쪽보다 길게 늘어난 경우)
            if (opt.fitElement) { pw = c.width / scale * 0.75; ph = ratio ? pw * ratio : c.height / scale * 0.75; }
            var sliceH = Math.round(c.width * ph / pw), y = 0, jobs = [];
            if ((opt.fitElement && !ratio) || c.height <= sliceH * 1.02) sliceH = c.height;
            var chain = Promise.resolve(), cuts = [];
            if (ratio && sliceH < c.height) {   // 글줄 중간이 잘리지 않게, 쪽 끝 근처의 빈 줄(흰 가로줄)에서 자르기
              var cg = c.getContext('2d');
              while (y < c.height) {
                var end = y + sliceH;
                if (end < c.height) {
                  var look = Math.round(sliceH * 0.2), top = end - look, d = cg.getImageData(0, top, c.width, look).data, at = 0;
                  for (var r = look - 1; r >= 0 && !at; r--) { var ok = true; for (var q = (r * c.width) * 4, qe = q + c.width * 4; q < qe; q += 4) if (d[q] < 235 || d[q + 1] < 235 || d[q + 2] < 235) { ok = false; break; } if (ok) at = top + r + 1; }
                  if (at > y) end = at;
                }
                cuts.push([y, Math.min(end, c.height) - y]); y = end;
              }
              y = c.height;
            }
            cuts.forEach(function (ct) { addSlice(ct[0], ct[1]); });
            while (y < c.height) { addSlice(y, Math.min(sliceH, c.height - y)); y += sliceH; }
            function addSlice(y0, hh) {
              chain = chain.then(function () {
                var s = document.createElement('canvas'); s.width = c.width; s.height = hh;
                var g = s.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, s.width, s.height); g.drawImage(c, 0, y0, c.width, hh, 0, 0, c.width, hh);
                return canvasBlob(s, 'image/jpeg', 0.92).then(blobBytes).then(function (b) { return out.embedJpg(b); }).then(function (img) {
                  var p = out.addPage([pw, opt.fitElement ? ph : ph]); var dh = pw * hh / c.width;
                  p.drawImage(img, { x: 0, y: p.getHeight() - dh, width: pw, height: dh }); s.width = s.height = 1;
                });
              });
            }
            return chain.then(function () { c.width = c.height = 1; if (U) U.prog(i / els.length); return tick(); }).then(next);
          });
        }
        return next();
      });
    });
  }
  function printEls(els, title) {
    var w = window.open('', '_blank'); if (!w) { alertErr(new Error('팝업이 막혀 있습니다. 팝업을 허용한 뒤 다시 누르세요.')); return; }
    var styles = Array.prototype.map.call(document.querySelectorAll('style'), function (s) { return s.outerHTML; }).join('');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title>' + styles + '<style>body{margin:0;background:#fff}.pg{page-break-after:always;break-after:page}@page{margin:0}</style></head><body>' +
      els.map(function (e) { return '<div class="pg">' + e.outerHTML + '</div>'; }).join('') + '</body></html>');
    w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 600);
  }

  // PDF 글자를 줄 단위로 (위치·크기·굵기 포함)
  function pdfLines(pg) {
    return pg.getTextContent().then(function (tc) {
      var vp = pg.getViewport({ scale: 1 }), items = [];
      tc.items.forEach(function (it) {
        if (!it.str || !it.transform || !it.str.trim()) return;   // pdf.js가 넣는 칸 사이 공백 조각은 건너뜀
        var t = window.pdfjsLib.Util.transform(vp.transform, it.transform);
        var size = Math.hypot(t[2], t[3]) || Math.abs(it.transform[3]) || 10;
        var st = tc.styles && tc.styles[it.fontName];
        items.push({ s: it.str, x: t[4], y: t[5], w: it.width * (size / (Math.hypot(it.transform[2], it.transform[3]) || size)), size: size, bold: /bold|black|heavy/i.test(it.fontName + ' ' + (st && st.fontFamily || '')) });
      });
      if (typeof p2xDedupe === 'function') items = p2xDedupe(items);
      items.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
      var lines = [];
      items.forEach(function (it) {
        var l = lines[lines.length - 1];
        if (l && Math.abs(l.y - it.y) <= Math.min(l.size, it.size) * 0.45) {
          var gap = it.x - l.end; if (gap > it.size * 0.25 && !/\s$/.test(l.text) && !/^\s/.test(it.s)) l.text += gap > it.size * 2 ? '\t' : ' ';
          l.text += it.s; l.end = Math.max(l.end, it.x + it.w); l.items.push(it); l.size = Math.max(l.size, it.size); l.bold = l.bold && it.bold;
        } else lines.push({ y: it.y, x: it.x, end: it.x + it.w, text: it.s, size: it.size, bold: it.bold, items: [it] });
      });
      return { lines: lines, w: vp.width, h: vp.height };
    });
  }

  // 최소 DOCX 작성기 (JSZip)
  function makeDocx(pages) {
    // pages: [{w,h (pt), paras:[{text,size,bold,align,indent}], image:{bytes,w,h}}]
    return ZIP().then(function (Z) {
      var z = new Z(), rels = [], media = 0, body = '';
      pages.forEach(function (pg, pi) {
        var W = Math.round(pg.w * 20), Hh = Math.round(pg.h * 20), M = pg.image ? 0 : (pg.bodyXml ? 567 : 1134);
        if (pg.image) {
          media++; var rid = 'rIdImg' + media; z.file('word/media/image' + media + '.jpg', pg.image.bytes);
          rels.push('<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image' + media + '.jpg"/>');
          var cx = Math.round(pg.w * 12700), cy = Math.round(pg.h * 12700);
          body += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + media + '" name="Page ' + (pi + 1) + '"/>' +
            '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + media + '" name="p' + media + '.jpg"/><pic:cNvPicPr/></pic:nvPicPr>' +
            '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
        } else if (pg.bodyXml) {
          body += pg.bodyXml;
        } else {
          pg.paras.forEach(function (p) {
            var sz = Math.max(12, Math.min(96, Math.round((p.size || 10.5) * 2)));
            var runs = p.text.split('\t').map(function (part, k) { return (k ? '<w:r><w:tab/></w:r>' : '') + (part ? '<w:r><w:rPr>' + (p.bold ? '<w:b/>' : '') + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr><w:t xml:space="preserve">' + xmlText(part) + '</w:t></w:r>' : ''); }).join('');
            body += '<w:p><w:pPr><w:spacing w:before="0" w:after="' + (p.after || 120) + '"/>' + (p.align ? '<w:jc w:val="' + p.align + '"/>' : '') + (p.indent ? '<w:ind w:left="' + Math.round(p.indent * 20) + '"/>' : '') + '</w:pPr>' + runs + '</w:p>';
          });
        }
        var sect = '<w:sectPr><w:pgSz w:w="' + W + '" w:h="' + Hh + '"' + (pg.w > pg.h ? ' w:orient="landscape"' : '') + '/><w:pgMar w:top="' + M + '" w:right="' + M + '" w:bottom="' + M + '" w:left="' + M + '" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>';
        body += pi < pages.length - 1 ? '<w:p><w:pPr>' + sect + '</w:pPr></w:p>' : sect;
      });
      z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
      z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + rels.join('') + '</Relationships>');
      z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Malgun Gothic" w:eastAsia="맑은 고딕" w:hAnsi="Malgun Gothic" w:cs="Malgun Gothic"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>');
      z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>' + body + '</w:body></w:document>');
      return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    });
  }
  // 줄들을 문단으로 묶기
  function linesToParas(pl) {
    var paras = [], cur = null, left = Math.min.apply(null, pl.lines.map(function (l) { return l.x; }).concat([pl.w]));
    pl.lines.forEach(function (l, i) {
      var prev = pl.lines[i - 1], gap = prev ? l.y - prev.y : 0, center = Math.abs((l.x + l.end) / 2 - pl.w / 2) < pl.w * 0.06 && (l.end - l.x) < pl.w * 0.6;
      var join = cur && prev && gap < l.size * 1.9 && Math.abs(l.size - prev.size) < 1.5 && !center && !cur.center && prev.end > pl.w * 0.6 && Math.abs(l.x - left) < l.size * 1.5;
      if (join) { cur.text += (/[가-힣]$/.test(cur.text) && /^[가-힣]/.test(l.text) ? ' ' : ' ') + l.text.replace(/^\s+/, ''); cur.lastY = l.y; }
      else {
        if (cur && prev) cur.after = Math.max(0, Math.min(600, Math.round((gap - prev.size * 1.3) * 20)));
        cur = { text: l.text.replace(/^\s+/, ''), size: l.size, bold: l.bold, align: center ? 'center' : '', indent: center ? 0 : Math.max(0, l.x - left) > l.size ? Math.max(0, l.x - left) : 0, center: center, lastY: l.y };
        paras.push(cur);
      }
    });
    return paras;
  }

  // ---------- PDF → 워드 ----------
  T.pdf2word = function () {
    singlePdf({
      needLib: false,
      ready: function (cur, body, U) {
        var mode = 'text';
        function radio(v, t, d) { return h('label', null, [h('input', { type: 'radio', name: 'yp-wm', value: v, checked: v === mode, onchange: function () { mode = v; } }), h('span', null, [h('b', { text: t }), h('br'), h('small', { style: 'color:#5d6570', text: d })])]); }
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['워드(DOCX)로 변환']);
        body.appendChild(h('div', { class: 'yp-radio' }, [
          radio('text', '글자 편집용 (추천)', '글자를 뽑아 문단으로 정리하고, 선으로 된 표는 병합·너비를 살려 워드 표로 만듭니다. 그림 배치는 단순해집니다.'),
          radio('image', '모양 그대로', '각 페이지를 그림으로 넣어 원본과 똑같이 보입니다. 글자는 고칠 수 없습니다.'),
          radio('both', '둘 다 (그림 + 글자)', '페이지마다 원본 그림 다음에 글자를 붙입니다. 모양 확인과 편집을 함께 하고 싶을 때 좋습니다.')]));
        body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        function run() {
          btn.disabled = true; U.done(''); U.say('변환 중…'); U.prog(0);
          var pages = [], i = 0, chars = 0;
          function next() {
            if (i >= cur.n) return Promise.resolve();
            var no = ++i;
            return cur.js.getPage(no).then(function (pg) {
              var v1 = pg.getViewport({ scale: 1 }), jobs = [];
              if (mode !== 'image') jobs.push(p2xPage(pg).then(function (pm) {
                var xml = p2xDocxPieces(pm), n = 0;
                pm.tables.forEach(function (t) { t.cells.forEach(function (c) { n += (c.text || '').length; }); });
                pm.lines.forEach(function (l) { n += (l.text || '').length; });
                chars += n;
                return { bodyXml: xml };
              }).catch(function () {
                return pdfLines(pg).then(function (pl) { var ps = linesToParas(pl); ps.forEach(function (p) { chars += p.text.length; }); return { paras: ps }; });
              }));
              else jobs.push(null);
              if (mode !== 'text') {
                var vp = pg.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
                var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
                jobs.push(pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { return canvasBlob(c, 'image/jpeg', 0.88); }).then(blobBytes));
              } else jobs.push(null);
              return Promise.all(jobs).then(function (r) {
                function textPage(block) {
                  if (block && block.bodyXml) return { w: v1.width, h: v1.height, bodyXml: block.bodyXml };
                  var ps = block && block.paras ? block.paras : (Array.isArray(block) ? block : []);
                  return { w: v1.width, h: v1.height, paras: ps.length ? ps : [{ text: mode === 'text' ? '' : '(이 페이지에는 글자 정보가 없습니다)' }] };
                }
                if (mode === 'text') pages.push(textPage(r[0]));
                else if (mode === 'image') pages.push({ w: v1.width, h: v1.height, image: { bytes: r[1] } });
                else { pages.push({ w: v1.width, h: v1.height, image: { bytes: r[1] } }); pages.push(textPage(r[0])); }
                pg.cleanup(); U.prog(no / cur.n); return tick().then(next);
              });
            });
          }
          next().then(function () { return makeDocx(pages); }).then(function (blob) {
            var name = cur.name + '.docx'; save(blob, name); U.prog(null); btn.disabled = false; U.say('');
            var warn = mode !== 'image' && !chars ? ' <br>※ 글자를 찾지 못했습니다. 스캔본 PDF는 "모양 그대로"를 쓰세요.' : '';
            U.done('<b>완료!</b> 워드 파일을 저장했습니다 (' + fmt(blob.size) + '). 한글(HWP) 프로그램에서도 열 수 있습니다. ' + warn + ' ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(blob, name); } }, ['다시 저장']));
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- PDF → 파워포인트 ----------
  T.pdf2ppt = function () {
    singlePdf({
      needLib: false,
      ready: function (cur, body, U) {
        var q = h('select', null, [h('option', { value: '1.5' }, ['보통 (용량 작음)']), h('option', { value: '2', selected: true }, ['선명 (추천)']), h('option', { value: '3' }, ['아주 선명 (용량 큼)'])]);
        var notes = h('input', { type: 'checkbox', checked: true });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['파워포인트(PPTX)로 변환']);
        body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '화질' }), q]), h('div', null, [h('label', { text: '옵션' }), h('label', { style: 'font-weight:400;color:#1f2328;display:flex;gap:6px;align-items:center' }, [notes, '슬라이드 노트에 페이지 글자 넣기'])])]));
        body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0', text: 'PDF 한 쪽이 슬라이드 한 장이 됩니다. 발표 자료로 쓰거나 슬라이드 위에 도형·글자를 더해 편집할 수 있습니다.' }));
        body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        function run() {
          btn.disabled = true; U.done(''); U.say('변환 중…'); U.prog(0);
          PPTX().then(function (P) {
            var pptx = new P(), i = 0, sc = +q.value;
            return cur.js.getPage(1).then(function (p1) {
              var v = p1.getViewport({ scale: 1 }), W = v.width / 72, Hh = v.height / 72;
              pptx.defineLayout({ name: 'PDF', width: W, height: Hh }); pptx.layout = 'PDF';
              function next() {
                if (i >= cur.n) return pptx.write({ outputType: 'blob' });
                var no = ++i;
                return cur.js.getPage(no).then(function (pg) {
                  var vp = pg.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
                  var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
                  return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { return notes.checked ? pg.getTextContent() : null; }).then(function (tc) {
                    var s = pptx.addSlide(), r = c.width / c.height, sw = W, sh = W / r;
                    if (sh > Hh) { sh = Hh; sw = Hh * r; }
                    s.addImage({ data: c.toDataURL('image/jpeg', 0.9), x: (W - sw) / 2, y: (Hh - sh) / 2, w: sw, h: sh });
                    if (tc) { var t = tc.items.map(function (it) { return (it.str || '') + (it.hasEOL ? '\n' : ''); }).join('').trim(); if (t) s.addNotes(t); }
                    c.width = c.height = 1; pg.cleanup(); U.prog(no / cur.n); return tick().then(next);
                  });
                });
              }
              return next();
            });
          }).then(function (blob) {
            var name = cur.name + '.pptx'; save(blob, name); U.prog(null); U.say(''); btn.disabled = false;
            U.done('<b>완료!</b> ' + cur.n + '장짜리 파워포인트를 저장했습니다 (' + fmt(blob.size) + '). ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(blob, name); } }, ['다시 저장']));
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- PDF → 엑셀 (v2: 표 격자·병합·서식 복원) ----------
  // PDF 안의 선·사각형(벡터)으로 표 격자를 다시 만들고, 병합·테두리·채우기·글꼴·값 형식·크기를 엑셀로 옮깁니다.
  // 모든 계산은 브라우저 안에서만 합니다. 파일 내용·추출한 글자·만든 엑셀은 어디에도 전송하지 않습니다.
  var P2X_Q = ['HIGH_FIDELITY', 'MEDIUM_FIDELITY', 'PARTIAL_FIDELITY', 'LOW_FIDELITY', 'UNSUPPORTED_COMPLEX_LAYOUT', 'OCR_REQUIRED'];
  var P2X_QN = { HIGH_FIDELITY: '높음', MEDIUM_FIDELITY: '보통', PARTIAL_FIDELITY: '보통', LOW_FIDELITY: '낮음', UNSUPPORTED_COMPLEX_LAYOUT: '복잡한 배치', OCR_REQUIRED: '글자 인식(OCR) 필요', EMPTY: '빈 페이지' };

  function p2xHex(c) { return c.map(function (v) { var s = (Math.max(0, Math.min(255, Math.round(v)))).toString(16); return s.length < 2 ? '0' + s : s; }).join('').toUpperCase(); }
  function p2xWhite(c) { return c[0] >= 245 && c[1] >= 245 && c[2] >= 245; }
  function p2xClus(vals, tol) {
    vals = vals.slice().sort(function (a, b) { return a - b; });
    var out = [];
    vals.forEach(function (v) { var c = out[out.length - 1]; if (c && v - c.last <= tol) { c.sum += v; c.n++; c.last = v; } else out.push({ sum: v, n: 1, last: v }); });
    return out.map(function (c) { return c.sum / c.n; });
  }

  // 1) 그리기 명령에서 선분·채운 사각형·글자 색 위치를 뽑음
  function p2xVectors(ol, vp, O, Ut) {
    var fn = ol.fnArray, ar = ol.argsArray;
    var st = { m: vp.transform.slice(), lw: 1, sc: [0, 0, 0], fc: [0, 0, 0] }, stk = [];
    var subs = [], cur = null, segs = [], fills = [], marks = [], images = 0;
    var tm = [1, 0, 0, 1, 0, 0], tlm = tm.slice(), lead = 0, trm = 0;
    function ap(x, y) { var m = st.m; return [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]]; }
    function scl() { var m = st.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1; }
    function col(a) { return [+a[0] || 0, +a[1] || 0, +a[2] || 0]; }
    function push() { stk.push({ m: st.m.slice(), lw: st.lw, sc: st.sc, fc: st.fc }); }
    function build(ops, co) {
      var j = 0;
      for (var i = 0; i < ops.length; i++) {
        var op = ops[i];
        if (op === O.moveTo) { cur = { p: [ap(co[j], co[j + 1])], curve: false, closed: false }; subs.push(cur); j += 2; }
        else if (op === O.lineTo) { if (!cur) { cur = { p: [], curve: false, closed: false }; subs.push(cur); } cur.p.push(ap(co[j], co[j + 1])); j += 2; }
        else if (op === O.curveTo) { if (cur) { cur.curve = true; cur.p.push(ap(co[j + 4], co[j + 5])); } j += 6; }
        else if (op === O.curveTo2 || op === O.curveTo3) { if (cur) { cur.curve = true; cur.p.push(ap(co[j + 2], co[j + 3])); } j += 4; }
        else if (op === O.closePath) { if (cur) cur.closed = true; }
        else if (op === O.rectangle) {
          var x = co[j], y = co[j + 1], w = co[j + 2], hh = co[j + 3]; j += 4;
          subs.push({ p: [ap(x, y), ap(x + w, y), ap(x + w, y + hh), ap(x, y + hh)], closed: true, curve: false }); cur = null;
        }
      }
    }
    function seg(a, b, w, c) {
      var dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]);
      if (p2xWhite(c)) return;
      if (dy < 0.8 && dx > 1.5) segs.push({ o: 0, a: (a[1] + b[1]) / 2, b1: Math.min(a[0], b[0]), b2: Math.max(a[0], b[0]), w: w, c: c });
      else if (dx < 0.8 && dy > 1.5) segs.push({ o: 1, a: (a[0] + b[0]) / 2, b1: Math.min(a[1], b[1]), b2: Math.max(a[1], b[1]), w: w, c: c });
    }
    function rectOf(p) {
      var q = p.slice();
      if (q.length === 5 && Math.abs(q[0][0] - q[4][0]) < 0.5 && Math.abs(q[0][1] - q[4][1]) < 0.5) q.pop();
      if (q.length !== 4) return null;
      for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4]; if (Math.abs(a[0] - b[0]) > 0.8 && Math.abs(a[1] - b[1]) > 0.8) return null; }
      var xs = q.map(function (v) { return v[0]; }), ys = q.map(function (v) { return v[1]; });
      return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)];
    }
    function stroke() {
      var w = st.lw > 0 ? st.lw * scl() : 0.3, c = col(st.sc);
      subs.forEach(function (s) {
        if (s.curve) return;
        var p = s.p, k = p.length, last = s.closed ? k : k - 1;
        for (var i = 0; i < last; i++) seg(p[i], p[(i + 1) % k], w, c);
      });
    }
    function fill() {
      var c = col(st.fc);
      subs.forEach(function (s) {
        if (s.curve) return;
        var bb = rectOf(s.p); if (!bb) return;
        var w = bb[2] - bb[0], hh = bb[3] - bb[1];
        if (w < 0.2 || hh < 0.2) return;
        if (hh <= 2.5 && w > 3) seg([bb[0], (bb[1] + bb[3]) / 2], [bb[2], (bb[1] + bb[3]) / 2], hh, c);
        else if (w <= 2.5 && hh > 3) seg([(bb[0] + bb[2]) / 2, bb[1]], [(bb[0] + bb[2]) / 2, bb[3]], w, c);
        else if (w > 2.5 && hh > 2.5 && !p2xWhite(c)) fills.push({ x1: bb[0], y1: bb[1], x2: bb[2], y2: bb[3], c: c });
      });
    }
    function mark() { var p = ap(tm[4], tm[5]); marks.push({ x: p[0], y: p[1], c: col(st.fc), fb: trm === 2 || trm === 6 }); }
    function moveT(x, y) { tlm = Ut.transform(tlm, [1, 0, 0, 1, x, y]); tm = tlm.slice(); }
    for (var i = 0; i < fn.length; i++) {
      var f = fn[i], a = ar[i];
      switch (f) {
        case O.save: push(); break;
        case O.restore: if (stk.length) st = stk.pop(); break;
        case O.transform: st.m = Ut.transform(st.m, a); break;
        case O.paintFormXObjectBegin: push(); if (a && a[0] && a[0].length === 6) st.m = Ut.transform(st.m, a[0]); break;
        case O.paintFormXObjectEnd: if (stk.length) st = stk.pop(); break;
        case O.setLineWidth: st.lw = a[0]; break;
        case O.setGState: (a && a[0] || []).forEach(function (e) { if (e && e[0] === 'LW') st.lw = e[1]; }); break;
        case O.setStrokeRGBColor: st.sc = col(a); break;
        case O.setFillRGBColor: st.fc = col(a); break;
        case O.constructPath: build(a[0], a[1]); break;
        case O.stroke: case O.closeStroke: stroke(); subs = []; cur = null; break;
        case O.fill: case O.eoFill: fill(); subs = []; cur = null; break;
        case O.fillStroke: case O.eoFillStroke: case O.closeFillStroke: case O.closeEOFillStroke: fill(); stroke(); subs = []; cur = null; break;
        case O.endPath: subs = []; cur = null; break;
        case O.beginText: tm = [1, 0, 0, 1, 0, 0]; tlm = tm.slice(); break;
        case O.setTextMatrix: tm = Array.prototype.slice.call(a[0] && a[0].length === 6 ? a[0] : a, 0, 6); tlm = tm.slice(); break;
        case O.moveText: moveT(a[0], a[1]); break;
        case O.setLeadingMoveText: lead = -a[1]; moveT(a[0], a[1]); break;
        case O.setLeading: lead = a[0]; break;
        case O.setTextRenderingMode: trm = a[0]; break;
        case O.nextLine: moveT(0, -lead); break;
        case O.nextLineShowText: case O.nextLineSetSpacingShowText: moveT(0, -lead); mark(); break;
        case O.showText: case O.showSpacedText: mark(); break;
        case O.paintImageXObject: case O.paintInlineImageXObject: case O.paintImageMaskXObject: case O.paintJpegXObject: case O.paintImageXObjectRepeat: images++; break;
      }
    }
    return { segs: segs, fills: fills, marks: marks, images: images };
  }

  // 2) 글자 조각 (위치·크기·굵기·색·글꼴)
  // 굵게 보이려고 같은 글자를 조금 옮겨 두 번 그린 PDF, 그림자·윤곽선 레이어는 같은 자리에 같은 문자열이 겹친다.
  function p2xNormText(s) { return String(s || '').normalize('NFC').replace(/[ \t\u00a0]+/g, ' ').trim(); }
  function p2xBadText(s) {
    var t = p2xNormText(s);
    if (!t) return true;
    if (/\uFFFD|\(cid:\d+\)/i.test(t)) return true;
    var bad = 0;
    for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); if (c < 32 || (c >= 0xE000 && c <= 0xF8FF)) bad++; }
    return bad > 0 && bad >= t.length * 0.5;
  }
  function p2xSpanW(it) {
    var size = it.size || 10, n = Math.max(1, p2xNormText(it.s).length);
    return Math.max(it.w || 0, n * size * 0.45);
  }
  function p2xOverlap(a, b) {
    var size = Math.min(a.size || 10, b.size || 10);
    if (Math.abs(a.y - b.y) > Math.max(0.8, size * 0.35)) return false;
    var aw = p2xSpanW(a), bw = p2xSpanW(b);
    var ov = Math.min(a.x + aw, b.x + bw) - Math.max(a.x, b.x);
    if (ov >= Math.min(aw, bw) * 0.5) return true;
    return Math.abs(a.x - b.x) <= Math.max(1.2, size * 0.35) && Math.abs(aw - bw) <= Math.max(aw, bw) * 0.45;
  }
  function p2xDedupe(items) {
    var kept = [];
    (items || []).forEach(function (it) {
      if (!it || p2xNormText(it.s) === '') return;
      var key = p2xNormText(it.s), drop = false;
      for (var i = 0; i < kept.length; i++) {
        var o = kept[i];
        if (!p2xOverlap(o, it)) continue;
        var ok = p2xNormText(o.s), obad = p2xBadText(o.s), ibad = p2xBadText(it.s);
        if (ok !== key && !(obad || ibad)) continue;
        if (ok !== key && obad && !ibad) { kept[i] = it; drop = true; break; }
        if (ok !== key && ibad && !obad) { drop = true; break; }
        if (ok !== key) continue;
        var better = (it.bold && !o.bold) || ((it.w || 0) > (o.w || 0) + 0.4 && !o.bold);
        if (better) kept[i] = it;
        drop = true; break;
      }
      if (!drop) kept.push(it);
    });
    return kept;
  }
  var P2X_FONTS = ['Malgun Gothic', 'Gulim', 'Dotum', 'Batang', 'Gungsuh', 'NanumGothic', 'NanumMyeongjo', 'NanumBarunGothic', 'Arial', 'Calibri', 'Cambria', 'Times New Roman', 'Tahoma', 'Verdana', 'Courier New', 'Georgia', 'Segoe UI'];
  function p2xFont(raw) {
    var n = String(raw || '').replace(/^[A-Z]{6}\+/, '');
    var k = n.replace(/[-,_ ]?(Bold|Black|Heavy|Semi ?Bold|Medium|Regular|Light|Italic|Oblique|MT|PS|PSMT|Roman|Book)+$/ig, '').replace(/[-,_ ]+$/, '');
    var kk = k.replace(/[\s_-]/g, '').toLowerCase();
    for (var i = 0; i < P2X_FONTS.length; i++) if (P2X_FONTS[i].replace(/\s/g, '').toLowerCase() === kk) return P2X_FONTS[i];
    if (/malgun|맑은/i.test(n)) return 'Malgun Gothic';
    if (/liberationsans|helvetica|arial|dejavusans|freesans/i.test(kk)) return 'Arial';
    if (/liberationserif|times|freeserif/i.test(kk)) return 'Times New Roman';
    if (/courier|mono/i.test(kk)) return 'Courier New';
    if (/myeongjo|batang|serif|mincho|ming/i.test(kk)) return 'Batang';
    return 'Malgun Gothic';
  }
  function p2xItems(tc, vp, Ut, marks, pg) {
    var bucket = {};
    marks.forEach(function (m) { var k = Math.round(m.y / 4); (bucket[k] = bucket[k] || []).push(m); });
    var out = [], names = {};
    function fname(id) {
      if (id in names) return names[id];
      var n = '';
      try { var fo = pg.commonObjs.has(id) ? pg.commonObjs.get(id) : null; n = fo && (fo.name || '') || ''; } catch (e) { n = ''; }
      return (names[id] = n);
    }
    tc.items.forEach(function (it) {
      if (!it.str || !it.transform || !it.str.trim()) return;
      var t = Ut.transform(vp.transform, it.transform);
      var size = Math.hypot(t[2], t[3]) || Math.abs(it.transform[3]) || 10;
      var sty = tc.styles && tc.styles[it.fontName], raw = fname(it.fontName);
      var w = it.width * (size / (Math.hypot(it.transform[2], it.transform[3]) || size));
      var c = null, fb = false, best = 2.5, ky = Math.round(t[5] / 4);
      [ky - 1, ky, ky + 1].forEach(function (k) { (bucket[k] || []).forEach(function (m) { var d = Math.abs(m.x - t[4]) + Math.abs(m.y - t[5]); if (d < best) { best = d; c = m.c; fb = m.fb; } }); });
      out.push({
        s: it.str, x: t[4], y: t[5], w: w, size: size, c: c || [0, 0, 0],
        bold: fb || /bold|black|heavy|semibold|demi|W[6-9]\b/i.test(raw + ' ' + it.fontName + ' ' + (sty && sty.fontFamily || '')),
        ang: Math.round(Math.atan2(t[1], t[0]) * 180 / Math.PI),
        font: p2xFont(raw), rot: Math.abs(t[1]) > size * 0.2 || Math.abs(t[2]) > size * 0.2
      });
    });
    return p2xDedupe(out);
  }

  // 3) 값 형식: 숫자·통화·퍼센트·음수괄호·날짜 → 엑셀 값 + 표시 형식
  function p2xValue(s) {
    var t = String(s).trim(), m, dec;
    if (!t) return null;
    if (/^0\d/.test(t.replace(/^-/, '')) || /^\d{16,}$/.test(t.replace(/[,\s]/g, ''))) return { v: t, t: 's' };
    if ((m = /^(\d{4})([-./])\s?(\d{1,2})\2\s?(\d{1,2})\.?$/.exec(t)) || (m = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일$/.exec(t))) {
      var y = +m[1], mo = +(m.length === 5 ? m[3] : m[2]), d = +(m.length === 5 ? m[4] : m[3]);
      var dt = new Date(Date.UTC(y, mo - 1, d));
      if (y >= 1900 && y <= 2200 && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) {
        var z = m.length === 5 ? 'yyyy' + m[2] + 'mm' + m[2] + 'dd' : 'yyyy"년" m"월" d"일"';
        return { v: (dt - Date.UTC(1899, 11, 30)) / 864e5, t: 'n', z: z };
      }
      return { v: t, t: 's' };
    }
    var neg = false, pre = '', suf = '', core = t;
    if ((m = /^\((.+)\)$/.exec(core))) { neg = true; core = m[1].trim(); }
    if ((m = /^([₩$€¥]|\\)\s*(.+)$/.exec(core))) { pre = m[1] === '\\' ? '₩' : m[1]; core = m[2]; }
    if ((m = /^(.+?)\s*(원|%)$/.exec(core))) { suf = m[2]; core = m[1]; }
    if (/^-/.test(core)) { if (neg) return { v: t, t: 's' }; neg = true; core = core.slice(1); }
    if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(core) && !/^\.\d+$/.test(core)) return { v: t, t: 's' };
    var comma = core.indexOf(',') >= 0; dec = (/\.(\d+)$/.exec(core) || [])[1] || '';
    var v = parseFloat(core.replace(/,/g, '')); if (neg) v = -v;
    var base = (comma || pre || suf === '원' ? '#,##0' : '0') + (dec ? '.' + dec.replace(/\d/g, '0') : '');
    if (suf === '%') return { v: parseFloat((v / 100).toPrecision(12)), t: 'n', z: (dec ? '0.' + dec.replace(/\d/g, '0') : '0') + '%' };
    var zf = (pre ? '"' + pre + '"' : '') + base + (suf ? '"' + suf + '"' : '');
    if (/^\(.+\)$/.test(t)) zf = zf + ';(' + zf + ')';
    return { v: v, t: 'n', z: zf === '0' ? null : zf };
  }

  // 4) 한 페이지 분석 → 페이지 모델
  function p2xPage(pg) {
    var P = window.pdfjsLib, O = P.OPS, Ut = P.Util, vp = pg.getViewport({ scale: 1 });
    return pg.getOperatorList().then(function (ol) {
      return pg.getTextContent({ includeMarkedContent: false, disableNormalization: false }).then(function (tc) {
        var g = p2xVectors(ol, vp, O, Ut), items = p2xItems(tc, vp, Ut, g.marks, pg), turned = 0;
        // 글자 대부분이 세로로 누워 있으면(가로 표를 돌려 넣은 페이지) 화면을 돌려서 다시 계산
        var cnt = {}; items.forEach(function (it) { var a = (Math.round(it.ang / 90) * 90 + 360) % 360; cnt[a] = (cnt[a] || 0) + 1; });
        [90, 270].forEach(function (a) {
          if (turned || (cnt[a] || 0) < items.length * 0.6) return;
          turned = a; vp = pg.getViewport({ scale: 1, rotation: (pg.rotate - a + 720) % 360 });
          g = p2xVectors(ol, vp, O, Ut); items = p2xItems(tc, vp, Ut, g.marks, pg);
        });
        var pm = p2xLayout(items, g, vp); pm.stats.turned = turned; return pm;
      });
    });
  }

  // 표마다 격자를 따로 만든다. 위·아래 표의 x선을 한 격자로 합치면 칸이 잘게 쪼개진다.
  function p2xNear(arr, x, tol) { for (var i = 0; i < arr.length; i++) if (Math.abs(arr[i] - x) <= tol) return true; return false; }
  function p2xSubset(a, b, tol) { for (var i = 0; i < a.length; i++) if (!p2xNear(b, a[i], tol)) return false; return true; }
  function p2xFusionBad(a, b, tol) {
    if (!a || !b || a.length < 2 || b.length < 2) return false;
    if (p2xSubset(a, b, tol) || p2xSubset(b, a, tol)) return false;
    var inter = 0;
    a.forEach(function (x) { if (p2xNear(b, x, tol)) inter++; });
    var ratio = inter / Math.min(a.length, b.length);
    function insides(src, other) {
      var n = 0;
      other.forEach(function (x) {
        if (p2xNear(src, x, tol)) return;
        for (var i = 0; i < src.length - 1; i++) if (x > src[i] + 8 && x < src[i + 1] - 8) n++;
      });
      return n;
    }
    var ins = insides(a, b) + insides(b, a);
    return ins >= 2 || (ins >= 1 && ratio < 0.55);
  }
  function p2xDropSlivers(X, vs, y0, y1, tol) {
    if (!X || X.length < 3) return X || [];
    var keep = [X[0]], spanNeed = (y1 - y0) * 0.55;
    for (var i = 1; i < X.length - 1; i++) {
      var wL = X[i] - keep[keep.length - 1], wR = X[i + 1] - X[i];
      if (wL >= 7 && wR >= 7) { keep.push(X[i]); continue; }
      var span = 0;
      vs.forEach(function (s) {
        if (Math.abs(s.a - X[i]) > tol) return;
        var ov = Math.min(y1, s.b2) - Math.max(y0, s.b1);
        if (ov > span) span = ov;
      });
      if (span >= spanNeed && wL >= 4 && wR >= 4) keep.push(X[i]);
    }
    keep.push(X[X.length - 1]);
    return keep;
  }
  function p2xRegions(hs, vs, tol) {
    var ys = p2xClus(hs.map(function (s) { return s.a; }), 1.2), strips = [];
    for (var i = 0; i < ys.length - 1; i++) {
      var y0 = ys[i], y1 = ys[i + 1];
      if (y1 - y0 < 3.5) continue;
      var xs = [];
      vs.forEach(function (s) {
        var ov = Math.min(y1, s.b2) - Math.max(y0, s.b1);
        if (ov >= Math.min(y1 - y0, 8) * 0.45) xs.push(s.a);
      });
      xs = p2xClus(xs, tol);
      if (xs.length < 2) continue;
      var span = xs[xs.length - 1] - xs[0];
      if (span < 20) continue;
      function hcov(y) {
        var g = 0;
        hs.forEach(function (s) {
          if (Math.abs(s.a - y) > 1.6) return;
          var ov = Math.min(xs[xs.length - 1], s.b2) - Math.max(xs[0], s.b1);
          if (ov > 0) g += ov;
        });
        return g / span;
      }
      if (hcov(y0) < 0.3 && hcov(y1) < 0.3) continue;
      strips.push({ y0: y0, y1: y1, xs: xs });
    }
    var groups = [], cur = null;
    strips.forEach(function (st) {
      if (!cur) { cur = { y0: st.y0, y1: st.y1, xs: st.xs.slice() }; return; }
      var gap = st.y0 - cur.y1, bridge = false;
      if (gap > 5) vs.forEach(function (s) { if (s.b1 < cur.y1 - 1 && s.b2 > st.y0 + 1) bridge = true; });
      if ((gap > 5 && !bridge) || p2xFusionBad(cur.xs, st.xs, tol)) {
        groups.push(cur);
        cur = { y0: st.y0, y1: st.y1, xs: st.xs.slice() };
        return;
      }
      cur.y1 = st.y1;
      cur.xs = p2xClus(cur.xs.concat(st.xs), tol);
    });
    if (cur) groups.push(cur);
    var parts = [];
    groups.forEach(function (g) {
      var xs = [];
      vs.forEach(function (s) {
        var ov = Math.min(g.y1, s.b2) - Math.max(g.y0, s.b1);
        if (ov > Math.min(8, (g.y1 - g.y0) * 0.25)) xs.push(s.a);
      });
      xs = p2xClus(xs, tol);
      if (xs.length < 2) return;
      var cuts = [0];
      for (var i = 0; i < xs.length - 1; i++) {
        if (xs[i + 1] - xs[i] < 16) continue;
        var mid = (xs[i] + xs[i + 1]) / 2, cross = false;
        hs.forEach(function (s) { if (s.a < g.y0 - 2 || s.a > g.y1 + 2) return; if (s.b1 < mid && s.b2 > mid) cross = true; });
        if (!cross) cuts.push(i + 1);
      }
      cuts.push(xs.length);
      for (var c = 0; c < cuts.length - 1; c++) {
        var sl = xs.slice(cuts[c], cuts[c + 1]);
        if (sl.length >= 2 && sl[sl.length - 1] - sl[0] >= 20) parts.push({ x0: sl[0], x1: sl[sl.length - 1], y0: g.y0, y1: g.y1 });
      }
    });
    return parts;
  }
  function p2xGridBox(hs, vs, box, tol) {
    var xs = [], ys = [];
    vs.forEach(function (s) {
      if (s.a < box.x0 - tol || s.a > box.x1 + tol) return;
      var ov = Math.min(box.y1, s.b2) - Math.max(box.y0, s.b1);
      if (ov > Math.min(8, (box.y1 - box.y0) * 0.3)) xs.push(s.a);
    });
    hs.forEach(function (s) {
      if (s.a < box.y0 - 1.6 || s.a > box.y1 + 1.6) return;
      var ov = Math.min(box.x1, s.b2) - Math.max(box.x0, s.b1);
      if (ov > Math.max(10, (box.x1 - box.x0) * 0.18)) ys.push(s.a);
    });
    var X = p2xDropSlivers(p2xClus(xs, tol), vs, box.y0, box.y1, tol);
    var Y = p2xClus(ys, 1.2);
    if (X.length >= 2) {
      if (box.x0 < X[0] - 6) X.unshift(box.x0);
      if (box.x1 > X[X.length - 1] + 6) X.push(box.x1);
      X = p2xDropSlivers(X, vs, box.y0, box.y1, tol);
    }
    return { X: X, Y: Y };
  }
  function p2xDisp(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) > 255 ? 1.8 : 1;
    return n;
  }

  function p2xLayout(items, g, vp) {
    items = p2xDedupe(items);
    var tol = 2.5;
    // 선분 정리: 같은 줄 조각(raw)과 이어 붙인 선(merged)
    var raw = [], merged = [];
    [0, 1].forEach(function (o) {
      var s = g.segs.filter(function (x) { return x.o === o; }).sort(function (p, q) { return p.a - q.a || p.b1 - q.b1; });
      var groups = [];
      s.forEach(function (x) { var gg = groups[groups.length - 1]; if (gg && x.a - gg.last <= 1.2) { gg.list.push(x); gg.last = x.a; } else groups.push({ last: x.a, list: [x] }); });
      groups.forEach(function (gg) {
        var a = gg.list.reduce(function (t, x) { return t + x.a; }, 0) / gg.list.length, c = null;
        gg.list.sort(function (p, q) { return p.b1 - q.b1; });
        gg.list.forEach(function (x) {
          raw.push({ o: o, a: a, b1: x.b1, b2: x.b2, w: x.w, c: x.c });
          if (c && x.b1 <= c.b2 + 1.5) { if (x.b2 > c.b2) c.b2 = x.b2; }
          else { c = { o: o, a: a, b1: x.b1, b2: x.b2 }; merged.push(c); }
        });
      });
    });
    // 서로 만나는 선끼리 묶어 표 후보 찾기
    var par = merged.map(function (_, i) { return i; });
    function fd(i) { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }
    var H = [], V = [];
    merged.forEach(function (s, i) { (s.o ? V : H).push(i); });
    H.forEach(function (hi) {
      var hs = merged[hi];
      V.forEach(function (vi) {
        var vs = merged[vi];
        if (vs.a >= hs.b1 - tol && vs.a <= hs.b2 + tol && hs.a >= vs.b1 - tol && hs.a <= vs.b2 + tol) par[fd(hi)] = fd(vi);
      });
    });
    var comps = {};
    merged.forEach(function (s, i) { var r = fd(i); (comps[r] = comps[r] || []).push(s); });
    var W = vp.width, Hh = vp.height, tables = [], flags = { irregular: 0, side: 0, nested: 0 };
    Object.keys(comps).forEach(function (k) {
      var L = comps[k], hs = L.filter(function (s) { return !s.o; }), vs = L.filter(function (s) { return s.o; });
      if (hs.length < 2 || vs.length < 1) return;
      p2xRegions(hs, vs, tol).forEach(function (box) {
        var grid = p2xGridBox(hs, vs, box, tol), X = grid.X, Y = grid.Y;
        if (X.length < 2 || Y.length < 2) return;
        var tw = X[X.length - 1] - X[0], th = Y[Y.length - 1] - Y[0];
        if (tw < 20 || th < 8) return;
        var nr = Y.length - 1, nc = X.length - 1;
        if (nr * nc === 1 && tw * th > W * Hh * 0.25) return;
        if (nc < 2 && !(nr === 1 && nc === 1 && tw < 18 && th < 18)) return;
        var lines = L.filter(function (s) {
          if (!s.o) return s.a >= Y[0] - tol && s.a <= Y[nr] + tol && s.b2 >= X[0] - 2 && s.b1 <= X[nc] + 2;
          return s.a >= X[0] - tol && s.a <= X[nc] + tol && s.b2 >= Y[0] - 2 && s.b1 <= Y[nr] + 2;
        });
        tables.push({ L: lines.length ? lines : L, X: X, Y: Y, nr: nr, nc: nc });
      });
    });
    // 다른 표 안에 들어 있는 작은 상자(체크박스 등)는 제외
    tables = tables.filter(function (t) {
      var inside = tables.some(function (o) { return o !== t && o.X[0] <= t.X[0] + 1 && o.X[o.nc] >= t.X[t.nc] - 1 && o.Y[0] <= t.Y[0] + 1 && o.Y[o.nr] >= t.Y[t.nr] - 1 && (o.X[o.nc] - o.X[0]) * (o.Y[o.nr] - o.Y[0]) > (t.X[t.nc] - t.X[0]) * (t.Y[t.nr] - t.Y[0]); });
      if (inside) flags.nested++;
      return !inside;
    });
    function cov(L, o, a, lo, hi) {
      var got = 0; L.forEach(function (s) { if (s.o === o && Math.abs(s.a - a) <= tol) { var ov = Math.min(hi, s.b2) - Math.max(lo, s.b1); if (ov > 0) got += ov; } });
      return Math.min(1, got / Math.max(0.1, hi - lo));
    }
    function edge(o, a, lo, hi) {
      var mid = (lo + hi) / 2, best = null;
      raw.forEach(function (s) { if (s.o === o && Math.abs(s.a - a) <= tol && s.b1 <= mid + 0.5 && s.b2 >= mid - 0.5 && (!best || s.w > best.w)) best = s; });
      if (!best) raw.forEach(function (s) { if (s.o === o && Math.abs(s.a - a) <= tol && Math.min(hi, s.b2) - Math.max(lo, s.b1) > 0 && (!best || s.w > best.w)) best = s; });
      return best ? { style: best.w <= 1.2 ? 'thin' : best.w <= 2.2 ? 'medium' : 'thick', color: p2xHex(best.c) } : { style: 'thin', color: '000000' };
    }
    tables.forEach(function (t) {
      var X = t.X, Y = t.Y, nr = t.nr, nc = t.nc, r, c;
      var vE = [], hE = [];
      for (r = 0; r < nr; r++) { vE[r] = []; for (c = 0; c <= nc; c++) vE[r][c] = cov(t.L, 1, X[c], Y[r], Y[r + 1]) >= 0.6; }
      for (r = 0; r <= nr; r++) { hE[r] = []; for (c = 0; c < nc; c++) hE[r][c] = cov(t.L, 0, Y[r], X[c], X[c + 1]) >= 0.6; }
      // 병합: 사이에 선이 없는 칸끼리 합침
      var p = []; for (r = 0; r < nr * nc; r++) p[r] = r;
      function f2(i) { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; }
      for (r = 0; r < nr; r++) for (c = 0; c < nc; c++) {
        if (c < nc - 1 && !vE[r][c + 1]) p[f2(r * nc + c)] = f2(r * nc + c + 1);
        if (r < nr - 1 && !hE[r + 1][c]) p[f2(r * nc + c)] = f2((r + 1) * nc + c);
      }
      var grp = {};
      for (r = 0; r < nr; r++) for (c = 0; c < nc; c++) { var k = f2(r * nc + c); (grp[k] = grp[k] || []).push([r, c]); }
      var owner = [], cells = [];
      Object.keys(grp).forEach(function (k) {
        var m = grp[k], r1 = 1e9, c1 = 1e9, r2 = -1, c2 = -1;
        m.forEach(function (q) { r1 = Math.min(r1, q[0]); c1 = Math.min(c1, q[1]); r2 = Math.max(r2, q[0]); c2 = Math.max(c2, q[1]); });
        if ((r2 - r1 + 1) * (c2 - c1 + 1) !== m.length) { flags.irregular++; m.forEach(function (q) { cells.push({ r1: q[0], c1: q[1], r2: q[0], c2: q[1], items: [] }); }); }
        else cells.push({ r1: r1, c1: c1, r2: r2, c2: c2, items: [] });
      });
      cells.forEach(function (cl) { for (var rr = cl.r1; rr <= cl.r2; rr++) for (var cc = cl.c1; cc <= cl.c2; cc++) owner[rr * nc + cc] = cl; });
      // 칸별 테두리
      var bd = [];
      for (r = 0; r < nr; r++) for (c = 0; c < nc; c++) {
        bd[r * nc + c] = {
          t: hE[r][c] ? edge(0, Y[r], X[c], X[c + 1]) : null, b: hE[r + 1][c] ? edge(0, Y[r + 1], X[c], X[c + 1]) : null,
          l: vE[r][c] ? edge(1, X[c], Y[r], Y[r + 1]) : null, r: vE[r][c + 1] ? edge(1, X[c + 1], Y[r], Y[r + 1]) : null
        };
      }
      // 채우기: 칸 가운데를 덮는 가장 작은 색 사각형
      cells.forEach(function (cl) {
        var cx = (X[cl.c1] + X[cl.c2 + 1]) / 2, cy = (Y[cl.r1] + Y[cl.r2 + 1]) / 2, best = null, ba = 1e12;
        g.fills.forEach(function (fl) {
          var ar = (fl.x2 - fl.x1) * (fl.y2 - fl.y1);
          if (ar > W * Hh * 0.8) return;
          if (fl.x1 <= cx && fl.x2 >= cx && fl.y1 <= cy && fl.y2 >= cy && ar < ba) { ba = ar; best = fl; }
        });
        if (best) cl.fill = p2xHex(best.c);
      });
      t.owner = owner; t.cells = cells; t.bd = bd;
    });
    // 글자를 표 칸에 배정
    var free = [], rot = 0;
    items.forEach(function (it) {
      if (it.rot) rot++;
      var rx = it.x + Math.min(it.w / 2, it.size * 0.8), ry = it.y - it.size * 0.35, placed = false;
      for (var i = 0; i < tables.length && !placed; i++) {
        var t = tables[i], X = t.X, Y = t.Y;
        if (rx < X[0] - 1 || rx > X[t.nc] + 1 || ry < Y[0] - 1 || ry > Y[t.nr] + 1) continue;
        var c = 0, r = 0; while (c < t.nc - 1 && rx > X[c + 1]) c++; while (r < t.nr - 1 && ry > Y[r + 1]) r++;
        t.owner[r * t.nc + c].items.push(it); placed = true;
      }
      if (!placed) free.push(it);
    });
    tables.forEach(function (t) {
      t.cells.forEach(function (cl) {
        if (!cl.items.length) return;
        var ls = p2xLines(cl.items), txt = ls.map(function (l) { return l.text; }).join('\n'), f = cl.items[0];
        var mn = Math.min.apply(0, cl.items.map(function (x) { return x.x; })), mx = Math.max.apply(0, cl.items.map(function (x) { return x.x + x.w; }));
        var left = t.X[cl.c1], right = t.X[cl.c2 + 1], lg = mn - left, rg = right - mx, al = null;
        if (lg > 3 && rg > 3 && Math.abs(lg - rg) <= Math.max(4, 0.15 * (right - left))) al = 'center';
        else if (rg + 2 < lg) al = 'right';
        cl.text = txt; cl.lines = ls.length;
        cl.font = { b: cl.items.every(function (x) { return x.bold; }), sz: Math.round(Math.max.apply(0, cl.items.map(function (x) { return x.size; })) * 2) / 2, c: p2xHex(f.c), n: f.font };
        cl.al = al;
      });
    });
    // 표 밖 글자: 줄 → 칸 (글자 위치 방식)
    var lines = p2xLines(free).map(function (l) {
      var cells = [], cc = null;
      l.items.forEach(function (it) {
        if (cc && it.x - cc.end < it.size * 1.2) { cc.s += (it.x - cc.end > it.size * 0.2 ? ' ' : '') + it.s; cc.end = it.x + it.w; }
        else { cc = { x: it.x, end: it.x + it.w, s: it.s, it: it }; cells.push(cc); }
      });
      return { y: l.y, top: l.y - l.size, size: l.size, cells: cells };
    });
    var xs = []; lines.forEach(function (l) { if (l.cells.length > 1) l.cells.forEach(function (c) { xs.push(c.x); }); });
    var tcols = []; xs.sort(function (a, b) { return a - b; }).forEach(function (x) { var c = tcols[tcols.length - 1]; if (c && x - c.max < 10) c.max = x; else tcols.push({ min: x, max: x }); });
    lines.forEach(function (l) {
      var used = {};
      l.cells.forEach(function (c) {
        var k = 0, best = 1e9;
        if (l.cells.length > 1) tcols.forEach(function (cc, i) { var d = c.x < cc.min ? cc.min - c.x : c.x > cc.max ? c.x - cc.max : 0; if (d < best) { best = d; k = i; } });
        while (used[k]) k++;
        used[k] = 1; c.col = k;
      });
    });
    var q, nItems = items.length, inT = nItems - free.length;
    var multi = lines.filter(function (l) { return l.cells.length > 1; }).length;
    if (!nItems) q = g.images ? 'OCR_REQUIRED' : 'EMPTY';
    else if (rot > nItems * 0.1 || flags.irregular) q = 'UNSUPPORTED_COMPLEX_LAYOUT';
    else if (tables.length && (inT >= nItems * 0.6 || !multi)) q = 'HIGH_FIDELITY';
    else q = 'PARTIAL_FIDELITY';
    return { tables: tables, lines: lines, q: q, stats: { items: nItems, inTables: inT, tables: tables.length, segs: g.segs.length, fills: g.fills.length, images: g.images, rotated: rot, irregular: flags.irregular, nested: flags.nested } };
  }

  function p2xLines(items) {
    var list = p2xDedupe(items || []);
    if (!list.length) return [];
    var sizes = list.map(function (it) { return it.size || 10; }).sort(function (a, b) { return a - b; });
    var med = sizes[Math.floor(sizes.length / 2)] || 10;
    var tol = Math.max(1.6, Math.min(4.2, med * 0.42));
    var ys = p2xClus(list.map(function (it) { return it.y; }), tol);
    var rows = ys.map(function (y) { return { y: y, items: [] }; });
    list.forEach(function (it) {
      var best = 0, bd = 1e9, i;
      for (i = 0; i < rows.length; i++) { var d = Math.abs(rows[i].y - it.y); if (d < bd) { bd = d; best = i; } }
      if (bd > tol * 1.35) rows.push({ y: it.y, items: [it] });
      else rows[best].items.push(it);
    });
    rows.sort(function (a, b) { return a.y - b.y; });
    return rows.filter(function (row) { return row.items.length; }).map(function (row) {
      var s = row.items.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
      var text = '', end = -1e9, size = 0, y = 0;
      s.forEach(function (it) {
        if (end > -1e8) {
          var gap = it.x - end;
          if (gap > (it.size || med) * 0.2 && !/\s$/.test(text) && !/^\s/.test(it.s)) text += ' ';
        }
        text += it.s; end = Math.max(end, it.x + (it.w || 0)); size = Math.max(size, it.size || 0); y += it.y;
      });
      return { y: y / s.length, end: end, text: text.replace(/\s+$/, ''), size: size || med, items: s };
    });
  }

  // 5) 페이지 모델 → 시트 모델 (여러 페이지를 한 시트에 이어 붙일 수 있음)
  function p2xSheet(name) { return { name: name, cells: {}, merges: [], rowH: {}, colW: {}, maxR: -1, maxC: -1, R: 0 }; }
  function p2xPut(sh, r, c, cell) { sh.cells[r + ':' + c] = cell; if (r > sh.maxR) sh.maxR = r; if (c > sh.maxC) sh.maxC = c; }
  function p2xCell(text, font, extra) {
    var val = p2xValue(text) || { v: '', t: 's' }, cell = { v: val.v, t: val.t, z: val.z || null, d: text, s: { f: font || null } };
    if (extra) for (var k in extra) cell.s[k] = extra[k];
    return cell;
  }
  function p2xLineFont(l) {
    var it = (l.cells && l.cells[0] && l.cells[0].it) || null;
    var size = (it && it.size) || l.size || 11;
    return { b: !!(it && it.bold), sz: Math.round(size * 2) / 2, c: p2xHex((it && it.c) || [0, 0, 0]), n: (it && it.font) || 'Malgun Gothic' };
  }
  function p2xLineText(l) { return (l.cells || []).map(function (c) { return c.s; }).join(' ').replace(/[ \t]+/g, ' ').trim(); }
  function p2xBox(l) {
    var x0 = 1e9, x1 = -1e9;
    (l.cells || []).forEach(function (c) { if (c.x < x0) x0 = c.x; if (c.end > x1) x1 = c.end; });
    if (!(x1 > x0)) { x0 = l.x || 0; x1 = l.end || x0; }
    return { x0: x0, x1: x1, top: l.top != null ? l.top : l.y - (l.size || 10), bot: l.y + (l.size || 10) * 0.35, l: l };
  }
  function p2xAlignOf(x0, x1, left, right) {
    var mid = (x0 + x1) / 2, w = Math.max(1, right - left), tm = (left + right) / 2;
    if (Math.abs(mid - tm) <= w * 0.14) return 'center';
    return mid < tm ? 'left' : 'right';
  }
  function p2xColWidth(pt) {
    var wch = ((pt * 4 / 3) - 5) / 7;
    if (!(wch > 0)) wch = 2;
    if (pt >= 18) wch = Math.max(wch, 3.4);
    return Math.max(1.7, Math.min(55, Math.round(wch * 100) / 100));
  }
  // 표 밖 글자를 제목·옆 블록·본문으로 나누고, 겹치는 표는 한 줄(밴드)에 모은다.
  function p2xPlace(pm) {
    var tables = pm.tables.map(function (t) {
      return { k: 't', t: t, top: t.Y[0], bot: t.Y[t.nr], x0: t.X[0], x1: t.X[t.nc] };
    }).sort(function (a, b) { return a.top - b.top || a.x0 - b.x0; });
    var lines = pm.lines.map(p2xBox), used = {}, side = [];
    tables.forEach(function (t) {
      var left = [], right = [];
      lines.forEach(function (ln, i) {
        if (used[i]) return;
        var sz = ln.l.size || 10;
        if (!(ln.bot > t.top - sz * 0.5 && ln.top < t.bot - 1)) return;
        if (ln.x1 <= t.x0 + 8) left.push(i);
        else if (ln.x0 >= t.x1 - 8) right.push(i);
      });
      function take(idxs) {
        if (!idxs.length) return;
        idxs.forEach(function (i) { used[i] = 1; });
        var ls = idxs.map(function (i) { return lines[i]; }).sort(function (a, b) { return a.top - b.top; });
        side.push({
          k: 'text', withTable: t, lines: ls,
          top: ls[0].top, bot: ls[ls.length - 1].bot,
          x0: Math.min.apply(null, ls.map(function (l) { return l.x0; })),
          x1: Math.max.apply(null, ls.map(function (l) { return l.x1; }))
        });
      }
      take(left); take(right);
    });
    var bands = [];
    tables.forEach(function (t) {
      var buddies = side.filter(function (s) { return s.withTable === t; });
      var band = { k: 'band', top: t.top, bot: t.bot, parts: buddies.concat([t]) };
      buddies.forEach(function (s) { band.top = Math.min(band.top, s.top); band.bot = Math.max(band.bot, s.bot); });
      var merged = false;
      for (var i = 0; i < bands.length; i++) {
        var b = bands[i];
        if (band.top < b.bot - 2 && band.bot > b.top + 2) {
          b.parts = b.parts.concat(band.parts);
          b.top = Math.min(b.top, band.top); b.bot = Math.max(b.bot, band.bot);
          merged = true; break;
        }
      }
      if (!merged) bands.push(band);
    });
    var atoms = bands.slice();
    lines.forEach(function (ln, i) { if (!used[i]) atoms.push({ k: 'free', top: ln.top, bot: ln.bot, x0: ln.x0, x1: ln.x1, line: ln.l }); });
    atoms.sort(function (a, b) { return a.top - b.top || (a.x0 || 0) - (b.x0 || 0); });
    var flow = [];
    atoms.forEach(function (a) {
      if (a.k === 'band') { flow.push(a); return; }
      var below = null;
      tables.forEach(function (t) { if (t.top >= a.bot - 4 && (!below || t.top < below.top)) below = t; });
      flow.push({ k: below && below.top - a.bot < 56 ? 'title' : 'line', top: a.top, bot: a.bot, x0: a.x0, x1: a.x1, line: a.line, below: below });
    });
    return flow;
  }
  function p2xPutTable(sh, row0, c0, t) {
    var r, c;
    for (r = 0; r < t.nr; r++) {
      var ht = Math.max(12, Math.round((t.Y[r + 1] - t.Y[r]) * 4) / 4);
      sh.rowH[row0 + r] = Math.max(sh.rowH[row0 + r] || 0, ht);
      for (c = 0; c < t.nc; c++) {
        var cl = t.owner[r * t.nc + c], e = t.bd[r * t.nc + c], anchor = cl.r1 === r && cl.c1 === c;
        var extra = { bd: { l: e.l, r: e.r, t: e.t, b: e.b }, fill: cl.fill || null, al: { h: cl.al || null, v: 'center', wrap: (cl.lines || 0) > 1 } };
        if (anchor && cl.text != null) p2xPut(sh, row0 + r, c0 + c, p2xCell(cl.text, cl.font, extra));
        else p2xPut(sh, row0 + r, c0 + c, { v: '', t: 's', z: null, d: '', s: extra });
      }
    }
    for (c = 0; c < t.nc; c++) {
      var wch = p2xColWidth(t.X[c + 1] - t.X[c]);
      sh.colW[c0 + c] = Math.max(sh.colW[c0 + c] || 0, wch);
    }
    t.cells.forEach(function (cl) { if (cl.r2 > cl.r1 || cl.c2 > cl.c1) sh.merges.push([row0 + cl.r1, c0 + cl.c1, row0 + cl.r2, c0 + cl.c2]); });
    return t.nr;
  }
  function p2xJudge(pm, sh, flow) {
    var reasons = [], splits = 0, wraps = 0, widest = 0;
    pm.tables.forEach(function (t) { if (t.nc > widest) widest = t.nc; });
    Object.keys(sh.cells).forEach(function (k) {
      var cell = sh.cells[k], text = cell && cell.d || '';
      if (!String(text).trim()) return;
      var p = k.split(':'), r = +p[0], c = +p[1], m = null;
      sh.merges.forEach(function (mg) { if (r >= mg[0] && r <= mg[2] && c >= mg[1] && c <= mg[3]) m = mg; });
      if (m && (m[0] !== r || m[1] !== c)) return;
      var c1 = m ? m[1] : c, c2 = m ? m[3] : c, w = 0, i;
      for (i = c1; i <= c2; i++) w += sh.colW[i] || 8.5;
      var lines = String(text).split('\n'), longest = 0, shorts = 0;
      lines.forEach(function (ln) { var d = p2xDisp(ln.trim()); if (d > longest) longest = d; if (ln.trim().length <= 1) shorts++; });
      if (lines.length >= 4 && shorts >= lines.length * 0.65) splits++;
      else if (longest >= 6 && w < longest * 0.4) splits++;
      else if (longest >= 5 && w + 0.6 < longest) wraps++;
    });
    var narrow = 0;
    Object.keys(sh.colW).forEach(function (c) { if (sh.colW[c] > 0 && sh.colW[c] <= 2.3) narrow++; });
    if (narrow >= 4) reasons.push('좁은 조각 칸 ' + narrow + '개');
    if (splits) reasons.push('글자가 칸 안에서 나뉨');
    else if (wraps) reasons.push('칸보다 긴 글자가 줄바꿈됨');
    if (pm.stats && pm.stats.irregular) reasons.push('병합이 어긋남');
    var titleBare = false;
    (flow || []).forEach(function (f) {
      if (f.k !== 'title' || !pm.tables.length) return;
      var text = p2xLineText(f.line), span = 0, found = false;
      Object.keys(sh.cells).forEach(function (k) {
        if (!sh.cells[k] || sh.cells[k].d !== text) return;
        var p = k.split(':'), m = null;
        sh.merges.forEach(function (mg) { if (mg[0] === +p[0] && mg[1] === +p[1]) m = mg; });
        span = m ? (m[3] - m[1] + 1) : 1; found = true;
      });
      if (!found || span < Math.max(2, widest)) titleBare = true;
    });
    if (titleBare) reasons.push('제목이 표 너비로 합쳐지지 않음');
    var handled = 0;
    (flow || []).forEach(function (f) {
      if ((f.k === 'title' || f.k === 'line') && f.line) handled += (f.line.items || []).length;
      if (f.k === 'band') f.parts.forEach(function (pt) { if (pt.lines) pt.lines.forEach(function (ln) { handled += (ln.l.items || []).length; }); });
    });
    var outside = Math.max(0, ((pm.stats && pm.stats.items) || 0) - ((pm.stats && pm.stats.inTables) || 0) - handled);
    if (pm.tables.length && outside >= 8 && outside > (pm.stats.items || 0) * 0.2) reasons.push('표 밖 글자');
    var q, nItems = (pm.stats && pm.stats.items) || 0;
    if (!nItems) q = pm.stats && pm.stats.images ? 'OCR_REQUIRED' : 'EMPTY';
    else if (pm.stats && pm.stats.rotated > nItems * 0.1) q = 'UNSUPPORTED_COMPLEX_LAYOUT';
    else if (splits || titleBare || narrow >= 4) q = 'LOW_FIDELITY';
    else if (reasons.length) q = 'MEDIUM_FIDELITY';
    else if (pm.fallback) q = 'PARTIAL_FIDELITY';
    else if (pm.tables.length) q = 'HIGH_FIDELITY';
    else q = 'MEDIUM_FIDELITY';
    if (q === 'HIGH_FIDELITY' && (reasons.length || pm.fallback)) q = 'MEDIUM_FIDELITY';
    pm.q = q; pm.reason = reasons.join(', ');
    if (pm.stats) { pm.stats.reason = pm.reason; pm.stats.splits = splits; pm.stats.wraps = wraps; pm.stats.narrow = narrow; pm.stats.titleBare = titleBare ? 1 : 0; }
    return q;
  }
  function p2xAppend(sh, pm) {
    var flow = p2xPlace(pm);
    pm.flow = flow;
    var R = sh.R, lastBot = null, contentL = 1e9, contentR = -1e9;
    pm.tables.forEach(function (t) { if (t.X[0] < contentL) contentL = t.X[0]; if (t.X[t.nc] > contentR) contentR = t.X[t.nc]; });
    if (!(contentR > contentL)) { contentL = 0; contentR = 400; }
    flow.forEach(function (f) {
      if (lastBot != null && f.top - lastBot > 14) R++;
      if (f.k === 'title' || f.k === 'line') {
        var text = p2xLineText(f.line), font = p2xLineFont(f.line);
        var al = p2xAlignOf(f.x0, f.x1, contentL, contentR);
        if (f.k === 'title' || (pm.tables.length && f.line.cells.length <= 3)) {
          p2xPut(sh, R, 0, p2xCell(text, font, { al: { h: f.k === 'title' ? al : al, v: 'center', wrap: f.k !== 'title' } }));
          sh.merges.push([R, 0, R, 0]);
          (sh.spanRows = sh.spanRows || []).push(R);
        } else {
          f.line.cells.forEach(function (c) { p2xPut(sh, R, c.col || 0, p2xCell(c.s, p2xLineFont({ cells: [c], size: f.line.size }))); });
        }
        if (font.sz > 13) sh.rowH[R] = Math.max(sh.rowH[R] || 0, Math.round(font.sz * 1.45));
        R++; lastBot = f.bot; return;
      }
      var parts = f.parts.slice().sort(function (a, b) { return a.x0 - b.x0; });
      var c0 = 0, rows = 1, row0 = R;
      parts.forEach(function (p) {
        if (p.k === 't') { rows = Math.max(rows, p2xPutTable(sh, row0, c0, p.t)); c0 += p.t.nc; }
        else {
          var wide = 4;
          p.lines.forEach(function (ln, i) {
            var text = p2xLineText(ln.l);
            p2xPut(sh, row0 + i, c0, p2xCell(text, p2xLineFont(ln.l), { al: { h: 'left', v: 'center', wrap: true } }));
            wide = Math.max(wide, Math.min(36, p2xDisp(text) + 1.2));
          });
          sh.colW[c0] = Math.max(sh.colW[c0] || 0, Math.round(wide * 100) / 100);
          rows = Math.max(rows, p.lines.length); c0 += 1;
        }
      });
      R = row0 + rows; lastBot = f.bot;
    });
    (sh.spanRows || []).forEach(function (r) {
      for (var i = 0; i < sh.merges.length; i++) {
        var m = sh.merges[i];
        if (m[0] === r && m[2] === r && m[1] === 0 && sh.maxC > m[3]) m[3] = sh.maxC;
      }
    });
    sh.R = R;
    p2xJudge(pm, sh, flow);
  }
  function p2xParas(text, font, align) {
    var sz = Math.max(12, Math.min(96, Math.round(((font && font.sz) || 10.5) * 2)));
    var jc = align ? '<w:jc w:val="' + align + '"/>' : '';
    var lines = String(text == null ? '' : text).split('\n');
    return lines.map(function (line) {
      return '<w:p><w:pPr><w:spacing w:before="0" w:after="40"/>' + jc + '</w:pPr><w:r><w:rPr>' + (font && font.b ? '<w:b/>' : '') + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr><w:t xml:space="preserve">' + p2xEsc(line) + '</w:t></w:r></w:p>';
    }).join('');
  }
  function p2xWBorder(tag, e) {
    if (!e) return '<' + tag + ' w:val="nil"/>';
    var sz = e.style === 'thick' ? '18' : e.style === 'medium' ? '12' : '4';
    return '<' + tag + ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="' + (e.color || '000000') + '"/>';
  }
  function p2xTblXml(t) {
    var cols = [], c, r;
    for (c = 0; c < t.nc; c++) cols.push(Math.max(140, Math.round((t.X[c + 1] - t.X[c]) * 20)));
    var total = cols.reduce(function (s, w) { return s + w; }, 0);
    var rows = '';
    for (r = 0; r < t.nr; r++) {
      var cells = '', col = 0;
      while (col < t.nc) {
        var cl = t.owner[r * t.nc + col];
        if (!cl || cl.c1 !== col) { col++; continue; }
        var span = cl.c2 - cl.c1 + 1, w = 0, k;
        for (k = cl.c1; k <= cl.c2; k++) w += cols[k];
        var vm = '';
        if (cl.r2 > cl.r1) vm = cl.r1 === r ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>';
        var gs = span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : '';
        var bd = t.bd && t.bd[cl.r1 * t.nc + cl.c1] ? t.bd[cl.r1 * t.nc + cl.c1] : {};
        var br = t.bd && t.bd[cl.r2 * t.nc + cl.c2] ? t.bd[cl.r2 * t.nc + cl.c2] : {};
        var borders = '<w:tcBorders>' + p2xWBorder('w:top', cl.r1 === r ? bd.t : null) + p2xWBorder('w:left', bd.l) + p2xWBorder('w:bottom', cl.r2 === r ? br.b : null) + p2xWBorder('w:right', br.r) + '</w:tcBorders>';
        var shd = cl.r1 === r && cl.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + cl.fill + '"/>' : '';
        var body = cl.r1 === r ? p2xParas(cl.text || '', cl.font, cl.al === 'center' ? 'center' : cl.al === 'right' ? 'right' : 'left') : '<w:p/>';
        cells += '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + gs + vm + shd + borders + '<w:vAlign w:val="center"/></w:tcPr>' + body + '</w:tc>';
        col = cl.c2 + 1;
      }
      rows += '<w:tr>' + cells + '</w:tr>';
    }
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + cols.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows + '</w:tbl>';
  }
  function p2xSideXml(parts) {
    var cells = parts.map(function (p) {
      if (p.k === 't') return { w: Math.max(200, Math.round((p.t.X[p.t.nc] - p.t.X[0]) * 20)), inner: p2xTblXml(p.t) };
      var w = Math.max(160, Math.round(Math.max(40, (p.x1 || 0) - (p.x0 || 0)) * 20));
      var inner = p.lines.map(function (ln) { return p2xParas(p2xLineText(ln.l), p2xLineFont(ln.l), 'left'); }).join('') || '<w:p/>';
      return { w: w, inner: inner };
    });
    var total = cells.reduce(function (s, c) { return s + c.w; }, 0);
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr><w:tblGrid>' + cells.map(function (c) { return '<w:gridCol w:w="' + c.w + '"/>'; }).join('') + '</w:tblGrid><w:tr>' + cells.map(function (c) { return '<w:tc><w:tcPr><w:tcW w:w="' + c.w + '" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' + c.inner + '</w:tc>'; }).join('') + '</w:tr></w:tbl>';
  }
  function p2xColumnParas(run) {
    var frags = [];
    run.forEach(function (f) {
      var cells = (f.line.cells || []).slice().sort(function (a, b) { return a.x - b.x; });
      var cur = null;
      cells.forEach(function (c) {
        var size = (c.it && c.it.size) || f.line.size || 11;
        if (cur && c.x - cur.end > Math.max(24, size * 2.5)) { frags.push(cur); cur = null; }
        if (!cur) cur = { x: c.x, end: c.end, top: f.top, text: c.s, font: p2xLineFont(f.line) };
        else {
          var gap = c.x - cur.end;
          cur.text += (gap > size * 0.25 ? ' ' : '') + c.s;
          cur.end = Math.max(cur.end, c.end);
        }
      });
      if (cur) frags.push(cur);
    });
    if (!frags.length) return '';
    var cols = [];
    frags.forEach(function (f) {
      var col = null;
      cols.forEach(function (c) { if (!col && f.x <= c.x1 + 18) col = c; });
      if (!col) { col = { x0: f.x, x1: f.end, items: [] }; cols.push(col); }
      col.items.push(f);
      col.x1 = Math.max(col.x1, f.end);
    });
    cols.sort(function (a, b) { return a.x0 - b.x0; });
    if (cols.length < 2) return run.map(function (f) { return p2xParas(p2xLineText(f.line), p2xLineFont(f.line), ''); }).join('');
    var xml = '';
    cols.forEach(function (col) {
      col.items.sort(function (a, b) { return a.top - b.top; });
      col.items.forEach(function (it) { xml += p2xParas(it.text, it.font, ''); });
    });
    return xml;
  }
  function p2xDocxPieces(pm) {
    var flow = pm.flow || p2xPlace(pm), xml = '', i = 0;
    while (i < flow.length) {
      var f = flow[i];
      if (f.k === 'line') {
        var run = [];
        while (i < flow.length && flow[i].k === 'line') run.push(flow[i++]);
        xml += p2xColumnParas(run);
        continue;
      }
      if (f.k === 'title') { xml += p2xParas(p2xLineText(f.line), p2xLineFont(f.line), 'center'); i++; continue; }
      if (f.k === 'band') {
        var parts = f.parts.slice().sort(function (a, b) { return a.x0 - b.x0; });
        xml += (parts.length === 1 && parts[0].k === 't') ? p2xTblXml(parts[0].t) : p2xSideXml(parts);
        i++; continue;
      }
      i++;
    }
    return xml || '<w:p/>';
  }

  // 6) XLSX 작성기 (JSZip) — 병합·테두리·채우기·글꼴·표시 형식·열 너비·행 높이
  function p2xEsc(s) { return String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function p2xCsvCell(s) {
    s = String(s == null ? '' : s).normalize('NFC').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function p2xCsv(sh) {
    var lines = [], r, c, row, cell, s;
    var maxR = sh && sh.maxR >= 0 ? sh.maxR : -1, maxC = sh && sh.maxC >= 0 ? sh.maxC : -1;
    for (r = 0; r <= maxR; r++) {
      row = [];
      for (c = 0; c <= maxC; c++) {
        cell = sh.cells[r + ':' + c];
        s = cell ? (cell.d != null && String(cell.d) !== '' ? cell.d : cell.v) : '';
        row.push(p2xCsvCell(s));
      }
      lines.push(row.join(','));
    }
    return '\uFEFF' + lines.join('\r\n');
  }
  function p2xCol(c) { var s = ''; c++; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
  function p2xXlsx(sheets, meta) {
    return ZIP().then(function (Z) {
      var z = new Z(), NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
      var fonts = ['<font><sz val="11"/><color rgb="FF000000"/><name val="Malgun Gothic"/><family val="2"/></font>'], fontK = {};
      var fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], fillK = {};
      var bords = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], bordK = {};
      var fmts = [], fmtK = {}, BUILTIN = { '0': 1, '0.00': 2, '#,##0': 3, '#,##0.00': 4, '0%': 9, '0.00%': 10 };
      var xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], xfK = {};
      var sst = [], sstK = {};
      function idx(list, map, key, xml) { if (!(key in map)) { map[key] = list.length; list.push(xml); } return map[key]; }
      function fontId(f) {
        if (!f) return 0;
        var k = [f.b ? 1 : 0, f.sz || 11, f.c || '000000', f.n || 'Malgun Gothic'].join('|');
        return idx(fonts, fontK, k, '<font>' + (f.b ? '<b/>' : '') + '<sz val="' + (f.sz || 11) + '"/><color rgb="FF' + (f.c || '000000') + '"/><name val="' + p2xEsc(f.n || 'Malgun Gothic') + '"/><family val="2"/></font>');
      }
      function fillId(c) { return c ? idx(fills, fillK, c, '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>') : 0; }
      function side(tag, e) { return e ? '<' + tag + ' style="' + e.style + '"><color rgb="FF' + e.color + '"/></' + tag + '>' : '<' + tag + '/>'; }
      function bordId(b) {
        if (!b || !(b.l || b.r || b.t || b.b)) return 0;
        var k = JSON.stringify([b.l, b.r, b.t, b.b]);
        return idx(bords, bordK, k, '<border>' + side('left', b.l) + side('right', b.r) + side('top', b.t) + side('bottom', b.b) + '<diagonal/></border>');
      }
      function fmtId(zf) {
        if (!zf) return 0; if (BUILTIN[zf]) return BUILTIN[zf];
        if (!(zf in fmtK)) { fmtK[zf] = 164 + fmts.length; fmts.push('<numFmt numFmtId="' + fmtK[zf] + '" formatCode="' + p2xEsc(zf) + '"/>'); }
        return fmtK[zf];
      }
      function xfId(cell) {
        var s = cell.s || {}, f = fontId(s.f), fl = fillId(s.fill), b = bordId(s.bd), n = fmtId(cell.z), al = s.al || {};
        var alx = (al.h || al.v || al.wrap) ? '<alignment' + (al.h ? ' horizontal="' + al.h + '"' : '') + (al.v ? ' vertical="' + al.v + '"' : '') + (al.wrap ? ' wrapText="1"' : '') + '/>' : '';
        if (!f && !fl && !b && !n && !alx) return 0;
        var k = [f, fl, b, n, alx].join('|');
        return idx(xfs, xfK, k, '<xf numFmtId="' + n + '" fontId="' + f + '" fillId="' + fl + '" borderId="' + b + '" xfId="0"' + (n ? ' applyNumberFormat="1"' : '') + (f ? ' applyFont="1"' : '') + (fl ? ' applyFill="1"' : '') + (b ? ' applyBorder="1"' : '') + (alx ? ' applyAlignment="1">' + alx + '</xf>' : '/>'));
      }
      sheets.forEach(function (sh, si) {
        var rows = {}, x = '';
        Object.keys(sh.cells).forEach(function (k) { var p = k.split(':'), r = +p[0], c = +p[1]; (rows[r] = rows[r] || []).push([c, sh.cells[k]]); });
        var rkeys = Object.keys(sh.rowH).concat(Object.keys(rows)).map(Number).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
        rkeys.forEach(function (r) {
          var cs = (rows[r] || []).sort(function (a, b) { return a[0] - b[0]; });
          x += '<row r="' + (r + 1) + '"' + (sh.rowH[r] ? ' ht="' + sh.rowH[r] + '" customHeight="1"' : '') + '>';
          cs.forEach(function (e) {
            var c = e[0], cell = e[1], ref = p2xCol(c) + (r + 1), s = xfId(cell), sa = s ? ' s="' + s + '"' : '';
            if (cell.t === 'n' && typeof cell.v === 'number' && isFinite(cell.v)) x += '<c r="' + ref + '"' + sa + '><v>' + cell.v + '</v></c>';
            else if (cell.v !== '' && cell.v != null) { var sv = String(cell.v); if (!(sv in sstK)) { sstK[sv] = sst.length; sst.push(sv); } x += '<c r="' + ref + '"' + sa + ' t="s"><v>' + sstK[sv] + '</v></c>'; }
            else if (s) x += '<c r="' + ref + '"' + sa + '/>';
          });
          x += '</row>';
        });
        var cols = Object.keys(sh.colW).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + sh.colW[c] + '" customWidth="1"/>'; }).join('');
        var dim = sh.maxR >= 0 ? 'A1:' + p2xCol(Math.max(0, sh.maxC)) + (sh.maxR + 1) : 'A1';
        var mg = sh.merges.length ? '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(function (m) { return '<mergeCell ref="' + p2xCol(m[1]) + (m[0] + 1) + ':' + p2xCol(m[3]) + (m[2] + 1) + '"/>'; }).join('') + '</mergeCells>' : '';
        z.file('xl/worksheets/sheet' + (si + 1) + '.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="' + NS + '" xmlns:r="' + RNS + '"><dimension ref="' + dim + '"/><sheetViews><sheetView workbookViewId="0"' + (si ? '' : ' tabSelected="1"') + '/></sheetViews><sheetFormatPr defaultRowHeight="16.5"/>' + (cols ? '<cols>' + cols + '</cols>' : '') + '<sheetData>' + x + '</sheetData>' + mg + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>');
      });
      var names = {}, sx = sheets.map(function (sh, i) {
        var n = String(sh.name).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || ('Sheet' + (i + 1)), b = n, k = 2;
        while (names[n.toLowerCase()]) n = b.slice(0, 28) + '(' + (k++) + ')';
        names[n.toLowerCase()] = 1;
        return '<sheet name="' + p2xEsc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
      }).join('');
      var n = sheets.length;
      z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>');
      z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + RNS + '/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="' + RNS + '/extended-properties" Target="docProps/app.xml"/></Relationships>');
      z.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="' + NS + '" xmlns:r="' + RNS + '"><bookViews><workbookView/></bookViews><sheets>' + sx + '</sheets></workbook>');
      z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + RNS + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (n + 1) + '" Type="' + RNS + '/styles" Target="styles.xml"/><Relationship Id="rId' + (n + 2) + '" Type="' + RNS + '/sharedStrings" Target="sharedStrings.xml"/></Relationships>');
      z.file('xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="' + NS + '" count="' + sst.length + '" uniqueCount="' + sst.length + '">' + sst.map(function (s) { return '<si><t xml:space="preserve">' + p2xEsc(s) + '</t></si>'; }).join('') + '</sst>');
      z.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="' + NS + '">' + (fmts.length ? '<numFmts count="' + fmts.length + '">' + fmts.join('') + '</numFmts>' : '') + '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="' + bords.length + '">' + bords.join('') + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
      var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
      z.file('docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>도구박스 dogubox.kr</dc:creator><dc:description>' + p2xEsc(meta || '') + '</dc:description><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created></cp:coreProperties>');
      z.file('docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>dogubox pdf2excel v2</Application></Properties>');
      return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    });
  }

  // 7) 미리보기 (첫 시트, 병합·테두리·색 반영)
  function p2xPreview(sh) {
    var maxR = Math.min(sh.maxR, 149), maxC = Math.min(sh.maxC, 29), skip = {}, span = {};
    sh.merges.forEach(function (m) {
      span[m[0] + ':' + m[1]] = [m[2] - m[0] + 1, m[3] - m[1] + 1];
      for (var r = m[0]; r <= m[2]; r++) for (var c = m[1]; c <= m[3]; c++) if (r !== m[0] || c !== m[1]) skip[r + ':' + c] = 1;
    });
    function b(e) { return e ? (e.style === 'thick' ? '3px' : e.style === 'medium' ? '2px' : '1px') + ' solid #' + e.color : '1px solid #eceef1'; }
    var widths = [], total = 0, c;
    for (c = 0; c <= maxC; c++) { var px = Math.max(28, Math.round((sh.colW[c] || 8.5) * 8)); widths.push(px); total += px; }
    var html = '<table class="yp-x2" style="table-layout:fixed;width:' + total + 'px"><colgroup>' + widths.map(function (px) { return '<col style="width:' + px + 'px">'; }).join('') + '</colgroup>';
    for (var r = 0; r <= maxR; r++) {
      var rh = sh.rowH[r] ? ' style="height:' + Math.round(sh.rowH[r] * 1.33) + 'px"' : '';
      html += '<tr' + rh + '>';
      for (c = 0; c <= maxC; c++) {
        var k = r + ':' + c; if (skip[k]) continue;
        var cell = sh.cells[k], s = cell && cell.s || {}, st = '', sp = span[k];
        if (s.bd) st += 'border-top:' + b(s.bd.t) + ';border-bottom:' + b(s.bd.b) + ';border-left:' + b(s.bd.l) + ';border-right:' + b(s.bd.r) + ';';
        if (s.fill) st += 'background:#' + s.fill + ';';
        if (s.f) st += (s.f.b ? 'font-weight:700;' : '') + (s.f.c && s.f.c !== '000000' ? 'color:#' + s.f.c + ';' : '');
        if (s.al && s.al.h) st += 'text-align:' + s.al.h + ';'; else if (cell && cell.t === 'n') st += 'text-align:right;';
        html += '<td' + (sp ? ' rowspan="' + sp[0] + '" colspan="' + sp[1] + '"' : '') + (st ? ' style="' + st + '"' : '') + '>' + (cell ? p2xEsc(cell.d || '') : '') + '</td>';
      }
      html += '</tr>';
    }
    return html + '</table>' + (sh.maxR > maxR || sh.maxC > maxC ? '<p style="font-size:12px;color:#5d6570">미리보기는 앞부분만 보여 줍니다.</p>' : '');
  }

  T.pdf2excel = function () {
    singlePdf({
      needLib: false,
      ready: function (cur, body, U) {
        var one = h('input', { type: 'checkbox' });
        var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['엑셀(XLSX)로 변환']);
        body.appendChild(h('label', { style: 'display:flex;gap:6px;align-items:center;font-size:14px' }, [one, '모든 페이지를 한 시트에 이어 붙이기 (기본: 페이지마다 시트 1개)']));
        body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0', text: 'PDF의 표 선을 읽어 칸·병합·테두리·배경색·굵은 글씨·열 너비를 엑셀로 옮기고, 숫자·금액·퍼센트·날짜는 계산 가능한 값으로 바꿉니다. 선이 없는 표는 글자 위치로 칸을 나눕니다. 변환 품질을 페이지마다 알려 드리니 결과를 확인한 뒤 쓰세요.' }));
        body.appendChild(h('div', { class: 'yp-row' }, [btn]));
        var prev = h('div', { style: 'overflow:auto;max-height:460px;margin-top:12px' }); body.appendChild(prev);
        function run() {
          btn.disabled = true; U.done(''); U.say('표를 분석하는 중…'); U.prog(0); prev.innerHTML = '';
          var pages = [], i = 0;
          function next() {
            if (i >= cur.n) return Promise.resolve();
            var no = ++i;
            return cur.js.getPage(no).then(function (pg) {
              return p2xPage(pg).catch(function () {
                // 분석 실패 시: 기존 글자 위치 방식으로 대신 변환
                return pdfLines(pg).then(function (pl) {
                  var items = []; pl.lines.forEach(function (l) { l.items.forEach(function (it) { items.push({ s: it.s, x: it.x, y: it.y, w: it.w, size: it.size, bold: it.bold, c: [0, 0, 0], font: 'Malgun Gothic', rot: false }); }); });
                  var pm = p2xLayout(items, { segs: [], fills: [], marks: [], images: 0 }, { width: pl.w, height: pl.h }); pm.q = items.length ? 'PARTIAL_FIDELITY' : 'EMPTY'; pm.fallback = 1; return pm;
                });
              });
            }).then(function (pm) { pages.push(pm); U.prog(no / cur.n); return tick().then(next); });
          }
          next().then(function () {
            var sheets = [];
            if (one.checked) { var sh = p2xSheet('전체'); pages.forEach(function (pm, k) { if (k) sh.R++; p2xAppend(sh, pm); }); sheets.push(sh); }
            else pages.forEach(function (pm, k) { var s2 = p2xSheet((k + 1) + '쪽'); p2xAppend(s2, pm); sheets.push(s2); });
            var cnt = {}, worst = -1;
            pages.forEach(function (pm) { cnt[pm.q] = (cnt[pm.q] || 0) + 1; var r = P2X_Q.indexOf(pm.q); if (r > worst) worst = r; });
            var overall = worst < 0 ? 'EMPTY' : P2X_Q[worst];
            var meta = 'dogubox pdf2excel v2; overall=' + overall + '; ' + pages.map(function (pm, k) { return 'p' + (k + 1) + '=' + pm.q; }).join('; ');
            window.__yhP2X = { quality: overall, pages: pages.map(function (pm) { return { q: pm.q, reason: pm.reason || '', label: P2X_QN[pm.q] || pm.q, stats: pm.stats, fallback: !!pm.fallback }; }) };
            return p2xXlsx(sheets, meta).then(function (bytes) {
              var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name = cur.name + '.xlsx';
              save(blob, name); U.prog(null); U.say(''); btn.disabled = false;
              var grouped = {};
              pages.forEach(function (pm) {
                var label = P2X_QN[pm.q] || pm.q;
                var g = grouped[label] || (grouped[label] = { n: 0, why: {} });
                g.n++; if (pm.reason) g.why[pm.reason] = 1;
              });
              var qs = Object.keys(grouped).map(function (k) {
                var why = Object.keys(grouped[k].why);
                return k + ' ' + grouped[k].n + '쪽' + (why.length ? ' — ' + why.join('; ') : '');
              }).join(' · ');
              var note = cnt.OCR_REQUIRED ? ' 스캔한 이미지 페이지는 글자를 뽑을 수 없습니다(글자 인식 기능 없음).' : '';
              if (cnt.UNSUPPORTED_COMPLEX_LAYOUT) note += ' 복잡한 배치로 판정된 페이지는 칸이 어긋날 수 있으니 꼭 확인하세요.';
              if (cnt.LOW_FIDELITY) note += ' "낮음"은 칸이 쪼개졌거나 제목·병합이 맞지 않습니다.';
              if (cnt.MEDIUM_FIDELITY || cnt.PARTIAL_FIDELITY) note += ' "보통"은 표는 옮겼지만 글자 위치나 너비를 확인해야 합니다.';
              var any = sheets.some(function (s) { return s.maxR >= 0; });
              U.done(any ? '<b>완료!</b> 엑셀 파일을 저장했습니다 (' + sheets.length + '개 시트, ' + fmt(blob.size) + '). 변환 품질: ' + qs + '.' + note + ' ' : '<b>글자를 찾지 못했습니다.</b> 스캔한 이미지 PDF는 표를 뽑을 수 없습니다. ');
              U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(blob, name); } }, ['다시 저장']));
              if (any) prev.innerHTML = '<b style="font-size:14px">미리보기 (첫 시트)</b>' + p2xPreview(sheets[0]);
            });
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };
  if (typeof window !== 'undefined') window.__dgbP2x = { layout: p2xLayout, append: p2xAppend, sheet: p2xSheet, preview: p2xPreview, xlsx: p2xXlsx, csv: p2xCsv, dedupe: p2xDedupe, lines: p2xLines, judge: p2xJudge, place: p2xPlace, docx: p2xDocxPieces, page: p2xPage, labels: P2X_QN, order: P2X_Q };
  var css3 = '#yh-pdf .yp-x2{border-collapse:collapse;font-size:13px;margin-top:6px;table-layout:fixed}#yh-pdf .yp-x2 td{padding:3px 7px;white-space:pre-wrap;vertical-align:middle;word-break:break-all}';
  document.head.appendChild(h('style', { text: css3 }));

  // ---------- 워드 → PDF ----------
  T.word2pdf = function () {
    singleFile({
      accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', title: '워드 파일(.docx)을 여기로 끌어오거나 눌러서 선택하세요',
      sub: '파일은 이 기기에서만 처리됩니다. 옛날 .doc 파일은 워드에서 .docx로 다시 저장해 주세요.', bad: '.docx 파일만 변환할 수 있습니다.',
      filter: function (f) { return /\.docx$/i.test(f.name); },
      ready: function (cur, body, U) {
        var box = previewBox(), inner = h('div'); box.appendChild(inner);
        var btn = h('button', { class: 'yp-btn pri', type: 'button', disabled: true, onclick: run }, ['그림 PDF로 저장']);
        var pbtn = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: function () { printEls(Array.prototype.slice.call(inner.querySelectorAll('section.docx')), cur.name); } }, ['인쇄로 PDF 저장 (글자 선택 가능)']);
        body.appendChild(h('div', { class: 'yp-row', style: 'margin-top:0' }, [btn, pbtn]));
        body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:8px 0 0', text: '"그림 PDF로 저장"은 페이지를 2배 해상도 그림으로 넣은 PDF입니다. 글자를 선택할 수 없습니다. 글자 선택이 필요하면 "인쇄로 PDF 저장"에서 대상을 "PDF로 저장"으로 고르세요.' }));
        body.appendChild(box);
        U.say('문서를 그리는 중…');
        return DOCXP().then(function (D) {
          return D.renderAsync(new Blob([cur.buf]), inner, null, { className: 'docx', inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: false, experimental: true, useBase64URL: true });
        }).then(function () {
          var secs = inner.querySelectorAll('section.docx'); btn.disabled = pbtn.disabled = !secs.length;
          secs.forEach(function (s) { s.style.margin = '0 auto 16px'; s.style.boxShadow = '0 1px 4px rgba(0,0,0,.2)'; });
          U.say('미리보기를 확인한 뒤 저장하세요. (' + secs.length + '개 구역)');
        }).catch(function () { throw new Error('워드 파일을 읽지 못했습니다. 암호가 걸렸거나 손상된 파일인지 확인하세요.'); });
        function run() {
          btn.disabled = true; U.done(''); U.say('PDF로 만드는 중… 페이지가 많으면 시간이 걸립니다.'); U.prog(0);
          var secs = Array.prototype.slice.call(inner.querySelectorAll('section.docx'));
          secs.forEach(function (s) { s.style.boxShadow = 'none'; });
          var first = secs[0], ratio = first ? first.offsetHeight / first.offsetWidth : 1.414;
          var land = first && first.offsetWidth > first.offsetHeight * 1.05 && ratio < 1;
          domToPdf(secs, U, land ? { pageW: 841.89, pageH: 595.28 } : {}).then(function (bytes) {
            secs.forEach(function (s) { s.style.boxShadow = '0 1px 4px rgba(0,0,0,.2)'; });
            var name = cur.name + '.pdf'; save(bytes, name); U.prog(null); U.say(''); btn.disabled = false;
            U.done('<b>완료!</b> 그림 PDF를 저장했습니다 (글자 선택 불가, 2배 해상도, ' + fmt(bytes.length) + '). 모양이 원본과 조금 다를 수 있으니 확인해 주세요. ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
          }).catch(function (e) { btn.disabled = false; U.fail(e); });
        }
      }
    });
  };

  // ---------- 엑셀 → PDF ----------
  T.excel2pdf = function () {
    singleFile({
      accept: '.xlsx,.xls,.csv,.ods', title: '엑셀 파일(.xlsx, .xls, .csv)을 여기로 끌어오거나 눌러서 선택하세요', sub: '파일은 이 기기에서만 처리되고 어디에도 올라가지 않습니다.', bad: '엑셀 파일만 변환할 수 있습니다.',
      filter: function (f) { return /\.(xlsx|xlsm|xls|csv|ods)$/i.test(f.name); },
      ready: function (cur, body, U) {
        return XL().then(function (X) {
          var u8 = new Uint8Array(cur.buf), csv = /\.csv$/i.test(cur.file.name);
          var bom = (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) || (u8[0] === 0xFF && u8[1] === 0xFE) || (u8[0] === 0xFE && u8[1] === 0xFF);
          var wb;
          if (csv && !bom) {   // BOM 없는 CSV: UTF-8로 읽고, UTF-8이 아니면 한국어 윈도우 기본(CP949/EUC-KR)으로 읽기
            var txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { txt = new TextDecoder('euc-kr').decode(u8); }
            wb = X.read(txt, { type: 'string', cellDates: true });
          } else wb = X.read(u8, { type: 'array', cellDates: true });
          // 숨긴 행·열 정보는 cellStyles 옵션으로 읽어야 나오므로 따로 한 번 더 읽음 (실패하면 숨김 처리 없이 진행)
          var sty = null; if (!csv) try { sty = X.read(u8, { type: 'array', cellStyles: true }); } catch (e) { sty = null; }
          var shh = (wb.Workbook && wb.Workbook.Sheets) || [];
          var picks = h('div', { class: 'yp-radio', style: 'flex-direction:row;flex-wrap:wrap;gap:14px' });
          wb.SheetNames.forEach(function (n, i) { var hid = !!(shh[i] && shh[i].Hidden); picks.appendChild(h('label', null, [h('input', { type: 'checkbox', value: n, checked: !hid, onchange: draw }), n + (hid ? ' (숨긴 시트)' : '')])); });
          // 엑셀 인쇄처럼 숨긴 행·열을 뺀 시트 (병합 칸은 보이는 범위로 줄임)
          function visible(n) {
            var ws = wb.Sheets[n], st = sty && sty.Sheets[n], rows = (st && st['!rows']) || [], cols = (st && st['!cols']) || [];
            function hr(r) { return !!(rows[r] && rows[r].hidden); } function hc(c) { return !!(cols[c] && cols[c].hidden); }
            if (!ws || !ws['!ref'] || (!rows.some(function (x) { return x && x.hidden; }) && !cols.some(function (x) { return x && x.hidden; }))) return ws;
            var R = X.utils.decode_range(ws['!ref']), rm = {}, cm = {}, nr = 0, nc = 0, r, c;
            for (r = R.s.r; r <= R.e.r; r++) if (!hr(r)) rm[r] = R.s.r + nr++;
            for (c = R.s.c; c <= R.e.c; c++) if (!hc(c)) cm[c] = R.s.c + nc++;
            var o = {};
            if (!nr || !nc) { o['!ref'] = 'A1'; return o; }
            Object.keys(ws).forEach(function (k) { if (k.charAt(0) === '!') return; var a = X.utils.decode_cell(k); if (rm[a.r] != null && cm[a.c] != null) o[X.utils.encode_cell({ r: rm[a.r], c: cm[a.c] })] = ws[k]; });
            var ms = [];
            (ws['!merges'] || []).forEach(function (m) {
              var r1 = null, r2 = null, c1 = null, c2 = null;
              for (r = m.s.r; r <= m.e.r; r++) if (rm[r] != null) { if (r1 == null) r1 = rm[r]; r2 = rm[r]; }
              for (c = m.s.c; c <= m.e.c; c++) if (cm[c] != null) { if (c1 == null) c1 = cm[c]; c2 = cm[c]; }
              if (r1 == null || c1 == null) return;
              var a0 = X.utils.encode_cell(m.s), a1 = X.utils.encode_cell({ r: r1, c: c1 });
              if (ws[a0] && !o[a1]) o[a1] = ws[a0];   // 병합 칸의 첫 행·열이 숨겨져도 값은 보이는 칸에 표시
              if (r2 > r1 || c2 > c1) ms.push({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } });
            });
            o['!ref'] = X.utils.encode_range({ s: R.s, e: { r: R.s.r + nr - 1, c: R.s.c + nc - 1 } });
            if (ms.length) o['!merges'] = ms;
            return o;
          }
          var ori = h('select', { onchange: draw }, [h('option', { value: 'auto' }, ['자동']), h('option', { value: 'p' }, ['세로']), h('option', { value: 'l' }, ['가로'])]);
          var fs = h('select', { onchange: draw }, [9, 10, 11, 12].map(function (s) { return h('option', { value: s, selected: s === 10 }, [s + 'pt']); }));
          var grid = h('input', { type: 'checkbox', checked: true, onchange: draw });
          var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['그림 PDF로 저장']);
          var pbtn = h('button', { class: 'yp-btn', type: 'button', onclick: function () { printEls(Array.prototype.slice.call(box.querySelectorAll('.yp-sheet')), cur.name); } }, ['인쇄로 PDF 저장 (글자 선택 가능)']);
          body.appendChild(h('div', null, [h('b', { style: 'font-size:14px', text: '넣을 시트' }), picks]));
          body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '용지 방향' }), ori]), h('div', null, [h('label', { text: '글자 크기' }), fs]),
            h('div', null, [h('label', { text: '옵션' }), h('label', { style: 'font-weight:400;color:#1f2328;display:flex;gap:6px;align-items:center' }, [grid, '칸 테두리 표시'])])]));
          body.appendChild(h('div', { class: 'yp-row' }, [btn, pbtn]));
          var box = previewBox(); body.appendChild(box);
          function draw() {
            box.innerHTML = '';
            var names = Array.prototype.filter.call(picks.querySelectorAll('input'), function (i) { return i.checked; }).map(function (i) { return i.value; });
            names.forEach(function (n) {
              var html = X.utils.sheet_to_html(visible(n), { header: '', footer: '' });
              var d = h('div', { class: 'yp-sheet', style: 'background:#fff;padding:28px;margin:0 auto 16px;width:max-content;min-width:520px;max-width:none;box-shadow:0 1px 4px rgba(0,0,0,.2);font-size:' + fs.value + 'pt' }, [h('div', { style: 'font-weight:700;margin-bottom:8px;font-size:1.1em', text: n })]);
              var w = h('div', { html: html }); var t = w.querySelector('table'); if (t) { t.className = 'yp-xl' + (grid.checked ? ' grid' : ''); d.appendChild(t); }
              box.appendChild(d);
            });
            btn.disabled = pbtn.disabled = !names.length;
            U.say(names.length + '개 시트');
          }
          draw();
          function run() {
            var els = Array.prototype.slice.call(box.querySelectorAll('.yp-sheet')); if (!els.length) return;
            btn.disabled = true; U.done(''); U.say('PDF로 만드는 중…'); U.prog(0);
            var wide = els.some(function (e) { return e.offsetWidth > e.offsetHeight && e.offsetWidth > 700; });
            var land = ori.value === 'l' || (ori.value === 'auto' && wide);
            els.forEach(function (e) { e.style.boxShadow = 'none'; });
            domToPdf(els, U, land ? { pageW: 841.89, pageH: 595.28 } : {}).then(function (bytes) {
              els.forEach(function (e) { e.style.boxShadow = '0 1px 4px rgba(0,0,0,.2)'; });
              var name = cur.name + '.pdf'; save(bytes, name); U.prog(null); U.say(''); btn.disabled = false;
              U.done('<b>완료!</b> 그림 PDF를 저장했습니다 (글자 선택 불가, 2배 해상도, ' + fmt(bytes.length) + '). 글자를 고르려면 인쇄로 PDF 저장을 쓰세요. ');
              U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
            }).catch(function (e) { btn.disabled = false; U.fail(e); });
          }
        }).catch(function (e) { throw e && e.message && /password|encrypt/i.test(e.message) ? new Error('암호가 걸린 엑셀 파일은 열 수 없습니다.') : new Error('엑셀 파일을 읽지 못했습니다. (' + ((e && e.message) || '') + ')'); });
      }
    });
  };

  // ---------- 한글(HWP·HWPX) → PDF·워드·텍스트 ----------
  T.hwp = function () {
    singleFile({
      accept: '.hwp,.hwpx', title: '한글 파일(.hwp, .hwpx)을 여기로 끌어오거나 눌러서 선택하세요', sub: '한글 프로그램 없이 PDF(그림 저장)·워드·TXT·인쇄로 변환합니다. 파일은 이 기기에서만 처리됩니다.', bad: '.hwp 또는 .hwpx 파일만 변환할 수 있습니다.',
      filter: function (f) { return /\.hwpx?$/i.test(f.name); },
      ready: function (cur, body, U) {
        var box = previewBox(), pagesEls = [], texts = [];
        var bPdf = h('button', { class: 'yp-btn pri', type: 'button', disabled: true, onclick: toPdf }, ['그림 PDF로 저장']);
        var bDoc = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: toDocx }, ['워드(DOCX)로 저장']);
        var bTxt = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: function () { save(new Blob(['\ufeff' + texts.join('\n\n')], { type: 'text/plain;charset=utf-8' }), cur.name + '.txt'); } }, ['텍스트(TXT)로 저장']);
        var bPrn = h('button', { class: 'yp-btn', type: 'button', disabled: true, onclick: function () { printEls(pagesEls, cur.name); } }, ['인쇄로 PDF 저장 (글자 선택 가능)']);
        body.appendChild(h('div', { class: 'yp-row', style: 'margin-top:0' }, [bPdf, bDoc, bTxt, bPrn]));
        body.appendChild(box);
        var isX = /\.hwpx$/i.test(cur.file.name) || (new Uint8Array(cur.buf.slice(0, 2))[0] === 0x50);
        U.say('문서를 여는 중…');
        var p = isX ? openHwpx() : openHwp();
        return p.then(function () {
          bPdf.disabled = bDoc.disabled = bTxt.disabled = bPrn.disabled = !pagesEls.length;
          U.say(pagesEls.length + '쪽을 불러왔습니다. 모양이 원본과 조금 다를 수 있으니 미리보기를 확인하세요.', 'ok');
        });
        function openHwp() {
          return HWP().then(function (Hj) {
            var holder = h('div', { style: 'position:relative;height:640px;border-radius:10px;overflow:hidden' }); box.style.padding = '0'; box.style.maxHeight = 'none'; box.appendChild(holder);
            var vw = null;
            try { vw = new Hj.Viewer(holder, new Uint8Array(cur.buf), { type: 'array' }); }
            catch (e) { throw new Error(/encrypt|password|distribut/i.test(e && e.message || '') ? '암호가 걸렸거나 배포용으로 잠긴 한글 문서는 열 수 없습니다.' : '한글 파일을 읽지 못했습니다. 한글 2002 이전 형식이거나 손상된 파일일 수 있습니다. (' + ((e && e.message) || '') + ')'); }
            var scroller = holder.firstChild && holder.firstChild.lastElementChild;
            if (scroller) Array.prototype.slice.call(scroller.children).forEach(fitPage);
            pagesEls = scroller ? Array.prototype.filter.call(scroller.children, function (d) { return d.offsetWidth > 200 && d.offsetHeight > 200; }) : [];
            syncCounter(vw);
            texts = pagesEls.map(function (p) { return (p.innerText || '').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); });
            if (!pagesEls.length) throw new Error('문서 내용을 찾지 못했습니다.');
          });
        }
        // 이슈 #62: 쪽을 나눈 뒤 뷰어 위쪽 쪽 표시(현재/전체)가 처음 쪽수로 남던 것 → 나눈 쪽 기준으로 다시 맞춤
        function syncCounter(vw) {
          try {
            pagesEls.forEach(function (pg, i) {
              pg.setAttribute('data-page-number', String(i));
              var ob = null;
              Array.prototype.forEach.call(pg.children, function (k) { if (k.classList && k.classList.contains('hwpjs-observer')) ob = k; });
              if (!ob) {
                ob = document.createElement('div'); ob.className = 'hwpjs-observer';
                ob.style.cssText = 'height:2px;position:absolute;width:100%;top:50%;left:0';
                pg.appendChild(ob); if (vw && vw.observer) vw.observer.observe(ob);
              }
              ob.setAttribute('data-page-number', String(i));
            });
            var tot = vw && vw.pageNumber && vw.pageNumber.nextSibling;
            if (tot) tot.textContent = tot.textContent.replace(/\d+/, String(pagesEls.length));
          } catch (e) { /* 표시만 맞추는 것이라 실패해도 변환은 계속 */ }
        }
        // hwp.js는 구역 하나를 한 쪽 높이에 모두 그려서 넘친 내용이 PDF에서 잘림 →
        // 넘친 문단은 같은 모양의 다음 쪽으로 옮기고, 한 문단이 한 쪽보다 크면 쪽을 늘린 뒤 PDF 저장 때 쪽 크기로 나눔
        function fitPage(pg) {
          if (!(pg.offsetWidth > 200 && pg.offsetHeight > 200)) return;
          var cur = pg, n = 0;
          function blank(k) { return !(k.innerText || '').trim() && !k.querySelector('img,svg,canvas,table,hr'); }
          while (cur.scrollHeight > cur.clientHeight + 1 && n++ < 500) {
            var lim = cur.clientHeight - (parseFloat(getComputedStyle(cur).paddingBottom) || 0);
            var kids = Array.prototype.filter.call(cur.children, function (k) { return getComputedStyle(k).position !== 'absolute'; });
            var cut = 0, j;
            for (j = 1; j < kids.length; j++) if (kids[j].offsetTop + kids[j].offsetHeight > lim) { cut = j; break; }
            if (cut && kids.slice(cut).every(blank)) { for (j = cut; j < kids.length; j++) kids[j].style.display = 'none'; cut = 0; }   // 끝의 빈 줄만 넘치면 빈 쪽을 만들지 않음
            if (cut) {
              var nx = cur.cloneNode(false); cur.parentNode.insertBefore(nx, cur.nextSibling);
              for (j = cut; j < kids.length; j++) nx.appendChild(kids[j]);
            }
            if (cur.scrollHeight > cur.clientHeight + 1 && cur.getAttribute('data-yh-ph') == null) {   // 한 문단(큰 표 등)이 한 쪽보다 큼
              cur.setAttribute('data-yh-ph', String(cur.offsetHeight / cur.offsetWidth));
              cur.style.minHeight = cur.style.height; cur.style.height = 'auto';
            }
            if (!cut) break;
            cur = nx;
          }
        }
        function openHwpx() {
          return ZIP().then(function (Z) { return Z.loadAsync(cur.buf); }).then(function (z) {
            var names = Object.keys(z.files).filter(function (n) { return /^Contents\/section\d+\.xml$/i.test(n); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10); });
            if (!names.length) throw new Error('HWPX 문서 본문을 찾지 못했습니다.');
            return Promise.all(names.map(function (n) { return z.file(n).async('string'); }));
          }).then(function (xmls) {
            var paras = [];
            // el에서 가장 가까운 조상 중 이름이 nm인 요소 (중첩된 표·문단 구분용)
            function up(el, nm) { var a = el.parentNode; while (a && a.localName !== nm) a = a.parentNode; return a; }
            function own(list, nm, o) { return Array.prototype.filter.call(list, function (e) { return up(e, nm) === o; }); }
            xmls.forEach(function (x) {
              var doc = new DOMParser().parseFromString(x, 'application/xml');
              var ps = doc.getElementsByTagNameNS('*', 'p');
              Array.prototype.forEach.call(ps, function (p) {
                if (p.parentNode && p.parentNode.localName === 'subList' && p.closest && p.closest('tc')) { /* 표 칸 안 문단은 표에서 처리 */ }
                var inTable = false, a = p.parentNode; while (a) { if (a.localName === 'tbl') { inTable = true; break; } a = a.parentNode; }
                if (inTable) return;
                // 이 문단에 직접 속한 글자·표만 (표 칸·글상자 안 문단은 따로 처리되므로 제외)
                var t = own(p.getElementsByTagNameNS('*', 't'), 'p', p).map(function (e) { return e.textContent; }).join('');
                var tbls = own(p.getElementsByTagNameNS('*', 'tbl'), 'p', p).filter(function (tb) { return !up(tb, 'tbl'); });
                if (t || !tbls.length) paras.push({ text: t });
                tbls.forEach(function (tb) {
                  var rows = own(tb.getElementsByTagNameNS('*', 'tr'), 'tbl', tb).map(function (tr) { return own(tr.getElementsByTagNameNS('*', 'tc'), 'tr', tr).map(function (tc) { return Array.prototype.map.call(tc.getElementsByTagNameNS('*', 't'), function (e) { return e.textContent; }).join(' '); }); });
                  paras.push({ table: rows });
                });
              });
            });
            // A4 쪽으로 나눠 그리기
            box.style.maxHeight = '620px';
            var page = null, used = 0, LIM = 980;
            function newPage() { page = h('div', { class: 'yp-hx', style: 'width:794px;min-height:1123px;background:#fff;margin:0 auto 16px;padding:76px 72px;box-sizing:border-box;box-shadow:0 1px 4px rgba(0,0,0,.2);font:14px/1.7 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#111' }); box.appendChild(page); pagesEls.push(page); used = 0; }
            newPage();
            paras.forEach(function (p) {
              var el;
              if (p.table) { el = h('table', { class: 'yp-xl grid', style: 'margin:6px 0;width:100%' }); p.table.forEach(function (r) { var tr = h('tr'); r.forEach(function (c) { tr.appendChild(h('td', { text: c })); }); el.appendChild(tr); }); }
              else el = h('p', { style: 'margin:0 0 6px;white-space:pre-wrap;min-height:1em', text: p.text });
              page.appendChild(el);
              var hh = el.offsetHeight + 6;
              if (used + hh > LIM && used > 0) { page.removeChild(el); newPage(); page.appendChild(el); hh = el.offsetHeight + 6; }
              used += hh;
            });
            texts = pagesEls.map(function (p) { return (p.innerText || '').trim(); });
          });
        }
        function toPdf() {
          bPdf.disabled = true; U.done(''); U.say('PDF로 만드는 중…'); U.prog(0);
          var shadows = pagesEls.map(function (e) { var s = e.style.boxShadow; e.style.boxShadow = 'none'; return s; });
          var po = { fitElement: true, pageRatio: function (el) { return +el.getAttribute('data-yh-ph') || 0; } };
          domToPdf(pagesEls, U, po).then(function (bytes) {
            pagesEls.forEach(function (e, i) { e.style.boxShadow = shadows[i]; });
            var name = cur.name + '.pdf'; save(bytes, name); U.prog(null); U.say(''); bPdf.disabled = false;
            U.done('<b>완료!</b> 그림 PDF를 저장했습니다 (글자 선택 불가, 2배 해상도, ' + (po.pageCount || pagesEls.length) + '쪽, ' + fmt(bytes.length) + '). ');
            U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
          }).catch(function (e) { bPdf.disabled = false; U.fail(e); });
        }
        function toDocx() {
          bDoc.disabled = true;
          var pages = pagesEls.map(function (el, i) {
            var paras = (texts[i] || '').split('\n').map(function (l) { return { text: l, size: 10.5, after: 60 }; });
            return { w: 595.28, h: 841.89, paras: paras.length ? paras : [{ text: '' }] };
          });
          makeDocx(pages).then(function (blob) {
            bDoc.disabled = false; save(blob, cur.name + '.docx');
            U.done('<b>완료!</b> 글자 위주의 워드 파일을 저장했습니다 (' + fmt(blob.size) + '). 표·그림 배치는 단순해집니다.');
          }).catch(function (e) { bDoc.disabled = false; U.fail(e); });
        }
      }
    });
  };
  var css2 = '.yp-xl{border-collapse:collapse;font-size:inherit}.yp-xl td,.yp-xl th{padding:3px 8px;white-space:nowrap;vertical-align:top}.yp-xl.grid td,.yp-xl.grid th,#yh-pdf .yp-res+div .yp-xl td{border:1px solid #c9ced4}' +
    '#yh-pdf table.yp-xl td{border:1px solid #d5d9de}#yh-pdf .yp-prevbox section.docx{background:#fff}';
  var st2 = document.createElement('style'); st2.textContent = css2; document.head.appendChild(st2);

  // =====================================================================
  // PDF 암호 걸기 / 암호 해제 — 비밀번호를 아는 파일만 해제합니다 (암호 추측·우회 기능 없음)
  function PLC() { return load('libc').then(function () { if (!window.__PDFLibC) window.__PDFLibC = window.PDFLib; return window.__PDFLibC; }); }

  // --- MD5 / RC4 (PDF 표준 보안 처리기 R2~R4 비밀번호 확인용) ---
  function md5(bytes) {
    var K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], i;
    for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    var n = bytes.length, len = ((n + 8) >>> 6 << 4) + 16, w = new Uint32Array(len);
    for (i = 0; i < n; i++) w[i >> 2] |= bytes[i] << ((i % 4) * 8);
    w[n >> 2] |= 0x80 << ((n % 4) * 8); w[len - 2] = n * 8; w[len - 1] = Math.floor(n / 536870912);
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (var o = 0; o < len; o += 16) {
      var A = a0, B = b0, C = c0, D = d0;
      for (i = 0; i < 64; i++) {
        var F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        var t = D; D = C; C = B;
        var x = (A + F + K[i] + w[o + g]) >>> 0, s = S[(i >> 4) * 4 + (i % 4)];
        B = (B + ((x << s) | (x >>> (32 - s)))) >>> 0; A = t;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    var out = new Uint8Array(16);
    [a0, b0, c0, d0].forEach(function (v, k) { for (var j = 0; j < 4; j++) out[k * 4 + j] = (v >>> (8 * j)) & 255; });
    return out;
  }
  function rc4(key, data) {
    var s = new Uint8Array(256), i, j = 0, t, out = new Uint8Array(data.length);
    for (i = 0; i < 256; i++) s[i] = i;
    for (i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; t = s[i]; s[i] = s[j]; s[j] = t; }
    i = j = 0;
    for (var k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; t = s[i]; s[i] = s[j]; s[j] = t; out[k] = data[k] ^ s[(s[i] + s[j]) & 255]; }
    return out;
  }
  var PAD = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);
  function cat() { var n = 0, a = arguments, i; for (i = 0; i < a.length; i++) n += a[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < a.length; i++) { o.set(a[i], p); p += a[i].length; } return o; }
  function eq(a, b, n) { for (var i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; }
  function latin(pw) { var o = new Uint8Array(Math.min(32, pw.length)); for (var i = 0; i < o.length; i++) o[i] = pw.charCodeAt(i) & 255; return o; }
  function padPw(b) { return cat(b.subarray(0, 32), PAD.subarray(0, 32 - Math.min(32, b.length))); }
  // 알고리즘 2+4/5: 사용자 비밀번호(32바이트로 채운 값)가 맞는지
  function userOkLegacy(E, up) {
    var n = E.R === 2 ? 5 : E.len;
    var p4 = new Uint8Array([E.P & 255, (E.P >> 8) & 255, (E.P >> 16) & 255, (E.P >>> 24) & 255]);
    var key = md5(cat(up, E.O.subarray(0, 32), p4, E.id, E.R >= 4 && !E.em ? new Uint8Array([255, 255, 255, 255]) : new Uint8Array(0)));
    if (E.R >= 3) for (var i = 0; i < 50; i++) key = md5(key.subarray(0, n));
    key = key.subarray(0, n);
    if (E.R === 2) return eq(rc4(key, PAD), E.U, 32);
    var x = rc4(key, md5(cat(PAD, E.id)));
    for (var k = 1; k <= 19; k++) x = rc4(key.map(function (b) { return b ^ k; }), x);
    return eq(x, E.U, 16);
  }
  // 알고리즘 7: 입력한 비밀번호가 "권한(소유자) 비밀번호"인지
  function ownerOkLegacy(E, pw) {
    var n = E.R === 2 ? 5 : E.len, key = md5(padPw(latin(pw)));
    if (E.R >= 3) for (var i = 0; i < 50; i++) key = md5(key.subarray(0, n));
    key = key.subarray(0, n);
    var x = E.O.subarray(0, 32);
    if (E.R === 2) x = rc4(key, x);
    else for (var k = 19; k >= 0; k--) x = rc4(key.map(function (b) { return b ^ k; }), x);
    return userOkLegacy(E, x);
  }
  // R5/R6 (AES-256) 해시 — 알고리즘 2.A / 2.B
  function sha(alg, b) { return crypto.subtle.digest(alg, b).then(function (x) { return new Uint8Array(x); }); }
  function hash2B(pw, salt, u48, R) {
    if (R === 5) return sha('SHA-256', cat(pw, salt, u48));
    return sha('SHA-256', cat(pw, salt, u48)).then(function (K) {
      var i = 0;
      function round() {
        var one = cat(pw, K, u48), k1 = new Uint8Array(one.length * 64);
        for (var r = 0; r < 64; r++) k1.set(one, r * one.length);
        return crypto.subtle.importKey('raw', K.subarray(0, 16), { name: 'AES-CBC' }, false, ['encrypt']).then(function (ck) {
          return crypto.subtle.encrypt({ name: 'AES-CBC', iv: K.subarray(16, 32) }, ck, k1);
        }).then(function (ebuf) {
          var E = new Uint8Array(ebuf).subarray(0, k1.length), m = 0;
          for (var q = 0; q < 16; q++) m += E[q];
          return sha(['SHA-256', 'SHA-384', 'SHA-512'][m % 3], E).then(function (nk) {
            K = nk; i++;
            if (i >= 64 && E[E.length - 1] <= i - 32) return K.subarray(0, 32);
            return round();
          });
        });
      }
      return round();
    });
  }
  function pw6(pw) { return new TextEncoder().encode(pw.normalize('NFKC')).subarray(0, 127); }
  function ownerOk(E, pw) {
    if (E.R >= 5) return hash2B(pw6(pw), E.O.subarray(32, 40), E.U.subarray(0, 48), E.R).then(function (h) { return eq(h, E.O, 32); });
    return Promise.resolve(ownerOkLegacy(E, pw));
  }
  function userOk(E, pw) {
    if (E.R >= 5) return hash2B(pw6(pw), E.U.subarray(32, 40), new Uint8Array(0), E.R).then(function (h) { return eq(h, E.U, 32); });
    return Promise.resolve(userOkLegacy(E, padPw(latin(pw))));
  }
  // 암호화 정보 읽기 (없으면 null)
  function readEnc(L, buf) {
    return L.PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false }).then(function (d) {
      var c = d.context, ref = c.trailerInfo.Encrypt; if (!ref) return null;
      var ed = c.lookup(ref); if (!ed || !ed.get) return null;
      function g(k) { return ed.get(L.PDFName.of(k)); }
      function bytes(v) { v = v && c.lookup(v); return v && v.asBytes ? v.asBytes() : new Uint8Array(0); }
      function num(v, dflt) { v = v && c.lookup(v); return v && v.asNumber ? v.asNumber() : dflt; }
      var filt = g('Filter'); if (!filt || filt.toString() !== '/Standard') return { unsupported: true };
      var idArr = c.trailerInfo.ID && c.lookup(c.trailerInfo.ID), id0 = new Uint8Array(0);
      if (idArr && idArr.get) { var f = idArr.get(0); if (f && f.asBytes) id0 = f.asBytes(); }
      var V = num(g('V'), 0), em = g('EncryptMetadata'), E = { V: V, R: num(g('R'), 2), P: num(g('P'), -1) | 0, O: bytes(g('O')), U: bytes(g('U')), id: id0, len: Math.floor(num(g('Length'), 40) / 8), em: !(em && em.toString() === 'false') };
      if (V === 4) {
        var cf = c.lookup(g('CF')), sf = cf && cf.get && c.lookup(cf.get(L.PDFName.of('StdCF')));
        var ln = sf && sf.get && c.lookup(sf.get(L.PDFName.of('Length'))); if (ln && ln.asNumber) E.len = ln.asNumber() > 32 ? ln.asNumber() / 8 : ln.asNumber();
        if (!E.len || E.len < 5) E.len = 16;
      }
      if (E.len < 5) E.len = 5;
      return E;
    });
  }
  function permText(P) {
    var f = [[4, '인쇄'], [8, '편집'], [16, '복사'], [32, '주석'], [256, '양식 입력'], [1024, '페이지 구성']];
    var no = f.filter(function (x) { return !(P & x[0]); }).map(function (x) { return x[1]; });
    return no.length ? no.join('·') + ' 제한' : '제한 없음';
  }
  // 복호화한 문서에 남은 보안 흔적(XRef 스트림, 암호 사전) 제거
  function stripSecurity(L, doc) {
    var dels = [];
    doc.context.enumerateIndirectObjects().forEach(function (e) {
      var o = e[1], d = o && (o.dict || o);
      if (L.PDFInvalidObject && o instanceof L.PDFInvalidObject) {   // 해석되지 않은 옛 XRef 스트림(암호 정보 포함)
        var raw = o.data || [], s = ''; for (var i = 0; i < Math.min(raw.length, 4000); i++) s += String.fromCharCode(raw[i]);
        if (/\/XRef|\/Encrypt/.test(s)) dels.push(e[0]);
        return;
      }
      if (d && d.get) {
        var t = d.get(L.PDFName.of('Type')), f = d.get(L.PDFName.of('Filter'));
        if ((t && (t.toString() === '/XRef' || t.toString() === '/ObjStm')) || (f && f.toString() === '/Standard' && d.get(L.PDFName.of('O')))) dels.push(e[0]);
      }
    });
    dels.forEach(function (r) { doc.context.delete(r); });
    delete doc.context.trailerInfo.Encrypt;
    // 지운 객체(대개 마지막 번호의 암호 사전)가 저장 시 /Size 계산에 남지 않도록 가장 큰 객체 번호를 다시 계산
    var mx = 0; doc.context.enumerateIndirectObjects().forEach(function (e) { if (e[0].objectNumber > mx) mx = e[0].objectNumber; });
    doc.context.largestObjectNumber = mx;
  }
  function pwInput(ph) {
    var inp = h('input', { type: 'password', placeholder: ph, autocomplete: 'off', spellcheck: 'false' });
    var eye = h('button', { type: 'button', class: 'yp-btn sm', onclick: function () { inp.type = inp.type === 'password' ? 'text' : 'password'; eye.textContent = inp.type === 'password' ? '보기' : '숨기기'; } }, ['보기']);
    return { el: h('div', { style: 'display:flex;gap:6px' }, [inp, eye]), inp: inp };
  }

  // ---------- PDF 암호 해제 ----------
  T.unlock = function () {
    var U = ui(), cur = null;
    var head = h('div', { class: 'yp-row', style: 'margin-top:0', hidden: true }), body = h('div', { hidden: true });
    var dz = dropzone({ accept: 'application/pdf,.pdf', filter: isPdf, onBad: function () { U.say('PDF 파일만 올릴 수 있습니다.', 'err'); }, onFiles: function (fs) { open(fs[0]); } });
    root.appendChild(h('div', { class: 'yp-card' }, [dz, head, body, U.bar, U.msg, U.res]));
    function reset() { cur = null; dz.hidden = false; head.hidden = body.hidden = true; body.innerHTML = ''; U.say(''); U.done(''); }
    function open(f) {
      U.say('파일을 확인하는 중…'); U.done('');
      Promise.all([f.arrayBuffer(), PLC()]).then(function (r) {
        var buf = r[0], L = r[1];
        return readEnc(L, buf).then(function (E) {
          dz.hidden = true; head.hidden = body.hidden = false; head.innerHTML = ''; body.innerHTML = '';
          head.appendChild(h('b', { text: f.name, style: 'word-break:break-all' }));
          head.appendChild(h('span', { style: 'color:#5d6570;font-size:14px', text: fmt(f.size) }));
          head.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: reset }, ['다른 파일']));
          if (!E) { U.say('이 PDF에는 비밀번호가 걸려 있지 않습니다. 바로 다른 도구에서 편집할 수 있습니다.', 'ok'); return; }
          if (E.unsupported) { U.say('인증서 방식 등 표준이 아닌 보안이 걸린 PDF라 해제할 수 없습니다.', 'err'); return; }
          return userOk(E, '').then(function (noOpenPw) {
            cur = { f: f, buf: buf, L: L, E: E, restrictOnly: noOpenPw, name: base(f.name) };
            var kind = noOpenPw ? '열기 비밀번호는 없고, 편집 제한(' + permText(E.P) + ')이 걸린 파일입니다.' : '열 때 비밀번호가 필요한 파일입니다.' + (permText(E.P) !== '제한 없음' ? ' (' + permText(E.P) + ')' : '');
            var algo = E.R >= 5 ? 'AES-256' : E.V === 4 ? 'AES/RC4-128' : 'RC4-' + (E.len * 8);
            body.appendChild(h('p', { style: 'margin:12px 0 0;font-size:14px' }, [h('b', { text: '🔒 ' + kind }), h('br'), h('small', { style: 'color:#5d6570', text: '보안 방식: ' + algo })]));
            var pw = pwInput(noOpenPw ? '권한(편집) 비밀번호' : '비밀번호');
            var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['비밀번호 해제']);
            pw.inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
            body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: noOpenPw ? '권한(편집) 비밀번호 입력' : '비밀번호 입력' }), pw.el])]));
            body.appendChild(h('div', { class: 'yp-row' }, [btn]));
            body.appendChild(h('p', { style: 'color:#5d6570;font-size:13px;margin:10px 0 0', text: '비밀번호를 알고 있는 파일만 해제할 수 있습니다. 비밀번호를 추측하거나 우회하는 기능은 없습니다. 입력한 비밀번호는 이 기기 밖으로 전송되지 않습니다.' }));
            U.say(''); setTimeout(function () { pw.inp.focus(); }, 50);
            function run() {
              var p = pw.inp.value; if (!p) { U.say('비밀번호를 입력하세요.', 'err'); return; }
              btn.disabled = true; U.done(''); U.say('확인하는 중…');
              Promise.all([ownerOk(E, p), userOk(E, p)]).then(function (ok) {
                var isOwner = ok[0], isUser = ok[1] && !noOpenPw;
                if (!isOwner && !isUser) throw new Error('비밀번호가 맞지 않습니다. 대소문자와 한/영 입력 상태를 확인하세요.');
                if (!isOwner && !(E.P & 8)) throw new Error('입력한 비밀번호로는 파일을 열 수만 있습니다. 편집 제한까지 풀려면 권한(소유자) 비밀번호가 필요합니다. 문서를 만든 사람에게 문의하세요.');
                U.say('해제하는 중…');
                return L.PDFDocument.load(buf, { password: p, updateMetadata: false });
              }).then(function (doc) {
                stripSecurity(L, doc); return doc.save();
              }).then(function (bytes) {
                var name = cur.name + '_암호해제.pdf'; save(bytes, name); btn.disabled = false; U.say('');
                U.done('<b>완료!</b> 비밀번호와 편집 제한을 없앤 PDF를 저장했습니다 (' + fmt(bytes.length) + '). 이제 다른 PDF 도구에서 자유롭게 편집할 수 있습니다. ');
                U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
              }).catch(function (e) { btn.disabled = false; U.fail(e); });
            }
          });
        });
      }).catch(function (e) { U.fail(/Invalid PDF|header|parse/i.test((e && e.message) || '') ? new Error('PDF 파일을 읽을 수 없습니다.') : e); });
    }
  };

  // ---------- PDF 암호 걸기 ----------
  T.protect = function () {
    var U = ui(), cur = null;
    var head = h('div', { class: 'yp-row', style: 'margin-top:0', hidden: true }), body = h('div', { hidden: true });
    var dz = dropzone({ accept: 'application/pdf,.pdf', filter: isPdf, onBad: function () { U.say('PDF 파일만 올릴 수 있습니다.', 'err'); }, onFiles: function (fs) { open(fs[0]); } });
    root.appendChild(h('div', { class: 'yp-card' }, [dz, head, body, U.bar, U.msg, U.res]));
    function reset() { cur = null; dz.hidden = false; head.hidden = body.hidden = true; body.innerHTML = ''; U.say(''); U.done(''); }
    function open(f) {
      U.say('파일을 확인하는 중…'); U.done('');
      Promise.all([f.arrayBuffer(), PLC()]).then(function (r) {
        var buf = r[0], L = r[1];
        return readEnc(L, buf).then(function (E) {
          if (E) throw new Error('이미 비밀번호가 걸린 PDF입니다. 먼저 "PDF 비밀번호 해제"로 풀고 다시 걸어 주세요.');
          return L.PDFDocument.load(buf, { updateMetadata: false });
        }).then(function (doc) {
          cur = { f: f, buf: buf, L: L, n: doc.getPageCount(), name: base(f.name) };
          dz.hidden = true; head.hidden = body.hidden = false; head.innerHTML = ''; body.innerHTML = '';
          head.appendChild(h('b', { text: f.name, style: 'word-break:break-all' }));
          head.appendChild(h('span', { style: 'color:#5d6570;font-size:14px', text: cur.n + '쪽 · ' + fmt(f.size) }));
          head.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: reset }, ['다른 파일']));
          build(); U.say('');
        });
      }).catch(function (e) { U.fail(e); });
    }
    function build() {
      var upw = pwInput('파일을 열 때 필요한 비밀번호'), upw2 = pwInput('한 번 더 입력');
      var usePerm = h('input', { type: 'checkbox' });
      var opw = pwInput('제한을 풀 때 쓰는 비밀번호 (열기 비밀번호와 다르게)');
      var perms = [['printing', '인쇄 허용', true], ['copying', '글자·그림 복사 허용', false], ['modifying', '내용 편집 허용', false], ['annotating', '주석·메모 허용', false], ['fillingForms', '양식(빈칸) 입력 허용', true], ['documentAssembly', '페이지 추가·삭제 허용', false]];
      var boxes = {};
      var permWrap = h('div', { hidden: true }, [
        h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '권한(편집) 비밀번호' }), opw.el])]),
        h('div', { class: 'yp-radio', style: 'flex-direction:row;flex-wrap:wrap;gap:14px;margin-top:12px' }, perms.map(function (p) { boxes[p[0]] = h('input', { type: 'checkbox', checked: p[2] }); return h('label', null, [boxes[p[0]], p[1]]); }))]);
      usePerm.addEventListener('change', function () { permWrap.hidden = !usePerm.checked; });
      var algo = h('select', null, [h('option', { value: 'AES-256', selected: true }, ['AES-256 (가장 안전, 추천)']), h('option', { value: 'AES-128' }, ['AES-128 (아주 오래된 뷰어 호환)'])]);
      var btn = h('button', { class: 'yp-btn pri', type: 'button', onclick: run }, ['비밀번호 걸기']);
      body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '열기 비밀번호' }), upw.el]), h('div', null, [h('label', { text: '비밀번호 확인' }), upw2.el])]));
      body.appendChild(h('label', { style: 'display:flex;gap:8px;align-items:center;margin-top:14px;font-weight:700' }, [usePerm, '인쇄·복사·편집 제한도 걸기']));
      body.appendChild(permWrap);
      body.appendChild(h('div', { class: 'yp-opt' }, [h('div', null, [h('label', { text: '암호화 방식' }), algo])]));
      body.appendChild(h('p', { style: 'color:#8a5a00;background:#fff7e6;border:1px solid #f3d9a4;border-radius:10px;padding:10px 12px;font-size:13px;margin:12px 0 0', text: '비밀번호를 잊으면 파일을 열 수 없습니다. 도구박스는 비밀번호를 저장하지 않아 찾아 드릴 수 없으니 꼭 따로 적어 두세요.' }));
      body.appendChild(h('div', { class: 'yp-row' }, [btn]));
      function run() {
        var u = upw.inp.value, u2 = upw2.inp.value, o = opw.inp.value;
        if (u !== u2) { U.say('열기 비밀번호 두 칸이 서로 다릅니다.', 'err'); return; }
        if (!u && !usePerm.checked) { U.say('열기 비밀번호를 입력하거나, 편집 제한을 켜 주세요.', 'err'); return; }
        if (usePerm.checked && !o) { U.say('편집 제한을 걸려면 권한(편집) 비밀번호를 입력하세요.', 'err'); return; }
        if (usePerm.checked && u && o === u) { U.say('권한 비밀번호는 열기 비밀번호와 다르게 정해야 제한이 유지됩니다.', 'err'); return; }
        if (algo.value === 'AES-128' && /[^\x20-\x7e]/.test(u + o)) { U.say('AES-128 방식에서는 비밀번호에 영문·숫자·기호만 쓸 수 있습니다. 한글 비밀번호는 AES-256을 고르세요.', 'err'); return; }
        var P = {};
        if (usePerm.checked) perms.forEach(function (p) { P[p[0]] = boxes[p[0]].checked; }); else perms.forEach(function (p) { P[p[0]] = true; });
        if (P.printing) P.printing = 'highResolution';
        P.contentAccessibility = true;
        btn.disabled = true; U.done(''); U.say('암호화하는 중…');
        var L = cur.L;
        L.PDFDocument.load(cur.buf, { updateMetadata: false }).then(function (doc) {
          doc.encrypt({ userPassword: u, ownerPassword: usePerm.checked ? o : u, permissions: P, algorithm: algo.value });
          return doc.save();
        }).then(function (bytes) {
          var name = cur.name + '_암호.pdf'; save(bytes, name); btn.disabled = false; U.say('');
          U.done('<b>완료!</b> ' + (u ? '열 때 비밀번호를 묻는 ' : '편집이 제한된 ') + 'PDF를 저장했습니다 (' + algo.value + ', ' + fmt(bytes.length) + '). ');
          U.res.appendChild(h('button', { class: 'yp-btn sm', type: 'button', onclick: function () { save(bytes, name); } }, ['다시 저장']));
        }).catch(function (e) { btn.disabled = false; U.fail(e); });
      }
    }
  };
  T.__crypto = { md5: md5, ownerOk: ownerOk, userOk: userOk, readEnc: readEnc };

  if (T[TOOL]) T[TOOL]();
  else root.textContent = '도구를 불러오지 못했습니다.';
  window.__yhPdf = { parseRanges: parseRanges, toRanges: toRanges };
})();
