// 블로그 초안 자동 등록 — POST /api/blog/ingest (서버 간 전용, 2026-11-28 Claude)
// 인증: Authorization: Bearer <BLOG_INGEST_SECRET> 또는 헤더 x-blog-ingest-secret (같은 Worker 비밀값, 16자 이상).
// 둘 다 없거나 다르면 401. 비밀값이 Worker에 없으면 503. 값은 로그에 남기지 않는다.
// GitHub Actions(.github/workflows/blog-ingest.yml)는 x-blog-ingest-secret 으로 docs/blog-drafts 파일을 보낸다.
// 다른 Worker(younghak-ai env.DOGUBOX.fetch)는 같은 경로를 서비스 바인딩으로 부른다. 이 함수는 호스트를 보지 않고,
// Worker 라우트도 pathname === '/api/blog/ingest' 만 본다(build.py). 호스트가 dogubox.kr 이 아니어도 처리한다.
//
// 본문 둘 다 받는다.
//  - 파일 봉투: {path:'docs/blog-drafts/<이름>.json|.html', html|content, publish}
//  - 글 필드 그대로: {slug, date, title, category, tags, summary, hero_tool, sections, steps, faq, sources, publish}
//    category→cat, hero_tool→tools, 맨 위 steps→섹션 단계, date→같은 글 식별 경로. 검사 결과는 파일 봉투와 같다.
//
// 2026-11-28 기본 방식(사장님 결정): 받은 글도 매일 AI 글과 **같은 품질 검사**를 거친다.
//  - .json 초안: 도구박스 글 양식 {title, desc, slug, cat, summary[], sections[{h2,p[],steps[],tip,tool}], faq[{q,a}], sources[{name,url}], tools[], photo_queries[]}
//  - .html 초안: 위 양식으로 바꿔서(h2→섹션, 목록→단계, '자주 묻는 질문'→FAQ, 공식 사이트 링크→출처) 같은 검사
//  - 검사·사진 채우기·점수·공개 판단·저장은 blog.js 의 bIngestArticle(=deps.processArticle)이 한다(매일 AI 글과 같은 함수들)
//  - publish:true 는 "검사를 통과하면 자동 공개 설정과 상관없이 공개"일 뿐, 검사를 건너뛰지 않는다

export const INGEST_PATH_RE = /^docs\/blog-drafts\/[A-Za-z0-9._-]{3,120}\.(html|json)$/;
export const INGEST_BODY_MAX = 200000;
const ING_CATS = ['서류·민원', 'PDF·문서', '사진·이미지', '온라인 판매', '경제'];

export function ingestSecretOk(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string' || expected.length < 16) return false;
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

const ingDecode = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&');
const ingStrip = (s) => ingDecode(String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function slugFromPath(path) {
  const base = String(path || '').split('/').pop().replace(/\.(html?|json)$/i, '').toLowerCase();
  const s = base.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return /^[a-z0-9-]{3,90}$/.test(s) ? s : '';
}

export function guessCat(text) {
  const t = String(text || '');
  if (/계약서|근로|서류|민원|증명|신청서|위임장|사직서/.test(t)) return '서류·민원';
  if (/pdf|PDF|문서 합치|문서 변환/.test(t)) return 'PDF·문서';
  if (/사진|이미지|증명사진|배경 제거/.test(t)) return '사진·이미지';
  if (/스마트스토어|쿠팡|판매|셀러|택배/.test(t)) return '온라인 판매';
  return '경제';
}

/** HTML 초안 → 도구박스 글 양식 */
export function htmlToArticle(html) {
  const src = String(html || '');
  const title = ingStrip((src.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || (src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '').slice(0, 120);
  const desc = ingStrip((src.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) || src.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i) || [])[1] || '');
  let body = (src.match(/<article[^>]*>([\s\S]*)<\/article>/i) || src.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [null, src])[1];
  body = body.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, '');
  const sources = [], tools = [];
  body.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (m, href, inner) => {
    const tm = String(href).match(/^https?:\/\/(?:www\.)?dogubox\.kr\/([a-z0-9-]{2,60})\/?$/i) || String(href).match(/^\/([a-z0-9-]{2,60})\/$/i);
    if (tm) { if (!tools.includes(tm[1])) tools.push(tm[1]); } else if (/^https?:\/\//i.test(href)) sources.push({ name: ingStrip(inner).slice(0, 40), url: href });
    return m;
  });
  const parts = body.split(/<h2\b[^>]*>/i);
  const intro = parts.shift() || '';
  const summary = [];
  (intro.match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi) || []).forEach((li) => { const t = ingStrip(li); if (t) summary.push(t.slice(0, 90)); });
  const sections = [], faq = [];
  for (const part of parts) {
    const h2 = ingStrip((part.match(/^([\s\S]*?)<\/h2>/i) || [])[1] || '').replace(/^\d+\.\s*/, '');
    const rest = part.replace(/^[\s\S]*?<\/h2>/i, '');
    if (/자주\s*묻는|FAQ|Q\s*&\s*A/i.test(h2)) {
      const qa = rest.split(/<(?:h3|dt)\b[^>]*>/i).slice(1);
      for (const x of qa) { const q = ingStrip((x.match(/^([\s\S]*?)<\/(?:h3|dt)>/i) || [])[1] || ''); const a = ingStrip(x.replace(/^[\s\S]*?<\/(?:h3|dt)>/i, '')); if (q && a) faq.push({ q: q.replace(/^Q[.:]?\s*/i, ''), a: a.replace(/^A[.:]?\s*/i, '') }); }
      if (!faq.length) { const ps = (rest.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi) || []).map(ingStrip).filter(Boolean); for (let i = 0; i + 1 < ps.length; i++) if (/^Q[.:]?\s/i.test(ps[i]) && /^A[.:]?\s/i.test(ps[i + 1])) { faq.push({ q: ps[i].replace(/^Q[.:]?\s*/i, ''), a: ps[i + 1].replace(/^A[.:]?\s*/i, '') }); i++; } }
      continue;
    }
    if (/출처|참고|공식 안내/.test(h2)) continue;
    const steps = (rest.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi) || []).flatMap((ol) => (ol.match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi) || []).map(ingStrip)).filter(Boolean);
    const p = [];
    const noOl = rest.replace(/<ol\b[\s\S]*?<\/ol>/gi, ' ');
    (noOl.match(/<(p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi) || []).forEach((x) => { const t = ingStrip(x); if (t && !p.includes(t)) p.push(t); });
    (noOl.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi) || []).forEach((tr) => { const cells = (tr.match(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi) || []).map(ingStrip).filter(Boolean); if (cells.length) p.push(cells.join(' · ')); });
    if (h2 && (p.length || steps.length)) sections.push({ h2, p: p.length ? p : [steps[0]], steps });
  }
  return { title, desc, summary, sections, faq, sources, tools, photo_queries: [] };
}

function ingJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

const ingClip = (v, n) => String(v ?? '').replace(/\u0000/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const ingList = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const ingStep = (t) => ingClip(typeof t === 'string' ? t : (t && (t.text || t.step)) || '', 200);
const ingToolSlug = (t) => String(t || '').trim().replace(/^https?:\/\/(?:www\.)?dogubox\.kr/i, '').replace(/^\/+|\/+$/g, '').toLowerCase();

export function kstDateIngest(now = Date.now()) {
  return new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
}

/** Bearer 또는 x-blog-ingest-secret 중 하나가 비밀값과 같으면 통과. 아니면 거절. */
export function ingestAuthorized(request, secret) {
  const custom = request.headers.get('x-blog-ingest-secret') || '';
  if (custom && ingestSecretOk(custom, secret)) return true;
  const m = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get('authorization') || '');
  return !!(m && ingestSecretOk(m[1], secret));
}

/**
 * 영학AI가 보내는 글 필드 이름을 도구박스 글 양식으로 맞춘다.
 * category→cat, hero_tool→tools[0]·섹션 tool, 맨 위 steps→단계가 없는 섹션(없으면 '사용 순서'), date 는 호출부가 경로에 쓴다.
 */
export function articleFromIngestFields(input) {
  const a = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const slugRaw = String(a.slug || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-+$/, '');
  const slug = /^[a-z0-9-]{3,90}$/.test(slugRaw) ? slugRaw : '';
  const cat = ING_CATS.includes(a.cat) ? a.cat : ING_CATS.includes(a.category) ? a.category : '';
  const hero = ingToolSlug(a.hero_tool || a.heroTool || '');
  const tools = [...new Set([hero, ...ingList(a.tools).map(ingToolSlug)].filter(Boolean))].slice(0, 6);
  const sections = ingList(a.sections).filter((x) => x && typeof x === 'object').slice(0, 12).map((x) => {
    const steps = ingList(x.steps).map(ingStep).filter(Boolean).slice(0, 12);
    let p = ingList(x.p || x.paragraphs || x.body).map((t) => ingClip(t, 600)).filter(Boolean).slice(0, 8);
    if (!p.length && steps.length) p = [steps[0]];
    return { h2: ingClip(x.h2 || x.heading || x.title, 80).replace(/^\d+\.\s*/, ''), p, steps, tip: ingClip(x.tip, 200), tool: ingToolSlug(x.tool) };
  }).filter((x) => x.h2);
  const topSteps = ingList(a.steps).map(ingStep).filter(Boolean).slice(0, 12);
  if (topSteps.length && !sections.some((x) => x.steps.length)) {
    const i = sections.findIndex((x) => /(순서|방법|단계|작성|사용법)/.test(x.h2));
    const at = i >= 0 ? i : Math.min(1, sections.length);
    if (sections[at]) sections[at].steps = topSteps;
    else sections.push({ h2: '사용 순서', p: [topSteps[0]], steps: topSteps, tip: '', tool: hero });
  }
  if (hero && sections.length && !sections.some((x) => x.tool)) {
    const s = sections.find((x) => x.steps.length) || sections[0];
    s.tool = hero;
  }
  const summary = (Array.isArray(a.summary) ? a.summary : String(a.summary || '').split(/\n+/)).map((t) => ingClip(t, 120)).filter(Boolean).slice(0, 5);
  const tags = ingList(a.tags).map((t) => ingClip(t, 20)).filter(Boolean).slice(0, 8);
  const art = {
    title: ingClip(a.title, 120),
    desc: ingClip(a.desc || a.description || '', 170),
    slug,
    summary,
    sections,
    faq: ingList(a.faq).filter((x) => x && typeof x === 'object').map((x) => ({ q: ingClip(x.q || x.question, 120), a: ingClip(x.a || x.answer, 400) })).filter((x) => x.q && x.a).slice(0, 8),
    sources: ingList(a.sources).map((x) => (typeof x === 'string' ? { name: '', url: x } : { name: ingClip(x && x.name, 60), url: String((x && (x.url || x.href)) || '').trim() })).filter((x) => /^https?:\/\//i.test(x.url) && x.url.length < 400).slice(0, 8),
    tools,
    tags,
    photo_queries: ingList(a.photo_queries).map((t) => ingClip(t, 60)).filter(Boolean).slice(0, 4),
  };
  if (cat) art.cat = cat;
  if (a.kw) art.kw = ingClip(a.kw, 40);
  else if (tags[0]) art.kw = tags[0];
  if (Array.isArray(a.capture_targets)) art.capture_targets = a.capture_targets;
  if (Array.isArray(a.examples)) art.examples = a.examples;
  if (a.cta) art.cta = a.cta;
  return art;
}

function directArticle(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  if (typeof body.html === 'string' || typeof body.content === 'string') return false;
  return typeof body.title === 'string' || typeof body.slug === 'string' || Array.isArray(body.sections);
}

/**
 * deps.processArticle(article, {path, publish}) → {status, id, slug, created, score, reasons[], issues[]}
 */
export async function blogIngest(request, env, deps) {
  if (request.method !== 'POST') return ingJson({ error: 'METHOD_NOT_ALLOWED' }, 405);
  if (!env || !env.BLOG) return ingJson({ error: 'BLOG_KV_MISSING' }, 503);
  if (!env.BLOG_INGEST_SECRET) return ingJson({ error: 'INGEST_DISABLED', message: 'Worker 비밀값 BLOG_INGEST_SECRET 이 없어 꺼져 있습니다.' }, 503);
  if (!ingestAuthorized(request, env.BLOG_INGEST_SECRET)) return ingJson({ error: 'AUTH_REQUIRED' }, 401);
  const raw = await request.text();
  if (raw.length > INGEST_BODY_MAX + 4000) return ingJson({ error: 'TOO_LARGE' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return ingJson({ error: 'INVALID_JSON' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return ingJson({ error: 'INVALID_JSON' }, 400);

  let art, path;
  if (directArticle(body)) {
    const sentDate = body.date;
    if (sentDate != null && sentDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(sentDate))) return ingJson({ error: 'INVALID_DATE', message: 'date 는 YYYY-MM-DD 입니다.' }, 400);
    art = articleFromIngestFields(body);
    if (!art.title) return ingJson({ error: 'NO_TITLE', message: '제목(title)이 없습니다.' }, 422);
    if (!/^[a-z0-9]+(-[a-z0-9]+){1,9}$/.test(art.slug)) return ingJson({ error: 'INVALID_SLUG', message: 'slug 는 영문 소문자·숫자·하이픈이고 단어를 2개 이상 잇습니다.' }, 422);
    path = 'docs/blog-drafts/' + (sentDate ? String(sentDate) : kstDateIngest()) + '-' + art.slug + '.json';
  } else {
    path = String(body.path || '');
    if (!INGEST_PATH_RE.test(path) || path.includes('..')) return ingJson({ error: 'INVALID_PATH', message: 'docs/blog-drafts/<이름>.json 또는 .html 만 받습니다.' }, 400);
    const text = typeof body.html === 'string' ? body.html : typeof body.content === 'string' ? body.content : '';
    if (!text.trim()) return ingJson({ error: 'CONTENT_REQUIRED' }, 400);
    if (text.length > INGEST_BODY_MAX) return ingJson({ error: 'TOO_LARGE' }, 413);
    if (/\.json$/i.test(path)) {
      try { art = JSON.parse(text); } catch (e) { return ingJson({ error: 'INVALID_DRAFT_JSON', message: '초안 JSON을 읽지 못했습니다.' }, 400); }
      if (!art || typeof art !== 'object' || Array.isArray(art)) return ingJson({ error: 'INVALID_DRAFT_JSON' }, 400);
      art = articleFromIngestFields(art);
    } else {
      art = htmlToArticle(text);
    }
    if (!art.title) return ingJson({ error: 'NO_TITLE', message: '제목(title)이 없습니다.' }, 422);
    if (!art.slug) art.slug = slugFromPath(path);
  }
  if (!ING_CATS.includes(art.cat)) art.cat = guessCat(art.title + ' ' + (art.desc || '') + ' ' + JSON.stringify(art.sections || []).slice(0, 600));
  const r = await deps.processArticle(art, { path, publish: body.publish === true });
  return ingJson({ ok: true, ...r }, r.created ? 201 : 200);
}
