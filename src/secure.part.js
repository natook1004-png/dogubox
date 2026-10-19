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

