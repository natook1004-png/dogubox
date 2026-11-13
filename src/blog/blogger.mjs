// 구글 블로거(googooglegle.blogspot.com) 글쓰기 — Apps Script(jbwCreateDraft)에서 이관 (2026-11-13).
// 도구박스 블로그 엔진(bGemini·bValidate·bPhotos·bStepsSvg)을 그대로 쓰고, 결과를 영학AI Worker(서비스 바인딩 YH)로 보내
// Blogger 비공개 초안으로 등록한다. 공개 발행은 기존 Apps Script 08:48 게이트(사진 3·도해 3·1000자)가 한다.
// 켜기: 변수 BLOGGER_WRITER = "1" + 서비스 바인딩 YH. 꺼져 있으면 아무것도 하지 않는다.
// 저장: KV(BLOG) bg:topics · bg:idx · bg:log · bg:day (도구박스 글 키와 섞이지 않음)

const BG_COLOR = '#1a73e8';
const BG_TYPES = ['민원', '경제'];

export function bgEnabled(env) {
  return !!(env && String(env.BLOGGER_WRITER || '') === '1' && env.BLOG && env.GEMINI_API_KEY && env.YH);
}

export function bgTopicPrompt(existing, n) {
  return ['너는 한국 생활 정보 블로그(구글 블로거)의 편집장이다. 다음에 쓸 글 주제 ' + n + '개를 고른다.',
    '', '[유형] 민원 / 경제',
    '- 민원: 정부24·주민센터·법원·경찰 등 공공 서류 발급·신고·신청 절차',
    '- 경제: 연말정산·종합소득세·근로장려금·4대보험·국민연금·건강보험·급여·수당·환급의 조회·신청 절차',
    '', '[조건]',
    '1. 1년 내내 검색되는 상시 how-to. 특정 연도·명절·뉴스·정책 발표 의존 금지. 제목에 연도 숫자 금지.',
    '2. 사람들이 검색창에 치는 구체적 상황 (예: "건강보험 자격득실확인서 인터넷 발급").',
    '3. 금지: 건강·질병, 투자 추천, 대출, 코인, 도박, 성인, 불법·우회.',
    '4. 제목 40자 이내, 핵심 검색어를 앞쪽에. [이미 있는 글]과 같거나 겹치는 의도 금지.',
    '', '[이미 있는 글]', existing.slice(0, 300).map(t => '- ' + t).join('\n'),
    '', '[출력] JSON만: {"topics":[{"t":"제목","kw":"핵심 검색어","type":"민원","why":"누가 어떤 상황에서 검색하는지 한 줄"}]}'].join('\n');
}

export function bgArticlePrompt(tp, today) {
  return ['너는 한국어 생활 정보 안내글을 쓰는 편집자다. 아래 주제로 블로그 글 1편을 쓴다. 오늘은 ' + today + '.',
    '', '[주제] ' + tp.t, '[핵심 검색어] ' + tp.kw, '[유형] ' + tp.type,
    '', '[원칙 — 정확성이 최우선]',
    '1. 확실하지 않은 내용은 쓰지 않는다. 메뉴 이름·버튼 위치처럼 바뀌기 쉬운 것은 "보통", "사이트 개편에 따라 다를 수 있음"으로 쓴다.',
    '2. 수수료·금액·요율·기한 숫자는 널리 확인된 경우만 쓰고 바로 뒤에 "(변경될 수 있으니 공식 안내 확인)"을 붙인다. 모르면 "공식 사이트에서 확인".',
    '3. sources에는 실제 공식 기관·서비스의 첫 화면 주소만 (예: https://www.gov.kr/). 세부 경로 금지. 2~4개.',
    '4. 과장·광고 문구, "100%", "무조건" 금지. 존댓말, 짧은 문장.',
    '', '[구성]', '- title: 45자 이내, 핵심 검색어로 시작', '- desc: 80~150자 요약',
    '- summary: 핵심 3줄 (각 60자 이내)',
    '- sections: 5~7개. 각 {h2, p:[문단 2~3개, 각 80~220자], steps:[순서가 있으면 3~6단계, 각 40자 이내]}. steps가 있는 섹션을 3개 이상 둔다',
    '  첫 섹션은 "어떤 경우에 필요한가", 마지막 섹션은 "자주 하는 실수와 확인할 것"',
    '- faq: 3~5개 {q, a} (a는 60~200자)', '- sources: [{name, url}]',
    '- photo_queries: 무료 사진 검색용 영어 검색어 3개 (일반 장면. 상표·로고·글자·특정 인물 금지)',
    '', '[출력] JSON만. 코드펜스 금지. {"title":"","desc":"","summary":[],"sections":[],"faq":[],"sources":[],"photo_queries":[]}'].join('\n');
}

