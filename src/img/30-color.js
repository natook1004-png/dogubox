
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
        body.appendChild(h('div', { class: 'yi-opt' }, [field('지우는 방식', modeSeg), tol, fe, ch, h('div', null, [h('label', { text: '지운 자리' }), fillSel, fillC])]));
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
