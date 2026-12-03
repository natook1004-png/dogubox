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
      accept: '.hwp,.hwpx', title: '한글 파일(.hwp, .hwpx)을 여기로 끌어오거나 눌러서 선택하세요', sub: '한글 프로그램이 없어도 됩니다. 파일은 이 기기에서만 처리됩니다.', bad: '.hwp 또는 .hwpx 파일만 변환할 수 있습니다.',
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
            try { new Hj.Viewer(holder, new Uint8Array(cur.buf), { type: 'array' }); }
            catch (e) { throw new Error(/encrypt|password|distribut/i.test(e && e.message || '') ? '암호가 걸렸거나 배포용으로 잠긴 한글 문서는 열 수 없습니다.' : '한글 파일을 읽지 못했습니다. 한글 2002 이전 형식이거나 손상된 파일일 수 있습니다. (' + ((e && e.message) || '') + ')'); }
            var scroller = holder.firstChild && holder.firstChild.lastElementChild;
            if (scroller) Array.prototype.slice.call(scroller.children).forEach(fitPage);
            pagesEls = scroller ? Array.prototype.filter.call(scroller.children, function (d) { return d.offsetWidth > 200 && d.offsetHeight > 200; }) : [];
            texts = pagesEls.map(function (p) { return (p.innerText || '').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); });
            if (!pagesEls.length) throw new Error('문서 내용을 찾지 못했습니다.');
          });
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

