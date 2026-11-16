// node tests/calc-engine.test.mjs — 계산기 엔진(assets/calc.js) 숫자 검증
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../assets/calc.js');

// 퇴직소득세: 퇴직금 1,500만·5년 → 산출 160,000 + 지방 16,000 (근속공제 500만, 환산 2,400만, 환산공제 1,760만, 과표 640만×6%)
let r = C.retirementTax(15000000, 5);
assert.equal(r.tenureDed, 5000000); assert.equal(r.conv, 24000000); assert.equal(r.convDed, 17600000); assert.equal(r.base, 6400000);
assert.equal(r.tax, 160000); assert.equal(r.local, 16000);
// 6,000만·20년 → 160,000 + 16,000
r = C.retirementTax(60000000, 20); assert.equal(r.tax, 160000); assert.equal(r.total, 176000);
// 근속공제가 퇴직금보다 크면 세금 0
assert.equal(C.retirementTax(3000000, 5).total, 0);
// 고액: 2억·10년 → 근속공제 1,500만, 환산 2.22억, 공제 6170+0.45*1.22억=11,660만, 과표 10,540만 → 35%-1544만=2,145.0만 → ×10/12
r = C.retirementTax(200000000, 10);
assert.equal(r.conv, 222000000); assert.equal(r.convDed, 116600000); assert.equal(r.base, 105400000);
assert.equal(r.tax, Math.floor((105400000 * 0.35 - 15440000) / 12 * 10 / 10) * 10);

// 재직기간: 2025-01-01 ~ 2025-12-31 → 365일, 1년, 퇴직일 2026-01-01
let t = C.tenure('2025-01-01', '2025-12-31'); assert.equal(t.days, 365); assert.equal(t.years, 1); assert.equal(t.retire, '2026-01-01'); assert.equal(t.taxYears, 1);
t = C.tenure('2020-03-02', '2026-06-30'); assert.equal(t.years, 6); assert.equal(t.months, 3); assert.equal(t.taxYears, 7);
// 평균임금 기간: 마지막 근무일 2026-06-30 → 4/1~6/30, 91일
let p = C.avgPeriod('2026-06-30'); assert.equal(p.from, '2026-04-01'); assert.equal(p.days, 91);

// 퇴직금: 월 300만, 3개월 900만/91일, 재직 365일 → 900만/91*30
let s = C.severance({ start: '2025-07-01', last: '2026-06-30', wage3m: 9000000 });
assert.equal(s.tenure.days, 365); assert.equal(s.pay, Math.floor(9000000 / 91 * 30 * 365 / 365)); assert.ok(s.eligible);
// 상여·연차수당 3/12 가산
s = C.severance({ start: '2025-07-01', last: '2026-06-30', wage3m: 9000000, bonusYear: 4000000, leavePayYear: 1200000 });
assert.equal(Math.round(s.total3), 9000000 + 1000000 + 300000);
// 통상임금이 더 크면 통상임금
s = C.severance({ start: '2025-07-01', last: '2026-06-30', wage3m: 3000000, ordinaryDaily: 100000 }); assert.ok(s.usedOrdinary); assert.equal(s.pay, 3000000);

// 주휴수당
assert.equal(C.weeklyHoliday(10320, 40).pay, 82560);
assert.equal(C.weeklyHoliday(10320, 20).pay, 41280);
assert.equal(C.weeklyHoliday(10320, 14).pay, 0);
assert.equal(C.weeklyHoliday(10000, 52).hours, 8); // 40시간 넘어도 8시간
assert.equal(C.minWageFor('2026-05-01'), 10320); assert.equal(C.minWageFor('2027-01-01'), 10700);

// 알바 퇴직금: 시급 10,320·주 20시간(5일×4시간), 1년 3개월
let a = C.partTimeSeverance({ start: '2025-04-01', last: '2026-06-30', hourly: 10320, weekHours: 20, weekDays: 5 });
assert.ok(a.eligible); assert.equal(a.holiday.pay, 41280); assert.equal(a.weekPay, 10320 * 20 + 41280);
assert.ok(Math.abs(a.avgDaily - a.weekPay / 7) < 1e-6);
assert.equal(a.pay, Math.floor(a.daily * 30 * a.tenure.days / 365));
assert.equal(C.partTimeSeverance({ start: '2025-04-01', last: '2026-06-30', hourly: 10320, weekHours: 14 }).pay, 0);
assert.equal(C.partTimeSeverance({ start: '2025-09-01', last: '2026-06-30', hourly: 10320, weekHours: 30 }).pay, 0); // 1년 미만
assert.ok(C.partTimeSeverance({ start: '2025-04-01', last: '2026-06-30', hourly: 9000, weekHours: 20 }).belowMin);

