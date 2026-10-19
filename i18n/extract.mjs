import * as acorn from 'acorn';
import fs from 'fs';
const out = {};
for (const f of ['pdf-tools.js','img-tools.js']) {
  const src = fs.readFileSync('/home/claude/tools-site/assets/'+f,'utf8');
  const ast = acorn.parse(src,{ecmaVersion:2022, sourceType:'script'});
  const items=[];
  (function walk(n, parent){
    if(!n||typeof n.type!=='string')return;
    if(n.type==='Literal' && typeof n.value==='string' && /[가-힣]/.test(n.value)) items.push({k:'L',s:n.start,e:n.end,v:n.value, raw:src.slice(n.start,n.end)});
    if(n.type==='TemplateElement' && /[가-힣]/.test(n.value.cooked||'')) items.push({k:'T',s:n.start,e:n.end,v:n.value.cooked});
    for(const key in n){ if(key==='parent')continue; const c=n[key]; if(Array.isArray(c)) c.forEach(x=>walk(x,n)); else if(c&&typeof c.type==='string') walk(c,n);}
  })(ast);
  out[f]=items;
  console.log(f, items.length, items.filter(i=>i.k==='T').length);
}
fs.writeFileSync('i18n/items.json', JSON.stringify(out));
const uniq=[...new Set(Object.values(out).flat().map(i=>i.v))];
fs.writeFileSync('i18n/strings.json', JSON.stringify(uniq,null,0));
console.log('unique', uniq.length, uniq.join('').length);
