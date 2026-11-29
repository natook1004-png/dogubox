// 블로그 품질 파이프라인. BLOG_QUALITY=1 일 때만 글쓰기에 쓴다.
// 주제 대기열은 이슈 #72 검색량으로 채우고, 비면 연관 검색어로 다시 채운다.
// 점수는 코드가 매기고, 기준 미달이면 보류한 뒤 메일 또는 관리 기록으로 알린다.

export const BLOG_SCORE_MIN = 80;
export const BLOG_REWRITE_MAX = 2;
export const BLOG_DAILY_DEFAULT = 2;
export const BLOG_DAILY_MAX = 4;
export const BLOG_CRON_UTC_HOURS = [22, 1, 4, 8];
export const BLOG_SLOT_LABELS = ['07:15', '10:15', '13:15', '17:15'];

// 2026 공식 수치. 글의 예시를 이 표와 계산식으로 맞춘다.
// 최저임금: 고용노동부고시 제2025-47호 (2026-01-01~12-31) 시급 10,320원, 월 209시간 2,156,880원.
// 국민연금 근로자 4.75%: 4대사회보험 정보연계센터 2026.
// 건강보험 보수월액 7.19%의 절반 3.595%, 장기요양 0.9448%/7.19%, 원단위 절사. 같은 사이트 예시(월급 200만 원).
// 고용보험 실업급여 근로자 0.9%. 부가세 10%는 부가가치세법, 포함 금액 나눔은 장부 splitVat 와 같다.
export const BLOG_RATES_2026 = {
  minWage: 10320,
  minMonthHours: 209,
  pensionEmployee: 0.0475,
  healthTotal: 0.0719,
  careOnHealth: 0.009448 / 0.0719,
  employEmployee: 0.009,
  vat: 0.1
};

const B_CLICHE = ['이번 글에서는', '알아보겠습니다', '살펴보겠습니다', '결론적으로', '종합해 보면', '도움이 되셨길', '핵심을 정리하면', '다양한 측면', '폭넓게 알아', '완벽 가이드', '꼭 알아야 할', '혁신적인', '총정리해 보겠습니다', '여러분,', '안녕하세요'];

