/* 도구박스 문서형 서식 엔진: 사직서·차용증·위임장·재직증명서·경력증명서·휴가신청서·경위서 (브라우저 전용, 입력 내용은 서버로 보내지 않음) */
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
        return L([{t:'title'},{t:'amt',h:'빌린 금액',s:'금 '+hangul(a)+'원정 (₩'+won(a)+')'},{t:'gap',h:24},
        {t:'sub',s:'채권자 (빌려준 사람)'},{t:'kv',rows:[['성명',v.cr_name,'생년월일',dKo(v.cr_birth)],['주소',v.cr_addr],['연락처',v.cr_tel]]},{t:'gap',h:18},
        {t:'sub',s:'채무자 (빌린 사람)'},{t:'kv',rows:[['성명',v.db_name,'생년월일',dKo(v.db_birth)],['주소',v.db_addr],['연락처',v.db_tel]]},{t:'gap',h:24},
        {t:'list',items:it},{t:'gap',h:10},{t:'p',s:'위 내용을 확인하고 차용증 2부를 작성하여 채권자와 채무자가 1부씩 보관합니다.',size:25},
        {t:'gap',h:40},{t:'date',s:dKo(v.date)},{t:'gap',h:30},
        {t:'sign',rows:[['채권자',v.cr_name],['채무자',v.db_name]],seal:1}]); }},
    poa:{nm:'위임장',t:'위   임   장',seal:'person',
      sec:[{h:'1. 맡기는 사람 (위임인)',f:[{k:'p_name',l:'성명',e:'위임인 성명',h:1,req:1},{k:'p_birth',l:'생년월일',type:'date',h:1},{k:'p_addr',l:'주소'},{k:'p_tel',l:'연락처',h:1}]},
           {h:'2. 맡는 사람 (수임인·대리인)',f:[{k:'a_name',l:'성명',e:'대리인 성명',h:1,req:1},{k:'a_birth',l:'생년월일',type:'date',h:1},{k:'a_addr',l:'주소'},{k:'a_tel',l:'연락처',h:1},{k:'a_rel',l:'위임인과의 관계',h:1,ph:'예: 배우자, 직원'}]},
           {h:'3. 맡기는 일',f:[{k:'task',l:'위임 내용',type:'textarea',req:1,ph:'예: ○○구청 주민등록표 등본 발급 신청 및 수령'},{k:'org',l:'제출처',h:1,ph:'예: ○○구청'},{k:'date',l:'작성일',type:'date',h:1,def:today}]}],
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
           {h:'2. 휴가 내용',f:[{k:'kind',l:'휴가 종류',type:'select',h:1,opt:['연차','반차(오전)','반차(오후)','병가','경조사 휴가','공가','기타']},{k:'days',l:'일수(비우면 자동)',type:'num',h:1,ph:'주말 빼고 자동 계산'},{k:'start',l:'시작일',type:'date',h:1,def:today},{k:'end',l:'종료일',type:'date',h:1,def:today},{k:'reason',l:'사유',type:'textarea',ph:'예: 개인 용무 / 병가는 회사가 요구하는 범위만 적으세요'},{k:'contact',l:'비상 연락처',h:1},{k:'sub',l:'업무 대행자',h:1},{k:'appr',l:'결재란(쉼표로 구분, 비우면 없음)',h:1,def:'담당,팀장,대표'},{k:'date',l:'신청일',type:'date',h:1,def:today}]}],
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
        {t:'to',s:(v.co?v.co+' ':'')+'대표이사 귀하'}]); }}
  };
  var K=root.getAttribute('data-form'), FM=FORMS[K]; if(!FM) return;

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
   +'#yh-df .df-msg{font-size:13.5px;min-height:1.3em;margin-top:8px;color:#0a7a3d}#yh-df .df-msg.bad{color:#b42318}#yh-df .df-warn{font-size:13px;color:#b42318;margin-top:6px}'
   +'#yh-df .df-note{font-size:12.5px;color:var(--muted);margin-top:8px}#yh-df [hidden]{display:none!important}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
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
  var sealOpt=FM.seal==='company'?[['auto','상호로 직인 자동'],['upload','직인 올리기'],['none','없음']]:[['none','없음 (직접 서명)'],['auto','이름으로 도장'],['upload','도장·서명 올리기']];
  H+='<div class="df-card"><h2 class="df-h">'+(FM.sec.length+1)+'. 확인하고 저장</h2>'
    +'<label>'+(FM.seal==='company'?'회사 직인':(FM.sealLabel||'도장·서명'))+'</label><div class="yh-seg" id="df-seal">'+sealOpt.map(function(o,i){return '<button type="button" data-v="'+o[0]+'" aria-pressed="'+(i?'false':'true')+'">'+o[1]+'</button>';}).join('')+'</div>'
    +'<input id="df-seal-file" type="file" accept="image/*" hidden style="margin-top:8px;font-size:13px"><div class="df-warn" id="df-warn" role="status"></div>'
    +'<div class="df-prev" style="margin-top:12px"><canvas id="df-cv" width="1654" height="2339" role="img" aria-label="'+esc(FM.nm)+' 미리보기"></canvas></div>'
    +'<div class="df-act"><button type="button" class="yh-btn" id="df-pdf">PDF 다운로드</button><button type="button" class="yh-btn g" id="df-docx">워드(DOCX)</button><button type="button" class="yh-btn g" id="df-png">이미지(PNG)</button><button type="button" class="yh-btn g" id="df-print">인쇄</button></div>'
    +'<div class="df-msg" id="df-msg" role="status"></div><p class="df-note">입력한 내용은 이 브라우저 안에서만 처리하고 서버로 보내지 않습니다. 워드 파일에는 도장 그림이 들어가지 않으니 출력 후 날인하세요.</p></div>';
  root.innerHTML=H; root.style.minHeight='';
  var $=function(id){return document.getElementById(id);};
  var ALL=[]; FM.sec.forEach(function(s){ALL=ALL.concat(s.f);});
  ALL.forEach(function(f){ var e=$('df-'+f.k); if(f.def!=null&&f.type!=='check') e.value=typeof f.def==='function'?f.def():f.def; });
  function vals(){ var v={}; ALL.forEach(function(f){ var e=$('df-'+f.k); v[f.k]=f.type==='check'?e.checked:String(e.value||'').trim(); }); return v; }
  function msg(t,bad){var m=$('df-msg'); m.className='df-msg'+(bad?' bad':''); m.textContent=t;}

  // ---------- 회사 정보 (견적서와 같은 저장값) ----------
  var MEKEY='dgb_qt_me', MAP={co_name:'name',co_ceo:'ceo',co_no:'no',co_addr:'addr',co_tel:'tel'};
  if(FM.seal==='company'){ try{ var me=JSON.parse(localStorage.getItem(MEKEY)||'null'); if(me){ var n=0; Object.keys(MAP).forEach(function(k){ if(me[MAP[k]]){ $('df-'+k).value=me[MAP[k]]; $('df-'+k).classList.add('df-load'); n++; } }); if(n){ $('df-remember').checked=true; $('df-co-note').textContent='이 기기에 저장한 우리 회사 정보를 불러왔습니다.'; } } }catch(e){} }
  function saveCo(){ if(FM.seal!=='company') return; try{ if($('df-remember').checked){ var me=JSON.parse(localStorage.getItem(MEKEY)||'{}')||{}; Object.keys(MAP).forEach(function(k){ me[MAP[k]]=$('df-'+k).value.trim(); }); localStorage.setItem(MEKEY,JSON.stringify(me)); } else localStorage.removeItem(MEKEY); }catch(e){} }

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
  var cv=$('df-cv'), ctx=cv.getContext('2d'), W=1654, HH=2339, M=150, CW=W-2*M, FONT='"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', S=1;
  function F(px,w){ctx.font=(w||'400')+' '+Math.round(px*S)+'px '+FONT;}
  function tw(s){return ctx.measureText(s).width;}
  function txt(s,x,y,px,w,al){ F(px,w); ctx.textAlign=al||'left'; ctx.fillText(String(s==null?'':s),x,y); }
  function wrap(s,maxW,px,w){ F(px,w); var out=[]; String(s==null?'':s).split(/\n/).forEach(function(line){ var cur=''; Array.from(line).forEach(function(ch){ if(tw(cur+ch)>maxW&&cur){out.push(cur);cur=ch;} else cur+=ch; }); out.push(cur); }); return out; }
  function rect(x,y,w,h,fill){ if(fill){ctx.fillStyle=fill; ctx.fillRect(x,y,w,h); ctx.fillStyle='#111';} ctx.strokeRect(x,y,w,h); }
  function draw(){
    var v=vals(), B=FM.blocks(v), warn=FM.warn?FM.warn(v):''; $('df-warn').textContent=warn;
    for(S=1.32;S>=0.7;S-=0.04){ if(paint(v,B,false)<=HH-150) break; }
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
      else if(b.t==='list'){ y+=10*S; b.items.forEach(function(it){ var m=it.match(/^(\d+\.\s)(.*)$/), pre=m?m[1]:'', body=m?m[2]:it; F(26); var pw=tw(pre); var ls=wrap(body,CW-pw-10,26); ls.forEach(function(t,i){ if(!i) txt(pre,M,y+34*S,26,'400'); txt(t,M+pw,y+34*S,26,'400'); y+=42*S; }); y+=6*S; }); }
      else if(b.t==='p'){ var px=b.size||28, ls2=wrap(b.s,CW,px); ls2.forEach(function(t){ txt(t,b.align==='center'?W/2:M,y+px*1.2*S,px,'400',b.align==='center'?'center':'left'); y+=px*1.6*S; }); }
      else if(b.t==='gap'){ y+=b.h*S; }
      else if(b.t==='date'){ txt(b.s||'      년      월      일',W/2,y+32*S,30,'500','center'); y+=56*S; }
      else if(b.t==='to'){ txt(b.s,M,y+36*S,34,'700'); y+=56*S; }
      else if(b.t==='sign'){ var x0=W-M-(b.co?760:600), lw2=b.co?250:150;
        b.rows.forEach(function(r,i){ var last=(b.co?i===b.seal:true), tail=b.co?(i===b.seal?'(인)':''):(sealMode==='none'?'(서명 또는 인)':'(인)');
          txt(r[0],x0,y+34*S,26,'600'); var vmax=W-M-x0-lw2-(tail?tw(tail)+40:0); F(28,'500'); var vv=String(r[1]||''); while(vv.length>1&&tw(vv)>vmax) vv=vv.slice(0,-1);
          txt(vv,x0+lw2,y+34*S,28,'500'); if(tail){ txt(tail,W-M,y+34*S,26,'400','right'); if(i===(b.co?b.seal:b.seal)&&sealMode!=='none'){ F(26); sealAt={x:W-M-tw(')')-tw('인')/2,y:y+24*S,name:b.co?v.co_name:r[1]}; } }
          y+=(b.co?50:62)*S; }); }
    });
    if(real&&sealAt){ var sl=sealMode==='auto'?autoSeal(sealAt.name,360):sealMode==='upload'?uploadedSeal():null; if(sl){ var sz=(FM.seal==='company'?118:96)*S; ctx.save(); ctx.globalAlpha=.9; ctx.drawImage(sl,sealAt.x-sz/2,sealAt.y-sz/2,sz,sz); ctx.restore(); } }
    return y;
  }
  var drawT=0; function redraw(){ clearTimeout(drawT); drawT=setTimeout(draw,60); }

  // ---------- 워드(DOCX) ----------
  function x(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function run(s,o){ o=o||{}; var rp='<w:rPr>'+(o.b?'<w:b/>':'')+(o.sz?'<w:sz w:val="'+o.sz+'"/><w:szCs w:val="'+o.sz+'"/>':'')+'</w:rPr>';
    return String(s==null?'':s).split('\n').map(function(t,i){ return (i?'<w:r><w:br/></w:r>':'')+'<w:r>'+rp+'<w:t xml:space="preserve">'+x(t)+'</w:t></w:r>'; }).join(''); }
  function para(s,o){ o=o||{}; return '<w:p><w:pPr>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':'')+'<w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?120:o.after)+'"/></w:pPr>'+run(s,o)+'</w:p>'; }
  function cell(s,w,o){ o=o||{}; return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(o.span?'<w:gridSpan w:val="'+o.span+'"/>':'')+(o.fill?'<w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>':'')+'<w:vAlign w:val="center"/></w:tcPr>'+para(s,{jc:o.fill?'center':'left',b:o.fill,after:0})+'</w:tc>'; }
  var BRD='<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(function(k){return '<w:'+k+' w:val="single" w:sz="8" w:space="0" w:color="333333"/>';}).join('')+'</w:tblBorders>';
  function table(rows,grid,o){ o=o||{}; return '<w:tbl><w:tblPr><w:tblW w:w="'+grid.reduce(function(a,b){return a+b;},0)+'" w:type="dxa"/>'+(o.jc?'<w:jc w:val="'+o.jc+'"/>':'')+BRD+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+grid.map(function(g){return '<w:gridCol w:w="'+g+'"/>';}).join('')+'</w:tblGrid>'+rows.join('')+'</w:tbl>'+para('',{after:0}); }
  function tr(cells,h){ return '<w:tr>'+(h?'<w:trPr><w:trHeight w:val="'+h+'"/></w:trPr>':'')+cells.join('')+'</w:tr>'; }
  function docxXml(){
    var v=vals(), B=FM.blocks(v), TW=9638, LB=1700, out='';
    B.forEach(function(b){
      if(b.t==='no') out+=para(b.s,{sz:18});
      else if(b.t==='appr'){ var w=1100; out+=table([tr(b.cols.map(function(c){return cell(c,w,{fill:1});})),tr(b.cols.map(function(){return cell('',w);}),900)],b.cols.map(function(){return w;}),{jc:'right'}); }
      else if(b.t==='title') out+=para(FM.t,{jc:'center',b:1,sz:44,before:200,after:400});
      else if(b.t==='sub') out+=para(b.s,{b:1,sz:23,before:120,after:80});
      else if(b.t==='kv'){ var hv=TW/2-LB; out+=table(b.rows.map(function(r){ return r.length>2?tr([cell(r[0],LB,{fill:1}),cell(r[1],hv),cell(r[2],LB,{fill:1}),cell(r[3],hv)]):tr([cell(r[0],LB,{fill:1}),cell(r[1],TW-LB,{span:3})]); }),[LB,hv,LB,hv]); }
      else if(b.t==='box') out+=table([tr([cell(b.h,LB,{fill:1}),cell(b.s,TW-LB)],(b.min||3)*420)],[LB,TW-LB]);
      else if(b.t==='amt') out+=table([tr([cell(b.h,LB,{fill:1}),'<w:tc><w:tcPr><w:tcW w:w="'+(TW-LB)+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+para(b.s,{b:1,sz:26,after:0})+'</w:tc>'],700)],[LB,TW-LB]);
      else if(b.t==='list') b.items.forEach(function(it){ out+='<w:p><w:pPr><w:spacing w:after="100"/><w:ind w:left="360" w:hanging="360"/></w:pPr>'+run(it)+'</w:p>'; });
      else if(b.t==='p') out+=para(b.s,{jc:b.align==='center'?'center':'both',after:160});
      else if(b.t==='gap') out+=para('',{after:Math.round(b.h*2)});
      else if(b.t==='date') out+=para(b.s||'      년      월      일',{jc:'center',sz:24,after:300});
      else if(b.t==='to') out+=para(b.s,{b:1,sz:28,before:200});
      else if(b.t==='sign') b.rows.forEach(function(r,i){ var tail=b.co?(i===b.seal?'   (인)':''):'   (서명 또는 인)'; out+=para(r[0]+' :  '+(r[1]||'')+tail,{jc:'right',sz:24,after:120}); });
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

  // ---------- 저장 ----------
  function fileBase(){ var v=vals(), who=v.name||v.db_name||v.p_name||''; return FM.nm+(who?'_'+who.replace(/[\\\/:*?"<>|\s]/g,''):'')+'_'+(v.date||today()).replace(/-/g,''); }
  function need(){ var miss=ALL.filter(function(f){return f.req&&!String($('df-'+f.k).value||'').trim();}).map(function(f){return f.e||f.l;}); if(miss.length){ msg('먼저 채워 주세요: '+miss.join(', '),true); $('df-'+ALL.filter(function(f){return f.req&&!String($('df-'+f.k).value||'').trim();})[0].k).focus(); return false; } return true; }
  function pdfBlob(){ draw(); return load('lib').then(function(){ var P=window.PDFLib; return P.PDFDocument.create().then(function(doc){ return doc.embedJpg(cv.toDataURL('image/jpeg',0.93)).then(function(img){ var pg=doc.addPage([595.28,841.89]); pg.drawImage(img,{x:0,y:0,width:595.28,height:841.89}); doc.setTitle(fileBase()); doc.setCreator('도구박스 '+FM.nm+' (dogubox.kr)'); return doc.save(); }); }); }).then(function(b){ return new Blob([b],{type:'application/pdf'}); }); }
  function dl(blob,name){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500); }
  function act(id,fn,ok,bad){ $(id).addEventListener('click',function(){ var b=this; if(!need()) return; b.disabled=true; Promise.resolve().then(fn).then(function(){msg(ok);},function(){msg(bad,true);}).then(function(){b.disabled=false;}); }); }
  act('df-pdf',function(){ return pdfBlob().then(function(bl){dl(bl,fileBase()+'.pdf');}); },'PDF를 저장했습니다.','PDF를 만들지 못했습니다. 인터넷 연결을 확인하세요.');
  act('df-docx',function(){ return docxBlob().then(function(bl){dl(bl,fileBase()+'.docx');}); },'워드(DOCX) 파일을 저장했습니다. 한글(HWP)에서도 열 수 있습니다.','워드 파일을 만들지 못했습니다. 인터넷 연결을 확인하세요.');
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
