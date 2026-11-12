// P0 funnel: aggregate counts only. No user, file, clipboard, or content identifiers.
// Slugs read from Claude's ff425d83 source archive tools.json (33 tools).
export const TOOLS=Object.freeze(['dojang','char-count','sign','pdf-merge','pdf-split','pdf-organize','pdf-compress','pdf-sign','pdf-watermark','image-to-pdf','pdf-to-image','pdf-to-text','pdf-unlock','pdf-protect','pdf-to-word','word-to-pdf','pdf-to-ppt','hwp-to-pdf','pdf-to-excel','excel-to-pdf','stamp-transparent','remove-background-color','image-convert','heic-to-jpg','image-viewer','image-compress','image-resize','image-crop','image-dpi','image-watermark','exif-remove','svg-to-png','gif-maker']);
export const EVENTS=Object.freeze(['select','start','success','fail','download','copy']);
const periods=['today','week','month'];
const unknown=(reason)=>({status:'UNMEASURED',value:null,reason});
const goodNumber=n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function toolMetrics(rows){
 if(!Array.isArray(rows)||rows.length>100)throw Error('INVALID_TOOL_METRICS');
 if(rows.length>=100)return {status:'UNMEASURED',value:null,reason:'도구 경로가 많아 숫자를 만들지 않았습니다.',tools:{}};
 const tools={};let total=0,used=0;
 for(const row of rows){
  const path=row.dimensions?.requestPath;
  if(typeof path!=='string')throw Error('INVALID_TOOL_PATH');
  const slug=path.split(/[?#]/)[0].replace(/^\//,'').replace(/\/$/,'');
  if(!TOOLS.includes(slug))continue;
  if(!goodNumber(row.count))throw Error('INVALID_TOOL_METRICS');
  used++;tools[slug]=(tools[slug]||0)+row.count;total+=row.count;
 }
 if(!used)return {status:'UNMEASURED',value:null,reason:rows.length?'도구 경로를 확인하지 못했습니다.':'수집 기록 없음',tools};
 return {status:'OBSERVED',value:total,reason:null,tools};
}
export function eventSql(range){
 const start=new Date(range.start).toISOString().slice(0,19).replace('T',' '),end=new Date(range.end).toISOString().slice(0,19).replace('T',' ');
 const toolList=TOOLS.map(s=>`'${s}'`).join(',');
 return `SELECT blob1 AS tool, blob2 AS ev, SUM(_sample_interval * double1) AS n FROM dogubox_events WHERE timestamp >= toDateTime('${start}') AND timestamp < toDateTime('${end}') AND blob1 IN (${toolList}) GROUP BY tool, ev LIMIT 250 FORMAT JSON`;
}
export function normalizeEvents(payload){
 if(!Array.isArray(payload?.data)||payload.error||payload.errors?.length)throw Error('INVALID_EVENT_RESPONSE');
 if(payload.data.length>=250)throw Error('EVENT_TRUNCATED');
 const totals=Object.fromEntries(EVENTS.map(e=>[e,null])),tools={},seen=new Set();
 for(const row of payload.data){
  // SQL JSON may encode numeric aggregates as decimal strings. Reject coercion of null/empty/NaN.
  const n=typeof row.n==='string'&&/^\d+$/.test(row.n)?Number(row.n):row.n;
  if(!TOOLS.includes(row.tool)||!EVENTS.includes(row.ev))continue;
  if(!goodNumber(n)||seen.has(row.tool+':'+row.ev))throw Error('INVALID_EVENT_RESPONSE');
  seen.add(row.tool+':'+row.ev);totals[row.ev]=(totals[row.ev]??0)+n;
  (tools[row.tool]??={})[row.ev]=n;
 }
 // An absent event is unknown, not proof that its collector ran and observed zero.
 // 장부 이벤트처럼 도구 이름이 아닌 행은 세지 않는다. 그런 행만 있으면 0이 아니라 미측정이다.
 return {status:seen.size?'OBSERVED':'UNMEASURED',totals,tools,reason:seen.size?null:'이벤트 수집 증거 없음'};
}
async function readEventPeriod(range,env,fetchImpl){
 try{
  const account=env.CF_ANALYTICS_ACCOUNT_ID||'eea7d1053f4b9e486bf0502dbe8e7c03';
  if(!/^[a-f0-9]{32}$/i.test(account))return {status:'UNMEASURED',reason:'이벤트 계정 설정 오류'};
  const response=await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`,{method:'POST',headers:{Authorization:`Bearer ${env.CF_ANALYTICS_TOKEN}`,'Content-Type':'text/plain'},body:eventSql(range),redirect:'error',signal:AbortSignal.timeout(4000)});
  if(!response.ok)return {status:'UNMEASURED',reason:`이벤트 조회 실패 (HTTP ${response.status})`};
  const text=await response.text();if(text.length>200000)throw Error('OVERSIZED');
  return normalizeEvents(JSON.parse(text));
 }catch(e){return {status:'UNMEASURED',reason:e?.message==='EVENT_TRUNCATED'?'이벤트가 많아 숫자를 만들지 않았습니다.':'이벤트 응답 확인 실패'};}
}
export async function attachFunnel(result,env,{fetchImpl=fetch}={}){
 const started=env.DOGUBOX_EVENTS_STARTED_AT,startedMs=Date.parse(started||'');
 const enabled=env.DOGUBOX_EVENTS_READ_ENABLED==='true';
 const validStart=Number.isFinite(startedMs)&&startedMs<=Date.parse(result.queriedAt);
 const eventPeriods={};
 await Promise.all(periods.map(async key=>{
  const range=result.ranges[key];
  if(!enabled||!validStart||!env.CF_ANALYTICS_TOKEN){eventPeriods[key]={status:'UNMEASURED',reason:!enabled?'이벤트 수집·배포 확인 전':!validStart?'측정 시작 시각 미확인':'통계 토큰 미연결'};return;}
  if(startedMs>=Date.parse(range.end)){eventPeriods[key]={status:'UNMEASURED',reason:'측정 시작 전'};return;}
  const start=new Date(Math.max(startedMs,Date.parse(range.start))).toISOString();
  eventPeriods[key]=await readEventPeriod({...range,start},env,fetchImpl);
  eventPeriods[key].partial=startedMs>Date.parse(range.start);
 }));
 const metric=(key,event)=>{const p=eventPeriods[key],value=p.totals?.[event];return goodNumber(value)?{status:p.partial?'PARTIAL':'OBSERVED',value,reason:p.partial?'도입일 이후 부분 측정':null}:unknown(p.reason||'해당 이벤트 수집 증거 없음');};
 const stages=[
  {id:'search',label:'검색 노출 / 클릭',source:'GSC',unit:'노출·클릭',values:Object.fromEntries(periods.map(key=>[key,unknown('Search Console 조회 연결 전')]))},
  {id:'visits',label:'방문',source:'Cloudflare RUM',unit:'방문 횟수',values:Object.fromEntries(periods.map(key=>[key,goodNumber(result.summary?.[key]?.visits)?{status:'OBSERVED',value:result.summary[key].visits}:unknown(result.message)]))},
  {id:'toolViews',label:'도구 페이지 조회',source:'Cloudflare RUM',unit:'페이지뷰',values:Object.fromEntries(periods.map(key=>[key,result.toolViews?.[key]||unknown('도구별 조회 기록 없음')]))},
  ...[['select','파일 선택','선택된 파일 수'],['start','변환 시작','횟수'],['success','변환 성공','횟수'],['download','다운로드 / 복사','요청 횟수']].map(([id,label,unit])=>({id,label,unit,source:'도구 이벤트',values:Object.fromEntries(periods.map(key=>[key,metric(key,id)])),...(id==='download'?{copy:Object.fromEntries(periods.map(key=>[key,metric(key,'copy')]))}:{}),...(id==='success'?{fail:Object.fromEntries(periods.map(key=>[key,metric(key,'fail')]))}:{})}))
 ];
 const warnings=[];
 if(goodNumber(result.toolViews?.month?.value)&&goodNumber(result.toolViews?.week?.value)&&result.toolViews.month.value<result.toolViews.week.value)warnings.push('공급자 응답에서 30일 도구 페이지뷰가 7일보다 작습니다. 표본 집계·기간별 차이를 확인해야 하므로 증감/전환 판단에 사용하지 마세요. 원 응답 값은 임의 보정하지 않았습니다.');
 result.funnel={status:'PARTIAL',stages,warnings,eventStartedAt:validStart?new Date(startedMs).toISOString():null,eventPeriods,tools:TOOLS.map(slug=>({slug,pageViews:result.toolViews?.week?.tools?.[slug]??null,...Object.fromEntries(EVENTS.map(e=>[e,eventPeriods.week?.tools?.[slug]?.[e]??null]))})),conversion:{status:'UNMEASURED',value:null,reason:'방문·파일 수·동작 횟수는 단위/모집단이 달라 전환율을 산출하지 않습니다. 동일 실행 단위 검증 후 추가합니다.'},notes:['이 변경 이전 숫자에는 운영자와 QA 시험 방문이 포함되어 있습니다. 제외 쿠키·제외 IP의 방문과 도구 이벤트는 그 다음부터 빠집니다.','RUM은 봇을 빼지만, 예전에 쌓인 도구 이벤트에는 그 필터가 없습니다.','GSC는 연결 전이며 연결 후에도 미국 태평양 날짜·집계 지연을 별도로 표시해야 합니다.','다운로드/복사는 요청 동작 횟수로, 사용자의 저장 완료를 증명하지 않습니다.']};
 return result;
}
