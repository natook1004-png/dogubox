// 도구박스 Q&A 게시판 (2026-11-02)
// - 누구나 질문·답변(로그인 없음, 별명 + 글 비밀번호), 바로 공개. 자동 필터: 광고어·링크 3개 이상 차단, 전화·주민번호·이메일 가림
// - AI 자동 답변: 새 질문마다 Gemini 1회(하루 최대 QNA_AI_DAY건). Kill Switch = D1 cfg ai_answer ('0'이면 끔, 읽기 실패 시 끔)
// - 저장: D1 바인딩 QNA (테이블 q·c·cfg, 처음 요청 때 자동 생성). 글 비밀번호는 PBKDF2 변환값만 저장
// - 스팸 방지: 접속 주소의 변환값(iph)으로 10분 작성 횟수 제한, 7일 지나면 iph 삭제(qnaCron)
// - 운영자: /admin/qna/ (관리자 로그인 세션) — 숨김·복원·AI 답변 켜기/끄기
const QNA_PER = 20, QNA_AI_DAY = 30, QNA_Q_10M = 3, QNA_C_10M = 10, QNA_IMG_10M = 12, QNA_IMG_MAX = 600000, QNA_IMG_POST = 4;
const QNA_IMG_RE = /\[사진:(\d{1,9})\]/g;
const QNA_CATS = [['pdf', 'PDF'], ['image', '이미지'], ['convert', '변환'], ['stamp', '도장·서명'], ['write', '글쓰기'], ['keyword', '키워드 분석'], ['etc', '기타']];
const QNA_CAT = Object.fromEntries(QNA_CATS);
const QNA_CAT_LINK = {pdf: '/pdf-tools/', image: '/image-tools/', convert: '/convert-tools/', stamp: '/stamp-sign-tools/', write: '/char-count/', keyword: '/keyword/blog-rank/'};
const QNA_BAN = /(카지노|바카라|토토|슬롯|도박|먹튀|대출|급전|성인|출장|조건만남|비아그라|코인\s*리딩|리딩방|텔레그램\s*@|홀덤|폰테크|작업대출)/i;
const qEnc = new TextEncoder();
const qEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const qH = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'};
let qReady = false;

