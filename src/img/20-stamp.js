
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
