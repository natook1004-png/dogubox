"""도구박스 빌드 — 바뀌지 않는 런타임 JS 템플릿 (2026-12-11 큰 파일 규칙으로 build.py 에서 분리).

- WORKER_TPL: deploy/worker.js 뼈대. build.py 가 `WORKER_TPL % (...)` 로 값을 채운다(%s 자리 순서 그대로).
- HOME_KX_JS: 홈 첫 화면 키워드 검색 스크립트(build.py 가 kxsub 로 주소를 채움).
새 런타임 템플릿은 build.py 가 아니라 여기(또는 새 build_<영역>.py)에 둔다. 이 파일도 90 KB를 넘기지 않는다.
"""

WORKER_TPL = """// %s — 정적 페이지 Worker. 공개 페이지는 저장·로그 없음. 외부 호출은 /api/kw·cmp·img·rank(NAVER API HUB·검색광고 API, 캐시), /admin/(운영자 로그인 후 Cloudflare 통계), 블로그(cron·운영자 요청 때 Gemini·IndexNow, 글은 KV BLOG)뿐. build.py로 생성됨. 직접 수정하지 말 것.
const PAGES = %s;
const FAV = %s;
const PRIMARY = %s;
const ALIAS = %s;
const VERIFY = %s;
const ASSETS = %s;
const BIN = %s;
const LASTMOD = %s;
const PAGE_LASTMOD = %s;
const SITEMAP_ALT = %s;
const SITEMAP_LANGS = %s;
const LLMS_TXT = %s;
const LLMS_FULL = %s;
const REDIR = %s;
const H = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin'};
const ROUTER = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (ALIAS.includes(url.hostname)) return Response.redirect('https://' + PRIMARY + url.pathname + url.search, 301);
    // http 주소가 따로 200으로 열려 검색엔진이 같은 쪽을 두 벌로 읽었다(2026-12-25). 운영 주소의 http만 같은 경로·쿼리의 https로 넘긴다.
    // 이미 https로 온 방문(x-forwarded-proto)은 넘기지 않아 되돌이가 없고, 인증서 확인 경로와 미리보기 주소는 건드리지 않는다. GET·HEAD가 아니면 본문을 지키는 308.
    if (url.protocol === 'http:' && url.hostname === PRIMARY && request.headers.get('x-forwarded-proto') !== 'https' && !url.pathname.startsWith('/.well-known/')) return Response.redirect('https://' + PRIMARY + url.pathname + url.search, request.method === 'GET' || request.method === 'HEAD' ? 301 : 308);
    const o = url.origin, p = url.pathname;
    if (p === '/admin/ai' || p.startsWith('/admin/ai/')) return handleInternalAi(request, env || {}, url);
    if (p === '/api/admin/ai' || p.startsWith('/api/admin/ai/')) return handleInternalAi(request, env || {}, url);
    if (p === '/admin/qna' || p.startsWith('/admin/qna/')) return handleQnaAdmin(request, env || {}, url);
    if (p === '/qna' || p.startsWith('/qna/')) return handleQna(request, env || {}, url, ctx);
    if (p === '/admin' || p.startsWith('/admin/')) return handleAdmin(request, env || {}, url);
    if (p.startsWith('/auth/') || p.startsWith('/api/user/')) return handleUser(request, env || {}, url);
    if (p.startsWith('/api/esign/')) return handleEsign(request, env || {}, url);
    if (p.startsWith('/api/att/')) return handleAttend(request, env || {}, url);
    if (p === '/api/ev') return handleEv(request, env || {}, ctx);
    if (p === '/api/kw') return handleKw(request, env || {}, url);
    if (p === '/api/kw-week') return handleKwWeek(request, env || {}, url);
    if (p === '/api/kw-recent') return handleKwRecent(request, env || {}, url);
    if (p === '/api/shop') return handleShop(request, env || {}, url);
    if (p === '/api/cmp') return handleCmp(request, env || {}, url);
    if (p === '/api/img') return handleImg(request, env || {}, url);
    if (p === '/api/rank') return handleRank(request, env || {}, url);
    if (p === '/api/blog-rank') return handleBlogRank(request, env || {}, url);
    if (p === '/api/yt-rank') return handleYtRank(request, env || {}, url);
    if (p === '/api/yt-kw') return handleYtKw(request, env || {}, url);
    if (p === '/keyword-channels/' || p === '/keyword-channels') return Response.redirect('https://dogubox.kr/keyword/compare/', 301);
    if (p === '/keyword/' || p === '/keyword' || p === '/realtime/keyword/' || p === '/realtime/shopping/') {
      const q = url.searchParams.get('q'), shop = p === '/realtime/shopping/' || url.searchParams.get('m') === 'shop';
      return Response.redirect('https://dogubox.kr' + (shop ? '/keyword/rank/' : '/keyword/blog-rank/') + '?view=kw' + (q ? '&q=' + encodeURIComponent(q) : '') + (url.searchParams.get('tab') ? '&tab=' + encodeURIComponent(url.searchParams.get('tab')) : ''), 301);
    }
    if (p === '/api/blog/ingest') return handleBlogIngest(request, env || {});
    if (p === '/blog' || p.startsWith('/blog/')) return handleBlog(request, env || {}, url);
    const idxKeyBody = indexnowKeyBody(env || {}, p);
    if (idxKeyBody) return new Response(idxKeyBody, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store'}});
    if (p === '/ads.txt') return new Response('google.com, pub-5028864970655759, DIRECT, f08c47fec0942fa0', {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/llms.txt') return new Response(LLMS_TXT, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/llms-full.txt') return new Response(LLMS_FULL, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (ASSETS[p]) return new Response(ASSETS[p][1], {headers: {'content-type': ASSETS[p][0], 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff'}});
    if (REDIR[p]) return Response.redirect(o + REDIR[p][0], REDIR[p][1]);
    if (BIN[p]) return new Response(Uint8Array.from(atob(BIN[p][1]), c => c.charCodeAt(0)), {headers: {'content-type': BIN[p][0], 'cache-control': 'public, max-age=86400'}});
    if (VERIFY[p]) return new Response(VERIFY[p], {headers: {'content-type': 'text/html; charset=utf-8'}});
    if (p === '/robots.txt') return new Response(robotsTxt('https://' + (PRIMARY || 'dogubox.kr')), {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/sitemap.xml' || /^\\/sitemap-\\d+\\.xml$/.test(p)) {
      const entries = await collectIndexEntries(env || {});
      const canon = 'https://' + (PRIMARY || 'dogubox.kr');
      const doc = sitemapDocument(canon, entries);
      let xml = '';
      if (!doc.index) {
        if (p !== '/sitemap.xml') return new Response('not found', {status: 404, headers: {'content-type': 'text/plain; charset=utf-8'}});
        xml = doc.xml;
      } else if (p === '/sitemap.xml') xml = doc.xml;
      else {
        const n = Number(p.slice(9, -4)) - 1;
        xml = (doc.parts && doc.parts[n]) || '';
        if (!xml) return new Response('not found', {status: 404, headers: {'content-type': 'text/plain; charset=utf-8'}});
      }
      return new Response(xml, {headers: {'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300'}});
    }
    if (p === '/favicon.svg' || p === '/favicon.ico') return new Response(FAV, {headers: {'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400'}});
    if (p === '/') { let hb = ''; try { hb = await blogHomeSection(env || {}); } catch (e) {} return new Response(PAGES['/'].replace('<!--BLOG_LATEST-->', () => hb), {headers: H}); }
    if (PAGES[p]) {
      if (env && env.YH && ctx && request.method === 'GET') {
        const ua = request.headers.get('user-agent') || '';
        const slug = p.replace(/^\/|\/$/g, '');
        if (slug && !slug.includes('/') && !/bot|crawl|spider|headless|lighthouse|pingdom|uptime/i.test(ua)) {
          let optOut = false;
          try { optOut = decideAnalyticsOptOut({cookieHeader: request.headers.get('cookie'), search: url.searchParams, ip: request.headers.get('cf-connecting-ip'), excludeIps: env.ANALYTICS_EXCLUDE_IPS}).suppress; } catch (x) {}
          if (!optOut) {
            ctx.waitUntil(env.YH.fetch('https://internal/internal/dogubox-usage', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({slug, event: 'view'})}).catch(() => null));
          }
        }
      }
      return new Response(PAGES[p], {headers: H});
    }
    if (PAGES[p + '/']) return Response.redirect(o + p + '/', 301);
    return new Response(PAGES['/'].replace(/<main[^>]*>/, '$&<p style="max-width:960px;margin:0 auto 12px;color:#b42318">찾는 페이지가 없어 전체 도구 목록을 보여드립니다.</p>'), {status: 404, headers: {...H, 'cache-control': 'no-store'}});
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => { if (new Date(event.scheduledTime || Date.now()).getUTCHours() === 8) { try { await seoDaily(env || {}); } catch (e) {} } const blogOn = String((env || {}).BLOG_CRON_PAUSED || '') !== '1'; const r = blogOn ? await blogRun(env || {}, {}) : {state: 'PAUSED'}; try { const bg = blogOn ? await bgRun(env || {}, {}) : {state: 'OFF'}; if (bg && bg.state !== 'OFF') console.log('blogger', JSON.stringify(bg).slice(0, 300)); } catch (e) { console.log('blogger', String(e).slice(0, 160)); } try { const ix = await indexnowRun(env || {}, {cron: true}); console.log(ix && ix.text); } catch (e) { console.log('indexnow', String(e).slice(0, 160)); } try { await ytCron(env || {}); } catch (e) {} try { await qnaCron(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_AI_CRON || '') === '1') await iaiScheduled(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_AI_HEALTH_CRON || '') === '1') await iaiHealthScheduled(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_WORKFLOWS || '') === '1') await iaiWorkflowsScheduled(env || {}); } catch (e) {} return r; })());
  }
};
// workers.dev(미리보기·기본 주소)는 검색에 안 나오게: 모든 응답에 noindex
export default {
  async fetch(request, env, ctx) {
    const res = await ROUTER.fetch(request, env, ctx);
    const out = await applyAnalyticsOptOut(request, env, res);
    if (!new URL(request.url).hostname.endsWith('.workers.dev')) return out;
    const r = new Response(out.body, out); r.headers.set('x-robots-tag', 'noindex, nofollow'); return r;
  },
  scheduled(event, env, ctx) { return ROUTER.scheduled(event, env, ctx); }
};
"""