// 3.3%: 100만 → 소득세 30,000 지방 3,000 → 967,000
let w = C.withholding(1000000, 0.03); assert.equal(w.total, 33000); assert.equal(w.net, 967000);
assert.equal(C.grossFromNet(967000, 0.03).gross, 1000000);
assert.equal(C.grossFromNet(2900000, 0.03).net >= 2900000, true);
w = C.withholding(1000000, 0.08); assert.equal(w.total, 88000); // 기타소득 8.8%

// 프리랜서: 3.3% 뗀 월 290.1만 → 세전 300만
let f = C.freelancerSeverance({ start: '2024-01-01', last: '2026-06-30', monthly: 2901000, isNet: true });
assert.equal(f.monthlyGross, 3000000); assert.ok(f.eligible);
assert.equal(C.workerScore([1, 1, 1, 1, 1, 1, 1, 1]).level, 'high'); assert.equal(C.workerScore([]).level, 'low');

// 실업급여: 2026 퇴사, 3개월 900만/91일 → 98,901×60%=59,340 → 하한 66,048
let u = C.unemployment({ last: '2026-06-30', wage3m: 9000000, dayHours: 8, insuredYears: 4, over50: false });
assert.equal(u.lower, 66048); assert.equal(u.cap, 68100); assert.equal(u.daily, 66048); assert.equal(u.days, 180); assert.ok(u.hitLower);
u = C.unemployment({ last: '2026-06-30', wage3m: 15000000, dayHours: 8, insuredYears: 12, over50: true });
assert.equal(u.daily, 68100); assert.equal(u.days, 270); assert.ok(u.hitCap);
u = C.unemployment({ last: '2026-06-30', wage3m: 4000000, dayHours: 4, insuredYears: 0.8 });
assert.equal(u.lower, Math.round(10320 * 0.8 * 4)); assert.equal(u.days, 120);
u = C.unemployment({ last: '2025-12-30', wage3m: 15000000, insuredYears: 2 }); assert.equal(u.cap, 66000); assert.equal(u.minWage, 10030);
u = C.unemployment({ last: '2027-02-01', wage3m: 30000000, insuredYears: 2 }); assert.equal(u.cap, Math.round(10700 * 0.8 * 8)); assert.ok(u.capNote);
assert.equal(C.ubDays(1, false), 150); assert.equal(C.ubDays(10, true), 270);

// 4대보험 2026-08, 월 300만
let i = C.insurance({ month: '2026-08', pay: 3000000 });
assert.equal(i.worker.nps, 142500); assert.equal(i.worker.hi, 107850); assert.equal(i.worker.ei, 27000);
assert.equal(i.worker.ltc, Math.floor(Math.floor(Math.floor(3000000 * 0.0719 / 10) * 10 * 0.009448 / 0.0719 / 10) * 10 / 2 / 10) * 10);
// 국민연금 상한: 2026-06은 637만, 2026-07은 659만
assert.equal(C.insurance({ month: '2026-06', pay: 9000000 }).npsBase, 6370000);
assert.equal(C.insurance({ month: '2026-07', pay: 9000000 }).npsBase, 6590000);
assert.equal(C.insurance({ month: '2026-07', pay: 200000 }).npsBase, 410000);

// 연차
let L = C.annualLeave({ start: '2025-03-01', last: '2026-02-28' }); assert.equal(L.monthly, 11); assert.equal(L.total, 11); // 딱 1년이면 15일 없음
L = C.annualLeave({ start: '2025-03-01', last: '2026-03-01' }); assert.equal(L.total, 26);
L = C.annualLeave({ start: '2020-03-01', last: '2026-03-01' }); assert.equal(L.current, 17); // 6년 차: 15+floor(5/2)
assert.equal(C.annualLeave({ start: '2000-01-01', last: '2026-06-01' }).current, 25);
assert.equal(C.annualLeave({ start: '2025-03-01', last: '2026-03-01', small: true }).total, 0);
L = C.annualLeave({ start: '2026-01-15', last: '2026-04-20' }); assert.equal(L.monthly, 3);

// 건설 퇴직공제금
let c = C.constructionMutual({ oldDays: 200, newDays: 100, age: 50, quit: true });
assert.equal(c.principal, 200 * 6200 + 100 * 8200); assert.ok(c.eligible);
assert.equal(C.constructionMutual({ newDays: 200, age: 50, quit: true }).eligible, false);
assert.equal(C.constructionMutual({ newDays: 200, age: 66 }).eligible, true);
assert.equal(C.constructionMutual({ newDays: 300, age: 50, quit: false }).eligible, false);
let cs = C.constructionSeverance({ start: '2025-03-01', last: '2026-06-30', dailyWage: 180000, workDays3m: 60 });
assert.ok(cs.eligible); assert.ok(cs.daily >= 180000); // 통상임금(일당)이 더 크면 일당
console.log('calc engine test OK');
