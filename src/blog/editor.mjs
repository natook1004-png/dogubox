// 운영자 블로그 편집. 관리 화면 CSP가 외부 스크립트를 막아서 Quill·Tiptap을 올리지 않는다.
// contenteditable 도구막대와 허용 태그 정리를 쓴다. 저장·출력 모두 같은 정리 함수를 거친다.

const B_TAGS = new Set(['p','br','h2','h3','strong','b','em','i','u','span','ul','ol','li','blockquote','hr','a','table','thead','tbody','tr','th','td','pre','code','figure','figcaption','img','div']);

export function bEdEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

function bSanText(t) {
  return String(t || '').replace(/&(?!(?:amp|lt|gt|quot|#39|#x[0-9a-f]+|#\d+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function bAttr(s) {
  return bEdEsc(s).replace(/`/g, '&#96;');
}
function bSanStyle(v) {
  const parts = [];
  const color = String(v || '').match(/(?:^|;)\s*color\s*:\s*(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/i);
  if (color) parts.push('color:' + color[1].replace(/\s/g, ''));
  const align = String(v || '').match(/(?:^|;)\s*text-align\s*:\s*(left|center|right)/i);
  if (align) parts.push('text-align:' + align[1].toLowerCase());
  return parts.join(';');
}
function bSanAttrs(tag, raw) {
  const out = [];
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m, alt = false;
  while ((m = re.exec(raw || ''))) {
    const name = m[1].toLowerCase();
    const val = m[3] != null ? m[3] : (m[4] != null ? m[4] : m[5] || '');
    if (name.startsWith('on') || name === 'srcdoc' || name === 'style' && /url\s*\(|expression|javascript/i.test(val)) {
      if (name !== 'style') continue;
    }
    if (name.startsWith('on')) continue;
    if (name === 'href' && tag === 'a') {
      if (!/^(https?:\/\/|\/(?!\/)|#)/i.test(val) || /^\s*javascript:/i.test(val)) continue;
      out.push('href="' + bAttr(val) + '"');
    } else if (name === 'src' && tag === 'img') {
      if (!/^(https:\/\/|\/blog\/|\/admin\/blog\/)/i.test(val)) continue;
      out.push('src="' + bAttr(val) + '"');
    } else if (name === 'alt' && tag === 'img') {
      alt = true;
      out.push('alt="' + bAttr(val.slice(0, 180)) + '"');
    } else if ((name === 'colspan' || name === 'rowspan') && /^\d{1,2}$/.test(val)) {
      out.push(name + '="' + val + '"');
    } else if (name === 'data-step' && /^[1-9]$/.test(val)) {
      out.push('data-step="' + val + '"');
    } else if (name === 'style') {
      const safe = bSanStyle(val);
      if (safe) out.push('style="' + bAttr(safe) + '"');
    }
  }
  if (tag === 'img' && !alt) out.push('alt=""');
  return out.length ? ' ' + out.join(' ') : '';
}
export function bSanitizeHtml(input) {
  let s = String(input == null ? '' : input);
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|link|meta|form|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|link|meta|form|svg|math)\b[^>]*\/?\s*>/gi, '');
  let out = '', i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { out += bSanText(s.slice(i)); break; }
    out += bSanText(s.slice(i, lt));
    let j = lt + 1, q = '';
    while (j < s.length) {
      const c = s[j];
      if (q) { if (c === q) q = ''; j++; continue; }
      if (c === '"' || c === "'") { q = c; j++; continue; }
      if (c === '>') break;
      j++;
    }
    if (j >= s.length || s[j] !== '>') { out += bSanText(s.slice(lt)); break; }
    const raw = s.slice(lt + 1, j);
    i = j + 1;
    const tm = raw.match(/^\s*(\/?)([a-zA-Z][\w:-]*)([\s\S]*)$/);
    if (!tm) continue;
    const tag = tm[2].toLowerCase();
    if (!B_TAGS.has(tag)) continue;
    if (tm[1] === '/') { out += '</' + tag + '>'; continue; }
    if (tag === 'br' || tag === 'hr') { out += '<' + tag + '>'; continue; }
    out += '<' + tag + bSanAttrs(tag, tm[3]) + '>';
  }
  return out;
}

export function bSectionsToHtml(art) {
  const chunks = [];
  for (const s of art.sections || []) {
    chunks.push('<h2>' + bEdEsc(s.h2 || '') + '</h2>');
    for (const p of s.p || []) chunks.push('<p>' + bEdEsc(p) + '</p>');
    if (s.steps && s.steps.length) {
      chunks.push('<ol>' + s.steps.map(x => '<li>' + bEdEsc(x) + '</li>').join('') + '</ol>');
    }
  }
  for (const sh of art.stepShots || []) {
    chunks.push('<figure data-step="' + String(sh.n || '') + '"><img src="' + bEdEsc(sh.src || '') + '" alt="' + bEdEsc(sh.alt || '') + '"><figcaption>' + bEdEsc(sh.caption || '') + '</figcaption></figure>');
  }
  return bSanitizeHtml(chunks.join(''));
}

export function bStepCheck(html, shots) {
  const src = String(html || '');
  const marked = (src.match(/data-step="([1-9])"/g) || []).map(x => Number(x.replace(/\D/g, '')));
  const nums = (src.match(/[①②③④⑤⑥⑦⑧⑨⑩]/g) || []).length;
  const photos = (shots || []).filter(s => s && s.src).length;
  const steps = marked.length;
  if (!photos && !steps && !nums) return {ok: true, steps: 0, photos: 0, nums: 0};
  const orderOk = marked.every((n, i) => n === i + 1);
  return {ok: orderOk && steps === photos && photos === nums, steps, photos, nums, orderOk};
}

const B_STATUS = new Set(['draft', 'sched', 'pub', 'hold']);
export function bParseEditorPost(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const tags = String(o.tags || '').split(',').map(x => x.trim().slice(0, 24)).filter(Boolean).slice(0, 8);
  const html = bSanitizeHtml(o.html || '');
  const shots = Array.isArray(o.shots) ? o.shots.slice(0, 3).map((s, i) => ({
    n: i + 1,
    src: String(s.src || '').slice(0, 300),
    alt: String(s.alt || '').slice(0, 180),
    caption: String(s.caption || '').slice(0, 180)
  })).filter(s => /^(https:\/\/|\/blog\/)/.test(s.src)) : null;
  return {
    id: /^[a-f0-9]{16}$/.test(o.id || '') ? o.id : '',
    title: String(o.title || '').replace(/\s+/g, ' ').trim().slice(0, 70),
    desc: String(o.desc || '').replace(/\s+/g, ' ').trim().slice(0, 170),
    slug: String(o.slug || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, 80),
    cat: String(o.cat || '').slice(0, 20),
    tags,
    tool: String(o.tool || '').replace(/[^a-z0-9-]/g, '').slice(0, 40),
    hero: String(o.hero || '').slice(0, 300),
    status: B_STATUS.has(o.status) ? o.status : '',
    schedule: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.schedule || '') ? o.schedule : '',
    html,
    shots,
    instruction: String(o.instruction || '').slice(0, 500)
  };
}

export function bApplyEditor(art, meta, state, cats) {
  const next = Object.assign({}, art);
  const m = Object.assign({}, meta);
  next.bodyHtml = state.html;
  if (state.title) { next.title = state.title; m.title = state.title; }
  if (state.desc) { next.desc = state.desc; m.desc = state.desc; }
  if (state.slug && /^[a-z0-9]+(-[a-z0-9]+){1,9}$/.test(state.slug)) m.slug = state.slug;
  if (state.cat && (cats || []).includes(state.cat)) { next.cat = state.cat; m.cat = state.cat; }
  next.tags = state.tags;
  if (state.tool) next.tools = [state.tool];
  if (state.hero && /^(https:\/\/|\/blog\/)/.test(state.hero)) {
    const photos = (next.photos || []).slice();
    if (photos[0]) photos[0] = Object.assign({}, photos[0], {src: state.hero, tiny: photos[0].tiny || state.hero});
    else photos.unshift({id: 'hero', src: state.hero, tiny: state.hero, alt: state.title || '', by: '운영자', byUrl: 'https://dogubox.kr/', url: 'https://dogubox.kr/', site: '도구박스', siteUrl: 'https://dogubox.kr/'});
    next.photos = photos;
    m.img = photos[0].tiny || '';
  }
  if (state.shots) next.stepShots = state.shots;
  if (state.status) m.status = state.status;
  m.schedule = state.schedule || '';
  if (m.status === 'sched' && !m.schedule) m.status = 'draft';
  const step = bStepCheck(next.bodyHtml, next.stepShots);
  return {art: next, meta: m, step};
}

export function bEditorClientJs() {
  return [
    '(function(){',
    'var ed=document.getElementById("b-ed"); if(!ed) return;',
    'var src=document.getElementById("b-src");',
    'var key="dgb-blog-edit-"+(document.getElementById("b-id")||{}).value;',
    'function cmd(c,v){ed.focus(); if(c==="h2"||c==="h3") document.execCommand("formatBlock",false,c.toUpperCase());',
    'else if(c==="ol") document.execCommand("insertOrderedList");',
    'else if(c==="ul") document.execCommand("insertUnorderedList");',
    'else if(c==="quote") document.execCommand("formatBlock",false,"BLOCKQUOTE");',
    'else if(c==="hr") document.execCommand("insertHorizontalRule");',
    'else if(c==="link"){var u=prompt("https 주소"); if(u&&/^https?:\\/\\//.test(u)) document.execCommand("createLink",false,u);}',
    'else if(c==="table") document.execCommand("insertHTML",false,"<table><tbody><tr><td>칸</td><td>칸</td></tr></tbody></table>");',
    'else if(c==="code") document.execCommand("insertHTML",false,"<pre><code>코드</code></pre>");',
    'else if(c==="left"||c==="center"||c==="right") document.execCommand("justify"+c.charAt(0).toUpperCase()+c.slice(1));',
    'else document.execCommand(c,false,v||null);}',
    'document.querySelectorAll("[data-cmd]").forEach(function(b){b.addEventListener("click",function(){cmd(b.getAttribute("data-cmd"), b.getAttribute("data-val"));});});',
    'var color=document.getElementById("b-color"); if(color) color.addEventListener("input",function(){cmd("foreColor", color.value);});',
    'function sync(from){if(from==="src") ed.innerHTML=clean(src.value); else if(src) src.value=ed.innerHTML;}',
    'var tog=document.getElementById("b-source"); if(tog) tog.addEventListener("click",function(){var on=src.style.display!=="block"; sync(on?"ed":"src"); src.style.display=on?"block":"none"; ed.style.display=on?"none":"block"; srcPrev(on);});',
    'if(src) src.addEventListener("input",function(){sync("src"); srcPrev(true);});',
    'function payload(){sync("ed"); return {id:(document.getElementById("b-id")||{}).value||"", html:ed.innerHTML, title:(document.getElementById("b-title")||{}).value||"", desc:(document.getElementById("b-desc")||{}).value||"", slug:(document.getElementById("b-slug")||{}).value||"", cat:(document.getElementById("b-cat")||{}).value||"", tags:(document.getElementById("b-tags")||{}).value||"", tool:(document.getElementById("b-tool")||{}).value||"", hero:(document.getElementById("b-hero")||{}).value||"", status:(document.getElementById("b-status")||{}).value||"", schedule:(document.getElementById("b-when")||{}).value||""};}',
    'function saveLocal(){try{localStorage.setItem(key, JSON.stringify(payload()));}catch(e){}}',
    'try{var old=localStorage.getItem(key); if(old){var j=JSON.parse(old); if(j&&j.html&&!ed.dataset.fresh){ed.innerHTML=j.html; if(src) src.value=j.html;}}}catch(e){}',
    'ed.dataset.fresh="1";',
    'setInterval(function(){saveLocal(); var body=JSON.stringify(payload()); fetch("/admin/blog/autosave",{method:"POST",headers:{"content-type":"application/json"},body:body}).catch(function(){});}, 20000);',
    B_EDITOR_MEDIA_JS,
    'var prev=document.getElementById("b-prev"); var wide=document.getElementById("b-wide");',
    'function showPrev(w){if(!prev) return; prev.style.maxWidth=w; fetch("/admin/blog/preview",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload())}).then(function(r){return r.text();}).then(function(t){prev.innerHTML=t;});}',
    'var pd=document.getElementById("b-prev-d"); if(pd) pd.addEventListener("click",function(){showPrev("960px");});',
    'var pm=document.getElementById("b-prev-m"); if(pm) pm.addEventListener("click",function(){showPrev("390px");});',
    'var form=document.getElementById("b-form"); if(form) form.addEventListener("submit",function(){sync("ed"); var h=document.getElementById("b-html"); if(h) h.value=ed.innerHTML;});',
    'var ai=document.getElementById("b-ai"); if(ai) ai.addEventListener("click",function(){var ins=(document.getElementById("b-ins")||{}).value||""; fetch("/admin/blog/ai",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({html:ed.innerHTML, instruction:ins})}).then(function(r){return r.json();}).then(function(j){if(j&&j.html) ed.innerHTML=j.html; else alert((j&&j.error)||"실패");});});',
    '})();'
  ].join('');
}

// 2026-11-13: 사진 붙여넣기·끌어놓기(여러 장, WebP 변환·축소, 실패 알림), 붙여넣은 HTML 속 data: 사진 자동 업로드,
// HTML 보기에서도 사진이 보이는 미리보기(스크립트·이벤트 속성 제거 후 표시).
const B_EDITOR_MEDIA_JS = [
  'var stat=document.createElement("div"); stat.id="b-stat"; stat.setAttribute("role","status"); stat.style.cssText="font-size:13px;color:#5d6570;min-height:18px;margin:4px 0"; ed.parentNode.insertBefore(stat, ed);',
  'function say(t,bad){stat.textContent=t; stat.style.color=bad?"#b42318":"#5d6570";}',
  'function toWebp(file){return new Promise(function(ok,no){var u=URL.createObjectURL(file); var im=new Image(); im.onload=function(){var w=im.naturalWidth,h=im.naturalHeight,m=1600; if(w>m){h=Math.round(h*m/w); w=m;} var c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(im,0,0,w,h); URL.revokeObjectURL(u); var q=0.85; (function go(){c.toBlob(function(b){if(!b) return no(new Error("변환 실패")); if(b.size>1400000&&q>0.4){q-=0.15; return go();} ok(b);},"image/webp",q);})();}; im.onerror=function(){URL.revokeObjectURL(u); no(new Error("이미지를 읽지 못함"));}; im.src=u;});}',
  'function b64(blob){return new Promise(function(ok){var r=new FileReader(); r.onload=function(){ok(String(r.result||"").split(",")[1]||"");}; r.readAsDataURL(blob);});}',
  'function send(blob,name){return b64(blob).then(function(d){return fetch("/admin/blog/upload",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:(document.getElementById("b-id")||{}).value, slug:(document.getElementById("b-slug")||{}).value, name:name||"image.webp", b64:d, alt:"", caption:""})});}).then(function(r){return r.json();}).then(function(j){if(!j||!j.src) throw new Error((j&&j.error)||"업로드 실패"); return j.src;});}',
  'function fig(srcUrl){return "<figure><img src=\\""+srcUrl.replace(/"/g,"")+"\\" alt=\\"\\"><figcaption></figcaption></figure><p><br></p>";}',
  'function insertAt(html){if(src&&src.style.display==="block"){var a=src.selectionStart||0; src.value=src.value.slice(0,a)+html+src.value.slice(src.selectionEnd||a); sync("src"); srcPrev(true);} else {ed.focus(); document.execCommand("insertHTML",false,html);}}',
  'function uploadAll(files){files=Array.prototype.filter.call(files||[],function(f){return f&&/^image\\//.test(f.type);}); if(!files.length) return false; var n=0; say("사진 "+files.length+"장 올리는 중…"); files.reduce(function(p,f){return p.then(function(){return toWebp(f).then(function(b){return send(b,f.name);}).then(function(u){insertAt(fig(u)); n++; say("사진 "+n+"/"+files.length+"장 넣음");}).catch(function(e){say("사진 올리기 실패: "+e.message,true);});});}, Promise.resolve()); return true;}',
  'function clipFiles(dt){var out=[]; if(!dt) return out; if(dt.files&&dt.files.length) out=Array.prototype.slice.call(dt.files); else if(dt.items){Array.prototype.forEach.call(dt.items,function(it){if(it.kind==="file"){var f=it.getAsFile(); if(f) out.push(f);}});} return out;}',
  'function fixDataImgs(){var imgs=ed.querySelectorAll("img[src^=\\"data:image/\\"]"); if(!imgs.length) return; say("붙여넣은 사진 "+imgs.length+"장 올리는 중…"); Array.prototype.forEach.call(imgs,function(im){fetch(im.src).then(function(r){return r.blob();}).then(function(bl){return toWebp(bl);}).then(function(b){return send(b,"paste.webp");}).then(function(u){im.src=u; say("붙여넣은 사진을 올렸습니다");}).catch(function(e){say("사진 올리기 실패: "+e.message,true);});});}',
  'function pasteH(e){var f=clipFiles(e.clipboardData); if(f.length&&uploadAll(f)){e.preventDefault(); return;} setTimeout(fixDataImgs,50);}',
  'ed.addEventListener("paste",pasteH); if(src) src.addEventListener("paste",function(e){var f=clipFiles(e.clipboardData); if(f.length&&uploadAll(f)) e.preventDefault();});',
  'function dropH(e){var f=clipFiles(e.dataTransfer); if(f.length){e.preventDefault(); uploadAll(f);}}',
  'ed.addEventListener("dragover",function(e){e.preventDefault();}); ed.addEventListener("drop",dropH); if(src){src.addEventListener("dragover",function(e){e.preventDefault();}); src.addEventListener("drop",dropH);}',
  'var sp=document.createElement("div"); sp.id="b-srcprev"; sp.style.cssText="display:none;border:1px dashed #ccc;border-radius:8px;padding:12px;margin-top:8px;background:#fff;max-height:520px;overflow:auto"; if(src) src.parentNode.insertBefore(sp, src.nextSibling);',
  'function clean(h){var d=new DOMParser().parseFromString("<body>"+h+"</body>","text/html"); d.querySelectorAll("script,iframe,object,embed,style,link,meta,form").forEach(function(x){x.remove();}); d.querySelectorAll("*").forEach(function(x){Array.prototype.slice.call(x.attributes).forEach(function(a){var v=String(a.value||""); if(/^on/i.test(a.name)||(/^(href|src|xlink:href|action)$/i.test(a.name)&&/^\\s*javascript:/i.test(v))) x.removeAttribute(a.name);});}); return d.body.innerHTML;}',
  'var spT=null; function srcPrev(on){if(!sp) return; sp.style.display=on?"block":"none"; if(!on) return; clearTimeout(spT); spT=setTimeout(function(){sp.innerHTML="<p style=\\"font-size:12px;color:#5d6570;margin:0 0 8px\\">HTML 미리보기(사진 포함)</p>"+clean(src.value);},200);}',
].join('');