export const BLOG_SEED = [
  {kw: '대출이자 계산', t: '대출이자 계산하는 법', vol: 276500, cat: '경제', peak: [], related: ['원리금균등 상환', '원금균등 상환'], tool: ''},
  {kw: '연봉 실수령액', t: '연봉 실수령액 계산하는 법', vol: 309900, cat: '경제', peak: [1, 2], related: ['월급 실수령액'], tool: ''},
  {kw: '퍼센트 계산', t: '퍼센트 계산하는 법', vol: 572200, cat: '경제', peak: [], related: ['할인율 계산', '비율 계산'], tool: ''},
  {kw: '퇴직금 계산', t: '퇴직금 계산하는 법', vol: 263300, cat: '경제', peak: [12, 1, 2], related: ['1일 평균임금'], tool: ''},
  {kw: '날짜 계산', t: '날짜 사이 일수 계산하는 법', vol: 506000, cat: '서류·민원', peak: [], related: ['디데이 계산'], tool: ''},
  {kw: '적금 이자', t: '적금 이자 계산하는 법', vol: 178400, cat: '경제', peak: [], related: ['예금 이자', '단리 이자'], tool: ''},
  {kw: '시급 계산', t: '시급으로 월급 계산하는 법', vol: 170700, cat: '경제', peak: [1], related: ['최저시급', '주휴수당'], tool: ''},
  {kw: '4대보험 계산', t: '4대보험 계산하는 법', vol: 89300, cat: '경제', peak: [1, 3], related: ['국민연금 보험료', '건강보험료'], tool: ''},
  {kw: '부가세 계산', t: '부가세 포함 금액에서 공급가액 나누는 법', vol: 81600, cat: '경제', peak: [1, 4, 7, 10], related: ['공급가액', '면세'], tool: 'quotation'},
  {kw: '실업급여 계산', t: '실업급여 예상액 보는 법', vol: 94700, cat: '경제', peak: [1, 2, 3], related: ['구직급여'], tool: ''},
  {kw: '평수 계산', t: '제곱미터를 평수로 바꾸는 법', vol: 132000, cat: '서류·민원', peak: [], related: ['평수 환산'], tool: ''},
  {kw: '주휴수당', t: '주휴수당 계산하는 법', vol: 67100, cat: '경제', peak: [1], related: ['주 15시간'], tool: ''},
  {kw: '3.3% 원천징수', t: '3.3% 원천징수 계산하는 법', vol: 20540, cat: '경제', peak: [5], related: ['프리랜서 세금'], tool: 'quotation'},
  {kw: '연차 계산', t: '연차 일수 계산하는 법', vol: 27060, cat: '서류·민원', peak: [1, 12], related: ['연차수당'], tool: 'leave-request'},
  {kw: '종합소득세', t: '종합소득세 신고 전에 볼 것', vol: 17870, cat: '경제', peak: [5], related: ['소득세 계산'], tool: ''},
  {kw: '전기요금', t: '전기요금 누진 구간 보는 법', vol: 26770, cat: '경제', peak: [7, 8], related: ['주택용 전기'], tool: ''},
  {kw: '취득세', t: '주택 취득세 보는 법', vol: 30880, cat: '경제', peak: [], related: ['취득세 세율'], tool: ''},
  {kw: '글자수 세기', t: '제출 글자수를 공백 포함으로 맞추는 법', vol: 1000800, cat: 'PDF·문서', peak: [], related: ['바이트 계산'], tool: 'char-count'},
  {kw: 'PDF 합치기', t: '등본 PDF 여러 장을 하나로 합치는 법', vol: 55470, cat: 'PDF·문서', peak: [], related: ['PDF 병합'], tool: 'pdf-merge'},
  {kw: 'PDF 용량', t: '제출용 PDF 용량 줄이는 법', vol: 26470, cat: 'PDF·문서', peak: [], related: ['PDF 압축'], tool: 'pdf-compress'},
  {kw: '증명사진', t: '증명사진 규격에 맞춰 자르는 법', vol: 55400, cat: '사진·이미지', peak: [], related: ['여권사진 규격'], tool: 'image-crop'},
  {kw: '사진 용량', t: '제출용 사진 용량 줄이는 법', vol: 22700, cat: '사진·이미지', peak: [], related: ['이미지 압축'], tool: 'image-compress'},
  {kw: '사직서', t: '사직서 쓰고 PDF로 저장하는 법', vol: 21980, cat: '서류·민원', peak: [], related: ['사직서 양식'], tool: 'resignation-letter'},
  {kw: '견적서 부가세', t: '견적서에 부가세를 넣는 법', vol: 12030, cat: '온라인 판매', peak: [1, 4, 7, 10], related: ['공급가액'], tool: 'quotation'},
  {kw: '도장', t: '문서에 넣을 도장 이미지를 만드는 법', vol: 13300, cat: '서류·민원', peak: [], related: ['전자도장'], tool: 'dojang'},
  {kw: '재직증명서', t: '재직증명서 양식 작성하는 법', vol: 15230, cat: '서류·민원', peak: [], related: ['재직증명서 발급'], tool: 'employment-certificate'},
  {kw: '위임장', t: '위임장 작성하고 서명하는 법', vol: 15520, cat: '서류·민원', peak: [], related: ['위임장 양식'], tool: 'power-of-attorney'},
  {kw: '차용증', t: '차용증 쓰는 법', vol: 21330, cat: '서류·민원', peak: [], related: ['가족 차용증'], tool: 'loan-agreement'}
];

export function bQEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

export function bDailyCap(env, cfg) {
  const fromCfg = cfg && cfg.daily != null && String(cfg.daily) !== '' ? cfg.daily : null;
  const raw = fromCfg != null ? fromCfg : (env && env.BLOG_DAILY_POSTS);
  let n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) n = BLOG_DAILY_DEFAULT;
  if (n > BLOG_DAILY_MAX) n = BLOG_DAILY_MAX;
  return n;
}
export function bSlotPlan(daily) {
  const slots = BLOG_SLOT_LABELS.length;
  let n = daily | 0;
  if (n < 1) n = 1;
  if (n > slots) n = slots;
  if (n === 1) return [0];
  const out = [];
  for (let i = 0; i < n; i++) out.push(Math.round(i * (slots - 1) / (n - 1)));
  return [...new Set(out)];
}
export function bSlotLabels(daily) {
  return bSlotPlan(daily).map(i => BLOG_SLOT_LABELS[i] + ' KST');
}
export function bCronSlotIndex(d) {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return -1;
  return BLOG_CRON_UTC_HOURS.indexOf(dt.getUTCHours());
}
export function bSlotAllowed(slotIndex, todayCount, daily) {
  const plan = bSlotPlan(daily);
  if (todayCount >= plan.length) return false;
  if (slotIndex == null || slotIndex < 0) return true;
  return slotIndex >= plan[todayCount];
}
export function bUsageEstimate(daily, opt) {
  const quality = !!(opt && opt.quality);
  const capture = !!(opt && opt.capture);
  const n = bDailyCap({BLOG_DAILY_POSTS: daily}, {});
  return {
    daily: n,
    aiLow: n * (quality ? 5 : 1),
    aiHigh: n * (quality ? 11 : 2),
    browserLow: capture ? n * 1 : 0,
    browserHigh: capture ? n * 2 : 0,
    slots: bSlotLabels(n)
  };
}
export function bUsageText(est) {
  return '하루 ' + est.daily + '편 · 슬롯 ' + est.slots.join(', ')
    + ' · Gemini 약 ' + est.aiLow + '~' + est.aiHigh + '회/일'
    + ' · Browser Rendering 약 ' + est.browserLow + '~' + est.browserHigh + '분/일';
}

