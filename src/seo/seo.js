/* 검색 정비 매일 작업 (seoDaily) - cron이 하루 1번(17:15 KST) 실행. 운영자 화면에서 수동 실행도 가능.
 * 1) 페이지 내용 바뀜 감지: build.py가 넣은 PAGE_HASH와 KV 'seo_pages'를 비교 → 바뀐 페이지는 lastmod를 오늘로, IndexNow 기록(idxn_site)에서 빼 다음 실행이 다시 보내게 함
 * 2) 구글 서치 콘솔 (선택): 비밀값 GSC_SA(서비스 계정 JSON)가 있을 때만.
 *    - 28일 합계(클릭·노출·CTR·순위), 한국어 핵심 페이지 색인 상태를 하루 8개씩 돌아가며 확인
 *    - 변경 페이지가 있을 때 sitemap.xml 자동 재제출 시도 (GSC_SA에 Search Console '전체(Full)' 권한 필요)
 * 3) 결과를 KV 'seo_log'에 하루 1줄(최근 60일) 기록 → /admin/blog/ 화면에 표로 표시
 *    - 미색인 핵심 페이지마다 원클릭 'GSC URL 검사' 바로가기 버튼 제공 */
const SEO_SITE = 'sc-domain:dogubox.kr';
const SEO_SITEMAP_URL = 'https://dogubox.kr/sitemap.xml';
const SEO_LANG = /^\/(en|ja|zh-cn|zh-tw|es|pt|id|hi)\//;
const SEO_INSPECT_PER_DAY = 8;
const seoKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
// 구글에 일부러 숨긴 쪽(build_google.py)은 색인 확인·'색인 생성 요청' 목록에서 뺀다
const seoHidden = k => typeof PAGES !== 'undefined' && String(PAGES[k] || '').includes('<meta name="googlebot" content="noindex">');
const seoCore = () => Object.keys(PAGE_HASH).filter(k => !SEO_LANG.test(k) && !seoHidden(k)).sort();
const seoB64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); };

async function seoGscToken(env, scope = 'https://www.googleapis.com/auth/webmasters.readonly') {
  const sa = JSON.parse(env.GSC_SA);
  const now = Math.floor(Date.now() / 1000), te = new TextEncoder();
  const head = seoB64u(te.encode(JSON.stringify({alg: 'RS256', typ: 'JWT'})));
  const claim = seoB64u(te.encode(JSON.stringify({iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600})));
  const der = Uint8Array.from(atob(String(sa.private_key || '').replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const sig = seoB64u(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(head + '.' + claim))));
  const r = await fetch('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + head + '.' + claim + '.' + sig});
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('토큰 실패 ' + r.status + ' ' + String(j.error || '').slice(0, 60));
  return j.access_token;
}

async function seoGscQuery(tok, start, end, dims, limit) {
  const r = await fetch('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(SEO_SITE) + '/searchAnalytics/query', {method: 'POST', headers: {authorization: 'Bearer ' + tok, 'content-type': 'application/json'}, body: JSON.stringify({startDate: start, endDate: end, dimensions: dims, type: 'web', rowLimit: limit || 10})});
  if (!r.ok) throw new Error('실적 ' + r.status);
  return (await r.json()).rows || [];
}

async function seoGscInspect(tok, path) {
  const r = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {method: 'POST', headers: {authorization: 'Bearer ' + tok, 'content-type': 'application/json'}, body: JSON.stringify({inspectionUrl: 'https://dogubox.kr' + path, siteUrl: SEO_SITE, languageCode: 'ko-KR'})});
  if (!r.ok) throw new Error('검사 ' + r.status);
  const s = (((await r.json()).inspectionResult || {}).indexStatusResult) || {};
  return {v: s.verdict || '', cov: s.coverageState || '', crawl: (s.lastCrawlTime || '').slice(0, 10)};
}

async function seoGscSubmitSitemap(env) {
  const tok = await seoGscToken(env, 'https://www.googleapis.com/auth/webmasters');
  const url = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(SEO_SITE) + '/sitemaps/' + encodeURIComponent(SEO_SITEMAP_URL);
  const r = await fetch(url, {method: 'PUT', headers: {authorization: 'Bearer ' + tok}});
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw new Error('사이트맵 제출 ' + r.status + (r.status === 403 ? ' (GSC_SA에 전체 권한 필요)' : ' ' + body.slice(0, 60)));
  }
  return 'OK';
}

