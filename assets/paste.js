/* 도구박스 공통: 복사한 사진·파일을 Ctrl+V로 붙여넣기 (2026-11-19)
   - 화면에 보이는 파일 선택 칸(사진 고르기·파일 올리기)에 붙여넣은 파일을 넣고 그 칸의 change를 그대로 일으킨다.
   - 도구가 직접 붙여넣기를 처리했으면(preventDefault) 손대지 않는다. 글자만 붙여넣을 때도 손대지 않는다.
   - 파일은 서버로 보내지 않는다(도구가 하던 그대로 브라우저 안에서만 처리). */
(function () {
  'use strict';
  function shown(el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      if (n.hidden && n !== el) return false;
      var cs = window.getComputedStyle(n);
      if (cs.display === 'none' && n !== el) return false;
      if (cs.visibility === 'hidden') return false;
    }
    var box = el.closest('label, .yp-drop, .yi-drop, [class*="drop"], form, section, div') || el.parentElement;
    if (!box) return false;
    var r = box.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function accepts(inp, f) {
    var a = String(inp.getAttribute('accept') || '').toLowerCase().split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!a.length) return true;
    var type = String(f.type || '').toLowerCase(), name = String(f.name || '').toLowerCase();
    return a.some(function (x) {
      if (x.charAt(0) === '.') return name.slice(-x.length) === x;
      if (/\/\*$/.test(x)) return type.indexOf(x.slice(0, -1)) === 0;
      return type === x;
    });
  }
  function nice(f, i) {
    if (f.name && !/^image\.(png|jpe?g|gif|webp)$/i.test(f.name)) return f;
    var d = new Date(), p = function (n) { return ('0' + n).slice(-2); };
    var ext = (String(f.type).split('/')[1] || 'png').replace('jpeg', 'jpg');
    try { return new File([f], '붙여넣은사진_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + (i ? '_' + (i + 1) : '') + '.' + ext, {type: f.type, lastModified: Date.now()}); } catch (e) { return f; }
  }
  function pick(files) {
    var list = Array.prototype.slice.call(document.querySelectorAll('input[type=file]')).filter(function (inp) {
      return !inp.disabled && !inp.closest('[data-no-paste]') && shown(inp) && files.some(function (f) { return accepts(inp, f); });
    });
    if (!list.length) return null;
    var act = document.activeElement, near = act && act !== document.body ? list.filter(function (inp) { var b = inp.closest('form, section, .yp-drop, label'); return b && b.contains(act); }) : [];
    if (near.length) list = near;
    var noCam = list.filter(function (inp) { return !inp.hasAttribute('capture'); });
    return (noCam.length ? noCam : list)[0];
  }
  window.addEventListener('paste', function (e) {
    if (e.defaultPrevented) return;
    var cd = e.clipboardData; if (!cd) return;
    var tg = e.target; if (tg && (tg.isContentEditable || tg.tagName === 'TEXTAREA' || (tg.tagName === 'INPUT' && !/^(file|checkbox|radio|button|submit)$/i.test(tg.type))) && cd.getData('text/plain')) return; // 글자 붙여넣기는 그대로 (Grok 5차)
    var files = Array.prototype.slice.call(cd.files || []);
    if (!files.length && cd.items) Array.prototype.forEach.call(cd.items, function (it) { if (it.kind === 'file') { var f = it.getAsFile(); if (f) files.push(f); } });
    if (!files.length) return;
    var inp = pick(files); if (!inp) return;
    var ok = files.filter(function (f) { return accepts(inp, f); }).map(nice);
    if (!inp.multiple) ok = ok.slice(0, 1);
    if (!ok.length || typeof DataTransfer === 'undefined') return;
    try {
      var dt = new DataTransfer(); ok.forEach(function (f) { dt.items.add(f); });
      inp.files = dt.files;
    } catch (x) { return; }
    e.preventDefault();
    inp.dispatchEvent(new Event('input', {bubbles: true}));
    inp.dispatchEvent(new Event('change', {bubbles: true}));
  });
})();
