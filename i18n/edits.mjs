// 언어별 문구 교체 목록 생성: node i18n/edits.mjs → i18n/edits.<lang>.json  {파일: [[시작,끝,JS리터럴],...]} (UTF-16 위치, 원본 assets/*.js 기준)
import * as acorn from '/tmp/claude-0/node_modules/acorn/dist/acorn.mjs';
import fs from 'fs';
const D='/home/claude/tools-site/i18n/', A='/home/claude/tools-site/assets/';
const jobs=JSON.parse(fs.readFileSync(D+'jobs.json','utf8'));
const idOf=new Map(jobs.map(j=>[j.text,String(j.id)]));
const files=['pdf-tools.js','img-tools.js'];
const lits={};
for(const f of files){const src=fs.readFileSync(A+f,'utf8');const out=[];
  (function walk(n){if(!n||typeof n.type!=='string')return;
    if(n.type==='Literal'&&typeof n.value==='string'&&idOf.has(n.value))out.push([n.start,n.end,n.value]);
    for(const k in n){const c=n[k];if(Array.isArray(c))c.forEach(walk);else if(c&&typeof c.type==='string')walk(c);}
  })(acorn.parse(src,{ecmaVersion:2022}));
  lits[f]=out.sort((a,b)=>a[0]-b[0]);}
for(const L of ['en','ja','zh-cn','zh-tw','es','pt','id','hi']){
  const tr=JSON.parse(fs.readFileSync(D+`tr.${L}.json`,'utf8'));const o={};
  for(const f of files) o[f]=lits[f].map(([s,e,v])=>[s,e,JSON.stringify(tr[idOf.get(v)]).replace(/<\//g,'<\\/')]);
  fs.writeFileSync(D+`edits.${L}.json`,JSON.stringify(o));
  console.log(L, files.map(f=>o[f].length).join('/'), JSON.stringify(o).length);
}
