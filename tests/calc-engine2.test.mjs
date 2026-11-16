// node tests/calc-engine2.test.mjs — 계산기 2차(생활·금융) 숫자 검증
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/calc.js');
// 시급: 주 40시간 → 월 209시간(반올림), 10,320원 → 월 2,156,880원(209h)
assert.equal(Math.round(C.monthHours(40)), 209);
let h = C.hourlyConvert({ hourly: 10320, dayHours: 8, weekDays: 5 });
assert.equal(h.dayPay, 82560); assert.equal(h.holiday.pay, 82560); assert.equal(h.monthPay, 2156880);
assert.equal(Math.round(C.hourlyFromMonthly(2156880, 40).hourly), 10320);
assert.equal(C.monthHours(10), Math.round(10 * 365 / 7 / 12 * 100) / 100); // 15시간 미만 주휴 없음
// 부가세
assert.deepEqual(C.vat(1000000, 'supply'), { supply: 1000000, vat: 100000, total: 1100000 });
assert.deepEqual(C.vat(1100000, 'total'), { supply: 1000000, vat: 100000, total: 1100000 });
assert.equal(C.vat(55000, 'total').supply, 50000); assert.equal(C.vat(12345, 'supply').vat, 1234);
// 날짜
let d = C.dateDiff('2026-01-01', '2026-12-31'); assert.equal(d.days, 364); assert.equal(C.dateDiff('2026-01-01', '2026-12-31', true).days, 365);
assert.equal(C.addDays('2026-11-16', 100), '2027-02-24'); assert.equal(C.weekday('2026-11-16'), '월');
d = C.dateDiff('2024-02-29', '2025-02-28'); assert.equal(d.years, 1); // 민법: 2/29부터 1년은 다음 해 2/28
// 나이: 2000-05-10생, 2026-05-09 → 만 25 / 2026-05-10 → 만 26
assert.equal(C.age('2000-05-10', '2026-05-09').man, 25); assert.equal(C.age('2000-05-10', '2026-05-10').man, 26);
assert.equal(C.age('2000-05-10', '2026-05-10').yearAge, 26); assert.equal(C.age('2000-05-10', '2026-01-01').korean, 27);
assert.ok(C.age('2000-05-10', '2026-05-10').birthdayToday);
assert.equal(C.age('2004-02-29', '2026-01-10').nextBirthday, '2026-03-01');
// 대출: 1억, 연 4.8%, 12개월 원리금균등 → 월 8,559,... 총이자 약 2,712,…
let L = C.loan({ principal: 100000000, rate: 4.8, months: 12, method: 'equal' });
const r = 0.004, pmt = 100000000 * r / (1 - Math.pow(1 + r, -12));
assert.ok(Math.abs(L.first.pay - pmt) <= 1); assert.equal(L.last.balance, 0); assert.ok(Math.abs(L.totalInterest - (pmt * 12 - 1e8)) < 20);
L = C.loan({ principal: 12000000, rate: 6, months: 12, method: 'equalPrincipal' }); assert.equal(L.first.principal, 1000000); assert.equal(L.first.interest, 60000); assert.equal(L.last.balance, 0);
L = C.loan({ principal: 10000000, rate: 6, months: 12, method: 'bullet' }); assert.equal(L.totalInterest, 600000); assert.equal(L.last.principal, 10000000);
L = C.loan({ principal: 12000000, rate: 6, months: 12, method: 'equalPrincipal', grace: 2 }); assert.equal(L.rows[1].principal, 0); assert.equal(L.rows[2].principal, 1200000); assert.equal(L.last.balance, 0);
// 예금 1,000만, 연 3.5%, 12개월 단리 → 350,000, 일반과세 15.4% → 53,900
let s = C.savings({ kind: 'deposit', amount: 10000000, rate: 3.5, months: 12, tax: 'normal' });
assert.equal(s.interest, 350000); assert.equal(s.tax, 49000 + 4900); assert.equal(s.net, 10296100);
// 적금 월 50만, 연 4%, 12개월 단리 → 50만×0.04/12×78 = 130,000
s = C.savings({ kind: 'installment', amount: 500000, rate: 4, months: 12, tax: 'free' }); assert.equal(s.interest, 130000); assert.equal(s.tax, 0);
s = C.savings({ kind: 'deposit', amount: 10000000, rate: 3.5, months: 12, tax: 'favored' }); assert.equal(s.tax, 31500 + 1750);
assert.ok(C.savings({ kind: 'deposit', amount: 10000000, rate: 3.5, months: 12, compound: true, tax: 'free' }).interest > 350000);
// 평수: 84㎡ ≈ 25.41평, 32평 ≈ 105.79㎡
assert.equal(C.pyeong(84, 'm2').pyeong.toFixed(2), '25.41'); assert.equal(C.pyeong(32, 'py').m2.toFixed(2), '105.79');
// 할인
assert.equal(C.discount(50000, 30).sale, 35000); assert.equal(C.discount(50000, null, 42000).rate, 16);
console.log('calc engine2 test OK');
