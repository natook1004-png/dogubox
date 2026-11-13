// 공식 사이트 단계 캡처. BLOG_CAPTURE=1(자동) 또는 test(관리 화면 시험만)이고 BROWSER가 있을 때만 실행한다.
// 사진 저장: R2(BLOG_IMAGES+BLOG_IMAGES_PUBLIC)가 있으면 R2, 없으면 기존 KV(BLOG)의 img:cs… 키 → /blog/img/cs….webp (무료).
// 배포는 wrangler --no-bundle 이라 @cloudflare/puppeteer(puppeteer-core)를 워커에 넣지 않는다.
// 바인딩 호출은 그 라이브러리의 launch 와 같다. POST /v1/devtools/browser 후 CDP 한 세션.
// 테스트는 env.BROWSER.launchSession 으로 브라우저를 대신한다.

export const BLOG_LOGIN_NOTE = '여기서부터는 로그인 후 진행';
export const B_CIRC = '①②③④⑤⑥⑦⑧⑨⑩';

const B_PRIVACY_CSS = 'input,textarea,select,[type="password"],[autocomplete*="name" i],[name*="name" i],[name*="nm" i],[id*="name" i],[class*="name" i],[class*="user" i],[name*="tel" i],[name*="phone" i],[name*="rrn" i],[name*="jumin" i],[class*="num" i],[class*="rrn" i],[class*="jumin" i]{filter:blur(8px)!important}';

export function bCapEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

export function bCirc(n) {
  const i = Number(n) - 1;
  return i >= 0 && i < B_CIRC.length ? B_CIRC[i] : String(n);
}
export function bStepNo(line) {
  const i = B_CIRC.indexOf(String(line || '').trim().charAt(0));
  return i >= 0 ? i + 1 : 0;
}
export function bBodyNumberCount(text) {
  const m = String(text || '').match(/[①②③④⑤⑥⑦⑧⑨⑩]/g);
  return m ? m.length : 0;
}
export function bStepLine(t) {
  const base = String(t.click || '').trim();
  const verb = t.verb || '클릭';
  const head = bCirc(t.n) + ' ' + base;
  if (/(클릭|선택|누르기)$/.test(base)) return head;
  return head + ' ' + verb;
}
export function bCountsMatch(stepCount, photoCount, bodyNumberCount) {
  return stepCount > 0 && stepCount === photoCount && photoCount === bodyNumberCount;
}
export function bCaptureHold(stepCount, photoCount, bodyNumberCount) {
  if (!photoCount) return false;
  return !bCountsMatch(stepCount, photoCount, bodyNumberCount);
}

export function bPiiHit(text) {
  const s = String(text || '');
  if (/\d{6}-\s?[1-4]\d{6}/.test(s)) return true;
  if (/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(s)) return true;
  if (/(^|[^\d])0(?:2|[3-6]\d)[-\s.]?\d{3,4}[-\s.]?\d{4}(?!\d)/.test(s)) return true;
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s)) return true;
  return false;
}

