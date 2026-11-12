// 운영자·QA 방문이 Cloudflare Web Analytics에 들어가지 않게 한다.
// 자동 수집 스크립트는 Worker 응답이 엣지를 지난 뒤에 HTML에 붙는다.
// HTMLRewriter로는 그 뒤에 붙은 스크립트를 지울 수 없다.
// 공식 문서: Cache-Control에 no-transform이 있으면 엣지가 본문을 고치지 않아 비콘을 넣지 않는다.
// 일반 방문자 응답에는 이 헤더와 CSP를 더하지 않는다.
export const OPT_OUT_COOKIE='dg_noanalytics';
export const OPT_OUT_MAX_AGE=34560000;
export const ANALYTICS_GUARD='<script data-dg-noanalytics>(function(){var re=/cloudflareinsights\\.com/i,rum=/\\/cdn-cgi\\/rum/i;function src(n){return (n&&(n.src||(n.getAttribute&&n.getAttribute("src"))))||"";}function bad(n){return !!(n&&n.tagName==="SCRIPT"&&n.getAttribute("data-dg-noanalytics")===null&&(re.test(src(n))||(n.hasAttribute&&n.hasAttribute("data-cf-beacon"))));}function sweep(){var list=document.getElementsByTagName("script");for(var i=list.length-1;i>=0;i--)if(bad(list[i])&&list[i].parentNode)list[i].parentNode.removeChild(list[i]);}try{new MutationObserver(function(){sweep();}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}document.addEventListener("DOMContentLoaded",sweep,true);function blocked(u){u=String(u||"");return re.test(u)||rum.test(u);}var sb=navigator.sendBeacon;if(sb)navigator.sendBeacon=function(u,d){if(blocked(u))return true;return sb.apply(navigator,arguments);};var of=window.fetch;if(of)window.fetch=function(input,init){var u=typeof input==="string"?input:(input&&input.url)||"";if(blocked(u))return Promise.resolve(new Response(null,{status:204}));return of.apply(this,arguments);};var xo=XMLHttpRequest.prototype.open,xs=XMLHttpRequest.prototype.send;XMLHttpRequest.prototype.open=function(m,u){this.__dgBlock=blocked(u);return xo.apply(this,arguments);};XMLHttpRequest.prototype.send=function(b){if(this.__dgBlock)return;return xs.apply(this,arguments);};})();</script>';

export function readCookie(header,name){
 if(!header)return '';
 for(const part of String(header).split(';')){
  const i=part.indexOf('=');
  if(i<0)continue;
  if(part.slice(0,i).trim()===name)return part.slice(i+1).trim();
 }
 return '';
}
export function ipExcluded(ip,list){
 if(typeof ip!=='string'||typeof list!=='string')return false;
 const want=ip.trim();
 if(!want||want.length>64)return false;
 return list.split(',').slice(0,32).some(s=>s.trim()===want);
}
export function safeClientIp(ip){
 if(typeof ip!=='string')return '';
 const v=ip.trim();
 if(!v||v.length>64||!/^[0-9a-fA-F:.]+$/.test(v))return '';
 return v;
}
export function optOutCookie(on){
 if(on)return OPT_OUT_COOKIE+'=1; Path=/; Max-Age='+OPT_OUT_MAX_AGE+'; Secure; HttpOnly; SameSite=Lax';
 return OPT_OUT_COOKIE+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax';
}
export function decideAnalyticsOptOut({cookieHeader,search,ip,excludeIps}={}){
 const param=search&&typeof search.get==='function'?search.get('noanalytics'):null;
 const byParam=param==='1';
 const byCookie=readCookie(cookieHeader,OPT_OUT_COOKIE)==='1';
 const byIp=ipExcluded(ip,excludeIps);
 return {suppress:byParam||byCookie||byIp,setCookie:byParam?optOutCookie(true):null,byCookie,byIp,byParam};
}
export function optOutButtonLabel(cookieHeader){
 return readCookie(cookieHeader,OPT_OUT_COOKIE)==='1'?'다시 포함':'이 브라우저 방문 집계에서 제외';
}
export function optOutStatusText(cookieHeader,ip,excludeIps){
 const cookie=readCookie(cookieHeader,OPT_OUT_COOKIE)==='1';
 const parts=[cookie?'이 브라우저는 방문 집계에서 제외되어 있습니다.':'이 브라우저는 방문 집계에 포함됩니다.'];
 if(ipExcluded(ip,excludeIps))parts.push('이 접속 주소는 환경 변수로 집계에서 제외되어 있습니다.');
 return parts.join(' ');
}
export function stripAnalyticsBeacon(html){
 return String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,tag=>{
  if(/data-dg-noanalytics/i.test(tag))return tag;
  if(/cloudflareinsights\.com/i.test(tag)||/data-cf-beacon/i.test(tag))return '';
  return tag;
 });
}
export function protectHtml(html){
 const stripped=stripAnalyticsBeacon(html);
 if(stripped.includes('data-dg-noanalytics'))return stripped;
 if(/<head\b[^>]*>/i.test(stripped))return stripped.replace(/<head\b[^>]*>/i,m=>m+ANALYTICS_GUARD);
 return ANALYTICS_GUARD+stripped;
}
export async function applyAnalyticsOptOut(request,env,res){
 const url=new URL(request.url);
 const decision=decideAnalyticsOptOut({cookieHeader:request.headers.get('cookie'),search:url.searchParams,ip:request.headers.get('cf-connecting-ip'),excludeIps:env&&env.ANALYTICS_EXCLUDE_IPS});
 const headers=new Headers(res.headers);
 if(decision.setCookie){
  headers.append('set-cookie',decision.setCookie);
  headers.set('clear-site-data','"cache"');
 }
 const type=headers.get('content-type')||'';
 if(!decision.suppress||!/^text\/html\b/i.test(type))return new Response(res.body,{status:res.status,statusText:res.statusText,headers});
 headers.set('cache-control','private, no-store, no-transform');
 headers.set('x-dogubox-analytics','off');
 const html=await res.text();
 return new Response(protectHtml(html),{status:res.status,statusText:res.statusText,headers});
}
