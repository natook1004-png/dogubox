// Read-only Cloudflare RUM adapter. Never expose credentials or raw provider errors.
import {TOOLS,toolMetrics,attachFunnel} from './dogubox-funnel.js';
const ENDPOINT='https://api.cloudflare.com/client/v4/graphql';
const ACCOUNT='eea7d1053f4b9e486bf0502dbe8e7c03';
export const HOSTS=Object.freeze(['dogubox.kr','www.dogubox.kr','xn--2e0b83jnsenyc.kr','www.xn--2e0b83jnsenyc.kr']);
export const CACHE_MS=600000;
const DAY=86400000,OFFSET=9*3600000;
const cache=new Map();
const messages={NOT_CONFIGURED:'통계 전용 Secret CF_ANALYTICS_TOKEN이 아직 연결되지 않았습니다.',INVALID_CONFIG:'통계 계정 설정을 확인해주세요.',AUTH_REQUIRED:'Cloudflare 통계 읽기 권한을 확인해주세요.',RATE_LIMITED:'Cloudflare 조회 제한으로 측정할 수 없습니다.',PROVIDER_ERROR:'Cloudflare 통계를 조회하지 못했습니다.',INVALID_RESPONSE:'통계 응답 형식이 예상과 다릅니다.',NO_DATA:'수집된 기록이 없습니다. Web Analytics 활성화·수집 시작 시점·조회 범위를 확인해주세요.',PARTIAL:'일부 기간은 수집된 기록이 없어 미측정으로 표시합니다.',OBSERVED:'Cloudflare에서 조회한 통계입니다.'};
export function windows(now=new Date()){
 const end=new Date(now),t=end.getTime();if(!Number.isFinite(t))throw Error('INVALID_TIME');
 const midnight=Math.floor((t+OFFSET)/DAY)*DAY-OFFSET;
 return {today:{start:new Date(midnight).toISOString(),end:end.toISOString()},week:{start:new Date(midnight-6*DAY).toISOString(),end:end.toISOString()},month:{start:new Date(midnight-29*DAY).toISOString(),end:end.toISOString()}};
}
export function buildQuery(account,ranges,siteTag='eab2f0e77f0448cf94927f014f37886f'){
 const filter=r=>`{datetime_geq:${JSON.stringify(r.start)},datetime_lt:${JSON.stringify(r.end)},bot:0,requestHost_in:${JSON.stringify(HOSTS)}${siteTag?`,siteTag:${JSON.stringify(siteTag)}`:''}}`;
 const node=(alias,range,limit,fields,order='count_DESC')=>`${alias}:rumPageloadEventsAdaptiveGroups(limit:${limit},filter:${filter(range)},orderBy:[${order}]){count sum{visits} ${fields}}`;
 return `{viewer{accounts(filter:{accountTag:${JSON.stringify(account)}}){${[
  node('today',ranges.today,1,''),node('week',ranges.week,1,''),node('month',ranges.month,1,''),
  node('hourly',ranges.month,1000,'dimensions{datetimeHour}','datetimeHour_ASC'),
  node('pages',ranges.month,10,'dimensions{requestPath}'),
  node('referrers',ranges.month,10,'dimensions{refererHost}','sum_visits_DESC'),
  node('countries',ranges.month,10,'dimensions{countryName}'),
  node('devices',ranges.month,10,'dimensions{deviceType}'),
  ...['today','week','month'].map(key=>`tools_${key}:rumPageloadEventsAdaptiveGroups(limit:100,filter:${filter(ranges[key]).slice(0,-1)},requestPath_in:${JSON.stringify(TOOLS.flatMap(s=>['/'+s,'/'+s+'/']))}},orderBy:[count_DESC]){count dimensions{requestPath}}`)
 ].join('\n')}}}}`;
}
const numeric=x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
function metric(rows){
 if(!Array.isArray(rows)||rows.length>1)throw Error('INVALID_RESPONSE');
 if(!rows.length)return {status:'UNMEASURED',visits:null,pageViews:null};
 const r=rows[0];if(!numeric(r.count)||!numeric(r.sum?.visits))throw Error('INVALID_RESPONSE');
 return {status:'OBSERVED',visits:r.sum.visits,pageViews:r.count};
}
function label(value,type){
 if(typeof value!=='string')throw Error('INVALID_RESPONSE');
 if(type==='path')return value.split(/[?#]/)[0].slice(0,250)||'/';
 if(type==='referrer')return value===''?'직접 방문 / 출처 없음':/^[a-z0-9.-]+$/i.test(value)?value.slice(0,200):'기타 출처';
 return value.slice(0,100)||'알 수 없음';
}
function breakdown(rows,field,type){
 if(!Array.isArray(rows)||rows.length>10)throw Error('INVALID_RESPONSE');
 return rows.map(r=>({...metric([r]),label:label(r.dimensions?.[field],type)}));
}
export function baseResult(now){
 return {site:'도구박스 / 무료도구.kr',canonicalHost:'dogubox.kr',hosts:HOSTS,source:'Cloudflare Web Analytics / RUM',dataset:'rumPageloadEventsAdaptiveGroups',timezone:'Asia/Seoul',excludeBots:true,cacheSeconds:600,queriedAt:new Date(now).toISOString(),ranges:windows(now),summary:{},daily:[],pages:[],referrers:[],countries:[],devices:[],uniqueVisitors:{status:'UNMEASURED',value:null},revenue:{status:'UNMEASURED',value:null},notes:['방문은 Visits이며 중복 제거한 고유 방문자 수가 아닙니다.','오늘은 한국시간 00시부터, 7일·30일은 오늘을 포함한 달력 날짜 기준입니다.','최근 데이터는 집계 지연·표본 추정·추적 차단의 영향을 받을 수 있습니다.','상위 항목은 각각 상위 10개이며 전체 합계와 일치하지 않을 수 있습니다.']};
}
export function normalize(payload,now){
 const result=baseResult(now),accounts=payload?.data?.viewer?.accounts;
 if(payload?.errors?.length||!Array.isArray(accounts)||accounts.length!==1)throw Error('INVALID_RESPONSE');
 const a=accounts[0];result.toolViews={};for(const key of ['today','week','month']){result.summary[key]={...metric(a[key]),...result.ranges[key]};result.toolViews[key]=toolMetrics(a['tools_'+key]);}
 if(!Array.isArray(a.hourly)||a.hourly.length>=1000)throw Error('INVALID_RESPONSE');
 const daily=new Map();
 for(let i=0;i<30;i++){const date=new Date(Date.parse(result.ranges.month.start)+i*DAY+OFFSET).toISOString().slice(0,10);daily.set(date,{date,status:'UNMEASURED',visits:null,pageViews:null});}
 const seen=new Set();
 for(const r of a.hourly){
  const time=Date.parse(r.dimensions?.datetimeHour),key=new Date(time+OFFSET).toISOString().slice(0,10);
  if(!Number.isFinite(time)||time<Date.parse(result.ranges.month.start)||time>=Date.parse(result.ranges.month.end)||seen.has(time)||!daily.has(key))throw Error('INVALID_RESPONSE');
  seen.add(time);const m=metric([r]),d=daily.get(key);d.status='OBSERVED';d.visits=(d.visits??0)+m.visits;d.pageViews=(d.pageViews??0)+m.pageViews;
 }
 result.daily=[...daily.values()];result.pages=breakdown(a.pages,'requestPath','path');result.referrers=breakdown(a.referrers,'refererHost','referrer');result.countries=breakdown(a.countries,'countryName');result.devices=breakdown(a.devices,'deviceType');
 const observed=Object.values(result.summary).filter(x=>x.status==='OBSERVED').length;
 result.status=observed===3?'OBSERVED':observed?'PARTIAL':'NO_DATA';result.message=messages[result.status];
 return result;
}
function unavailable(code,now,detail){const r={...baseResult(now),status:code,message:messages[code]||messages.PROVIDER_ERROR};if(detail)r.detail=String(detail).slice(0,240);return r;}
export function createAnalyticsReader({fetchImpl=fetch,now=()=>new Date(),store=cache}={}){
 return async function read(env){
  const instant=now(),token=env.CF_ANALYTICS_TOKEN,account=env.CF_ANALYTICS_ACCOUNT_ID||ACCOUNT,siteTag=env.DOGUBOX_ANALYTICS_SITE_TAG||'eab2f0e77f0448cf94927f014f37886f';
  if(!token)return unavailable('NOT_CONFIGURED',instant);
  if(typeof token!=='string'||/\s/.test(token)||!/^\w[\w-]+$/.test(token)||!/^[a-f0-9]{32}$/i.test(account)||siteTag&&!/^[a-z0-9-]{1,80}$/i.test(siteTag))return unavailable('INVALID_CONFIG',instant);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const key=account+':'+siteTag+':'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')+':'+windows(instant).today.start+':'+String(env.DOGUBOX_EVENTS_READ_ENABLED)+':'+String(env.DOGUBOX_EVENTS_STARTED_AT);
  const cached=store.get(key);if(cached&&cached.expires>instant.getTime())return structuredClone(await cached.promise);
  if(store.size>=8)store.delete(store.keys().next().value);
  const scrub=v=>String(v??'').split(token).join('***').replace(/[\r\n]+/g,' ').slice(0,200);
  const promise=(async()=>{
   try{
    const response=await fetchImpl(ENDPOINT,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({query:buildQuery(account,windows(instant),siteTag)}),redirect:'manual',signal:AbortSignal.timeout(15000)});
    if([401,403].includes(response.status))return unavailable('AUTH_REQUIRED',instant,'HTTP '+response.status);
    if(response.status===429)return unavailable('RATE_LIMITED',instant);
    if(!response.ok)return unavailable('PROVIDER_ERROR',instant,'HTTP '+response.status);
    const text=await response.text();if(text.length>1000000)return unavailable('INVALID_RESPONSE',instant);
    let data;try{data=JSON.parse(text)}catch{return unavailable('INVALID_RESPONSE',instant);}
    if(data.errors?.length){const auth=data.errors.some(e=>/auth|permission|not allowed|access denied/i.test(String(e.message||'')));return unavailable(auth?'AUTH_REQUIRED':'PROVIDER_ERROR',instant,'GraphQL: '+scrub(data.errors[0]?.message));}
    try{return await attachFunnel(normalize(data,instant),env,{fetchImpl})}catch(e){return unavailable('INVALID_RESPONSE',instant,'normalize: '+scrub(e?.message));}
   }catch(e){return unavailable('PROVIDER_ERROR',instant,'fetch: '+scrub(e?.name)+' '+scrub(e?.message));}
  })();
  store.set(key,{expires:instant.getTime()+CACHE_MS,promise});const out=await promise;
  // 실패 결과는 캐시하지 않는다(설정을 고친 뒤 10분 기다리지 않도록).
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
