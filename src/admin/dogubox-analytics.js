// Read-only Cloudflare RUM adapter. Never expose credentials or raw provider errors.
import {TOOLS,toolMetrics,attachFunnel} from './dogubox-funnel.js';
const ENDPOINT='https://api.cloudflare.com/client/v4/graphql';
const ACCOUNT='eea7d1053f4b9e486bf0502dbe8e7c03';
export const HOSTS=Object.freeze(['dogubox.kr','www.dogubox.kr','xn--2e0b83jnsenyc.kr','www.xn--2e0b83jnsenyc.kr']);
export const CACHE_MS=600000;
export const STATS_VERSION='2026-11-10-kst-days';
const DAY=86400000,OFFSET=9*3600000;
const cache=new Map();
const messages={NOT_CONFIGURED:'통계 전용 Secret CF_ANALYTICS_TOKEN이 아직 연결되지 않았습니다.',INVALID_CONFIG:'통계 계정 설정을 확인해주세요.',AUTH_REQUIRED:'Cloudflare 통계 토큰이 만료되었거나 읽기 권한이 없습니다.',RATE_LIMITED:'Cloudflare 조회 제한으로 측정할 수 없습니다. 잠시 뒤 다시 확인해주세요.',PROVIDER_ERROR:'Cloudflare 통계를 조회하지 못했습니다. 숫자를 0으로 두지 않았습니다.',INVALID_RESPONSE:'통계 응답 형식이 예상과 다릅니다. 숫자를 0으로 두지 않았습니다.',NO_DATA:'수집된 기록이 없습니다. Web Analytics 활성화·수집 시작 시점·조회 범위를 확인해주세요.',PARTIAL:'일부 기간은 수집된 기록이 없어 미측정으로 표시합니다.',OBSERVED:'Cloudflare에서 조회한 통계입니다.'};
const HISTORY_TEXT='이 변경 이전 숫자에는 운영자와 QA 시험 방문이 포함되어 있습니다. 집계에서 제외한 브라우저와 제외 IP의 방문은 그 다음부터 빠집니다. 방문은 고유 방문자 수가 아닙니다.';
const fmt=n=>typeof n==='number'&&Number.isFinite(n)?new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0}).format(n):'측정 불가';
export function kstStamp(iso){
 const t=Date.parse(iso);
 if(!Number.isFinite(t))return '';
 const s=new Date(t+OFFSET).toISOString();
 return s.slice(0,10)+' '+s.slice(11,16);
}
export function windows(now=new Date()){
 const end=new Date(now),t=end.getTime();if(!Number.isFinite(t))throw Error('INVALID_TIME');
 const midnight=Math.floor((t+OFFSET)/DAY)*DAY-OFFSET;
 const days=[];
 for(let i=0;i<30;i++){
  const startMs=midnight-29*DAY+i*DAY;
  const endMs=Math.min(startMs+DAY,t);
  days.push({start:new Date(startMs).toISOString(),end:new Date(endMs).toISOString(),date:new Date(startMs+OFFSET).toISOString().slice(0,10)});
 }
 return {today:{start:new Date(midnight).toISOString(),end:end.toISOString()},yesterday:{start:new Date(midnight-DAY).toISOString(),end:new Date(midnight).toISOString()},week:{start:new Date(midnight-6*DAY).toISOString(),end:end.toISOString()},month:{start:days[0].start,end:end.toISOString()},days};
}
export function buildQuery(account,ranges,siteTag='eab2f0e77f0448cf94927f014f37886f'){
 if(!Array.isArray(ranges?.days)||ranges.days.length!==30)throw Error('INVALID_RANGES');
 const filter=r=>`{datetime_geq:${JSON.stringify(r.start)},datetime_lt:${JSON.stringify(r.end)},bot:0,requestHost_in:${JSON.stringify(HOSTS)}${siteTag?`,siteTag:${JSON.stringify(siteTag)}`:''}}`;
 const node=(alias,range,limit,fields,order='count_DESC')=>`${alias}:rumPageloadEventsAdaptiveGroups(limit:${limit},filter:${filter(range)},orderBy:[${order}]){count avg{sampleInterval} sum{visits} ${fields}}`;
 const tools=key=>`tools_${key}:rumPageloadEventsAdaptiveGroups(limit:100,filter:${filter(ranges[key]).slice(0,-1)},requestPath_in:${JSON.stringify(TOOLS.flatMap(s=>['/'+s,'/'+s+'/']))}},orderBy:[count_DESC]){count dimensions{requestPath}}`;
 return `{viewer{accounts(filter:{accountTag:${JSON.stringify(account)}}){${[
  node('week',ranges.week,1,''),node('month',ranges.month,1,''),
  ...ranges.days.map((range,i)=>node('day_'+i,range,1,'')),
  node('pages',ranges.month,40,'dimensions{requestPath}'),
  node('referrers',ranges.month,40,'dimensions{refererHost}','sum_visits_DESC'),
  node('countries',ranges.month,10,'dimensions{countryName}'),
  node('devices',ranges.month,10,'dimensions{deviceType}'),
  tools('today'),tools('week'),tools('month')
 ].join('\n')}}}}`;
}
export function asCount(value){
 if(typeof value==='string'&&/^(?:0|[1-9]\d*)$/.test(value))value=Number(value);
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>Number.MAX_SAFE_INTEGER)throw Error('INVALID_RESPONSE');
 const rounded=Math.round(value);
 if(Math.abs(value-rounded)>1e-6||!Number.isSafeInteger(rounded))throw Error('INVALID_RESPONSE');
 return rounded;
}
function sampleOf(row){
 if(!row||row.avg==null||row.avg.sampleInterval==null)return null;
 const n=row.avg.sampleInterval;
 if(typeof n!=='number'||!Number.isFinite(n)||n<1)throw Error('INVALID_RESPONSE');
 return n;
}
function metric(rows){
 if(!Array.isArray(rows)||rows.length>1)throw Error('INVALID_RESPONSE');
 if(!rows.length)return {status:'OBSERVED',visits:0,pageViews:0,sampleInterval:null,empty:true};
 const r=rows[0];
 return {status:'OBSERVED',visits:asCount(r.sum?.visits),pageViews:asCount(r.count),sampleInterval:sampleOf(r),empty:false};
}
export function normalizePath(value){
 if(typeof value!=='string')throw Error('INVALID_RESPONSE');
 let p=value.split(/[?#]/)[0];
 try{p=decodeURIComponent(p);}catch{/* 깨진 퍼센트 인코딩은 그대로 둔다 */}
 if(!p.startsWith('/'))p='/'+p;
 p=p.replace(/\/{2,}/g,'/');
 if(p.length>1&&p.endsWith('/'))p=p.slice(0,-1);
 return p.slice(0,250)||'/';
}
export function normalizeReferrer(value){
 if(typeof value!=='string')throw Error('INVALID_RESPONSE');
 if(value==='')return '직접 방문 / 출처 없음';
 const host=value.toLowerCase().replace(/\.$/,'').replace(/^www\./,'');
 if(!/^[a-z0-9.-]+$/i.test(host))return '기타 출처';
 if(HOSTS.some(h=>h.toLowerCase().replace(/^www\./,'')===host))return '도구박스 내부';
 return host.slice(0,200);
}
function mergeRows(rows,field,kind){
 if(!Array.isArray(rows)||rows.length>40)throw Error('INVALID_RESPONSE');
 const map=new Map();
 for(const r of rows){
  const m=metric([r]);
  const label=kind==='path'?normalizePath(r.dimensions?.[field]):kind==='referrer'?normalizeReferrer(r.dimensions?.[field]):(typeof r.dimensions?.[field]==='string'?r.dimensions[field].slice(0,100)||'알 수 없음':(()=>{throw Error('INVALID_RESPONSE');})());
  const prev=map.get(label);
  if(!prev)map.set(label,{label,status:'OBSERVED',visits:m.visits,pageViews:m.pageViews,sampleInterval:m.sampleInterval});
  else{prev.visits+=m.visits;prev.pageViews+=m.pageViews;if(typeof m.sampleInterval==='number')prev.sampleInterval=Math.max(prev.sampleInterval||1,m.sampleInterval);}
 }
 return [...map.values()];
}
function top(rows,limit,key){
 return [...rows].sort((a,b)=>(b[key]-a[key])||(b.visits-a.visits)||a.label.localeCompare(b.label,'ko')).slice(0,limit);
}
export function baseResult(now){
 const ranges=windows(now);
 return {site:'도구박스 / 무료도구.kr',canonicalHost:'dogubox.kr',hosts:HOSTS,source:'Cloudflare Web Analytics / RUM',dataset:'rumPageloadEventsAdaptiveGroups',timezone:'Asia/Seoul',excludeBots:true,cacheSeconds:600,queriedAt:new Date(now).toISOString(),ranges,summary:{},daily:[],pages:[],referrers:[],countries:[],devices:[],uniqueVisitors:{status:'UNMEASURED',value:null},revenue:{status:'UNMEASURED',value:null},notes:[HISTORY_TEXT,'오늘은 한국시간 00시부터, 어제·7일·30일은 오늘을 포함한 한국시간 달력 날짜입니다.','일별 방문은 그 날 안에서 한 번만 셉니다. 시간 단위 방문을 더하지 않습니다.','자정을 넘긴 방문은 날짜마다 한 번씩 세므로, 일별 방문의 합이 7일·30일 방문보다 클 수 있습니다.','페이지뷰는 더할 수 있습니다. 표본 간격이 1보다 크면 추정값이라 합이 조금 다를 수 있습니다.','집계에서 제외한 브라우저와 ANALYTICS_EXCLUDE_IPS의 방문은 포함되지 않습니다.','상위 항목은 주소·출처를 정리한 뒤 상위 10개이며 전체 합계와 다를 수 있습니다.']};
}
function samplingInfo(intervals){
 const nums=intervals.filter(n=>typeof n==='number'&&n>=1);
 if(!nums.length)return {occurred:false,maxInterval:null,text:'표본 간격을 응답에서 찾지 못했습니다. 숫자에 간격을 다시 곱하지는 않았습니다. Cloudflare가 이미 추정한 값을 그대로 씁니다.'};
 const max=Math.max(...nums);
 if(max<=1)return {occurred:false,maxInterval:1,text:'표본 추정 없이 센 숫자입니다.'};
 return {occurred:true,maxInterval:max,text:`표본 추정이 있습니다. 가장 큰 간격은 ${fmt(max)}입니다. 이 숫자는 이미 추정된 값이라 다시 곱하지 않았습니다. ${fmt(max)} 단위로 반올림되어 있을 수 있습니다.`};
}
export function withinSample(dailySum,total,sampled,step){
 if(!sampled)return dailySum===total;
 const diff=Math.abs(dailySum-total);
 if(diff<=Math.max(1,step))return true;
 const base=Math.max(total,dailySum,1);
 return diff/base<=0.1;
}
function sumKey(rows,key){return rows.reduce((s,d)=>s+(typeof d[key]==='number'?d[key]:0),0);}
function compareBlock(title,rows,range,sampled,step){
 const pageViews={dailySum:sumKey(rows,'pageViews'),total:range.pageViews};
 const visits={dailySum:sumKey(rows,'visits'),total:range.visits};
 pageViews.ok=withinSample(pageViews.dailySum,pageViews.total,sampled,step);
 visits.under=!sampled?visits.dailySum<visits.total:visits.dailySum+Math.max(step,Math.round(visits.total*0.1))<visits.total;
 const ok=pageViews.ok&&!visits.under;
 const mark=ok?'✅':'⚠️';
 const pv=pageViews.ok?`페이지뷰 일별 합 ${fmt(pageViews.dailySum)}, ${title} ${fmt(pageViews.total)}. 같습니다.`:`페이지뷰가 맞지 않습니다. 일별 합 ${fmt(pageViews.dailySum)}, ${title} ${fmt(pageViews.total)}.`;
 const vv=visits.dailySum===visits.total?`방문 ${fmt(visits.total)}. 같습니다.`
  :visits.under?`방문이 맞지 않습니다. 일별 합 ${fmt(visits.dailySum)}, ${title} ${fmt(visits.total)}. 일별 합이 더 작습니다.`
  :`방문 일별 합 ${fmt(visits.dailySum)}, ${title} ${fmt(visits.total)}. 자정을 넘긴 방문은 날짜마다 한 번 세므로 일별 합이 더 클 수 있습니다.`;
 return {ok,pageViews,visits,text:`${mark} ${title}: ${pv} ${vv}`};
}
export function buildSelfCheck(result,{graphqlErrors=[],failed=false,issues=[]}={}){
 const ranges=result.ranges||windows(result.queriedAt);
 const start=kstStamp(ranges.month.start),end=kstStamp(ranges.month.end);
 const sourceText=`데이터: Cloudflare 웹 분석(Web Analytics). 봇은 빼 둡니다. 호스트는 dogubox.kr, www.dogubox.kr, 무료도구.kr, www.무료도구.kr 입니다. 기간은 한국시간 ${start}부터 ${end}까지입니다.`;
 const queriedAtKst=kstStamp(result.queriedAt);
 if(failed){
  return {ok:false,sourceText,queriedAtKst,sampling:{occurred:false,maxInterval:null,text:'조회가 실패해 표본 여부를 알 수 없습니다.'},week:{ok:false,text:'⚠️ 최근 7일: 숫자를 가져오지 못해 일별 합을 검사하지 않았습니다. 0으로 채우지 않았습니다.'},month:{ok:false,text:'⚠️ 최근 30일: 숫자를 가져오지 못해 일별 합을 검사하지 않았습니다.'},todayMatch:false,graphqlErrors,issues,historyText:HISTORY_TEXT,zeroNote:''};
 }
 const intervals=[];
 for(const key of ['week','month'])if(typeof result.summary[key]?.sampleInterval==='number')intervals.push(result.summary[key].sampleInterval);
 for(const d of result.daily)if(typeof d.sampleInterval==='number')intervals.push(d.sampleInterval);
 const sampling=samplingInfo(intervals);
 const step=sampling.maxInterval||1;
 const week=compareBlock('최근 7일',result.daily.slice(-7),result.summary.week,sampling.occurred,step);
 const month=compareBlock('최근 30일',result.daily,result.summary.month,sampling.occurred,step);
 const today=result.daily[29],card=result.summary.today;
 const todayMatch=!!today&&today.visits===card?.visits&&today.pageViews===card?.pageViews;
 const allZero=result.daily.every(d=>d.visits===0&&d.pageViews===0)&&result.summary.month.pageViews===0&&result.summary.month.visits===0;
 const zeroNote=allZero?'모든 숫자가 0입니다. 그 기간에 방문이 없었거나, 사이트 태그·도메인·수집 시작을 확인해야 합니다. 조회 실패로 0을 넣은 것은 아닙니다.':'';
 return {ok:week.ok&&month.ok&&todayMatch&&!graphqlErrors.length,sourceText,queriedAtKst,sampling,week,month,todayMatch,graphqlErrors,issues,historyText:HISTORY_TEXT,zeroNote};
}
export function normalize(payload,now){
 const result=baseResult(now),accounts=payload?.data?.viewer?.accounts;
 if(payload?.errors?.length||!Array.isArray(accounts)||accounts.length!==1||!accounts[0])throw Error('INVALID_RESPONSE');
 const a=accounts[0];
 result.daily=result.ranges.days.map((day,i)=>{
  const m=metric(a['day_'+i]);
  return {date:day.date,status:'OBSERVED',visits:m.visits,pageViews:m.pageViews,sampleInterval:m.sampleInterval};
 });
 const week=metric(a.week),month=metric(a.month),last=result.daily[29],prev=result.daily[28];
 result.summary.today={status:'OBSERVED',visits:last.visits,pageViews:last.pageViews,sampleInterval:last.sampleInterval,...result.ranges.today};
 result.summary.yesterday={status:'OBSERVED',visits:prev.visits,pageViews:prev.pageViews,sampleInterval:prev.sampleInterval,...result.ranges.yesterday};
 result.summary.week={...week,...result.ranges.week};
 result.summary.month={...month,...result.ranges.month};
 const issues=[];
 const take=(key,rows,kind,sortKey)=>{
  try{result[key]=top(mergeRows(rows,kind==='path'?'requestPath':kind==='referrer'?'refererHost':kind==='country'?'countryName':'deviceType',kind),10,sortKey);}
  catch{result[key]=[];issues.push(key==='pages'?'상위 페이지를 확인하지 못해 표를 비웠습니다.':key==='referrers'?'유입 경로를 확인하지 못해 표를 비웠습니다.':'국가·기기 표를 확인하지 못했습니다.');}
 };
 take('pages',a.pages,'path','pageViews');
 take('referrers',a.referrers,'referrer','visits');
 take('countries',a.countries,'country','pageViews');
 take('devices',a.devices,'device','pageViews');
 result.toolViews={};
 for(const key of ['today','week','month']){
  try{result.toolViews[key]=toolMetrics(a['tools_'+key]);}
  catch{result.toolViews[key]={status:'UNMEASURED',value:null,reason:'도구 조회 응답을 확인하지 못했습니다.',tools:{}};}
 }
 result.issues=issues;
 result.selfCheck=buildSelfCheck(result,{issues});
 result.status='OBSERVED';
 result.message=messages.OBSERVED;
 if(result.selfCheck.zeroNote)result.notes=[result.selfCheck.zeroNote,...result.notes];
 return result;
}
function unavailable(code,now,detail,graphqlErrors=[]){
 const r={...baseResult(now),status:code,message:messages[code]||messages.PROVIDER_ERROR,issues:[]};
 if(detail)r.detail=String(detail).slice(0,240);
 r.selfCheck=buildSelfCheck(r,{graphqlErrors:graphqlErrors.length?graphqlErrors:(detail?[String(detail).slice(0,240)]:[]),failed:true});
 return r;
}
export function createAnalyticsReader({fetchImpl=fetch,now=()=>new Date(),store=cache}={}){
 return async function read(env){
  const instant=now(),token=env.CF_ANALYTICS_TOKEN,account=env.CF_ANALYTICS_ACCOUNT_ID||ACCOUNT,siteTag=env.DOGUBOX_ANALYTICS_SITE_TAG||'eab2f0e77f0448cf94927f014f37886f';
  if(!token)return unavailable('NOT_CONFIGURED',instant,'통계 토큰이 없습니다.');
  if(typeof token!=='string'||/\s/.test(token)||!/^\w[\w-]+$/.test(token)||!/^[a-f0-9]{32}$/i.test(account)||siteTag&&!/^[a-z0-9-]{1,80}$/i.test(siteTag))return unavailable('INVALID_CONFIG',instant);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const bucket=Math.floor(instant.getTime()/CACHE_MS);
  const key=STATS_VERSION+':'+account+':'+siteTag+':'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')+':'+windows(instant).today.start+':'+bucket+':'+String(env.DOGUBOX_EVENTS_READ_ENABLED)+':'+String(env.DOGUBOX_EVENTS_STARTED_AT);
  const cached=store.get(key);if(cached&&cached.expires>instant.getTime())return structuredClone(await cached.promise);
  if(store.size>=8)store.delete(store.keys().next().value);
  const scrub=v=>String(v??'').split(token).join('***').replace(/[\r\n]+/g,' ').slice(0,200);
  const promise=(async()=>{
   try{
    const response=await fetchImpl(ENDPOINT,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({query:buildQuery(account,windows(instant),siteTag)}),redirect:'manual',signal:AbortSignal.timeout(15000)});
    if([401,403].includes(response.status))return unavailable('AUTH_REQUIRED',instant,'HTTP '+response.status,['HTTP '+response.status+' 토큰이 만료되었거나 권한이 없습니다.']);
    if(response.status===429)return unavailable('RATE_LIMITED',instant,'HTTP 429',['HTTP 429 조회 제한']);
    if(!response.ok)return unavailable('PROVIDER_ERROR',instant,'HTTP '+response.status,['HTTP '+response.status]);
    const text=await response.text();if(text.length>1500000)return unavailable('INVALID_RESPONSE',instant,'응답이 너무 깁니다.');
    let data;try{data=JSON.parse(text)}catch{return unavailable('INVALID_RESPONSE',instant,'JSON이 아닙니다.');}
    if(data.errors?.length){const auth=data.errors.some(e=>/auth|permission|not allowed|access denied|expired/i.test(String(e.message||'')));const msgs=data.errors.slice(0,5).map(e=>scrub(e?.message)||'GraphQL 오류');return unavailable(auth?'AUTH_REQUIRED':'PROVIDER_ERROR',instant,'GraphQL: '+msgs[0],msgs);}
    try{
     const rum=normalize(data,instant);
     try{return await attachFunnel(rum,env,{fetchImpl});}
     catch(e){rum.issues=[...(rum.issues||[]),'도구 단계 집계를 확인하지 못했습니다.'];rum.selfCheck=buildSelfCheck(rum,{issues:rum.issues});rum.selfCheck.funnelDetail=scrub(e?.message);return rum;}
    }catch(e){return unavailable('INVALID_RESPONSE',instant,'normalize: '+scrub(e?.message));}
   }catch(e){return unavailable('PROVIDER_ERROR',instant,'fetch: '+scrub(e?.name)+' '+scrub(e?.message));}
  })();
  store.set(key,{expires:instant.getTime()+CACHE_MS,promise});const out=await promise;
  if(!['OBSERVED','PARTIAL','NO_DATA'].includes(out.status)&&store.get(key)?.promise===promise)store.delete(key);
  return structuredClone(out);
 };
}
const read=createAnalyticsReader();
export async function handleDoguboxAnalytics(request,env){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(request.method!=='GET')return Response.json({error:'METHOD_NOT_ALLOWED'},{status:405,headers:{...headers,Allow:'GET'}});
 return Response.json(await read(env),{headers});
}
