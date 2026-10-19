import fs from 'fs';
const items=JSON.parse(fs.readFileSync('items.json','utf8'));
const SKIP=new Set(['yyyy"년" m"월" d"일"','원']);
const map=new Map(); 
for(const f of Object.keys(items)){const src=fs.readFileSync('/home/claude/tools-site/assets/'+f,'utf8');
 for(const it of items[f]){ if(SKIP.has(it.v)||it.v.startsWith('<?xml'))continue;
  if(!map.has(it.v)) map.set(it.v,{id:map.size, text:it.v, ctx:[]});
  const m=map.get(it.v); if(m.ctx.length<2) m.ctx.push(src.slice(Math.max(0,it.s-90),Math.min(src.length,it.e+90)).replace(/\s+/g,' '));
 }}
const arr=[...map.values()];
fs.writeFileSync('jobs.json',JSON.stringify(arr,null,1));
console.log(arr.length, JSON.stringify(arr).length);
