// node tests/calc-pages.test.mjs — 연봉·단위·BMI·이력서·누끼 화면을 실제로 돌려 결과와 설명 속 숫자를 확인한다
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { openTool, ROOT } from './tool-dom.mjs';
const after = (slug) => fs.readFileSync(path.join(ROOT, 'tools', slug + '.after.html'), 'utf8');
const cells = (slug, id) => [...after(slug).split(`id="${id}"`)[1].split('</table>')[0].split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<small>.*?<\/small>/g, '').replace(/<[^>]+>/g, '').trim()));
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));

// ---- 단위 변환기: 2026-12-08~12-25 문법 오류로 멈춰 있던 화면 ----
let p = openTool('unit-converter');
const kind = (c) => p.set(p.document.querySelector(`input[value="${c}"]`));
const conv = (c, v, f, t) => { kind(c); p.set('uc-u1', f); p.set('uc-u2', t); p.set('uc-v', v); return p.big('uc-o'); };
assert.equal(p.big('uc-o'), '2.54 cm'); // 처음 화면: 1인치
for (const [c, v, f, t, want] of [['length', 1, 'mi', 'km', '1.6093 km'], ['length', 60, 'mi', 'km', '96.5606 km'], ['area', 84, 'm2', 'py', '25.41 평'], ['area', 1, 'py', 'm2', '3.3058 ㎡'],
  ['mass', 1, 'lb', 'g', '453.5924 g'], ['mass', 1, 'don', 'g', '3.75 g'], ['mass', 1, 'geun', 'g', '600 g'], ['volume', 1, 'gal', 'l', '3.7854 L'], ['volume', 1, 'floz', 'ml', '29.5735 mL'],
  ['temp', 350, 'f', 'c', '176.6667 ℃'], ['temp', -40, 'c', 'f', '-40 ℉'], ['temp', 0, 'c', 'k', '273.15 K'], ['length', 0, 'in', 'cm', '0 cm']]) assert.equal(conv(c, v, f, t), want);
assert.match((conv('temp', -500, 'c', 'f'), p.text('uc-o')), /절대영도/); assert.match((conv('length', '', 'in', 'cm'), p.text('uc-o')), /숫자를 입력/);
conv('mass', 3, 'don', 'g'); assert.equal(openTool('unit-converter', { hash: p.location.hash }).big('uc-o'), '11.25 g'); // 주소로 다시 열기
for (const [inch, diag, w, h] of cells('unit-converter', 'tv-table')) { const d = num(inch) * 2.54, k = Math.hypot(16, 9); assert.deepEqual([diag, w, h].map(num), [d, d * 16 / k, d * 9 / k].map((x) => +x.toFixed(1)), inch); }
for (const [f, c] of cells('unit-converter', 'temp-table')) assert.equal(num(c), +((num(f) - 32) * 5 / 9).toFixed(1), f);
for (const m of after('unit-converter').matchAll(/(\d)′(\d+)″ = ([\d.]+)cm/g)) assert.equal(+m[3], +((m[1] * 12 + +m[2]) * 2.54).toFixed(1), m[0]);
for (const m of after('unit-converter').matchAll(/(\d+)lb = ([\d.]+)kg/g)) assert.equal(+m[2], +(m[1] * 0.45359237).toFixed(1), m[0]);

// ---- BMI: 결과에 태그 글자가 보이던 화면 ----
p = openTool('bmi-calorie');
assert.equal(p.big('bmi-o'), '22.9 · 정상'); assert.equal(p.big('bmi-o', 1), '2,267 kcal'); assert.ok(!p.text('bmi-o').includes('<'));
for (const [w, want] of [[56, '18.3 · 저체중'], [70.3, '23.0 · 비만 전단계(과체중)'], [76.5, '25.0 · 1단계 비만'], [92, '30.0 · 2단계 비만'], [107.2, '35.0 · 3단계 고도비만']]) { p.set('bmi-w', w); assert.equal(p.big('bmi-o'), want); }
p.set('bmi-a', 15); assert.match(p.text('bmi-o'), /95백분위수/); assert.ok(!/비만 전단계|kcal/.test(p.text('bmi-o'))); // 19세 미만은 성인 구간을 쓰지 않음
for (const [h, range, pre, ob] of cells('bmi-calorie', 'bmi-table')) { const m2 = (num(h) / 100) ** 2, r = range.split('~').map(num); assert.deepEqual([...r, num(pre), num(ob)], [18.5, 22.9, 23, 25].map((x) => +(x * m2).toFixed(1)), h); }

