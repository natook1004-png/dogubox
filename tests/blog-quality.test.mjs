import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bDailyCap, bSlotPlan, bSlotAllowed, bCronSlotIndex, bUsageEstimate, bUsageText,
  bRefillQueue, bQueueDup, bScorePost, bVerifyNumbers, bCalcInsurance, bCalcVatIn,
  bLearnedPrompt, bLearnedAdminHtml, bDiffFeedback, bNotifyHold, bQualityStatus,
  bWritePipeline, BLOG_SCORE_MIN, BLOG_RATES_2026
} from '../src/blog/quality.mjs';

const tools = [{slug: 'quotation', short: '견적서'}, {slug: 'pdf-merge', short: 'PDF 합치기'}];

function goodArt() {
  const para = '부가세가 포함된 11,000원의 공급가액은 10,000원이고 세액은 1,000원입니다. 2026년 일반과세 부가세율은 10%이며 총액을 1.1로 나눠 반올림합니다. ';
  return {
    title: '부가세 포함 금액에서 공급가액을 나누는 법',
    desc: '부가세 10%가 포함된 금액을 공급가액과 세액으로 나누는 방법을 2026년 기준으로 계산 예시와 함께 정리합니다. 견적서에 그대로 옮길 수 있습니다.',
    summary: ['11,000원이면 공급가액 10,000원, 세액 1,000원입니다.', '포함 금액은 1.1로 나눕니다.', '국세청 안내를 확인합니다.'],
    sections: [
      {h2: '바로 답', p: [para + '도구박스 견적서의 부가세 포함과 같은 계산입니다.'], steps: []},
      {h2: '계산 예시', p: ['별도 금액 10,000원의 세액은 1,000원입니다. 2026년에도 일반과세는 10%입니다. 원 미만은 버립니다.'], steps: ['금액 입력', '포함 선택', '공급가 확인']},
      {h2: '견적서', p: ['견적서 화면에서 부가세 포함을 고르면 공급가와 세액이 나뉩니다. 파일은 브라우저 안에만 있습니다.'], steps: []},
      {h2: '확인할 것', p: ['면세 품목은 세액을 0으로 둡니다. 신청 전에 국세청 안내의 최신 문구를 다시 봅니다.'], steps: []}
    ],
    faq: [
      {q: '포함 금액인가요?', a: '총액에 세액이 들어 있으면 포함입니다. 1.1로 나눕니다.'},
      {q: '면세는요?', a: '면세는 세액이 없습니다.'},
      {q: '어디서 보나요?', a: '국세청 홈택스 안내를 봅니다.'}
    ],
    tools: ['quotation'],
    sources: [{name: '국세청', url: 'https://www.nts.go.kr/'}],
    examples: [{kind: 'vat-in', total: 11000, sup: 10000, tax: 1000}],
    cta: '/quotation/',
    cat: '경제'
  };
}

test('점수와 필수 항목', () => {
  const score = bScorePost(goodArt(), {topic: {t: '부가세 계산', kw: '부가세'}});
  assert.equal(score.pass, true);
  assert.ok(score.score >= BLOG_SCORE_MIN);
  assert.equal(score.checks.find(c => c.id === 'faq').pass, true);
  assert.equal(score.checks.find(c => c.id === 'jsonld').pass, true);
  const bad = goodArt();
  bad.summary = ['이번 글에서는 부가세를 알아보겠습니다.'];
  bad.faq = [];
  bad.sources = [];
  bad.examples = [{kind: 'vat-in', total: 11000, sup: 9000, tax: 2000}];
  bad.sections[0].p = ['안녕하세요 여러분, 유튜브에서 본 내용을 정리합니다. https://youtu.be/abc'];
  const low = bScorePost(bad, {topic: {t: '부가세', kw: '부가세'}});
  assert.equal(low.pass, false);
  assert.equal(low.hardOk, false);
  assert.ok(low.checks.some(c => c.id === 'sources' && !c.pass));
});

test('숫자 검증은 틀릴 때만 실패한다', () => {
  const ok = bVerifyNumbers(goodArt());
  assert.equal(ok.ok, true);
  const ins = bCalcInsurance(2000000);
  assert.equal(ins.pension, Math.floor(2000000 * BLOG_RATES_2026.pensionEmployee));
  assert.equal(ins.health, 71900);
  const bad = goodArt();
  bad.examples = [{kind: 'percent', base: 200, rate: 15, result: 40}];
  assert.equal(bVerifyNumbers(bad).ok, false);
  const noExample = goodArt();
  noExample.examples = [];
  noExample.sources = [];
  assert.equal(bVerifyNumbers(noExample).ok, false, '예시도 출처도 없으면 실패');
  noExample.sources = [{name: '국세청', url: 'https://www.nts.go.kr/'}];
  assert.equal(bVerifyNumbers(noExample).ok, true, '공식 출처가 있으면 예시 없이 통과(2026-11-29)');
  const plain = {title: 'PDF 합치기 상황', desc: '서류 여러 장을 하나로 합칩니다.', summary: ['합칩니다'], sections: [], faq: [], cat: 'PDF·문서', examples: []};
  assert.equal(bVerifyNumbers(plain).ok, true);
  assert.deepEqual(bCalcVatIn(11000), {sup: 10000, tax: 1000});
});

