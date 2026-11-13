(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0}).format(v):null;
 const cell=m=>{const n=num(m?.value);return n===null?`<span>측정 불가</span><small>${esc(m?.reason||'연결·측정 확인 전')}</small>`:`<strong>${esc(n)}</strong>${m?.status==='PARTIAL'?'<small>도입일 이후 부분 측정</small>':''}`;};
 window.renderDoguboxFunnel=(root,data,detail)=>{
  const f=data.funnel,periods=['today','week','month'];
  const rows=f?.stages||['검색 노출 / 클릭','방문','도구 페이지 조회','파일 선택','변환 시작','변환 성공','다운로드 / 복사'].map(label=>({label,values:{}}));
  root.insertAdjacentHTML('beforeend',`<section class="dogubox-panel dogubox-funnel"><h2>도구박스 이용 단계</h2><p class="dogubox-note">방문 이후 실제 도구 사용까지. 이 변경 이전에는 운영자·QA 시험이 포함되어 있습니다. 제외한 브라우저는 그 다음부터 빠집니다.</p><div class="dogubox-scroll"><table><thead><tr><th>단계</th><th>오늘</th><th>7일</th><th>30일</th></tr></thead><tbody>${rows.map(r=>{const values=r.values||{};return `<tr><th scope="row">${esc(r.label)}<small>${esc(r.unit||'')}</small></th>${periods.map(k=>`<td>${r.id==='download'?'다운로드 ':''}${cell(values[k])}${r.copy?`<br>복사 ${cell(r.copy[k])}`:''}${r.fail?`<br>실패 ${cell(r.fail[k])}`:''}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div><p class="dogubox-note">${esc(f?.conversion?.reason||'전환율 미측정 — 단계별 연결과 집계 단위 확인이 필요합니다.')}</p><p class="dogubox-note">출처: GSC(연결 전) · Cloudflare RUM(봇 제외) · 도구 이벤트(측정 시작: ${esc(f?.eventStartedAt||'미확인')}). 예전 이벤트에는 RUM 봇 필터가 없습니다. 다운로드·복사는 요청 횟수이며 저장 완료 증거가 아닙니다.</p></section>`);
  if(f?.warnings?.length)root.insertAdjacentHTML('beforeend',f.warnings.map(w=>`<p class="dogubox-status" role="status">${esc(w)}</p>`).join(''));
  if(!detail)return;
  const tools=f?.tools||[];
  root.insertAdjacentHTML('beforeend',`<section class="dogubox-panel dogubox-funnel"><h2>도구별 이용 · 최근 7일</h2><div class="dogubox-scroll"><table><thead><tr>${['도구','페이지뷰','선택','시작','성공','실패','다운로드','복사'].map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${tools.map(t=>`<tr><th scope="row">${esc(t.slug)}</th>${['pageViews','select','start','success','fail','download','copy'].map(k=>`<td>${num(t[k])??'측정 불가'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${!tools.length?'<p>측정 불가 · 통계 연결 확인 전</p>':''}</section>`);
 };
})();