async function qDb(env) {
  if (qReady) return env.QNA;
  await env.QNA.batch([
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS q (id INTEGER PRIMARY KEY AUTOINCREMENT, cat TEXT, title TEXT, body TEXT, nick TEXT, pw TEXT, created INTEGER, hidden INTEGER DEFAULT 0, ncom INTEGER DEFAULT 0, views INTEGER DEFAULT 0, iph TEXT)'),
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS c (id INTEGER PRIMARY KEY AUTOINCREMENT, qid INTEGER, body TEXT, nick TEXT, pw TEXT, ai INTEGER DEFAULT 0, created INTEGER, hidden INTEGER DEFAULT 0, iph TEXT)'),
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS cfg (k TEXT PRIMARY KEY, v TEXT)'),
    env.QNA.prepare('CREATE INDEX IF NOT EXISTS q_created ON q (hidden, created)'),
    env.QNA.prepare('CREATE INDEX IF NOT EXISTS c_qid ON c (qid, created)'),
    env.QNA.prepare('CREATE TABLE IF NOT EXISTS img (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT, created INTEGER, iph TEXT, ref TEXT)'),
    env.QNA.prepare('CREATE INDEX IF NOT EXISTS img_iph ON img (iph, created)')]);
  qReady = true; return env.QNA;
}
function qB64(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); }
async function qPwHash(pw, salt) {
  salt = salt || qB64(crypto.getRandomValues(new Uint8Array(12)));
  const k = await crypto.subtle.importKey('raw', qEnc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', salt: qEnc.encode(salt), iterations: 20000, hash: 'SHA-256'}, k, 256);
  return salt + ':' + qB64(new Uint8Array(bits));
}
async function qPwOk(pw, stored) { if (!stored || !pw) return false; const h = await qPwHash(pw, stored.split(':')[0]); let d = h.length ^ stored.length; for (let i = 0; i < Math.min(h.length, stored.length); i++) d |= h.charCodeAt(i) ^ stored.charCodeAt(i); return d === 0; }
async function qIph(request) { const ip = request.headers.get('cf-connecting-ip') || 'x'; return qB64(new Uint8Array(await crypto.subtle.digest('SHA-256', qEnc.encode('dgb-qna:' + ip)))).slice(0, 22); }
function qMask(s) {
  return String(s || '')
    .replace(/\b\d{6}\s*-\s*[1-8]\d{6}\b/g, '******-*******')
    .replace(/\b(01[016789]|0\d{1,2})[\s.-]?\d{3,4}[\s.-]?\d{4}\b/g, '***-****-****')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '(이메일 가림)');
}
function qClean(s, max) { return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max); }
function qCheck(text) {
  if (QNA_BAN.test(text)) return '광고·도박·성인 등으로 보이는 단어가 있어 올릴 수 없습니다.';
  if ((text.match(/https?:\/\//gi) || []).length > 2) return '링크는 2개까지만 넣을 수 있습니다.';
  return '';
}
function qPlain(s) { return String(s || '').replace(QNA_IMG_RE, '(사진)'); }
function qDate(ms) { const d = new Date(ms + 9 * 3600e3); return d.toISOString().slice(0, 10) + ' ' + d.toISOString().slice(11, 16); }
function qText(s) {
  return qEsc(s).replace(/\[사진:(\d{1,9})\]/g, (m, id) => '<a class="qn-img" href="/qna/img/' + id + '.jpg" target="_blank" rel="noopener"><img src="/qna/img/' + id + '.jpg" alt="첨부 사진" loading="lazy" decoding="async"></a>').replace(/https?:\/\/[^\s<]+/g, u => /^https:\/\/dogubox\.kr\//.test(u) ? '<a href="' + u.slice(18) + '">' + u + '</a>' : '<a href="' + u + '" rel="ugc nofollow noopener" target="_blank">' + u + '</a>').replace(/\n/g, '<br>');
}
function qShell(title, desc, body, path, robots) {
  let h = QNA_SHELL.replace(/@@T@@/g, qEsc(title)).replace(/@@D@@/g, qEsc(desc)).replace('@@B@@', () => body);
  h = h.replace(/<link rel="canonical" href="[^"]*">/g, '').replace(/<meta property="og:url" content="[^"]*">/g, '');
  h = h.replace('</title>', '</title>\n<link rel="canonical" href="https://dogubox.kr' + qEsc(path) + '"><meta property="og:url" content="https://dogubox.kr' + qEsc(path) + '">' + (robots ? '<meta name="robots" content="' + robots + '">' : ''));
  return h;
}
function qPage(title, desc, body, path, status, robots) { return new Response(qShell(title, desc, QNA_CSS + body, path, robots), {status: status || 200, headers: qH}); }
function qErr(msg, back) { return qPage('입력을 확인해 주세요 | 도구박스 Q&A', msg, '<div class="yh-head"><h1>입력을 확인해 주세요</h1><p class="lead">' + qEsc(msg) + '</p><p><a class="kx-btn2" href="' + qEsc(back || '/qna/') + '" onclick="if(history.length>1){history.back();return false}">← 돌아가서 고치기</a></p></div>', '/qna/', 400, 'noindex'); }
function qSame(request) { const o = request.headers.get('origin'); return !o || o === 'https://dogubox.kr'; }
async function qForm(request) { const ct = request.headers.get('content-type') || ''; if (!/form/.test(ct)) return null; const t = await request.text(); if (t.length > 20000) return null; return new URLSearchParams(t); }
async function qAiOn(env) { try { const r = await env.QNA.prepare('SELECT v FROM cfg WHERE k = ?').bind('ai_answer').first(); return !r || r.v !== '0'; } catch (e) { return false; } }

const QNA_CSS = '<style>.qn-list{list-style:none;margin:0;padding:0;border:1px solid var(--line);border-radius:14px;background:#fff;overflow:hidden}.qn-list li{border-top:1px solid var(--line)}.qn-list li:first-child{border-top:0}'
  + '.qn-list a{display:block;padding:13px 16px;text-decoration:none;color:var(--ink)}.qn-list a:hover{background:#f8fafc}.qn-list b{font-size:16px;display:block;margin:2px 0}.qn-meta{font-size:13px;color:var(--muted)}'
  + '.qn-cat{display:inline-block;font-size:12px;font-weight:700;color:var(--c);background:#fff4f3;border-radius:999px;padding:1px 8px;margin-right:6px}.qn-n{float:right;font-size:13px;font-weight:700;color:var(--muted)}.qn-n.on{color:#0a7d3c}'
  + '.qn-form{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 16px}.qn-form summary{cursor:pointer;font-weight:800;font-size:17px}.qn-form label{display:block;font-size:14px;font-weight:700;margin:12px 0 4px}'
  + '.qn-form input,.qn-form select,.qn-form textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:#fff}.qn-form textarea{min-height:130px;resize:vertical}'
  + '.qn-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.qn-note{font-size:13px;color:var(--muted);margin:8px 0}.qn-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}'
  + '.qn-q,.qn-a{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:0 0 12px}.qn-q .body,.qn-a .body{font-size:16px;line-height:1.75;word-break:break-word}.qn-a.ai{border-color:#c7d2fe;background:#f8faff}'
  + '.qn-badge{display:inline-block;font-size:12px;font-weight:800;border-radius:6px;padding:1px 7px;background:#eef2ff;color:#3730a3;margin-right:6px}.qn-del{font-size:13px}.qn-del summary{cursor:pointer;color:var(--muted)}.qn-del form{display:flex;gap:6px;margin-top:6px}.qn-del input{width:140px;font:inherit;font-size:14px;border:1px solid var(--line);border-radius:8px;padding:6px 8px}'
  + '.qn-tools{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 16px}.qn-tools a,.qn-pg a{font-size:14px;font-weight:700;border:1px solid var(--line);border-radius:999px;padding:6px 12px;text-decoration:none;color:var(--ink);background:#fff}.qn-tools a.on{background:var(--navy,#111827);color:#fff;border-color:transparent}'
  + '.qn-pg{display:flex;gap:6px;justify-content:center;margin:16px 0}.qn-search{display:flex;gap:8px;margin:0 0 12px}.qn-search input{flex:1;min-width:0;font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px}'
  + '.qn-img{display:block;margin:10px 0}.qn-img img{max-width:100%;max-height:520px;height:auto;border-radius:10px;border:1px solid var(--line)}'
  + '.qn-ph{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 0}.qn-ph button.add{font:inherit;font-size:14px;font-weight:700;border:1px dashed #94a3b8;border-radius:10px;background:#f8fafc;padding:8px 12px;min-height:40px;cursor:pointer}.qn-ph figure{position:relative;margin:0}.qn-ph img{width:72px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--line);display:block}.qn-ph figure button{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:50%;border:0;background:#111827;color:#fff;font-size:14px;line-height:1;cursor:pointer}.qn-ph .st{font-size:13px;color:var(--muted)}'
  + '@media(max-width:520px){.qn-row{grid-template-columns:1fr}}</style>';

// 질문·답변 내용에 사진 붙여넣기·끌어놓기·고르기 → 브라우저에서 줄이고(위치 등 사진 정보 제거) 올린 뒤 [사진:번호]를 넣는다
const QNA_PHOTO_JS = '<script>(function(){function wire(ta){if(!ta||ta.dataset.ph)return;ta.dataset.ph=1;var box=document.createElement("div");box.className="qn-ph";box.innerHTML="<button type=\\"button\\" class=\\"add\\">📷 사진 넣기</button><input type=\\"file\\" accept=\\"image/*\\" multiple hidden><span class=\\"st\\" role=\\"status\\" aria-live=\\"polite\\">사진은 붙여넣기(Ctrl+V)나 끌어놓기도 됩니다 · 글 하나에 ' + QNA_IMG_POST + '장까지</span>";ta.parentNode.insertBefore(box,ta.nextSibling);var fi=box.querySelector("input"),st=box.querySelector(".st");box.querySelector(".add").onclick=function(){fi.click()};fi.onchange=function(){add([].slice.call(fi.files));fi.value=""};'
  + 'ta.addEventListener("paste",function(e){var it=[].slice.call((e.clipboardData||{}).items||[]).filter(function(x){return x.kind==="file"&&/^image\\//.test(x.type)}).map(function(x){return x.getAsFile()});if(it.length){e.preventDefault();add(it)}});ta.addEventListener("dragover",function(e){e.preventDefault()});ta.addEventListener("drop",function(e){var f=[].slice.call((e.dataTransfer||{}).files||[]).filter(function(x){return/^image\\//.test(x.type)});if(f.length){e.preventDefault();add(f)}});'
  + 'function count(){return(ta.value.match(/\\[사진:\\d+\\]/g)||[]).length}function shrink(f){return new Promise(function(ok,no){var u=URL.createObjectURL(f),im=new Image();im.onload=function(){var s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);var q=.82,d=c.toDataURL("image/jpeg",q);while(d.length>' + QNA_IMG_MAX + '&&q>.4){q-=.12;d=c.toDataURL("image/jpeg",q)}ok(d)};im.onerror=function(){URL.revokeObjectURL(u);no()};im.src=u})}'
  + 'function put(tok){var a=ta.selectionStart||ta.value.length,b=ta.selectionEnd||a,pre=ta.value.slice(0,a),nl=pre&&!/\\n$/.test(pre)?"\\n":"";ta.value=pre+nl+tok+"\\n"+ta.value.slice(b);ta.dispatchEvent(new Event("input"))}'
  + 'function thumb(id,src){var f=document.createElement("figure");f.innerHTML="<img alt=\\"첨부 사진\\"><button type=\\"button\\" aria-label=\\"사진 빼기\\">×</button>";f.querySelector("img").src=src;f.querySelector("button").onclick=function(){ta.value=ta.value.replace(new RegExp("\\\\n?\\\\[사진:"+id+"\\\\]"),"");f.remove()};box.insertBefore(f,st)}'
  + 'function add(files){files=files.slice(0,Math.max(0,' + QNA_IMG_POST + '-count()));if(!files.length){st.textContent="사진은 글 하나에 ' + QNA_IMG_POST + '장까지입니다.";return}var n=0;st.textContent="사진 올리는 중…";files.reduce(function(p,f){return p.then(function(){return shrink(f).then(function(d){return fetch("/qna/img",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({data:d.split(",")[1]})}).then(function(r){return r.json()}).then(function(j){if(!j.id)throw new Error(j.msg||"x");put("[사진:"+j.id+"]");thumb(j.id,d);n++})})})},Promise.resolve()).then(function(){st.textContent=n+"장 넣었습니다. 글을 올리면 함께 공개됩니다."}).catch(function(e){st.textContent=(e&&e.message&&e.message!=="x"?e.message:"사진을 올리지 못했습니다. 잠시 뒤 다시 해 주세요.")})}}'
  + '["qa-b","an-b"].forEach(function(i){wire(document.getElementById(i))})})();</script>';

function qAskForm(open) {
  return '<details class="qn-form"' + (open ? ' open' : '') + '><summary>✏️ 질문하기 (로그인 없음, 바로 공개)</summary>'
    + '<form method="post" action="/qna/ask" accept-charset="utf-8">'
    + '<label for="qa-cat">분류</label><select id="qa-cat" name="cat">' + QNA_CATS.map(c => '<option value="' + c[0] + '">' + c[1] + '</option>').join('') + '</select>'
    + '<label for="qa-t">제목</label><input id="qa-t" name="title" required minlength="4" maxlength="80" placeholder="예) PDF 합칠 때 순서가 바뀌어요">'
    + '<label for="qa-b">내용</label><textarea id="qa-b" name="body" required minlength="10" maxlength="3000" placeholder="어떤 파일로 무엇을 하려다 어떤 문제가 생겼는지 적어 주세요."></textarea>'
    + '<div class="qn-row"><div><label for="qa-n">별명</label><input id="qa-n" name="nick" required maxlength="20" placeholder="별명"></div><div><label for="qa-p">글 비밀번호 (수정·삭제용)</label><input id="qa-p" name="pw" type="password" required minlength="4" maxlength="40" autocomplete="new-password"></div></div>'
    + '<div class="qn-hp" aria-hidden="true"><label>홈페이지<input name="website" tabindex="-1" autocomplete="off"></label></div>'
    + '<p class="qn-note">글과 사진은 바로 공개되고 검색에 나올 수 있습니다. 전화번호·주민번호·이메일은 자동으로 가려지지만(사진 속 글자는 가려지지 않음), 개인정보는 쓰거나 찍지 마세요. 새 질문에는 AI가 먼저 참고 답변을 답니다.</p>'
    + '<button class="kx-btn" type="submit" style="height:48px;font-size:16px">질문 올리기</button></form></details>' + QNA_PHOTO_JS;
}

async function qList(env, url) {
  const db = await qDb(env);
  const cat = QNA_CAT[url.searchParams.get('cat')] ? url.searchParams.get('cat') : '';
  const s = qClean(url.searchParams.get('s'), 40), pg = Math.max(1, Math.min(200, parseInt(url.searchParams.get('p') || '1', 10) || 1));
  let where = 'hidden = 0', args = [];
  if (cat) { where += ' AND cat = ?'; args.push(cat); }
  if (s) { where += ' AND (title LIKE ? OR body LIKE ?)'; args.push('%' + s + '%', '%' + s + '%'); }
  const tot = (await db.prepare('SELECT COUNT(*) AS n FROM q WHERE ' + where).bind(...args).first()).n;
  const rows = (await db.prepare('SELECT id, cat, title, nick, created, ncom FROM q WHERE ' + where + ' ORDER BY created DESC LIMIT ? OFFSET ?').bind(...args, QNA_PER, (pg - 1) * QNA_PER).all()).results || [];
  const qs = (o) => { const p = new URLSearchParams(); if (o.cat) p.set('cat', o.cat); if (o.s) p.set('s', o.s); if (o.p > 1) p.set('p', o.p); const t = p.toString(); return '/qna/' + (t ? '?' + t : ''); };
  const pages = Math.max(1, Math.ceil(tot / QNA_PER));
  const body = '<div class="yh-head"><p class="yh-bc"><a href="/">홈</a><span>›</span>Q&amp;A</p><h1>Q&amp;A 묻고 답하기</h1>'
    + '<p class="lead">PDF·사진·서류 작업, 도구 사용법, 키워드 분석 무엇이든 물어보세요. 로그인 없이 쓰고, AI와 다른 이용자가 답합니다.</p></div>'
    + qAskForm(url.searchParams.get('ask') === '1')
    + '<form class="qn-search" method="get" action="/qna/" role="search">' + (cat ? '<input type="hidden" name="cat" value="' + cat + '">' : '') + '<input name="s" value="' + qEsc(s) + '" placeholder="질문 검색" aria-label="질문 검색"><button class="kx-btn2" type="submit" style="height:44px">검색</button></form>'
    + '<nav class="qn-tools" aria-label="분류"><a href="' + qs({s}) + '"' + (cat ? '' : ' class="on"') + '>전체</a>' + QNA_CATS.map(c => '<a href="' + qs({cat: c[0], s}) + '"' + (cat === c[0] ? ' class="on"' : '') + '>' + c[1] + '</a>').join('') + '</nav>'
    + (rows.length ? '<ul class="qn-list">' + rows.map(r => '<li><a href="/qna/' + r.id + '/"><span class="qn-n' + (r.ncom ? ' on' : '') + '">답변 ' + r.ncom + '</span><span class="qn-cat">' + qEsc(QNA_CAT[r.cat] || '기타') + '</span><b>' + qEsc(r.title) + '</b><span class="qn-meta">' + qEsc(r.nick) + ' · ' + qDate(r.created) + '</span></a></li>').join('') + '</ul>'
      : (s || cat ? '<p class="kx-empty">조건에 맞는 질문이 없습니다. <a href="/qna/">전체 보기</a></p>'
        : '<div class="kx-empty"><p style="margin:0 0 8px"><b>아직 올라온 질문이 없습니다.</b> 이런 것을 물어보세요.</p>'
          + '<ul style="margin:0 0 10px;padding-left:20px;text-align:left;line-height:1.8"><li>한글(HWP) 파일을 PDF로 바꿨는데 글자가 깨져요</li><li>PDF 용량을 10MB 아래로 줄이려면 어떤 설정이 좋나요?</li><li>거래명세서에 도장을 넣으려면 어떻게 하나요?</li><li>쇼핑 키워드 랭킹의 경쟁 강도는 어떻게 보나요?</li></ul>'
          + '<p style="margin:0">로그인 없이 위 [질문하기]로 남기면 AI가 먼저 답하고, 다른 이용자도 답할 수 있습니다. 먼저 <a href="/guide/">가이드</a>를 보면 바로 해결되는 경우도 많습니다.</p></div>'))
    + (pages > 1 ? '<nav class="qn-pg" aria-label="페이지">' + (pg > 1 ? '<a href="' + qs({cat, s, p: pg - 1}) + '">← 이전</a>' : '') + '<span class="qn-meta">' + pg + ' / ' + pages + '</span>' + (pg < pages ? '<a href="' + qs({cat, s, p: pg + 1}) + '">다음 →</a>' : '') + '</nav>' : '');
  return qPage('Q&A 묻고 답하기 — PDF·사진·서류 작업 질문 | 도구박스', 'PDF 합치기·용량 줄이기, 사진 변환, 도장·서명, 키워드 분석 사용법을 묻고 답하는 게시판입니다. 로그인 없이 질문하면 AI와 이용자가 답합니다.',
    body, qs({cat, s, p: pg}), 200, s || pg > 1 ? 'noindex,follow' : '');
}

async function qView(env, id) {
  const db = await qDb(env);
  const q = await db.prepare('SELECT * FROM q WHERE id = ?').bind(id).first();
  if (!q || q.hidden) return qPage('질문을 찾을 수 없습니다 | 도구박스 Q&A', '삭제되었거나 없는 질문입니다.', '<div class="yh-head"><h1>질문을 찾을 수 없습니다</h1><p class="lead">삭제되었거나 운영 원칙에 따라 숨겨진 질문입니다.</p><p><a class="kx-btn2" href="/qna/">Q&amp;A 목록</a></p></div>', '/qna/', 404, 'noindex');
  const cs = (await db.prepare('SELECT id, body, nick, ai, created FROM c WHERE qid = ? AND hidden = 0 ORDER BY ai DESC, created ASC').bind(id).all()).results || [];
  try { await db.prepare('UPDATE q SET views = views + 1 WHERE id = ?').bind(id).run(); } catch (e) {}
  const aiOn = await qAiOn(env), pending = aiOn && !cs.some(c => c.ai) && Date.now() - q.created < 180000;
  const del = (action, label) => '<details class="qn-del"><summary>' + label + '</summary><form method="post" action="' + action + '"><input name="pw" type="password" required placeholder="글 비밀번호" aria-label="글 비밀번호" autocomplete="current-password"><button class="kx-mini" type="submit">삭제</button></form></details>';
  const link = QNA_CAT_LINK[q.cat];
  const body = '<div class="yh-head" style="padding-bottom:0"><p class="yh-bc"><a href="/">홈</a><span>›</span><a href="/qna/">Q&amp;A</a><span>›</span>' + qEsc(QNA_CAT[q.cat] || '기타') + '</p></div>'
    + '<article class="qn-q"><span class="qn-cat">' + qEsc(QNA_CAT[q.cat] || '기타') + '</span><h1 style="font-size:24px;margin:6px 0 4px">' + qEsc(q.title) + '</h1><p class="qn-meta">' + qEsc(q.nick) + ' · ' + qDate(q.created) + ' · 조회 ' + (q.views + 1) + '</p>'
    + '<div class="body">' + qText(q.body) + '</div>' + del('/qna/' + id + '/delete', '질문 삭제') + '</article>'
    + '<h2 style="font-size:19px;margin:20px 0 10px">답변 ' + cs.length + '</h2>'
    + (pending ? '<p class="kx-status" id="qn-wait">AI가 참고 답변을 만드는 중입니다. 잠시 뒤 새로고침하세요.</p><script>setTimeout(function(){location.reload()},20000)</script>' : '')
    + cs.map(c => '<div class="qn-a' + (c.ai ? ' ai' : '') + '" id="c' + c.id + '">' + (c.ai ? '<span class="qn-badge">🤖 AI 자동 답변</span><span class="qn-meta">참고용 · 틀릴 수 있으니 중요한 내용은 공식 안내를 확인하세요</span>' : '<span class="qn-meta"><b style="color:var(--ink)">' + qEsc(c.nick) + '</b> · ' + qDate(c.created) + '</span>')
      + '<div class="body" style="margin-top:6px">' + qText(c.body) + '</div>' + (c.ai ? '' : del('/qna/' + id + '/c/' + c.id + '/delete', '답변 삭제')) + '</div>').join('')
    + (link ? '<p class="qn-note">관련 도구: <a href="' + link + '">' + qEsc(QNA_CAT[q.cat]) + ' 도구 모음 →</a></p>' : '')
    + '<form class="qn-form" method="post" action="/qna/' + id + '/answer" accept-charset="utf-8"><b style="font-size:17px">답변 달기</b>'
    + '<label for="an-b">내용</label><textarea id="an-b" name="body" required minlength="2" maxlength="1000" placeholder="알고 계신 방법을 알려 주세요"></textarea>'
    + '<div class="qn-row"><div><label for="an-n">별명</label><input id="an-n" name="nick" required maxlength="20"></div><div><label for="an-p">글 비밀번호 (삭제용)</label><input id="an-p" name="pw" type="password" required minlength="4" maxlength="40" autocomplete="new-password"></div></div>'
    + '<div class="qn-hp" aria-hidden="true"><label>홈페이지<input name="website" tabindex="-1" autocomplete="off"></label></div>'
    + '<p class="qn-note">답변은 바로 공개됩니다. 개인정보는 쓰지 마세요.</p><button class="kx-btn" type="submit" style="height:46px;font-size:16px">답변 올리기</button></form>' + QNA_PHOTO_JS
    + '<p><a class="kx-btn2" href="/qna/">← Q&amp;A 목록</a> <a class="kx-btn2" href="/qna/?ask=1">✏️ 새 질문</a></p>';
  const ld = cs.length ? '<script type="application/ld+json">' + JSON.stringify({'@context': 'https://schema.org', '@type': 'QAPage', mainEntity: {'@type': 'Question', name: q.title, text: qPlain(q.body).slice(0, 1000), dateCreated: new Date(q.created).toISOString(), author: {'@type': 'Person', name: q.nick}, answerCount: cs.length,
    suggestedAnswer: cs.slice(0, 10).map(c => ({'@type': 'Answer', text: qPlain(c.body).slice(0, 1000), dateCreated: new Date(c.created).toISOString(), url: 'https://dogubox.kr/qna/' + id + '/#c' + c.id, author: {'@type': c.ai ? 'Organization' : 'Person', name: c.ai ? '도구박스 AI 도우미' : c.nick}}))}}).replace(/</g, '\\u003c') + '</script>' : '';
  return qPage(q.title + ' | 도구박스 Q&A', qPlain(q.body).replace(/\s+/g, ' ').slice(0, 140), body + ld, '/qna/' + id + '/', 200, cs.length ? '' : 'noindex,follow');
}

async function qAi(env, id) {
  try {
    if (!(env.GEMINI_API_KEY || env.GROQ_API_KEY || env.OPENROUTER_API_KEY || env.GITHUB_MODELS_TOKEN) || !(await qAiOn(env))) return 'OFF';
    const db = await qDb(env);
    const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), since = Date.parse(day + 'T00:00:00+09:00');
    const n = (await db.prepare('SELECT COUNT(*) AS n FROM c WHERE ai = 1 AND created >= ?').bind(since).first()).n;
    if (n >= QNA_AI_DAY) return 'DAY_LIMIT';
    const q = await db.prepare('SELECT * FROM q WHERE id = ? AND hidden = 0').bind(id).first(); if (!q) return 'GONE';
    if ((await db.prepare('SELECT COUNT(*) AS n FROM c WHERE qid = ? AND ai = 1').bind(id).first()).n) return 'DONE';
    const tools = (typeof BLOG_TOOLS !== 'undefined' ? BLOG_TOOLS : []).map(t => t.slug + ': ' + t.short).join('\n');
    const prompt = '너는 무료 웹도구 사이트 "도구박스(dogubox.kr)"의 Q&A 도우미다. 아래 질문에 한국어로 답하라.\n규칙:\n- 쉬운 말, 300~700자, 단계가 있으면 1. 2. 3. 번호로.\n- 확실하지 않은 사실(제도·요금·법)은 단정하지 말고 공식 출처 확인을 권하라. 모르면 모른다고 하라.\n- 도구박스 도구가 실제로 도움이 될 때만 tool에 slug 하나를 넣어라(아니면 null). 다른 사이트 주소·전화번호·이메일을 쓰지 마라.\n- 질문이 광고·불법·개인정보 요청이면 answer를 빈 문자열로 하라.\n도구 목록(slug: 이름):\n' + tools
      + '\n\n질문 분류: ' + (QNA_CAT[q.cat] || '기타') + '\n제목: ' + q.title + '\n내용: ' + qPlain(q.body) + '\n\n출력은 JSON 하나: {"answer": "...", "tool": "slug 또는 null"}';
    let out = null, last = '';
    const parse = (t) => JSON.parse(String(t).replace(/^\s*```(?:json)?\s*|```\s*$/g, ''));
    const geminiStep = async () => {
      const models = (await bModels(env)).slice(0, 2);
      for (const m of models) {
        const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 22000);
        try {
          const r = await fetch((typeof gmUrl === 'function' ? gmUrl(env, 'models/' + m + ':generateContent') : 'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent'), {method: 'POST', signal: ac.signal, headers: {'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY},
            body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {temperature: 0.3, maxOutputTokens: 2048, responseMimeType: 'application/json'}})});
          if (!r.ok) { last += (last ? ' / ' : '') + m + ' HTTP ' + r.status; continue; }
          const j = await r.json(), t = (((((j.candidates || [])[0] || {}).content || {}).parts || [])[0] || {}).text || '';
          return parse(t);
        } catch (e) { last += (last ? ' / ' : '') + m + ' ' + (e.name === 'AbortError' ? '시간 초과' : String(e).slice(0, 60)); } finally { clearTimeout(timer); }
      }
      return null;
    };
    // 무료 AI 순환(2026-12-09): Gemini · Groq · OpenRouter · GitHub Models 중 시작 AI 가 쓸 때마다 한 칸씩, 실패하면 다음
    const steps = [];
    if (env.GEMINI_API_KEY) steps.push(geminiStep);
    if (typeof freeOaiChat === 'function') for (const [name, keyName] of FREE_OAI) if (env[keyName]) steps.push(async () => {
      const log = [], o = await freeOaiChat(env, 'JSON 하나만 출력한다.', prompt, 2048, log, 22000, name);
      if (!o) { if (log.length) last += (last ? ' / ' : '') + log.join(', '); return null; }
      try { return parse(o.text); } catch (e) { last += (last ? ' / ' : '') + o.model + ' JSON 오류'; return null; }
    });
    const rrN = typeof freeAiRR === "function" ? await freeAiRR(env) : 0;
    for (const step of (typeof rrOrder === 'function' ? rrOrder(steps, rrN) : steps)) { out = await step(); if (out) break; }
    if (!out) return 'FAIL ' + last;
    let a = qClean(out.answer, 1500);
    if (a.length < 40 || /https?:\/\/(?!dogubox\.kr)/i.test(a) || qCheck(a)) return 'REJECTED';
    a = qMask(a);
    const slug = String(out.tool || ''), tool = (typeof BLOG_TOOLS !== 'undefined' ? BLOG_TOOLS : []).find(t => t.slug === slug);
    if (tool) a += '\n\n도움이 되는 도구: ' + tool.short + ' → https://dogubox.kr/' + tool.slug + '/';
    await db.batch([db.prepare('INSERT INTO c (qid, body, nick, pw, ai, created) VALUES (?, ?, ?, ?, 1, ?)').bind(id, a, 'AI 도우미', '', Date.now()),
      db.prepare('UPDATE q SET ncom = ncom + 1 WHERE id = ?').bind(id)]);
    return 'OK';
  } catch (e) { return 'ERR ' + String(e).slice(0, 80); }
}

const QNA_IMG_H = {'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'x-robots-tag': 'noindex'};
async function qImgPost(request, env) {
  const J = (o, s) => new Response(JSON.stringify(o), {status: s || 200, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
  if (!qSame(request)) return J({msg: '허용되지 않은 요청입니다.'}, 403);
  const t = await request.text(); if (t.length > QNA_IMG_MAX + 200) return J({msg: '사진이 너무 큽니다.'}, 413);
  let d = ''; try { d = String(JSON.parse(t).data || ''); } catch (e) {}
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(d) || d.length % 4 || d.length < 200 || d.length > QNA_IMG_MAX || !d.startsWith('/9j/')) return J({msg: 'JPG 사진만 올릴 수 있습니다.'}, 400);
  try { const tail = atob(d.slice(-8)); if (tail.charCodeAt(tail.length - 2) !== 0xff || tail.charCodeAt(tail.length - 1) !== 0xd9) return J({msg: 'JPG 사진만 올릴 수 있습니다.'}, 400); } catch (e) { return J({msg: 'JPG 사진만 올릴 수 있습니다.'}, 400); } // 끝 표시(FFD9)까지 확인
  const db = await qDb(env), now = Date.now(), iph = await qIph(request);
  if ((await db.prepare('SELECT COUNT(*) AS n FROM img WHERE iph = ? AND created > ?').bind(iph, now - 600000).first()).n >= QNA_IMG_10M) return J({msg: '사진은 10분에 ' + QNA_IMG_10M + '장까지 올릴 수 있습니다.'}, 429);
  if ((await db.prepare('SELECT COUNT(*) AS n FROM img WHERE iph = ? AND created > ?').bind(iph, now - 86400000).first()).n >= 60) return J({msg: '사진은 하루 60장까지 올릴 수 있습니다.'}, 429); // 하루 상한 (Grok 2차)
  if ((await db.prepare('SELECT COALESCE(SUM(LENGTH(data)), 0) AS b FROM img WHERE created > ?').bind(now - 86400000).first()).b > 200e6) return J({msg: '오늘은 사진을 더 올릴 수 없습니다. 내일 다시 해 주세요.'}, 429); // 전체 하루 200MB
  const r = await db.prepare('INSERT INTO img (data, created, iph, ref) VALUES (?, ?, ?, NULL)').bind(d, now, iph).run();
  return J({id: r.meta && r.meta.last_row_id});
}
async function qImgGet(env, id, request) {
  const db = await qDb(env), r = await db.prepare('SELECT data, created, ref, iph FROM img WHERE id = ?').bind(id).first();
  let ok = false;
  if (r) {
    if (!r.ref) ok = Date.now() - r.created < 86400e3 && !!request && (await qIph(request)) === r.iph; // 글에 붙기 전 사진은 올린 사람(같은 IP 해시)만 볼 수 있다 (Grok 1차)
    else if (r.ref.startsWith('q:')) ok = !!(await db.prepare('SELECT 1 FROM q WHERE id = ? AND hidden = 0').bind(+r.ref.slice(2)).first());
    else if (r.ref.startsWith('c:')) ok = !!(await db.prepare('SELECT 1 FROM c JOIN q ON q.id = c.qid WHERE c.id = ? AND c.hidden = 0 AND q.hidden = 0').bind(+r.ref.slice(2)).first());
  }
  if (!ok) return new Response('Not found', {status: 404, headers: {'cache-control': 'no-store'}});
  const b = atob(r.data), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return new Response(a, {headers: r.ref ? QNA_IMG_H : Object.assign({}, QNA_IMG_H, {'cache-control': 'private, no-store'})}); // 붙기 전 사진은 공용 캐시 금지
}
async function qImgLink(db, body, ref, iph) {
  const ids = [...new Set([...String(body || '').matchAll(QNA_IMG_RE)].map(m => +m[1]))].slice(0, QNA_IMG_POST);
  if (ids.length) await db.prepare('UPDATE img SET ref = ? WHERE ref IS NULL AND iph = ? AND id IN (' + ids.map(() => '?').join(',') + ')').bind(ref, iph, ...ids).run();
}
async function handleQna(request, env, url, ctx) {
  if (!env.QNA) return qPage('Q&A 준비 중 | 도구박스', '게시판을 준비하고 있습니다.', '<div class="yh-head"><h1>Q&amp;A 준비 중</h1><p class="lead">게시판 저장소를 연결하고 있습니다. 잠시 뒤 다시 와 주세요.</p></div>', '/qna/', 503, 'noindex');
  const p = url.pathname, M = request.method;
  if (p === '/qna') return Response.redirect('https://dogubox.kr/qna/' + url.search, 301);
  let mi = p.match(/^\/qna\/img\/(\d{1,9})\.jpg$/);
  if (M === 'GET' && mi) return qImgGet(env, +mi[1], request);
  if (M === 'POST' && p === '/qna/img') return qImgPost(request, env);
  if (M === 'GET' && p === '/qna/') return qList(env, url);
  let m = p.match(/^\/qna\/(\d{1,9})\/?$/);
  if (M === 'GET' && m) { if (!p.endsWith('/')) return Response.redirect('https://dogubox.kr/qna/' + m[1] + '/', 301); return qView(env, +m[1]); }
  if (M !== 'POST') return Response.redirect('https://dogubox.kr/qna/', 302);
  if (!qSame(request)) return new Response('Forbidden', {status: 403});
  const f = await qForm(request); if (!f) return qErr('입력 형식이 올바르지 않습니다.');
  if (f.get('website')) return Response.redirect('https://dogubox.kr/qna/', 303);   // 스팸 로봇
  const db = await qDb(env), now = Date.now(), iph = await qIph(request);
  if (p === '/qna/ask') {
    const cat = QNA_CAT[f.get('cat')] ? f.get('cat') : 'etc', title = qClean(f.get('title'), 80), body = qClean(f.get('body'), 3000), nick = qClean(f.get('nick'), 20), pw = String(f.get('pw') || '');
    if (title.length < 4) return qErr('제목을 4자 이상 써 주세요.');
    if (body.length < 10) return qErr('내용을 10자 이상 써 주세요.');
    if (!nick) return qErr('별명을 써 주세요.');
    if (pw.length < 4 || pw.length > 40) return qErr('글 비밀번호는 4~40자로 정해 주세요.');
    const bad = qCheck(title + '\n' + body + '\n' + nick); if (bad) return qErr(bad);
    if ((await db.prepare('SELECT COUNT(*) AS n FROM q WHERE iph = ? AND created > ?').bind(iph, now - 600000).first()).n >= QNA_Q_10M) return qErr('질문은 10분에 ' + QNA_Q_10M + '개까지 올릴 수 있습니다. 잠시 뒤 다시 시도하세요.');
    const r = await db.prepare('INSERT INTO q (cat, title, body, nick, pw, created, iph) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(cat, qMask(title), qMask(body), qMask(nick), await qPwHash(pw), now, iph).run();
    const id = r.meta && r.meta.last_row_id;
    await qImgLink(db, body, 'q:' + id, iph);
    const job = qAi(env, id);
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
    return Response.redirect('https://dogubox.kr/qna/' + id + '/', 303);
  }
  if ((m = p.match(/^\/qna\/(\d{1,9})\/answer$/))) {
    const id = +m[1], q = await db.prepare('SELECT id FROM q WHERE id = ? AND hidden = 0').bind(id).first(); if (!q) return qErr('질문을 찾을 수 없습니다.');
    const body = qClean(f.get('body'), 1000), nick = qClean(f.get('nick'), 20), pw = String(f.get('pw') || '');
    if (body.length < 2) return qErr('답변 내용을 써 주세요.', '/qna/' + id + '/');
    if (!nick) return qErr('별명을 써 주세요.', '/qna/' + id + '/');
    if (pw.length < 4 || pw.length > 40) return qErr('글 비밀번호는 4~40자로 정해 주세요.', '/qna/' + id + '/');
    const bad = qCheck(body + '\n' + nick); if (bad) return qErr(bad, '/qna/' + id + '/');
    if ((await db.prepare('SELECT COUNT(*) AS n FROM c WHERE iph = ? AND created > ?').bind(iph, now - 600000).first()).n >= QNA_C_10M) return qErr('답변은 10분에 ' + QNA_C_10M + '개까지 올릴 수 있습니다.', '/qna/' + id + '/');
    const r = await db.prepare('INSERT INTO c (qid, body, nick, pw, ai, created, iph) VALUES (?, ?, ?, ?, 0, ?, ?)').bind(id, qMask(body), qMask(nick), await qPwHash(pw), now, iph).run();
    await qImgLink(db, body, 'c:' + (r.meta && r.meta.last_row_id), iph);
    await db.prepare('UPDATE q SET ncom = ncom + 1 WHERE id = ?').bind(id).run();
    return Response.redirect('https://dogubox.kr/qna/' + id + '/#c' + (r.meta && r.meta.last_row_id), 303);
  }
  if ((m = p.match(/^\/qna\/(\d{1,9})\/delete$/))) {
    const id = +m[1], q = await db.prepare('SELECT pw FROM q WHERE id = ? AND hidden = 0').bind(id).first();
    if (!q || !(await qPwOk(String(f.get('pw') || ''), q.pw))) return qErr('비밀번호가 맞지 않습니다.', '/qna/' + id + '/');
    await db.prepare('UPDATE q SET hidden = 2 WHERE id = ?').bind(id).run();
    return Response.redirect('https://dogubox.kr/qna/', 303);
  }
  if ((m = p.match(/^\/qna\/(\d{1,9})\/c\/(\d{1,9})\/delete$/))) {
    const id = +m[1], cid = +m[2], c = await db.prepare('SELECT pw FROM c WHERE id = ? AND qid = ? AND hidden = 0 AND ai = 0').bind(cid, id).first();
    if (!c || !(await qPwOk(String(f.get('pw') || ''), c.pw))) return qErr('비밀번호가 맞지 않습니다.', '/qna/' + id + '/');
    await db.batch([db.prepare('UPDATE c SET hidden = 2 WHERE id = ?').bind(cid), db.prepare('UPDATE q SET ncom = MAX(ncom - 1, 0) WHERE id = ?').bind(id)]);
    return Response.redirect('https://dogubox.kr/qna/' + id + '/', 303);
  }
  return qErr('알 수 없는 요청입니다.');
}

// 운영자 화면: /admin/qna/ — 관리자 로그인(dgb_admin) 세션 필요
async function handleQnaAdmin(request, env, url) {
  const pw = typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD : '';
  if (pw.length < 12 || !(await admSessionOk(request, pw))) return Response.redirect('https://dogubox.kr/admin/', 302);
  if (!env.QNA) return new Response('QNA 저장소(D1) 미연결', {status: 503, headers: qH});
  const db = await qDb(env);
  if (request.method === 'POST') {
    if (!qSame(request)) return new Response('Forbidden', {status: 403});
    const f = await qForm(request) || new URLSearchParams(), a = f.get('a'), id = +f.get('id') || 0;
    if (a === 'ai_on' || a === 'ai_off') await db.prepare('INSERT INTO cfg (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind('ai_answer', a === 'ai_on' ? '1' : '0').run();
    if (a === 'qhide' || a === 'qshow') await db.prepare('UPDATE q SET hidden = ? WHERE id = ?').bind(a === 'qhide' ? 1 : 0, id).run();
    if (a === 'chide' || a === 'cshow') { const c = await db.prepare('SELECT qid, hidden FROM c WHERE id = ?').bind(id).first();
      if (c && (a === 'chide') !== !!c.hidden) await db.batch([db.prepare('UPDATE c SET hidden = ? WHERE id = ?').bind(a === 'chide' ? 1 : 0, id), db.prepare('UPDATE q SET ncom = MAX(ncom + ?, 0) WHERE id = ?').bind(a === 'chide' ? -1 : 1, c.qid)]); }
    if (a === 'ai_retry') await qAi(env, id);
    return Response.redirect('https://dogubox.kr/admin/qna/', 303);
  }
  const ai = await qAiOn(env);
  const qs = (await db.prepare('SELECT id, cat, title, nick, created, hidden, ncom FROM q ORDER BY created DESC LIMIT 100').all()).results || [];
  const cs = (await db.prepare('SELECT id, qid, body, nick, ai, created, hidden FROM c ORDER BY created DESC LIMIT 100').all()).results || [];
  const day = Date.parse(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) + 'T00:00:00+09:00');
  const aiToday = (await db.prepare('SELECT COUNT(*) AS n FROM c WHERE ai = 1 AND created >= ?').bind(day).first()).n;
  const btn = (a, id, label) => '<form method="post" style="display:inline"><input type="hidden" name="a" value="' + a + '"><input type="hidden" name="id" value="' + id + '"><button type="submit">' + label + '</button></form>';
  const st = h => h === 2 ? '작성자 삭제' : h ? '숨김' : '공개';
  const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="robots" content="noindex,nofollow"><title>Q&A 관리 · 도구박스</title>'
    + '<style>body{font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;margin:0;padding:16px;color:#172033;background:#f6f8fc}main{max-width:1100px;margin:0 auto}table{width:100%;border-collapse:collapse;background:#fff;font-size:14px}td,th{border-bottom:1px solid #dde3ec;padding:7px;text-align:left;vertical-align:top}button{font:inherit;font-size:13px;padding:3px 8px;border-radius:6px;border:1px solid #c5d4d1;background:#fff;cursor:pointer}.h{color:#94a3b8}</style></head><body><main>'
    + '<p><a href="/admin/">← 방문 통계</a> · <a href="/admin/blog/">블로그 관리</a> · <a href="/qna/">Q&amp;A 보기</a></p><h1>Q&amp;A 관리</h1>'
    + '<p><b>AI 자동 답변: ' + (ai ? '켜짐' : '꺼짐') + '</b> (오늘 ' + aiToday + '/' + QNA_AI_DAY + '건, Gemini 키 ' + (env.GEMINI_API_KEY ? '있음' : '없음') + ') ' + btn(ai ? 'ai_off' : 'ai_on', 0, ai ? 'AI 답변 끄기' : 'AI 답변 켜기') + '</p>'
    + '<h2>질문 (최근 100)</h2><table><tr><th>번호</th><th>제목</th><th>별명</th><th>시각</th><th>답변</th><th>상태</th><th></th></tr>' + qs.map(q => '<tr' + (q.hidden ? ' class="h"' : '') + '><td>' + q.id + '</td><td><a href="/qna/' + q.id + '/">' + qEsc(q.title) + '</a></td><td>' + qEsc(q.nick) + '</td><td>' + qDate(q.created) + '</td><td>' + q.ncom + '</td><td>' + st(q.hidden) + '</td><td>' + (q.hidden ? btn('qshow', q.id, '복원') : btn('qhide', q.id, '숨김')) + ' ' + btn('ai_retry', q.id, 'AI 답변 다시') + '</td></tr>').join('') + '</table>'
    + '<h2>답변 (최근 100)</h2><table><tr><th>번호</th><th>질문</th><th>내용</th><th>별명</th><th>시각</th><th>상태</th><th></th></tr>' + cs.map(c => '<tr' + (c.hidden ? ' class="h"' : '') + '><td>' + c.id + '</td><td><a href="/qna/' + c.qid + '/">' + c.qid + '</a></td><td>' + qEsc(c.body.slice(0, 120)) + '</td><td>' + (c.ai ? '🤖 AI' : qEsc(c.nick)) + '</td><td>' + qDate(c.created) + '</td><td>' + st(c.hidden) + '</td><td>' + (c.hidden ? btn('cshow', c.id, '복원') : btn('chide', c.id, '숨김')) + '</td></tr>').join('') + '</table>'
    + '</main></body></html>';
  return new Response(html, {headers: {...qH, 'x-robots-tag': 'noindex'}});
}

async function qnaIndexEntries(env, o) {
  if (!env || !env.QNA) return [];
  try {
    const db = await qDb(env);
    const rows = (await db.prepare('SELECT id, created FROM q WHERE hidden = 0 AND ncom > 0 ORDER BY created DESC LIMIT 1000').all()).results || [];
    const list = [{loc: o + '/qna/', lastmod: ''}];
    let latest = '';
    for (const r of rows) {
      const id = Number(r.id);
      if (!id) continue;
      const day = new Date(r.created).toISOString().slice(0, 10);
      if (day > latest) latest = day;
      list.push({loc: o + '/qna/' + id + '/', lastmod: day});
    }
    list[0].lastmod = latest;
    return list;
  } catch (e) { return []; }
}
async function qnaSitemapXml(env, o) {
  const rows = await qnaIndexEntries(env, o);
  return rows.map(e => '<url><loc>' + xmlEsc(e.loc) + '</loc>' + (e.lastmod ? '<lastmod>' + xmlEsc(e.lastmod) + '</lastmod>' : '') + '</url>').join('');
}
async function qnaCron(env) {
  if (!env.QNA) return;
  const db = await qDb(env), cut = Date.now() - 7 * 86400e3;
  await db.batch([db.prepare('UPDATE q SET iph = NULL WHERE created < ? AND iph IS NOT NULL').bind(cut), db.prepare('UPDATE c SET iph = NULL WHERE created < ? AND iph IS NOT NULL').bind(cut),
    db.prepare('DELETE FROM img WHERE ref IS NULL AND created < ?').bind(Date.now() - 86400e3), db.prepare('UPDATE img SET iph = NULL WHERE created < ? AND iph IS NOT NULL').bind(cut)]);
  try { if (typeof atCron === 'function') await atCron(env); } catch (e) {}
}
