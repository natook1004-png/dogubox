/* 검색 정비 매일 작업 (seoDaily) — cron이 하루 1번(17:15 KST) 실행. 운영자 화면에서 수동 실행도 가능.
 * 1) 페이지 내용 바뀜 감지: build.py가 넣은 PAGE_HASH와 KV 'seo_pages'를 비교 → 바뀐 페이지는 lastmod를 오늘로, IndexNow 기록(idxn_site)에서 빼 다음 실행이 다시 보내게 함
 * 2) 구글 서치 콘솔 수치(선택): 비밀값 GSC_SA(서비스 계정 JSON)가 있을 때만. 읽기 전용 권한. 없으면 "미측정"으로 기록
 *    - 28일 합계(클릭·노출·CTR·순위), 한국어 핵심 페이지 색인 상태를 하루 8개씩 돌아가며 확인
 * 3) 결과를 KV 'seo_log'에 하루 1줄(최근 60일) 기록 → /admin/blog/ 화면에 표로 표시
 * 구글 색인 '요청'은 API가 없어 자동화하지 않음(같은 주소 반복 요청도 효과 없음). */
const SEO_SITE = 'sc-domain:dogubox.kr';
const SEO_LANG = /^\/(en|ja|zh-cn|zh-tw|es|pt|id|hi)\//;
const SEO_INSPECT_PER_DAY = 8;
const seoKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const seoCore = () => Object.keys(PAGE_HASH).filter(k => !SEO_LANG.test(k)).sort();
const seoB64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); };

async function seoGscToken(env) {
  const sa = JSON.parse(env.GSC_SA);
  const now = Math.floor(Date.now() / 1000), te = new TextEncoder();
  const head = seoB64u(te.encode(JSON.stringify({alg: 'RS256', typ: 'JWT'})));
  const claim = seoB64u(te.encode(JSON.stringify({iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600})));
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

async function seoDaily(env) {
  if (!env.BLOG) return 'KV 없음';
  const today = seoKST(), row = {date: today, at: new Date().toISOString()};
  // 1) 바뀐 페이지
  const map = await bJSON(env, 'seo_pages', {}), first = !Object.keys(map).length, changed = [];
  for (const [k, h] of Object.entries(PAGE_HASH)) {
    if (!map[k]) { map[k] = [h, today]; if (!first) changed.push(k); }
    else if (map[k][0] !== h) { map[k] = [h, today]; changed.push(k); }
  }
  for (const k of Object.keys(map)) if (!PAGE_HASH[k]) delete map[k];
  await bPut(env, 'seo_pages', map);
  row.pages = Object.keys(PAGE_HASH).length; row.changed = changed.length; row.changedList = changed.slice(0, 12); row.first = first;
  if (changed.length) {   // 같은 날 다시 바뀌면 lastmod 날짜가 같아서, 엔진별 보낸 목록(idxn_site)에서 빼 다음 IndexNow 가 다시 보내게 한다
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
      const core = seoCore(), insp = await bJSON(env, 'seo_insp', {});
      const order = core.slice().sort((a, b) => String((insp[a] || {}).at || '').localeCompare(String((insp[b] || {}).at || '')));
      const done = [];
      for (const k of order.slice(0, SEO_INSPECT_PER_DAY)) { try { insp[k] = {...await seoGscInspect(tok, k), at: today}; done.push(k); } catch (e) { done.push(k + ' ERR'); break; } }
      for (const k of Object.keys(insp)) if (!core.includes(k)) delete insp[k];
      await bPut(env, 'seo_insp', insp);
      const known = Object.values(insp), idx = known.filter(x => x.v === 'PASS').length;
      row.insp = {core: core.length, checked: known.length, indexed: idx, today: done.length};
    } catch (e) { row.gsc = {state: 'ERROR', why: String(e).slice(0, 120)}; }
  }
  const log = await bJSON(env, 'seo_log', []);
  const keep = log.filter(x => x.date !== today); keep.unshift(row);
  await bPut(env, 'seo_log', keep.slice(0, 60));
  const g = row.gsc.state === 'OK' ? '구글 노출 ' + row.gsc.imp + ' 클릭 ' + row.gsc.clicks + (row.insp ? ' · 색인 ' + row.insp.indexed + '/' + row.insp.checked + '(확인한 핵심 ' + row.insp.core + '쪽 중)' : '') : '구글 ' + row.gsc.state + ' (' + row.gsc.why + ')';
  return '검색 정비: 페이지 ' + row.pages + '쪽 · 바뀐 페이지 ' + row.changed + (first ? ' (첫 기준선)' : '') + ' · ' + g;
}
async function seoLastmod(env) { return env && env.BLOG ? bJSON(env, 'seo_pages', {}) : {}; }

async function seoAdminSection(env) {
  const [log, insp] = await Promise.all([bJSON(env, 'seo_log', []), bJSON(env, 'seo_insp', {})]);
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const rows = log.slice(0, 14).map(r => '<tr><td>' + e(r.date) + '</td><td>' + e(r.changed) + (r.first ? ' (기준선)' : '') + '</td><td>' +
    (r.gsc && r.gsc.state === 'OK' ? e(r.gsc.imp) + '</td><td>' + e(r.gsc.clicks) + '</td><td>' + e(r.gsc.ctr) + '%</td><td>' + e(r.gsc.pos) + '</td><td>' + (r.insp ? e(r.insp.indexed) + ' / ' + e(r.insp.checked) : '-')
      : '<td colspan="4">' + e(r.gsc ? r.gsc.state + ' ' + (r.gsc.why || '') : '-') + '</td><td>-') + '</td></tr>').join('');
  const notIdx = Object.entries(insp).filter(([, v]) => v.v !== 'PASS').slice(0, 30).map(([k, v]) => '<li>' + e(k) + ' <small>' + e(v.cov) + (v.crawl ? ' · 마지막 크롤 ' + e(v.crawl) : '') + '</small></li>').join('');
  return '<section style="margin:12px 0;padding:10px 12px;background:#f6f8fc;border-radius:10px"><b>검색 정비 매일 기록</b> <small>매일 17:15 · 바뀐 페이지 lastmod 갱신·IndexNow 재전송 · 구글 수치는 GSC_SA 비밀값이 있을 때만</small> ' +
    '<form method="post" action="/admin/blog/act" style="display:inline"><input type="hidden" name="a" value="seo_run"><button type="submit">지금 실행</button></form>' +
    '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:8px" border="1" cellpadding="5"><thead><tr><th>날짜</th><th>바뀐 페이지</th><th>구글 노출(28일)</th><th>클릭</th><th>CTR</th><th>평균 순위</th><th>핵심 페이지 색인</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="7">아직 기록이 없습니다. 지금 실행을 누르거나 내일 17:15를 기다리세요.</td></tr>') + '</tbody></table>' +
    (notIdx ? '<details style="margin-top:6px"><summary>색인 안 된 핵심 페이지</summary><ol>' + notIdx + '</ol></details>' : '') + '</section>';
}
