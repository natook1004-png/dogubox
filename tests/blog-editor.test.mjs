import test from 'node:test';
import assert from 'node:assert/strict';
import { bSanitizeHtml, bParseEditorPost, bApplyEditor, bStepCheck, bSectionsToHtml } from '../src/blog/editor.mjs';

test('저장과 출력에서 스크립트와 이벤트 속성을 뺀다', () => {
  const html = bSanitizeHtml('<script>alert(1)</script><p onclick="alert(1)" style="color:red;background:url(javascript:1)">안녕</p><a href="javascript:alert(1)">x</a><a href="https://www.gov.kr/">정부24</a><img src="https://img.example/a.webp" alt="<b>화면</b>" data-step="1">');
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('onclick'), false);
  assert.equal(html.includes('javascript:'), false);
  assert.equal(html.includes('안녕'), true);
  assert.equal(html.includes('https://www.gov.kr/'), true);
  assert.equal(html.includes('data-step="1"'), true);
  assert.equal(html.includes('&lt;b&gt;화면'), true);
  assert.equal(html.includes('color:red'), false);
});

test('편집 저장과 다시 읽기가 같은 본문을 유지한다', () => {
  const state = bParseEditorPost({
    id: 'ab'.repeat(8),
    title: '부가세 <계산>',
    desc: '공급가와 세액',
    slug: 'vat-split',
    cat: '경제',
    tags: '부가세, 견적',
    tool: 'quotation',
    hero: '/blog/img/upabc.webp',
    status: 'draft',
    schedule: '',
    html: '<h2>답</h2><p>① 포함 선택</p><figure data-step="1"><img src="/blog/img/upabc.webp" alt="첫 화면"></figure>',
    shots: [{src: '/blog/img/upabc.webp', alt: '첫 화면', caption: '출처: 정부24 화면 캡쳐(개인정보 가림)'}]
  });
  const applied = bApplyEditor({sections: [], photos: [], stepShots: []}, {id: state.id, slug: 'old', status: 'draft'}, state, ['경제', 'PDF·문서']);
  assert.equal(applied.art.title, '부가세 <계산>');
  assert.equal(applied.art.bodyHtml.includes('<script'), false);
  assert.equal(applied.art.bodyHtml.includes('①'), true);
  assert.equal(applied.art.stepShots[0].n, 1);
  assert.equal(applied.meta.slug, 'vat-split');
  const again = bParseEditorPost({id: state.id, html: applied.art.bodyHtml, title: applied.art.title, shots: applied.art.stepShots, slug: applied.meta.slug, cat: '경제', status: 'draft'});
  assert.equal(again.html, applied.art.bodyHtml);
  assert.equal(bStepCheck(again.html, again.shots).ok, true);
  const bad = bStepCheck('<p>① 가</p><p>② 나</p><figure data-step="1"></figure>', [{src: '/blog/a.webp', n: 1}]);
  assert.equal(bad.ok, false);
});

test('기존 섹션을 편집용 HTML로 바꾼다', () => {
  const html = bSectionsToHtml({sections: [{h2: '답 <주의>', p: ['첫 문단'], steps: ['클릭']}], stepShots: []});
  assert.equal(html.includes('<h2>답 &lt;주의&gt;</h2>'), true);
  assert.equal(html.includes('<li>클릭</li>'), true);
});
