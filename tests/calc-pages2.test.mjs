// node tests/calc-pages2.test.mjs — 날짜·디데이·나이·평수·부가세 화면과, 설명에 적은 숫자·날짜가 계산기 결과와 같은지 확인한다
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { openTool, ROOT } from './tool-dom.mjs';
const C = createRequire(import.meta.url)('../assets/calc.js');
const after = (slug) => fs.readFileSync(path.join(ROOT, 'tools', slug + '.after.html'), 'utf8');
const cells = (slug, id) => [...after(slug).split(`id="${id}"`)[1].split('</table>')[0].split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').trim()));
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));
// "2월 7일(일)" → 날짜. 연도가 없으면 앞뒤 문맥의 해를 쓴다. 적힌 요일이 실제와 다르면 실패
const day = (s, year = 2027) => { const m = s.match(/(?:(\d{4})년 )?(\d+)월 (\d+)일(?:\((.)\))?/); assert.ok(m, s); const d = `${m[1] || year}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; if (m[4]) assert.equal(C.weekday(d), m[4], s); return d; };

// ---- 날짜 ----
let p = openTool('date-calculator'); assert.equal(p.big('dt-r1'), '364일');
const later = (c, n, u) => { p.set('dt-c', c); p.set('dt-u', u); p.set('dt-n', n); return p.big('dt-r2'); };
assert.equal(later('2027-01-31', 1, 'm'), '2027-02-28 (일)'); assert.equal(later('2028-02-29', 1, 'y'), '2029-02-28 (수)'); assert.equal(later('2027-01-04', -2, 'w'), '2026-12-21 (월)'); assert.equal(later('2027-03-31', -1, 'm'), '2027-02-28 (일)');
assert.match((later('2027-01-04', 999999999, 'd'), p.text('dt-r2')), /확인해 주세요/); assert.match((later('', 1, 'm'), p.text('dt-r2')), /확인해 주세요/);
later('2027-01-31', 3, 'm'); assert.equal(openTool('date-calculator', { hash: p.location.hash }).big('dt-r2'), '2027-04-30 (금)');
for (const [n, ex, inc] of cells('date-calculator', 'count-table')) { assert.equal(later('2027-01-04', num(n), 'd').slice(0, 10), day(ex)); assert.equal(C.addDays('2027-01-04', num(n) - 1), day(inc)); }
for (const [s, term, end] of cells('date-calculator', 'contract-table')) { // 0시에 시작한 기간: 기산일에 해당하는 날의 전날, 그 날이 없으면 말일(민법 제160조)
  const a = day(s), n = num(term) * (term.includes('년') ? 12 : 1), t = C.addMonths(C.D(a), n); const same = C.S(t).slice(8) === a.slice(8); assert.equal(same ? C.addDays(C.S(t), -1) : C.S(t), day(end), s); }
for (const [name, d, sub] of cells('date-calculator', 'holiday-table')) { day(d); if (sub !== '없음') { const s = day(sub), w = C.weekday(s); assert.ok(!'토일'.includes(w) && s > day(d), name); } }
assert.equal(C.addDays('2027-01-08', 30), '2027-02-07'); assert.equal(C.weekday('2027-02-10'), '수');

// ---- 디데이 ----
p = openTool('dday-calculator'); assert.equal(p.big('dd-r'), 'D-328');
assert.ok(!p.location.hash.includes('dd-s')); p.set('dd-d', '2027-02-07'); assert.ok(!p.location.hash.includes('dd-s'));
assert.equal(openTool('dday-calculator', { hash: p.location.hash, today: '2027-02-01T00:00:00Z' }).big('dd-r'), 'D-6'); // 저장한 링크를 나중에 열면 그날 기준
p.set('dd-s', '2027-02-08'); assert.equal(p.big('dd-r'), 'D+1'); p.set('dd-1', true); assert.equal(p.big('dd-r'), 'D+2');
for (const [name, d, d100, d30] of cells('dday-calculator', 'dday-table')) { assert.equal(C.addDays(day(d), -100), day(d100), name); assert.equal(C.addDays(day(d), -30), day(d30), name); }
for (const [n, d] of cells('dday-calculator', 'anniv-table')) assert.equal(C.addDays('2027-01-01', num(n) - 1), day(d), n);

// ---- 나이 ----
p = openTool('age-calculator'); const age = (b, r) => { p.set('ag-r', r); p.set('ag-b', b); return [0, 1, 2].map((i) => num(p.big('ag-o', i))); };
for (const [y, before, on, old] of cells('age-calculator', 'age-table')) { assert.equal(age(num(y) + '-07-01', '2027-06-30')[0], num(before)); assert.deepEqual(age(num(y) + '-07-01', '2027-07-01'), [num(on), num(on), num(old)]); }
for (const [b, ...want] of cells('age-calculator', 'age-example')) assert.deepEqual(age(day(b), '2027-03-02'), want.map(num), b);
assert.equal(age('1990-06-15', '2027-01-04')[0], 36); assert.equal(C.S(C.addMonths(C.D('2026-06-15'), 6)), '2026-12-15'); assert.deepEqual(age('2008-02-29', '2027-02-28')[0], 18); assert.equal(age('2008-02-29', '2027-03-01')[0], 19);

// ---- 평수 ----
p = openTool('pyeong-calculator'); assert.equal(p.$('py-p').value, '25.41'); p.set('py-p', '1'); assert.equal(p.$('py-m').value, '3.31');
for (const [m, py] of cells('pyeong-calculator', 'pyeong-table')) { p.set('py-m', String(num(m))); assert.equal(p.$('py-p').value, num(py).toFixed(2), m); }
for (const [wh, m, py] of cells('pyeong-calculator', 'room-table')) { const [w, h] = wh.match(/[\d.]+/g).map(Number); assert.equal((w * h).toFixed(2), num(m).toFixed(2)); assert.equal(C.pyeong(w * h, 'm2').pyeong.toFixed(2), num(py).toFixed(2), wh); }
const man = (s) => { const m = s.replace(/,/g, '').match(/^(\d+)만 ?(\d*)/); return m[1] * 10000 + Number(m[2] || 0); };
for (const [m, py] of cells('pyeong-calculator', 'price-table')) assert.equal(Math.round(man(m) * 400 / 121), man(py), m);

// ---- 부가세 ----
p = openTool('vat-calculator'); assert.equal(p.big('vt-r', 2), '1,100,000원'); p.set('vt-d2');
for (const [t, s, v] of cells('vat-calculator', 'vat-table')) { p.set('vt-a', t); assert.equal(p.big('vt-r'), s, t); assert.equal(p.big('vt-r', 1), v, t); assert.equal(num(s) + num(v), num(t)); }
for (const [, rate, tax] of cells('vat-calculator', 'simple-table')) assert.equal(1e7 * num(rate) / 100 * 0.1, num(tax) * 10000);
console.log('calc pages2 test OK');
