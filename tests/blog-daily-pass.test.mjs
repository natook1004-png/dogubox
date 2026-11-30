// 2026-11-29: 매일 글이 공개 기준을 넘도록 고친 것(출처 목록·분량·주 한도·노출 검색어) 시험. blog.js 는 묶음용 파일이라 필요한 함수만 꺼내 돌린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/blog/blog.js', import.meta.url), 'utf8');
const seo = readFileSync(new URL('../src/seo/seo.js', import.meta.url), 'utf8');
const fnText = (name) => { const i = src.indexOf('function ' + name + '('); assert.ok(i >= 0, name); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } throw new Error(name); };
const constText = (name) => { const m = src.match(new RegExp('const ' + name + ' = [^\\n]*;')); assert.ok(m, name); return m[0]; };

test('주 한도는 보류·초안 통로 글을 세지 않는다', () => {
  const bWeekCount = new Function(fnText('bWeekCount') + '; return bWeekCount;')();
  const idx = [
    {status: 'hold', created: '2026-11-25 13:16'}, {status: 'hold', created: '2026-11-25 10:16'},
    {status: 'pub', created: '2026-11-25 07:16'}, {status: 'pub', model: 'ingest', created: '2026-11-28 12:00'},
    {status: 'draft', created: '2026-11-27 07:16'}, {status: 'trash', created: '2026-11-27 08:00'}, {status: 'pub', created: '2026-11-10 07:00'},
  ];
  assert.equal(bWeekCount(idx, '2026-11-28'), 2); // 11-25 pub + 11-27 draft (예전에는 5 → 주 3편 한도에 막혀 11-26부터 멈춤)
});

test('글쓰기 프롬프트가 분류별 허용 출처와 2,500자 공개 기준을 알려 준다', () => {
  const env = [constText('BLOG_OFFICIAL'), constText('BLOG_SRC_HINT'), constText('BLOG_STYLE_RULE').replace(/^const /, 'var '),
    'var BLOG_TOOLS=[{slug:"svg-to-png",short:"SVG→PNG",desc:"d"}];', fnText('bToolList'), fnText('bArticlePrompt'), 'return {bArticlePrompt, BLOG_OFFICIAL, BLOG_SRC_HINT};'].join('\n');
  const m = new Function(env)();
  const p = m.bArticlePrompt({t: 'SVG PNG 변환', kw: 'svg png', cat: '사진·이미지', tools: ['svg-to-png']}, '2026-11-29');
  assert.match(p, /\[쓸 수 있는 출처\] https:\/\/www\.w3\.org\//);
  assert.match(p, /3,000자 이상\(공개 기준 2,500자\)/);
  assert.match(p, /문단 4개, 각 150~300자/);
  assert.ok(m.BLOG_OFFICIAL.includes('w3.org') && m.BLOG_OFFICIAL.includes('developer.mozilla.org'));
  // 힌트에 적은 주소는 모두 허용 목록(bOfficial)에 들어 있어야 한다 — 아니면 모델이 따라 써도 버려진다
  const ok = (u) => { const h = new URL(u).hostname; return m.BLOG_OFFICIAL.some(d => h === d || h.endsWith('.' + d)); };
  for (const list of Object.values(m.BLOG_SRC_HINT)) for (const u of list.split(' , ')) assert.ok(ok(u.trim()), u);
  const p2 = m.bArticlePrompt({t: '근로계약서', kw: 'x', cat: '서류·민원', tools: []}, '2026-11-29');
  assert.match(p2, /https:\/\/www\.moel\.go\.kr\//);
});

test('분량 미달·출처 없음이면 한 번 다시 쓰고, 주제 고를 때 구글 노출 검색어를 넣는다', () => {
  assert.match(src, /const short = v\.chars < BLOG_PUB_MIN_CHARS/);
  assert.match(src, /sources는 반드시 \[쓸 수 있는 출처\] 목록의 주소로 2개 이상/);
  assert.match(src, /bJSON\(env, 'seo_queries', null\)/);
  assert.match(src, /bTopicPrompt\(own\.concat\(BLOG_EXIST\), 12, demand\)/);
  const tp = new Function('var BLOG_CATS=["서류·민원"]; function bToolList(){return "-";}\n' + fnText('bTopicPrompt') + '; return bTopicPrompt;')();
  assert.match(tp(['기존 글'], 12, [['근로계약서 양식', 120, 3, 8.4]]), /근로계약서 양식 \(노출 120, 평균 8\.4위\)/);
  assert.doesNotMatch(tp(['기존 글'], 12, []), /노출되는 검색어/);
  assert.match(seo, /\['query'\], 60\)/);
  assert.match(seo, /bPut\(env, 'seo_queries'/);
});

test('공개 글과 제목 틀이 같으면 한 번 다시 쓴다(사장님 "제목재작성" 2026-11-29)', () => {
  const env = [constText('B_STOP').replace(/^const /, 'var '), fnText('bCore'), fnText('bGrams'), fnText('bSim'), fnText('bTitleFrame'), fnText('bFrameClash'), 'return bFrameClash;'].join('\n');
  const bFrameClash = new Function(env)();
  const idx = [{status: 'pub', title: '강의록 PDF 용량 줄이기: 스캔본 인쇄 오류 해결 방법'}, {status: 'hold', title: '여권 PDF 용량 줄이기 방법'}];
  assert.match(bFrameClash('청약 소득금액증명원 PDF 용량 줄이기 및 제출 오류 해결 가이드', idx), /강의록/);
  assert.equal(bFrameClash('청약 서류 제출 전 확인할 것: 용량 초과로 반려될 때', idx), '');
  assert.equal(bFrameClash('강의록 PDF 용량 줄이기: 스캔본 인쇄 오류 해결 방법', idx), ''); // 자기 자신은 제외
  assert.match(src, /const clash = bFrameClash\(v\.art\.title, idx\);/);
  assert.match(src, /!bFrameClash\(v3\.art\.title, idx\) && v3\.issues\.length <= v\.issues\.length/);
});

test('매일 글: 공식 출처가 있으면 숫자 "사람 확인 필요" 표시가 자동 공개를 막지 않는다(2026-11-29 결정)', () => {
  const line = src.match(/const block = v\.flags\.filter\(([^\n]*)\);/);
  assert.ok(line, 'block 줄');
  const keep = new Function('hasOfficial', 'f', 'return ' + line[1].replace(/^f => /, '') + ';');
  const num = '숫자(금액·요율·기한) 포함 — 사람 확인 필요';
  assert.equal(keep(true, num), false, '출처 있으면 막지 않음');
  assert.equal(keep(false, num), true, '출처 없으면 막음');
  assert.equal(keep(true, '비공식 출처 2개 제외'), false);
  assert.equal(keep(true, 'Workers AI 예비 모델로 작성 — 자동 공개 보류'), true);
});
