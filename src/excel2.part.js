  // ---------- PDF → 엑셀 (v2: 표 격자·병합·서식 복원) ----------
  // PDF 안의 선·사각형(벡터)으로 표 격자를 다시 만들고, 병합·테두리·채우기·글꼴·값 형식·크기를 엑셀로 옮깁니다.
  // 모든 계산은 브라우저 안에서만 합니다. 파일 내용·추출한 글자·만든 엑셀은 어디에도 전송하지 않습니다.
  var P2X_Q = ['HIGH_FIDELITY', 'PARTIAL_FIDELITY', 'UNSUPPORTED_COMPLEX_LAYOUT', 'OCR_REQUIRED'];
  var P2X_QN = { HIGH_FIDELITY: '높음', PARTIAL_FIDELITY: '부분', UNSUPPORTED_COMPLEX_LAYOUT: '복잡한 배치', OCR_REQUIRED: '글자 인식(OCR) 필요', EMPTY: '빈 페이지' };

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
    return out;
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
      return pg.getTextContent().then(function (tc) {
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

  function p2xLayout(items, g, vp) {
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
      var X = p2xClus(vs.map(function (s) { return s.a; }), tol), Y = p2xClus(hs.map(function (s) { return s.a; }), tol);
      var hmin = Math.min.apply(0, hs.map(function (s) { return s.b1; })), hmax = Math.max.apply(0, hs.map(function (s) { return s.b2; }));
      var vmin = Math.min.apply(0, vs.map(function (s) { return s.b1; })), vmax = Math.max.apply(0, vs.map(function (s) { return s.b2; }));
      if (hmin < X[0] - 6) X.unshift(hmin); if (hmax > X[X.length - 1] + 6) X.push(hmax);
      if (vmin < Y[0] - 6) Y.unshift(vmin); if (vmax > Y[Y.length - 1] + 6) Y.push(vmax);
      if (X.length < 2 || Y.length < 2) return;
      var tw = X[X.length - 1] - X[0], th = Y[Y.length - 1] - Y[0];
      if (tw < 20 || th < 8) return;
      var nr = Y.length - 1, nc = X.length - 1;
      if (nr * nc === 1 && tw * th > W * Hh * 0.25) return;       // 페이지 테두리 같은 큰 상자
      if (nc === 1 && nr >= 2) return;                               // 가로줄만 있는 표 → 글자 위치 방식
      tables.push({ L: L, X: X, Y: Y, nr: nr, nc: nc });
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
    var s = items.slice().sort(function (a, b) { return Math.abs(a.y - b.y) > Math.min(a.size, b.size) * 0.45 ? a.y - b.y : a.x - b.x; });
    var lines = [];
    s.forEach(function (it) {
      var l = lines[lines.length - 1];
      if (l && Math.abs(l.y - it.y) <= Math.min(l.size, it.size) * 0.45) {
        var gap = it.x - l.end; if (gap > it.size * 0.2 && !/\s$/.test(l.text) && !/^\s/.test(it.s)) l.text += ' ';
        l.text += it.s; l.end = Math.max(l.end, it.x + it.w); l.items.push(it); l.size = Math.max(l.size, it.size);
      } else lines.push({ y: it.y, end: it.x + it.w, text: it.s, size: it.size, items: [it] });
    });
    lines.forEach(function (l) { l.text = l.text.replace(/\s+$/, ''); });
    return lines;
  }

  // 5) 페이지 모델 → 시트 모델 (여러 페이지를 한 시트에 이어 붙일 수 있음)
  function p2xSheet(name) { return { name: name, cells: {}, merges: [], rowH: {}, colW: {}, maxR: -1, maxC: -1, R: 0 }; }
  function p2xPut(sh, r, c, cell) { sh.cells[r + ':' + c] = cell; if (r > sh.maxR) sh.maxR = r; if (c > sh.maxC) sh.maxC = c; }
  function p2xCell(text, font, extra) {
    var val = p2xValue(text) || { v: '', t: 's' }, cell = { v: val.v, t: val.t, z: val.z || null, d: text, s: { f: font || null } };
    if (extra) for (var k in extra) cell.s[k] = extra[k];
    return cell;
  }
  function p2xAppend(sh, pm) {
    var blocks = [];
    pm.tables.forEach(function (t) { blocks.push({ k: 't', top: t.Y[0], bot: t.Y[t.nr], t: t }); });
    pm.lines.forEach(function (l) { blocks.push({ k: 'l', top: l.top, bot: l.y + l.size * 0.25, l: l }); });
    blocks.sort(function (a, b) { return a.top - b.top; });
    var R = sh.R, lastBot = null, lastT = null;
    blocks.forEach(function (b) {
      if (b.k === 't') {
        var t = b.t, r0, c0 = 0;
        if (lastT && t.Y[0] < lastT.t.Y[lastT.t.nr] - 2) { r0 = lastT.r0; c0 = lastT.c0 + lastT.t.nc + 1; pm.q = pm.q === 'HIGH_FIDELITY' ? 'PARTIAL_FIDELITY' : pm.q; pm.stats.side = 1; }
        else { if (lastBot != null && t.Y[0] - lastBot > 12) R++; r0 = R; }
        var r, c;
        for (r = 0; r < t.nr; r++) {
          var ht = Math.max(10, Math.round((t.Y[r + 1] - t.Y[r]) * 4) / 4);
          sh.rowH[r0 + r] = Math.max(sh.rowH[r0 + r] || 0, ht);
          for (c = 0; c < t.nc; c++) {
            var cl = t.owner[r * t.nc + c], e = t.bd[r * t.nc + c], anchor = cl.r1 === r && cl.c1 === c;
            var bd = { l: e.l, r: e.r, t: e.t, b: e.b };
            var extra = { bd: bd, fill: cl.fill || null, al: { h: cl.al || null, v: 'center', wrap: (cl.lines || 0) > 1 } };
            if (anchor && cl.text != null) p2xPut(sh, r0 + r, c0 + c, p2xCell(cl.text, cl.font, extra));
            else p2xPut(sh, r0 + r, c0 + c, { v: '', t: 's', z: null, d: '', s: extra });
          }
        }
        for (c = 0; c < t.nc; c++) { var wch = Math.max(2, Math.min(100, ((t.X[c + 1] - t.X[c]) * 4 / 3 - 5) / 7)); sh.colW[c0 + c] = Math.max(sh.colW[c0 + c] || 0, Math.round(wch * 100) / 100); }
        t.cells.forEach(function (cl) { if (cl.r2 > cl.r1 || cl.c2 > cl.c1) sh.merges.push([r0 + cl.r1, c0 + cl.c1, r0 + cl.r2, c0 + cl.c2]); });
        if (!lastT || r0 + t.nr > R) R = Math.max(R, r0 + t.nr);
        lastT = { t: t, r0: r0, c0: c0 }; lastBot = Math.max(lastBot || 0, t.Y[t.nr]);
      } else {
        var l = b.l;
        if (lastBot != null && l.top - lastBot > Math.max(10, l.size * 1.0)) R++;
        l.cells.forEach(function (c) {
          var it = c.it, font = { b: !!it.bold, sz: Math.round(it.size * 2) / 2, c: p2xHex(it.c), n: it.font };
          p2xPut(sh, R, c.col, p2xCell(c.s, font));
          if (l.cells.length > 1) { var len = 0; for (var i = 0; i < c.s.length; i++) len += c.s.charCodeAt(i) > 0x2e80 ? 1.8 : 1; sh.colW[c.col] = Math.max(sh.colW[c.col] || 0, Math.min(40, Math.round(len * 1.1 + 2))); }
        });
        if (l.size > 13) sh.rowH[R] = Math.max(sh.rowH[R] || 0, Math.round(l.size * 1.35));
        R++; lastBot = b.bot;
      }
    });
    sh.R = R;
  }

  // 6) XLSX 작성기 (JSZip) — 병합·테두리·채우기·글꼴·표시 형식·열 너비·행 높이
  function p2xEsc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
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
    var html = '<table class="yp-x2">';
    for (var r = 0; r <= maxR; r++) {
      html += '<tr>';
      for (var c = 0; c <= maxC; c++) {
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
            window.__yhP2X = { quality: overall, pages: pages.map(function (pm) { return { q: pm.q, stats: pm.stats, fallback: !!pm.fallback }; }) };
            return p2xXlsx(sheets, meta).then(function (bytes) {
              var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name = cur.name + '.xlsx';
              save(blob, name); U.prog(null); U.say(''); btn.disabled = false;
              var qs = Object.keys(cnt).map(function (k) { return P2X_QN[k] + ' ' + cnt[k] + '쪽'; }).join(' · ');
              var note = cnt.OCR_REQUIRED ? ' 스캔한 이미지 페이지는 글자를 뽑을 수 없습니다(글자 인식 기능 없음).' : '';
              if (cnt.UNSUPPORTED_COMPLEX_LAYOUT) note += ' 복잡한 배치로 판정된 페이지는 칸이 어긋날 수 있으니 꼭 확인하세요.';
              if (cnt.PARTIAL_FIDELITY) note += ' "부분" 페이지는 표 선이 없어 글자 위치로 칸을 나눴습니다.';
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
  var css3 = '#yh-pdf .yp-x2{border-collapse:collapse;font-size:13px;margin-top:6px}#yh-pdf .yp-x2 td{padding:3px 7px;white-space:pre-wrap;vertical-align:middle;min-width:24px}';
  document.head.appendChild(h('style', { text: css3 }));