// ---- 연봉: 2025년 요율로 계산하던 화면 ----
p = openTool('salary-calculator'); assert.match(p.text('sal-out'), /2026년 12월 요율/); // 12월에는 2026년이 먼저
assert.equal(p.row('sal-out', '국민연금 (4.75%)'), '148,810원'); assert.equal(p.big('sal-out'), '2,935,813원');
p.set('sal-y27'); assert.equal(p.row('sal-out', '국민연금 (5%)'), '156,650원'); assert.equal(p.big('sal-out'), '2,927,123원');
assert.match(openTool('salary-calculator', { today: '2027-01-01T00:00:00Z' }).text('sal-out'), /2027년 1월 요율/);
p.set('sal-sev', '13'); assert.equal(p.row('sal-out', '세전 월급'), '3,076,923원'); p.set('sal-sev', '12');
p.set('sal-m-month'); p.set('sal-amt', '3000000'); p.set('sal-taxfree', '0'); assert.equal(p.row('sal-out', '근로소득세'), '74,350원'); assert.equal(p.$('sal-amt').value, '3,000,000');
p.set('sal-m-year'); p.set('sal-taxfree', '200000');
for (const [year, month, a, b, gap] of cells('salary-calculator', 'net-table')) {
  const won = year === '1억 원' ? 1e8 : year.startsWith('2,683') ? 26835600 : num(year) * 10000; p.set('sal-amt', String(won));
  p.set('sal-y26'); assert.equal(p.big('sal-out'), a, year); p.set('sal-y27'); assert.equal(p.big('sal-out'), b, year);
  assert.equal(p.row('sal-out', '세전 월급'), month, year); assert.equal(num(a) - num(b), num(gap), year);
}
p.set('sal-amt', '40000000'); const fam = [...after('salary-calculator').split('id="family"')[1].matchAll(/: 월 ([\d,]+원)/g)].map((m) => m[1]);
[[1, 0], [2, 0], [3, 1], [4, 2]].forEach(([f, k], i) => { p.set('sal-fam', f); p.set('sal-kid', k); assert.equal(p.big('sal-out'), fam[i]); });
p.set('sal-fam', 1); p.set('sal-kid', 0); const free = num(p.big('sal-out')); p.set('sal-taxfree', '0'); assert.ok(after('salary-calculator').includes((free - num(p.big('sal-out'))).toLocaleString('ko-KR') + '원을 더 받습니다'));

// ---- 이력서: 경력을 비우면 제목까지 빠지고, 인쇄할 때 나머지 화면은 자리를 차지하지 않는다 ----
p = openTool('resume-builder'); assert.equal(p.$('pv-exp-h').hidden, false);
const box = p.$('rb-exp-list'), del = box.querySelector('[data-del-exp]'); box.dispatchEvent({ type: 'click', target: del }); assert.equal(p.$('pv-exp-h').hidden, true); assert.equal(p.text('pv-exp'), '');
const css = fs.readFileSync(path.join(ROOT, 'tools/resume-builder.html'), 'utf8').split('@media print')[1].split('</style>')[0]; assert.ok(/\.yh-after[^}]*display:none/.test(css) && !css.includes('visibility'));

// ---- 누끼: 가장자리 부드럽게(바깥 r픽셀만 옅게, 지운 곳은 그대로 0, 가는 선은 남김) ----
const src = fs.readFileSync(path.join(ROOT, 'tools/bg-cutout.html'), 'utf8'); assert.match(src, /\.bc-drop\{display:block/);
const feather = vm.runInNewContext(src.slice(src.indexOf('  function featherMask'), src.indexOf('  function render()')) + ';featherMask'), W = 20, H = 9, mask = new Uint8ClampedArray(W * H);
for (let y = 0; y < H; y++) { mask[y * W + 2] = 255; for (let x = 8; x < W; x++) mask[y * W + x] = 255; }
for (const r of [0, 1, 2, 3]) { const o = feather(mask, W, H, r), row = Array.from(o.slice(4 * W, 5 * W)); assert.equal(row[7], 0); assert.ok(row[2] > 0); assert.equal(row[8 + r], 255); if (r) assert.ok(row[8] > 120 && row[8] < 200); else assert.equal(row[8], 255); }
console.log('calc pages test OK');