function bCoreQ(s) {
  return String(s || '').toLowerCase().replace(/[\s ·,.:;!?'"“”‘’()[\]{}<>~\-_/|0-9—]+/g, '');
}
export function bQueueDup(title, existing) {
  const a = bCoreQ(title);
  if (a.length < 4) return false;
  for (const raw of existing || []) {
    const b = bCoreQ(raw);
    if (!b) continue;
    if (a === b) return true;
    const A = new Set(), B = new Set();
    for (let i = 0; i < a.length - 1; i++) A.add(a.slice(i, i + 2));
    for (let i = 0; i < b.length - 1; i++) B.add(b.slice(i, i + 2));
    if (!A.size || !B.size) continue;
    let inter = 0;
    for (const x of A) if (B.has(x)) inter++;
    if (inter / Math.min(A.size, B.size) >= 0.72) return true;
  }
  return false;
}
const B_SEED_BAN = /(카지노|토토|도박|성인|카드론|코인|비트코인|가상자산|주식\s?추천|종목\s?추천|질병|증상|치료|복용|다이어트|영양제|불법|해킹|우회|크랙|대출\s?광고|대출\s?추천|유튜브|youtube)/i;
export function bTopicWeight(item, month) {
  const vol = Number(item && item.vol) || 1;
  const peak = item && item.peak || [];
  const season = peak.length ? (peak.includes(month) ? 1.7 : 0.85) : 1;
  return vol * season;
}
function bSeedRow(item, angle) {
  const kw = angle ? (item.kw + ' ' + angle) : item.kw;
  const t = angle ? (item.t + ' — ' + angle) : item.t;
  return {t, kw, cat: item.cat || '경제', tools: item.tool ? [item.tool] : [], why: '검색량 ' + (item.vol || 0), vol: item.vol || 0, at: ''};
}
export function bRefillQueue(queue, existing, month, limit, tools) {
  const q = Array.isArray(queue) ? queue.slice() : [];
  const titles = (existing || []).concat(q.map(x => (x.t || '') + ' ' + (x.kw || '')));
  const known = new Set((tools || []).map(t => t.slug || t));
  const cap = Math.max(4, limit || 8);
  const pool = BLOG_SEED.map(s => Object.assign({}, s, {w: bTopicWeight(s, month)})).sort((a, b) => b.w - a.w);
  const rows = [];
  for (const s of pool) {
    rows.push(s);
    for (const rel of s.related || []) rows.push(Object.assign({}, s, {kw: rel, t: rel + ' 계산하는 법', vol: Math.round((s.vol || 1000) * 0.35), related: [], w: s.w * 0.5}));
  }
  const angles = ['1인 사업자가 처음 볼 때', '직원이 대신 준비할 때', '제출 직전에 다시 볼 때'];
  function pushRow(row) {
    if (q.length >= cap) return;
    if (B_SEED_BAN.test((row.t || '') + (row.kw || ''))) return;
    if (row.tool && known.size && !known.has(row.tool)) row = Object.assign({}, row, {tool: ''});
    if (bQueueDup(row.t, titles) || bQueueDup(row.kw, titles)) return;
    const item = bSeedRow(row, row.angle || '');
    q.push(item);
    titles.push(item.t, item.kw);
  }
  for (const row of rows) pushRow(row);
  if (q.length < Math.min(4, cap)) {
    for (const s of pool) for (const angle of angles) pushRow(Object.assign({}, s, {angle}));
  }
  return q;
}

export function bArtText(art) {
  if (!art) return '';
  const secs = art.sections || [];
  return [art.title, art.desc].concat(art.summary || [], secs.map(s => [s.h2].concat(s.p || [], s.steps || [], [s.tip || '']).join(' ')), (art.faq || []).map(f => f.q + ' ' + f.a)).join('\n');
}
export function bHasMoney(text) {
  return /(\d[\d,.]*\s?(원|만원|억|%|퍼센트))/.test(String(text || ''));
}
export function bIntentOf(tp, art) {
  const s = ((tp && (tp.kw + tp.t)) || '') + ' ' + ((art && art.title) || '') + ((art && art.kw) || '');
  if (/계산|이자|요율|퍼센트|시급|퇴직금|부가세|보험|실수령/.test(s)) return 'calc';
  if (/방법|절차|발급|신청|쓰는 법|줄이/.test(s)) return 'howto';
  return 'info';
}
function bLenMin(intent) {
  if (intent === 'calc') return 900;
  if (intent === 'howto') return 1500;
  return 1200;
}
export function bClicheHits(text) {
  const s = String(text || '');
  return B_CLICHE.filter(w => s.includes(w));
}
export function bRepeatedSentence(text) {
  const parts = String(text || '').split(/[.!?。]\s*/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x.length >= 18);
  const seen = new Set();
  for (const p of parts) {
    if (seen.has(p)) return p.slice(0, 40);
    seen.add(p);
  }
  return '';
}
export function bYoutubeHit(text) {
  return /youtube\.com|youtu\.be|<iframe/i.test(String(text || ''));
}
const B_OFFICIAL_EXTRA = ['4insure.or.kr', 'nts.go.kr', 'molit.go.kr', 'law.go.kr', 'minimumwage.go.kr', 'moel.go.kr', 'nhis.or.kr', 'nps.or.kr', 'gov.kr', 'go.kr', 'hometax.go.kr'];
export function bOfficialSourceOk(url, hosts) {
  try {
    const x = new URL(String(url));
    if (x.protocol !== 'https:' && x.protocol !== 'http:') return false;
    const h = x.hostname.toLowerCase();
    const list = (hosts && hosts.length) ? hosts : B_OFFICIAL_EXTRA;
    return list.some(d => h === d || h.endsWith('.' + d));
  } catch (e) { return false; }
}

export function bCalcVatIn(total) {
  const t = Math.round(Number(total) || 0);
  const sup = Math.round(t / 1.1);
  return {sup, tax: t - sup};
}
export function bCalcVatEx(sup) {
  const s = Math.round(Number(sup) || 0);
  return {sup: s, tax: Math.floor(s * BLOG_RATES_2026.vat)};
}
export function bCalcPercent(base, rate) {
  return Math.round((Number(base) || 0) * (Number(rate) || 0) / 100);
}
export function bCalcSeverance(avgDaily, days) {
  const a = Number(avgDaily) || 0, d = Number(days) || 0;
  return Math.round(a * 30 * (d / 365));
}
export function bCalcHourly(wage, hours) {
  return Math.round((Number(wage) || 0) * (Number(hours) || 0));
}
export function bCalcSimpleInterest(principal, rate, months) {
  return Math.floor((Number(principal) || 0) * (Number(rate) || 0) / 100 * (Number(months) || 0) / 12);
}
export function bCalcInsurance(pay) {
  const p = Math.round(Number(pay) || 0);
  const health = Math.floor(p * BLOG_RATES_2026.healthTotal / 2);
  const care = Math.floor(health * BLOG_RATES_2026.careOnHealth);
  return {
    pension: Math.floor(p * BLOG_RATES_2026.pensionEmployee),
    health, care,
    employ: Math.floor(p * BLOG_RATES_2026.employEmployee)
  };
}
function bNear(a, b) {
  return Math.round(Number(a)) === Math.round(Number(b));
}
export function bCheckExample(ex) {
  if (!ex || typeof ex !== 'object') return {ok: false, note: '예시 형식 아님'};
  const k = String(ex.kind || '');
  if (k === 'vat-in') {
    const g = bCalcVatIn(ex.total);
    const ok = bNear(ex.sup, g.sup) && bNear(ex.tax, g.tax);
    return {ok, note: ok ? '' : '부가세 포함 계산이 장부 나누기와 다름'};
  }
  if (k === 'vat-ex') {
    const g = bCalcVatEx(ex.sup);
    const ok = bNear(ex.tax, g.tax);
    return {ok, note: ok ? '' : '부가세 별도 계산이 다름'};
  }
  if (k === 'percent') {
    const g = bCalcPercent(ex.base, ex.rate);
    const ok = bNear(ex.result, g);
    return {ok, note: ok ? '' : '퍼센트 계산이 다름'};
  }
  if (k === 'severance') {
    const g = bCalcSeverance(ex.avgDaily, ex.days);
    const ok = bNear(ex.result, g);
    return {ok, note: ok ? '' : '퇴직금 계산이 다름'};
  }
  if (k === 'hourly') {
    if (ex.minWage && !bNear(ex.wage, BLOG_RATES_2026.minWage)) return {ok: false, note: '2026 최저시급은 10,320원'};
    const g = bCalcHourly(ex.wage, ex.hours);
    const ok = bNear(ex.result, g);
    return {ok, note: ok ? '' : '시급 계산이 다름'};
  }
  if (k === 'interest') {
    const g = bCalcSimpleInterest(ex.principal, ex.rate, ex.months);
    const ok = bNear(ex.result, g);
    return {ok, note: ok ? '' : '단리 이자 계산이 다름'};
  }
  if (k === 'insure') {
    const g = bCalcInsurance(ex.pay);
    const ok = bNear(ex.pension, g.pension) && bNear(ex.health, g.health) && bNear(ex.care, g.care) && bNear(ex.employ, g.employ);
    return {ok, note: ok ? '' : '2026 4대보험 예시가 공식 요율과 다름'};
  }
  return {ok: false, note: '알 수 없는 예시 ' + k.slice(0, 20)};
}
export function bVerifyNumbers(art) {
  const text = bArtText(art);
  const numeric = bHasMoney(text) || (art && art.cat === '경제');
  const examples = Array.isArray(art && art.examples) ? art.examples : [];
  if (!numeric) return {ok: true, note: '숫자 검증 대상 아님'};
  // 2026-11-29 사용자 결정: 계산 예시가 없어도 공식 출처(go.kr 등, bValidate가 이미 걸러 낸 주소)가 있으면 통과. 예시가 있으면 그대로 계산을 맞춰 본다.
  const official = (Array.isArray(art && art.sources) ? art.sources : []).filter(x => x && /^https:\/\//.test(String(x.url || ''))).length;
  if (bHasMoney(text) && !examples.length) return official ? {ok: true, note: '계산 예시 없음 — 공식 출처 ' + official + '개로 확인'} : {ok: false, note: '금액·요율이 있는데 검증용 예시도 공식 출처도 없음'};
  if (!examples.length) return {ok: true, note: '금액 표현 없음'};
  const fails = [];
  for (const ex of examples) {
    const r = bCheckExample(ex);
    if (!r.ok) fails.push(r.note);
  }
  return {ok: fails.length === 0, note: fails.join(' · ') || '예시 검증 통과', fails};
}

export function bParseExamples(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => x && typeof x === 'object').slice(0, 6);
}

function bCheck(id, hard, pass, points, max, reason) {
  return {id, hard, pass: !!pass, points: pass ? points : 0, max, reason: pass ? '' : reason};
}
export function bScorePost(art, opt) {
  opt = opt || {};
  const text = bArtText(art);
  const intent = opt.intent || bIntentOf(opt.topic, art);
  const chars = text.replace(/\s/g, '').length;
  const summary = (art.summary || [])[0] || '';
  const firstP = ((art.sections || [])[0] || {}).p || [];
  const answerOk = summary.length >= 20 && !bClicheHits(summary).length && String(firstP[0] || '').length >= 30;
  const sources = (art.sources || []).filter(s => bOfficialSourceOk(s.url, opt.hosts));
  const yearOk = !bHasMoney(text) || /2026|올해/.test(text);
  const sourceOk = sources.length >= 1 && yearOk;
  const verify = opt.verify || bVerifyNumbers(art);
  const exampleOk = verify.ok;
  const faqOk = (art.faq || []).length >= 3;
  const tools = art.tools || [];
  const cta = String(art.cta || '');
  const ctaOk = tools.length >= 1 || /^\/[a-z0-9\-\/]*$/.test(cta);
  const cliches = bClicheHits(text);
  const repeat = bRepeatedSentence(text);
  const koreanOk = cliches.length === 0 && !repeat;
  let overlap = 0;
  if (opt.topText) {
    const A = bCoreQ(text).slice(0, 800), B = bCoreQ(opt.topText);
    if (A && B && (A.includes(B.slice(0, 80)) || B.includes(A.slice(0, 80)))) overlap = 1;
  }
  const originalOk = !art.copied && !overlap && !/상위\s?(글|결과)을\s?바탕으로/.test(text);
  const titleOk = String(art.title || '').length >= 10 && String(art.title || '').length <= 70;
  const descOk = String(art.desc || '').length >= 50 && String(art.desc || '').length <= 170;
  const jsonOk = titleOk && descOk && faqOk;
  const lenOk = chars >= bLenMin(intent);
  const yt = bYoutubeHit(text) || (art.captures || []).some(c => bYoutubeHit(c.url));
  let capPass = true;
  let capReason = '';
  if (opt.capture && opt.capture.attempted) {
    const c = opt.capture;
    if (c.fallback && !(c.shots || []).length) capPass = true;
    else capPass = c.stepCount === c.photoCount && c.photoCount === c.bodyCount && !c.mismatch;
    if (!capPass) capReason = '단계·사진·본문 번호가 맞지 않음';
  }
  const checks = [
    bCheck('answer', true, answerOk, 10, 10, '답이 첫머리에 없음'),
    bCheck('sources', true, sourceOk && !yt, 15, 15, yt ? '유튜브 삽입·캡처는 쓰지 않음' : (sources.length ? '금액·요율에 2026 또는 올해 표기 없음' : '공식 출처 없음')),
    bCheck('example', true, exampleOk, 15, 15, verify.note || '계산 예시 불일치'),
    bCheck('faq', true, faqOk, 10, 10, 'FAQ 3개 미만'),
    bCheck('cta', true, ctaOk, 10, 10, '도구 링크 또는 내부 CTA 없음'),
    bCheck('korean', true, koreanOk, 10, 10, repeat ? '같은 문장 반복' : ('상투 표현: ' + cliches.slice(0, 3).join(', '))),
    bCheck('original', true, originalOk, 10, 10, '상위 글을 베낀 정황'),
    bCheck('meta', true, titleOk && descOk, 8, 8, '제목·설명 길이'),
    bCheck('length', false, lenOk, 5, 5, '분량이 검색 의도에 짧음'),
    bCheck('jsonld', true, jsonOk, 2, 2, 'JSON-LD에 필요한 제목·설명·FAQ'),
    bCheck('capture', true, capPass, 5, 5, capReason || '단계 캡처 불일치')
  ];
  const score = checks.reduce((n, c) => n + c.points, 0);
  const hardOk = checks.filter(c => c.hard).every(c => c.pass);
  const pass = score >= (opt.min || BLOG_SCORE_MIN) && hardOk;
  return {score, hardOk, pass, checks, verify, intent, chars};
}

export function bLearnedPrompt(rules) {
  const list = (rules || []).map(r => String(r && (r.rule || r) || '').replace(/[\u0000-\u001f]/g, ' ').trim()).filter(Boolean).slice(0, 20);
  if (!list.length) return '';
  return ['[운영자가 고친 규칙 — 다음 글부터 지킨다]'].concat(list.map(x => '- ' + x.slice(0, 160))).join('\n');
}
export function bLearnedAdminHtml(rules, esc) {
  const e = esc || bQEsc;
  return (rules || []).map(r => '<li>' + e(r.rule || '') + '</li>').join('');
}
export function bDiffFeedback(before, after) {
  const a = String(before || '').split('\n').map(x => x.trim()).filter(Boolean);
  const b = String(after || '').split('\n').map(x => x.trim()).filter(Boolean);
  const removed = a.filter(x => !b.includes(x)).slice(0, 6);
  const added = b.filter(x => !a.includes(x)).slice(0, 6);
  const rule = (added[0] || removed[0] || '').replace(/\s+/g, ' ').slice(0, 160);
  return {removed, added, rule};
}

function bParseJSONSafe(t) {
  try { return JSON.parse(String(t || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '')); }
  catch (e) { return {}; }
}
export function bLooseArt(raw) {
  const src = typeof raw === 'string' ? bParseJSONSafe(raw) : (raw && typeof raw === 'object' ? raw : {});
  const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  return {
    title: clean(src.title, 70),
    desc: clean(src.desc, 170),
    summary: (src.summary || []).map(x => clean(x, 90)).filter(Boolean).slice(0, 4),
    sections: (src.sections || []).map(s => ({
      h2: clean(s.h2, 60),
      p: (s.p || []).map(x => clean(x, 400)).filter(Boolean).slice(0, 4),
      steps: (s.steps || []).map(x => clean(x, 160)).filter(Boolean).slice(0, 8),
      tip: clean(s.tip, 200)
    })).filter(s => s.h2).slice(0, 8),
    faq: (src.faq || []).map(f => ({q: clean(f.q, 120), a: clean(f.a, 320)})).filter(f => f.q && f.a).slice(0, 6),
    tools: (src.tools || []).map(x => String(x || '')).filter(Boolean).slice(0, 3),
    sources: (src.sources || []).map(s => ({name: clean(s.name, 40), url: String(s.url || '')})).slice(0, 6),
    examples: bParseExamples(src.examples),
    cta: String(src.cta || '').trim().slice(0, 80),
    captures: src.captures || [],
    cat: src.cat || '',
    kw: clean(src.kw, 40),
    copied: !!src.copied
  };
}

function bToolLines(tools) {
  return (tools || []).map(t => '- ' + (t.slug || t) + ': ' + (t.short || '')).join('\n');
}
export function bIntentPrompt(tp, learned) {
  return ['검색 의도를 한 줄 JSON으로만 답한다. 유튜브는 다루지 않는다.',
    '주제: ' + tp.t, '검색어: ' + tp.kw, '분류: ' + tp.cat,
    learned || '',
    '출력: {"intent":"howto|calc|info","reader":"누가","answer":"첫 문장에 넣을 답","official":["기관명"]}'
  ].filter(Boolean).join('\n');
}
export function bOutlinePrompt(tp, intent, learned) {
  return ['목차만 JSON으로. 첫 섹션은 답, 마지막은 실수와 확인. FAQ 질문 3개. 유튜브 없음.',
    '주제: ' + tp.t, '의도: ' + JSON.stringify(intent || {}).slice(0, 500),
    learned || '',
    '출력: {"sections":[{"h2":""}],"faq":[""],"examples":[{"kind":"vat-in|vat-ex|percent|severance|hourly|interest|insure"}]}'
  ].filter(Boolean).join('\n');
}
export function bDraftPrompt(tp, outline, learned, today, tools) {
  return ['너는 도구박스 블로그 편집자다. 오늘은 ' + (today || '') + '. 한국어 실무 글 1편을 JSON으로 쓴다.',
    '주제: ' + tp.t, '검색어: ' + tp.kw, '분류: ' + tp.cat,
    '목차: ' + JSON.stringify(outline || {}).slice(0, 1500),
    learned || '',
    '규칙:',
    '1. 첫 요약과 첫 문단이 답이다. "이번 글에서는","알아보겠습니다" 같은 말 금지.',
    '2. 금액·요율은 2026 공식 수치만. 출처는 국세청·고용노동부·정부24·홈택스·4대보험 정보연계센터 등 https 첫 화면.',
    '3. 계산이 있으면 examples에 검산 가능한 숫자를 넣는다. 부가세 포함은 총액을 1.1로 나눠 반올림한 공급가, 차액이 세액.',
    '4. FAQ 3개 이상. tools는 아래 목록의 slug만. 맞는 도구가 없으면 tools는 []이고 cta는 /견적서 같은 내부 경로 하나.',
    '5. 상위 검색 결과를 베끼지 않는다. 유튜브 주소·임베드 금지.',
    '6. 공개 화면 안내는 capture_targets 2~3개. 각 항목 url, site, click, expect, highlight, desc. 로그인 주소 금지. 첫 url에서 클릭으로 이어 간다. 절차가 없으면 [].',
    '7. steps에는 ①을 넣지 않는다.',
    '[도구]', bToolLines(tools),
    '출력 JSON: {"title":"","desc":"","slug":"","summary":[],"sections":[{"h2":"","p":[],"steps":[]}],"faq":[{"q":"","a":""}],"tools":[],"sources":[{"name":"","url":""}],"photo_queries":[],"examples":[],"cta":"","capture_targets":[]}'
  ].filter(Boolean).join('\n');
}
export function bReviewPrompt(tp, art, score) {
  const failed = (score && score.checks || []).filter(c => !c.pass).map(c => c.id + ': ' + c.reason);
  return ['다음 초안을 채점표로 자기검토한다. JSON만.',
    '주제: ' + (tp && tp.t || ''),
    '실패: ' + (failed.join(' | ') || '없음'),
    '초안 제목: ' + (art && art.title || ''),
    '출력: {"notes":["고칠 점"],"original":true}'
  ].join('\n');
}
export function bRewritePrompt(tp, raw, score, learned, today) {
  const failed = (score && score.checks || []).filter(c => !c.pass).map(c => c.reason).filter(Boolean);
  return ['초안을 처음부터 다시 쓴다. 오늘은 ' + (today || '') + '. 실패 이유를 모두 고친 JSON만 낸다.',
    '주제: ' + tp.t, '검색어: ' + tp.kw,
    '실패: ' + (failed.join(' | ') || '점수 부족'),
    learned || '',
    '이전 초안은 베끼지 말고 고친다. 유튜브 금지. 2026 공식 출처와 검산 예시를 유지한다.',
    String(raw || '').slice(0, 6000)
  ].filter(Boolean).join('\n');
}

export async function bWritePipeline(tp, ask, opt) {
  opt = opt || {};
  const learned = bLearnedPrompt(opt.learned || []);
  const today = opt.today || '';
  const intent = bParseJSONSafe(await ask(bIntentPrompt(tp, learned), 'intent'));
  const outline = bParseJSONSafe(await ask(bOutlinePrompt(tp, intent, learned), 'outline'));
  let raw = await ask(bDraftPrompt(tp, outline, learned, today, opt.tools), 'draft');
  const review = bParseJSONSafe(await ask(bReviewPrompt(tp, bLooseArt(raw), null), 'review'));
  raw = await ask(bRewritePrompt(tp, raw, {checks: (review.notes || []).map(n => ({pass: false, reason: String(n)}))}, learned, today), 'rewrite');
  const max = opt.rewriteMax != null ? opt.rewriteMax : BLOG_REWRITE_MAX;
  let art = bLooseArt(raw);
  if (review && review.original === false) art.copied = true;
  let score = bScorePost(art, Object.assign({}, opt, {topic: tp}));
  let extra = 0;
  while (!score.pass && extra < max) {
    extra++;
    const again = bParseJSONSafe(await ask(bReviewPrompt(tp, art, score), 'review'));
    raw = await ask(bRewritePrompt(tp, raw, score, learned, today), 'rewrite');
    art = bLooseArt(raw);
    if (again && again.original === false) art.copied = true;
    score = bScorePost(art, Object.assign({}, opt, {topic: tp}));
  }
  score.extraRewrites = extra;
  return {raw, art, score, intent, outline};
}

export async function bNotifyHold(env, info, deps) {
  deps = deps || {};
  const reasons = (info && info.reasons || []).map(x => String(x || '').replace(/[\r\n]+/g, ' ').slice(0, 240)).filter(Boolean).slice(0, 12);
  const title = String(info && info.title || '제목 없음').replace(/[\r\n]+/g, ' ').slice(0, 80);
  const record = {at: new Date().toISOString(), title, reasons, slug: info && info.slug || '', id: info && info.id || ''};
  let sent = false, via = 'log', reason = '메일 설정 없음 — 관리 화면에 기록';
  try {
    if (typeof deps.deliver === 'function') {
      const r = await deps.deliver(env, {subject: '[도구박스] 블로그 보류: ' + title, text: [title].concat(reasons).join('\n'), reasons});
      sent = !!(r && r.sent);
      via = (r && r.via) || (sent ? 'email' : 'log');
      reason = sent ? '' : ((r && r.reason) || reason);
    } else if (typeof iaiEmailReady === 'function' && typeof iaiDeliverEmail === 'function') {
      const ready = iaiEmailReady(env);
      if (ready && ready.ready) {
        const text = [title, ''].concat(reasons, '', 'https://dogubox.kr/admin/blog/').join('\n');
        const html = '<p>' + bQEsc(title) + '</p>' + reasons.map(x => '<p>' + bQEsc(x) + '</p>').join('') + '<p><a href="https://dogubox.kr/admin/blog/">블로그 관리</a></p>';
        const r = await iaiDeliverEmail(env, {subject: '[도구박스] 블로그 보류: ' + title, text, html});
        sent = !!(r && r.sent);
        via = (r && r.via) || 'iai';
        reason = sent ? '' : ((r && r.reason) || '메일 실패');
      }
    }
  } catch (e) {
    sent = false;
    via = 'log';
    reason = '메일 실패';
  }
  record.sent = sent;
  record.via = via;
  record.mailReason = reason;
  if (typeof deps.log === 'function') await deps.log(record);
  return record;
}

export function bHoldReasons(score, verify, issues) {
  const out = [];
  if (issues && issues.length) out.push('구성 미달: ' + issues.join(', '));
  if (verify && !verify.ok) out.push('숫자 검증: ' + verify.note);
  if (score) {
    (score.checks || []).filter(c => c.hard && !c.pass && c.reason).forEach(c => out.push(c.reason));
    if (score.score < BLOG_SCORE_MIN) out.push('점수 ' + score.score + '점 (기준 ' + BLOG_SCORE_MIN + '점)');
  }
  return [...new Set(out)].slice(0, 12);
}
export function bQualityStatus(score, verify, issues) {
  const reasons = bHoldReasons(score, verify, issues);
  const pass = !!(score && score.pass) && (!verify || verify.ok) && !(issues && issues.length);
  if (issues && issues.length) return {status: 'hold', reasons, pass: false};
  if (!pass) return {status: 'hold', reasons, pass: false};
  return {status: 'pub', reasons: [], pass: true};
}