async function seoDaily(env, opts = {}) {
  if (!env.BLOG) return 'KV 없음';
  const today = seoKST(), row = {date: today, at: new Date().toISOString()};
  // 1) 바뀐 페이지
  const map = await bJSON(env, 'seo_pages', {}), first = !Object.keys(map).length, changed = [];
  // 오염된 기준선 복구: 절반 넘는 페이지 날짜가 같은 날이면 전역 변경으로 찍힌 것으로 보고 날짜만 비운다(lastmod 생략이 거짓 오늘보다 낫다).
  const dateCounts = {};
  for (const v of Object.values(map)) if (v && v[1]) dateCounts[v[1]] = (dateCounts[v[1]] || 0) + 1;
  const poisoned = Object.entries(dateCounts).find(([, n]) => n > Math.max(10, Object.keys(map).length / 2));
  if (poisoned) { for (const k of Object.keys(map)) if (map[k][1] === poisoned[0]) map[k] = [map[k][0], '']; row.resetLastmod = poisoned[1]; }
  const rawChanged = [];
  for (const [k, h] of Object.entries(PAGE_HASH)) {
    if (!map[k]) { map[k] = [h, first ? '' : today]; if (!first) rawChanged.push(k); }
    else if (map[k][0] !== h) rawChanged.push(k);
  }
  // 전역 템플릿·자산 변경이면 거의 모든 페이지 해시가 바뀐다. 이때 전 페이지 lastmod를 오늘로 올리지 않고 해시만 갱신한다.
  const globalChange = !first && rawChanged.length > Math.max(10, Object.keys(PAGE_HASH).length * 0.3);
  for (const k of rawChanged) {
    if (globalChange) map[k] = [PAGE_HASH[k], (map[k] && map[k][1]) || ''];
    else { map[k] = [PAGE_HASH[k], today]; changed.push(k); }
  }
  if (globalChange) row.globalChange = rawChanged.length;
  for (const k of Object.keys(map)) if (!PAGE_HASH[k]) delete map[k];
  await bPut(env, 'seo_pages', map);
  row.pages = Object.keys(PAGE_HASH).length; row.changed = changed.length; row.changedList = changed.slice(0, 12); row.first = first;
  if (changed.length) {
    const st = indexnowNormalizeState(await bJSON(env, 'idxn_site', {}));
    const set = new Set(changed);
    let n = 0;
    for (const name of Object.keys(st.eng)) {
      const before = st.eng[name].length;
      st.eng[name] = st.eng[name].filter(k => !set.has(k));
      n += before - st.eng[name].length;
    }
    for (const k of changed) if (Object.prototype.hasOwnProperty.call(st.lastmod, k)) { delete st.lastmod[k]; n++; }
    if (n) await bPut(env, 'idxn_site', st);
  }
  // 2) 구글 서치 콘솔 (선택)
  if (!env.GSC_SA) row.gsc = {state: 'UNMEASURED', why: 'GSC_SA 비밀값 없음'};
  else {
    try {
      const tok = await seoGscToken(env);
      const d = n => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10);
      const tot = (await seoGscQuery(tok, d(30), d(3), [], 1))[0] || {clicks: 0, impressions: 0, ctr: 0, position: 0};
      const top = await seoGscQuery(tok, d(30), d(3), ['page'], 5);
      row.gsc = {state: 'OK', from: d(30), to: d(3), clicks: tot.clicks || 0, imp: tot.impressions || 0, ctr: Math.round((tot.ctr || 0) * 1000) / 10, pos: Math.round((tot.position || 0) * 10) / 10,
        top: top.map(x => [String(x.keys[0]).replace('https://dogubox.kr', ''), x.impressions, x.clicks])};
      // 2026-11-29: 노출되는 검색어(30일) → 블로그 주제 고르기에 쓴다 (KV seo_queries). 실패해도 나머지는 그대로.
      try {
        const qs = await seoGscQuery(tok, d(30), d(3), ['query'], 60);
        const rows = qs.map(x => [String(x.keys[0]).slice(0, 60), x.impressions || 0, x.clicks || 0, Math.round((x.position || 0) * 10) / 10]).filter(x => x[0]).sort((a, b) => b[1] - a[1]);
        await bPut(env, 'seo_queries', {at: today, from: d(30), to: d(3), rows: rows.slice(0, 60)});
        row.gsc.queries = rows.length;
      } catch (e) { row.gsc.queries = 'ERR ' + String(e.message || e).slice(0, 40); }
      const core = seoCore(), insp = await bJSON(env, 'seo_insp', {});
      const order = core.slice().sort((a, b) => String((insp[a] || {}).at || '').localeCompare(String((insp[b] || {}).at || '')));
      const done = [];
      for (const k of order.slice(0, SEO_INSPECT_PER_DAY)) { try { insp[k] = {...await seoGscInspect(tok, k), at: today}; done.push(k); } catch (e) { done.push(k + ' ERR'); break; } }
      for (const k of Object.keys(insp)) if (!core.includes(k)) delete insp[k];
      await bPut(env, 'seo_insp', insp);
      const known = Object.values(insp), idx = known.filter(x => x.v === 'PASS').length;
      row.insp = {core: core.length, checked: known.length, indexed: idx, today: done.length};
      // 변경된 페이지가 있거나 강제 재제출 요청 시 사이트맵 자동 재제출
      if (changed.length > 0 || opts.submitSitemap) {
        try { row.sitemap = await seoGscSubmitSitemap(env); }
        catch (e) { row.sitemap = String(e.message || e).slice(0, 80); }
      }
    } catch (e) { row.gsc = {state: 'ERROR', why: String(e).slice(0, 120)}; }
  }
  const log = await bJSON(env, 'seo_log', []);
  const keep = log.filter(x => x.date !== today); keep.unshift(row);
  await bPut(env, 'seo_log', keep.slice(0, 60));
  const g = row.gsc.state === 'OK' ? '구글 노출 ' + row.gsc.imp + ' 클릭 ' + row.gsc.clicks + (row.insp ? ' · 색인 ' + row.insp.indexed + '/' + row.insp.checked + ' (확인한 핵심 ' + row.insp.core + '쪽 중)' : '') + (row.sitemap ? ' · 사이트맵 ' + row.sitemap : '') : '구글 ' + row.gsc.state + ' (' + row.gsc.why + ')';
  return '검색 정비: 페이지 ' + row.pages + '쪽 · 바뀐 페이지 ' + row.changed + (first ? ' (첫 기준선)' : '') + ' · ' + g;
}

