// ---- blog: src/blog/blog.js — 도구박스 블로그 (/blog/). 2026-10-16 Claude ----
// 저장: KV 바인딩 BLOG (키: idx · post:<id> · topics · cfg · log · models)
// 글쓰기: Worker Secret GEMINI_API_KEY (선택 변수 GEMINI_MODEL). 바쁘면(429·5xx) 다른 Gemini 모델로 넘어간다.
// 일정: Worker Cron (예: "15 22,1,4,8 * * *" = 07:15·10:15·13:15·17:15 KST). 하루 편수는 BLOG_DAILY_POSTS(기본 2, 최대 4) 또는 관리 화면. 슬롯에 나눠 쓰고, 채웠으면 건너뜀.
// 공개: 기본은 '운영자 승인 후 공개'(/admin/blog/). 자동 공개를 켜도 숫자(금액·요율·기한)가 든 글은 승인 대기.
// BLOG_QUALITY=1 이면 검색의도→개요→초안→자기검토→재작성→점수. 기준을 넘을 때만 자동 공개하고, 남으면 보류하고 알린다. 끄면 아래 기존 경로 그대로.
// BLOG_CAPTURE=1 이고 BROWSER·R2·BLOG_IMAGES_PUBLIC 가 있을 때만 공식 화면을 한 세션에서 캡처한다. 없으면 사진·단계 그림 그대로.
// 사진: Secret PEXELS_API_KEY / UNSPLASH_ACCESS_KEY / PIXABAY_API_KEY 중 있는 것으로 글마다 사진 3장. 작가·출처 표기, 같은 사진 재사용 안 함.
// 바인딩·키가 없으면 /blog/는 '준비 중'(noindex)만 보여 주고 아무것도 호출하지 않는다.
const BLOG_MAX_POSTS = 400;
const BLOG_PER_DAY = 2;
// 2026-11-18 사용자 결정(점검15): 자동 글은 주 3편·하루 1편까지. 공개 기준 강화(3,000자·같은 제목 틀·상투어·확인 안 된 단정).
const BLOG_WEEKLY = 3;
// 2026-11-29 사용자 결정: 자동 공개 분량 3,000자 → 2,500자(공백 제외). 숫자 글은 공식 출처가 있으면 예시 없이도 통과(quality.mjs bVerifyNumbers).
const BLOG_PUB_MIN_CHARS = 2500;
const BLOG_CLICHE = /(중요합니다|손쉽게|간편하게|다양한|효율적으로|효율적인|필수적|완벽하게|한눈에)/g;
const BLOG_STYLE_RULE = '확인하지 않은 일을 단정하지 않는다(예: "채용 시스템이 자동으로 오류를 낸다" 대신 "제출처에 따라 열리지 않을 수 있다"). "중요합니다·손쉽게·간편하게·다양한·효율적" 같은 상투어는 글 전체에서 3번 이하. 다른 글과 같은 제목 틀("[서류명] PDF [작업] 방법")을 피하고, 이 주제에만 있는 상황·예시를 넣는다. 본문은 3,000자 이상(공개 기준 2,500자).';
function bWeeklyCap(env, cfg) { const n = parseInt((cfg && cfg.weekly) || (env && env.BLOG_WEEKLY_POSTS) || BLOG_WEEKLY, 10); return Number.isFinite(n) && n >= 1 && n <= 14 ? n : BLOG_WEEKLY; }
function bWeekCount(idx, today) {
  const from = new Date(Date.parse(today + 'T00:00:00Z') - 6 * 86400e3).toISOString().slice(0, 10);
  // 2026-11-29: 주 한도는 '자동으로 쓴 글'만 센다 — 보류(hold, 공개 안 됨)와 초안 통로(ingest)로 들어온 글은 빼서, 실패한 글이 한 주를 막지 않게 한다.
  return idx.filter(x => x.status !== 'trash' && x.status !== 'hold' && x.model !== 'ingest' && x.created && x.created.slice(0, 10) >= from && x.created.slice(0, 10) <= today).length;
}
// 제목 틀: 'PDF' 뒤의 작업 말이 기존 공개 글과 같으면 같은 틀로 본다 (서류 이름만 바꾼 글 방지)
function bTitleFrame(t) { const m = String(t || '').replace(/\s+/g, ' ').match(/PDF\s*(.*)$/i); return m ? m[1].replace(/[^가-힣a-z0-9]/gi, '') : ''; }
// 같은 제목 틀(예: "[서류명] PDF 용량 줄이기")의 공개 글이 있으면 그 제목을 돌려준다 (bPubGate 와 같은 기준)
function bFrameClash(title, idx) {
  const fr = bTitleFrame(title);
  if (!fr || fr.length < 4) return '';
  const same = (idx || []).find(x => x.status === 'pub' && x.title !== title && bTitleFrame(x.title) && bSim(bTitleFrame(x.title), fr) >= 0.6);
  return same ? String(same.title) : '';
}
function bPubGate(art, chars, idx) {
  const why = [];
  if ((chars || 0) < BLOG_PUB_MIN_CHARS) why.push('본문 ' + (chars || 0) + '자(자동 공개는 ' + BLOG_PUB_MIN_CHARS + '자 이상)');
  const text = [art.title, art.desc].concat(art.summary || [], ...(art.sections || []).map(x => [x.h2].concat(x.p || [], x.steps || [], [x.tip || ''])), ...(art.faq || []).map(f => [f.q, f.a])).join(' ');
  const cl = (text.match(BLOG_CLICHE) || []).length;
  if (cl > 3) why.push('상투어 ' + cl + '번(3번까지)');
  const fr = bTitleFrame(art.title);
  if (fr && fr.length >= 4) { const same = bFrameClash(art.title, idx); if (same) why.push('같은 제목 틀: ' + same.slice(0, 30)); }
  return why;
}
const BLOG_CAT_SLUG = {'서류·민원': 'documents', 'PDF·문서': 'pdf', '사진·이미지': 'photo', '온라인 판매': 'seller', '경제': 'money'};
const bCatOf = slug => Object.keys(BLOG_CAT_SLUG).find(k => BLOG_CAT_SLUG[k] === slug) || '';
const BLOG_DEFAULT_MODEL = 'gemini-3.6-flash';
const BLOG_CATS = ['서류·민원', 'PDF·문서', '사진·이미지', '온라인 판매', '경제'];
const BLOG_NOTOOL_CATS = ['경제'];   // 도구 연결 없이도 쓸 수 있는 분류
const BLOG_REVIEW_CATS = ['경제'];   // 자동 공개를 켜도 항상 사람 확인 (세금·보험료·연금은 틀리면 피해가 큼)
const BLOGSPOT_FEED = 'https://googooglegle.blogspot.com/feeds/posts/summary?alt=json&max-results=200';   // 기존 블로그스팟 글과 주제가 겹치지 않게
const BLOG_OFFICIAL = ['gov.kr', 'go.kr', 'nhis.or.kr', 'nps.or.kr', '4insure.or.kr', 'safedriving.or.kr', 'kca.go.kr', 'help.naver.com', 'sell.smartstore.naver.com', 'searchad.naver.com', 'datalab.naver.com', 'wing.coupang.com', 'support.google.com', 'support.apple.com', 'helpx.adobe.com', 'hancom.com', 'support.microsoft.com', 'w3.org', 'developer.mozilla.org'];
// 분류별로 쓸 수 있는 공식 출처(프롬프트에 그대로 준다 — 목록에 없는 주소는 bOfficial에서 버려진다)
const BLOG_SRC_HINT = {'서류·민원': 'https://www.gov.kr/ , https://www.law.go.kr/ , https://www.moel.go.kr/ , https://www.nts.go.kr/ , https://www.hometax.go.kr/ , https://www.iros.go.kr/', 'PDF·문서': 'https://support.microsoft.com/ , https://helpx.adobe.com/ , https://www.hancom.com/ , https://support.google.com/ , https://www.gov.kr/', '사진·이미지': 'https://www.w3.org/ , https://developer.mozilla.org/ , https://support.apple.com/ , https://support.google.com/ , https://www.gov.kr/', '온라인 판매': 'https://sell.smartstore.naver.com/ , https://help.naver.com/ , https://searchad.naver.com/ , https://datalab.naver.com/ , https://wing.coupang.com/', '경제': 'https://www.nts.go.kr/ , https://www.hometax.go.kr/ , https://www.nhis.or.kr/ , https://www.nps.or.kr/ , https://www.4insure.or.kr/ , https://www.moel.go.kr/'};
const BLOG_BAN = /(카지노|토토|도박|성인|대출|카드론|코인|비트코인|가상자산|주식\s?추천|종목\s?추천|질병|증상|치료|복용|다이어트|영양제|불법|해킹|우회|크랙)/;
const BLOG_BAN_BODY = /(카지노|토토|도박|성인용|해킹|크랙|불법\s?다운)/;   // 본문은 좁게 ("대출 서류 제출" 같은 정상 문맥 허용)
const BLOG_NUM = /(\d[\d,.]*\s?(원|만원|억|%|퍼센트|일\s?이내|개월|년\s?이내))/;

const bEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const bKST = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const bJSON = async (env, k, def) => { try { const v = await env.BLOG.get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
const bPut = (env, k, v) => env.BLOG.put(k, JSON.stringify(v));
const bTool = s => BLOG_TOOLS.find(t => t.slug === s);
function bRid() { const a = new Uint8Array(8); crypto.getRandomValues(a); return Array.from(a, x => x.toString(16).padStart(2, '0')).join(''); }

/* ---------- 중복 판정 (2-gram) ---------- */
const B_STOP = ['하는법', '하는방법', '방법', '총정리', '정리', '차이', '조건', '계산', '조회', '신청', '발급', '하는', '받는', '가지', '언제', '해야', '준비물', '절차', '법', '와', '과', '및', '알아보기', '완벽', '가이드', '쉽게', '무료로', '무료', '인터넷', '온라인', '도구박스'];
function bCore(s) {
  const stop = B_STOP.slice().sort((a, b) => b.length - a.length);
  return String(s || '').toLowerCase().replace(/[\s ·,.:;!?'"“”‘’()[\]{}<>~\-_/|0-9—]+/g, ' ').split(' ').filter(Boolean).map(x => {
    for (const st of stop) if (x.length > st.length && x.endsWith(st)) x = x.slice(0, -st.length);
    if (B_STOP.includes(x)) return '';
    return x.replace(/(와|과|을|를|은|는|이|가|의|로|으로|에서|에)$/, '');
  }).filter(x => x.length >= 2).join('');
}
function bGrams(s) { const n = bCore(s), g = new Set(); for (let i = 0; i < n.length - 1; i++) g.add(n.substr(i, 2)); return g; }
function bSim(a, b, jac) {
  const A = bGrams(a), B = bGrams(b); if (!A.size || !B.size) return 0;
  let i = 0; for (const x of A) if (B.has(x)) i++;
  return jac ? i / (A.size + B.size - i) : i / Math.min(A.size, B.size);
}
function bDup(title, own, exist) {
  const A = bGrams(title);
  for (const t of BLOG_TOOLS) {           // 도구 이름 그대로("PDF 합치기 방법")는 도구 페이지와 겹친다
    const S = bGrams(t.short); let i = 0; for (const x of A) if (S.has(x)) i++;
    if (A.size && A.size <= S.size + 1 && i / A.size >= 0.8) return '도구 이름 그대로 ' + t.short;
  }
  for (const t of own) { const s = bSim(title, t); if (s >= 0.7) return '유사 ' + s.toFixed(2) + ' ' + t.slice(0, 24); }
  for (const t of exist) { const s = bSim(title, t, true); if (s >= 0.6) return '도구 페이지와 겹침 ' + t.slice(0, 24); }
  return '';
}

/* ---------- Gemini (대체 모델) ---------- */
function bPickModels(names, primary) {
  const bad = /(image|tts|audio|live|embed|vision|aqa|exp|learnlm|robotics|computer|native|gemma|imagen|veo|lyria|nano|banana|search|deep-research|thinking)/i;
  const seen = new Set();
  const c = names.filter(n => { if (!n || seen.has(n) || n === primary) return false; seen.add(n); return /^gemini-\d+(\.\d+)?-(flash|pro)/.test(n) && !bad.test(n); });
  const ver = n => { const m = n.match(/^gemini-(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
  const rank = n => (/-pro/.test(n) ? 4 : /lite/.test(n) ? 2 : 0) + (/preview|latest|\d{2}-\d{2}$/.test(n) ? 1 : 0);
  return c.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a) || a.length - b.length || (a < b ? -1 : 1));
}
async function bModels(env) {
  const primary = env.GEMINI_MODEL || BLOG_DEFAULT_MODEL;
  const m = await bJSON(env, 'models', null);
  if (m && Date.now() - m.at < 6 * 3600e3) return [primary].concat(m.list);
  let list = [];
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {headers: {'x-goog-api-key': env.GEMINI_API_KEY}});
    if (r.ok) { const d = await r.json(); list = bPickModels((d.models || []).filter(x => (x.supportedGenerationMethods || []).includes('generateContent')).map(x => String(x.name).replace(/^models\//, '')), primary); }
  } catch (e) {}
  if (list.length) await bPut(env, 'models', {at: Date.now(), list});
  return [primary].concat(list);
}
// Gemini 호출 주소. CF_ACCOUNT_ID·AI_GATEWAY_ID가 있으면 Cloudflare AI Gateway(요청·오류·토큰 기록)를 거치고,
// direct=true(재시도)이거나 설정이 없으면 Google로 바로 간다. 키는 그대로 우리 키(x-goog-api-key)라 Cloudflare 과금 없음.
function gmUrl(env, path, direct) {
  const a = env && env.CF_ACCOUNT_ID, g = env && env.AI_GATEWAY_ID;
  return (!direct && a && g) ? 'https://gateway.ai.cloudflare.com/v1/' + a + '/' + g + '/google-ai-studio/v1beta/' + path
    : 'https://generativelanguage.googleapis.com/v1beta/' + path;
}
// 무료 OpenAI 호환 AI 차례로(2026-12-09): Groq → OpenRouter(:free). (GitHub Models 는 2026-07-30 서비스 종료로 2026-12-14 제거) 키가 있는 것만, 키는 헤더로만.
// Gemini가 막혔을 때 Workers AI 전에 쓴다. 모두 실패하면 null.
const FREE_OAI = [
  ['groq', 'GROQ_API_KEY', 'https://api.groq.com/openai/v1/chat/completions', 'llama-3.3-70b-versatile'],
  ['openrouter', 'OPENROUTER_API_KEY', 'https://openrouter.ai/api/v1/chat/completions', 'meta-llama/llama-3.3-70b-instruct:free'],
];
// 2026-12-09 사장님: 무료 AI 는 쓸 때마다 시작 AI 가 1→2→3… 순환. 카운터는 BLOG KV 'free_ai_rr'(없으면 0 = Gemini 부터).
async function freeAiRR(env) {
  try { const kv = env && env.BLOG; if (!kv) return 0; const n = parseInt((await kv.get('free_ai_rr')) || '0', 10) || 0; await kv.put('free_ai_rr', String(n + 1)); return n; }
  catch (e) { return 0; }
}
function rrOrder(list, n) { if (!list.length) return []; const k = ((n % list.length) + list.length) % list.length; return list.slice(k).concat(list.slice(0, k)); }
async function freeOaiChat(env, system, prompt, maxTokens, log, timeoutMs, only) {
  for (const [name, keyName, url, model] of FREE_OAI) {
    if (only && name !== only) continue;
    const key = env && env[keyName];
    if (!key) continue;
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeoutMs || 90000);
    try {
      const r = await fetch(url, {method: 'POST', signal: ac.signal, headers: {'content-type': 'application/json', authorization: 'Bearer ' + key},
        body: JSON.stringify({model, temperature: 0.5, max_tokens: maxTokens || 4096, messages: [{role: 'system', content: system}, {role: 'user', content: prompt}]})});
      if (!r.ok) { if (log) log.push(name + ' HTTP ' + r.status); continue; }
      const j = await r.json(), txt = ((((j.choices || [])[0] || {}).message || {}).content) || '';
      if (txt) { if (log) log.push('Gemini 실패 → ' + name); return {text: txt, model: name + ':' + model}; }
      if (log) log.push(name + ' 빈 응답');
    } catch (e) { if (log) log.push(name + ' ' + (e.name === 'AbortError' ? '시간 초과' : String(e).slice(0, 60))); }
    finally { clearTimeout(timer); }
  }
  return null;
}
async function bGeminiOnly(env, prompt, log) {
  const models = (await bModels(env)).slice(0, 3);
  let last = '', gwOff = false;
  models: for (let i = 0; i < models.length; i++) {
    for (let t = 0; t < 2; t++) {
      if (i || t) await new Promise(r => setTimeout(r, t ? 20000 : 8000));
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 100000);
      try {
        const r = await fetch(gmUrl(env, 'models/' + models[i] + ':generateContent', gwOff || t > 0), {
          method: 'POST', signal: ac.signal, headers: {'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY},
          body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {temperature: 0.6, maxOutputTokens: 8192, responseMimeType: 'application/json'}})});
        if (r.ok) {
          const j = await r.json(), txt = (((((j.candidates || [])[0] || {}).content || {}).parts || [])[0] || {}).text || '';
          if (txt) { log.push('모델 ' + models[i]); return {text: txt, model: models[i]}; }
          last = models[i] + ' 빈 응답';
        } else {
          last = models[i] + ' HTTP ' + r.status;
          if (!gwOff && t === 0 && env.AI_GATEWAY_ID && [400, 401, 403, 404].includes(r.status)) { gwOff = true; log.push('게이트웨이 ' + r.status + ' → Google 직접 호출'); t = -1; continue; }   // 게이트웨이 설정 문제면 직접 호출로 같은 모델 다시
          if (r.status === 404 || r.status === 400) break;               // 이 모델은 못 씀 → 다음 모델
          if (![429, 500, 502, 503, 504].includes(r.status)) throw new Error('Gemini ' + last);
        }
      } catch (e) {
        if (String(e).startsWith('Error: Gemini')) { last = String(e.message || e).replace(/^Gemini /, ''); break models; }   // 키·권한 오류 → 재시도 없이 예비 모델로
        last = models[i] + ' ' + (e.name === 'AbortError' ? '시간 초과' : String(e).slice(0, 80));
      } finally { clearTimeout(timer); }
      log.push('재시도: ' + last);
    }
  }
  throw new Error('Gemini ' + last);
}
const B_SYS = '너는 한국어 편집자다. 사용자가 요청한 형식의 JSON 하나만 출력한다. 설명 문장이나 코드 블록 표시는 쓰지 않는다.';
async function bGemini(env, prompt, log) {
  // 무료 AI 순환: Gemini · Groq · OpenRouter · GitHub Models · Workers AI 중 시작 AI 가 쓸 때마다 한 칸씩, 실패하면 다음.
  // 품질은 AI 마다 다를 수 있어 글 검수(점수·숫자 검증)를 그대로 통과해야만 공개된다.
  const steps = [];
  if (env.GEMINI_API_KEY) steps.push(['gemini', () => bGeminiOnly(env, prompt, log)]);
  for (const [name, keyName] of FREE_OAI) if (env[keyName]) steps.push([name, async () => { const o = await freeOaiChat(env, B_SYS, prompt, 4096, log, undefined, name); if (!o) throw new Error(name + ' 실패'); return o; }]);
  if (env.WAI_FALLBACK !== '0' && env.AI && typeof env.AI.run === 'function' && typeof iaiRun === 'function') {
    steps.push(['workers-ai', async () => { const w = await iaiRun(env, 'draft', [{role: 'system', content: B_SYS}, {role: 'user', content: prompt}], 4096); return {text: w.text, model: 'workers-ai:' + w.model}; }]);
  }
  const n = await freeAiRR(env);
  let last = '';
  for (const [name, run] of rrOrder(steps, n)) {
    try { const r = await run(); log.push('무료 AI 순환 ' + name); return r; }
    catch (e) { last += (last ? ' / ' : '') + String((e && (e.code || e.message)) || e).slice(0, 120); }
  }
  throw new Error('무료 AI 모두 실패: ' + last);
}
const bParseJSON = t => JSON.parse(String(t).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, ''));

/* ---------- 프롬프트 ---------- */
function bToolList() { return BLOG_TOOLS.map(t => '- ' + t.slug + ': ' + t.short + ' — ' + t.desc).join('\n'); }
function bTopicPrompt(existing, n, demand) {
  return ['너는 무료 웹도구 사이트 "도구박스(dogubox.kr)" 블로그의 편집장이다. 다음에 쓸 글 주제 ' + n + '개를 고른다.',
    '', '[분류] ' + BLOG_CATS.join(' / '),
    '- 서류·민원: 공공 서류를 발급·저장·제출하는 실제 절차 (PDF로 저장, 여러 장 합치기, 용량 줄이기, 서명 등과 연결)',
    '- PDF·문서: 문서 변환·편집·제출 실무', '- 사진·이미지: 증명사진·제출용 사진 규격, 용량·크기·형식 맞추기',
    '- 온라인 판매: 스마트스토어·오픈마켓 상품명, 키워드 찾기, 상세페이지 이미지 준비',
    '- 경제: 연말정산·종합소득세·근로장려금·4대보험·국민연금·건강보험료·급여·수당의 조회·신청·증명서 발급 절차 (도구 연결은 있으면 넣고, 없으면 tools를 빈 배열로). 투자 추천·대출·코인은 금지',
    '- 분류를 고루 섞는다 (한 분류에 몰지 않는다).',
    '', '[조건]', '1. 경제를 뺀 분류는 아래 도구 중 최소 1개를 실제로 쓰게 되는 주제만. tools에 그 slug를 넣는다.',
    '2. 1년 내내 검색되는 상시 주제. 특정 연도·명절·뉴스·정책 발표 의존 금지. 제목에 연도 숫자 금지.',
    '3. 사람들이 검색창에 치는 구체적 상황 (예: "등본 PDF 여러 장 하나로 합쳐 제출하는 법").',
    '4. 금지: 건강·질병, 투자 추천, 대출, 도박, 성인, 불법·우회.',
    '5. 도구 이름 그대로("PDF 합치기")만 쓰는 주제는 금지 — 도구 페이지와 겹친다. 상황을 붙인다.',
    '6. 제목 40자 이내, 핵심 검색어를 앞쪽에. [이미 있는 글]과 같거나 겹치는 의도 금지.',
    '', '[도구 목록]', bToolList(),
    ...(demand && demand.length ? ['', '[구글에서 이미 노출되는 검색어 — 이 수요와 가까운 상황을 우선 고른다(같은 글 반복은 금지)]', demand.slice(0, 25).map(q => '- ' + q[0] + ' (노출 ' + q[1] + ', 평균 ' + q[3] + '위)').join('\n')] : []),
    '', '[이미 있는 글]', existing.slice(0, 250).map(t => '- ' + t).join('\n'),
    '', '[출력] JSON만: {"topics":[{"t":"제목","kw":"핵심 검색어","cat":"서류·민원","tools":["pdf-merge"],"why":"누가 어떤 상황에서 검색하는지 한 줄"}]}'].join('\n');
}
function bArticlePrompt(tp, today) {
  return ['너는 한국어 실무 안내글을 쓰는 편집자다. 아래 주제로 도구박스 블로그 글 1편을 쓴다. 오늘은 ' + today + '.',
    '', '[주제] ' + tp.t, '[핵심 검색어] ' + tp.kw, '[분류] ' + tp.cat, '[연결할 도구] ' + tp.tools.join(', '),
    '', '[원칙 — 정확성이 최우선]',
    '1. 확실하지 않은 내용은 쓰지 않는다. 화면 메뉴 이름·버튼 위치처럼 바뀌기 쉬운 것은 "보통", "사이트 개편에 따라 다를 수 있음"으로 표현.',
    '2. 수수료·금액·요율·기한 같은 숫자는 널리 확인된 경우만 쓰고, 바로 뒤에 "(변경될 수 있으니 공식 안내 확인)"을 붙인다. 모르면 숫자 대신 "공식 사이트에서 확인"이라고 쓴다.',
    '3. sources는 아래 [쓸 수 있는 출처]의 첫 화면 주소 중에서만 2~4개 고른다(세부 경로 금지). 목록 밖 주소(블로그·뉴스·다른 회사)는 자동으로 버려지고, 공식 출처가 0개면 글이 공개되지 않는다.',
    '   [쓸 수 있는 출처] ' + (BLOG_SRC_HINT[tp.cat] || BLOG_SRC_HINT['PDF·문서']) + ' (그 밖에 허용: ' + BLOG_OFFICIAL.join(', ') + ')',
    '4. 도구박스 도구를 쓰는 단계는 구체적으로: 도구박스는 파일을 서버에 올리지 않고 브라우저 안에서 처리한다.',
    '5. 과장·광고 문구, 근거 없는 "100%", "무조건" 금지. 존댓말, 짧은 문장.',
    '6. 다른 사이트(정부24·홈택스 등)의 출력·저장·다운로드 방법을 단정하지 않는다. 예: 정부24 문서는 위·변조 방지 출력이라 일반 "PDF로 저장" 프린터가 막힐 수 있다 → "공식 안내에서 전자문서 발급·저장 방법을 확인"으로 쓴다.',
    '7. 유효기간·제출 기한·용량 제한처럼 기관마다 다른 기준은 "제출처마다 다르니 공고문·안내 확인"으로 쓰고, 숫자는 예시로만 든다.',
    '8. ' + BLOG_STYLE_RULE,
    '', '[구성]', '- title: 45자 이내, 핵심 검색어로 시작', '- desc: 80~150자 요약 (검색결과 설명)',
    '- slug: 영문 소문자·숫자·하이픈 3~8단어 (예: merge-resident-registration-pdf)',
    '- summary: 핵심 3줄 (각 60자 이내)', '- sections: 6~7개. 각 {h2, p:[문단 4개, 각 150~300자], steps:[선택, 순서가 있으면 3~6단계], tip:선택 한 문장, tool:선택 도구 slug}. 본문 전체(공백 제외) 3,000자 이상(공개 기준 2,500자)',
    '  첫 섹션은 "어떤 경우에 필요한가", 마지막 섹션은 "자주 하는 실수와 확인할 것"',
    '- faq: 3~5개 {q, a} (a는 60~200자)', '- tools: 연결할 도구 slug 1~3개 (아래 목록에서만)', '- sources: [{name, url}]',
    '- photo_queries: 무료 사진 검색용 영어 검색어 3개 (예: "office documents desk", "laptop paperwork"). 상황을 보여 주는 일반 장면. 상표·로고·글자·특정 인물 금지',
    '', '[도구 목록]', bToolList(),
    '', '[출력] JSON만. 코드펜스 금지. {"title":"","desc":"","slug":"","summary":[],"sections":[],"faq":[],"tools":[],"sources":[],"photo_queries":[]}'].join('\n');
}
function bArticlePromptCapture(tp, today) {
  return bArticlePrompt(tp, today) + '\n\n[화면 캡처 — 공개 페이지만]\n'
    + 'capture_targets 2~3개. 로그인·인증·유튜브 주소는 넣지 않는다. 첫 url에서 같은 브라우저로 click을 순서대로 누른다. expect는 클릭 직후 화면에 보여야 하는 글자.\n'
    + '각 항목: {"url":"https://www.gov.kr/","site":"정부24","click":"민원서비스","expect":"발급","highlight":"민원서비스","desc":"이 화면 설명"}\n'
    + '절차가 없으면 []. steps에는 ①을 쓰지 않는다. JSON에 capture_targets 키를 포함한다.';
}

/* ---------- 검증 ---------- */
function bClean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function bOfficial(u) {
  try { const x = new URL(String(u)); if (x.protocol !== 'https:' && x.protocol !== 'http:') return '';
    const h = x.hostname.toLowerCase(); if (!BLOG_OFFICIAL.some(d => h === d || h.endsWith('.' + d))) return '';
    return 'https://' + h + '/'; } catch (e) { return ''; }
}
function bValidate(a, tp) {
  const issues = [], flags = [];
  const art = {
    title: bClean(a.title, 70), desc: bClean(a.desc, 170),
    slug: String(a.slug || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80),
    summary: (a.summary || []).map(x => bClean(x, 90)).filter(Boolean).slice(0, 4),
    sections: (a.sections || []).map(s => ({h2: bClean(s.h2, 60), p: (s.p || []).map(x => bClean(x, 400)).filter(Boolean).slice(0, 4),
      steps: (s.steps || []).map(x => bClean(x, 160)).filter(Boolean).slice(0, 8), tip: bClean(s.tip, 200), tool: bTool(s.tool) ? s.tool : ''})).filter(s => s.h2 && s.p.length).slice(0, 8),
    faq: (a.faq || []).map(f => ({q: bClean(f.q, 120), a: bClean(f.a, 320)})).filter(f => f.q && f.a).slice(0, 6),
    tools: [...new Set((a.tools || []).concat(tp.tools || []).filter(s => bTool(s)))].slice(0, 3),
    sources: [], cat: BLOG_CATS.includes(tp.cat) ? tp.cat : BLOG_CATS[1], kw: bClean(tp.kw, 40),
    pq: (a.photo_queries || []).map(x => String(x || '').toLowerCase().replace(/[^a-z0-9 ,'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(x => x.length >= 3).slice(0, 4),
    photos: Array.isArray(a.photos) ? a.photos : []
  };
  if (Array.isArray(a.capture_targets) && a.capture_targets.length) art.captures = bParseCaptureTargets(a.capture_targets, BLOG_OFFICIAL);
  if (Array.isArray(a.examples) && a.examples.length) art.examples = bParseExamples(a.examples);
  if (a.cta) art.cta = bClean(a.cta, 80);
  const seen = new Set();
  for (const s of a.sources || []) { const u = bOfficial(s.url); if (u && !seen.has(u)) { seen.add(u); art.sources.push({name: bClean(s.name, 40) || u, url: u}); } }
  if ((a.sources || []).length > art.sources.length) flags.push('비공식 출처 ' + ((a.sources || []).length - art.sources.length) + '개 제외');
  if (!/^[a-z0-9]+(-[a-z0-9]+){1,9}$/.test(art.slug)) art.slug = '';
  const text = [art.title, art.desc].concat(art.summary, ...art.sections.map(s => [s.h2].concat(s.p, s.steps, [s.tip])), ...art.faq.map(f => [f.q, f.a])).join(' ');
  if (art.title.length < 10) issues.push('제목 짧음');
  if (art.desc.length < 50) issues.push('설명 짧음');
  if (art.sections.length < 4) issues.push('섹션 ' + art.sections.length + '개(4개 이상 필요)');
  if (text.replace(/\s/g, '').length < 1500) issues.push('본문 ' + text.replace(/\s/g, '').length + '자(1500자 이상 필요)');
  if (art.faq.length < 3) issues.push('FAQ ' + art.faq.length + '개(3개 이상 필요)');
  if (!art.tools.length && !BLOG_NOTOOL_CATS.includes(art.cat)) issues.push('연결 도구 없음');
  if (BLOG_REVIEW_CATS.includes(art.cat)) flags.push(art.cat + ' 글 — 금액·기준 사람 확인 필요');
  if (!art.sources.length) issues.push('공식 출처 없음');
  if (BLOG_BAN.test(art.title + ' ' + art.kw) || BLOG_BAN_BODY.test(text)) issues.push('금지어 포함');
  if (/https?:\/\//.test(text)) flags.push('본문에 주소 포함');
  if (BLOG_NUM.test(text)) flags.push('숫자(금액·요율·기한) 포함 — 사람 확인 필요');
  return {art, issues, flags, chars: text.replace(/\s/g, '').length};
}

/* ---------- 실행 (cron·관리자) ---------- */
async function bLog(env, row) { const l = await bJSON(env, 'log', []); l.unshift(row); await bPut(env, 'log', l.slice(0, 40)); }
async function bFillTopics(env, idx, log, daily) {
  const per = daily || BLOG_PER_DAY;
  let q = await bJSON(env, 'topics', []);
  if (q.length >= 2 * per) return q;
  let spot = [];
  try { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000); const r0 = await fetch(BLOGSPOT_FEED, {signal: ac.signal}); clearTimeout(tm);
    if (r0.ok) spot = (((await r0.json()).feed || {}).entry || []).map(e => String((e.title || {}).$t || '')).filter(Boolean); } catch (e) {}
  if (spot.length) log.push('블로그스팟 제목 ' + spot.length + '개 대조');
  const own = idx.map(x => x.title).concat(idx.map(x => x.topic || ''), q.map(x => x.t), spot).filter(Boolean);
  const kws = idx.map(x => x.kw || '').concat(q.map(x => x.kw)).filter(Boolean);
  const sq = await bJSON(env, 'seo_queries', null);
  const demand = sq && Array.isArray(sq.rows) ? sq.rows.filter(x => Array.isArray(x) && x[1] >= 3).slice(0, 25) : [];
  if (demand.length) log.push('구글 노출 검색어 ' + demand.length + '개 반영');
  const r = await bGemini(env, bTopicPrompt(own.concat(BLOG_EXIST), 12, demand), log);
  const c = (bParseJSON(r.text).topics || []);
  let add = 0;
  for (const x of c) {
    const t = bClean(x.t, 50), kw = bClean(x.kw, 40), tools = (x.tools || []).filter(s => bTool(s));
    let bad = !t || !kw ? '빈 값' : !BLOG_CATS.includes(x.cat) ? '분류' : !tools.length && !BLOG_NOTOOL_CATS.includes(x.cat) ? '도구 없음' : BLOG_BAN.test(t + kw) ? '금지어' : /20\d\d/.test(t) ? '연도' : (kws.find(k => bSim(kw, k) >= 0.8) ? '검색어 겹침 ' + kws.find(k => bSim(kw, k) >= 0.8) : bDup(t, own, BLOG_EXIST));
    if (bad) { log.push('주제 제외: ' + t + ' (' + bad + ')'); continue; }
    q.push({t, kw, cat: x.cat, tools, why: bClean(x.why, 80), at: bKST()}); own.push(t); kws.push(kw); add++;
    if (q.length >= 4 * per) break;
  }
  log.push('주제 보충 ' + add + '개');
  await bPut(env, 'topics', q);
  return q;
}
async function bAttachCapture(env, art, slug, log) {
  if (String(env.BLOG_CAPTURE || '') !== '1') return null;
  const targets = art.captures && art.captures.length ? art.captures : [];
  if (!targets.length) return null;
  const cap = await bCapture(env, art, {slug, hosts: BLOG_OFFICIAL});
  log.push(cap.note);
  if (!cap.ok) { log.push('화면 캡처 실패 — 기존 사진과 단계 그림으로 발행'); return cap; }
  bApplyCapture(art, cap);
  if (cap.hold) log.push('단계 수·사진 수·본문 번호 불일치');
  return cap;
}
function bTodayCount(idx, today, quality) {
  const ok = quality ? {pub: 1, draft: 1, hold: 1} : {pub: 1, draft: 1};
  return idx.filter(x => x.created && x.created.slice(0, 10) === today && ok[x.status]).length;
}
async function bStorePost(env, idx, v, tp, extra) {
  const today = extra.today, id = bRid();
  let slug = v.art.slug || ('post-' + today.replace(/-/g, '') + '-' + id.slice(0, 4));
  while (idx.some(x => x.slug === slug)) slug += '-' + id.slice(0, 3);
  v.art.slug = slug;
  const meta = {id, slug, title: v.art.title, desc: v.art.desc, cat: v.art.cat, kw: v.art.kw, tools: v.art.tools, img: (v.art.photos[0] || {}).tiny || '', status: extra.status, created: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '),
    published: extra.status === 'pub' ? today : '', updated: today, issues: v.issues, flags: v.flags, chars: v.chars, model: extra.model || '', topic: tp.t,
    score: extra.score || 0, holdReasons: extra.reasons || []};
  if (extra.breakdown) meta.breakdown = extra.breakdown;
  try { v.art.aiText = bToText(v.art).slice(0, 8000); } catch (e) {}
  await bPut(env, 'post:' + id, {meta, art: v.art});
  idx.unshift(meta);
  await bPut(env, 'idx', idx.slice(0, BLOG_MAX_POSTS));
  if (extra.topics) await bPut(env, 'topics', extra.topics);
  if (extra.status === 'pub') extra.log.push(await bIndexNow(env, [slug]));
  return {id, slug, meta};
}
async function bPublishDue(env, idx) {
  const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16);
  let n = 0;
  for (const m of idx) {
    if (m.status !== 'sched' || !m.schedule || m.schedule > now) continue;
    const d = await bJSON(env, 'post:' + m.id, null);
    if (!d) continue;
    m.status = 'pub'; d.meta.status = 'pub';
    if (!m.published) { m.published = bKST(); d.meta.published = m.published; }
    await bPut(env, 'post:' + m.id, d);
    n++;
  }
  if (n) await bPut(env, 'idx', idx);
  return n;
}
async function bQualityBody(env, opt, idx, today, daily, log, cfg) {
  let q = await bJSON(env, 'topics', []);
  const month = Number(today.slice(5, 7));
  const existing = idx.filter(x => x.status !== 'trash').map(x => x.title).concat(idx.map(x => x.kw || ''));
  q = bRefillQueue(q, existing.concat(q.map(x => x.t)), month, Math.max(8, daily * 4), BLOG_TOOLS);
  while (q.length && bQueueDup(q[0].t, existing)) q.shift();
  await bPut(env, 'topics', q);
  if (!q.length) throw new Error('주제 대기열이 비었습니다');
  const tp = q[0];
  log.push('주제 ' + tp.t);
  const learned = [{rule: BLOG_STYLE_RULE}].concat(await bJSON(env, 'learned', []));
  const pipe = await bWritePipeline(tp, async (prompt) => (await bGemini(env, prompt, log)).text, {learned, today, tools: BLOG_TOOLS, hosts: BLOG_OFFICIAL});
  const parsed = bParseJSON(pipe.raw);
  parsed.examples = pipe.art.examples;
  parsed.cta = pipe.art.cta;
  let v = bValidate(parsed, tp);
  v.art.examples = bParseExamples(parsed.examples);
  if (parsed.cta) v.art.cta = bClean(parsed.cta, 80);
  const intent = bIntentOf(tp, v.art);
  if (v.chars >= (intent === 'calc' ? 900 : intent === 'info' ? 1200 : 1500)) v.issues = v.issues.filter(x => !/^본문 /.test(x));
  v.flags = v.flags.filter(f => !/사람 확인 필요/.test(f) && !/^숫자\(금액/.test(f));
  const verify = bVerifyNumbers(v.art);
  const dupT = bDup(v.art.title, existing, []);
  if (dupT) { await bPut(env, 'topics', q.slice(1)); throw new Error('기존 글과 제목 겹침 → 이 주제 건너뜀 (' + dupT + ')'); }
  const photos = await bPhotos(env, v.art); v.art.photos = photos.photos; log.push(photos.note);
  let pre = v.art.slug || ('post-' + today.replace(/-/g, '') + '-' + bRid().slice(0, 4));
  while (idx.some(x => x.slug === pre)) pre += '-x';
  v.art.slug = pre;
  const cap = await bAttachCapture(env, v.art, pre, log);
  const score = bScorePost(v.art, {topic: tp, intent, verify, hosts: BLOG_OFFICIAL, capture: cap ? {attempted: true, fallback: !!cap.fallback, stepCount: cap.stepCount || 0, photoCount: cap.photoCount || 0, bodyCount: cap.bodyCount || 0, mismatch: !!cap.mismatch, shots: cap.shots || []} : {attempted: false}});
  const decision = bQualityStatus(score, verify, v.issues);
  // 관리 화면 '자동 공개'(Kill Switch)가 꺼져 있으면 기준을 넘어도 공개하지 않고 승인 대기로 둔다.
  if (decision.status === 'pub' && !(cfg && cfg.auto)) { decision.status = 'draft'; decision.reasons = ['자동 공개 꺼짐 — 승인 대기']; }
  // 예비 모델(Workers AI)로 쓴 글은 기준을 넘어도 자동 공개하지 않고 사람 확인을 기다린다.
  if (decision.status === 'pub' && log.some(l => /→ Workers AI/.test(String(l)))) { decision.status = 'draft'; decision.reasons = ['Workers AI 예비 모델로 작성 — 사람 확인 후 공개']; }
  if (decision.status === 'pub') { const g = bPubGate(v.art, v.chars, idx); if (g.length) { decision.status = 'draft'; decision.reasons = ['공개 기준 강화 — 사람 확인 후 공개'].concat(g); } }
  v.flags = v.flags.concat(decision.reasons);
  const saved = await bStorePost(env, idx, v, tp, {today, log, status: decision.status, model: 'quality', topics: q.slice(1), score: score.score, reasons: decision.reasons, breakdown: score.checks.map(c => ({id: c.id, pass: c.pass, points: c.points, max: c.max, reason: c.reason})), photos});
  log.push('점수 ' + score.score + (decision.status === 'pub' ? ' 공개' : decision.pass ? ' 승인 대기(자동 공개 꺼짐)' : ' 보류'));
  if (!decision.pass) {
    const note = await bNotifyHold(env, {title: v.art.title, slug: saved.slug, id: saved.id, reasons: decision.reasons}, {log: row => bLog(env, {at: new Date().toISOString(), kind: 'hold', state: 'HOLD', msg: row.title, log: row.reasons.concat(row.sent ? ['메일 보냄'] : ['알림: ' + row.mailReason])})});
    log.push(note.sent ? '보류 메일 보냄' : ('보류 기록: ' + note.mailReason));
  }
  return {state: 'OK', id: saved.id, slug: saved.slug, status: decision.status, issues: v.issues, flags: v.flags, model: 'quality', score: score.score};
}
async function blogRun(env, opt = {}) {
  const log = [], at = new Date().toISOString();
  if (!env || !env.BLOG || !env.GEMINI_API_KEY) return {state: 'NOT_CONFIGURED'};
  const idx = await bJSON(env, 'idx', []);
  const today = bKST();
  const cfg = await bJSON(env, 'cfg', {auto: false});
  try { await bPublishDue(env, idx); } catch (e) {}
  const daily = bDailyCap(env, cfg);
  const qualityOn = String(env.BLOG_QUALITY || '') === '1';
  const todayN = bTodayCount(idx, today, qualityOn);
  if (!opt.force && todayN >= daily) return {state: 'SKIP', msg: '오늘 ' + todayN + '편 완료'};
  const weekly = bWeeklyCap(env, cfg), weekN = bWeekCount(idx, today);
  if (!opt.force && weekN >= weekly) return {state: 'SKIP', msg: '최근 7일 ' + weekN + '편 — 주 ' + weekly + '편 한도'};
  if (!opt.force && todayN >= 1) return {state: 'SKIP', msg: '오늘 1편 완료(하루 1편까지)'};
  if (!opt.force && !bSlotAllowed(bCronSlotIndex(new Date()), todayN, daily)) return {state: 'SKIP', msg: '이 시각은 발행 슬롯이 아님 (' + todayN + '/' + daily + ')'};
  let res;
  try {
    if (qualityOn) {
      res = await bQualityBody(env, opt, idx, today, daily, log, cfg);
    } else {
    const q = await bFillTopics(env, idx, log, daily);
    if (!q.length) throw new Error('쓸 주제가 없습니다');
    const tp = q[0];
    const promptFn = String(env.BLOG_CAPTURE || '') === '1' ? bArticlePromptCapture : bArticlePrompt;
    let r = await bGemini(env, promptFn(tp, today), log);
    let v = bValidate(bParseJSON(r.text), tp);
    // 기준 미달이거나 자동 공개 분량(2,500자)에 못 미치면 1번만 다시 쓴다 (미달 항목을 알려 주고). 더 나아졌을 때만 바꾼다
    const short = v.chars < BLOG_PUB_MIN_CHARS ? ['본문 ' + v.chars + '자(공개는 ' + BLOG_PUB_MIN_CHARS + '자 이상 — 섹션 6~7개, 문단 4개씩)'] : [];
    if (v.issues.length || short.length) {
      const why = v.issues.concat(short);
      log.push('1차 미달: ' + why.join(', ') + ' → 다시 씀');
      try {
        const srcNote = v.issues.includes('공식 출처 없음') ? ' sources는 반드시 [쓸 수 있는 출처] 목록의 주소로 2개 이상.' : '';
        const r2 = await bGemini(env, promptFn(tp, today) + '\n\n[이전 초안이 기준 미달이었다: ' + why.join(', ') + '.' + srcNote + ' 이 기준을 반드시 채워서 처음부터 다시 작성한다.]', log);
        const v2 = bValidate(bParseJSON(r2.text), tp);
        if (v2.issues.length < v.issues.length || (v2.issues.length === v.issues.length && v2.chars > v.chars)) { r = r2; v = v2; }
      } catch (e) { log.push('재작성 실패: ' + String(e).slice(0, 80)); }
    }
    // 2026-11-29 사장님 "제목재작성": 공개 글과 제목 틀이 같으면 1번 다시 쓴다(제목 틀만 바꾸라고 알려 줌). 틀이 달라지고 미달이 늘지 않을 때만 바꾼다
    const clash = bFrameClash(v.art.title, idx);
    if (clash) {
      log.push('같은 제목 틀(' + clash.slice(0, 30) + ') → 다시 씀');
      try {
        const r3 = await bGemini(env, promptFn(tp, today) + '\n\n[제목 틀이 이미 공개된 글 "' + clash.slice(0, 60) + '"과 같다. "[서류·대상] PDF [작업] 방법/가이드" 모양을 쓰지 말고, 이 주제에만 있는 상황·대상·문제로 시작하는 다른 모양의 제목으로 처음부터 다시 작성한다(예: "청약 서류 제출 전 확인할 것: …", "…가 안 될 때"). 다른 기준은 그대로 지킨다.]', log);
        const v3 = bValidate(bParseJSON(r3.text), tp);
        if (!bFrameClash(v3.art.title, idx) && v3.issues.length <= v.issues.length && v3.chars >= Math.min(v.chars, BLOG_PUB_MIN_CHARS)) { r = r3; v = v3; log.push('제목 다시 씀: ' + String(v.art.title).slice(0, 40)); }
        else log.push('제목 재작성 결과가 더 낫지 않음 → 처음 글 유지');
      } catch (e) { log.push('제목 재작성 실패: ' + String(e).slice(0, 80)); }
    }
    const dupT = bDup(v.art.title, idx.filter(x => x.status !== 'trash').map(x => x.title), []);
    if (dupT) { await bPut(env, 'topics', q.slice(1)); throw new Error('기존 글과 제목 겹침 → 이 주제 건너뜀 (' + dupT + ')'); }
    const pr = await bPhotos(env, v.art); v.art.photos = pr.photos; log.push(pr.note);
    const id = bRid();
    let slug = v.art.slug || ('post-' + today.replace(/-/g, '') + '-' + id.slice(0, 4));
    while (idx.some(x => x.slug === slug)) slug += '-' + id.slice(0, 3);
    v.art.slug = slug;
    const cap = await bAttachCapture(env, v.art, slug, log);
    if (cap && cap.hold) v.flags.push('단계 수·사진 수·본문 번호 불일치 — 자동 공개 보류');
    if (String(r.model || '').startsWith('workers-ai:')) v.flags.push('Workers AI 예비 모델로 작성 — 자동 공개 보류');
    // '비공식 출처 N개 제외'는 이미 걸러낸 결과를 알려 주는 표시라 공개를 막지 않는다
    // 2026-11-29 사장님 결정: 공식 출처가 있으면 숫자 글도 자동 공개 → '사람 확인 필요' 표시는 출처가 있을 때 공개를 막지 않는다(표시는 남김)
    const hasOfficial = (v.art.sources || []).length > 0;
    const block = v.flags.filter(f => !/^비공식 출처/.test(f) && !(hasOfficial && /사람 확인 필요/.test(f)));
    const gate = bPubGate(v.art, v.chars, idx);
    if (gate.length) v.flags.push('공개 기준 강화 — ' + gate.join(', '));
    const status = v.issues.length ? 'hold' : (cfg.auto && !block.length && !gate.length ? 'pub' : 'draft');
    const meta = {id, slug, title: v.art.title, desc: v.art.desc, cat: v.art.cat, kw: v.art.kw, tools: v.art.tools, img: (v.art.photos[0] || {}).tiny || '', status, created: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '),
      published: status === 'pub' ? today : '', updated: today, issues: v.issues, flags: v.flags, chars: v.chars, model: r.model, topic: tp.t};
    await bPut(env, 'post:' + id, {meta, art: v.art});
    idx.unshift(meta);
    await bPut(env, 'idx', idx.slice(0, BLOG_MAX_POSTS));
    await bPut(env, 'topics', q.slice(1));
    if (status === 'pub') log.push(await bIndexNow(env, [slug]));
    res = {state: 'OK', id, slug, status, issues: v.issues, flags: v.flags, model: r.model};
    }
  } catch (e) {
    res = {state: 'ERROR', msg: String(e).slice(0, 300)};
  }
  await bLog(env, {at, kind: opt.force ? 'manual' : 'cron', ...res, log: log.slice(-12)});
  return res;
}
function blogIndexEntries(o, bp) {
  if (!bp || !bp.length) return [];
  const day = x => String((x && (x.updated || x.published)) || '').slice(0, 10);
  const latest = bp.map(day).filter(Boolean).sort().pop() || '';
  const cats = BLOG_CATS.filter(c => bp.some(x => x.cat === c));
  const out = [{loc: o + '/blog/', lastmod: latest}];
  for (const c of cats) out.push({loc: o + '/blog/c/' + BLOG_CAT_SLUG[c] + '/', lastmod: day(bp.find(x => x.cat === c))});
  for (const x of bp) {
    if (!x.slug || !/^[a-z0-9-]{3,90}$/.test(x.slug)) continue;
    if (typeof BLOG_CANONICAL !== 'undefined' && BLOG_CANONICAL['/blog/' + x.slug + '/']) continue;
    out.push({loc: o + '/blog/' + x.slug + '/', lastmod: day(x)});
  }
  return out;
}
async function collectIndexEntries(env) {
  const o = 'https://' + ((typeof PRIMARY !== 'undefined' && PRIMARY) ? PRIMARY : 'dogubox.kr');
  let kv = {};
  try { kv = await seoLastmod(env || {}); } catch (e) { kv = {}; }
  const entries = [];
  const codes = (typeof SITEMAP_LANGS !== 'undefined' && SITEMAP_LANGS) || ['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi'];
  for (const k of Object.keys(PAGES)) {
    if (!sitemapIncludeStatic(k, PAGES[k], codes)) continue;
    const loc = o + (k === '/' ? '/' : k);
    const ko = sitemapKoPath(k, codes);
    entries.push({loc, lastmod: pickLastmod(PAGE_LASTMOD && PAGE_LASTMOD[k], kv && kv[k] && kv[k][1], ''), alternates: (typeof SITEMAP_ALT !== 'undefined' && SITEMAP_ALT && SITEMAP_ALT[ko]) || []});
  }
  let bp = [];
  try { bp = await blogPublicIndex(env || {}); } catch (e) { bp = []; }
  for (const e of blogIndexEntries(o, bp)) entries.push({loc: e.loc, lastmod: e.lastmod || '', alternates: []});
  try {
    for (const e of await qnaIndexEntries(env || {}, o)) {
      let lm = e.lastmod || '';
      if (!lm && e.loc === o + '/qna/') lm = pickLastmod(PAGE_LASTMOD && PAGE_LASTMOD['/qna/'], '', '');
      entries.push({loc: e.loc, lastmod: lm, alternates: []});
    }
  } catch (e) {}
  const seen = new Set(), out = [];
  for (const e of entries) { if (!e.loc || seen.has(e.loc)) continue; seen.add(e.loc); out.push(e); }
  return out;
}
async function indexnowRun(env, opt) {
  opt = opt || {};
  const info = indexnowKeyInfo(env);
  if (!info.key) return {text: 'IndexNow 꺼짐 (INDEXNOW_KEY 없음, 기본 공개 키 없음)', status: 0, count: 0, skipped: true, ok: false, source: info.source};
  if (!env || !env.BLOG) return {text: 'IndexNow 저장소 없음', status: 0, count: 0, skipped: true, ok: false, source: info.source};
  const state = indexnowNormalizeState(await bJSON(env, 'idxn_site', {}));
  const now = Date.now();
  if (!indexnowShouldSend(state, now, opt)) return {text: 'IndexNow 간격 대기', status: 0, count: 0, skipped: true, ok: false, at: state.at || '', source: info.source};
  const entries = (await collectIndexEntries(env)).map(e => ({url: e.loc, path: indexnowPath(e.loc), lastmod: e.lastmod || ''}));
  if (opt.only) {
    const known = new Set(entries.map(e => e.url));
    for (const u of indexnowDedupe(opt.only)) {
      if (known.has(u)) continue;
      entries.push({url: u, path: indexnowPath(u), lastmod: new Date(now).toISOString().slice(0, 10)});
    }
  }
  const plans = indexnowPlan(entries, state, opt);
  const host = (typeof PRIMARY !== 'undefined' && PRIMARY) ? PRIMARY : 'dogubox.kr';
  const keep = entries.map(e => e.path);
  let next = state;
  const bits = [];
  let sent = 0;
  let naverStatus = 0;
  for (const plan of plans) {
    if (!plan.urls.length) { bits.push(plan.name + ' 새 주소 없음'); continue; }
    const result = await indexnowPost(fetch, {host, key: info.key, urlList: plan.urls, endpoint: plan.endpoint, limit: plan.cap});
    bits.push(plan.name + ' ' + plan.urls.length + '개 ' + (result.status || '실패'));
    if (plan.name === '네이버') naverStatus = result.status || 0;
    if (result.ok) {
      next = indexnowRemember(next, plan.name, plan.urls, entries, keep, !!opt.all);
      sent += plan.urls.length;
    }
    try { console.log(JSON.stringify({indexnow: true, engine: plan.name, status: result.status, count: plan.urls.length, ok: !!result.ok, source: info.source})); } catch (e) {}
  }
  const summary = bits.join(' / ');
  next.at = new Date(now).toISOString();
  next.last = summary;
  next.response = summary;
  next.count = sent;
  await bPut(env, 'idxn_site', next);
  const text = (summary && summary.indexOf('새 주소 없음') === 0 && bits.every(x => /새 주소 없음/.test(x)) ? 'IndexNow 변경 없음' : 'IndexNow ' + summary);
  return {text, status: naverStatus, count: sent, ok: naverStatus === 200 || naverStatus === 202, at: next.at, skipped: sent === 0, source: info.source};
}
async function bIndexNow(env, slugs) {
  const o = 'https://' + ((typeof PRIMARY !== 'undefined' && PRIMARY) ? PRIMARY : 'dogubox.kr');
  const urls = [];
  for (const s of slugs || []) {
    if (!/^[a-z0-9-]{3,90}$/.test(String(s || ''))) continue;
    urls.push(o + '/blog/' + s + '/');
  }
  urls.push(o + '/blog/');
  const run = await indexnowRun(env, {force: true, only: urls});
  return run.text;
}

/* ---------- 사진 (Pexels · Unsplash · Pixabay) ----------
 * Pexels  : Secret PEXELS_API_KEY — images.pexels.com 주소를 그대로 사용(1200×627 자르기)
 * Unsplash: Secret UNSPLASH_ACCESS_KEY — images.unsplash.com 주소를 그대로 사용(가이드라인: 직접 연결 + 사진 사용 시 download 알림 + 작가·Unsplash 표기)
 * Pixabay : Secret PIXABAY_API_KEY — 직접 연결 금지 규정 → 사진을 KV에 저장해 /blog/img/pb<id>.jpg 로 제공
 * 검색어마다 공급처를 번갈아 써서 장면·출처가 겹치지 않게 하고, 쓴 사진은 photos_used에 기록해 다시 쓰지 않는다. */
const B_PQ = {'서류·민원': ['office documents desk', 'paperwork laptop', 'signing documents'], 'PDF·문서': ['laptop documents', 'office paperwork', 'printer documents'],
  '사진·이미지': ['camera photography', 'photo editing laptop', 'smartphone photo'], '경제': ['calculator money desk', 'tax documents calculator', 'savings budget planning'], '온라인 판매': ['online shopping laptop', 'ecommerce packaging', 'small business desk']};
const B_UTM = 'utm_source=dogubox&utm_medium=referral';
const bUtm = u => u + (u.includes('?') ? '&' : '?') + B_UTM;
function bProviders(env) {
  const P = [];
  if (env.PEXELS_API_KEY) P.push({n: 'Pexels', async search(q) {
    const r = await fetch('https://api.pexels.com/v1/search?query=' + encodeURIComponent(q) + '&per_page=15&orientation=landscape', {headers: {Authorization: env.PEXELS_API_KEY}});
    if (!r.ok) throw new Error('Pexels HTTP ' + r.status);
    const ok = u => /^https:\/\/www\.pexels\.com\//.test(u || '');
    return ((await r.json()).photos || []).map(ph => { const s = ph.src || {}; if (!ph.id || !/^https:\/\/images\.pexels\.com\//.test(s.landscape || '')) return null;
      return {id: 'px' + ph.id, src: s.landscape, tiny: /^https:\/\/images\.pexels\.com\//.test(s.tiny || '') ? s.tiny : s.landscape, by: bClean(ph.photographer, 60), byUrl: ok(ph.photographer_url) ? ph.photographer_url : 'https://www.pexels.com/',
        url: ok(ph.url) ? ph.url : 'https://www.pexels.com/', site: 'Pexels', siteUrl: 'https://www.pexels.com/', alt: bClean(ph.alt, 120), q}; }).filter(Boolean);
  }});
  if (env.UNSPLASH_ACCESS_KEY) P.push({n: 'Unsplash', async search(q) {
    const r = await fetch('https://api.unsplash.com/search/photos?query=' + encodeURIComponent(q) + '&per_page=15&orientation=landscape&content_filter=high', {headers: {Authorization: 'Client-ID ' + env.UNSPLASH_ACCESS_KEY, 'Accept-Version': 'v1'}});
    if (!r.ok) throw new Error('Unsplash HTTP ' + r.status);
    const ok = u => /^https:\/\/unsplash\.com\//.test(u || '');
    return ((await r.json()).results || []).map(ph => { const u = ph.urls || {}, us = ph.user || {}, ln = ph.links || {};
      if (!ph.id || !/^https:\/\/images\.unsplash\.com\//.test(u.raw || '')) return null;
      const raw = u.raw + (u.raw.includes('?') ? '&' : '?');
      return {id: 'us' + String(ph.id).replace(/[^A-Za-z0-9_-]/g, ''), src: raw + 'w=1200&h=627&fit=crop&crop=entropy&auto=format&q=75', tiny: raw + 'w=160&h=160&fit=crop&auto=format&q=60',
        by: bClean(us.name, 60), byUrl: bUtm(ok((us.links || {}).html) ? us.links.html : 'https://unsplash.com/'), url: bUtm(ok(ln.html) ? ln.html : 'https://unsplash.com/'),
        site: 'Unsplash', siteUrl: bUtm('https://unsplash.com/'), alt: bClean(ph.alt_description || ph.description, 120), q,
        dl: /^https:\/\/api\.unsplash\.com\//.test(ln.download_location || '') ? ln.download_location : ''}; }).filter(Boolean);
  }});
  if (env.PIXABAY_API_KEY) P.push({n: 'Pixabay', async search(q) {
    const r = await fetch('https://pixabay.com/api/?key=' + encodeURIComponent(env.PIXABAY_API_KEY) + '&q=' + encodeURIComponent(q) + '&image_type=photo&orientation=horizontal&safesearch=true&per_page=20');
    if (!r.ok) throw new Error('Pixabay HTTP ' + r.status);
    const ok = u => /^https:\/\/pixabay\.com\//.test(u || '');
    return ((await r.json()).hits || []).map(ph => { if (!ph.id || !/^https:\/\/pixabay\.com\//.test(ph.largeImageURL || ph.webformatURL || '')) return null;
      return {id: 'pb' + ph.id, src: '/blog/img/pb' + ph.id + '.jpg', tiny: '/blog/img/pb' + ph.id + '.jpg', fetchUrl: ph.largeImageURL || ph.webformatURL,
        by: bClean(ph.user, 60), byUrl: 'https://pixabay.com/users/' + encodeURIComponent(String(ph.user || '')) + '-' + (Number(ph.user_id) || 0) + '/', url: ok(ph.pageURL) ? ph.pageURL : 'https://pixabay.com/',
        site: 'Pixabay', siteUrl: 'https://pixabay.com/', alt: bClean(ph.tags, 120), q}; }).filter(Boolean);
  }});
  return P;
}
async function bFinalize(env, ph) {   // 사진을 실제로 쓸 때 공급처 규정 처리
  if (ph.site === 'Unsplash' && ph.dl) { try { await fetch(ph.dl, {headers: {Authorization: 'Client-ID ' + env.UNSPLASH_ACCESS_KEY}}); } catch (e) {} }
  if (ph.site === 'Pixabay') {
    const r = await fetch(ph.fetchUrl); if (!r.ok) return false;
    const ct = (r.headers.get('content-type') || 'image/jpeg').split(';')[0];
    if (!/^image\/(jpeg|png|webp)$/.test(ct)) return false;
    const buf = await r.arrayBuffer(); if (!buf.byteLength || buf.byteLength > 4e6) return false;
    await env.BLOG.put('img:' + ph.id, buf, {metadata: {ct}});
  }
  delete ph.dl; delete ph.fetchUrl;
  return true;
}
async function bPhotos(env, art, n = 3) {
  const P = bProviders(env);
  if (!P.length) return {photos: [], note: '사진 키 없음'};
  const used = new Set(await bJSON(env, 'photos_used', []));
  const qs = [...new Set((art.pq || []).concat(B_PQ[art.cat] || B_PQ['PDF·문서']))].slice(0, 6);
  const got = [], seen = new Set(), pool = [], errs = [], dead = new Set();
  for (let i = 0; i < qs.length && got.length < n; i++) {
    for (let k = 0; k < P.length; k++) {
      const pv = P[(i + k) % P.length]; if (dead.has(pv.n)) continue;
      let list = [];
      try { list = await pv.search(qs[i]); } catch (e) { errs.push(String(e.message || e)); if (/HTTP 40[13]/.test(String(e))) dead.add(pv.n); continue; }
      const fresh = list.filter(ph => !used.has(ph.id) && !seen.has(ph.id));
      if (!fresh.length) continue;
      const ph = fresh[0]; seen.add(ph.id);
      if (await bFinalize(env, ph).catch(() => false)) got.push(ph);
      fresh.slice(1, 4).forEach(x => pool.push(x));
      break;   // 검색어 하나에 사진 1장
    }
  }
  for (const ph of pool) { if (got.length >= n) break; if (seen.has(ph.id)) continue; seen.add(ph.id); if (await bFinalize(env, ph).catch(() => false)) got.push(ph); }
  if (got.length) await bPut(env, 'photos_used', [...used, ...got.map(x => x.id)].slice(-3000));
  const by = {}; got.forEach(x => by[x.site] = (by[x.site] || 0) + 1);
  return {photos: got.slice(0, n), note: got.length ? '사진 ' + got.length + '장 (' + Object.entries(by).map(([k, v]) => k + ' ' + v).join(', ') + ')' + (errs.length ? ' · ' + [...new Set(errs)].join(', ') : '') : (errs.length ? [...new Set(errs)].join(', ') : '사진 0장')};
}
function bFig(ph, cap, hero) {
  const site = ph.site || 'Pexels', siteUrl = ph.siteUrl || 'https://www.pexels.com/';
  return '<figure' + (hero ? ' class="b-hero"' : '') + '><img src="' + bEsc(ph.src) + '" width="1200" height="627" style="aspect-ratio:1200/627;object-fit:cover;height:auto" alt="' + bEsc(ph.alt || cap) + '"' + (hero ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" referrerpolicy="no-referrer">' +
    '<figcaption>' + (cap ? bEsc(cap) + ' · ' : '') + '사진: <a href="' + bEsc(ph.byUrl) + '" rel="nofollow noopener" target="_blank">' + bEsc(ph.by || site) + '</a> / <a href="' + bEsc(ph.url || siteUrl) + '" rel="nofollow noopener" target="_blank">' + bEsc(site) + '</a></figcaption></figure>';
}

/* ---------- 공개 화면 ---------- */
function bShell(o, path, title, desc, body, noindex, ogImg) {
  const canonPath = (typeof BLOG_CANONICAL !== 'undefined' && BLOG_CANONICAL[path]) || path;
  if (canonPath !== path) body = '<p style="max-width:760px;margin:12px auto;padding:10px 14px;background:#f6f8fc;border-radius:10px">이 주제의 최신 글은 <a href="' + bEsc(canonPath) + '">대표 글</a>에서 이어집니다.</p>' + body;
  let h = BLOG_SHELL.replace(/@@T@@/g, bEsc(title)).replace(/@@D@@/g, bEsc(desc)).replace('@@B@@', () => body);
  h = h.replace(/<link rel="canonical" href="[^"]*">/g, '').replace(/<meta property="og:url" content="[^"]*">/g, '');
  h = h.replace('</title>', '</title>\n<link rel="canonical" href="' + bEsc(o + canonPath) + '"><meta property="og:url" content="' + bEsc(o + canonPath) + '">' +
    '<link rel="alternate" type="application/rss+xml" title="도구박스 블로그" href="' + bEsc(o) + '/blog/feed.xml">' + (noindex ? '<meta name="robots" content="noindex,nofollow">' : ''));
  if (ogImg) h = h.replace(/(<meta property="og:image" content=")[^"]*(")/, (m, a, b) => a + bEsc(ogImg) + b).replace(/<meta property="og:image:height" content="\d+">/, '<meta property="og:image:height" content="627">');
  return h;
}
const bLd = x => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '</script>';
function bCard(t) { return '<a class="yh-card" href="/' + t.slug + '/"><i>' + bEsc(t.icon) + '</i><div><b>' + bEsc(t.short) + '</b><span>' + bEsc(t.card || t.desc) + '</span></div></a>'; }
function bStepsSvg(title, steps) {
  const n = Math.min(steps.length, 6), h = 64 + n * 54;
  let g = '<rect width="760" height="' + h + '" rx="16" fill="#fff" stroke="#e3e6ea"/><text x="28" y="40" font-size="20" font-weight="800" fill="#1f2328">' + bEsc(title.slice(0, 34)) + '</text>';
  for (let i = 0; i < n; i++) {
    const y = 64 + i * 54, s = steps[i].length > 40 ? steps[i].slice(0, 39) + '…' : steps[i];
    g += '<rect x="24" y="' + y + '" width="712" height="44" rx="10" fill="#f6f7f8"/><circle cx="50" cy="' + (y + 22) + '" r="14" style="fill:var(--c)"/><text x="50" y="' + (y + 27) + '" font-size="14" font-weight="800" fill="#fff" text-anchor="middle">' + (i + 1) + '</text><text x="76" y="' + (y + 27) + '" font-size="16" fill="#1f2328">' + bEsc(s) + '</text>';
  }
  return '<figure><svg viewBox="0 0 760 ' + h + '" role="img" aria-label="' + bEsc(title + ' 단계 요약') + '" style="width:100%;height:auto;display:block" font-family="-apple-system,BlinkMacSystemFont,Apple SD Gothic Neo,Malgun Gothic,Noto Sans KR,sans-serif">' + g + '</svg><figcaption>' + bEsc(title) + ' — 단계 요약 (도구박스)</figcaption></figure>';
}
function bArticleHtml(o, meta, art, others, preview) {
  const path = '/blog/' + meta.slug + '/', date = meta.published || meta.updated || bKST();
  const mins = Math.max(3, Math.round((meta.chars || 2000) / 600));
  const cs = BLOG_CAT_SLUG[meta.cat];
  const bc = '<nav class="yh-bc" aria-label="현재 위치"><a href="/">홈</a><span>›</span><a href="/blog/">블로그</a><span>›</span>' + (cs ? '<a href="/blog/c/' + cs + '/">' + bEsc(meta.cat) + '</a>' : bEsc(meta.cat)) + '</nav>';
  let toc = '<nav class="g-toc"><p>목차</p><ol>' + art.sections.map((s, i) => '<li><a href="#s' + (i + 1) + '">' + bEsc(s.h2) + '</a></li>').join('') + '<li><a href="#faq">자주 묻는 질문</a></li></ol></nav>';
  const shots = (art.stepShots || []).filter(s => s && s.src);
  const useShots = shots.length > 0;
  let firstSteps = art.sections.find(s => s.steps.length >= 3);
  let secs = art.sections.map((s, i) => {
    let h = '<h2 id="s' + (i + 1) + '">' + bEsc(s.h2) + '</h2>' + s.p.map(x => '<p>' + bEsc(x) + '</p>').join('');
    if (!useShots) {
      const ph = (art.photos || [])[i === 1 ? 1 : i === 3 ? 2 : -1];
      if (ph) h += bFig(ph, s.h2, false);
      if (s === firstSteps) h += bStepsSvg(s.h2, s.steps);
      if (s.steps.length) h += '<ol>' + s.steps.map(x => '<li>' + bEsc(x) + '</li>').join('') + '</ol>';
    } else if (s.steps.length && s.steps.some(x => bStepNo(x))) {
      h += s.steps.map(line => {
        const no = bStepNo(line);
        const sh = no ? shots.find(x => x.n === no) : null;
        return '<p>' + bEsc(line) + '</p>' + (sh ? bShotFig(sh, bEsc) : '');
      }).join('');
      if (art.loginNote) h += '<p>' + bEsc(art.loginNote) + '</p>';
    } else if (s.steps.length) h += '<ol>' + s.steps.map(x => '<li>' + bEsc(x) + '</li>').join('') + '</ol>';
    if (s.tip) h += '<p class="tip">' + bEsc(s.tip) + '</p>';
    const t = bTool(s.tool); if (t) h += '<p><a class="g-cta" href="/' + t.slug + '/">' + bEsc(t.short) + ' 바로 쓰기 →</a></p>';
    return h;
  }).join('');
  const hasFaq = (art.faq || []).length > 0;
  if (art.bodyHtml) {
    // 2026-11-28: 본문 HTML 글(편집기·자동 등록)은 목차를 본문 소제목(h2)으로 만들고, 빈 요약·FAQ·출처 칸은 감춘다
    secs = bSanitizeHtml(art.bodyHtml);
    const heads = [];
    secs = secs.replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (m0, inner) => { const t = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); if (!t) return m0; heads.push(t); return '<h2 id="s' + heads.length + '">' + inner + '</h2>'; });
    toc = heads.length >= 2 ? '<nav class="g-toc"><p>목차</p><ol>' + heads.map((t, i) => '<li><a href="#s' + (i + 1) + '">' + t.replace(/[<>&"]/g, (c) => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;'})[c]) + '</a></li>').join('') + (hasFaq ? '<li><a href="#faq">자주 묻는 질문</a></li>' : '') + '</ol></nav>' : '';
  }
  const faq = !hasFaq ? '' : '<h2 id="faq">자주 묻는 질문</h2>' + art.faq.map(f => '<p><b>' + bEsc(f.q) + '</b><br>' + bEsc(f.a) + '</p>').join('');
  const src = (!(art.sources || []).length ? '' : '<h2>확인한 공식 안내</h2><ul>' + art.sources.map(s => '<li><a href="' + bEsc(s.url) + '" rel="nofollow noopener" target="_blank">' + bEsc(s.name) + '</a></li>').join('') + '</ul>') +
    '<p class="warn">기준일 ' + bEsc(meta.updated || date) + '. 제도·수수료·화면 구성은 바뀔 수 있습니다. 신청·제출 전에 공식 사이트에서 최신 안내를 확인하세요.</p>';
  const tools = art.tools.map(bTool).filter(Boolean);
  const more = (tools.length ? '<div class="yh-more"><h2>이 글에서 쓰는 도구</h2><div class="yh-cards">' + tools.map(bCard).join('') + '</div></div>' : '') +
    (others.length ? '<div class="g-rel"><b>다른 글</b>' + others.map(x => '<a href="/blog/' + x.slug + '/">' + bEsc(x.title) + '</a>').join(' · ') + '</div>' : '');
  const banner = preview ? '<p class="warn"><b>검토용 미리보기</b> — 아직 공개되지 않은 글입니다. 상태: ' + bEsc(meta.status) + (meta.issues.length ? ' · 미달: ' + bEsc(meta.issues.join(', ')) : '') + (meta.flags.length ? ' · 확인: ' + bEsc(meta.flags.join(', ')) : '') + '</p>' : '';
  const sum = !(art.summary || []).length ? '' : '<div class="g-sum"><p class="g-sum-t">핵심 요약</p><ol>' + art.summary.map(x => '<li>' + bEsc(x) + '</li>').join('') + '</ol></div>';
  const lds = [{"@context": "https://schema.org", "@type": "BlogPosting", headline: art.title, description: art.desc, datePublished: date, dateModified: meta.updated || date, inLanguage: 'ko', mainEntityOfPage: o + path,
    image: (art.photos || []).concat(shots).length ? (art.photos || []).map(x => x.src).concat(shots.map(s => s.src)).filter(Boolean) : [o + '/og.png'], author: {"@type": "Organization", name: '도구박스', url: o + '/'}, publisher: {"@type": "Organization", name: '도구박스'}},
    {"@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{"@type": "ListItem", position: 1, name: '홈', item: o + '/'}, {"@type": "ListItem", position: 2, name: '블로그', item: o + '/blog/'}].concat(cs ? [{"@type": "ListItem", position: 3, name: meta.cat, item: o + '/blog/c/' + cs + '/'}] : [], [{"@type": "ListItem", position: cs ? 4 : 3, name: art.title, item: o + path}])},
  ].concat(hasFaq ? [{"@context": "https://schema.org", "@type": "FAQPage", mainEntity: art.faq.map(f => ({"@type": "Question", name: f.q, acceptedAnswer: {"@type": "Answer", text: f.a}}))}] : []);
  const body = banner + '<article class="g-art">' + bc + '<h1>' + bEsc(art.title) + '</h1><p class="lead">' + bEsc(art.desc) + '</p><p class="g-meta"><span>도구박스 블로그</span><span>' + bEsc(date) + '</span><span>' + mins + '분 읽기</span><span>' + bEsc(meta.cat) + '</span></p>' +
    ((art.photos || [])[0] ? bFig(art.photos[0], '', true) : '') + sum + toc + secs + faq + src + '</article>' + more + (preview ? '' : lds.map(bLd).join(''));
  return body;
}
function bThumb(x) { return x.img ? '<i style="padding:0;overflow:hidden;background:#eef1f6"><img src="' + bEsc(x.img) + '" alt="" width="48" height="48" loading="lazy" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block"></i>' : '<i>' + bEsc((x.cat || '글').slice(0, 1)) + '</i>'; }
// 홈 화면 '최신 블로그 글' (공개 글이 있을 때만)
async function blogHomeSection(env) {
  const pub = await blogPublicIndex(env); if (!pub.length) return '';
  return '<h2 class="yh-cat"><a href="/blog/">도구박스 블로그</a> <small>서류·PDF·사진 실무 방법</small> <a href="/blog/" style="font-size:14px;font-weight:600;color:var(--c);margin-left:8px">전체 ' + pub.length + '편 보기 →</a></h2><div class="yh-cards">' +
    pub.slice(0, 4).map(x => '<a class="yh-card" href="/blog/' + x.slug + '/">' + bThumb(x) + '<div><b>' + bEsc(x.title) + '</b><span>' + bEsc(x.desc) + '</span></div></a>').join('') + '</div>';
}
const B_CAT_DESC = {'서류·민원': '등본·초본·증명서를 발급해 PDF로 저장하고 합치거나 용량을 줄여 제출하는 방법', 'PDF·문서': 'PDF 변환·편집·페이지 정리·서명처럼 문서 작업을 끝내는 방법',
  '사진·이미지': '증명사진 규격, 사진 크기·용량·형식 맞추기와 배경 지우기 방법', '온라인 판매': '스마트스토어·오픈마켓 상품명 키워드와 상세페이지 이미지 준비 방법', '경제': '연말정산·세금·4대보험·국민연금·급여처럼 돈과 관련된 조회·신청·증명서 발급 방법'};
function bCatNav(pubAll, cur) {
  const st = 'display:inline-block;font-size:14px;border-radius:999px;padding:6px 13px;text-decoration:none;margin:0 6px 6px 0;border:1px solid var(--line);';
  const a = (href, label, n, on) => '<a href="' + href + '" style="' + st + (on ? 'background:var(--c);color:#fff;border-color:var(--c);font-weight:700' : 'background:#fff;color:var(--ink)') + '"' + (on ? ' aria-current="page"' : '') + '>' + bEsc(label) + ' <small>' + n + '</small></a>';
  return '<nav aria-label="블로그 분류" style="margin:0 0 14px">' + a('/blog/', '전체', pubAll.length, !cur) +
    BLOG_CATS.map(c => a('/blog/c/' + BLOG_CAT_SLUG[c] + '/', c, pubAll.filter(x => x.cat === c).length, cur === c)).join('') + '</nav>';
}
function bListHtml(o, pubAll, cat) {
  const pub = cat ? pubAll.filter(x => x.cat === cat) : pubAll;
  const bc = '<nav class="yh-bc" aria-label="현재 위치"><a href="/">홈</a><span>›</span>' + (cat ? '<a href="/blog/">블로그</a><span>›</span>' + bEsc(cat) : '블로그') + '</nav>';
  const head = '<div class="yh-head" style="max-width:960px">' + bc + '<h1>' + (cat ? bEsc(cat) + ' — 도구박스 블로그' : '도구박스 블로그') + '</h1><p class="lead">' + bEsc(cat ? B_CAT_DESC[cat] + '을 정리합니다.' : '서류 발급·PDF 제출·사진 규격·온라인 판매 준비처럼 자주 하는 일을 무료 도구로 끝내는 방법을 정리합니다.') + '</p></div>';
  if (!pubAll.length) return head + '<p class="yh-after">첫 글을 준비하고 있습니다. 그동안 <a href="/">무료 도구 목록</a>을 이용해 주세요.</p>';
  const nav = bCatNav(pubAll, cat);
  if (!pub.length) return head + nav + '<p class="yh-after">이 분류의 글을 준비하고 있습니다. <a href="/blog/">전체 글 보기</a></p>';
  const cards = pub.map(x => '<a class="yh-card" href="/blog/' + x.slug + '/">' + bThumb(x) + '<div><b>' + bEsc(x.title) + '</b><span>' + bEsc(x.desc) + '</span><span style="display:block;font-size:12px;margin-top:4px">' + bEsc(x.published) + ' · ' + bEsc(x.cat) + '</span></div></a>').join('');
  const path = cat ? '/blog/c/' + BLOG_CAT_SLUG[cat] + '/' : '/blog/';
  const il = {"@context": "https://schema.org", "@type": "ItemList", itemListElement: pub.slice(0, 50).map((x, i) => ({"@type": "ListItem", position: i + 1, url: o + '/blog/' + x.slug + '/', name: x.title}))};
  const lds = [il].concat(cat ? [{"@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{"@type": "ListItem", position: 1, name: '홈', item: o + '/'}, {"@type": "ListItem", position: 2, name: '블로그', item: o + '/blog/'}, {"@type": "ListItem", position: 3, name: cat, item: o + path}]}] : []);
  return head + nav + '<div class="yh-cards">' + cards + '</div>' + lds.map(bLd).join('');
}
function blogSitemapXml(o, bp) {
  return blogIndexEntries(o, bp).map(e => '<url><loc>' + xmlEsc(e.loc) + '</loc>' + (e.lastmod ? '<lastmod>' + xmlEsc(e.lastmod) + '</lastmod>' : '') + '</url>').join('');
}
const B_H = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin'};
// 글마다 '다른 글' 링크를 앞뒤 이웃으로 고른다. 최신 4편만 고르면 오래된 글은 목록 2곳에서만 링크를 받아
// 구글이 찾지 못한다(점검13: 내부 링크 2개 이하 41개). 같은 분류 앞뒤 4편 + 다른 분류 앞뒤 2편.
function bNeighbors(pub, meta, nSame = 4, nAll = 6) {
  const pick = (list, from, n, seen) => {
    const out = [], i = list.findIndex(x => x.id === meta.id);
    const at = i < 0 ? from : i;
    for (let d = i < 0 ? 0 : 1; out.length < n && d <= list.length; d++) {
      for (const j of d ? [at - d, at + d] : [at]) {
        const x = list[(j % list.length + list.length) % list.length];
        if (x && x.id !== meta.id && !seen.has(x.id) && out.length < n) { seen.add(x.id); out.push(x); }
      }
    }
    return out;
  };
  const seen = new Set();
  const gi = pub.findIndex(x => x.id === meta.id);
  const same = pick(pub.filter(x => x.cat === meta.cat), 0, nSame, seen);
  const other = pub.filter(x => x.cat !== meta.cat);
  const rest = pick(other, Math.round(Math.max(0, gi) * other.length / Math.max(1, pub.length)), nAll - same.length, seen);
  return same.concat(rest);
}
async function blogPublicIndex(env) { if (!env || !env.BLOG) return []; return (await bJSON(env, 'idx', [])).filter(x => x.status === 'pub'); }
// 블로그 초안 자동 등록(서버 간 전용) — 받는 규칙은 src/blog/ingest.mjs, 검사·저장은 아래 bIngestArticle
async function handleBlogIngest(request, env) {
  return blogIngest(request, env, {processArticle: (a, opt) => bIngestArticle(env, a, opt)});
}
// 2026-11-28: 받은 글도 매일 AI 글과 같은 검사(bValidate → 사진 → bScorePost → bQualityStatus → bPubGate)를 거친다.
// 공개 = 검사 통과 + (관리 화면 자동 공개 켜짐 또는 publish:true). 못 넘으면 보류(hold)·승인 대기(draft)로 이유와 함께 남긴다.
// 같은 파일(meta.src)이 다시 오면 같은 글을 고친다. 이미 공개된 글은 이 경로로 내리지 않는다.
async function bIngestArticle(env, a, opt) {
  const idx = await bJSON(env, 'idx', []), cfg = await bJSON(env, 'cfg', {auto: false}), today = bKST(), log = [];
  const tp = {t: bClean(a.title, 70), cat: a.cat, kw: bClean(a.kw || a.title, 40), tools: Array.isArray(a.tools) ? a.tools : []};
  const v = bValidate(a, tp);
  if (Array.isArray(a.tags) && a.tags.length) v.art.tags = a.tags.map(t => bClean(t, 20)).filter(Boolean).slice(0, 8);
  const intent = bIntentOf(tp, v.art);
  if (v.chars >= (intent === 'calc' ? 900 : intent === 'info' ? 1200 : 1500)) v.issues = v.issues.filter(x => !/^본문 /.test(x));
  v.flags = v.flags.filter(f => !/사람 확인 필요/.test(f) && !/^숫자\(금액/.test(f));
  const verify = bVerifyNumbers(v.art);
  const photos = await bPhotos(env, v.art); v.art.photos = photos.photos; log.push(photos.note);
  const score = bScorePost(v.art, {topic: tp, intent, verify, hosts: BLOG_OFFICIAL, capture: {attempted: false}});
  const decision = bQualityStatus(score, verify, v.issues);
  if (decision.status === 'pub' && !(cfg && cfg.auto) && opt.publish !== true) { decision.status = 'draft'; decision.reasons = ['자동 공개 꺼짐 — 승인 대기']; }
  if (decision.status === 'pub') { const g = bPubGate(v.art, v.chars, idx.filter(x => x.src !== opt.path)); if (g.length) { decision.status = 'draft'; decision.reasons = ['공개 기준 강화 — 사람 확인 후 공개'].concat(g); } }
  v.flags = v.flags.concat(decision.reasons);
  const breakdown = score.checks.map(c => ({id: c.id, pass: c.pass, points: c.points, max: c.max, reason: c.reason}));
  const old = idx.find(x => x && x.src === opt.path);
  if (old) {
    const d = (await bJSON(env, 'post:' + old.id, null)) || {meta: {}, art: {}};
    const status = old.status === 'pub' ? 'pub' : decision.status;
    v.art.slug = old.slug;
    try { v.art.aiText = bToText(v.art).slice(0, 8000); } catch (e) {}
    Object.assign(old, {title: v.art.title, desc: v.art.desc, cat: v.art.cat, kw: v.art.kw, tools: v.art.tools, img: (v.art.photos[0] || {}).tiny || old.img || '', status, updated: today, issues: v.issues, flags: v.flags, chars: v.chars, score: score.score, holdReasons: decision.reasons, breakdown, model: 'ingest'});
    if (status === 'pub' && !old.published) old.published = today;
    d.meta = Object.assign({}, d.meta, old); d.art = v.art;
    await bPut(env, 'post:' + old.id, d); await bPut(env, 'idx', idx);
    if (status === 'pub' && old.status !== 'pub') await bIndexNow(env, [old.slug]);
    return {created: false, id: old.id, slug: old.slug, status, score: score.score, issues: v.issues, reasons: decision.reasons, chars: v.chars, photos: v.art.photos.length, url: status === 'pub' ? '/blog/' + old.slug + '/' : '/blog/draft/' + old.id + '/'};
  }
  const saved = await bStorePost(env, idx, v, tp, {today, log, status: decision.status, model: 'ingest', score: score.score, reasons: decision.reasons, breakdown, photos});
  saved.meta.src = opt.path;
  const d = await bJSON(env, 'post:' + saved.id, null); if (d) { d.meta.src = opt.path; await bPut(env, 'post:' + saved.id, d); }
  await bPut(env, 'idx', idx.slice(0, BLOG_MAX_POSTS));
  return {created: true, id: saved.id, slug: saved.slug, status: decision.status, score: score.score, issues: v.issues, reasons: decision.reasons, chars: v.chars, photos: v.art.photos.length, url: decision.status === 'pub' ? '/blog/' + saved.slug + '/' : '/blog/draft/' + saved.id + '/'};
}
async function handleBlog(request, env, url) {
  const o = url.origin, p = url.pathname;
  if (p === '/blog') return Response.redirect(o + '/blog/', 301);
  const ready = !!(env && env.BLOG);
  const idx = ready ? await bJSON(env, 'idx', []) : [];
  const pub = idx.filter(x => x.status === 'pub');
  let mc = p.match(/^\/blog\/c\/([a-z]+)\/$/);
  if (mc) {
    const cat = bCatOf(mc[1]); if (!cat) return bNotFound(o, p);
    const n = pub.filter(x => x.cat === cat).length;
    return new Response(bShell(o, p, cat + ' 블로그 — ' + B_CAT_DESC[cat] + ' | 도구박스', B_CAT_DESC[cat] + '을 단계별로 정리한 도구박스 블로그 글 모음입니다.', bListHtml(o, pub, cat), !n), {headers: B_H});
  }
  if (/^\/blog\/c\/[a-z]+$/.test(p)) return Response.redirect(o + p + '/', 301);
  if (p === '/blog/') return new Response(bShell(o, p, '도구박스 블로그 — 서류·PDF·사진·온라인 판매 실무 방법 | 도구박스', '서류 발급과 PDF 제출, 증명사진 규격, 온라인 판매 준비처럼 자주 하는 일을 무료 도구로 끝내는 방법을 단계별로 정리합니다.', bListHtml(o, pub), !pub.length), {headers: B_H});
  if (p === '/blog/feed.xml') {
    const items = pub.slice(0, 20).map(x => '<item><title>' + bEsc(x.title) + '</title><link>' + o + '/blog/' + x.slug + '/</link><guid isPermaLink="true">' + o + '/blog/' + x.slug + '/</guid><description>' + bEsc(x.desc) + '</description><pubDate>' + new Date(x.published + 'T09:00:00+09:00').toUTCString() + '</pubDate><category>' + bEsc(x.cat) + '</category></item>').join('');
    return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>도구박스 블로그</title><link>' + o + '/blog/</link><description>서류·PDF·사진·온라인 판매 실무 방법</description><language>ko</language>' + items + '</channel></rss>', {headers: {'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=600'}});
  }
  if (p === '/blog/_review/') {
    const rows = idx.filter(x => x.status === 'draft' || x.status === 'hold').slice(0, 30);
    const body = '<div class="yh-head"><h1>검토 대기 글</h1><p class="lead">공개 전 검토용 목록입니다. 공개는 운영자 화면(/admin/blog/)에서 합니다.</p></div><div class="yh-after"><ol>' +
      rows.map(x => '<li><a href="/blog/draft/' + x.id + '/">' + bEsc(x.title) + '</a> — ' + bEsc(x.status) + ' · ' + bEsc(x.created) + (x.issues.length ? ' · 미달: ' + bEsc(x.issues.join(', ')) : '') + (x.flags.length ? ' · 확인: ' + bEsc(x.flags.join(', ')) : '') + '</li>').join('') + '</ol>' + (rows.length ? '' : '<p>대기 중인 글이 없습니다.</p>') + '</div>';
    return new Response(bShell(o, p, '검토 대기 글 | 도구박스', '검토용', body, true), {headers: {...B_H, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow'}});
  }
  let mu = p.match(/^\/blog\/img\/((?:up[a-f0-9]{8,32})|(?:cs[a-f0-9]{16}[1-9]))\.webp$/);
  if (mu) {
    if (!ready) return new Response('not found', {status: 404});
    const v = await env.BLOG.getWithMetadata('img:' + mu[1], {type: 'arrayBuffer'}).catch(() => null);
    if (!v || !v.value) return new Response('not found', {status: 404});
    return new Response(v.value, {headers: {'content-type': 'image/webp', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff'}});
  }
  let mi = p.match(/^\/blog\/img\/(pb\d{1,12})\.jpg$/);
  if (mi) {
    if (!ready) return new Response('not found', {status: 404});
    const v = await env.BLOG.getWithMetadata('img:' + mi[1], {type: 'arrayBuffer'}).catch(() => null);
    if (!v || !v.value) return new Response('not found', {status: 404});
    return new Response(v.value, {headers: {'content-type': (v.metadata && v.metadata.ct) || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff'}});
  }
  let m = p.match(/^\/blog\/draft\/([a-f0-9]{16})\/$/);
  if (m) {
    const d = await bJSON(env, 'post:' + m[1], null);
    if (!d) return bNotFound(o, p);
    return new Response(bShell(o, p, d.art.title + ' (미리보기) | 도구박스', d.art.desc, bArticleHtml(o, d.meta, d.art, [], true), true), {headers: {...B_H, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow'}});
  }
  m = p.match(/^\/blog\/([a-z0-9-]{3,90})\/$/);
  if (m) {
    const meta = pub.find(x => x.slug === m[1]);
    if (!meta) return bNotFound(o, p);
    const d = await bJSON(env, 'post:' + meta.id, null);
    if (!d) return bNotFound(o, p);
    const others = bNeighbors(pub, meta);
    return new Response(bShell(o, p, d.art.title + ' | 도구박스', d.art.desc, bArticleHtml(o, d.meta.status === 'pub' ? d.meta : meta, d.art, others, false), false, ((d.art.photos || [])[0] || {}).src), {headers: B_H});
  }
  if (/^\/blog\/[^/]+$/.test(p)) return Response.redirect(o + p + '/', 301);
  return bNotFound(o, p);
}
function bNotFound(o, p) {
  return new Response(bShell(o, p, '글을 찾을 수 없습니다 | 도구박스', '없는 글입니다.', '<div class="yh-head"><h1>글을 찾을 수 없습니다</h1><p class="lead"><a href="/blog/">블로그 목록</a>이나 <a href="/">무료 도구</a>로 이동하세요.</p></div>', true), {status: 404, headers: {...B_H, 'cache-control': 'no-store'}});
}

/* ---------- 본문 편집 (운영자) : 글 ↔ 편집용 텍스트 ---------- */
function bToText(a) {
  const L = ['제목: ' + a.title, '설명: ' + a.desc, '요약:'].concat(a.summary.map(x => '- ' + x));
  for (const s of a.sections) {
    L.push('', '## ' + s.h2);
    s.p.forEach((x, i) => { if (i) L.push(''); L.push(x); });
    s.steps.forEach((x, i) => L.push((i + 1) + '. ' + x));
    if (s.tip) L.push('팁: ' + s.tip);
    if (s.tool) L.push('도구: ' + s.tool);
  }
  L.push('', '## 자주 묻는 질문');
  a.faq.forEach(f => L.push('Q: ' + f.q, 'A: ' + f.a));
  L.push('', '## 출처');
  a.sources.forEach(x => L.push('- ' + x.name + ' | ' + x.url));
  L.push('', '## 사진 (줄을 지우면 그 사진이 빠집니다. 순서 = 대표·2번째 섹션·4번째 섹션)');
  (a.photos || []).forEach(x => L.push('- ' + x.id + ' | ' + (x.alt || '')));
  return L.join('\n');
}
function bFromText(t) {
  const a = {title: '', desc: '', summary: [], sections: [], faq: [], sources: [], photoIds: null};
  let mode = 'head', sec = null, para = [];
  const flush = () => { if (sec && para.length) sec.p.push(para.join(' ')); para = []; };
  for (const raw of String(t).replace(/\r/g, '').split('\n')) {
    const l = raw.trim();
    let m;
    if ((m = l.match(/^##\s+(.+)$/))) {
      flush();
      if (/^자주\s*묻는\s*질문/.test(m[1])) { mode = 'faq'; sec = null; }
      else if (/^출처/.test(m[1])) { mode = 'src'; sec = null; }
      else if (/^사진/.test(m[1])) { mode = 'pho'; sec = null; a.photoIds = []; }
      else { mode = 'sec'; sec = {h2: m[1], p: [], steps: [], tip: '', tool: ''}; a.sections.push(sec); }
      continue;
    }
    if (mode === 'head' || mode === 'sum') {
      if ((m = l.match(/^제목\s*:\s*(.*)$/))) a.title = m[1];
      else if ((m = l.match(/^설명\s*:\s*(.*)$/))) a.desc = m[1];
      else if (/^요약\s*:/.test(l)) mode = 'sum';
      else if (mode === 'sum' && (m = l.match(/^[-*]\s*(.+)$/))) a.summary.push(m[1]);
      continue;
    }
    if (mode === 'faq') {
      if ((m = l.match(/^Q\s*[:：]\s*(.+)$/i))) a.faq.push({q: m[1], a: ''});
      else if ((m = l.match(/^A\s*[:：]\s*(.+)$/i)) && a.faq.length) a.faq[a.faq.length - 1].a = m[1];
      else if (l && a.faq.length && a.faq[a.faq.length - 1].a) a.faq[a.faq.length - 1].a += ' ' + l;
      continue;
    }
    if (mode === 'pho') {
      if ((m = l.match(/^[-*]?\s*((?:px|us|pb)[A-Za-z0-9_-]{2,}|\d{3,})\s*(?:\|\s*(.*))?$/))) a.photoIds.push({id: m[1], alt: m[2] || ''});
      continue;
    }
    if (mode === 'src') {
      if ((m = l.match(/^[-*]?\s*(.+?)\s*\|\s*(\S+)$/))) a.sources.push({name: m[1], url: m[2]});
      continue;
    }
    if (!l) { flush(); continue; }
    if ((m = l.match(/^\d+[.)]\s+(.+)$/))) { flush(); sec.steps.push(m[1]); }
    else if ((m = l.match(/^팁\s*:\s*(.+)$/))) { flush(); sec.tip = m[1]; }
    else if ((m = l.match(/^도구\s*:\s*(\S+)$/))) { flush(); sec.tool = m[1]; }
    else para.push(l);
  }
  flush();
  return a;
}

/* ---------- 운영자 화면 (/admin/blog/) — admin.js 로그인 세션 사용 ---------- */
async function handleBlogAdmin(request, env, url, authed) {
  const p = url.pathname;
  if (!authed) return Response.redirect(url.origin + '/admin/', 303);
  if (!env.BLOG) return admPage('<main class="adm-login"><h1 style="font-size:22px">블로그 설정 전</h1><p class="dogubox-note">Worker 설정 → 바인딩에 KV 이름공간을 변수 이름 <b>BLOG</b>로 연결하세요. 글쓰기에는 Secret <b>GEMINI_API_KEY</b>가 필요합니다.</p><p><a href="/admin/">← 통계</a></p></main>');
  if (p === '/admin/blog/act') {
    if (request.method !== 'POST' || !admSameOrigin(request, url)) return admPage('<main class="adm-login"><p>잘못된 요청입니다.</p></main>', 403);
    const f = new URLSearchParams((await request.text()).slice(0, 4096)), a = f.get('a') || '', id = f.get('id') || '';
    let msg = '';
    if (a === 'gen') { const r = await blogRun(env, {force: true}); msg = r.state === 'OK' ? '초안 생성: ' + r.status + (r.issues && r.issues.length ? ' (미달 ' + r.issues.join(', ') + ')' : '') : r.state + ' ' + (r.msg || ''); }
    else if (a === 'auto_on' || a === 'auto_off') { const cfg0 = await bJSON(env, 'cfg', {auto: false}); cfg0.auto = a === 'auto_on'; await bPut(env, 'cfg', cfg0); msg = '자동 공개 ' + (a === 'auto_on' ? '켬' : '끔'); }
    else if (a === 'daily') { const cfg0 = await bJSON(env, 'cfg', {auto: false}); cfg0.daily = bDailyCap({BLOG_DAILY_POSTS: f.get('daily')}, {}); await bPut(env, 'cfg', cfg0); msg = '하루 ' + cfg0.daily + '편. ' + bUsageText(bUsageEstimate(cfg0.daily, {quality: String(env.BLOG_QUALITY || '') === '1', capture: String(env.BLOG_CAPTURE || '') === '1'})); }
    else if (a === 'capture' && /^[a-f0-9]{16}$/.test(id)) {
      if (!['1', 'test'].includes(String(env.BLOG_CAPTURE || ''))) msg = 'BLOG_CAPTURE가 꺼져 있습니다(1 또는 test). 기존 사진·단계 그림을 유지합니다.';
      else {
        const d = await bJSON(env, 'post:' + id, null);
        if (!d) msg = '글을 찾지 못했습니다';
        else {
          const art = Object.assign({}, d.art);
          if (!art.captures || !art.captures.length) art.captures = bParseCaptureTargets(art.capture_targets, BLOG_OFFICIAL);
          const cap = await bCapture(env, art, {slug: d.meta.slug, hosts: BLOG_OFFICIAL, manual: true});
          await bPut(env, 'cappreview:' + id, {at: new Date().toISOString(), note: cap.note, ok: !!cap.ok, fallback: !!cap.fallback, hold: !!cap.hold, loginNote: cap.loginNote || '', lines: cap.lines || [], shots: (cap.shots || []).map(s => ({n: s.n, alt: s.alt, caption: s.caption}))});
          return new Response(null, {status: 303, headers: {location: '/admin/blog/capture/?id=' + id, ...ADMIN_H}});
        }
      }
    }
    else if (a === 'reject' && /^[a-f0-9]{16}$/.test(id)) {
      const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = await bJSON(env, 'post:' + id, null);
      if (!m || !d) msg = '글을 찾지 못했습니다';
      else {
        m.status = 'draft'; d.meta.status = 'draft';
        const why = bClean(f.get('note') || '운영자 거절', 160);
        const learned = await bJSON(env, 'learned', []);
        learned.unshift({at: bKST(), kind: 'reject', rule: why});
        await bPut(env, 'learned', learned.slice(0, 30));
        m.flags = (m.flags || []).concat(['운영자 거절']); d.meta.flags = m.flags;
        await bPut(env, 'post:' + id, d); await bPut(env, 'idx', idx);
        await bLog(env, {at: new Date().toISOString(), kind: 'admin', state: 'OK', msg: '거절: ' + m.title + ' · ' + why});
        msg = '거절했습니다. 다음 글 프롬프트에 이유를 넣습니다.';
      }
    }
    else if (a === 'dup' && /^[a-f0-9]{16}$/.test(id)) {
      const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = await bJSON(env, 'post:' + id, null);
      if (!m || !d) msg = '글을 찾지 못했습니다';
      else {
        const nid = bRid();
        const copy = JSON.parse(JSON.stringify(d));
        copy.meta = Object.assign({}, m, {id: nid, status: 'draft', slug: (m.slug || 'post') + '-copy', title: m.title + ' (복사)', published: '', created: bKST() + ' 00:00'});
        copy.art.title = copy.meta.title;
        idx.unshift(copy.meta);
        await bPut(env, 'post:' + nid, copy); await bPut(env, 'idx', idx);
        msg = '복사했습니다. 초안으로 열립니다.';
      }
    }
    else if (a === 'del' && /^[a-f0-9]{16}$/.test(id)) {
      if (f.get('confirm') !== '1') msg = '삭제 확인을 켜야 지울 수 있습니다.';
      else {
        const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id);
        if (!m) msg = '글을 찾지 못했습니다';
        else { m.status = 'trash'; const d = await bJSON(env, 'post:' + id, null); if (d) { d.meta.status = 'trash'; await bPut(env, 'post:' + id, d); } await bPut(env, 'idx', idx); msg = '숨겼습니다: ' + m.title; }
      }
    }
    else if (a === 'photos' && /^[a-f0-9]{16}$/.test(id)) {
      const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = await bJSON(env, 'post:' + id, null);
      if (m && d) { const pr = await bPhotos(env, d.art); if (pr.photos.length) { d.art.photos = pr.photos; m.img = pr.photos[0].tiny; d.meta.img = m.img; m.updated = d.meta.updated = bKST(); await bPut(env, 'post:' + id, d); await bPut(env, 'idx', idx); } msg = '사진 넣기: ' + pr.note; }
      else msg = '글을 찾지 못했습니다';
    }
    else if (a === 'idxn_all' || a === 'idxn_new') { const r = await indexnowRun(env, a === 'idxn_all' ? {force: true, all: true} : {}); msg = r.text; }
    else if (a === 'seo_run') { msg = await seoDaily(env, {submitSitemap: true}); try { const r = await indexnowRun(env, {cron: true}); msg += ' · ' + r.text; } catch (e) {} }
    else if (a === 'topics_clear') { await bPut(env, 'topics', []); msg = '주제 대기열 비움 (다음 실행 때 새로 받음)'; }
    else if (/^[a-f0-9]{16}$/.test(id) && ['pub', 'draft', 'hold', 'trash'].includes(a)) {
      const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = await bJSON(env, 'post:' + id, null);
      if (m && d) {
        if (a === 'pub' && m.issues.length) msg = '품질 기준 미달 글은 공개할 수 없습니다: ' + m.issues.join(', ');
        else {
          m.status = a; d.meta.status = a;
          if (a === 'pub' && !m.published) { m.published = bKST(); d.meta.published = m.published; }
          await bPut(env, 'post:' + id, d); await bPut(env, 'idx', idx);
          msg = '상태 변경: ' + m.title + ' → ' + a;
          if (a === 'pub') msg += ' · ' + await bIndexNow(env, [m.slug]);
          await bLog(env, {at: new Date().toISOString(), kind: 'admin', state: 'OK', msg});
        }
      } else msg = '글을 찾지 못했습니다';
    } else msg = '알 수 없는 동작';
    return new Response(null, {status: 303, headers: {location: '/admin/blog/?m=' + encodeURIComponent(msg.slice(0, 200)), ...ADMIN_H}});
  }
  if (p === '/admin/blog/autosave' || p === '/admin/blog/ai' || p === '/admin/blog/upload' || p === '/admin/blog/preview' || p === '/admin/blog/editor-save') {
    if (request.method !== 'POST' || !admSameOrigin(request, url)) return admPage('<main class="adm-login"><p>잘못된 요청입니다.</p></main>', 403);
    const raw = await request.text();
    let body = {};
    try { body = raw.trim().startsWith('{') ? JSON.parse(raw.slice(0, 200000)) : Object.fromEntries(new URLSearchParams(raw.slice(0, 200000))); } catch (e) { body = {}; }
    const state = bParseEditorPost(body);
    if (p === '/admin/blog/ai') {
      if (!env.GEMINI_API_KEY) return Response.json({error: 'Gemini 키 없음'}, {headers: ADMIN_H});
      try {
        const r = await bGemini(env, '다음 HTML 조각을 운영자 지시대로 한국어로 다듬어 허용 태그만 써 돌려라. 지시: ' + state.instruction + '\n' + state.html.slice(0, 6000), []);
        return Response.json({html: bSanitizeHtml(r.text)}, {headers: ADMIN_H});
      } catch (e) { return Response.json({error: '다듬기 실패'}, {headers: ADMIN_H}); }
    }
    if (p === '/admin/blog/upload') {
      const slug = /^[a-z0-9-]{3,90}$/.test(state.slug) ? state.slug : 'draft';
      let bytes;
      try { bytes = Uint8Array.from(atob(String(body.b64 || '')), c => c.charCodeAt(0)); } catch (e) { return Response.json({error: '파일 형식'}, {headers: ADMIN_H}); }
      if (!bytes.length || bytes.length > 1500000) return Response.json({error: '1.5MB 이하만'}, {headers: ADMIN_H});
      const name = 'up' + bRid().slice(0, 12);
      let src = '';
      if (env.BLOG_IMAGES && bPublicBase(env)) {
        const key = 'blog/' + slug + '/' + name + '.webp';
        await env.BLOG_IMAGES.put(key, bytes, {httpMetadata: {contentType: 'image/webp'}});
        src = bPublicBase(env) + '/' + key;
      } else {
        await env.BLOG.put('img:' + name, bytes, {metadata: {ct: 'image/webp'}});
        src = '/blog/img/' + name + '.webp';
      }
      return Response.json({src, alt: '', caption: ''}, {headers: ADMIN_H});
    }
    if (p === '/admin/blog/preview') {
      const fake = {title: state.title || '제목', desc: state.desc || '설명', slug: state.slug || 'preview', cat: state.cat || 'PDF·문서', status: 'draft', issues: [], flags: [], published: '', updated: bKST(), chars: state.html.length};
      const art = {title: fake.title, desc: fake.desc, summary: [], sections: [{h2: '본문', p: [''], steps: []}], faq: [], tools: state.tool ? [state.tool] : [], sources: [], photos: [], bodyHtml: state.html, stepShots: state.shots || []};
      return new Response(bArticleHtml(url.origin, fake, art, [], true), {headers: {'content-type': 'text/html; charset=utf-8', ...ADMIN_H}});
    }
    const id = state.id;
    const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = id ? await bJSON(env, 'post:' + id, null) : null;
    if (!m || !d) return p === '/admin/blog/autosave' ? Response.json({ok: false}, {headers: ADMIN_H}) : admPage('<main class="adm-login"><p>글을 찾지 못했습니다.</p></main>', 404);
    const applied = bApplyEditor(d.art, d.meta, state, BLOG_CATS);
    if (p === '/admin/blog/autosave') {
      if (m.status === 'pub') d.art.autosave = applied.art.bodyHtml;
      else d.art.bodyHtml = applied.art.bodyHtml;
      await bPut(env, 'post:' + id, d);
      return Response.json({ok: true}, {headers: ADMIN_H});
    }
    if (d.art.aiText) {
      const diff = bDiffFeedback(d.art.aiText, applied.art.bodyHtml);
      if (diff.rule) {
        const learned = await bJSON(env, 'learned', []);
        learned.unshift({at: bKST(), kind: 'edit', rule: diff.rule});
        await bPut(env, 'learned', learned.slice(0, 30));
      }
    }
    d.art = applied.art; if (d.art.aiText == null && m) {}
    Object.assign(m, {title: applied.meta.title, desc: applied.meta.desc, slug: applied.meta.slug, cat: applied.meta.cat, status: applied.meta.status, schedule: applied.meta.schedule, img: applied.meta.img || m.img, updated: bKST()});
    Object.assign(d.meta, m);
    if (!applied.step.ok && m.status === 'pub') { m.status = 'hold'; d.meta.status = 'hold'; m.holdReasons = ['단계·사진·본문 번호 불일치']; d.meta.holdReasons = m.holdReasons; }
    await bPut(env, 'post:' + id, d); await bPut(env, 'idx', idx);
    const note = applied.step.ok ? '저장했습니다.' : '저장했지만 단계 번호가 맞지 않아 공개하지 않습니다.';
    return new Response(null, {status: 303, headers: {location: '/admin/blog/edit/?id=' + id + '&m=' + encodeURIComponent(note), ...ADMIN_H}});
  }
  if (p === '/admin/blog/edit/' || p === '/admin/blog/write/') {
    let d = null;
    if (p === '/admin/blog/write/') {
      if (request.method !== 'POST' || !admSameOrigin(request, url)) return admPage('<main class="adm-login"><p>잘못된 요청입니다.</p></main>', 403);
      const id = bRid();
      d = {meta: {id, slug: 'post-' + bKST().replace(/-/g, ''), title: '새 글', desc: '설명을 입력하세요. 여든 자 이상이면 품질 기준에 맞습니다. 운영자가 직접 쓴 초안입니다.', cat: 'PDF·문서', status: 'draft', schedule: '', score: 0, breakdown: [], issues: [], flags: [], created: bKST()}, art: {title: '새 글', desc: '설명을 입력하세요. 여든 자 이상이면 품질 기준에 맞습니다. 운영자가 직접 쓴 초안입니다.', summary: [], sections: [{h2: '본문', p: [''], steps: []}], faq: [], tools: [], sources: [], photos: []}};
      const idx = await bJSON(env, 'idx', []); idx.unshift(d.meta); await bPut(env, 'idx', idx); await bPut(env, 'post:' + id, d);
      return Response.redirect(url.origin + '/admin/blog/edit/?id=' + id, 303);
    }
    const id = url.searchParams.get('id') || '';
    d = /^[a-f0-9]{16}$/.test(id) ? await bJSON(env, 'post:' + id, null) : null;
    if (!d) return Response.redirect(url.origin + '/admin/blog/?m=' + encodeURIComponent('글을 찾지 못했습니다'), 303);
    const html = bSanitizeHtml(d.art.autosave || d.art.bodyHtml || bSectionsToHtml(d.art));
    const cats = BLOG_CATS.map(c => '<option value="' + bEsc(c) + '"' + (c === d.meta.cat ? ' selected' : '') + '>' + bEsc(c) + '</option>').join('');
    const tools = (typeof BLOG_TOOLS !== 'undefined' ? BLOG_TOOLS : []).map(t => '<option value="' + bEsc(t.slug) + '"' + ((d.art.tools || [])[0] === t.slug ? ' selected' : '') + '>' + bEsc(t.short) + '</option>').join('');
    const score = (d.meta.breakdown || []).map(c => '<li>' + bEsc(c.id) + ' ' + (c.pass ? c.points : 0) + '/' + c.max + (c.reason ? ' · ' + bEsc(c.reason) : '') + '</li>').join('') || '<li>아직 점수 없음</li>';
    const cmds = [['bold','굵게'],['italic','기울임'],['underline','밑줄'],['h2','H2'],['h3','H3'],['ul','목록'],['ol','번호'],['quote','인용'],['hr','구분선'],['link','링크'],['table','표'],['code','코드'],['left','왼쪽'],['center','가운데'],['right','오른쪽'],['undo','실행취소'],['redo','다시실행']];
    const bar = cmds.map(c => '<button type="button" data-cmd="' + c[0] + '">' + c[1] + '</button>').join(' ');
    const page = '<main class="dogubox-shell"><p><a href="/admin/blog/">← 블로그 관리</a></p><h1 style="font-size:22px">글 편집</h1>' +
      '<form id="b-form" method="post" action="/admin/blog/editor-save"><input type="hidden" id="b-id" name="id" value="' + bEsc(d.meta.id) + '"><input type="hidden" id="b-html" name="html" value="">' +
      '<div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:280px"><div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">' + bar + ' <input id="b-color" type="color" value="#d0281c" aria-label="글자색"> <button type="button" id="b-source">HTML</button></div>' +
      '<div id="b-ed" contenteditable="true" style="min-height:360px;border:1px solid #ccc;border-radius:8px;padding:12px;background:#fff">' + html + '</div>' +
      '<textarea id="b-src" style="display:none;width:100%;min-height:360px;font:13px monospace"></textarea>' +
      '<p><button type="submit">저장</button> <button type="button" id="b-prev-d">데스크톱 미리보기</button> <button type="button" id="b-prev-m">휴대폰 미리보기</button></p>' +
      '<div id="b-prev" style="border:1px dashed #ccc;padding:8px"></div></div>' +
      '<aside style="width:260px"><label>제목<br><input id="b-title" name="title" value="' + bEsc(d.art.title || '') + '" style="width:100%"></label><label>설명<br><textarea id="b-desc" name="desc" style="width:100%">' + bEsc(d.art.desc || '') + '</textarea></label>' +
      '<label>주소<br><input id="b-slug" name="slug" value="' + bEsc(d.meta.slug || '') + '" style="width:100%"></label><label>분류<br><select id="b-cat" name="cat">' + cats + '</select></label>' +
      '<label>태그<br><input id="b-tags" name="tags" value="' + bEsc((d.art.tags || []).join(', ')) + '" style="width:100%"></label><label>도구<br><select id="b-tool" name="tool"><option value="">없음</option>' + tools + '</select></label>' +
      '<label>대표 이미지 주소<br><input id="b-hero" name="hero" value="' + bEsc(((d.art.photos || [])[0] || {}).src || '') + '" style="width:100%"></label>' +
      '<label>상태<br><select id="b-status" name="status">' + ['draft','sched','pub','hold'].map(s => '<option value="' + s + '"' + (d.meta.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      '<label>예약<br><input id="b-when" name="schedule" value="' + bEsc(d.meta.schedule || '') + '" placeholder="2026-11-12T09:00"></label>' +
      '<p>점수 ' + bEsc(String(d.meta.score || '없음')) + '</p><ul>' + score + '</ul>' +
      '<label>AI에게 수정 지시<br><textarea id="b-ins" style="width:100%"></textarea></label><p><button type="button" id="b-ai">AI로 다시 다듬기</button></p>' +
      '<p class="dogubox-note">그림은 끌어 놓거나 붙여 넣습니다. R2가 없으면 이 사이트 주소로 저장합니다. 단계 사진의 번호가 본문 ①②③과 다르면 공개하지 않습니다.</p></aside></div></form><script>' + bEditorClientJs() + '</script></main>';
    return admPage(page);
  }
  if (p === '/admin/blog/save') {
    if (request.method !== 'POST' || !admSameOrigin(request, url)) return admPage('<main class="adm-login"><p>잘못된 요청입니다.</p></main>', 403);
    const f = new URLSearchParams((await request.text()).slice(0, 60000)), id = f.get('id') || '';
    const idx = await bJSON(env, 'idx', []), m = idx.find(x => x.id === id), d = /^[a-f0-9]{16}$/.test(id) ? await bJSON(env, 'post:' + id, null) : null;
    let msg;
    if (!m || !d) msg = '글을 찾지 못했습니다';
    else {
      const parsed = bFromText(f.get('body') || ''); parsed.slug = d.meta.slug; parsed.tools = d.art.tools;
      const old = d.art.photos || [];
      parsed.photos = parsed.photoIds === null ? old : parsed.photoIds.map(x => { const ph = old.find(y => y.id === x.id); return ph ? {...ph, alt: bClean(x.alt, 120) || ph.alt} : null; }).filter(Boolean);
      parsed.photo_queries = d.art.pq || [];
      const v = bValidate(parsed, {tools: d.art.tools, cat: d.art.cat, kw: d.art.kw});
      v.art.slug = d.meta.slug;
      if (Array.isArray(d.art.captures)) v.art.captures = d.art.captures;
      if (Array.isArray(d.art.stepShots)) v.art.stepShots = d.art.stepShots;
      if (d.art.loginNote) v.art.loginNote = d.art.loginNote;
      if (Array.isArray(d.art.examples)) v.art.examples = d.art.examples;
      if (d.art.aiText) {
        const diff = bDiffFeedback(d.art.aiText, bToText(v.art));
        if (diff.rule) {
          const learned = await bJSON(env, 'learned', []);
          learned.unshift({at: bKST(), kind: 'edit', rule: diff.rule});
          await bPut(env, 'learned', learned.slice(0, 30));
        }
        v.art.aiText = d.art.aiText;
      }
      const today = bKST(), flags = v.flags.concat(['운영자 수정 ' + today]);
      const upd = {title: v.art.title, desc: v.art.desc, issues: v.issues, flags, chars: v.chars, updated: today, img: (v.art.photos[0] || {}).tiny || ''};
      Object.assign(m, upd); Object.assign(d.meta, upd); d.art = v.art;
      if (m.status === 'pub' && v.issues.length) { m.status = 'hold'; d.meta.status = 'hold'; }
      await bPut(env, 'post:' + id, d); await bPut(env, 'idx', idx);
      await bLog(env, {at: new Date().toISOString(), kind: 'admin', state: 'OK', msg: '수정: ' + m.title + (v.issues.length ? ' (미달 ' + v.issues.join(', ') + ')' : '')});
      msg = '저장했습니다: ' + m.title + (v.issues.length ? ' — 품질 기준 미달: ' + v.issues.join(', ') : ' — 기준 통과');
      if (m.status === 'pub') msg += ' · ' + await bIndexNow(env, [m.slug]);
    }
    return new Response(null, {status: 303, headers: {location: '/admin/blog/?m=' + encodeURIComponent(msg.slice(0, 200)), ...ADMIN_H}});
  }
  if (p === '/admin/blog/shot/') {
    const id = url.searchParams.get('id') || '', n = Number(url.searchParams.get('n') || '');
    if (!/^[a-f0-9]{16}$/.test(id) || !(n >= 1 && n <= 3)) return new Response('bad', {status: 400, headers: ADMIN_H});
    const d = await bJSON(env, 'post:' + id, null);
    if (!d || !/^[a-z0-9-]{3,90}$/.test(d.meta.slug || '')) return new Response('no', {status: 404, headers: ADMIN_H});
    let buf = null;
    if (bCaptureStore(env) === 'r2') {
      const obj = await env.BLOG_IMAGES.get('blog/' + d.meta.slug + '/step-' + n + '.webp');
      if (obj) buf = await obj.arrayBuffer();
    } else if (env.BLOG) {
      buf = await env.BLOG.get('img:' + await bShotName(d.meta.slug, n), {type: 'arrayBuffer'}).catch(() => null);
    }
    if (!buf) return new Response('no', {status: 404, headers: ADMIN_H});
    return new Response(buf, {headers: {'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', ...ADMIN_H}});
  }
  if (p === '/admin/blog/capture/') {
    const id = url.searchParams.get('id') || '';
    const d = /^[a-f0-9]{16}$/.test(id) ? await bJSON(env, 'post:' + id, null) : null;
    const prev = d ? await bJSON(env, 'cappreview:' + id, null) : null;
    if (!d || !prev) return Response.redirect(url.origin + '/admin/blog/?m=' + encodeURIComponent('캡처 미리보기가 없습니다'), 303);
    const figs = (prev.shots || []).map(s => bShotFig({src: '/admin/blog/shot/?id=' + id + '&n=' + s.n, alt: s.alt, caption: s.caption}, bEsc)).join('');
    const lines = (prev.lines || []).map(x => '<p>' + bEsc(x) + '</p>').join('');
    return admPage('<main class="dogubox-shell"><p><a href="/admin/blog/">← 블로그 관리</a></p><h1 style="font-size:22px">화면 캡처 미리보기</h1><p class="dogubox-note">' + bEsc(prev.note || '') + (prev.fallback ? ' 글은 바꾸지 않았습니다. 기존 사진·단계 그림을 유지합니다.' : ' 공개 상태는 바꾸지 않았습니다.') + '</p>' + lines + (prev.loginNote ? '<p>' + bEsc(prev.loginNote) + '</p>' : '') + figs + '</main>');
  }
  if (p !== '/admin/blog/') return Response.redirect(url.origin + '/admin/blog/', 303);
  const [idx, cfg, log, topics, ixRaw] = await Promise.all([bJSON(env, 'idx', []), bJSON(env, 'cfg', {auto: false}), bJSON(env, 'log', []), bJSON(env, 'topics', []), bJSON(env, 'idxn_site', {})]);
  const keyInfo = indexnowKeyInfo(env);
  const ixn = indexnowNormalizeState(ixRaw);
  let seoSec = ''; try { seoSec = await seoAdminSection(env); } catch (e) { seoSec = ''; }
  const btn = (a, id, label, extra) => '<form method="post" action="/admin/blog/act" style="display:inline"><input type="hidden" name="a" value="' + a + '">' + (id ? '<input type="hidden" name="id" value="' + id + '">' : '') + '<button type="submit"' + (extra || '') + '>' + label + '</button></form>';
  const st = {pub: '공개', draft: '승인 대기', hold: '보류', trash: '숨김'};
  const rej = id => '<form method="post" action="/admin/blog/act" style="display:inline"><input type="hidden" name="a" value="reject"><input type="hidden" name="id" value="' + id + '"><input name="note" placeholder="거절 이유" maxlength="160" style="width:8em"> <button type="submit">거절</button></form>';
  const qf = (url.searchParams.get('q') || '').trim();
  const fst = url.searchParams.get('st') || '';
  let shown = idx.filter(x => fst === 'trash' ? x.status === 'trash' : x.status !== 'trash');
  if (fst && fst !== 'trash' && fst !== 'all') shown = shown.filter(x => x.status === fst);
  if (qf) shown = shown.filter(x => (x.title + ' ' + (x.slug || '') + ' ' + (x.cat || '')).includes(qf));
  const rows = shown.slice(0, 60).map(x => '<tr><td>' + bEsc(st[x.status] || x.status) + (x.score ? '<br>' + bEsc(String(x.score)) + '점' : '') + '</td><td><a href="' + (x.status === 'pub' ? '/blog/' + x.slug + '/' : '/blog/draft/' + x.id + '/') + '" target="_blank" rel="noopener">' + bEsc(x.title) + '</a><br><small>' + bEsc(x.created) + ' · ' + bEsc(x.cat) + ' · ' + (x.chars || 0) + '자 · ' + bEsc(x.model || '') + ((x.issues || []).length ? ' · <b style="color:#b42318">미달: ' + bEsc(x.issues.join(', ')) + '</b>' : '') + ((x.flags || []).length ? ' · <b style="color:#b45309">확인: ' + bEsc(x.flags.join(', ')) + '</b>' : '') + ((x.holdReasons || []).length ? ' · <b style="color:#b42318">보류: ' + bEsc(x.holdReasons.join(' / ')) + '</b>' : '') + (x.breakdown ? '<br>점수: ' + x.breakdown.map(c => bEsc(c.id) + ' ' + (c.pass ? c.points : 0) + '/' + c.max).join(' · ') : '') + '</small></td><td style="white-space:nowrap">' +
    (x.status !== 'pub' && !(x.issues || []).length ? btn('pub', x.id, '승인') + ' ' : '') + (x.status === 'pub' ? btn('draft', x.id, '비공개로') + ' ' : '') + rej(x.id) + ' <a href="/admin/blog/edit/?id=' + x.id + '">수정</a> ' + btn('dup', x.id, '복제') + ' <form method="post" action="/admin/blog/act" style="display:inline"><input type="hidden" name="a" value="del"><input type="hidden" name="id" value="' + x.id + '"><label><input type="checkbox" name="confirm" value="1"> 삭제 확인</label> <button type="submit">삭제</button></form> ' + btn('photos', x.id, '사진 다시 찾기') + ' ' + btn('capture', x.id, '화면 캡처 시험') + '</td></tr>').join('');
  const m = url.searchParams.get('m');
  const dailyNow = bDailyCap(env, cfg);
  const usage = bUsageEstimate(dailyNow, {quality: String(env.BLOG_QUALITY || '') === '1', capture: String(env.BLOG_CAPTURE || '') === '1'});
  const learned = await bJSON(env, 'learned', []);
  const conf = 'KV 연결됨 · Gemini 키 ' + (env.GEMINI_API_KEY ? '등록됨' : '<b style="color:#b42318">없음</b>') + ' · 사진 키 ' + ([['Pexels', env.PEXELS_API_KEY], ['Unsplash', env.UNSPLASH_ACCESS_KEY], ['Pixabay', env.PIXABAY_API_KEY]].filter(x => x[1]).map(x => x[0]).join('·') || '<b style="color:#b45309">없음 — 사진 없이 작성</b>') + ' · 기본 모델 ' + bEsc(env.GEMINI_MODEL || BLOG_DEFAULT_MODEL) + ' · 품질 ' + (String(env.BLOG_QUALITY || '') === '1' ? '켜짐' : '꺼짐') + ' · 캡처 ' + (String(env.BLOG_CAPTURE || '') === '1' ? '켜짐' : '꺼짐');
  const body = '<main class="dogubox-shell"><header class="dogubox-heading"><div><a href="/admin/">← 통계</a><p class="dogubox-eyebrow">운영자 전용</p><h1>블로그 관리</h1><p>' + conf + ' · 오늘 ' + bTodayCount(idx, bKST(), String(env.BLOG_QUALITY || '') === '1') + '편</p></div></header>' +
    (m ? '<p class="dogubox-note" style="background:#eef8f1;padding:10px 12px;border-radius:10px">' + bEsc(m) + '</p>' : '') +
    '<section style="margin:12px 0">' + '<form method="post" action="/admin/blog/write/" style="display:inline"><button type="submit">새 글</button></form> ' + btn('gen', '', '지금 초안 만들기 (1~3분)') + ' ' + (cfg.auto ? btn('auto_off', '', '자동 공개 끄기') + ' <b>자동 공개 켜짐</b> (숫자 포함·미달 글은 승인 대기)' : btn('auto_on', '', '자동 공개 켜기') + ' 자동 공개 꺼짐 — 초안은 승인 후 공개') + '<form method="post" action="/admin/blog/act" style="margin-top:8px">하루 발행 <input name="daily" type="number" min="1" max="4" value="' + dailyNow + '" style="width:4em"> 편 <input type="hidden" name="a" value="daily"><button type="submit">저장</button> <small>' + bEsc(bUsageText(usage)) + '</small></form></section>' +
    '<section style="margin:12px 0;padding:10px 12px;background:#f6f8fc;border-radius:10px"><b>검색엔진 알림 (IndexNow)</b> ' + (keyInfo.key ? '켜짐' : '꺼짐') + ' · 키 출처: ' + bEsc(keyInfo.source === 'INDEXNOW_KEY' ? '대시보드 INDEXNOW_KEY (기본 공개 키보다 우선)' : keyInfo.source === '기본 공개 키' ? '기본 공개 키 (INDEXNOW_KEY 없음. 예전 키 파일로 계속 보냄)' : '없음') + '<br><small>보낸 주소 ' + bEsc(INDEXNOW_ENDS.map(e => e[0] + ' ' + ((ixn.eng || {})[e[0]] || []).length).join(' · ')) + (ixn.last ? ' · 마지막: ' + bEsc(ixn.at || '') + ' · ' + bEsc(ixn.last) : '') + '</small><br>' + btn('idxn_new', '', '변경된 주소만 보내기') + ' ' + btn('idxn_all', '', '전체 다시 보내기') + ' <small>네이버 직접 주소는 한 번에 1만 개, Bing·공용 주소는 50개. 이미 idxn_site 에 있는 주소는 다시 보내지 않습니다.</small></section>' +
    seoSec +
    '<form method="get" action="/admin/blog/" style="margin:8px 0"><input name="q" value="' + bEsc(qf) + '" placeholder="제목·주소 검색" aria-label="글 검색"> <select name="st" aria-label="상태"><option value="">숨김 제외</option>' + ['draft','sched','pub','hold','trash'].map(s => '<option value="' + s + '"' + (fst === s ? ' selected' : '') + '>' + bEsc(s) + '</option>').join('') + '</select> <button type="submit">보기</button></form>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px" border="1" cellpadding="6"><thead><tr><th>상태</th><th>글</th><th>동작</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3">아직 글이 없습니다.</td></tr>') + '</tbody></table>' +
    '<h2 style="font-size:17px;margin-top:22px">주제 대기열 ' + topics.length + '개 ' + btn('topics_clear', '', '비우기') + '</h2><ol>' + topics.map(t => '<li>' + bEsc(t.t) + ' <small>(' + bEsc(t.cat || '') + ' · ' + bEsc((t.tools || []).join(',')) + (t.vol ? ' · 검색량 ' + bEsc(String(t.vol)) : '') + ')</small></li>').join('') + '</ol>' +
    '<h2 style="font-size:17px;margin-top:22px">운영자 수정에서 배운 규칙 ' + learned.length + '개</h2><ol>' + bLearnedAdminHtml(learned, bEsc) + '</ol>' +
    '<h2 style="font-size:17px;margin-top:22px">최근 실행</h2><ol>' + log.slice(0, 12).map(l => '<li><small>' + bEsc(l.at) + ' · ' + bEsc(l.kind) + ' · ' + bEsc(l.state) + ' ' + bEsc(l.status || '') + ' ' + bEsc(l.msg || '') + (l.log ? ' — ' + bEsc(l.log.join(' / ')) : '') + '</small></li>').join('') + '</ol></main>';
  return admPage(body);
}
