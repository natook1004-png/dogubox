(()=>{
 const dashboard=document.getElementById('dashboard');
 let root=document.getElementById('doguboxMetrics');
 if(!root&&dashboard){
  const card=document.createElement('section');card.className='dogubox-card';card.setAttribute('aria-label','도구박스 성과 요약');
  card.innerHTML='<div class="dogubox-card-head"><div><p class="dogubox-eyebrow">사업 성과 · 무료도구.kr</p><h2>도구박스 방문·페이지뷰</h2></div><a href="/dogubox-analytics.html">30일 상세 통계 →</a><button type="button" data-dogubox-refresh>새로고침</button></div><div id="doguboxMetrics"><p role="status">통계 조회 중…</p></div>';
  const anchor=dashboard.querySelector('.hero');if(anchor)anchor.after(card);else dashboard.prepend(card);root=card.querySelector('#doguboxMetrics');
 }
 if(!root)return;
 const detail=root.hasAttribute('data-dogubox-detail');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('ko-KR').format(v):'측정 불가';
 const time=v=>v&&!Number.isNaN(Date.parse(v))?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'미확인';
 const messages={NOT_CONFIGURED:'통계 연결 대기 — Worker에 CF_ANALYTICS_TOKEN Secret이 필요합니다.',AUTH_REQUIRED:'Cloudflare 통계 읽기 권한을 확인해주세요.',INVALID_CONFIG:'통계 계정 설정을 확인해주세요.',NO_DATA:'수집 기록 없음 — 수집 시작 전 기록은 복원되지 않습니다.',PROVIDER_ERROR:'Cloudflare 조회 실패 — 숫자를 0으로 처리하지 않습니다.',INVALID_RESPONSE:'통계 응답을 확인하지 못했습니다.',RATE_LIMITED:'조회 제한 — 잠시 후 다시 확인해주세요.',PARTIAL:'일부 기간 미측정',OBSERVED:'Cloudflare 조회 완료',LOGIN_REQUIRED:'로그인이 필요합니다.',NETWORK_ERROR:'통계 조회 실패 — 연결을 확인해주세요.'};
 function table(title,rows){return `<section class="dogubox-panel"><h2>${esc(title)} <small>상위 10</small></h2>${Array.isArray(rows)&&rows.length?`<div class="dogubox-scroll"><table><thead><tr><th scope="col">항목</th><th scope="col">방문</th><th scope="col">페이지뷰</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${esc(r.label)}</th><td>${number(r.visits)}</td><td>${number(r.pageViews)}</td></tr>`).join('')}</tbody></table></div>`:'<p>측정 불가 · 현재 표시할 통계가 없습니다.</p>'}</section>`;}
 function render(data){
  const good=['OBSERVED','PARTIAL'].includes(data.status);
  root.innerHTML=`<p role="status" class="dogubox-status ${good?'observed':''}">${esc(messages[data.status]||messages.PROVIDER_ERROR)}${data.detail?`<br><small>원인: ${esc(data.detail)}</small>`:''}</p><div class="dogubox-summary">${[['today','오늘'],['week','최근 7일'],['month','최근 30일']].map(([key,title])=>{const m=good?data.summary?.[key]:null;return `<article class="dogubox-period"><h3>${title}</h3><dl><dt>방문 횟수</dt><dd>${number(m?.visits)}</dd><dt>페이지뷰</dt><dd>${number(m?.pageViews)}</dd></dl></article>`;}).join('')}</div><p class="dogubox-note">한국시간 기준 · 오늘 포함 · 봇 제외 · 최대 10분 캐시<br>방문 횟수는 고유 방문자 수가 아닙니다. 고유 방문자·매출·전환: 미측정<br>마지막 조회: ${esc(time(data.queriedAt))}</p>`;
  window.renderDoguboxFunnel?.(root,data,detail);
  if(!detail)return;
  const daily=good&&Array.isArray(data.daily)?data.daily:[],max=Math.max(1,...daily.map(x=>typeof x.pageViews==='number'?x.pageViews:0));
  root.insertAdjacentHTML('beforeend',`<section class="dogubox-panel"><h2>30일 일별 추이</h2><p class="dogubox-note">빈 날짜는 0이 아닌 미측정입니다. 오늘 수치는 진행 중이며 표본 추정·수집 지연이 있을 수 있습니다.</p>${daily.length?`<div class="dogubox-scroll"><table><thead><tr><th scope="col">날짜 (KST)</th><th scope="col">방문</th><th scope="col">페이지뷰</th><th scope="col">페이지뷰 추이</th></tr></thead><tbody>${daily.map(d=>`<tr><th scope="row">${esc(d.date)}</th><td>${number(d.visits)}</td><td>${number(d.pageViews)}</td><td>${typeof d.pageViews==='number'?`<meter min="0" max="${max}" value="${d.pageViews}" aria-label="${esc(d.date)} 페이지뷰 ${d.pageViews}"></meter>`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p>측정 불가</p>'}</section><div class="dogubox-grid">${table('상위 페이지',good?data.pages:[])}${table('유입 경로',good?data.referrers:[])}${table('국가',good?data.countries:[])}${table('기기',good?data.devices:[])}</div><p class="dogubox-note">하단 분류는 최근 30일 기준입니다. 페이지·국가·기기는 페이지뷰, 유입 경로는 방문 횟수 순입니다. 직접 방문에는 출처를 전달하지 않는 앱·브라우저도 포함될 수 있습니다. 상위 항목의 합은 전체 합과 다를 수 있습니다.</p>`);
 }
 let busy=false;async function load(){if(busy)return;busy=true;const buttons=document.querySelectorAll('[data-dogubox-refresh]');buttons.forEach(b=>b.disabled=true);
  try{const r=await fetch('/admin/api/stats',{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(r.status===401){location.reload();return;}if(!r.ok)throw Error('NETWORK_ERROR');const data=await r.json();render(data);}
  catch{render({status:'NETWORK_ERROR'});}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 document.querySelectorAll('[data-dogubox-refresh]').forEach(b=>b.addEventListener('click',load));load();
 setInterval(()=>{if(document.visibilityState==='visible')load();},600000);
})();