export function bIsLoginUrl(u) {
  try {
    const x = new URL(String(u));
    const p = (x.pathname + x.search).toLowerCase();
    return /\/(login|signin|sign-in|member\/login|sso|cert|esign|auth)(\/|$|\?)/.test(p) || /[?&](login|auth)=/.test(p);
  } catch (e) { return false; }
}
export function bCaptureUrl(u, hosts) {
  try {
    const x = new URL(String(u).trim());
    if (x.protocol !== 'https:') return '';
    if (x.username || x.password) return '';
    const h = x.hostname.toLowerCase();
    if (h === 'youtube.com' || h === 'www.youtube.com' || h === 'youtu.be' || h.endsWith('.youtube.com')) return '';
    const list = hosts || [];
    if (!list.some(d => h === d || h.endsWith('.' + d))) return '';
    if (bIsLoginUrl(x.href)) return '';
    if (x.href.length > 300) return '';
    return x.origin + x.pathname + x.search;
  } catch (e) { return ''; }
}
export function bHostOfficial(u, hosts) {
  try {
    const h = new URL(String(u)).hostname.toLowerCase();
    return (hosts || []).some(d => h === d || h.endsWith('.' + d));
  } catch (e) { return false; }
}
export function bSiteName(url, given) {
  const g = String(given || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (g && !/[<>]/.test(g)) return g;
  try {
    const h = new URL(url).hostname.toLowerCase();
    if (h.endsWith('hometax.go.kr')) return '홈택스';
    if (h.endsWith('gov.kr')) return '정부24';
    if (h.endsWith('nhis.or.kr')) return '국민건강보험';
    if (h.endsWith('nps.or.kr')) return '국민연금';
    if (h.endsWith('moel.go.kr') || h.endsWith('minimumwage.go.kr')) return '고용노동부';
    return h;
  } catch (e) { return '공식 사이트'; }
}
export function bShotCaption(site) {
  return '출처: ' + (site || '공식 사이트') + ' 화면 캡쳐(개인정보 가림)';
}
export function bShotFig(sh, esc) {
  const e = esc || bCapEsc;
  const cap = sh.caption || bShotCaption(sh.site);
  return '<figure class="b-step"><img src="' + e(sh.src) + '" width="1200" height="800" alt="' + e(sh.alt || cap) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"><figcaption>' + e(cap) + '</figcaption></figure>';
}

function bCleanCap(s, n) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
}
export function bParseCaptureTargets(raw, hosts) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const url = bCaptureUrl(item.url, hosts);
    if (!url) continue;
    const click = bCleanCap(item.click || item.highlight || '', 80);
    const expect = bCleanCap(item.expect || item.next || '', 80);
    const desc = bCleanCap(item.desc || item.description || '', 120);
    if (!click || !expect || !desc) continue;
    const highlight = bCleanCap(item.highlight || click, 80);
    let position = null;
    if (item.position && typeof item.position === 'object') {
      const x = Number(item.position.x), y = Number(item.position.y);
      if (x >= 0 && y >= 0 && x <= 1200 && y <= 4000) position = {x: Math.round(x), y: Math.round(y)};
    } else if (typeof item.position === 'string' && /^\d{1,4}\s*,\s*\d{1,4}$/.test(item.position)) {
      const parts = item.position.split(',');
      const x = Number(parts[0]), y = Number(parts[1]);
      if (x >= 0 && y >= 0 && x <= 1200 && y <= 4000) position = {x: Math.round(x), y: Math.round(y)};
    }
    const verb = /^(클릭|선택)$/.test(String(item.verb || '')) ? item.verb : '';
    out.push({
      n: out.length + 1, url, site: bSiteName(url, item.site || item.name),
      click, expect, highlight, desc, position, verb
    });
    if (out.length >= 3) break;
  }
  return out;
}

export async function bRunSteps(session, targets, hosts) {
  const list = targets || [];
  if (!list.length) return {ok: false, shots: [], reached: [], mismatch: false, loginNote: '', note: '캡처 대상 없음'};
  await session.open(list[0].url);
  const shots = [];
  const reached = [];
  let loginNote = '';
  let opens = 1;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (await session.loginWall()) {
      loginNote = BLOG_LOGIN_NOTE;
      break;
    }
    await session.prepareShot(t.highlight || t.click, t.n, t.position || null);
    const bytes = await session.shot();
    const text = await session.text();
    reached.push(t);
    if (!bPiiHit(text) && bytes && bytes.byteLength) {
      const prep = session.lastPrep || {highlighted: true};
      shots.push({
        n: t.n, bytes, alt: t.desc, site: t.site, click: t.click, expect: t.expect,
        highlighted: prep.highlighted !== false
      });
    }
    if (i === list.length - 1) break;
    const clicked = await session.click(t.click);
    if (!clicked) return {ok: false, shots: [], reached: [], mismatch: true, loginNote: '', note: '클릭 실패 — 캡처 전부 버림', opens};
    if (await session.loginWall()) {
      loginNote = BLOG_LOGIN_NOTE;
      break;
    }
    if (session.url) {
      const now = await session.url();
      if (now && bIsLoginUrl(now)) { loginNote = BLOG_LOGIN_NOTE; break; }
      if (now && hosts && !bHostOfficial(now, hosts)) {
        return {ok: false, shots: [], reached: [], mismatch: true, loginNote: '', note: '공식 사이트를 벗어남 — 캡처 전부 버림', opens};
      }
    }
    const after = await session.text();
    if (!String(after || '').includes(t.expect)) {
      return {ok: false, shots: [], reached: [], mismatch: true, loginNote: '', note: '다음 화면 불일치 — 캡처 전부 버림', opens};
    }
  }
  if (session.opens) opens = session.opens;
  const note = shots.length ? '캡처 ' + shots.length + '장' : (loginNote && !shots.length ? '로그인 화면이라 캡처하지 않음' : '캡처 0장');
  return {ok: shots.length > 0, shots, reached, mismatch: false, loginNote, note, opens};
}