HOME_KX_JS = ('<script src="__KXJS__"></script><script>(function(){'
  'var K=window.KX;if(!K)return;'
  'var SK=new Array(6).join("<li class=hm-rsk aria-hidden=true></li>");'
  'function sk(el){el.innerHTML=SK;}function err(el){el.innerHTML="<li class=hm-rerr>순위를 가져오지 못했습니다</li>";}'
  'function empty(el){el.innerHTML="<li class=hm-rerr>집계된 키워드가 없습니다</li>";}'
  'function mv(r){if(r.prevRank!=null&&r.prevRank===r.rank)return "순위 유지";return K.move(r);}'
  'function mvy(r){return r.prevRank===undefined?"<span class=kx-flat title=\\"비교 기록 없음\\">·</span>":K.move(r);}'
  'function rows(el,href,list,mf){if(!list.length){empty(el);return;}el.innerHTML=list.map(function(r){return "<li><a href=\\""+href(r)+"\\"><span class=n>"+r.rank+"</span><span class=kw>"+K.esc(r.kw)+"</span><span class=mv>"+mf(r)+"</span></a></li>";}).join("");}'
  'var shC=document.getElementById("sh-c"),shO=document.getElementById("sh-o"),shM=document.getElementById("sh-m"),RC={},rp="d";'
  'function drawSh(){var j=RC[shC.value];if(!j)return;var list=(j[K.PER[rp][0]]||[]).slice(0,5);rows(shO,function(r){return "/keyword/rank/?view=kw&q="+encodeURIComponent(r.kw);},list,mv);'
  'shM.textContent=j.name+" · "+K.PER[rp][1]+" · 기준일 "+j.asOf;document.getElementById("sh-more").href="/keyword/rank/?cid="+shC.value+"&p="+rp;}'
  'function loadSh(){if(RC[shC.value])return drawSh();sk(shO);fetch("/api/rank?cid="+encodeURIComponent(shC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(shO);return;}RC[j.cid]=j;drawSh();}).catch(function(){err(shO);});}'
  'shC.onchange=loadSh;[].forEach.call(document.querySelectorAll("#sh-p [data-r]"),function(b){b.onclick=function(){rp=b.getAttribute("data-r");[].forEach.call(document.querySelectorAll("#sh-p [data-r]"),function(x){x.setAttribute("aria-selected",x===b);});drawSh();};});'
  'var ytC=document.getElementById("yt-c"),ytO=document.getElementById("yt-o"),ytM=document.getElementById("yt-m"),YC={};'
  'function drawYt(){var j=YC[ytC.value];if(!j)return;var list=((j.all||{}).daily||[]).slice(0,5);rows(ytO,function(r){return "/realtime/youtube/?tab=kw&q="+encodeURIComponent(r.kw);},list,mvy);'
  'ytM.textContent=j.name+" · 오늘 · 전체 · 기준 "+j.asOf;document.getElementById("yt-more").href="/realtime/youtube/?cat="+encodeURIComponent(ytC.value);}'
  'function loadYt(){if(YC[ytC.value])return drawYt();sk(ytO);fetch("/api/yt-rank?cat="+encodeURIComponent(ytC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(ytO);return;}YC[j.cat||ytC.value]=j;drawYt();}).catch(function(){err(ytO);});}'
  'ytC.onchange=loadYt;'
  'var blC=document.getElementById("bl-c"),blO=document.getElementById("bl-o"),blM=document.getElementById("bl-m"),BC={};'
  'function drawBl(){var j=BC[blC.value];if(!j)return;var list=j.rows.slice(0,5);rows(blO,function(r){return "/keyword/?q="+encodeURIComponent(r.kw);},list,mv);'
  'blM.textContent=j.name+" · 기회순 · 기준일 "+j.asOf+(j.prevAsOf?" (변동: "+j.prevAsOf+" 대비)":"");document.getElementById("bl-more").href="/keyword/blog-rank/?cat="+encodeURIComponent(blC.value);}'
  'function loadBl(){if(BC[blC.value])return drawBl();sk(blO);fetch("/api/blog-rank?cat="+encodeURIComponent(blC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(blO);return;}BC[j.cat]=j;drawBl();}).catch(function(){err(blO);});}'
  'blC.onchange=loadBl;loadSh();loadYt();loadBl();'
  'var a=K.cmp();document.getElementById("hc-n").textContent=a.length;if(a.length){document.getElementById("hc-box").hidden=false;document.getElementById("hc-l").innerHTML=a.map(function(k){return \'<span class="kx-chip"><a style="text-decoration:none;color:inherit" href="/keyword/?q=\'+encodeURIComponent(k)+\'">\'+K.esc(k)+"</a></span>"}).join("");}'
  '})();</script>')
