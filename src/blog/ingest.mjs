// 블로그 초안 자동 등록 — POST /api/blog/ingest (서버 간 전용, 2026-11-28 Claude)
// main 에 docs/blog-drafts/*.html 이 Merge 되면 GitHub Actions(.github/workflows/blog-ingest.yml)가
// 헤더 x-blog-ingest-secret 에 Worker 비밀값 BLOG_INGEST_SECRET 과 같은 값을 넣어 부른다.
// 저장: KV BLOG 의 idx · post:<id> (관리 화면·블로그 화면과 같은 모양). 같은 파일(src)은 새 글을 만들지 않고 고친다.
// 공개: publish:true(소유자가 워크플로를 직접 돌릴 때만) 이면 공개. 아니면 관리 화면 '자동 공개'(cfg.auto)가 켜져 있고
//       숫자(금액·요율·기한)가 없을 때만 공개, 나머지는 검토 대기(draft) — 기존 블로그 공개 규칙과 같다.

export const INGEST_PATH_RE = /^docs\/blog-drafts\/[A-Za-z0-9._-]{3,120}\.html$/;
export const INGEST_HTML_MAX = 200000;
const ING_CATS = ['서류·민원', 'PDF·문서', '사진·이미지', '온라인 판매', '경제'];
const ING_NUM_RE = /(\d[\d,.]*\s?(원|만원|억|%|퍼센트|일\s?이내|개월|년\s?이내))/;

export function ingestSecretOk(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string' || expected.length < 16) return false;
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

const ingDecode = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const ingStrip = (s) => ingDecode(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function slugFromPath(path) {
  const base = String(path || '').split('/').pop().replace(/\.html?$/i, '').toLowerCase();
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

/** 초안 html 한 장 → {title, desc, bodyHtml, text} */
export function parseDraftHtml(html) {
  const src = String(html || '');
  const title = ingStrip((src.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || (src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '').slice(0, 120);
  const desc = ingStrip((src.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) || src.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i) || [])[1] || '').slice(0, 300);
  let body = (src.match(/<article[^>]*>([\s\S]*)<\/article>/i) || src.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [null, src])[1];
  body = body.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, ''); // 제목은 블로그 화면이 따로 그린다
  return { title, desc, bodyHtml: body.trim(), text: ingStrip(body) };
}

function ingJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

/**
 * deps: { getJSON(k, def), put(k, v), rid(), today(), nowKst(), sanitize(html), indexNow(slugs) }
 */
export async function blogIngest(request, env, deps) {
  if (request.method !== 'POST') return ingJson({ error: 'METHOD_NOT_ALLOWED' }, 405);
  if (!env || !env.BLOG) return ingJson({ error: 'BLOG_KV_MISSING' }, 503);
  if (!env.BLOG_INGEST_SECRET) return ingJson({ error: 'INGEST_DISABLED', message: 'Worker 비밀값 BLOG_INGEST_SECRET 이 없어 꺼져 있습니다.' }, 503);
  if (!ingestSecretOk(request.headers.get('x-blog-ingest-secret') || '', env.BLOG_INGEST_SECRET)) return ingJson({ error: 'AUTH_REQUIRED' }, 401);
  const raw = await request.text();
  if (raw.length > INGEST_HTML_MAX + 4000) return ingJson({ error: 'TOO_LARGE' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return ingJson({ error: 'INVALID_JSON' }, 400); }
  const path = String(body.path || '');
  if (!INGEST_PATH_RE.test(path) || path.includes('..')) return ingJson({ error: 'INVALID_PATH', message: 'docs/blog-drafts/<이름>.html 만 받습니다.' }, 400);
  if (typeof body.html !== 'string' || !body.html.trim()) return ingJson({ error: 'HTML_REQUIRED' }, 400);
  if (body.html.length > INGEST_HTML_MAX) return ingJson({ error: 'TOO_LARGE' }, 413);

  const parsed = parseDraftHtml(body.html);
  const bodyHtml = deps.sanitize(parsed.bodyHtml);
  if (!parsed.title || parsed.text.length < 300) return ingJson({ error: 'TOO_THIN', message: '제목이 없거나 본문이 300자보다 짧습니다.', chars: parsed.text.length }, 422);
  const cat = ING_CATS.includes(body.cat) ? body.cat : guessCat(parsed.title + ' ' + parsed.text.slice(0, 400));
  const desc = parsed.desc || parsed.text.slice(0, 140);
  const cfg = await deps.getJSON('cfg', { auto: false });
  const hasNum = ING_NUM_RE.test(parsed.title + ' ' + parsed.text);
  const wantPub = body.publish === true || (cfg && cfg.auto === true && !hasNum);
  const status = wantPub ? 'pub' : 'draft';
  const today = deps.today(), now = deps.nowKst();

  const idx = await deps.getJSON('idx', []);
  let m = idx.find((x) => x && x.src === path);
  let created = false;
  if (!m) {
    const id = deps.rid();
    let slug = slugFromPath(path) || ('post-' + today.replace(/-/g, '') + '-' + id.slice(0, 4));
    while (idx.some((x) => x.slug === slug)) slug += '-' + id.slice(0, 3);
    m = { id, slug, src: path, created: now, issues: [], flags: hasNum ? ['숫자(금액·요율·기한) 포함 — 사람 확인 필요'] : [], score: 0, holdReasons: [], tools: [], img: '', model: 'ingest' };
    idx.unshift(m);
    created = true;
  }
  const prevStatus = m.status;
  // 이미 공개된 글은 publish 없이 다시 들어와도 내리지 않는다(고친 본문만 반영)
  const nextStatus = prevStatus === 'pub' ? 'pub' : status;
  Object.assign(m, { title: parsed.title, desc, cat, status: nextStatus, updated: today, chars: parsed.text.length });
  if (nextStatus === 'pub' && !m.published) m.published = today;
  const d = (!created && (await deps.getJSON('post:' + m.id, null))) || { meta: {}, art: {} };
  d.art = Object.assign({}, d.art, { title: parsed.title, desc, slug: m.slug, cat, summary: d.art.summary || [], sections: [{ h2: '본문', p: [''], steps: [] }], faq: d.art.faq || [], tools: d.art.tools || [], sources: d.art.sources || [], photos: d.art.photos || [], bodyHtml });
  d.meta = Object.assign({}, d.meta, m);
  await deps.put('post:' + m.id, d);
  await deps.put('idx', idx.slice(0, 400));
  let indexnow = '';
  if (nextStatus === 'pub' && prevStatus !== 'pub' && deps.indexNow) { try { indexnow = await deps.indexNow([m.slug]); } catch (e) { indexnow = 'IndexNow 실패'; } }
  return ingJson({ ok: true, id: m.id, slug: m.slug, status: nextStatus, created, url: nextStatus === 'pub' ? '/blog/' + m.slug + '/' : '/blog/draft/' + m.id + '/', chars: parsed.text.length, numbers: hasNum, indexnow: String(indexnow || '').slice(0, 120) }, created ? 201 : 200);
}
