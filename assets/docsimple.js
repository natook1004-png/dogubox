/* 도구박스 문서형 서식 엔진: 사직서·차용증·위임장·재직·경력증명서·휴가신청서·경위서 + 빈 양식(견적서·거래명세서·발주서·품의서·지출결의서·회의록·영수증). PDF·한글(HWPX)·워드·엑셀. 브라우저 전용, 입력 내용은 서버로 보내지 않음 */
(function(){
  var root=document.getElementById('yh-df'); if(!root) return;
  var CDN={lib:'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',zip:'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'};
  var loading={};
  function load(k){ if(!loading[k]) loading[k]=new Promise(function(res,rej){var s=document.createElement('script'); s.src=CDN[k]; s.async=true; s.onload=res; s.onerror=function(){loading[k]=null; rej(new Error('LOAD_'+k));}; document.head.appendChild(s);}); return loading[k]; }

  // ---------- 날짜·금액 ----------
  function today(){var d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10);}
  function addDays(s,n){var d=new Date(s+'T00:00:00'); d.setDate(d.getDate()+n); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dKo(s){ if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s||''; var a=s.split('-'); return (+a[0])+'년 '+(+a[1])+'월 '+(+a[2])+'일'; }
  function period(a,b){ if(!a) return ''; var s=new Date(a+'T00:00:00'), e=b?new Date(b+'T00:00:00'):new Date(); if(isNaN(s)||isNaN(e)||e<s) return '';
    var m=(e.getFullYear()-s.getFullYear())*12+(e.getMonth()-s.getMonth()); if(e.getDate()<s.getDate()) m--; if(m<0) m=0; var y=Math.floor(m/12); m=m%12; return (y?y+'년 ':'')+m+'개월'; }
  function weekdays(a,b){ if(!a||!b) return 0; var s=new Date(a+'T00:00:00'), e=new Date(b+'T00:00:00'), n=0; if(isNaN(s)||isNaN(e)||e<s) return 0; for(var d=s;d<=e;d.setDate(d.getDate()+1)){var w=d.getDay(); if(w&&w<6) n++;} return n; }
  function num(v){v=String(v==null?'':v).replace(/[^\d.]/g,''); var n=parseFloat(v); return isFinite(n)?n:0;}
  function won(n){return Math.round(n).toLocaleString('ko-KR');}
  function hangul(n){ n=Math.floor(Math.abs(n)); if(!n) return '영'; var d='영일이삼사오육칠팔구', u=['','십','백','천'], b=['','만','억','조','경'], s='', g=0;
    while(n>0){ var part=n%10000; n=Math.floor(n/10000); if(part){ var t=''; for(var i=0;i<4;i++){var x=Math.floor(part/Math.pow(10,i))%10; if(x) t=d[x]+u[i]+t;} s=t+b[g]+s; } g++; } return s; }
  function brnFmt(v){var d=String(v||'').replace(/\D/g,'').slice(0,10); return d.length>5?d.slice(0,3)+'-'+d.slice(3,5)+'-'+d.slice(5):d.length>3?d.slice(0,3)+'-'+d.slice(3):d;}
  function L(a){return a.filter(function(x){return x;});}

  // ---------- 서식 정의 ----------
  var CO=[{k:'co_name',l:'회사명(상호)',req:1},{k:'co_ceo',l:'대표자',h:1},{k:'co_no',l:'사업자등록번호',h:1,ph:'000-00-00000',brn:1},{k:'co_addr',l:'회사 주소'},{k:'co_tel',l:'전화',h:1}];
  var FORMS={
    resignation:{nm:'사직서',t:'사   직   서',seal:'person',
      sec:[{h:'1. 소속과 본인',f:[{k:'co',l:'회사명',ph:'예: 주식회사 도구박스'},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'name',l:'성명',h:1,req:1},{k:'birth',l:'생년월일',type:'date',h:1},{k:'join',l:'입사일',type:'date',h:1},{k:'leave',l:'퇴사 희망일',type:'date',h:1,def:function(){return addDays(today(),30);}}]},
           {h:'2. 사직 사유',f:[{k:'reason',l:'사유',type:'select',opt:['개인 사정','이직','학업','건강 문제','가족 돌봄','계약 기간 만료','기타']},{k:'reason2',l:'사유 설명',type:'textarea',ph:'적지 않아도 됩니다. 예: 가족 돌봄을 위해 업무를 계속하기 어려움'},{k:'handover',l:'인수인계 약속 문구 넣기',type:'check',def:true},{k:'date',l:'작성일',type:'date',h:1,def:today},{k:'ceo',l:'대표자 이름',h:1,ph:'비우면 "대표이사 귀하"'}]}],
      blocks:function(v){ return L([{t:'title'},
        {t:'kv',rows:[['소속',v.dept,'직위',v.pos],['성명',v.name,'생년월일',dKo(v.birth)],['입사일',dKo(v.join),'퇴사 희망일',dKo(v.leave)]]},
        {t:'box',h:'사직 사유',s:v.reason+(v.reason2?'\n'+v.reason2:''),min:4},
        {t:'gap',h:30},
        {t:'p',s:'본인은 위와 같은 사유로 '+(dKo(v.leave)||'○○○○년 ○월 ○일')+'부로 사직하고자 하오니 허락하여 주시기 바랍니다.'},
        v.handover?{t:'p',s:'퇴사일까지 맡은 업무와 자료, 회사 비품을 모두 인계하겠습니다.'}:null,
        {t:'gap',h:60},{t:'date',s:dKo(v.date)},{t:'gap',h:40},
        {t:'sign',rows:[['신청인',v.name]],seal:0},{t:'gap',h:70},
        {t:'to',s:(v.co?v.co+' ':'')+'대표이사'+(v.ceo?' '+v.ceo:'')+' 귀하'}]); }},
    'loan':{nm:'차용증',t:'차   용   증',seal:'person',sealLabel:'채무자 도장',
      sec:[{h:'1. 빌려준 사람 (채권자)',f:[{k:'cr_name',l:'성명',e:'채권자 성명',h:1,req:1},{k:'cr_birth',l:'생년월일',type:'date',h:1},{k:'cr_addr',l:'주소'},{k:'cr_tel',l:'연락처',h:1}]},
           {h:'2. 빌린 사람 (채무자)',f:[{k:'db_name',l:'성명',e:'채무자 성명',h:1,req:1},{k:'db_birth',l:'생년월일',type:'date',h:1},{k:'db_addr',l:'주소'},{k:'db_tel',l:'연락처',h:1}]},
           {h:'3. 빌린 돈과 갚는 조건',f:[{k:'amount',l:'빌린 금액(원)',type:'money',h:1,req:1},{k:'lend',l:'빌린 날',type:'date',h:1,def:today},{k:'due',l:'갚을 날(변제기일)',type:'date',h:1},{k:'rate',l:'이자율(연 %)',type:'num',h:1,ph:'없으면 0'},{k:'payday',l:'이자 지급일(매월 며칠)',type:'num',h:1,ph:'예: 25'},{k:'acct',l:'갚을 계좌',h:1,ph:'예: ○○은행 000-000000 (예금주)'},{k:'special',l:'특약',type:'textarea',ph:'예: 매월 50만 원씩 나누어 갚는다'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
      warn:function(v){ return num(v.rate)>20?'이자제한법상 최고 이자율은 연 20%입니다. 넘는 부분은 무효입니다.':''; },
      blocks:function(v){ var a=num(v.amount), r=num(v.rate), n=1, it=[];
        it.push((n++)+'. 채무자는 '+(dKo(v.lend)||'○○○○년 ○월 ○일')+'에 채권자로부터 위 금액을 틀림없이 빌렸습니다.');
        it.push((n++)+'. 채무자는 '+(dKo(v.due)||'○○○○년 ○월 ○일')+'까지 위 금액을 채권자에게 갚습니다.');
        it.push((n++)+'. 이자: '+(r?'연 '+r+'%로 하며'+(num(v.payday)?' 매월 '+num(v.payday)+'일에':'')+' 지급합니다.':'없습니다.'));
        if(v.acct) it.push((n++)+'. 갚는 방법: 채권자 계좌('+v.acct+')로 보냅니다.');
        if(r) it.push((n++)+'. 갚을 날이 지나면 그다음 날부터 다 갚는 날까지 위 이자율에 따른 지연손해금을 함께 지급합니다.');
        if(v.special) it.push((n++)+'. 특약: '+v.special);
        return L([{t:'title'},{t:'amt',h:'빌린 금액',s:a?'금 '+hangul(a)+'원정 (₩'+won(a)+')':'금                              원정 (₩                    )'},{t:'gap',h:24},
        {t:'sub',s:'채권자 (빌려준 사람)'},{t:'kv',rows:[['성명',v.cr_name,'생년월일',dKo(v.cr_birth)],['주소',v.cr_addr],['연락처',v.cr_tel]]},{t:'gap',h:18},
        {t:'sub',s:'채무자 (빌린 사람)'},{t:'kv',rows:[['성명',v.db_name,'생년월일',dKo(v.db_birth)],['주소',v.db_addr],['연락처',v.db_tel]]},{t:'gap',h:24},
        {t:'list',items:it},{t:'gap',h:10},{t:'p',s:'위 내용을 확인하고 차용증 2부를 작성하여 채권자와 채무자가 1부씩 보관합니다.',size:25},
        {t:'gap',h:40},{t:'date',s:dKo(v.date)},{t:'gap',h:30},
        {t:'sign',rows:[['채권자',v.cr_name],['채무자',v.db_name]],seal:1}]); }},
    poa:{nm:'위임장',t:'위   임   장',seal:'person',
      sec:[{h:'1. 맡기는 사람 (위임인)',f:[{k:'p_name',l:'성명',e:'위임인 성명',h:1,req:1},{k:'p_birth',l:'생년월일',type:'date',h:1},{k:'p_addr',l:'주소'},{k:'p_tel',l:'연락처',h:1}]},
           {h:'2. 맡는 사람 (수임인·대리인)',f:[{k:'a_name',l:'성명',e:'대리인 성명',h:1,req:1},{k:'a_birth',l:'생년월일',type:'date',h:1},{k:'a_addr',l:'주소'},{k:'a_tel',l:'연락처',h:1},{k:'a_rel',l:'위임인과의 관계',h:1,ph:'예: 배우자, 직원'}]},
           {h:'3. 맡기는 일',f:[{k:'task',l:'위임 내용',type:'textarea',req:1,ph:'예: 2027년 1월 8일 ○○아파트 101동 1203호 입주 점검과 열쇠 수령'},{k:'org',l:'제출처',h:1,ph:'예: ○○아파트 관리사무소'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
      blocks:function(v){ return L([{t:'title'},
        {t:'sub',s:'위임인 (맡기는 사람)'},{t:'kv',rows:[['성명',v.p_name,'생년월일',dKo(v.p_birth)],['주소',v.p_addr],['연락처',v.p_tel]]},{t:'gap',h:20},
        {t:'sub',s:'수임인 (대리인)'},{t:'kv',rows:[['성명',v.a_name,'생년월일',dKo(v.a_birth)],['주소',v.a_addr],['연락처',v.a_tel,'관계',v.a_rel]]},{t:'gap',h:20},
        {t:'box',h:'위임 내용',s:v.task,min:5},{t:'gap',h:30},
        {t:'p',s:'본인은 위 사람을 대리인으로 정하고 위 위임 내용에 관한 일체의 권한을 위임합니다.'},
        {t:'gap',h:60},{t:'date',s:dKo(v.date)},{t:'gap',h:40},{t:'sign',rows:[['위임인',v.p_name]],seal:0},
        v.org?{t:'gap',h:70}:null, v.org?{t:'to',s:v.org+' 귀중'}:null]); }},
    employment:{nm:'재직증명서',t:'재 직 증 명 서',seal:'company',
      sec:[{h:'1. 직원',f:[{k:'name',l:'성명',h:1,req:1},{k:'birth',l:'생년월일',type:'date',h:1},{k:'addr',l:'주소'},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'join',l:'입사일',type:'date',h:1}]},
           {h:'2. 발급',f:[{k:'purpose',l:'용도',h:1,ph:'예: 금융기관 제출'},{k:'no',l:'발급번호',h:1,ph:'예: 2026-001'},{k:'date',l:'발급일',type:'date',h:1,def:today}]},
           {h:'3. 회사',co:1,f:CO}],
      blocks:function(v){ var p=period(v.join); return L([v.no?{t:'no',s:'제 '+v.no+' 호'}:null,{t:'title'},
        {t:'sub',s:'인적 사항'},{t:'kv',rows:[['성명',v.name,'생년월일',dKo(v.birth)],['주소',v.addr]]},{t:'gap',h:20},
        {t:'sub',s:'재직 사항'},{t:'kv',rows:[['소속',v.dept,'직위',v.pos],['재직 기간',(dKo(v.join)||'')+' ~ 현재'+(p?' ('+p+')':'')],['용도',v.purpose]]},
        {t:'gap',h:80},{t:'p',s:'위 사람은 위와 같이 당사에 재직하고 있음을 증명합니다.',align:'center',size:31},
        {t:'gap',h:70},{t:'date',s:dKo(v.date)},{t:'gap',h:50},
        {t:'sign',rows:[['회사명',v.co_name],['사업자등록번호',brnFmt(v.co_no)],['주소',v.co_addr],['전화',v.co_tel],['대표자',v.co_ceo]],seal:4,co:1}]); }},
    career:{nm:'경력증명서',t:'경 력 증 명 서',seal:'company',
      sec:[{h:'1. 직원',f:[{k:'name',l:'성명',h:1,req:1},{k:'birth',l:'생년월일',type:'date',h:1},{k:'addr',l:'주소'},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'join',l:'입사일',type:'date',h:1},{k:'leave',l:'퇴사일',type:'date',h:1},{k:'duty',l:'담당 업무',type:'textarea',ph:'예: 실내건축 현장 공정·자재 관리, 견적 작성'}]},
           {h:'2. 발급',f:[{k:'purpose',l:'용도',h:1,ph:'예: 입사 지원 제출'},{k:'no',l:'발급번호',h:1,ph:'예: 2026-002'},{k:'date',l:'발급일',type:'date',h:1,def:today}]},
           {h:'3. 회사',co:1,f:CO}],
      blocks:function(v){ var p=period(v.join,v.leave); return L([v.no?{t:'no',s:'제 '+v.no+' 호'}:null,{t:'title'},
        {t:'sub',s:'인적 사항'},{t:'kv',rows:[['성명',v.name,'생년월일',dKo(v.birth)],['주소',v.addr]]},{t:'gap',h:20},
        {t:'sub',s:'경력 사항'},{t:'kv',rows:[['소속',v.dept,'직위',v.pos],['근무 기간',(dKo(v.join)||'')+' ~ '+(dKo(v.leave)||'')+(p?' ('+p+')':'')],['용도',v.purpose]]},
        {t:'box',h:'담당 업무',s:v.duty,min:3},
        {t:'gap',h:60},{t:'p',s:'위 사람은 위와 같이 당사에 근무하였음을 증명합니다.',align:'center',size:31},
        {t:'gap',h:60},{t:'date',s:dKo(v.date)},{t:'gap',h:40},
        {t:'sign',rows:[['회사명',v.co_name],['사업자등록번호',brnFmt(v.co_no)],['주소',v.co_addr],['전화',v.co_tel],['대표자',v.co_ceo]],seal:4,co:1}]); }},
    leave:{nm:'휴가신청서',t:'휴 가 신 청 서',seal:'person',
      sec:[{h:'1. 신청인',f:[{k:'co',l:'회사명',h:1},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'name',l:'성명',h:1,req:1}]},
           {h:'2. 휴가 내용',f:[{k:'kind',l:'휴가 종류',type:'select',h:1,opt:['연차','반차(오전)','반차(오후)','병가','경조사 휴가','공가','기타']},{k:'days',l:'일수(비우면 자동)',type:'num',h:1,ph:'주말 빼고 자동 계산'},{k:'start',l:'시작일',type:'date',h:1,def:today},{k:'end',l:'종료일',type:'date',h:1,def:today},{k:'reason',l:'사유',type:'textarea',ph:'예: 개인 용무 / 병가는 회사가 요구하는 범위만 적으세요'},{k:'contact',l:'비상 연락처',h:1},{k:'sub',l:'업무 대행자',h:1},{k:'appr',l:'결재란(쉼표로 구분, 비우면 없음)',h:1,def:'담당,팀장,대표',keep:1},{k:'date',l:'신청일',type:'date',h:1,def:today}]}],
      blocks:function(v){ var half=/반차/.test(v.kind), d=num(v.days)||(half?0.5:weekdays(v.start,v.end)), ap=String(v.appr||'').split(/[,，·]/).map(function(s){return s.trim();}).filter(Boolean).slice(0,5);
        var per=half?dKo(v.start)+' '+v.kind.replace(/반차|\(|\)/g,''):(dKo(v.start)+(v.end&&v.end!==v.start?' ~ '+dKo(v.end):''));
        return L([ap.length?{t:'appr',cols:ap}:null,{t:'title'},
        {t:'kv',rows:[['소속',v.dept,'직위',v.pos],['성명',v.name,'휴가 종류',v.kind],['기간',per+(d?'  ('+d+'일)':'')],['비상 연락처',v.contact,'업무 대행자',v.sub]]},
        {t:'box',h:'사유',s:v.reason,min:4},
        v.kind==='병가'?{t:'p',s:'※ 진단서 등 증빙은 회사 규정에 따라 따로 첨부합니다.',size:22}:null,
        {t:'gap',h:40},{t:'p',s:'위와 같이 휴가를 신청하오니 허가하여 주시기 바랍니다.',align:'center'},
        {t:'gap',h:60},{t:'date',s:dKo(v.date)},{t:'gap',h:40},{t:'sign',rows:[['신청인',v.name]],seal:0},{t:'gap',h:70},
        {t:'to',s:(v.co?v.co+' ':'')+'대표이사 귀하'}]); }},
    incident:{nm:'경위서',t:'경   위   서',seal:'person',
      sec:[{h:'1. 작성자',f:[{k:'co',l:'회사명(제출처)',h:1},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'name',l:'성명',h:1,req:1}]},
           {h:'2. 무슨 일이 있었나',f:[{k:'subject',l:'건명',req:1,ph:'예: 11월 3일 자재 납품 지연 건'},{k:'when',l:'발생 일시',h:1,ph:'예: 2026년 11월 3일 오전 10시'},{k:'where',l:'장소',h:1},{k:'what',l:'경위(있었던 일을 시간 순서대로)',type:'textarea',rows:6,req:1},{k:'cause',l:'원인',type:'textarea'},{k:'plan',l:'앞으로의 대책',type:'textarea'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
      blocks:function(v){ return L([{t:'title'},
        {t:'kv',rows:[['소속',v.dept,'직위',v.pos],['성명',v.name,'작성일',dKo(v.date)],['건명',v.subject],['발생 일시',v.when,'장소',v.where]]},
        {t:'box',h:'경위',s:v.what,min:8},{t:'box',h:'원인',s:v.cause,min:3},{t:'box',h:'앞으로의 대책',s:v.plan,min:3},
        {t:'gap',h:40},{t:'p',s:'위와 같이 경위를 보고합니다.',align:'center'},
        {t:'gap',h:50},{t:'date',s:dKo(v.date)},{t:'gap',h:30},{t:'sign',rows:[['작성자',v.name]],seal:0},{t:'gap',h:60},
        {t:'to',s:(v.co?v.co+' ':'')+'대표이사 귀하'}]); }},
    apology:{nm:'시말서',t:'시   말   서',seal:'person',
      sec:[{h:'1. 작성자',f:[{k:'co',l:'회사명(제출처)',h:1},{k:'dept',l:'소속 부서',h:1},{k:'pos',l:'직위',h:1},{k:'name',l:'성명',h:1,req:1}]},
           {h:'2. 무슨 잘못이 있었나',f:[{k:'subject',l:'건명',req:1,ph:'예: 11월 3일 무단 지각 건'},{k:'when',l:'일시',h:1,ph:'예: 2026년 11월 3일 오전 9시'},{k:'where',l:'장소',h:1},{k:'what',l:'잘못한 내용(사실대로)',type:'textarea',rows:5,req:1},{k:'reason',l:'그렇게 된 사정',type:'textarea'},{k:'plan',l:'반성과 재발 방지 약속',type:'textarea',ph:'예: 출근 시간 30분 전 도착을 지키고, 늦을 때는 미리 보고하겠습니다'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
      blocks:function(v){ return L([{t:'title'},
        {t:'kv',rows:[['소속',v.dept,'직위',v.pos],['성명',v.name,'작성일',dKo(v.date)],['건명',v.subject],['일시',v.when,'장소',v.where]]},
        {t:'box',h:'잘못한 내용',s:v.what,min:6},{t:'box',h:'경위·사정',s:v.reason,min:3},{t:'box',h:'재발 방지',s:v.plan,min:3},
        {t:'gap',h:30},{t:'p',s:'본인은 위와 같은 잘못을 인정하고 깊이 반성하며, 앞으로 같은 일이 다시 일어나지 않도록 할 것을 약속하고 이 시말서를 제출합니다.'},
        {t:'gap',h:40},{t:'date',s:dKo(v.date)},{t:'gap',h:30},{t:'sign',rows:[['작성자',v.name]],seal:0},{t:'gap',h:60},
        {t:'to',s:(v.co?v.co+' ':'')+'대표이사 귀하'}]); }},
    certified:{nm:'내용증명',t:'내 용 증 명',seal:'person',
      sec:[{h:'1. 보내는 사람 (발신인)',f:[{k:'s_name',l:'성명(상호)',e:'발신인 성명',h:1,req:1},{k:'s_tel',l:'연락처',h:1},{k:'s_addr',l:'주소'}]},
           {h:'2. 받는 사람 (수신인)',f:[{k:'r_name',l:'성명(상호)',e:'수신인 성명',h:1,req:1},{k:'r_tel',l:'연락처',h:1},{k:'r_addr',l:'주소'}]},
           {h:'3. 알릴 내용',f:[{k:'subject',l:'제목',req:1,ph:'예: 대여금 반환 요청의 건'},{k:'body',l:'내용',type:'textarea',rows:10,req:1,ph:'1. 발신인은 2026. 5. 1. 수신인에게 금 1,000만 원을 빌려주었고, 갚을 날은 2026. 10. 31.이었습니다.\n2. 그러나 아직 갚지 않았으므로 2026. 11. 30.까지 아래 계좌로 갚아 주시기 바랍니다.\n3. 기한까지 갚지 않으면 법적 절차를 진행할 수 있음을 알려 드립니다.'},{k:'attach',l:'첨부',h:1,ph:'예: 차용증 사본 1부'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
      blocks:function(v){ return L([{t:'title'},
        {t:'sub',s:'수신인'},{t:'kv',rows:[['성명(상호)',v.r_name,'연락처',v.r_tel],['주소',v.r_addr]]},{t:'gap',h:16},
        {t:'sub',s:'발신인'},{t:'kv',rows:[['성명(상호)',v.s_name,'연락처',v.s_tel],['주소',v.s_addr]]},{t:'gap',h:16},
        {t:'kv',rows:[['제목',v.subject]]},{t:'box',h:'내용',s:v.body,min:14},
        v.attach?{t:'kv',rows:[['첨부',v.attach]]}:null,
        {t:'gap',h:40},{t:'date',s:dKo(v.date)},{t:'gap',h:30},{t:'sign',rows:[['발신인',v.s_name]],seal:0}]); }}
  };
  // ---------- 빈 양식 전용 서식 (서식 자료실) ----------
  var ITEM=[['No',5,'center'],['품명',27],['규격',11],['수량',8,'right'],['단가',12,'right'],['공급가액',14,'right'],['세액',11,'right'],['비고',12]];
  var PARTY=function(h){ return [{t:'sub',s:h},{t:'kv',rows:[['등록번호','','상호',''],['대표자','','전화',''],['주소',''],['업태','','종목','']]}]; };
  var BL={
    quote:{nm:'견적서',t:'견   적   서',blocks:function(){ return [{t:'title'},{t:'kv',rows:[['수신','','견적일',''],['견적번호','','유효기간','']]},{t:'gap',h:14}].concat(PARTY('공급자'),[{t:'gap',h:14},{t:'amt',h:'합계금액',s:'일금                              원정 (₩                    )'},{t:'gap',h:14},{t:'grid',cols:ITEM,rows:12,total:'합계'},{t:'box',h:'특이사항',s:'',min:3},{t:'gap',h:20},{t:'p',s:'아래와 같이 견적합니다.',align:'center'},{t:'date'},{t:'sign',rows:[['공급자','']],seal:0}]); }},
    statement:{nm:'거래명세서',t:'거 래 명 세 서',blocks:function(){ return [{t:'title'},{t:'kv',rows:[['문서번호','','거래일','']]},{t:'gap',h:10}].concat(PARTY('공급자'),[{t:'gap',h:10}],PARTY('공급받는자'),[{t:'gap',h:14},{t:'grid',cols:[['월일',8,'center'],['품목',26],['규격',11],['수량',8,'right'],['단가',12,'right'],['공급가액',14,'right'],['세액',11,'right'],['비고',10]],rows:10,total:'합계'},{t:'gap',h:20},{t:'p',s:'위 금액을 정히 영수(청구)합니다.',size:24},{t:'date'},{t:'sign',rows:[['인수자','']],seal:0}]); }},
    order:{nm:'발주서',t:'발   주   서',blocks:function(){ return [{t:'title'},{t:'kv',rows:[['발주번호','','발주일',''],['납기일','','납품 장소','']]},{t:'gap',h:10}].concat(PARTY('발주자'),[{t:'gap',h:10},{t:'sub',s:'공급업체'},{t:'kv',rows:[['상호','','담당자',''],['전화','','이메일','']]},{t:'gap',h:14},{t:'grid',cols:ITEM,rows:10,total:'합계'},{t:'box',h:'결제 조건·특이사항',s:'',min:3},{t:'gap',h:20},{t:'p',s:'아래와 같이 발주합니다.',align:'center'},{t:'date'},{t:'sign',rows:[['발주자','']],seal:0}]); }},
    approval:{nm:'품의서',t:'품   의   서',blocks:function(){ return [{t:'appr',cols:['담당','팀장','부서장','대표']},{t:'title'},{t:'kv',rows:[['문서번호','','작성일',''],['부서','','작성자',''],['제목','']]},{t:'box',h:'품의 내용',s:'',min:7},{t:'gap',h:14},{t:'grid',cols:[['항목',22],['내역',30],['수량',9,'right'],['단가',13,'right'],['금액',14,'right'],['비고',12]],rows:6,total:'합계'},{t:'box',h:'첨부',s:'',min:2},{t:'gap',h:30},{t:'p',s:'위와 같이 품의하오니 결재하여 주시기 바랍니다.',align:'center'}]; }},
    expense:{nm:'지출결의서',t:'지 출 결 의 서',blocks:function(){ return [{t:'appr',cols:['담당','팀장','부서장','대표']},{t:'title'},{t:'kv',rows:[['작성일','','부서',''],['작성자','','지출일',''],['지출 방법','','계정 과목',''],['합계 금액','']]},{t:'gap',h:14},{t:'grid',cols:[['날짜',10,'center'],['적요',28],['거래처',18],['금액',14,'right'],['증빙',12,'center'],['비고',12]],rows:10,total:'합계'},{t:'box',h:'지출 사유',s:'',min:3},{t:'gap',h:30},{t:'p',s:'위 금액을 지출하고자 하오니 결재하여 주시기 바랍니다.',align:'center'}]; }},
    minutes:{nm:'회의록',t:'회   의   록',blocks:function(){ return [{t:'title'},{t:'kv',rows:[['회의명',''],['일시','','장소',''],['참석자',''],['작성자','','작성일','']]},{t:'box',h:'안건',s:'',min:3},{t:'box',h:'논의 내용',s:'',min:9},{t:'box',h:'결정 사항',s:'',min:3},{t:'gap',h:14},{t:'grid',cols:[['할 일',44],['담당자',18],['기한',16,'center'],['비고',22]],rows:5}]; }},
    receipt:{nm:'영수증',t:'영   수   증',blocks:function(){ return [{t:'title'},{t:'kv',rows:[['받는 분','','날짜','']]},{t:'gap',h:14},{t:'amt',h:'금액',s:'일금                              원정 (₩                    )'},{t:'gap',h:14},{t:'grid',cols:[['품목·내역',46],['수량',12,'right'],['단가',20,'right'],['금액',22,'right']],rows:6,total:'합계'},{t:'gap',h:40},{t:'p',s:'위 금액을 정히 영수합니다.',align:'center'},{t:'date'},{t:'sign',rows:[['영수인','']],seal:0}]; }}
  };
  Object.keys(BL).forEach(function(k){ BL[k].blank=1; FORMS['b_'+k]=BL[k]; });
  var MODE=root.getAttribute('data-mode')||'', K=root.getAttribute('data-form'), FM=FORMS[K], OV=null; if(!MODE&&!FM) return;
  function blankV(fm){ var v={__blank:1}; (fm.sec||[]).forEach(function(s){ s.f.forEach(function(f){ v[f.k]=f.type==='check'?!!f.def:(f.keep?f.def:''); }); }); return v; }
  var $=function(id){return document.getElementById(id);};
  var ALL=[];
  function vals(){ if(OV) return OV; var v={}; ALL.forEach(function(f){ var e=$('df-'+f.k); v[f.k]=f.type==='check'?e.checked:String(e.value||'').trim(); }); return v; }
  var MSGEL=null; function msg(t,bad){var m=MSGEL||$('df-msg'); if(!m) return; m.className='df-msg'+(bad?' bad':''); m.textContent=t;}

  // ---------- 화면 ----------
  var css='#yh-df{--red:#d0281c;--ink:#1f2328;--muted:#5d6570;--line:#e3e6ea;--soft:#f6f7f9;max-width:1040px;margin:0 auto;color:var(--ink);line-height:1.55;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif}'
   +'#yh-df *{box-sizing:border-box}#yh-df .df-card{border:1px solid var(--line);border-radius:14px;background:#fff;padding:18px;margin:14px 0}'
   +'#yh-df .df-h{font-size:17px;font-weight:800;margin:0 0 6px}#yh-df .df-g{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}#yh-df .df-g .w{grid-column:1/3}'
   +'@media(max-width:600px){#yh-df .df-g{grid-template-columns:1fr}#yh-df .df-g .w{grid-column:auto}}'
   +'#yh-df label{display:block;font-size:13px;font-weight:600;margin:9px 0 4px}#yh-df label.ck{display:flex;gap:8px;align-items:center;font-weight:500;font-size:14px;margin-top:12px;cursor:pointer}'
   +'#yh-df input[type=text],#yh-df input[type=date],#yh-df textarea,#yh-df select{width:100%;font-size:15px;padding:8px 10px;border:1px solid #cfd4da;border-radius:9px;outline:none;font-family:inherit;background:#fff;color:inherit}'
   +'#yh-df textarea{resize:vertical;min-height:62px}#yh-df input:focus,#yh-df textarea:focus,#yh-df select:focus{border-color:var(--red);box-shadow:0 0 0 3px rgba(208,40,28,.12)}'
   +'#yh-df input.df-load{background:#fffbe6;border-color:#e0b100}#yh-df .df-req{color:var(--red)}'
   +'#yh-df .yh-seg{display:flex;flex-wrap:wrap;gap:6px}#yh-df .yh-seg button{flex:1 1 auto;padding:7px 9px;border:1px solid #cfd4da;background:#fff;border-radius:9px;font-size:14px;cursor:pointer;color:var(--ink)}'
   +'#yh-df .yh-seg button[aria-pressed=true]{border-color:var(--red);background:#fff4f3;color:var(--red);font-weight:700}'
   +'#yh-df .df-prev{background:#eef0f3;border-radius:12px;padding:14px;display:flex;justify-content:center}#yh-df canvas{width:100%;max-width:620px;height:auto;display:block;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.12)}'
   +'#yh-df .df-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}#yh-df .yh-btn{flex:1 1 auto;padding:11px 14px;border-radius:10px;border:1px solid var(--red);background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer}'
   +'#yh-df .yh-btn.g{background:#fff;color:var(--red)}#yh-df .yh-btn:disabled{opacity:.55;cursor:wait}'
   +'#yh-df .df-blank{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px;padding:12px;border:1px dashed #cfd4da;border-radius:12px;background:var(--soft);font-size:14px}#yh-df .df-blank b{margin-right:4px}'
   +'.df-fb{font:inherit;font-size:13px;font-weight:700;padding:5px 10px;border-radius:8px;border:1px solid #cfd4da;background:#fff;color:#1f2328;cursor:pointer}.df-fb:hover{border-color:#d0281c;color:#d0281c}.df-fb:disabled{opacity:.5;cursor:wait}'
   +'.df-fb.h{border-color:#2b6cb0;color:#2b6cb0}.df-fb.x{border-color:#1d7a46;color:#1d7a46}.df-fb.w{border-color:#2b579a;color:#2b579a}'
   +'#yh-df .df-msg,.df-msg{font-size:13.5px;min-height:1.3em;margin-top:8px;color:#0a7a3d}.df-msg.bad{color:#b42318}#yh-df .df-warn{font-size:13px;color:#b42318;margin-top:6px}'
   +'#yh-df .df-note{font-size:12.5px;color:var(--muted);margin-top:8px}#yh-df [hidden]{display:none!important}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  var FMT=[['hwpx','한글','h'],['pdf','PDF',''],['docx','워드','w'],['xlsx','엑셀','x']];
  function fbtns(key){ return FMT.map(function(f){ return '<button type="button" class="df-fb '+f[2]+'" data-blank="'+key+'" data-fmt="'+f[0]+'">'+f[1]+'</button>'; }).join(''); }
  var sealOpt=FM&&FM.seal==='company'?[['auto','상호로 직인 자동'],['upload','직인 올리기'],['none','없음']]:[['none','없음 (직접 서명)'],['auto','이름으로 도장'],['upload','도장·서명 올리기']];
  if(!MODE){
    var H='';
    FM.sec.forEach(function(s){
      H+='<div class="df-card"><h2 class="df-h">'+esc(s.h)+'</h2>'+(s.co?'<p class="df-note" id="df-co-note" style="margin:0"></p>':'')+'<div class="df-g">';
      s.f.forEach(function(f){ var id='df-'+f.k, lab='<label for="'+id+'">'+esc(f.l)+(f.req?' <span class="df-req">*</span>':'')+'</label>', w=f.h?'':' class="w"';
        if(f.type==='check') H+='<div class="w"><label class="ck"><input type="checkbox" id="'+id+'" data-k="'+f.k+'"'+(f.def?' checked':'')+'> '+esc(f.l)+'</label></div>';
        else if(f.type==='select') H+='<div'+w+'>'+lab+'<select id="'+id+'" data-k="'+f.k+'">'+f.opt.map(function(o){return '<option>'+esc(o)+'</option>';}).join('')+'</select></div>';
        else if(f.type==='textarea') H+='<div class="w">'+lab+'<textarea id="'+id+'" data-k="'+f.k+'" rows="'+(f.rows||3)+'" maxlength="1500" placeholder="'+esc(f.ph||'')+'"></textarea></div>';
        else H+='<div'+w+'>'+lab+'<input id="'+id+'" data-k="'+f.k+'" type="'+(f.type==='date'?'date':'text')+'"'+(f.type==='money'||f.type==='num'?' inputmode="decimal"':'')+' maxlength="120" placeholder="'+esc(f.ph||'')+'"></div>';
      });
      if(s.co) H+='<div class="w"><label class="ck"><input type="checkbox" id="df-remember"> 이 기기에 회사 정보 기억하기 (견적서·거래명세서·발주서와 함께 씀)</label></div>';
      H+='</div></div>';
    });
    H+='<div class="df-card"><h2 class="df-h">'+(FM.sec.length+1)+'. 확인하고 저장</h2>'
      +'<label>'+(FM.seal==='company'?'회사 직인':(FM.sealLabel||'도장·서명'))+'</label><div class="yh-seg" id="df-seal">'+sealOpt.map(function(o,i){return '<button type="button" data-v="'+o[0]+'" aria-pressed="'+(i?'false':'true')+'">'+o[1]+'</button>';}).join('')+'</div>'
      +'<input id="df-seal-file" type="file" accept="image/*" hidden style="margin-top:8px;font-size:13px"><div class="df-warn" id="df-warn" role="status"></div>'
      +'<div class="df-prev" style="margin-top:12px"><canvas id="df-cv" width="1654" height="2339" role="img" aria-label="'+esc(FM.nm)+' 미리보기"></canvas></div>'
      +'<div class="df-act"><button type="button" class="yh-btn" id="df-pdf">PDF 다운로드</button><button type="button" class="yh-btn g" id="df-hwpx">한글(HWPX)</button><button type="button" class="yh-btn g" id="df-docx">워드(DOCX)</button><button type="button" class="yh-btn g" id="df-xlsx">엑셀(XLSX)</button><button type="button" class="yh-btn g" id="df-png">이미지</button><button type="button" class="yh-btn g" id="df-print">인쇄</button></div>'
      +'<div class="df-msg" id="df-msg" role="status"></div>'
      +'<div class="df-blank"><b>빈 양식만 받기</b>'+fbtns(K)+'<span class="df-note" style="margin:0">손으로 쓰거나 파일에서 직접 채울 때</span></div>'
      +'<p class="df-note">입력한 내용은 이 브라우저 안에서만 처리하고 서버로 보내지 않습니다. 한글·워드·엑셀 파일에는 도장 그림이 들어가지 않으니 출력 후 날인하세요. 한글 파일(HWPX)은 한글 2014 이후 버전에서 열립니다.</p></div>';
    root.innerHTML=H; root.style.minHeight='';
    FM.sec.forEach(function(s){ALL=ALL.concat(s.f);});
    ALL.forEach(function(f){ var e=$('df-'+f.k); if(f.def!=null&&f.type!=='check') e.value=typeof f.def==='function'?f.def():f.def; });
  }

  // ---------- 회사 정보 (견적서와 같은 저장값) ----------
  var MEKEY='dgb_qt_me', MAP={co_name:'name',co_ceo:'ceo',co_no:'no',co_addr:'addr',co_tel:'tel'};
  if(!MODE&&FM.seal==='company'){ try{ var me=JSON.parse(localStorage.getItem(MEKEY)||'null'); if(me){ var n=0; Object.keys(MAP).forEach(function(k){ if(me[MAP[k]]){ $('df-'+k).value=me[MAP[k]]; $('df-'+k).classList.add('df-load'); n++; } }); if(n){ $('df-remember').checked=true; $('df-co-note').textContent='이 기기에 저장한 우리 회사 정보를 불러왔습니다.'; } } }catch(e){} }
  function saveCo(){ if(MODE||FM.seal!=='company') return; try{ if($('df-remember').checked){ var me=JSON.parse(localStorage.getItem(MEKEY)||'{}')||{}; Object.keys(MAP).forEach(function(k){ me[MAP[k]]=$('df-'+k).value.trim(); }); localStorage.setItem(MEKEY,JSON.stringify(me)); } else localStorage.removeItem(MEKEY); }catch(e){} }

  // ---------- 도장 ----------
  var sealMode=sealOpt[0][0], sealImg=null;
  function cleanName(s){return (s||'').replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사/g,'').replace(/\s+/g,'');}
  function autoSeal(name,size){
    var c=document.createElement('canvas'); c.width=c.height=size; var x=c.getContext('2d'), R='#d0281c';
    var t=Array.from(cleanName(name)).slice(0,8); if(!t.length) return null; t.push('인');
    var n=t.length, cols=n<=2?1:(n<=4?2:3), rows=Math.ceil(n/cols), bw=size*.055, pad=size*.1, iw=size-pad*2, cw=iw/cols;
    x.strokeStyle=R; x.fillStyle=R; x.lineWidth=bw; x.strokeRect(bw/2+size*.02,bw/2+size*.02,size-bw-size*.04,size-bw-size*.04);
    var cells=[],k=0; for(var col=0;col<cols;col++){for(var r=0;r<rows;r++){if(k>=n)break; cells.push({c:t[k++],col:cols-1-col});}}
    var per={}; cells.forEach(function(e){per[e.col]=(per[e.col]||0)+1;});
    var seen={}; cells.forEach(function(e){ var cnt=per[e.col], hh=iw/cnt, ri=seen[e.col]=(seen[e.col]||0)+1;
      x.save(); x.font='400px "Song Myung","Noto Serif KR",serif'; var m=x.measureText(e.c), a=m.actualBoundingBoxAscent||320, de=m.actualBoundingBoxDescent||40, l=m.actualBoundingBoxLeft||0, rr=m.actualBoundingBoxRight||m.width;
      var sx=cw*.88/(l+rr), sy=hh*.88/(a+de); if(sy/sx>2.2) sy=sx*2.2; if(sx/sy>1.8) sx=sy*1.8;
      x.translate(pad+e.col*cw+cw/2,pad+(ri-1)*hh+hh/2); x.scale(sx,sy); x.fillText(e.c,-(rr-l)/2,(a-de)/2); x.restore(); });
    return c;
  }
  function uploadedSeal(){ if(!sealImg) return null; var s=Math.max(sealImg.naturalWidth,sealImg.naturalHeight), c=document.createElement('canvas'); c.width=c.height=Math.min(700,s);
    var x=c.getContext('2d'), k=c.width/s; x.drawImage(sealImg,(c.width-sealImg.naturalWidth*k)/2,(c.height-sealImg.naturalHeight*k)/2,sealImg.naturalWidth*k,sealImg.naturalHeight*k);
    var d=x.getImageData(0,0,c.width,c.height), p=d.data; for(var i=0;i<p.length;i+=4){var mn=Math.min(p[i],p[i+1],p[i+2]); if(mn>200) p[i+3]=Math.round(p[i+3]*Math.max(0,(235-mn)/35));} x.putImageData(d,0,0); return c; }

  // ---------- A4 그리기 (1654×2339) ----------
  var cv=$('df-cv')||(function(){ var c=document.createElement('canvas'); c.width=1654; c.height=2339; return c; })(), ctx=cv.getContext('2d'), W=1654, HH=2339, M=150, CW=W-2*M, FONT='"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', S=1;
  function F(px,w){ctx.font=(w||'400')+' '+Math.round(px*S)+'px '+FONT;}
  function tw(s){return ctx.measureText(s).width;}
  function txt(s,x,y,px,w,al){ F(px,w); ctx.textAlign=al||'left'; ctx.fillText(String(s==null?'':s),x,y); }
  // 줄바꿈: 띄어쓰기 단위로 넘기고(단어 가운데서 끊지 않음), 한 단어가 줄보다 길 때만 글자 단위로 끊음.
  // 마침표·쉼표·닫는 괄호는 줄 맨 앞에 혼자 오지 않게 앞줄에 붙임(조금 넘쳐도 됨). 이슈 #62
  function wrap(s,maxW,px,w){ F(px,w); var out=[], P=/^[.,!?)\]}」』%·…:;]/;
    String(s==null?'':s).split(/\n/).forEach(function(line){ var cur='';
      (line.match(/\S+\s*|\s+/g)||['']).forEach(function(tok){
        if(tw(cur+tok.replace(/\s+$/,''))<=maxW){ cur+=tok; return; }
        if(cur){ out.push(cur.replace(/\s+$/,'')); cur=''; }
        if(tw(tok.replace(/\s+$/,''))>maxW) Array.from(tok).forEach(function(ch){ if(cur&&tw(cur+ch)>maxW&&!P.test(ch)){ out.push(cur); cur=ch; } else cur+=ch; });
        else cur=tok; });
      out.push(cur.replace(/\s+$/,'')); });
    for(var i=1;i<out.length;i++){ var m=out[i].match(/^[.,!?)\]}」』%·…:;]+/); if(m&&out[i-1]){ out[i-1]+=m[0]; out[i]=out[i].slice(m[0].length).replace(/^\s+/,''); } }
    return out; }
  function rect(x,y,w,h,fill){ if(fill){ctx.fillStyle=fill; ctx.fillRect(x,y,w,h); ctx.fillStyle='#111';} ctx.strokeRect(x,y,w,h); }
  function gridW(b,total){ var t=b.cols.reduce(function(a,c){return a+c[1];},0); return b.cols.map(function(c){return total*c[1]/t;}); }
  function draw(){
    var v=vals(), B=FM.blocks(v), warn=FM.warn?FM.warn(v):''; if($('df-warn')&&!OV) $('df-warn').textContent=warn;
    for(S=1.32;S>=0.66;S-=0.04){ if(paint(v,B,false)<=HH-150) break; }
    paint(v,B,true);
  }
  function paint(v,B,real){
    ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,HH); ctx.fillStyle='#111'; ctx.strokeStyle='#222'; ctx.lineWidth=2; ctx.textBaseline='alphabetic';
    var y=M+20, LW=230*Math.min(1,S+0.1), sealAt=null;
    B.forEach(function(b){
      if(b.t==='no'){ txt(b.s,M,y-10,22,'400'); }
      else if(b.t==='appr'){ var n=b.cols.length, cw=128*S, hh=46*S, bh=104*S, x0=W-M-n*cw; ctx.lineWidth=2; b.cols.forEach(function(c,i){ rect(x0+i*cw,y-30,cw,hh,'#f3f4f6'); txt(c,x0+i*cw+cw/2,y-30+hh/2+9*S,22,'600','center'); rect(x0+i*cw,y-30+hh,cw,bh); }); y+=hh+bh+10*S; }
      else if(b.t==='title'){ y+=60*S; txt(FM.t,W/2,y,80,'700','center'); F(80,'700'); var tt=tw(FM.t)+60; ctx.fillRect(W/2-tt/2,y+26*S,tt,4); ctx.fillRect(W/2-tt/2,y+36*S,tt,2); y+=120*S; }
      else if(b.t==='sub'){ txt(b.s,M,y+30*S,27,'700'); y+=48*S; }
      else if(b.t==='kv'){ ctx.lineWidth=2;
        b.rows.forEach(function(r){ var four=r.length>2, vw=four?CW/2-LW:CW-LW, l1=wrap(r[1],vw-28,26), l2=four?wrap(r[3],vw-28,26):[], n=Math.max(l1.length,l2.length,1), h=Math.max(72*S,n*38*S+30*S);
          var cells=four?[[M,LW,r[0],1],[M+LW,vw,l1],[M+CW/2,LW,r[2],1],[M+CW/2+LW,vw,l2]]:[[M,LW,r[0],1],[M+LW,vw,l1]];
          cells.forEach(function(c){ rect(c[0],y,c[1],h,c[3]?'#f3f4f6':null); if(c[3]) txt(c[2],c[0]+c[1]/2,y+h/2+9*S,24,'600','center'); else c[2].forEach(function(t,i){ txt(t,c[0]+14,y+h/2-(c[2].length-1)*19*S+i*38*S+9*S,26,'400'); }); });
          y+=h; }); }
      else if(b.t==='box'){ var ls=wrap(b.s,CW-LW-32,26), h=Math.max((b.min||3)*40*S+30*S,ls.length*40*S+30*S); rect(M,y,LW,h,'#f3f4f6'); txt(b.h,M+LW/2,y+h/2+9*S,24,'600','center'); rect(M+LW,y,CW-LW,h);
        ls.forEach(function(t,i){ txt(t,M+LW+16,y+44*S+i*40*S,26,'400'); }); y+=h; }
      else if(b.t==='amt'){ var h2=96*S; ctx.lineWidth=2.6; rect(M,y,LW,h2,'#f3f4f6'); txt(b.h,M+LW/2,y+h2/2+9*S,26,'700','center'); rect(M+LW,y,CW-LW,h2); txt(b.s,M+LW+24,y+h2/2+11*S,32,'700'); ctx.lineWidth=2; y+=h2; }
      else if(b.t==='grid'){ var ws=gridW(b,CW), gh=56*S, rh=50*S, xx; ctx.lineWidth=2; xx=M; b.cols.forEach(function(c,i){ rect(xx,y,ws[i],gh,'#f3f4f6'); txt(c[0],xx+ws[i]/2,y+gh/2+9*S,22,'600','center'); xx+=ws[i]; }); y+=gh; ctx.lineWidth=1.3;
        for(var r=0;r<b.rows;r++){ xx=M; ws.forEach(function(w){ rect(xx,y,w,rh); xx+=w; }); y+=rh; }
        if(b.total){ ctx.lineWidth=2; var k=Math.max(1,b.cols.length-3), lw3=0; for(var i=0;i<k;i++) lw3+=ws[i]; rect(M,y,lw3,gh,'#f3f4f6'); txt(b.total,M+lw3/2,y+gh/2+9*S,22,'700','center'); xx=M+lw3; for(i=k;i<ws.length;i++){ rect(xx,y,ws[i],gh); xx+=ws[i]; } y+=gh; } ctx.lineWidth=2; }
      else if(b.t==='list'){ y+=10*S; b.items.forEach(function(it){ var m=it.match(/^(\d+\.\s)(.*)$/), pre=m?m[1]:'', body=m?m[2]:it; F(26); var pw=tw(pre); var ls=wrap(body,CW-pw-10,26); ls.forEach(function(t,i){ if(!i) txt(pre,M,y+34*S,26,'400'); txt(t,M+pw,y+34*S,26,'400'); y+=42*S; }); y+=6*S; }); }
      else if(b.t==='p'){ var px=b.size||28, ls2=wrap(b.s,CW,px); ls2.forEach(function(t){ txt(t,b.align==='center'?W/2:M,y+px*1.2*S,px,'400',b.align==='center'?'center':'left'); y+=px*1.6*S; }); }
      else if(b.t==='gap'){ y+=b.h*S; }
      else if(b.t==='date'){ y+=20*S; txt(b.s||'        년        월        일',W/2,y+32*S,30,'500','center'); y+=66*S; }
      else if(b.t==='to'){ txt(b.s,M,y+36*S,34,'700'); y+=56*S; }
      else if(b.t==='sign'){ var x0=W-M-(b.co?760:600), lw2=b.co?250:150;
        b.rows.forEach(function(r,i){ var tail=b.co?(i===b.seal?'(인)':''):(sealMode==='none'?'(서명 또는 인)':'(인)');
          txt(r[0],x0,y+34*S,26,'600'); var vmax=W-M-x0-lw2-(tail?tw(tail)+40:0); var vl=wrap(String(r[1]||''),vmax,28,'500'); // 이슈 #62: 길면 자르지 않고 줄바꿈
          vl.forEach(function(t,k){ txt(t,x0+lw2,y+34*S+k*38*S,28,'500'); }); if(tail){ txt(tail,W-M,y+34*S,26,'400','right'); if(i===b.seal&&sealMode!=='none'){ F(26); sealAt={x:W-M-tw(')')-tw('인')/2,y:y+24*S,name:b.co?v.co_name:r[1]}; } }
          y+=(b.co?50:62)*S+(vl.length-1)*38*S; }); }
    });
    if(real&&sealAt){ var sl=sealMode==='auto'?autoSeal(sealAt.name,360):sealMode==='upload'?uploadedSeal():null; if(sl){ var sz=(FM.seal==='company'?118:96)*S; ctx.save(); ctx.globalAlpha=.9; ctx.drawImage(sl,sealAt.x-sz/2,sealAt.y-sz/2,sz,sz); ctx.restore(); } }
    return y;
  }
  var drawT=0; function redraw(){ if(MODE) return; clearTimeout(drawT); drawT=setTimeout(draw,60); }
  function plain(){ var out=[FM.t.replace(/\s+/g,' ')]; FM.blocks(vals()).forEach(function(b){ if(b.s) out.push(b.s); if(b.rows&&b.t==='kv') b.rows.forEach(function(r){ out.push(r.filter(function(c,i){return c||!(i%2);}).join(' ')); }); }); return out.join('\n').slice(0,1000); }

  // ---------- 워드(DOCX) ----------
  function x(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function run(s,o){ o=o||{}; var rp='<w:rPr>'+(o.b?'<w:b/>':'')+(o.sz?'<w:sz w:val="'+o.sz+'"/><w:szCs w:val="'+o.sz+'"/>':'')+'</w:rPr>';
    return String(s==null?'':s).split('\n').map(function(t,i){ return (i?'<w:r><w:br/></w:r>':'')+'<w:r>'+rp+'<w:t xml:space="preserve">'+x(t)+'</w:t></w:r>'; }).join(''); }
  function para(s,o){ o=o||{}; return '<w:p><w:pPr>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':'')+'<w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?120:o.after)+'"/></w:pPr>'+run(s,o)+'</w:p>'; }
  function cell(s,w,o){ o=o||{}; return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(o.span?'<w:gridSpan w:val="'+o.span+'"/>':'')+(o.fill?'<w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>':'')+'<w:vAlign w:val="'+(o.top?'top':'center')+'"/></w:tcPr>'+para(s,{jc:o.fill?'center':'left',b:o.fill||o.b,sz:o.sz,after:0})+'</w:tc>'; }
  var BRD='<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(function(k){return '<w:'+k+' w:val="single" w:sz="8" w:space="0" w:color="333333"/>';}).join('')+'</w:tblBorders>';
  function table(rows,grid,o){ o=o||{}; return '<w:tbl><w:tblPr><w:tblW w:w="'+grid.reduce(function(a,b){return a+b;},0)+'" w:type="dxa"/>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':'')+BRD+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+grid.map(function(g){return '<w:gridCol w:w="'+g+'"/>';}).join('')+'</w:tblGrid>'+rows.join('')+'</w:tbl>'+para('',{after:0}); }
  function tr(cells,h){ return '<w:tr>'+(h?'<w:trPr><w:trHeight w:val="'+h+'"/></w:trPr>':'')+cells.join('')+'</w:tr>'; }
  function ints(ws,total){ var r=ws.map(function(w){return Math.floor(w);}), s=r.reduce(function(a,b){return a+b;},0); r[r.length-1]+=total-s; return r; }
  function docxXml(){
    var v=vals(), B=FM.blocks(v), TW=9638, LB=1700, out='';
    B.forEach(function(b){
      if(b.t==='no') out+=para(b.s,{sz:18});
      else if(b.t==='appr'){ var w=1100; out+=table([tr(b.cols.map(function(c){return cell(c,w,{fill:1});})),tr(b.cols.map(function(){return cell('',w);}),900)],b.cols.map(function(){return w;}),{jc:'right'}); }
      else if(b.t==='title') out+=para(FM.t,{jc:'center',b:1,sz:44,before:200,after:400});
      else if(b.t==='sub') out+=para(b.s,{b:1,sz:23,before:120,after:80});
      else if(b.t==='kv'){ var hv=TW/2-LB; out+=table(b.rows.map(function(r){ return r.length>2?tr([cell(r[0],LB,{fill:1}),cell(r[1],hv),cell(r[2],LB,{fill:1}),cell(r[3],hv)],420):tr([cell(r[0],LB,{fill:1}),cell(r[1],TW-LB,{span:3})],420); }),[LB,hv,LB,hv]); }
      else if(b.t==='box') out+=table([tr([cell(b.h,LB,{fill:1}),cell(b.s,TW-LB,{top:1})],(b.min||3)*420)],[LB,TW-LB]);
      else if(b.t==='amt') out+=table([tr([cell(b.h,LB,{fill:1}),cell(b.s,TW-LB,{b:1,sz:26})],700)],[LB,TW-LB]);
      else if(b.t==='grid'){ var ws=ints(gridW(b,TW),TW), rows=[tr(b.cols.map(function(c,i){return cell(c[0],ws[i],{fill:1});}),420)];
        for(var r=0;r<b.rows;r++) rows.push(tr(ws.map(function(w){return cell('',w);}),400));
        if(b.total){ var k=Math.max(1,b.cols.length-3), lw=0; for(var i=0;i<k;i++) lw+=ws[i]; rows.push(tr([cell(b.total,lw,{fill:1,span:k})].concat(ws.slice(k).map(function(w){return cell('',w);})),420)); }
        out+=table(rows,ws); }
      else if(b.t==='list') b.items.forEach(function(it){ out+='<w:p><w:pPr><w:spacing w:after="100"/><w:ind w:left="360" w:hanging="360"/></w:pPr>'+run(it)+'</w:p>'; });
      else if(b.t==='p') out+=para(b.s,{jc:b.align==='center'?'center':'both',after:160});
      else if(b.t==='gap') out+=para('',{after:Math.round(b.h*2)});
      else if(b.t==='date') out+=para(b.s||'        년        월        일',{jc:'center',sz:24,before:200,after:300});
      else if(b.t==='to') out+=para(b.s,{b:1,sz:28,before:200});
      else if(b.t==='sign') b.rows.forEach(function(r,i){ var tail=b.co?(i===b.seal?'   (인)':''):'   (서명 또는 인)'; out+=para(r[0]+' :  '+(r[1]||'              ')+tail,{jc:'right',sz:24,after:120}); });
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+out
      +'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
  }
  function docxBlob(){ return load('zip').then(function(){ var z=new window.JSZip();
    z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    z.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Malgun Gothic" w:hAnsi="Malgun Gothic" w:eastAsia="맑은 고딕" w:cs="Malgun Gothic"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>');
    z.file('word/document.xml',docxXml());
    return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}); }); }

  // ---------- 한글(HWPX) ----------
  var SKEL='{{asset:hwpx-skel.json}}', skel=null, PID=0, TID=0;
  function getSkel(){ return skel?Promise.resolve(skel):fetch(SKEL).then(function(r){ if(!r.ok) throw new Error('SKEL'); return r.json(); }).then(function(j){ skel=j; return j; }); }
  function hp(s,pp,cp){ return String(s==null?'':s).split('\n').map(function(t){ return '<hp:p id="'+(++PID)+'" paraPrIDRef="'+(pp||0)+'" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="'+(cp||0)+'">'+(t?'<hp:t>'+x(t)+'</hp:t>':'<hp:t/>')+'</hp:run></hp:p>'; }).join(''); }
  function hcell(c,col,row,w,h){ return '<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="'+(c.fill?4:3)+'"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="'+(c.top?'TOP':'CENTER')+'" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
    +hp(c.s,c.pp!=null?c.pp:(c.fill?20:22),c.cp!=null?c.cp:(c.fill?7:0))+'</hp:subList><hp:cellAddr colAddr="'+col+'" rowAddr="'+row+'"/><hp:cellSpan colSpan="'+(c.span||1)+'" rowSpan="1"/><hp:cellSz width="'+w+'" height="'+h+'"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>'; }
  function htable(rows,ws,pp){ TID++; var tw2=ws.reduce(function(a,b){return a+b;},0), th=rows.reduce(function(a,r){return a+r.h;},0);
    var o='<hp:tbl id="'+(1000+TID)+'" zOrder="'+TID+'" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="'+rows.length+'" colCnt="'+ws.length+'" cellSpacing="0" borderFillIDRef="3" noAdjust="0">'
      +'<hp:sz width="'+tw2+'" widthRelTo="ABSOLUTE" height="'+th+'" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>';
    rows.forEach(function(r,ri){ var c=0; o+='<hp:tr>'; r.c.forEach(function(cl){ var sp=cl.span||1, w=0; for(var i=0;i<sp;i++) w+=ws[c+i]; o+=hcell(cl,c,ri,w,r.h); c+=sp; }); o+='</hp:tr>'; });
    return '<hp:p id="'+(++PID)+'" paraPrIDRef="'+(pp||22)+'" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0">'+o+'</hp:tbl><hp:t/></hp:run></hp:p>'; }
  function hwpxXml(){
    var v=vals(), B=FM.blocks(v), BW=42520, LB=7600, HV=BW/2-LB, o=''; PID=0; TID=0;
    B.forEach(function(b){
      if(b.t==='no') o+=hp(b.s,22,11);
      else if(b.t==='appr') o+=htable([{h:1500,c:b.cols.map(function(c){return {s:c,fill:1};})},{h:3600,c:b.cols.map(function(){return {s:''};})}],b.cols.map(function(){return 4400;}),21);
      else if(b.t==='title') o+=hp(FM.t,20,8)+hp('',20,0);
      else if(b.t==='sub') o+=hp(b.s,22,7);
      else if(b.t==='kv') o+=htable(b.rows.map(function(r){ return {h:2000,c:r.length>2?[{s:r[0],fill:1},{s:r[1]},{s:r[2],fill:1},{s:r[3]}]:[{s:r[0],fill:1},{s:r[1],span:3}]}; }),[LB,HV,LB,HV]);
      else if(b.t==='box') o+=htable([{h:(b.min||3)*1300+600,c:[{s:b.h,fill:1},{s:b.s,top:1}]}],[LB,BW-LB]);
      else if(b.t==='amt') o+=htable([{h:2600,c:[{s:b.h,fill:1},{s:b.s,cp:10}]}],[LB,BW-LB]);
      else if(b.t==='grid'){ var ws=ints(gridW(b,BW),BW), rows=[{h:1800,c:b.cols.map(function(c){return {s:c[0],fill:1};})}];
        for(var r=0;r<b.rows;r++) rows.push({h:1700,c:ws.map(function(){return {s:''};})});
        if(b.total){ var k=Math.max(1,b.cols.length-3); rows.push({h:1800,c:[{s:b.total,fill:1,span:k}].concat(ws.slice(k).map(function(){return {s:''};}))}); }
        o+=htable(rows,ws); }
      else if(b.t==='list') b.items.forEach(function(it){ o+=hp(it,0,9); });
      else if(b.t==='p') o+=hp(b.s,b.align==='center'?20:0,9);
      else if(b.t==='gap'){ for(var g=0;g<Math.max(1,Math.round(b.h/40));g++) o+=hp('',0,0); }
      else if(b.t==='date') o+=hp('',20,0)+hp(b.s||'        년        월        일',20,9)+hp('',20,0);
      else if(b.t==='to') o+=hp(b.s,22,10);
      else if(b.t==='sign') b.rows.forEach(function(r,i){ var tail=b.co?(i===b.seal?'   (인)':''):'   (서명 또는 인)'; o+=hp(r[0]+' :  '+(r[1]||'              ')+tail,21,9); });
    });
    return o;
  }
  function hwpxBlob(){ return Promise.all([load('zip'),getSkel()]).then(function(a){ var sk=a[1], z=new window.JSZip(), sec=sk.secHead+hwpxXml()+'</hs:sec>';
    sk.order.forEach(function(n){ if(n==='mimetype') z.file(n,'application/hwp+zip',{compression:'STORE'}); else if(n==='Contents/section0.xml') z.file(n,sec); else if(n==='Preview/PrvText.txt') z.file(n,plain()); else if(sk.files[n]!=null) z.file(n,sk.files[n]); });
    return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/hwp+zip'}); }); }

  // ---------- 엑셀(XLSX) ----------
  var COLS='ABCDEFGH';
  function xlsxXml(){
    var v=vals(), B=FM.blocks(v), R=[], MG=[];
    function row(h,cells){ R.push({h:h,c:cells}); }
    function put(cells,r){ // cells: [{c:0,span:n,s:'',st:n}]
      var out=[]; cells.forEach(function(cl){ for(var i=0;i<(cl.span||1);i++) out.push({c:cl.c+i,s:i?'':cl.s,st:cl.st}); if((cl.span||1)>1) MG.push(COLS[cl.c]+r+':'+COLS[cl.c+cl.span-1]+r); }); return out; }
    function lines(s,per){ return Math.max(1,String(s||'').split('\n').reduce(function(a,l){return a+Math.max(1,Math.ceil(l.length/per));},0)); }
    B.forEach(function(b){ var r=R.length+1;
      if(b.t==='no') row(16,put([{c:0,span:8,s:b.s,st:10}],r));
      else if(b.t==='appr'){ var n=b.cols.length, s0=8-n; row(20,put(b.cols.map(function(c,i){return {c:s0+i,s:c,st:2};}),r)); row(46,put(b.cols.map(function(c,i){return {c:s0+i,s:'',st:1};}),r+1)); }
      else if(b.t==='title'){ row(40,put([{c:0,span:8,s:FM.t,st:3}],r)); row(8,[]); }
      else if(b.t==='sub') row(22,put([{c:0,span:8,s:b.s,st:4}],r));
      else if(b.t==='kv') b.rows.forEach(function(rw,i){ var rr=R.length+1; row(Math.max(24,lines(rw[1],rw.length>2?18:60)*16+8),put(rw.length>2?[{c:0,s:rw[0],st:2},{c:1,span:3,s:rw[1],st:1},{c:4,s:rw[2],st:2},{c:5,span:3,s:rw[3],st:1}]:[{c:0,s:rw[0],st:2},{c:1,span:7,s:rw[1],st:1}],rr)); });
      else if(b.t==='box') row(Math.max((b.min||3)*16+10,lines(b.s,60)*16+10),put([{c:0,s:b.h,st:2},{c:1,span:7,s:b.s,st:8}],r));
      else if(b.t==='amt') row(30,put([{c:0,s:b.h,st:2},{c:1,span:7,s:b.s,st:9}],r));
      else if(b.t==='grid'){ var n2=b.cols.length; function gc(i,s,st){ return {c:i,span:i===n2-1?8-i:1,s:s,st:st}; }
        row(22,put(b.cols.map(function(c,i){return gc(i,c[0],2);}),r));
        for(var k=0;k<b.rows;k++){ var rr=R.length+1; row(21,put(b.cols.map(function(c,i){return gc(i,'',1);}),rr)); }
        if(b.total){ var rr2=R.length+1, t3=Math.max(1,n2-3), cs=[{c:0,span:t3,s:b.total,st:2}]; for(var i=t3;i<n2;i++) cs.push(gc(i,'',1)); row(22,put(cs,rr2)); } }
      else if(b.t==='list') b.items.forEach(function(it){ var rr=R.length+1; row(lines(it,70)*16+4,put([{c:0,span:8,s:it,st:7}],rr)); });
      else if(b.t==='p') row(lines(b.s,70)*16+6,put([{c:0,span:8,s:b.s,st:b.align==='center'?5:7}],r));
      else if(b.t==='gap') row(Math.max(6,Math.round(b.h/4)),[]);
      else if(b.t==='date') row(30,put([{c:0,span:8,s:b.s||'        년        월        일',st:5}],r));
      else if(b.t==='to') row(26,put([{c:0,span:8,s:b.s,st:4}],r));
      else if(b.t==='sign') b.rows.forEach(function(rw,i){ var rr=R.length+1, tail=b.co?(i===b.seal?'   (인)':''):'   (서명 또는 인)'; row(22,put([{c:0,span:8,s:rw[0]+' :  '+(rw[1]||'              ')+tail,st:6}],rr)); });
    });
    var sd=R.map(function(rw,i){ return '<row r="'+(i+1)+'" ht="'+rw.h+'" customHeight="1">'+rw.c.map(function(c){ var ref=COLS[c.c]+(i+1); return c.s?'<c r="'+ref+'" s="'+c.st+'" t="inlineStr"><is><t xml:space="preserve">'+x(c.s)+'</t></is></c>':'<c r="'+ref+'" s="'+c.st+'"/>'; }).join('')+'</row>'; }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="16.5"/><cols><col min="1" max="8" width="11.5" customWidth="1"/></cols><sheetData>'+sd+'</sheetData>'
      +(MG.length?'<mergeCells count="'+MG.length+'">'+MG.map(function(m){return '<mergeCell ref="'+m+'"/>';}).join('')+'</mergeCells>':'')
      +'<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>';
  }
  function xlsxBlob(){ return load('zip').then(function(){ var z=new window.JSZip(), B1='<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
    function xf(f,fi,b,h,vv,w){ return '<xf numFmtId="0" fontId="'+f+'" fillId="'+fi+'" borderId="'+b+'" xfId="0"'+(f?' applyFont="1"':'')+(fi?' applyFill="1"':'')+(b?' applyBorder="1"':'')+' applyAlignment="1"><alignment'+(h?' horizontal="'+h+'"':'')+' vertical="'+(vv||'center')+'"'+(w?' wrapText="1"':'')+'/></xf>'; }
    var X=[xf(0,0,0),xf(0,0,1,'left','center',1),xf(1,2,1,'center','center',1),xf(2,0,0,'center'),xf(1,0,0,'left'),xf(0,0,0,'center','center',1),xf(0,0,0,'right'),xf(0,0,0,'left','center',1),xf(0,0,1,'left','top',1),xf(1,0,1,'left'),xf(3,0,0,'left')];
    var font=function(b,sz){ return '<font>'+(b?'<b/>':'')+'<sz val="'+sz+'"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>'; };
    z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+x(FM.nm)+'" sheetId="1" r:id="rId1"/></sheets></workbook>');
    z.file('xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    z.file('xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4">'+font(0,11)+font(1,11)+font(1,20)+font(0,9)+'</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'+B1+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+X.length+'">'+X.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    z.file('xl/worksheets/sheet1.xml',xlsxXml());
    return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); }); }

  // ---------- 저장 ----------
  function fileBase(){ if(OV) return FM.nm+'_빈양식'; var v=vals(), who=v.name||v.db_name||v.p_name||v.s_name||''; return FM.nm+(who?'_'+who.replace(/[\\\/:*?"<>|\s]/g,''):'')+'_'+(v.date||today()).replace(/-/g,''); }
  function need(){ var miss=ALL.filter(function(f){return f.req&&!String($('df-'+f.k).value||'').trim();}); if(miss.length){ msg('먼저 채워 주세요: '+miss.map(function(f){return f.e||f.l;}).join(', '),true); $('df-'+miss[0].k).focus(); return false; } return true; }
  function pdfBlob(){ draw(); var url=cv.toDataURL('image/jpeg',0.93), nm=fileBase(), cr='도구박스 '+FM.nm+' (dogubox.kr)'; return load('lib').then(function(){ var P=window.PDFLib; return P.PDFDocument.create().then(function(doc){ return doc.embedJpg(url).then(function(img){ var pg=doc.addPage([595.28,841.89]); pg.drawImage(img,{x:0,y:0,width:595.28,height:841.89}); doc.setTitle(nm); doc.setCreator(cr); return doc.save(); }); }); }).then(function(b){ return new Blob([b],{type:'application/pdf'}); }); }
  function dl(blob,name){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500); }
  var MAKE={pdf:pdfBlob,docx:docxBlob,hwpx:hwpxBlob,xlsx:xlsxBlob}, LBL={pdf:'PDF',docx:'워드',hwpx:'한글',xlsx:'엑셀'}, BUSY=false;
  function withDoc(fm,fn){ var f0=FM,o0=OV,s0=sealMode; FM=fm; OV=blankV(fm); sealMode='none'; function back(){ FM=f0; OV=o0; sealMode=s0; if(!MODE) draw(); }
    return Promise.resolve().then(fn).then(function(r){ back(); return r; },function(e){ back(); throw e; }); }
  document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('[data-blank]'); if(!b||BUSY) return; var fm=FORMS[b.getAttribute('data-blank')], fmt=b.getAttribute('data-fmt'); if(!fm||!MAKE[fmt]) return;
    BUSY=true; b.disabled=true; MSGEL=b.closest('[data-msg]')?document.getElementById(b.closest('[data-msg]').getAttribute('data-msg')):null; msg(fm.nm+' 빈 양식('+LBL[fmt]+') 만드는 중…');
    withDoc(fm,function(){ return MAKE[fmt]().then(function(bl){ dl(bl,fm.nm+'_빈양식.'+fmt); }); })
      .then(function(){ msg(fm.nm+' 빈 양식('+LBL[fmt]+')을 저장했습니다.'+(fmt==='hwpx'?' 한글 2014 이후 버전에서 열립니다.':'')); },function(){ msg('파일을 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.',true); })
      .then(function(){ BUSY=false; b.disabled=false; MSGEL=null; }); });
  if(MODE) return;
  function act(id,fn,ok,bad){ $(id).addEventListener('click',function(){ var b=this; if(BUSY||!need()) return; b.disabled=true; Promise.resolve().then(fn).then(function(){msg(ok);},function(){msg(bad,true);}).then(function(){b.disabled=false;}); }); }
  act('df-pdf',function(){ return pdfBlob().then(function(bl){dl(bl,fileBase()+'.pdf');}); },'PDF를 저장했습니다.','PDF를 만들지 못했습니다. 인터넷 연결을 확인하세요.');
  act('df-hwpx',function(){ return hwpxBlob().then(function(bl){dl(bl,fileBase()+'.hwpx');}); },'한글(HWPX) 파일을 저장했습니다. 한글 2014 이후 버전에서 열립니다.','한글 파일을 만들지 못했습니다. 인터넷 연결을 확인하세요.');
  act('df-docx',function(){ return docxBlob().then(function(bl){dl(bl,fileBase()+'.docx');}); },'워드(DOCX) 파일을 저장했습니다.','워드 파일을 만들지 못했습니다. 인터넷 연결을 확인하세요.');
  act('df-xlsx',function(){ return xlsxBlob().then(function(bl){dl(bl,fileBase()+'.xlsx');}); },'엑셀(XLSX) 파일을 저장했습니다.','엑셀 파일을 만들지 못했습니다. 인터넷 연결을 확인하세요.');
  act('df-png',function(){ draw(); return new Promise(function(res){ cv.toBlob(function(bl){ dl(bl,fileBase()+'.png'); res(); },'image/png'); }); },'이미지를 저장했습니다.','이미지를 만들지 못했습니다.');
  $('df-print').addEventListener('click',function(){ if(!need()) return; draw(); var url=cv.toDataURL('image/png'), f=document.createElement('iframe'); f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    var dd=f.contentWindow.document; dd.open(); dd.write('<!doctype html><html><head><title>'+fileBase()+'</title><style>@page{size:A4;margin:0}html,body{margin:0}img{width:210mm;height:297mm;display:block}</style></head><body><img src="'+url+'"></body></html>'); dd.close();
    var im=dd.querySelector('img'); var go=function(){ f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function(){f.remove();},2000); }; if(im.complete) setTimeout(go,100); else im.onload=go; });

  // ---------- 입력 이벤트 ----------
  $('df-seal').addEventListener('click',function(e){ var bt=e.target.closest('button'); if(!bt) return; this.querySelectorAll('button').forEach(function(z){z.setAttribute('aria-pressed',z===bt?'true':'false');}); sealMode=bt.getAttribute('data-v'); $('df-seal-file').hidden=sealMode!=='upload'; redraw(); });
  $('df-seal-file').addEventListener('change',function(){ var f=this.files&&this.files[0]; if(!f||!/^image\//.test(f.type)) return; var u=URL.createObjectURL(f), im=new Image(); im.onload=function(){sealImg=im; redraw();}; im.src=u; });
  root.addEventListener('input',function(e){ var t=e.target; t.classList.remove('df-load');
    var f=ALL.filter(function(z){return 'df-'+z.k===t.id;})[0];
    if(f&&f.type==='money'){ var n=String(t.value).replace(/[^\d]/g,''); t.value=n?(+n).toLocaleString('ko-KR'):''; }
    if(f&&f.brn){ var bv=brnFmt(t.value); if(bv!==t.value) t.value=bv; }
    if(t.id&&/^df-co_/.test(t.id)) saveCo(); redraw(); });
  root.addEventListener('change',function(e){ if(e.target.id==='df-remember') saveCo(); redraw(); });
  draw(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(draw);
})();
