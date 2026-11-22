/* 도구박스 업무 서식 공통 엔진: 견적서·거래명세서·발주서 (브라우저 전용) */
(function(){
  var root=document.getElementById('yh-qt'); if(!root) return;
  // 2026-11-03 견적서·거래명세서·발주서 공통 엔진 (data-doc으로 문서 종류 선택)
  var DOCS={quote:{t:'견   적   서',nm:'견적서',noL:'견적번호',dL:'견 적 일',dL2:'견적일',pre:'Q-',say:'아래와 같이 견적합니다.',side:'공급자',folder:'도구박스 견적서'},
    statement:{t:'거 래 명 세 서',nm:'거래명세서',noL:'문서번호',dL:'거 래 일',dL2:'거래일',pre:'T-',say:'아래와 같이 공급(거래)합니다.',side:'공급자',folder:'도구박스 거래명세서',sign:true},
    order:{t:'발   주   서',nm:'발주서',noL:'발주번호',dL:'발 주 일',dL2:'발주일',pre:'PO-',say:'아래와 같이 발주합니다.',side:'발주자',folder:'도구박스 발주서'}};
  var D=DOCS[root.getAttribute('data-doc')]||DOCS.quote;
  function lab(id){var l=root.querySelector('label[for="'+id+'"]'); return l?l.textContent.replace(/\s*\(.*\)\s*$/,'').trim():'';}
  function val(id){var e=$(id); return e?e.value.trim():'';}
  var $=function(id){return document.getElementById(id);};
  var GCID='484974459105-rpu35njh0prfbsb8i86ppulhem5e0ie1.apps.googleusercontent.com';
  var CDN={
    tess:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    tworker:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
    tcore:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    tlang:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/kor@1.0.0/4.0.0_best_int',
    pdfjs:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfw:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    lib:'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
    xlsx:'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    gis:'https://accounts.google.com/gsi/client'
  };
  var loading={}, SRI={'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js': 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e', 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js': 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F'};
  function load(k){ if(!loading[k]) loading[k]=new Promise(function(res,rej){var s=document.createElement('script'); s.src=CDN[k]; if(SRI[CDN[k]]){s.integrity=SRI[CDN[k]]; s.crossOrigin='anonymous';} s.async=true; s.onload=res; s.onerror=function(){loading[k]=null; rej(new Error('LOAD_'+k));}; document.head.appendChild(s);}); return loading[k]; }
  var st={seal:'auto',vat:'ex'}, sealImg=null;
  function msg(t,bad,html){var m=$('qt-msg'); m.className='qt-msg'+(bad?' bad':''); if(html) m.innerHTML=t; else m.textContent=t;}

  // ---------- 숫자·금액 ----------
  function num(v){v=String(v==null?'':v).replace(/[^\d.\-]/g,''); var n=parseFloat(v); return isFinite(n)?n:0;}
  function won(n){return (Math.round(n)||0).toLocaleString('ko-KR');}
  function hangul(n){
    n=Math.floor(Math.abs(n)); if(!n) return '영';
    var d='영일이삼사오육칠팔구', u=['','십','백','천'], b=['','만','억','조','경'], s='', g=0;
    while(n>0){ var part=n%10000; n=Math.floor(n/10000);
      if(part){ var t=''; for(var i=0;i<4;i++){var x=Math.floor(part/Math.pow(10,i))%10; if(x) t=d[x]+u[i]+t;} s=t+b[g]+s; }
      g++; }
    return s;
  }
  function brnDigits(v){return String(v||'').replace(/\D/g,'').slice(0,10);}
  function brnFmt(v){var d=brnDigits(v); return d.length>5?d.slice(0,3)+'-'+d.slice(3,5)+'-'+d.slice(5):d.length>3?d.slice(0,3)+'-'+d.slice(3):d;}
  function brnOk(d){ if(!/^\d{10}$/.test(d)) return false; var w=[1,3,7,1,3,7,1,3,5], s=0; for(var i=0;i<9;i++) s+=(+d[i])*w[i]; s+=Math.floor((+d[8])*5/10); return (10-s%10)%10===+d[9]; }

  // ---------- 품목 ----------
  function addRow(v){
    v=v||{}; var tr=document.createElement('tr');
    tr.innerHTML='<td class="c-name"><input type="text" class="r-name" maxlength="60" placeholder="품명" aria-label="품명"></td>'
      +'<td class="c-spec"><input type="text" class="r-spec" maxlength="30" placeholder="규격" aria-label="규격"></td>'
      +'<td class="c-qty"><input type="text" class="r-qty num" inputmode="decimal" placeholder="수량" aria-label="수량"></td>'
      +'<td class="c-price"><input type="text" class="r-price num" inputmode="numeric" placeholder="단가" aria-label="단가"></td>'
      +'<td class="c-amt amt r-amt">0</td>'
      +'<td class="c-note"><input type="text" class="r-note" maxlength="30" placeholder="비고" aria-label="비고"></td>'
      +'<td class="c-x"><button type="button" class="qt-del" aria-label="이 줄 지우기" title="지우기">×</button></td>';
    tr.querySelector('.r-name').value=v.name||''; tr.querySelector('.r-spec').value=v.spec||'';
    tr.querySelector('.r-qty').value=v.qty||''; tr.querySelector('.r-price').value=v.price?won(v.price):''; tr.querySelector('.r-note').value=v.note||'';
    $('qt-rows').appendChild(tr);
  }
  function items(){
    return Array.prototype.map.call($('qt-rows').rows,function(tr){
      var q=num(tr.querySelector('.r-qty').value), p=num(tr.querySelector('.r-price').value), amt=q*p, sup, tax;
      if(st.vat==='in'){ sup=Math.round(amt/1.1); tax=Math.round(amt)-sup; }
      else if(st.vat==='free'){ sup=Math.round(amt); tax=0; }
      else { sup=Math.round(amt); tax=Math.floor(sup*0.1); }
      return {tr:tr,name:tr.querySelector('.r-name').value.trim(),spec:tr.querySelector('.r-spec').value.trim(),qty:q,qtyTxt:tr.querySelector('.r-qty').value.trim(),price:p,sup:sup,tax:tax,note:tr.querySelector('.r-note').value.trim()};
    }).filter(function(r){return r.name||r.qty||r.price;});
  }
  function totals(list){ var s=0,t=0; list.forEach(function(r){s+=r.sup;t+=r.tax;}); return {sup:s,tax:t,tot:s+t}; }
  function refreshSums(){
    var list=items();
    Array.prototype.forEach.call($('qt-rows').rows,function(tr){ var r=list.filter(function(x){return x.tr===tr;})[0]; tr.querySelector('.r-amt').textContent=r?won(r.sup+r.tax):'0'; });
    var T=totals(list); $('qt-s-sup').textContent=won(T.sup); $('qt-s-tax').textContent=won(T.tax); $('qt-s-tot').textContent=won(T.tot);
    $('qt-s-words').textContent=T.tot?'일금 '+hangul(T.tot)+'원정':'';
    return {list:list,T:T};
  }

  // ---------- 값 읽기 ----------
  function party(id){var o={}; root.querySelectorAll('#'+id+' [data-k]').forEach(function(e){o[e.getAttribute('data-k')]=e.value.trim();}); return o;}
  function today(){var d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10);}
  function addDays(s,n){var d=new Date(s+'T00:00:00'); if(isNaN(d)) return ''; d.setDate(d.getDate()+n); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dot(s){return s?s.replace(/-/g,'. ')+'.':'';}

  // ---------- 직인 ----------
  function cleanName(s){return (s||'').replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사|\(\s*합\s*\)|합자회사/g,'').replace(/\s+/g,'');}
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
  function uploadedSeal(){
    if(!sealImg) return null; var s=Math.max(sealImg.naturalWidth,sealImg.naturalHeight), c=document.createElement('canvas'); c.width=c.height=Math.min(700,s);
    var x=c.getContext('2d'), k=c.width/s; x.drawImage(sealImg,(c.width-sealImg.naturalWidth*k)/2,(c.height-sealImg.naturalHeight*k)/2,sealImg.naturalWidth*k,sealImg.naturalHeight*k);
    var d=x.getImageData(0,0,c.width,c.height), p=d.data; for(var i=0;i<p.length;i+=4){var mn=Math.min(p[i],p[i+1],p[i+2]); if(mn>200) p[i+3]=Math.round(p[i+3]*Math.max(0,(235-mn)/35));} x.putImageData(d,0,0); return c;
  }

  // ---------- A4 그리기 (1654×2339, 약 200dpi) ----------
  var cv=$('qt-cv'), ctx=cv.getContext('2d'), W=1654, H=2339, M=110, FONT='"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  function F(px,w){ctx.font=(w||'400')+' '+Math.round(px)+'px '+FONT;}
  function txt(s,x,y,px,w,align,maxW){ s=String(s||''); F(px,w); var p=px; if(maxW){ while(p>13 && ctx.measureText(s).width>maxW){p-=1; F(p,w);} if(ctx.measureText(s).width>maxW){ while(s.length>1 && ctx.measureText(s+'…').width>maxW) s=s.slice(0,-1); s+='…'; } } ctx.textAlign=align||'left'; ctx.fillText(s,x,y); }
  function cellTxt(s,x,y,w,h,px,w8,align){ var pad=12; txt(s,align==='right'?x+w-pad:align==='center'?x+w/2:x+pad,y+h/2+px*.36,px,w8,align,w-pad*2); }
  function box(x,y,w,h,fill){ if(fill){ctx.fillStyle=fill; ctx.fillRect(x,y,w,h); ctx.fillStyle='#111';} ctx.strokeRect(x,y,w,h); }
  function wrap(s,maxW,px){ F(px); var out=[]; String(s||'').split(/\n/).forEach(function(line){ var cur=''; Array.from(line).forEach(function(ch){ if(ctx.measureText(cur+ch).width>maxW){out.push(cur);cur=ch;} else cur+=ch; }); out.push(cur); }); return out; }
  var HIT=[]; // 미리보기에서 눌러 고칠 칸: {x,y,w,h,ref}
  function hit(x,y,w,h,ref){ HIT.push({x:x,y:y,w:w,h:h,ref:ref}); }
  function draw(){
    var me=party('qt-me'), to=party('qt-to'), R=refreshSums(), list=R.list, T=R.T, d=$('qt-date').value||today(); HIT=[];
    ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H); ctx.fillStyle='#111'; ctx.strokeStyle='#222'; ctx.lineWidth=2; ctx.textBaseline='alphabetic';
    // 제목
    txt(D.t,W/2,205,86,'700','center'); ctx.fillRect(W/2-300,232,600,4); ctx.fillRect(W/2-300,242,600,2);
    // 왼쪽: 수신
    var y=330; txt(D.noL+'  '+($('qt-no').value||''),M,y,26,'400'); hit(M,y-32,560,42,{id:'qt-no'}); y+=44; txt(D.dL+'  '+dot(d),M,y,26,'400'); hit(M,y-32,560,42,{id:'qt-date',type:'date'});
    y+=96; var buyer=to.name||'　'; txt(buyer,M,y,46,'700','left',560); hit(M,y-50,660,66,{id:'qt-to-name'}); F(46,'700'); var bw=Math.min(560,ctx.measureText(buyer).width); txt('귀하',M+bw+18,y,32,'500'); ctx.fillRect(M,y+16,Math.max(bw+90,420),2);
    var info=[]; if(to.no) info.push('등록번호 '+brnFmt(to.no)); if(to.ceo) info.push('대표 '+to.ceo); if(to.man) info.push('담당 '+to.man); if(to.tel) info.push('전화 '+to.tel);
    y+=52; var iy0=y; if(info.length){ txt(info.join('  ·  '),M,y,22,'400','left',660); y+=36; } if(to.addr){ txt(to.addr,M,y,22,'400','left',660); y+=36; } hit(M,iy0-28,660,Math.max(40,y-iy0+4),{ids:['qt-to-no','qt-to-ceo','qt-to-man','qt-to-tel','qt-to-addr']});
    y=Math.max(y+20,640); txt(D.say,M,y,28,'500'); var l2=$('qt-valid')?'유효기간: '+dot(addDays(d,+$('qt-valid').value))+' 까지':val('qt-place')?lab('qt-place')+': '+val('qt-place'):''; if(l2) txt(l2,M,y+44,22,'400','left',660);
    // 오른쪽: 공급자 표
    var tx=820, tw=W-M-tx, ty=300, rh=66, lw=54, kw=118, half=(tw-lw)/2;
    ctx.lineWidth=2.4; box(tx,ty,lw,rh*5,'#f3f4f6'); Array.from(D.side).forEach(function(c,i){ txt(c,tx+lw/2,ty+rh*5/2-60+i*60+14,30,'700','center'); });
    var x0=tx+lw;
    function kv(row,k,v,x,w,bold,id){ box(x,ty+row*rh,kw,rh,'#f8f9fa'); cellTxt(k,x,ty+row*rh,kw,rh,22,'500','center'); box(x+kw,ty+row*rh,w-kw,rh); cellTxt(v,x+kw,ty+row*rh,w-kw,rh,bold?28:24,bold?'700':'400'); if(id) hit(x+kw,ty+row*rh,w-kw,rh,{id:id}); }
    kv(0,'등록번호',brnFmt(me.no),x0,tw-lw,true,'qt-me-no');
    kv(1,'상    호',me.name,x0,half,false,'qt-me-name'); kv(1,'성    명',me.ceo?me.ceo+'   (인)':'(인)',x0+half,half,false,'qt-me-ceo');
    kv(2,'주    소',me.addr,x0,tw-lw,false,'qt-me-addr');
    kv(3,'업    태',me.type,x0,half,false,'qt-me-type'); kv(3,'종    목',me.item,x0+half,half,false,'qt-me-item');
    kv(4,'전    화',me.tel,x0,tw-lw,false,'qt-me-tel');
    // 직인: 성명 칸 (인) 위치
    var seal=st.seal==='auto'?autoSeal(me.name,360):st.seal==='upload'?uploadedSeal():null;
    // 이슈 #62: 직인이 대표자 이름을 덮지 않게 이름 오른쪽에서 시작하고, 위아래 칸을 크게 넘지 않게 크기를 줄임
    if(seal){ F(24,'400'); var cellX=x0+half+kw, cellW=half-kw, label=me.ceo?me.ceo+'   (인)':'(인)', full=ctx.measureText(label).width, k=Math.min(1,(cellW-24)/full), sx0=cellX+12,
        inC=sx0+(full-ctx.measureText(')').width-ctx.measureText('인').width/2)*k, nameEnd=me.ceo?sx0+ctx.measureText(me.ceo).width*k:sx0, right=cellX+cellW-4, sz=rh+10,
        ix=Math.max(inC,nameEnd+6+sz/2);
      if(ix+sz/2>right){ ix=right-sz/2; if(ix-sz/2<nameEnd+6){ sz=Math.max(40,right-nameEnd-6); ix=right-sz/2; } }
      ctx.save(); ctx.globalAlpha=.9; ctx.drawImage(seal,ix-sz/2,ty+rh*1.5-sz/2,sz,sz); ctx.restore(); }
    // 합계 금액 띠
    var by=Math.max(ty+rh*5,y+80)+40, bh=86; ctx.lineWidth=2.6; box(M,by,300,bh,'#f3f4f6'); cellTxt('합계금액',M,by,300,bh,26,'700','center'); txt('(공급가액+세액)',M+150,by+bh-12,16,'400','center');
    box(M+300,by,W-M*2-300,bh); cellTxt('일금 '+hangul(T.tot)+'원정   (₩'+won(T.tot)+')'+(st.vat==='free'?'  면세':st.vat==='in'?'  부가세 포함':''),M+300,by,W-M*2-300,bh,30,'700');
    // 품목 표
    var cols=[['No',70,'center'],['품    명',420,'left'],['규 격',190,'center'],['수량',110,'right'],['단가',180,'right'],['공급가액',200,'right'],['세액',160,'right'],['비고',W-M*2-1330,'center']];
    var iy=by+bh+30, hh=60, foot=320, nRows=Math.max(12,list.length), avail=H-iy-hh-foot-hh-60, rH=Math.max(34,Math.min(58,avail/nRows));
    var cx=M; ctx.lineWidth=2.4; cols.forEach(function(c){ box(cx,iy,c[1],hh,'#f3f4f6'); cellTxt(c[0],cx,iy,c[1],hh,23,'700','center'); cx+=c[1]; });
    ctx.lineWidth=1.4; var py=iy+hh, fs=Math.max(17,Math.min(23,rH*.42));
    var RC=['','r-name','r-spec','r-qty','r-price','','','r-note'];
    for(var i=0;i<nRows;i++){ var r=list[i]; cx=M; cols.forEach(function(c,j){ box(cx,py,c[1],rH); if(RC[j]) hit(cx,py,c[1],rH,{tr:r?r.tr:null,row:-1-(i-list.length),cls:RC[j]}); if(r){ var v=[i+1,r.name,r.spec,r.qtyTxt,r.price?won(r.price):'',won(r.sup),st.vat==='free'?'면세':won(r.tax),r.note][j]; cellTxt(v,cx,py,c[1],rH,fs,'400',c[2]); } cx+=c[1]; }); py+=rH; }
    ctx.lineWidth=2.4; cx=M; var sumW=cols[0][1]+cols[1][1]+cols[2][1]+cols[3][1]+cols[4][1]; box(cx,py,sumW,hh,'#f3f4f6'); cellTxt('합    계',cx,py,sumW,hh,24,'700','center'); cx+=sumW;
    box(cx,py,cols[5][1],hh); cellTxt(won(T.sup),cx,py,cols[5][1],hh,23,'700','right'); cx+=cols[5][1];
    box(cx,py,cols[6][1],hh); cellTxt(st.vat==='free'?'면세':won(T.tax),cx,py,cols[6][1],hh,23,'700','right'); cx+=cols[6][1];
    box(cx,py,cols[7][1],hh);
    // 아래: 조건·특이사항
    var fy=py+hh+30, fw=W-M*2, lines=[]; if(val('qt-due')) lines.push(lab('qt-due')+': '+val('qt-due')); if(val('qt-pay')) lines.push(lab('qt-pay')+': '+val('qt-pay'));
    var memo=$('qt-memo').value.trim(); var mlines=memo?wrap(memo,fw-170,22).slice(0,6):[];
    ctx.lineWidth=2; var fh=Math.max(150,Math.min(H-fy-(D.sign?140:70),(lines.length+mlines.length)*36+44)); box(M,fy,150,fh,'#f3f4f6'); cellTxt('특이사항',M,fy,150,fh,22,'700','center'); box(M+150,fy,fw-150,fh); hit(M+150,fy,fw-150,fh,{id:'qt-memo',multi:true});
    var ly=fy+44; lines.concat(mlines).forEach(function(l){ if(ly<fy+fh-6){ txt(l,M+170,ly,22,'400','left',fw-190); ly+=36; } });
    if(D.sign){ var sy=Math.min(H-56,fy+fh+70); txt('위 금액을 정히 영수(청구)합니다.',M,sy,22,'400'); txt('인수자 :                              (인)',W-M,sy,26,'500','right'); }
  }
  var drawT=0; function redraw(){ clearTimeout(drawT); drawT=setTimeout(draw,60); }

  // ---------- 미리보기 위에서 바로 고치기 (2026-11-19) ----------
  // 미리보기 그림의 칸을 누르면 그 자리에 입력칸이 뜨고, 쓰는 대로 위쪽 입력칸에도 들어간다.
  // 배치(2026-11-19): 넓은 화면은 왼쪽 문서 미리보기(눌러서 고치기)·오른쪽 입력칸, 좁은 화면은 위 미리보기·아래 입력칸
  (function(){
    var pv=cv.closest('.qt-card'); if(!pv||pv.parentNode!==root) return;
    var cards=Array.prototype.filter.call(root.children,function(el){ return el.classList&&el.classList.contains('qt-card')&&el!==pv; });
    var sp=document.createElement('div'); sp.className='qt-split'; var L=document.createElement('div'); L.className='qt-left'; var Rt=document.createElement('div'); Rt.className='qt-right';
    root.insertBefore(sp,cards[0]||pv); L.appendChild(pv); cards.forEach(function(c){ Rt.appendChild(c); }); sp.appendChild(L); sp.appendChild(Rt);
    var h=pv.querySelector('.qt-h'); if(h) h.innerHTML='문서 미리보기 <small>칸을 눌러 바로 고치기</small>';
    var m=root.closest('main'); if(m) m.classList.add('wide');
  })();
  (function(){
    var wrapEl=document.createElement('div'); wrapEl.className='qt-cvw'; cv.parentNode.insertBefore(wrapEl,cv); wrapEl.appendChild(cv);
    var hl=document.createElement('div'); hl.className='qt-hl'; hl.hidden=true; wrapEl.appendChild(hl);
    var tip=document.createElement('p'); tip.className='qt-edtip'; tip.textContent='미리보기의 칸을 눌러 바로 고칠 수 있습니다. 위쪽 입력칸에도 그대로 들어갑니다.'; wrapEl.parentNode.parentNode.insertBefore(tip,wrapEl.parentNode);
    var ed=null, newRows={};
    function sc(){ return cv.getBoundingClientRect().width/W; }
    function at(e){ var r=cv.getBoundingClientRect(), k=r.width/W, x=(e.clientX-r.left)/k, y=(e.clientY-r.top)/k; for(var i=HIT.length-1;i>=0;i--){ var h=HIT[i]; if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h) return h; } return null; }
    function place(el,h){ var k=sc(); el.style.left=Math.round(h.x*k)+'px'; el.style.top=Math.round(h.y*k)+'px'; el.style.width=Math.max(140,Math.round(h.w*k))+'px'; el.style.minHeight=Math.max(40,Math.round(h.h*k))+'px'; }
    function target(ref){ // 칸에 이어진 위쪽 입력칸
      if(ref.id) return $(ref.id);
      var rows=$('qt-rows').rows, tr;
      if(ref.tr) tr=ref.tr;
      else { var key=String(ref.row); tr=newRows[key]; if(!tr||!tr.isConnected){ var used=Object.keys(newRows).map(function(k){return newRows[k];}); tr=Array.prototype.filter.call(rows,function(r){ return used.indexOf(r)<0 && !(r.querySelector('.r-name').value||'').trim() && !num(r.querySelector('.r-qty').value) && !num(r.querySelector('.r-price').value); })[0]; if(!tr){ addRow(); tr=rows[rows.length-1]; } newRows[key]=tr; } }
      return tr&&tr.querySelector('.'+ref.cls);
    }
    function close(){ if(ed){ ed.remove(); ed=null; } newRows={}; redraw(); }
    function bind(inp,el){ inp.value=el.value; inp.addEventListener('input',function(){ el.value=inp.value; el.dispatchEvent(new Event('input',{bubbles:true})); if(el.type==='date') el.dispatchEvent(new Event('change',{bubbles:true})); if(el.classList.contains('r-price')&&inp.value!==el.value){ var p=inp.selectionStart; inp.value=el.value; try{inp.setSelectionRange(inp.value.length,inp.value.length);}catch(x){} } }); }
    function open(h){
      if(ed) ed.remove(); var ref=h.ref;
      if(ref.ids){ // 여러 칸(받는 곳 등록번호·대표·담당·전화·주소)
        ed=document.createElement('div'); ed.className='qt-ed qt-edbox'; ed.setAttribute('data-nodraft','');
        ref.ids.forEach(function(id){ var el=$(id); if(!el) return; var lb=document.createElement('label'); lb.textContent=lab(id)||id; var inp=document.createElement('input'); inp.type='text'; inp.setAttribute('data-nodraft',''); if(el.maxLength>0) inp.maxLength=el.maxLength; bind(inp,el); lb.appendChild(inp); ed.appendChild(lb); });
        var ok=document.createElement('button'); ok.type='button'; ok.className='yh-btn'; ok.textContent='닫기'; ok.onclick=close; ed.appendChild(ok);
        wrapEl.appendChild(ed); place(ed,h); ed.style.minHeight=''; ed.style.width=Math.min(wrapEl.clientWidth-8,Math.max(260,Math.round(h.w*sc())))+'px';
        var f=ed.querySelector('input'); if(f) f.focus(); return;
      }
      var el=target(ref); if(!el) return;
      var inp=document.createElement(ref.multi?'textarea':'input'); inp.className='qt-ed'; inp.setAttribute('data-nodraft','');
      if(!ref.multi) inp.type=ref.type==='date'?'date':'text'; if(el.maxLength>0) inp.maxLength=el.maxLength; if(el.inputMode) inp.inputMode=el.inputMode;
      inp.setAttribute('aria-label',(el.getAttribute('aria-label')||lab(el.id)||'칸')+' 고치기');
      bind(inp,el); ed=inp; wrapEl.appendChild(inp); place(inp,h);
      inp.addEventListener('keydown',function(e){ if(e.key==='Escape'){ e.preventDefault(); close(); } else if(e.key==='Enter'&&!e.isComposing&&!(ref.multi&&!e.ctrlKey)){ e.preventDefault(); close(); } });
      inp.addEventListener('blur',function(){ setTimeout(function(){ if(ed===inp) close(); },120); });
      inp.focus(); try{ inp.select(); }catch(x){}
    }
    cv.addEventListener('click',function(e){ var h=at(e); if(h) open(h); });
    cv.addEventListener('mousemove',function(e){ var h=at(e); if(!h){ hl.hidden=true; cv.style.cursor=''; return; } var k=sc(); hl.hidden=false; hl.style.left=Math.round(h.x*k)+'px'; hl.style.top=Math.round(h.y*k)+'px'; hl.style.width=Math.round(h.w*k)+'px'; hl.style.height=Math.round(h.h*k)+'px'; cv.style.cursor='text'; });
    cv.addEventListener('mouseleave',function(){ hl.hidden=true; });
    document.addEventListener('mousedown',function(e){ if(ed&&ed.classList.contains('qt-edbox')&&!ed.contains(e.target)&&e.target!==cv) close(); });
  })();

  // ---------- 사업자등록증 읽기 ----------
  var LBL={no:['등록번호'],name:['법인명(단체명)','법인명','단체명','상호'],ceo:['대표자','성명'],addr:['사업장소재지','본점소재지','사업장주소','소재지'],type:['업태'],item:['종목']};
  var STOP=['등록번호','법인등록번호','상호','법인명','성명','대표자','생년월일','개업연월일','법인등록','사업장소재지','본점소재지','사업의종류','업태','종목','발급사유','공동사업자','사업자단위','전자세금계산서','교부','국세청','세무서장','주민등록번호'];
  function lre(label){ return new RegExp(Array.from(label).map(function(c){return c.replace(/[()]/g,'\\$&');}).join('\\s*')); }
  function squash(v){ var tk=v.split(/\s+/).filter(Boolean); if(tk.length>2){ var one=tk.filter(function(t){return /^[가-힣]$/.test(t);}).length; if(one/tk.length>0.55) v=v.replace(/([가-힣])\s+(?=[가-힣])/g,'$1'); } return v.replace(/\s{2,}/g,' ').trim(); }
  function cutStop(v,self){ var best=v.length; STOP.forEach(function(s){ if(self.indexOf(s)>=0) return; var m=v.match(lre(s)); if(m && m.index>0 && m.index<best) best=m.index; }); return v.slice(0,best); }
  function parseBRC(text){
    var lines=text.split(/\n/).map(function(l){return l.replace(/[|｜_]/g,' ').replace(/\s+/g,' ').trim();}).filter(Boolean), out={};
    function grab(key){
      var labels=LBL[key];
      for(var i=0;i<lines.length;i++){ for(var j=0;j<labels.length;j++){ var m=lines[i].match(lre(labels[j])); if(!m) continue;
        if(key==='no' && /법\s*인\s*등\s*록/.test(lines[i].slice(Math.max(0,m.index-6),m.index+m[0].length))) continue;
        var v=lines[i].slice(m.index+m[0].length).replace(/^[\s:：;.·,]+/,'');
        v=cutStop(v,[labels[j]]); v=squash(v.replace(/^[\s:：;]+/,''));
        if(key==='addr' && lines[i+1] && !STOP.some(function(s){return lre(s).test(lines[i+1]);}) && /[가-힣]/.test(lines[i+1]) && lines[i+1].length<40 && v.length>8) v+=' '+squash(lines[i+1]);
        if(v) return v; } }
      return '';
    }
    var flat=text.replace(/[ \t]/g,''), m=null, nl=lines.filter(function(l){return lre('등록번호').test(l) && !/법\s*인\s*등\s*록\s*번\s*호/.test(l);})[0];
    if(nl){ var dd=nl.replace(/\D/g,''); if(dd.length>=10) m=dd.slice(0,10); }
    if(!m){ var mm=flat.match(/(\d{3})[-–—~]?(\d{2})[-–—~]?(\d{5})(?!\d)/); if(mm) m=mm[1]+mm[2]+mm[3]; }
    if(!m){ var all=flat.replace(/\D/g,' ').split(/\s+/); all.forEach(function(s){ for(var k=0;!m&&k+10<=s.length;k++){ if(brnOk(s.substr(k,10))) m=s.substr(k,10); } }); }
    if(m) out.no=brnFmt(m);
    ['name','ceo','addr','type','item'].forEach(function(k){ var v=grab(k); if(v) out[k]=v; });
    if(out.ceo) out.ceo=out.ceo.replace(/[^가-힣A-Za-z\s]/g,'').trim().split(/\s+/)[0]||out.ceo;
    if(out.name) out.name=out.name.replace(/^[^가-힣A-Za-z0-9(㈜]+/,'').trim();
    ['type','item'].forEach(function(k){ if(out[k]) out[k]=out[k].replace(/[:：]/g,'').trim().slice(0,30); });
    return out;
  }
  function pdfText(file,prog){
    return load('pdfjs').then(function(){ var L=window.pdfjsLib; L.GlobalWorkerOptions.workerSrc=CDN.pdfw; return file.arrayBuffer().then(function(b){return L.getDocument({data:b, isEvalSupported:false}).promise;}); })
    .then(function(pdf){ return pdf.getPage(1).then(function(pg){ return pg.getTextContent().then(function(tc){
      var rows=[]; tc.items.forEach(function(it){ if(!it.str||!it.str.trim()) return; var y=it.transform[5], x=it.transform[4], r=rows.filter(function(q){return Math.abs(q.y-y)<4;})[0]; if(!r){r={y:y,it:[]};rows.push(r);} r.it.push({x:x,s:it.str,w:it.width||0}); });
      rows.sort(function(a,b){return b.y-a.y;}); var text=rows.map(function(r){ r.it.sort(function(a,b){return a.x-b.x;}); var s='',end=null; r.it.forEach(function(q){ if(end!==null && q.x-end>1) s+=' '; s+=q.s; end=q.x+q.w; }); return s; }).join('\n');
      if(text.replace(/\s/g,'').length>=30) return {text:text,how:'pdf'};
      var vp=pg.getViewport({scale:2.5}), c=document.createElement('canvas'); c.width=vp.width; c.height=vp.height;
      return pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise.then(function(){ return ocr(c,prog).then(function(t){return {text:t,how:'ocr'};}); });
    }); }); });
  }
  var worker=null;
  function ocr(src,prog){
    return load('tess').then(function(){
      if(!worker) worker=window.Tesseract.createWorker('kor',1,{workerPath:CDN.tworker,corePath:CDN.tcore,langPath:CDN.tlang,logger:function(m){ if(m && typeof m.progress==='number' && prog) prog(m.status,m.progress); }});
      return worker;
    }).then(function(w){ return w.recognize(src); }).then(function(r){ return r.data.text||''; });
  }
  function imgToCanvas(file){
    return new Promise(function(res,rej){ var u=URL.createObjectURL(file), im=new Image(); im.onload=function(){ var k=Math.min(2.5,Math.max(1,1800/Math.max(im.naturalWidth,1))), c=document.createElement('canvas'); c.width=Math.round(im.naturalWidth*k); c.height=Math.round(im.naturalHeight*k);
      var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); res(c); }; im.onerror=function(){URL.revokeObjectURL(u); rej(new Error('IMG'));}; im.src=u; });
  }
  var STAT={loading:'글자 인식 준비','loading tesseract core':'인식 엔진 내려받는 중','initializing tesseract':'인식 엔진 준비','loading language traineddata':'한국어 인식 자료 내려받는 중','initializing api':'인식 준비','recognizing text':'글자 읽는 중'};
  function readCert(file,who){
    var bar=$('qt-bar-'+who), stEl=$('qt-st-'+who); if(!file) return;
    if(!/^image\//.test(file.type) && file.type!=='application/pdf' && !/\.pdf$/i.test(file.name)){ stEl.className='qt-st bad'; stEl.textContent='PDF나 사진(JPG·PNG) 파일만 읽을 수 있습니다.'; return; }
    if(file.size>25*1024*1024){ stEl.className='qt-st bad'; stEl.textContent='25MB 이하 파일만 읽을 수 있습니다.'; return; }
    bar.hidden=false; bar.firstChild.style.width='4%'; stEl.className='qt-st'; stEl.textContent='읽는 중…';
    var prog=function(s,p){ stEl.textContent=(STAT[s]||'처리 중')+' '+Math.round(p*100)+'%'; bar.firstChild.style.width=Math.max(4,Math.round(p*100))+'%'; };
    var job=(file.type==='application/pdf'||/\.pdf$/i.test(file.name))?pdfText(file,prog):imgToCanvas(file).then(function(c){return ocr(c,prog).then(function(t){return {text:t,how:'ocr'};});});
    job.then(function(r){
      var f=parseBRC(r.text), id=who==='me'?'qt-me':'qt-to', n=0;
      Object.keys(f).forEach(function(k){ var el=root.querySelector('#'+id+' [data-k="'+k+'"]'); if(el && f[k]){ el.value=f[k]; el.classList.add('qt-new'); n++; } });
      bar.hidden=true;
      if(!n){ stEl.className='qt-st bad'; stEl.textContent='글자를 찾지 못했습니다. 똑바로 찍은 밝은 사진이나 홈택스 PDF로 다시 시도하거나 직접 입력하세요.'; return; }
      var okNo=f.no && brnOk(brnDigits(f.no));
      stEl.className='qt-st ok'; stEl.textContent=(r.how==='pdf'?'PDF에서 ':'사진에서 ')+n+'칸을 채웠습니다'+(f.no&&!okNo?' · 등록번호 검증번호가 맞지 않으니 확인하세요':'')+'. 노란 칸을 확인하세요.';
      if(who==='me') saveMe(); redraw();
    }).catch(function(e){ bar.hidden=true; stEl.className='qt-st bad'; stEl.textContent=/LOAD_/.test(e&&e.message)?'인식 도구를 내려받지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.':'읽지 못했습니다. 다른 파일로 시도하거나 직접 입력하세요.'; });
  }
  ['me','to'].forEach(function(who){
    var drop=$('qt-drop-'+who), inp=$('qt-file-'+who);
    inp.addEventListener('change',function(){ readCert(this.files&&this.files[0],who); this.value=''; });
    ['dragenter','dragover'].forEach(function(ev){ drop.addEventListener(ev,function(e){e.preventDefault(); drop.classList.add('over');}); });
    ['dragleave','drop'].forEach(function(ev){ drop.addEventListener(ev,function(e){e.preventDefault(); drop.classList.remove('over');}); });
    drop.addEventListener('drop',function(e){ var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]; readCert(f,who); });
  });

  // ---------- 이 기기에 기억 ----------
  var MEKEY='dgb_qt_me';
  function saveMe(){ try{ if($('qt-remember').checked) localStorage.setItem(MEKEY,JSON.stringify(party('qt-me'))); else localStorage.removeItem(MEKEY); }catch(e){} }
  function loadMe(){ try{ var v=JSON.parse(localStorage.getItem(MEKEY)||'null'); if(v){ $('qt-remember').checked=true; Object.keys(v).forEach(function(k){ var el=root.querySelector('#qt-me [data-k="'+k+'"]'); if(el) el.value=v[k]; }); } }catch(e){} }

  // ---------- 저장 ----------
  function fileBase(){ var to=party('qt-to'); return D.nm+'_'+((to.name||'거래처').replace(/[\\\/:*?"<>|\s]/g,''))+'_'+($('qt-date').value||today()).replace(/-/g,''); }
  function pdfBlob(){ draw(); return load('lib').then(function(){ var P=window.PDFLib; return P.PDFDocument.create().then(function(doc){
    var url=cv.toDataURL('image/jpeg',0.93); return doc.embedJpg(url).then(function(img){ var pg=doc.addPage([595.28,841.89]); pg.drawImage(img,{x:0,y:0,width:595.28,height:841.89}); doc.setTitle(fileBase()); doc.setCreator('도구박스 '+D.nm+' (dogubox.kr)'); return doc.save(); }); }); })
    .then(function(bytes){ return new Blob([bytes],{type:'application/pdf'}); }); }
  function xlsxBlob(){ return load('xlsx').then(function(){
    var X=window.XLSX, me=party('qt-me'), to=party('qt-to'), R=refreshSums(), d=$('qt-date').value||today(), A=[];
    A.push([D.t.replace(/\s+/g,' ')]); A.push([]);
    A.push([D.noL,$('qt-no').value,'',D.side+' 등록번호',brnFmt(me.no)]);
    A.push([D.dL2,d,'','상호',me.name,'성명',me.ceo]);
    A.push($('qt-valid')?['유효기간',addDays(d,+$('qt-valid').value)+' 까지','','주소',me.addr]:[lab('qt-place')||'',val('qt-place'),'','주소',me.addr]);
    A.push(['수신',(to.name||'')+' 귀하','','업태',me.type,'종목',me.item]);
    A.push([(D.side==='발주자'?'공급업체':'거래처')+' 등록번호',brnFmt(to.no),'','전화',me.tel]);
    A.push([]); A.push(['합계금액','일금 '+hangul(R.T.tot)+'원정',R.T.tot]); A.push([]);
    A.push(['No','품명','규격','수량','단가','공급가액','세액','비고']);
    R.list.forEach(function(r,i){ A.push([i+1,r.name,r.spec,r.qty,r.price,r.sup,st.vat==='free'?0:r.tax,r.note]); });
    A.push(['합계','','','','',R.T.sup,R.T.tax,'']); A.push([]);
    if(val('qt-due')) A.push([lab('qt-due'),val('qt-due')]);
    if(val('qt-pay')) A.push([lab('qt-pay'),val('qt-pay')]);
    if($('qt-memo').value.trim()) A.push(['특이사항',$('qt-memo').value.trim()]);
    var ws=X.utils.aoa_to_sheet(A); ws['!cols']=[{wch:10},{wch:30},{wch:14},{wch:14},{wch:14},{wch:14},{wch:12},{wch:14}];
    var wb=X.utils.book_new(); X.utils.book_append_sheet(wb,ws,D.nm); var out=X.write(wb,{bookType:'xlsx',type:'array'});
    return new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); }); }
  function dl(blob,name){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500); }
  function busy(b,on){ b.disabled=on; }
  function needItems(){ if(!items().length){ msg('품목을 한 줄 이상 넣어 주세요.',true); return false; } return true; }
  $('qt-pdf').addEventListener('click',function(){ var b=this; if(!needItems()) return; busy(b,true); pdfBlob().then(function(bl){dl(bl,fileBase()+'.pdf'); msg('PDF를 저장했습니다.');}).catch(function(){msg('PDF를 만들지 못했습니다. 인터넷 연결을 확인하세요.',true);}).then(function(){busy(b,false);}); });
  $('qt-xlsx').addEventListener('click',function(){ var b=this; if(!needItems()) return; busy(b,true); xlsxBlob().then(function(bl){dl(bl,fileBase()+'.xlsx'); msg('엑셀 파일을 저장했습니다.');}).catch(function(){msg('엑셀 파일을 만들지 못했습니다.',true);}).then(function(){busy(b,false);}); });
  $('qt-png').addEventListener('click',function(){ if(!needItems()) return; draw(); cv.toBlob(function(bl){ dl(bl,fileBase()+'.png'); msg('이미지를 저장했습니다.'); },'image/png'); });
  $('qt-print').addEventListener('click',function(){
    if(!needItems()) return; draw(); var url=cv.toDataURL('image/png'), f=document.createElement('iframe'); f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    var dd=f.contentWindow.document; dd.open(); dd.write('<!doctype html><html><head><title>'+fileBase()+'</title><style>@page{size:A4;margin:0}html,body{margin:0}img{width:210mm;height:297mm;display:block}</style></head><body><img src="'+url+'"></body></html>'); dd.close();
    var im=dd.querySelector('img'); var go=function(){ f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function(){f.remove();},2000); }; if(im.complete) setTimeout(go,100); else im.onload=go;
  });

  // ---------- 구글 드라이브 (drive.file: 이 도구가 만든 파일만 접근) ----------
  var token=null, tokenExp=0, tokenClient=null;
  function getToken(){
    if(token && Date.now()<tokenExp-60000) return Promise.resolve(token);
    return load('gis').then(function(){ return new Promise(function(res,rej){
      tokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GCID,scope:'https://www.googleapis.com/auth/drive.file',callback:function(r){ if(r&&r.access_token){ token=r.access_token; tokenExp=Date.now()+(+r.expires_in||3000)*1000; res(token);} else rej(new Error('DENIED')); },error_callback:function(e){rej(new Error((e&&e.type)||'DENIED'));}});
      tokenClient.requestAccessToken({prompt:''});
    }); });
  }
  function gfetch(url,opt){ opt=opt||{}; opt.headers=Object.assign({Authorization:'Bearer '+token},opt.headers||{}); return fetch(url,opt).then(function(r){ if(!r.ok) throw new Error('HTTP_'+r.status); return r.json(); }); }
  function folderId(){
    var q=encodeURIComponent("name='"+D.folder+"' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    return gfetch('https://www.googleapis.com/drive/v3/files?q='+q+'&fields=files(id)&spaces=drive').then(function(j){
      if(j.files&&j.files[0]) return j.files[0].id;
      return gfetch('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:D.folder,mimeType:'application/vnd.google-apps.folder'})}).then(function(f){return f.id;});
    });
  }
  function upload(blob,name,parent){
    var fd=new FormData(); fd.append('metadata',new Blob([JSON.stringify({name:name,parents:[parent]})],{type:'application/json'})); fd.append('file',blob);
    return gfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',{method:'POST',body:fd});
  }
  $('qt-drive').addEventListener('click',function(){
    var b=this; if(!needItems()) return; busy(b,true); msg('구글 계정 확인 중… 처음이면 구글 창에서 허용을 눌러 주세요.');
    var withX=$('qt-drive-x').checked, base=fileBase();
    getToken().then(function(){ msg('드라이브에 올리는 중…'); return Promise.all([folderId(),pdfBlob(),withX?xlsxBlob():null]); })
    .then(function(a){ var fid=a[0]; return upload(a[1],base+'.pdf',fid).then(function(p){ return a[2]?upload(a[2],base+'.xlsx',fid).then(function(x){return [p,x];}):[p]; }); })
    .then(function(fs){ var p=fs[0]; msg('구글 드라이브 "'+D.folder+'" 폴더에 저장했습니다'+(fs[1]?' (PDF·엑셀)':'')+'. <a href="'+String(p.webViewLink||'https://drive.google.com/').replace(/"/g,'')+'" target="_blank" rel="noopener">드라이브에서 열기 ↗</a>',false,true); })
    .catch(function(e){ var m=(e&&e.message)||''; msg(/DENIED|popup|access_denied/.test(m)?'구글 드라이브 허용이 취소됐습니다. 다시 누르면 허용 창이 열립니다.':/HTTP_401|HTTP_403/.test(m)?'구글 드라이브 권한이 없습니다. 다시 눌러 허용해 주세요.':/LOAD_/.test(m)?'구글 로그인 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.':'드라이브에 저장하지 못했습니다. PDF 다운로드를 이용하세요.',true); if(/401|403/.test(m)){token=null;} })
    .then(function(){busy(b,false);});
  });

  // ---------- 입력 이벤트 ----------
  root.querySelectorAll('.yh-seg').forEach(function(g){ g.addEventListener('click',function(e){ var bt=e.target.closest('button'); if(!bt) return;
    g.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===bt?'true':'false');}); st[g.getAttribute('data-key')]=bt.getAttribute('data-v');
    if(g.getAttribute('data-key')==='seal') $('qt-seal').hidden=st.seal!=='upload'; redraw(); }); });
  $('qt-seal').addEventListener('change',function(){ var f=this.files&&this.files[0]; if(!f||!/^image\//.test(f.type)) return; var u=URL.createObjectURL(f), im=new Image(); im.onload=function(){sealImg=im; redraw();}; im.src=u; });
  root.addEventListener('input',function(e){
    var t=e.target; if(t.classList) t.classList.remove('qt-new');
    if(t.getAttribute('data-k')==='no'){ var v=brnFmt(t.value); if(t.value!==v) t.value=v; }
    if(t.classList.contains('r-price')){ var n=String(t.value).replace(/[^\d]/g,''); t.value=n?(+n).toLocaleString('ko-KR'):''; }
    if(t.closest('#qt-me')) saveMe();
    redraw();
  });
  root.addEventListener('change',function(e){ if(e.target.id==='qt-remember') saveMe(); if(e.target.id==='qt-date'||e.target.id==='qt-valid') redraw(); });
  $('qt-rows').addEventListener('click',function(e){ var x=e.target.closest('.qt-del'); if(!x) return; x.closest('tr').remove(); if(!$('qt-rows').rows.length) addRow(); redraw(); });
  $('qt-add').addEventListener('click',function(){ addRow(); $('qt-rows').lastChild.querySelector('.r-name').focus(); });

  $('qt-date').value=today(); $('qt-no').value=D.pre+today().replace(/-/g,'')+'-01';
  loadMe(); addRow({name:'',qty:'',price:0}); addRow(); addRow();
  draw(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(draw);
})();