async function seoLastmod(env) { return env && env.BLOG ? bJSON(env, 'seo_pages', {}) : {}; }

async function seoAdminSection(env) {
  const [log, insp] = await Promise.all([bJSON(env, 'seo_log', []), bJSON(env, 'seo_insp', {})]);
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const rows = log.slice(0, 14).map(r => '<tr><td>' + e(r.date) + '</td><td>' + e(r.changed) + (r.first ? ' (기준선)' : '') + '</td>' +
    (r.gsc && r.gsc.state === 'OK' ? '<td>' + e(r.gsc.imp) + '</td><td>' + e(r.gsc.clicks) + '</td><td>' + e(r.gsc.ctr) + '%</td><td>' + e(r.gsc.pos) + '</td><td>' + (r.insp ? e(r.insp.indexed) + ' / ' + e(r.insp.checked) : '-') + (r.sitemap ? ' <small>(' + e(r.sitemap) + ')</small>' : '') + '</td>'
      : '<td colspan="4">' + e(r.gsc ? r.gsc.state + ' ' + (r.gsc.why || '') : '-') + '</td><td>-</td>') + '</tr>').join('');
  // GSC URL 검사 화면은 id가 구글 내부값이라 주소로 바로 열 수 없음(직접 넣으면 404). 주소를 복사하고 개요를 열어 위쪽 검사창에 붙여 넣게 한다.
  const gscHome = 'https://search.google.com/search-console?resource_id=' + encodeURIComponent(SEO_SITE);
  const notIdx = Object.entries(insp).filter(([, v]) => v.v !== 'PASS').slice(0, 30).map(([k, v]) =>
    '<li>' + e(k) + ' <small>' + e(v.cov) + (v.crawl ? ' · 마지막 크롤 ' + e(v.crawl) : '') + '</small> ' +
    '<a href="' + e(gscHome) + '" target="_blank" rel="noopener" data-u="' + e('https://dogubox.kr' + k) + '" onclick="try{navigator.clipboard.writeText(this.dataset.u)}catch(x){}" title="주소를 복사합니다. 열린 화면 위쪽 검사창에 붙여 넣고 색인 생성 요청을 누르세요" style="display:inline-block;margin-left:6px;padding:2px 7px;border:1px solid #3b82f6;border-radius:5px;color:#1d4ed8;text-decoration:none;font-size:12px">주소 복사·GSC 열기</a></li>'
  ).join('');
  const gscSitemapPage = 'https://search.google.com/search-console/sitemaps?resource_id=' + encodeURIComponent(SEO_SITE);
  return '<section style="margin:12px 0;padding:10px 12px;background:#f6f8fc;border-radius:10px"><b>검색 정비 매일 기록</b> <small>매일 17:15 · 바뀐 페이지 lastmod 갱신 · IndexNow 재전송 · 변경 시 GSC 사이트맵 자동 제출</small> ' +
    '<form method="post" action="/admin/blog/act" style="display:inline"><input type="hidden" name="a" value="seo_run"><button type="submit">지금 실행(사이트맵·점검)</button></form> ' +
    '<a href="' + e(gscSitemapPage) + '" target="_blank" rel="noopener" style="display:inline-block;margin-left:6px;padding:3px 8px;border:1px solid #cbd5e1;border-radius:5px;color:#334155;text-decoration:none;font-size:12px;background:#fff">GSC 사이트맵 열기</a>' +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:8px" border="1" cellpadding="5"><thead><tr><th>날짜</th><th>바뀐 페이지</th><th>구글 노출(28일)</th><th>클릭</th><th>CTR</th><th>평균 순위</th><th>핵심 페이지 색인</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="7">아직 기록이 없습니다. 지금 실행을 누르거나 내일 17:15를 기다리세요.</td></tr>') + '</tbody></table>' +
    (notIdx ? '<details open style="margin-top:6px"><summary>색인 안 된 핵심 페이지 (버튼 → 위쪽 검사창에 붙여 넣기 → 색인 생성 요청)</summary><ol>' + notIdx + '</ol></details>' : '') + '</section>';
}