test('대기열은 비지 않고 겹치는 주제는 뺀다', () => {
  assert.equal(bQueueDup('퍼센트 계산하는 법', ['퍼센트 계산하는 법']), true);
  assert.equal(bQueueDup('날짜 사이 일수 계산하는 법', ['퍼센트 계산하는 법']), false);
  const taken = ['대출이자 계산하는 법', '대출이자 계산'];
  const q = bRefillQueue([], taken, 5, 8, tools);
  assert.ok(q.length >= 4);
  assert.equal(q.some(x => x.kw === '대출이자 계산'), false);
  assert.ok(q.some(x => /퍼센트|퇴직금|부가세|적금|시급|4대보험|날짜/.test(x.kw + x.t)));
  const everything = q.map(x => x.t + ' ' + x.kw);
  const again = bRefillQueue([], everything, 1, 6, tools);
  assert.ok(again.length >= 4);
  const all = [];
  for (const row of again.concat(q)) all.push(row.t, row.kw);
  const forced = bRefillQueue([], all, 7, 4, tools);
  assert.ok(forced.length >= 1);
});

test('보류하면 메일을 시도하고 없으면 기록한다', async () => {
  const logged = [];
  const silent = await bNotifyHold({}, {title: '부가세', reasons: ['점수 40점']}, {log: row => logged.push(row)});
  assert.equal(silent.sent, false);
  assert.equal(silent.via, 'log');
  assert.equal(logged.length, 1);
  assert.ok(logged[0].reasons.includes('점수 40점'));
  const mailed = await bNotifyHold({}, {title: '부가세', reasons: ['숫자 검증']}, {
    deliver: async () => ({sent: true, via: 'send_email'}),
    log: () => {}
  });
  assert.equal(mailed.sent, true);
  assert.equal(mailed.via, 'send_email');
  const decision = bQualityStatus({score: 40, pass: false, checks: [{id: 'faq', hard: true, pass: false, reason: 'FAQ 3개 미만'}]}, {ok: false, note: '예시 없음'}, []);
  assert.equal(decision.status, 'hold');
  assert.ok(decision.reasons.length > 0);
});

test('운영자 수정은 다음 프롬프트에 들어가고 화면에서는 이스케이프한다', () => {
  const diff = bDiffFeedback('세액은 대충 10%입니다', '세액은 공급가의 10%입니다');
  assert.ok(diff.rule.includes('세액'));
  const prompt = bLearnedPrompt([{rule: diff.rule}, {rule: '<script>alert(1)</script>'}]);
  assert.ok(prompt.includes(diff.rule));
  assert.ok(prompt.includes('<script>alert(1)</script>'));
  const html = bLearnedAdminHtml([{rule: '<script>'}]);
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('&lt;script&gt;'));
});

test('파이프라인은 검토 뒤에 다시 쓰고 점수를 매긴다', async () => {
  const calls = [];
  const raw = JSON.stringify(goodArt());
  const out = await bWritePipeline({t: '부가세 계산', kw: '부가세', cat: '경제'}, async (prompt, kind) => {
    calls.push(kind);
    if (kind === 'intent') return '{"intent":"calc","answer":"11,000원이면 10,000원"}';
    if (kind === 'outline') return '{"sections":[{"h2":"답"}]}';
    if (kind === 'review') return '{"notes":[],"original":true}';
    return raw;
  }, {rewriteMax: 1, today: '2026-11-10', tools, learned: [{rule: '세액과 공급가를 같이 쓴다'}]});
  assert.deepEqual(calls.slice(0, 5), ['intent', 'outline', 'draft', 'review', 'rewrite']);
  assert.equal(out.score.pass, true);
  assert.ok(calls.length >= 5);
});

test('하루 발행 수와 슬롯', () => {
  assert.equal(bDailyCap({}, {}), 2);
  assert.equal(bDailyCap({BLOG_DAILY_POSTS: '3'}, {}), 3);
  assert.equal(bDailyCap({BLOG_DAILY_POSTS: '9'}, {daily: 4}), 4);
  assert.equal(bDailyCap({BLOG_DAILY_POSTS: '3'}, {daily: 1}), 1);
  assert.equal(bDailyCap({BLOG_DAILY_POSTS: '0'}, {}), 2);
  assert.deepEqual(bSlotPlan(2), [0, 3]);
  assert.deepEqual(bSlotPlan(4), [0, 1, 2, 3]);
  assert.equal(bSlotAllowed(0, 0, 2), true);
  assert.equal(bSlotAllowed(1, 1, 2), false);
  assert.equal(bSlotAllowed(3, 1, 2), true);
  assert.equal(bSlotAllowed(2, 0, 2), true);
  assert.equal(bCronSlotIndex(new Date('2026-11-10T22:15:00Z')), 0);
  assert.equal(bCronSlotIndex(new Date('2026-11-10T08:15:00Z')), 3);
  const est = bUsageEstimate(2, {quality: true, capture: true});
  assert.equal(est.aiLow, 10);
  assert.equal(est.aiHigh, 22);
  assert.equal(est.browserHigh, 4);
  const off = bUsageEstimate(2, {quality: false, capture: false});
  assert.equal(off.browserHigh, 0);
  assert.ok(bUsageText(off).includes('Gemini'));
});

test('단계 불일치는 점수에서 막는다', () => {
  const score = bScorePost(goodArt(), {capture: {attempted: true, fallback: false, stepCount: 3, photoCount: 2, bodyCount: 3, shots: [{}, {}]}});
  assert.equal(score.checks.find(c => c.id === 'capture').pass, false);
  assert.equal(score.pass, false);
  const fallback = bScorePost(goodArt(), {capture: {attempted: true, fallback: true, shots: []}});
  assert.equal(fallback.checks.find(c => c.id === 'capture').pass, true);
});
