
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
