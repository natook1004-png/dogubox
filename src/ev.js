// 익명 사용 이벤트 (/api/ev). 2026-11-05 Claude.
// 내용 없이 도구 이름·이벤트 이름·익명 키(장부 파일 ID의 해시 앞 16자 또는 브라우저 임의값)만 Analytics Engine(EV)에 기록한다.
// IP·쿠키·장부 내용은 기록하지 않는다.
const EV_ALLOW = {ledger: ['demo', 'create', 'open', 'migrate', 'doc']};
const EV_TOOL_EVENTS = new Set(["view", "use", "download", "copy", "calc"]);
async function handleEv(request, env, ctx) {
  const h = {'cache-control': 'no-store', 'x-content-type-options': 'nosniff'};
  if (request.method !== 'POST') return new Response('', {status: 405, headers: h});
  const origin = request.headers.get('origin');
  if (origin && !/^https:\/\/(www\.)?(dogubox\.kr|xn--2e0b83jnsenyc\.kr)$/.test(origin)) return new Response('', {status: 403, headers: h});
  let b = null;
  try { const t = await request.text(); if (t.length > 300) throw new Error('BIG'); b = JSON.parse(t); } catch (e) { return new Response('', {status: 400, headers: h}); }
  const t = String((b && b.t) || ''), e = String((b && b.e) || ''), k = String((b && b.k) || '');
  const allowKnown = EV_ALLOW[t] && EV_ALLOW[t].includes(e);
  const allowTool = /^[a-z0-9-]{2,50}$/.test(t) && EV_TOOL_EVENTS.has(e);
  if ((!allowKnown && !allowTool) || !/^[a-z0-9]{0,20}$/.test(k)) return new Response('', {status: 400, headers: h});
  let skip = false;
  try {
    const d = decideAnalyticsOptOut({cookieHeader: request.headers.get('cookie'), search: new URL(request.url).searchParams, ip: request.headers.get('cf-connecting-ip'), excludeIps: env && env.ANALYTICS_EXCLUDE_IPS});
    skip = d.suppress;
  } catch (x) {}
  try { if (!skip && env && env.EV) env.EV.writeDataPoint({blobs: [t, e, k], doubles: [1], indexes: [t]}); } catch (x) {}
  try {
    if (!skip && env && env.YH) {
      const p = env.YH.fetch("https://internal/internal/dogubox-usage", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({slug: t, event: e === "view" ? "view" : "use"})}).catch(() => null);
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
    }
  } catch (x) {}
  return new Response(null, {status: 204, headers: h});
}