export function bPublicBase(env) {
  const raw = String(env && env.BLOG_IMAGES_PUBLIC || '').trim();
  try {
    const x = new URL(raw);
    if (x.protocol !== 'https:' || x.username || x.password) return '';
    if (x.pathname !== '/' && x.pathname !== '') return '';
    if (x.search || x.hash) return '';
    return x.origin;
  } catch (e) { return ''; }
}

export function bCaptureMode(env) {
  const v = String(env && env.BLOG_CAPTURE || '');
  return v === '1' ? 'auto' : v === 'test' ? 'test' : 'off';
}

export function bCaptureStore(env) {
  if (env && env.BLOG_IMAGES && bPublicBase(env)) return 'r2';
  if (env && env.BLOG && env.BLOG.put) return 'kv';
  return '';
}

// KV 저장 이름: 'cs' + slug SHA-256 앞 16자 + 단계 번호. 관리 화면도 같은 이름으로 다시 읽는다.
export async function bShotName(slug, n) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(slug)));
  return 'cs' + Array.from(new Uint8Array(d).slice(0, 8), x => x.toString(16).padStart(2, '0')).join('') + String(n);
}

export function bCaptureGate(env, opt) {
  const mode = bCaptureMode(env);
  if (mode === 'off' || (mode === 'test' && !(opt && opt.manual))) return {ok: false, fallback: true, shots: [], note: '캡처 꺼짐', hold: false};
  if (!env.BROWSER || !bCaptureStore(env)) return {ok: false, fallback: true, shots: [], note: '캡처 바인딩 없음 — 기존 사진·단계 그림 유지', hold: false};
  return null;
}

export async function bCapture(env, art, opt) {
  opt = opt || {};
  const gate = bCaptureGate(env, opt);
  if (gate) return gate;
  const hosts = opt.hosts || [];
  const targets = (art && art.captures && art.captures.length) ? art.captures : bParseCaptureTargets(art && art.capture_targets, hosts);
  if (!targets.length) return {ok: false, fallback: true, shots: [], note: '캡처 대상 없음', hold: false};
  const slug = String(opt.slug || (art && art.slug) || '');
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return {ok: false, fallback: true, shots: [], note: '주소(slug) 없음', hold: false};
  let session = null;
  try {
    session = opt.session || (env.BROWSER.launchSession ? await env.BROWSER.launchSession() : await bCdpSession(env.BROWSER));
    const run = await bRunSteps(session, targets, hosts);
    if (run.mismatch || !run.shots.length) {
      return {ok: false, fallback: true, shots: [], lines: [], loginNote: '', hold: false, mismatch: !!run.mismatch, note: run.note || '화면 캡처 실패'};
    }
    const base = bPublicBase(env);
    const store = bCaptureStore(env);
    const shots = [];
    for (const s of run.shots) {
      let key, src;
      if (store === 'r2') {
        key = 'blog/' + slug + '/step-' + s.n + '.webp';
        await env.BLOG_IMAGES.put(key, s.bytes, {httpMetadata: {contentType: 'image/webp', cacheControl: 'public, max-age=86400'}});
        src = base + '/' + key;
      } else {
        const name = await bShotName(slug, s.n);
        key = 'img:' + name;
        await env.BLOG.put(key, s.bytes, {metadata: {ct: 'image/webp'}});
        src = '/blog/img/' + name + '.webp';
      }
      shots.push({
        n: s.n, key, src, alt: s.alt, site: s.site,
        caption: bShotCaption(s.site), highlighted: s.highlighted
      });
    }
    const lines = run.reached.map(bStepLine);
    const bodyCount = bBodyNumberCount(lines.join('\n'));
    const stepCount = run.reached.length;
    const photoCount = shots.length;
    const hold = bCaptureHold(stepCount, photoCount, bodyCount);
    return {
      ok: true, fallback: false, shots, lines, loginNote: run.loginNote || '',
      hold, stepCount, photoCount, bodyCount, mismatch: false,
      note: hold ? '단계 수·사진 수·본문 번호 불일치' : '화면 캡처 ' + photoCount + '장'
    };
  } catch (e) {
    return {ok: false, fallback: true, shots: [], hold: false, note: '화면 캡처 실패'};
  } finally {
    if (session && session.close) { try { await session.close(); } catch (e) {} }
  }
}

