// 언어별 JS 생성: node apply.mjs <lang> → /home/claude/tools-site/assets/i18n/<file>.<lang>.js
import fs from 'fs';
const lang=process.argv[2];
const items=JSON.parse(fs.readFileSync('/tmp/claude-0/i18n/items.json','utf8'));
const jobs=JSON.parse(fs.readFileSync('/tmp/claude-0/i18n/jobs.json','utf8'));
const tr=JSON.parse(fs.readFileSync(`/tmp/claude-0/i18n/tr.${lang}.json`,'utf8'));
const idOf=new Map(jobs.map(j=>[j.text,String(j.id)]));
for(const f of Object.keys(items)){
  let src=fs.readFileSync('/home/claude/tools-site/assets/'+f,'utf8');
  const list=items[f].filter(it=>idOf.has(it.v)).sort((a,b)=>b.s-a.s);
  for(const it of list){ const t=tr[idOf.get(it.v)]; if(t===undefined) throw new Error('missing '+it.v);
    const lit = it.k==='T' ? t.replace(/[`\\]/g,'\\$&').replace(/\$\{/g,'\\${') : JSON.stringify(t).replace(/<\//g,'<\\/');
    src=src.slice(0,it.s)+lit+src.slice(it.e); }
  // 숫자 표시 locale
  src=src.replace(/toLocaleString\('ko-KR'\)/g, "toLocaleString()");
  fs.mkdirSync('/tmp/claude-0/i18n/out',{recursive:true});
  fs.writeFileSync(`/tmp/claude-0/i18n/out/${f.replace('.js','')}.${lang}.js`, src);
}
console.log(lang,'ok');