// Blogger 본문 HTML. 사진 3장(figure+img)·도해 3개(figure+svg)를 반드시 넣는다(발행 게이트 기준).
// esc·stepsSvg는 blog.js의 bEsc·bStepsSvg를 넘겨받는다(테스트에서 바꿔 끼울 수 있게).
export function bgHtml(art, photos, esc, stepsSvg, origin) {
  const abs = s => /^https?:\/\//.test(s || '') ? s : (origin || 'https://dogubox.kr') + (s || '');
  const svg = (t, list) => stepsSvg(t, list).replace(/var\(--c\)/g, BG_COLOR);
  const fig = ph => '<figure style="margin:24px 0"><img src="' + esc(abs(ph.src)) + '" width="1200" height="627" style="width:100%;height:auto" alt="' + esc(ph.alt || art.title) + '" loading="lazy">' +
    '<figcaption style="font-size:13px;color:#5d6570">사진: <a href="' + esc(ph.byUrl || ph.url || '') + '" rel="nofollow noopener" target="_blank">' + esc(ph.by || ph.site || '') + '</a> / ' + esc(ph.site || 'Pexels') + '</figcaption></figure>';
  const svgs = [];
  for (const s of art.sections) if (s.steps.length >= 2 && svgs.length < 3) svgs.push({after: s, html: svg(s.h2, s.steps)});
  if (svgs.length < 3 && art.summary.length >= 2) svgs.push({after: null, html: svg('핵심 정리', art.summary)});
  if (svgs.length < 3 && art.faq.length >= 2) svgs.push({after: null, html: svg('자주 묻는 질문', art.faq.map(f => f.q))});
  const out = [];
  if (photos[0]) out.push(fig(photos[0]));
  out.push('<p>' + esc(art.desc) + '</p>');
  if (art.summary.length) out.push('<h2>핵심 요약</h2><ul>' + art.summary.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>');
  art.sections.forEach((s, i) => {
    out.push('<h2>' + esc(s.h2) + '</h2>' + s.p.map(x => '<p>' + esc(x) + '</p>').join(''));
    if (s.steps.length) out.push('<ol>' + s.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>');
    const d = svgs.find(x => x.after === s); if (d) out.push(d.html);
    if (i === 1 && photos[1]) out.push(fig(photos[1]));
    if (i === 3 && photos[2]) out.push(fig(photos[2]));
  });
  svgs.filter(x => !x.after).forEach(x => out.push(x.html));
  if (photos[2] && art.sections.length < 4) out.push(fig(photos[2]));
  if (art.faq.length) out.push('<h2>자주 묻는 질문</h2>' + art.faq.map(f => '<p><b>Q. ' + esc(f.q) + '</b><br>A. ' + esc(f.a) + '</p>').join(''));
  if (art.sources.length) out.push('<h2>공식 안내</h2><ul>' + art.sources.map(s => '<li><a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(s.name) + '</a></li>').join('') + '</ul>');
  out.push('<p style="font-size:13px;color:#5d6570">서류를 PDF로 합치거나 용량을 줄여야 하면 <a href="https://dogubox.kr/" target="_blank">도구박스 무료 도구</a>를 쓸 수 있습니다(파일을 서버에 올리지 않음).</p>');
  const html = out.join('\n');
  return {html, imgN: (html.match(/<img/g) || []).length, svgN: (html.match(/<svg/g) || []).length};
}

async function bgFillTopics(env, idx, log) {
  let q = await bJSON(env, 'bg:topics', []);
  if (q.length >= 3) return q;
  let spot = [];
  try { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000); const r0 = await fetch(BLOGSPOT_FEED, {signal: ac.signal}); clearTimeout(tm);
    if (r0.ok) spot = (((await r0.json()).feed || {}).entry || []).map(e => String((e.title || {}).$t || '')).filter(Boolean); } catch (e) {}
  const own = spot.concat(idx.map(x => x.title), q.map(x => x.t));
  const kws = idx.map(x => x.kw || '').concat(q.map(x => x.kw)).filter(Boolean);
  const r = await bGemini(env, bgTopicPrompt(own, 8), log);
  let add = 0;
  for (const x of (bParseJSON(r.text).topics || [])) {
    const t = bClean(x.t, 50), kw = bClean(x.kw, 40), type = BG_TYPES.includes(x.type) ? x.type : '';
    if (!t || !kw || !type || BLOG_BAN.test(t + kw) || /20\d\d/.test(t)) continue;
    if (own.some(o => bSim(t, o) >= 0.6) || kws.some(k => bSim(kw, k) >= 0.8)) continue;
    q.push({t, kw, type, why: bClean(x.why, 80), at: bKST()}); own.push(t); kws.push(kw); add++;
    if (q.length >= 8) break;
  }
  log.push('블로거 주제 보충 ' + add + '개 (블로그스팟 ' + spot.length + '개 대조)');
  await bPut(env, 'bg:topics', q);
  return q;
}

// 하루 1편. 07:15 KST 슬롯에서 쓰고, 실패하면 같은 날 다음 슬롯(10:15·13:15)에서 다시 시도한다.
export async function bgRun(env, opt) {
  opt = opt || {};
  if (!bgEnabled(env)) return {state: 'OFF'};
  const today = bKST();
  if (!opt.force && (await bJSON(env, 'bg:day', '')) === today) return {state: 'SKIP', msg: '오늘 블로거 글 완료'};
  if (!opt.force) { const h = new Date().getUTCHours(); if (h === 8) return {state: 'SKIP', msg: '17시 슬롯은 블로거 글 안 씀'}; }
  const log = [], at = new Date().toISOString();
  const idx = await bJSON(env, 'bg:idx', []);
  let res;
  try {
    const q = await bgFillTopics(env, idx, log);
    if (!q.length) throw new Error('쓸 주제가 없습니다');
    const tp = q[0];
    const r = await bGemini(env, bgArticlePrompt(tp, today), log);
    const v = bValidate(bParseJSON(r.text), {t: tp.t, kw: tp.kw, cat: '경제', tools: []});
    const issues = v.issues.filter(x => x !== '연결 도구 없음');
    if (issues.length) { await bPut(env, 'bg:topics', q.slice(1).concat([tp])); throw new Error('기준 미달: ' + issues.join(', ')); }
    const pr = await bPhotos(env, v.art, 3); log.push(pr.note);
    const b = bgHtml(v.art, pr.photos, bEsc, bStepsSvg, 'https://dogubox.kr');
    if (b.imgN < 3 || b.svgN < 3) { await bPut(env, 'bg:topics', q.slice(1).concat([tp])); throw new Error('사진 ' + b.imgN + '·도해 ' + b.svgN + ' — 게이트 미달로 올리지 않음'); }
    const resp = await env.YH.fetch('http://internal/internal/blogger-draft', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({title: v.art.title, html: b.html, labels: [tp.type]})});
    const j = await resp.json().catch(() => ({}));
    if (!resp.ok || !j.ok) throw new Error('Blogger 초안 등록 실패: ' + String(j.message || resp.status).slice(0, 120));
    idx.unshift({at: today, title: v.art.title, kw: tp.kw, type: tp.type, postId: String(j.id || ''), provider: j.provider || '', chars: v.chars, model: r.model});
    await bPut(env, 'bg:idx', idx.slice(0, 300));
    await bPut(env, 'bg:topics', q.slice(1));
    await bPut(env, 'bg:day', today);
    res = {state: 'OK', title: v.art.title, postId: j.id, imgN: b.imgN, svgN: b.svgN, chars: v.chars};
  } catch (e) {
    res = {state: 'ERROR', msg: String(e && e.message || e).slice(0, 300)};
  }
  const l = await bJSON(env, 'bg:log', []); l.unshift({at, kind: opt.force ? 'manual' : 'cron', ...res, log: log.slice(-8)}); await bPut(env, 'bg:log', l.slice(0, 30));
  return res;
}
