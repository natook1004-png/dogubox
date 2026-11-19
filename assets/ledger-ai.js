/* 도구박스 장부 — AI 자동 입력 (선택)
 * 브라우저가 사용자 본인의 Gemini 키로 generativelanguage.googleapis.com 에만 직접 요청한다.
 * 키·사진·PDF·읽은 내용은 도구박스 서버와 구글 시트로 보내지 않는다. 키는 localStorage 뿐.
 * 공개 페이지(/ledger/) 응답에는 connect-src CSP가 없다(2026-11-10 운영 헤더·build.py 의 H). 별도 프록시 없음.
 * 엑셀·워드 표 읽기는 여기 두지 않는다(기존 "파일로 등록", PR #58 파일로 불러오기).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DgbLedgerAi = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var GEMINI_MODEL = 'gemini-3.8-flash';
  var GEMINI_ORIGIN = 'https://generativelanguage.googleapis.com';
  var KEY_NAME = 'dgb-ledger-gemini-key';
  var MAX_BYTES = 12 * 1024 * 1024;
  var MAX_LINES = 60;
  var NOTICE = 'AI 기능을 쓰면 올린 사진·PDF 내용이 사용자 키로 Google Gemini에 직접 전송됩니다. 도구박스 서버로는 보내지 않습니다.';
  var LIMIT_NOTE = 'Google AI Studio 무료 등급은 분당·하루 요청 한도가 있고, 무료 등급에서는 올린 내용이 Google 제품 개선에 쓰일 수 있습니다. 한도는 Google 요금 안내에서 확인하세요. 거래처·금액이 나가도 되는지 확인한 뒤에만 사용하세요.';
  var NOKEY_MSG = 'AI로 채우려면 설정 화면의 "AI 자동 입력 (선택)"에 본인 Google AI Studio 무료 키를 넣으세요. 키 발급: https://aistudio.google.com/apikey 키가 없으면 장부는 지금처럼 직접 입력하고, 자동으로 저장하거나 보내지 않습니다.';
  var MSG = {
    key: 'API 키가 올바르지 않습니다. 설정에서 Google AI Studio 키를 다시 확인해 주세요.',
    quota: '무료 사용 한도를 넘겼습니다(429). 잠시 뒤 다시 하거나, Google AI Studio에서 한도를 확인해 주세요.',
    badfile: '이 사진·PDF를 읽지 못했습니다. 글자가 선명한 JPG·PNG·HEIC·PDF로 다시 올려 주세요.',
    unread: '사진·PDF에서 거래 내용을 읽지 못했습니다. 더 밝고 반듯한 파일로 다시 올려 주세요.',
    net: 'Google Gemini에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.',
    down: 'Google Gemini가 잠시 응답하지 않습니다. 잠시 뒤 다시 해 주세요.',
    badjson: 'AI 응답을 해석하지 못했습니다. 다시 한번 올려 주세요.',
    abort: '응답이 너무 오래 걸립니다. 더 작은 파일로 다시 해 주세요.',
    other: 'AI가 응답하지 못했습니다. 잠시 뒤 다시 해 주세요.',
    type: 'JPG, PNG, HEIC, PDF만 올릴 수 있습니다. 엑셀·워드는 판매·구매 화면의 "파일로 등록"을 쓰세요.',
    size: '12MB 이하 사진·PDF만 올릴 수 있습니다.'
  };
  var DOC_HINT = {
    quote: '견적서(판매). 상대 거래처는 공급받는 자(고객, 귀하)이다.',
    stmt: '거래명세서(판매). 상대 거래처는 공급받는 자(고객)이다.',
    po: '발주서(구매). 상대 거래처는 공급자(매입처)이다.',
    rcpt: '입고(구매). 상대 거래처는 공급자(매입처)이다.'
  };
  var SCHEMA = {
    type: 'OBJECT',
    properties: {
      readable: {type: 'BOOLEAN', description: '글자를 읽어 거래 내용을 알 수 있으면 true'},
      date: {type: 'STRING', description: 'YYYY-MM-DD. 없으면 빈 문자열'},
      partnerName: {type: 'STRING', description: '상대 거래처 상호. 우리 회사는 넣지 않음'},
      partnerBrn: {type: 'STRING', description: '상대 사업자등록번호'},
      vatMode: {type: 'STRING', description: 'ex(부가세 별도) | in(포함) | none(면세)'},
      supply: {type: 'NUMBER', description: '공급가액 합계(원)'},
      tax: {type: 'NUMBER', description: '세액 합계(원)'},
      total: {type: 'NUMBER', description: '합계(원)'},
      lines: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: {type: 'STRING'},
            spec: {type: 'STRING'},
            qty: {type: 'NUMBER'},
            price: {type: 'NUMBER'},
            supply: {type: 'NUMBER'},
            tax: {type: 'NUMBER'}
          },
          required: ['name']
        }
      }
    },
    required: ['readable', 'lines']
  };

  function readKey(get) { try { var v = get(KEY_NAME); return v ? cleanKey(v) : ''; } catch (e) { return ''; } }
  function hasKey(get) { return !!readKey(get); }
  function saveKey(set, key) { try { var r = set(KEY_NAME, cleanKey(key)); return r !== false; } catch (e) { return false; } }
  function forgetKey(del) { try { del(KEY_NAME); } catch (e) {} }
  // 복사할 때 딸려 오는 보이지 않는 문자·따옴표·전각 문자를 걷어 낸다 (2026-11-19). 키 값은 어디에도 보여 주지 않는다.
  function cleanKey(key) {
    var s = String(key || '').replace(/[\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF\u00AD]/g, '');
    s = s.replace(/[\uFF01-\uFF5E]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
    s = s.replace(/\u00A0/g, ' ').trim().replace(/^["'`\u201C\u201D\u2018\u2019<]+|["'`\u201C\u201D\u2018\u2019>,;]+$/g, '').trim();
    s = s.replace(/^(?:api[_ -]?key|key|GEMINI_API_KEY|GOOGLE_API_KEY)\s*[:=]\s*/i, '').trim();
    return s;
  }
  function keyProblem(key) {
    var s = cleanKey(key);
    if (/\s/.test(s)) return '키에 공백이나 줄바꿈이 있습니다. 키만 한 줄로 붙여 넣으세요.';
    if (s.length < 20) return '키가 너무 짧습니다. Google AI Studio에서 복사한 키 전체를 붙여 넣으세요.';
    if (s.length > 200) return '키가 너무 깁니다. API 키만 붙여 넣으세요.';
    if (!/^[A-Za-z0-9._\-]+$/.test(s)) return '키에 쓸 수 없는 문자(한글·기호 등)가 섞여 있습니다. Google AI Studio의 키 복사 버튼으로 다시 복사해 붙여 넣으세요.';
    return '';
  }

  function pick(o, keys) {
    if (!o) return '';
    for (var i = 0; i < keys.length; i++) {
      if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]];
    }
    return '';
  }
  function money(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? Math.round(v) : null;
    var s = String(v).replace(/[,\s원₩]/g, '');
    if (!s) return null;
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n) : null;
  }
  function qtyOf(v) {
    if (v == null || v === '') return 0;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[,\s]/g, ''));
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n * 1000) / 1000;
  }
  function clip(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) : s; }
  function normName(s) {
    return String(s || '').toLowerCase()
      .replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사|합자회사|\(\s*합\s*\)|\(\s*사\s*\)|사단법인|재단법인/g, '')
      .replace(/[^0-9a-z가-힣]/g, '');
  }
  function brnDigits(v) { return String(v || '').replace(/\D/g, '').slice(0, 10); }
  function brnFmt(v) { var d = brnDigits(v); return d.length > 5 ? d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5) : d.length > 3 ? d.slice(0, 3) + '-' + d.slice(3) : d; }
  function brnOk(d) {
    d = brnDigits(d);
    if (!/^\d{10}$/.test(d)) return false;
    var w = [1, 3, 7, 1, 3, 7, 1, 3, 5], s = 0, i;
    for (i = 0; i < 9; i++) s += (+d[i]) * w[i];
    s += Math.floor((+d[8]) * 5 / 10);
    return (10 - s % 10) % 10 === +d[9];
  }
  function live(list) { return (list || []).filter(function (p) { return p && p.st !== 'void'; }); }
  function nameClose(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    var short = a.length <= b.length ? a : b, long = a.length <= b.length ? b : a;
    if (short.length < 2 || long.indexOf(short) < 0) return false;
    return short.length >= long.length * 0.5;
  }
  function matchOne(cands) { return cands.length === 1 ? cands[0] : null; }
  function matchPartner(name, brn, partners) {
    var list = live(partners), d = brnDigits(brn), n = normName(name);
    if (d.length === 10) {
      var byBrn = list.filter(function (p) { return brnDigits(p.brn) === d; });
      if (byBrn.length === 1) return {match: byBrn[0], how: 'brn'};
      if (byBrn.length > 1) return {match: null, how: 'brn-many'};
    }
    if (n.length < 2) return {match: null, how: ''};
    var exact = list.filter(function (p) { return normName(p.name) === n; });
    if (exact.length === 1) return {match: exact[0], how: 'name'};
    if (exact.length > 1) return {match: null, how: 'name-many'};
    var fuzzy = list.filter(function (p) { return nameClose(normName(p.name), n); });
    var one = matchOne(fuzzy);
    return one ? {match: one, how: 'fuzzy'} : {match: null, how: fuzzy.length > 1 ? 'fuzzy-many' : ''};
  }
  function matchProduct(name, spec, products) {
    var list = live(products), n = normName(name), specN = normName(spec);
    if (!n) return {match: null, how: ''};
    if (specN) {
      var both = list.filter(function (p) { return normName(p.name) === n && normName(p.spec) === specN; });
      if (both.length === 1) return {match: both[0], how: 'name-spec'};
    }
    var exact = list.filter(function (p) { return normName(p.name) === n; });
    if (exact.length === 1) return {match: exact[0], how: 'name'};
    if (exact.length > 1) return {match: null, how: 'name-many'};
    var fuzzy = list.filter(function (p) { return nameClose(normName(p.name), n); });
    var one = matchOne(fuzzy);
    return one ? {match: one, how: 'fuzzy'} : {match: null, how: fuzzy.length > 1 ? 'fuzzy-many' : ''};
  }
  function calcLine(qty, price, vat) {
    var amt = Number(qty) * Number(price), sup, tax;
    if (!isFinite(amt)) amt = 0;
    if (vat === 'in') { sup = Math.round(amt / 1.1); tax = Math.round(amt) - sup; }
    else if (vat === 'none') { sup = Math.round(amt); tax = 0; }
    else { sup = Math.round(amt); tax = Math.floor(sup * 0.1); }
    return {sup: sup, tax: tax};
  }
  function sumLines(lines, vat) {
    var s1 = 0, s2 = 0;
    (lines || []).forEach(function (l) { var c = calcLine(l.qty, l.price, vat); s1 += c.sup; s2 += c.tax; });
    return {supply: s1, tax: s2, total: s1 + s2};
  }
  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return '';
    var p = s.split('-'), y = +p[0], m = +p[1], d = +p[2];
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
    return s;
  }
  function guessVat(data, lines) {
    var mode = String(pick(data, ['vatMode', 'vat', '부가세']) || '').toLowerCase();
    if (mode === '별도' || mode === 'ex') return 'ex';
    if (mode === '포함' || mode === 'in') return 'in';
    if (mode === '면세' || mode === 'none') return 'none';
    var supply = money(pick(data, ['supply', '공급가액']));
    var tax = money(pick(data, ['tax', '세액']));
    var total = money(pick(data, ['total', '합계', '합계금액']));
    if (tax === 0 && supply != null && total != null && Math.abs(total - supply) <= 1) return 'none';
    var base = 0;
    lines.forEach(function (l) { base += Number(l.qty) * Number(l.price); });
    if (total != null && base && Math.abs(Math.round(base) - total) <= 1 && tax > 0) return 'in';
    return 'ex';
  }
  function parseModelJson(text) {
    var s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    if (!s) return {ok: false, reason: 'empty'};
    try { return {ok: true, data: JSON.parse(s)}; }
    catch (e) { return {ok: false, reason: 'badjson'}; }
  }
  function textFromResponse(j) {
    if (!j || typeof j !== 'object') return {ok: false, reason: 'badjson'};
    var block = j.promptFeedback && j.promptFeedback.blockReason;
    var cands = j.candidates || [];
    if (!cands.length) return {ok: false, reason: block ? 'blocked' : 'empty'};
    var parts = ((cands[0].content || {}).parts) || [];
    var t = parts.map(function (p) { return p && p.text || ''; }).join('');
    var parsed = parseModelJson(t);
    if (!parsed.ok && block) return {ok: false, reason: 'blocked'};
    return parsed;
  }
  function lineOf(raw) {
    var name = clip(pick(raw, ['name', '품명', '품목', '품목명']), 200);
    if (!name) return null;
    var spec = clip(pick(raw, ['spec', '규격']), 120);
    var qty = qtyOf(pick(raw, ['qty', '수량']));
    var price = money(pick(raw, ['price', '단가']));
    var supply = money(pick(raw, ['supply', '공급가액']));
    if (price == null && supply != null && qty > 0) price = Math.round(supply / qty);
    if (price == null) price = 0;
    if (!qty && (price || supply)) qty = 1;
    return {name: name, spec: spec, qty: qty, price: price, supply: supply, tax: money(pick(raw, ['tax', '세액']))};
  }
  function draftFromModel(data, masters, docType) {
    masters = masters || {};
    var warnings = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {readable: false, date: '', vat: 'ex', partner: null, lines: [], docTotals: {supply: null, tax: null, total: null}, calc: {supply: 0, tax: 0, total: 0}, warnings: [MSG.badjson], mismatch: false};
    }
    var readable = data.readable !== false && data.readable !== 'false';
    var rawLines = data.lines || data.items || data['품목'] || [];
    if (!Array.isArray(rawLines)) rawLines = [];
    var lines = [];
    rawLines.forEach(function (raw) { var l = lineOf(raw || {}); if (l) lines.push(l); });
    if (lines.length > MAX_LINES) { lines = lines.slice(0, MAX_LINES); warnings.push('품목이 많아 ' + MAX_LINES + '줄까지만 채웠습니다.'); }
    if (data.readable === false || data.readable === 'false') readable = false;
    if (!lines.length && !pick(data, ['partnerName', '거래처', '상호']) && money(pick(data, ['total', '합계'])) == null) readable = false;
    var date = validDate(String(pick(data, ['date', '날짜', '거래일']) || '').slice(0, 10));
    if (!date && pick(data, ['date', '날짜'])) warnings.push('날짜를 읽지 못했습니다. 날짜 칸을 확인하세요.');
    var pname = clip(pick(data, ['partnerName', '거래처', '상호']), 60);
    var pbrn = brnDigits(pick(data, ['partnerBrn', '사업자번호', '사업자등록번호']));
    var pm = matchPartner(pname, pbrn, masters.partners);
    var partner = null;
    if (pname || pbrn) {
      partner = {
        name: pm.match ? pm.match.name : pname,
        brn: pbrn.length === 10 && brnOk(pbrn) ? brnFmt(pbrn) : '',
        brnRaw: pbrn,
        brnOk: pbrn.length === 10 ? brnOk(pbrn) : false,
        match: pm.match ? {id: pm.match.id, name: pm.match.name} : null,
        isNew: !pm.match && !!pname,
        how: pm.how
      };
      if (pm.how === 'brn-many' || pm.how === 'name-many' || pm.how === 'fuzzy-many') warnings.push('비슷한 거래처가 여러 곳입니다. 거래처를 직접 고르세요.');
      if (pbrn && pbrn.length === 10 && !brnOk(pbrn)) warnings.push('사업자번호가 검증되지 않습니다. 저장 전에 확인하세요.');
      else if (pbrn && pbrn.length && pbrn.length !== 10) warnings.push('사업자번호 자릿수를 확인하세요.');
    } else warnings.push('거래처를 읽지 못했습니다. 거래처를 직접 고르세요.');
    lines.forEach(function (l) {
      var im = matchProduct(l.name, l.spec, masters.products);
      l.product = {match: im.match ? {id: im.match.id, name: im.match.name} : null, isNew: !im.match, how: im.how};
      if (!l.qty) warnings.push('"' + l.name + '" 수량이 비어 있습니다.');
      if (l.supply != null && l.qty && Math.abs(Math.round(l.qty * l.price) - l.supply) > 1) warnings.push('"' + l.name + '" 공급가액이 수량×단가와 다릅니다. 칸에는 수량×단가를 넣습니다.');
    });
    var vat = guessVat(data, lines);
    var calc = sumLines(lines, vat);
    var docTotals = {supply: money(pick(data, ['supply', '공급가액'])), tax: money(pick(data, ['tax', '세액'])), total: money(pick(data, ['total', '합계', '합계금액']))};
    var mismatch = false;
    if (docTotals.total != null && Math.abs(calc.total - docTotals.total) > 1) {
      mismatch = true;
      warnings.push('줄 합계 ' + calc.total + '원과 문서 합계 ' + docTotals.total + '원이 다릅니다. 저장 전에 수량·단가를 확인하세요.');
    }
    if (!readable) warnings.unshift(MSG.unread);
    return {readable: readable, date: date, vat: vat, partner: partner, lines: lines, docTotals: docTotals, calc: calc, warnings: warnings, mismatch: mismatch, docType: docType || ''};
  }
  function draftFromResponse(apiJson, masters, docType) {
    var parsed = textFromResponse(apiJson);
    if (!parsed.ok) {
      var msg = parsed.reason === 'blocked' ? MSG.unread : MSG.badjson;
      return {readable: false, date: '', vat: 'ex', partner: null, lines: [], docTotals: {supply: null, tax: null, total: null}, calc: {supply: 0, tax: 0, total: 0}, warnings: [msg], mismatch: false, error: parsed.reason};
    }
    return draftFromModel(parsed.data, masters, docType);
  }
  function sheetCells(draft) {
    var cells = [];
    if (!draft) return cells;
    cells.push(draft.date || '', draft.vat || '');
    if (draft.partner) {
      cells.push(draft.partner.name || '', draft.partner.brn || '');
      if (draft.partner.match) cells.push(draft.partner.match.id || '');
    }
    (draft.lines || []).forEach(function (l) {
      cells.push(l.name || '', l.spec || '', String(l.qty), String(l.price));
      if (l.product && l.product.match) cells.push(l.product.match.id || '');
    });
    return cells;
  }
  function serverEventPayload(e, k) {
    return {t: 'ledger', e: String(e || ''), k: k == null ? '' : String(k)};
  }
  function mimeOf(file) {
    var name = String(file && file.name || '');
    var type = String(file && file.type || '').toLowerCase();
    if (type === 'image/jpg') type = 'image/jpeg';
    var ok = { 'image/jpeg': 1, 'image/png': 1, 'image/heic': 1, 'image/heif': 1, 'application/pdf': 1 };
    if (ok[type]) return type;
    var n = name.toLowerCase();
    if (/\.jpe?g$/.test(n)) return 'image/jpeg';
    if (/\.png$/.test(n)) return 'image/png';
    if (/\.heic$/.test(n)) return 'image/heic';
    if (/\.heif$/.test(n)) return 'image/heif';
    if (/\.pdf$/.test(n)) return 'application/pdf';
    return '';
  }
  function bufToB64(buf) {
    var bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    var s = '', CHUNK = 0x8000, i;
    for (i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
    return btoa(s);
  }
  function geminiRequest(opts) {
    opts = opts || {};
    var hint = DOC_HINT[opts.docType] || '거래 문서. 상대 거래처만 적는다.';
    var our = clip(opts.ourName || '', 60);
    var prompt = '한국 사업자의 거래명세서·영수증·견적서·발주서에서 칸만 읽어 JSON으로 돌려라.\n'
      + '문서 종류: ' + hint + '\n'
      + (our ? '우리 회사(상대가 아님): ' + our + '\n' : '')
      + '규칙: 문서에 없는 상호·금액은 만들지 마라. 날짜는 YYYY-MM-DD. 금액은 원 단위 숫자. 글자를 읽을 수 없으면 readable=false, lines=[].';
    return {
      url: GEMINI_ORIGIN + '/v1beta/models/' + GEMINI_MODEL + ':generateContent',
      headers: {'content-type': 'application/json', 'x-goog-api-key': String(opts.key || '')},
      body: {
        contents: [{parts: [{text: prompt}, {inlineData: {mimeType: opts.mime || 'application/pdf', data: opts.dataB64 || ''}}]}],
        generationConfig: {temperature: 0, maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: SCHEMA}
      }
    };
  }
  function stripKey(text, key) {
    var s = String(text || '');
    if (key) s = s.split(String(key)).join('');
    return s;
  }
  function classify(status, bodyText, key) {
    var low = stripKey(bodyText, key).toLowerCase();
    var statusN = Number(status) || 0;
    if (statusN === 429 || low.indexOf('resource_exhausted') >= 0 || low.indexOf('quota') >= 0 || low.indexOf('rate limit') >= 0) return {code: 'quota', message: MSG.quota};
    if (statusN === 401 || statusN === 403 || (statusN === 400 && (low.indexOf('api key') >= 0 || low.indexOf('api_key') >= 0 || low.indexOf('permission') >= 0))) return {code: 'key', message: MSG.key};
    if (statusN === 0) return {code: 'net', message: MSG.net};
    if (statusN === 400) return {code: 'badfile', message: MSG.badfile};
    if (statusN >= 500) return {code: 'down', message: MSG.down};
    return {code: 'other', message: MSG.other};
  }
  function postJson(req, fetchFn, ms) {
    var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ac ? setTimeout(function () { ac.abort(); }, ms || 60000) : null;
    return Promise.resolve().then(function () {
      return fetchFn(req.url, {method: 'POST', headers: req.headers, body: JSON.stringify(req.body), signal: ac ? ac.signal : undefined});
    }).then(function (r) {
      return r.text().then(function (t) { return {status: r.status, ok: !!r.ok, text: t}; });
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return {status: 0, ok: false, text: '', abort: true};
      return {status: 0, ok: false, text: '', network: true};
    }).then(function (res) { if (timer) clearTimeout(timer); return res; });
  }
  function runFill(opts) {
    opts = opts || {};
    var req = geminiRequest(opts);
    return postJson(req, opts.fetchFn, opts.timeoutMs).then(function (res) {
      var sheetSafe = function (draft) { return {request: publicReq(req), sheet: sheetCells(draft), server: serverEventPayload('doc', '')}; };
      if (res.abort) return {ok: false, error: {code: 'abort', message: MSG.abort}, request: publicReq(req), sheet: [], server: serverEventPayload('doc', '')};
      if (!res.ok) {
        var err = classify(res.status, res.text, opts.key);
        if (res.network) err = {code: 'net', message: MSG.net};
        return {ok: false, error: err, request: publicReq(req), sheet: [], server: serverEventPayload('doc', '')};
      }
      var api;
      try { api = JSON.parse(res.text); }
      catch (e) { return {ok: false, error: {code: 'badjson', message: MSG.badjson}, request: publicReq(req), sheet: [], server: serverEventPayload('doc', '')}; }
      var draft = draftFromResponse(api, opts.masters || {partners: [], products: []}, opts.docType);
      var pack = sheetSafe(draft);
      pack.draft = draft;
      if (!draft.readable) return {ok: false, error: {code: 'unread', message: MSG.unread}, draft: draft, request: pack.request, sheet: pack.sheet, server: pack.server};
      pack.ok = true;
      return pack;
    });
  }
  // 사업자등록증 읽기 (2026-11-19): 상호·등록번호·대표·주소·업태·종목·개업일. 사용자 키로 Google Gemini에 직접 보낸다.
  var BIZ_SCHEMA = {type: 'OBJECT', properties: {readable: {type: 'BOOLEAN'}, name: {type: 'STRING'}, brn: {type: 'STRING'}, ceo: {type: 'STRING'}, addr: {type: 'STRING'}, biz: {type: 'STRING'}, item: {type: 'STRING'}, open: {type: 'STRING'}}, required: ['readable']};
  function bizRequest(opts) {
    var prompt = '한국 사업자등록증(또는 사업자등록증명원) 사진·PDF에서 칸만 읽어 JSON으로 돌려라.\n'
      + 'name=상호(법인명/단체명), brn=등록번호(000-00-00000), ceo=대표자(성명), addr=사업장 소재지, biz=업태(여러 개면 쉼표), item=종목(여러 개면 쉼표), open=개업연월일(YYYY-MM-DD).\n'
      + '규칙: 문서에 없는 값은 빈 문자열. 지어내지 마라. 본점 소재지보다 사업장 소재지를 쓴다. 사업자등록증이 아니거나 읽을 수 없으면 readable=false.';
    return {
      url: GEMINI_ORIGIN + '/v1beta/models/' + GEMINI_MODEL + ':generateContent',
      headers: {'content-type': 'application/json', 'x-goog-api-key': String(opts.key || '')},
      body: {contents: [{parts: [{text: prompt}, {inlineData: {mimeType: opts.mime || 'image/jpeg', data: opts.dataB64 || ''}}]}],
        generationConfig: {temperature: 0, maxOutputTokens: 1024, responseMimeType: 'application/json', responseSchema: BIZ_SCHEMA}}
    };
  }
  function runBiz(opts) {
    opts = opts || {};
    var req = bizRequest(opts);
    return postJson(req, opts.fetchFn, opts.timeoutMs || 45000).then(function (res) {
      if (res.abort) return {ok: false, error: {code: 'abort', message: MSG.abort}};
      if (!res.ok) { var err = res.network ? {code: 'net', message: MSG.net} : classify(res.status, res.text, opts.key); return {ok: false, error: err}; }
      var tr;
      try { tr = textFromResponse(JSON.parse(res.text)); } catch (e) { return {ok: false, error: {code: 'badjson', message: MSG.badjson}}; }
      var data = tr && tr.ok ? tr.data : null;
      if (!data || data.readable === false) return {ok: false, error: {code: 'unread', message: MSG.unread}};
      var o = {name: clip(data.name, 60), ceo: clip(data.ceo, 30), addr: clip(data.addr, 120), biz: clip(data.biz, 40), item: clip(data.item, 60), open: validDate(data.open) ? data.open : ''};
      var d = brnDigits(data.brn); o.brn = d.length === 10 ? brnFmt(d) : '';
      return {ok: true, data: o};
    });
  }
  function publicReq(req) {
    return {url: req.url, headerNames: Object.keys(req.headers || {}), body: req.body};
  }
  function ping(key, fetchFn) {
    var url = GEMINI_ORIGIN + '/v1beta/models/' + GEMINI_MODEL;
    return Promise.resolve().then(function () {
      return fetchFn(url, {method: 'GET', headers: {'x-goog-api-key': String(key || '')}});
    }).then(function (r) {
      return r.text().then(function (t) {
        if (r.ok) return {ok: true, message: '연결되었습니다. 모델 ' + GEMINI_MODEL + ' 을 쓸 수 있습니다.', url: url};
        if (r.status === 404) return {ok: false, message: '이 모델(' + GEMINI_MODEL + ')을 이 키로 쓸 수 없습니다. Google AI Studio에서 키와 무료 등급을 확인해 주세요.', url: url};
        var err = classify(r.status, t, key);
        return {ok: false, message: err.message, url: url};
      });
    }).catch(function () { return {ok: false, message: MSG.net, url: url}; });
  }

  return {
    GEMINI_MODEL: GEMINI_MODEL,
    GEMINI_ORIGIN: GEMINI_ORIGIN,
    KEY_NAME: KEY_NAME,
    MAX_BYTES: MAX_BYTES,
    NOTICE: NOTICE,
    LIMIT_NOTE: LIMIT_NOTE,
    NOKEY_MSG: NOKEY_MSG,
    MSG: MSG,
    SCHEMA: SCHEMA,
    readKey: readKey,
    hasKey: hasKey,
    saveKey: saveKey,
    forgetKey: forgetKey,
    keyProblem: keyProblem,
    cleanKey: cleanKey,
    normName: normName,
    brnOk: brnOk,
    matchPartner: matchPartner,
    matchProduct: matchProduct,
    calcLine: calcLine,
    parseModelJson: parseModelJson,
    draftFromModel: draftFromModel,
    draftFromResponse: draftFromResponse,
    sheetCells: sheetCells,
    serverEventPayload: serverEventPayload,
    mimeOf: mimeOf,
    bufToB64: bufToB64,
    geminiRequest: geminiRequest,
    classify: classify,
    runFill: runFill,
    runBiz: runBiz,
    bizRequest: bizRequest,
    ping: ping
  };
});