export function bApplyCapture(art, cap) {
  if (!art || !cap || !cap.ok) return art;
  art.stepShots = (cap.shots || []).map(s => ({n: s.n, src: s.src, alt: s.alt, caption: s.caption, site: s.site}));
  art.loginNote = cap.loginNote || '';
  const sec = (art.sections || []).find(s => (s.steps || []).length);
  if (sec && cap.lines && cap.lines.length) {
    const rest = sec.steps.filter(x => !bStepNo(x));
    sec.steps = cap.lines.concat(rest.filter(x => x !== art.loginNote));
  }
  return art;
}

function bB64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function bCdpSession(binding) {
  const ac = await binding.fetch('https://fake.host/v1/devtools/browser', {method: 'POST'});
  if (!ac || !ac.ok) throw new Error('browser ' + (ac && ac.status));
  const info = JSON.parse(await ac.text());
  const sid = info.sessionId;
  if (!sid) throw new Error('browser session 없음');
  const wsRes = await binding.fetch('https://fake.host/v1/devtools/browser/' + sid, {
    headers: {Upgrade: 'websocket', 'cf-brapi-client': '@cloudflare/puppeteer'}
  });
  const ws = wsRes && wsRes.webSocket;
  if (!ws) throw new Error('browser websocket 없음');
  if (ws.accept) ws.accept();
  let seq = 0;
  const pending = new Map();
  const waiters = [];
  const onMsg = ev => {
    let msg;
    try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ''); } catch (e) { return; }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message || 'cdp'));
      else p.resolve(msg.result || {});
    } else waiters.slice().forEach(fn => fn(msg));
  };
  ws.addEventListener('message', onMsg);
  function send(method, params, sessionId) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error(method + ' 시간 초과')); } }, 20000);
      pending.set(id, {resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); }});
      const body = {id, method, params: params || {}};
      if (sessionId) body.sessionId = sessionId;
      ws.send(JSON.stringify(body));
    });
  }
  const created = await send('Target.createTarget', {url: 'about:blank'});
  const attached = await send('Target.attachToTarget', {targetId: created.targetId, flatten: true});
  const pageSid = attached.sessionId;
  await send('Page.enable', {}, pageSid);
  await send('Runtime.enable', {}, pageSid);
  await send('Emulation.setDeviceMetricsOverride', {width: 1200, height: 800, deviceScaleFactor: 1, mobile: false}, pageSid);
  let href = 'about:blank';
  async function evalJson(expression) {
    const r = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true}, pageSid);
    return r && r.result ? r.result.value : undefined;
  }
  function waitLoad(ms) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const timer = setTimeout(finish, ms);
      const fn = msg => {
        if (msg.method === 'Page.loadEventFired' || (msg.method === 'Page.lifecycleEvent' && msg.params && msg.params.name === 'load')) {
          clearTimeout(timer);
          waiters.splice(waiters.indexOf(fn), 1);
          setTimeout(finish, 200);
        }
      };
      waiters.push(fn);
    });
  }
  const privacyExpr = '(()=>{const id="dgb-blur";let s=document.getElementById(id);if(!s){s=document.createElement("style");s.id=id;document.documentElement.appendChild(s);}s.textContent=' + JSON.stringify(B_PRIVACY_CSS) + ';return true;})()';
  const session = {
    opens: 0,
    lastPrep: {highlighted: true},
    async open(url) {
      this.opens++;
      href = url;
      const p = send('Page.navigate', {url}, pageSid);
      await Promise.race([waitLoad(18000), p]);
      await p.catch(() => {});
    },
    async url() { return await evalJson('location.href') || href; },
    async text() {
      return await evalJson('(()=>{const parts=[];const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const p=n.parentElement;if(!p)continue;const r=p.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)continue;const t=(n.textContent||"").trim();if(t)parts.push(t);}document.querySelectorAll("input,textarea").forEach(el=>{const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;if(el.value)parts.push(el.value);});return parts.join("\\n").slice(0,20000);})()') || '';
    },
    async loginWall() {
      const hrefNow = await this.url();
      if (bIsLoginUrl(hrefNow)) return true;
      return !!(await evalJson('(()=>{const pw=document.querySelector("input[type=password]");if(pw){const r=pw.getBoundingClientRect();if(r.width>0&&r.top<innerHeight&&r.bottom>0)return true;}const t=(document.body&&document.body.innerText||"").slice(0,4000);return /본인\\s*인증|공동인증서|간편\\s*인증|로그인\\s*후\\s*이용|로그인이\\s*필요/.test(t);})()'));
    },
    async prepareShot(text, n, position) {
      await evalJson(privacyExpr);
      const badge = bCirc(n);
      const fn = `(function(text,badge,position){
        var old=document.getElementById("dgb-dim"); if(old) old.remove();
        var ob=document.getElementById("dgb-badge"); if(ob) ob.remove();
        var marked=document.querySelectorAll("[data-dgb-hl]");
        for(var i=0;i<marked.length;i++){marked[i].style.outline="";marked[i].removeAttribute("data-dgb-hl");}
        var dim=document.createElement("div"); dim.id="dgb-dim";
        dim.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.25);z-index:2147483646;pointer-events:none";
        document.documentElement.appendChild(dim);
        var el=null, want=String(text||"").trim();
        if(want && document.body){
          var nodes=document.body.querySelectorAll("a,button,[role=button],span,li,div");
          for(var j=0;j<nodes.length;j++){
            var t=(nodes[j].innerText||"").trim();
            if(!t||t.length>80) continue;
            if(t===want||t.indexOf(want)>=0){
              var r=nodes[j].getBoundingClientRect();
              if(r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight){el=nodes[j];break;}
            }
          }
        }
        if(!el && position && typeof position.x==="number") el=document.elementFromPoint(position.x, position.y);
        if(!el){dim.remove();return false;}
        el.setAttribute("data-dgb-hl","1");
        el.style.outline="3px solid red";
        el.style.outlineOffset="2px";
        el.style.zIndex="2147483647";
        var b=document.createElement("div"); b.id="dgb-badge";
        var rr=el.getBoundingClientRect();
        b.textContent=badge;
        b.style.cssText="position:fixed;z-index:2147483647;background:#d0281c;color:#fff;font:700 18px/28px sans-serif;border-radius:999px;min-width:28px;height:28px;text-align:center;pointer-events:none;padding:0 6px;left:"+Math.max(4,rr.left-8)+"px;top:"+Math.max(4,rr.top-8)+"px";
        document.documentElement.appendChild(b);
        return true;
      })(${JSON.stringify(text || '')},${JSON.stringify(badge)},${JSON.stringify(position)})`;
      const highlighted = await evalJson(fn);
      this.lastPrep = {highlighted: !!highlighted};
      return this.lastPrep;
    },
    async shot() {
      const r = await send('Page.captureScreenshot', {format: 'webp', clip: {x: 0, y: 0, width: 1200, height: 800, scale: 1}, fromSurface: true}, pageSid);
      return bB64ToBytes(r && r.data);
    },
    async click(text) {
      const found = await evalJson('((text)=>{const want=String(text||"").trim();const nodes=document.body?document.body.querySelectorAll("a,button,[role=button],span,li,div"):[];for(const node of nodes){const t=(node.innerText||"").trim();if(!t||t.length>80)continue;if(t===want||t.includes(want)){node.scrollIntoView({block:"center"});node.click();return true;}}return false;})(' + JSON.stringify(text || '') + ')');
      if (!found) return false;
      await waitLoad(8000);
      return true;
    },
    async close() { try { ws.close(); } catch (e) {} }
  };
  return session;
}

export const B_PRIVACY_CSS_TEST = B_PRIVACY_CSS;
