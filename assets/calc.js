/* 도구박스 계산기 엔진 (2026-11-16). 노무·세금 계산은 모두 브라우저에서 하고 서버로 보내지 않는다.
 * 기준값은 RATES 한곳에서만 고친다. 날짜는 'YYYY-MM-DD' 문자열(UTC 자정)로 다룬다. */
(function (root) {
  'use strict';
  var DAY = 86400000;

  // ---- 기준값 (출처·기준일은 각 도구 페이지 아래 "계산 기준"에 적는다) ----
  var RATES = {
    asOf: '2026-12-25',
    minWage: { 2024: 9860, 2025: 10030, 2026: 10320, 2027: 10700 },
    // 구직급여 1일 상한액(이직일 기준). 2027년은 고시 전이라 하한과 비교해 큰 값을 쓴다.
    ubCap: [['2019-01-01', 66000], ['2026-01-01', 68100]],
    // 국민연금 기준소득월액 상·하한(적용 시작일)
    npsLimit: [['2025-07-01', 400000, 6370000], ['2026-07-01', 410000, 6590000]],
    npsRate: [['2025-01-01', 0.09], ['2026-01-01', 0.095], ['2027-01-01', 0.10]],
    hiRate: [['2025-01-01', 0.0709], ['2026-01-01', 0.0719]], // 2027년 7.19% 동결(2026-09-08 건강보험정책심의위원회)
    ltcRate: [['2025-01-01', 0.009182], ['2026-01-01', 0.009448], ['2027-01-01', 0.009994]], // 소득 대비. 2027년 0.9994%(2026-12-22 국무회의 의결)
    eiWorker: 0.009, // 2027년 1.0% 인상안은 2026-09-22 입법예고, 2026-12-23 기준 공포 전 → 공포되면 고친다
    // 건설근로자 퇴직공제: 공제부금 일액 중 퇴직공제금 적립분(부가금 제외)
    cwDaily: { old: { total: 6500, retire: 6200 }, now: { total: 8700, retire: 8200 }, since: '2026-04-01' }
  };

  // ---- 날짜 ----
  function D(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]); return isNaN(t) ? null : t; }
  function S(t) { return new Date(t).toISOString().slice(0, 10); }
  function addMonths(t, n) { var d = new Date(t), y = d.getUTCFullYear(), mo = d.getUTCMonth() + n, day = d.getUTCDate(); var last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return Date.UTC(y, mo, Math.min(day, last)); }
  function addYears(t, n) { return addMonths(t, 12 * n); }
  function days(a, b) { return Math.round((b - a) / DAY); }
  function pick(list, dateStr) { var v = list[0]; for (var i = 0; i < list.length; i++) if (dateStr >= list[i][0]) v = list[i]; return v; }

  // ---- 숫자 ----
  function n(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; var x = parseFloat(String(v == null ? '' : v).replace(/[,\s원]/g, '')); return isFinite(x) ? x : 0; }
  function trunc10(x) { return Math.floor(Math.round(x * 1e6) / 1e7) * 10; } // 부동소수점 오차(26999.999…)를 먼저 바로잡고 10원 미만 절사
  function won(x) { return Math.round(x).toLocaleString('ko-KR') + '원'; }

  // ---- 재직기간 ----
  // start: 입사일, last: 마지막 근무일. 퇴직일 = 마지막 근무일 다음 날.
  function tenure(start, last) {
    var s = D(start), l = D(last);
    if (s == null || l == null || l < s) return null;
    var retire = l + DAY, totalDays = days(s, retire);
    var y = 0; while (addYears(s, y + 1) <= retire) y++;
    var m = 0; while (addMonths(addYears(s, y), m + 1) <= retire) m++;
    var dRest = days(addMonths(addYears(s, y), m), retire);
    var taxYears = y + (addYears(s, y) < retire ? 1 : 0);
    return { start: S(s), last: S(l), retire: S(retire), days: totalDays, years: y, months: m, restDays: dRest, taxYears: Math.max(1, taxYears) };
  }
  // 퇴직일 전 3개월(평균임금 산정기간)의 날짜와 일수
  function avgPeriod(last) {
    var l = D(last); if (l == null) return null;
    var retire = l + DAY, from = addMonths(retire, -3);
    return { from: S(from), to: S(l), days: days(from, retire) };
  }

  // ---- 소득세 기본세율(2023년 귀속 이후) ----
  var BRACKETS = [[14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000], [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000], [500000000, 0.40, 25940000], [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]];
  function incomeTax(base) { if (base <= 0) return 0; for (var i = 0; i < BRACKETS.length; i++) if (base <= BRACKETS[i][0]) return base * BRACKETS[i][1] - BRACKETS[i][2]; return 0; }
  function bracketRate(base) { for (var i = 0; i < BRACKETS.length; i++) if (base <= BRACKETS[i][0]) return BRACKETS[i][1]; return 0.45; }

  // ---- 퇴직소득세 (2023.1.1 이후 퇴직) ----
  function tenureDeduction(y) {
    if (y <= 5) return 1000000 * y;
    if (y <= 10) return 5000000 + 2000000 * (y - 5);
    if (y <= 20) return 15000000 + 2500000 * (y - 10);
    return 40000000 + 3000000 * (y - 20);
  }
  function convDeduction(x) {
    if (x <= 8000000) return x;
    if (x <= 70000000) return 8000000 + (x - 8000000) * 0.6;
    if (x <= 100000000) return 45200000 + (x - 70000000) * 0.55;
    if (x <= 300000000) return 61700000 + (x - 100000000) * 0.45;
    return 151700000 + (x - 300000000) * 0.35;
  }
  function retirementTax(pay, years) {
    pay = Math.max(0, Math.floor(n(pay))); years = Math.max(1, Math.ceil(n(years)));
    var ded = Math.min(pay, tenureDeduction(years));
    var conv = Math.floor((pay - ded) * 12 / years);
    var convDed = Math.min(conv, Math.floor(convDeduction(conv)));
    var base = Math.max(0, conv - convDed);
    var convTax = incomeTax(base);
    var tax = trunc10(convTax / 12 * years);
    var local = trunc10(tax * 0.1);
    return { pay: pay, years: years, tenureDed: ded, conv: conv, convDed: convDed, base: base, rate: base > 0 ? bracketRate(base) : 0,
      convTax: Math.floor(convTax), tax: tax, local: local, total: tax + local, net: pay - tax - local, eff: pay ? (tax + local) / pay : 0 };
  }

  // ---- 퇴직금 ----
  // o: { start, last, wage3m, bonusYear, leavePayYear, ordinaryDaily }
  function severance(o) {
    var t = tenure(o.start, o.last); if (!t) return { error: '입사일과 마지막 근무일을 확인해 주세요.' };
    var p = avgPeriod(o.last);
    var total3 = n(o.wage3m) + n(o.bonusYear) * 3 / 12 + n(o.leavePayYear) * 3 / 12;
    var avg = total3 / p.days, ord = n(o.ordinaryDaily), usedOrd = ord > avg;
    var daily = usedOrd ? ord : avg;
    var pay = Math.floor(daily * 30 * t.days / 365);
    return { tenure: t, period: p, total3: total3, avgDaily: avg, ordinaryDaily: ord, usedOrdinary: usedOrd, daily: daily,
      eligible: t.days >= 365, pay: pay, tax: retirementTax(pay, t.taxYears) };
  }

  // ---- 주휴수당 ----
  function weeklyHoliday(hourly, weekHours) {
    var h = n(weekHours), w = n(hourly);
    if (h < 15) return { eligible: false, hours: 0, pay: 0 };
    var hrs = Math.min(h, 40) / 40 * 8;
    return { eligible: true, hours: hrs, pay: Math.round(hrs * w) };
  }
  function minWageFor(dateStr) { var y = +String(dateStr || '').slice(0, 4); var mw = RATES.minWage; if (mw[y]) return mw[y]; var ys = Object.keys(mw).map(Number).sort(); return y < ys[0] ? mw[ys[0]] : mw[ys[ys.length - 1]]; }

  // ---- 알바 퇴직금 ----
  // o: { start, last, hourly, weekHours, extraMonthly(연장·야간 등 월평균 추가수당) }
  function partTimeSeverance(o) {
    var t = tenure(o.start, o.last); if (!t) return { error: '입사일과 마지막 근무일을 확인해 주세요.' };
    var p = avgPeriod(o.last), w = n(o.hourly), h = n(o.weekHours);
    var hol = weeklyHoliday(w, h);
    var weekPay = w * h + hol.pay;
    var wage3m = weekPay * p.days / 7 + n(o.extraMonthly) * 3;
    var avg = wage3m / p.days;
    var dayHours = n(o.dayHours) || (h ? Math.min(8, h / Math.max(1, n(o.weekDays) || 5)) : 0);
    var ord = w * dayHours;
    var daily = Math.max(avg, ord);
    var pay = (t.days >= 365 && h >= 15) ? Math.floor(daily * 30 * t.days / 365) : 0;
    var mw = minWageFor(t.last);
    return { tenure: t, period: p, holiday: hol, weekPay: weekPay, wage3m: wage3m, avgDaily: avg, ordinaryDaily: ord, daily: daily,
      okYear: t.days >= 365, okHours: h >= 15, eligible: t.days >= 365 && h >= 15, pay: pay, tax: retirementTax(pay, t.taxYears), minWage: mw, belowMin: w > 0 && w < mw };
  }

  // ---- 3.3% (사업소득 원천징수) ----
  function withholding(gross, rate) { // rate 0.03(사업소득) 또는 0.08(기타소득 필요경비 60% 공제 뒤 20%)
    var g = Math.floor(n(gross)); var it = trunc10(Math.round(g * rate * 1e6) / 1e6); var lt = trunc10(it * 0.1);
    return { gross: g, incomeTax: it, localTax: lt, total: it + lt, net: g - it - lt };
  }
  function grossFromNet(net, rate) {
    // 10원 미만 절사 때문에 같은 실수령액이 나오는 세전 금액이 여럿일 수 있어, 단순 역산값에 가장 가까운 것을 고른다.
    var target = Math.floor(n(net)), g0 = Math.round(target / (1 - rate * 1.1)), best = null;
    for (var g = Math.max(0, g0 - 60); g <= g0 + 60; g++) if (withholding(g, rate).net === target && (best === null || Math.abs(g - g0) < Math.abs(best - g0))) best = g;
    if (best === null) { best = g0; while (withholding(best, rate).net < target) best++; }
    return withholding(best, rate);
  }

  // ---- 프리랜서 퇴직금 추정 (근로자로 인정될 때) ----
  // o: { start, last, monthly(최근 3개월 월평균 받은 금액), isNet(3.3% 뗀 금액이면 true) }
  function freelancerSeverance(o) {
    var t = tenure(o.start, o.last); if (!t) return { error: '일 시작일과 마지막 일한 날을 확인해 주세요.' };
    var p = avgPeriod(o.last);
    var monthlyGross = o.isNet ? grossFromNet(o.monthly, 0.03).gross : Math.floor(n(o.monthly));
    var wage3m = monthlyGross * 3, avg = wage3m / p.days;
    var pay = t.days >= 365 ? Math.floor(avg * 30 * t.days / 365) : 0;
    var wh = withholding(monthlyGross, 0.03);
    return { tenure: t, period: p, monthlyGross: monthlyGross, withheld: wh, wage3m: wage3m, avgDaily: avg, eligible: t.days >= 365, pay: pay, tax: retirementTax(pay, t.taxYears) };
  }
  // 근로자성 판단 요소(대법원 2004다29736 등에서 든 요소를 쉬운 말로). 가중치는 참고용.
  var WORKER_SIGNS = [
    ['업무 내용·방법을 회사가 정하고 지시·감독한다', 3],
    ['출퇴근 시간과 근무 장소가 정해져 있다', 3],
    ['회사 규칙(복무·인사 규정)을 지켜야 하고 어기면 불이익이 있다', 2],
    ['다른 사람에게 일을 대신 맡길 수 없다(본인이 직접 해야 한다)', 2],
    ['장비·도구·작업 공간을 회사가 마련해 준다', 1],
    ['성과가 아니라 일한 시간·기간에 따라 정해진 돈을 받는다', 2],
    ['한 회사 일만 계속한다(다른 곳 일을 하기 어렵다)', 1],
    ['일이 손해가 나도 내 돈을 잃는 구조가 아니다(사업 위험을 지지 않는다)', 1]
  ];
  function workerScore(checks) {
    var max = 0, got = 0; WORKER_SIGNS.forEach(function (s, i) { max += s[1]; if (checks[i]) got += s[1]; });
    var r = got / max; return { got: got, max: max, ratio: r, level: r >= 0.6 ? 'high' : r >= 0.35 ? 'mid' : 'low' };
  }

  // ---- 퇴직소득세 외: 실업급여(구직급여) ----
  var UB_DAYS = [[1, 120, 120], [3, 150, 180], [5, 180, 210], [10, 210, 240], [Infinity, 240, 270]];
  function ubDays(insuredYears, over50) { for (var i = 0; i < UB_DAYS.length; i++) if (insuredYears < UB_DAYS[i][0]) return over50 ? UB_DAYS[i][2] : UB_DAYS[i][1]; return 0; }
  // o: { last, wage3m, dayHours(1일 소정근로시간), insuredYears, over50 }
  function unemployment(o) {
    var p = avgPeriod(o.last); if (!p) return { error: '마지막 근무일을 확인해 주세요.' };
    var retire = S(D(o.last) + DAY), mw = minWageFor(retire);
    var hours = Math.min(8, Math.max(1, n(o.dayHours) || 8));
    var avg = n(o.wage3m) / p.days;
    var lower = Math.round(mw * 0.8 * hours);
    var cap = pick(RATES.ubCap, retire)[1];
    var capNote = '';
    if (+retire.slice(0, 4) >= 2027) { var lower8 = Math.round(mw * 0.8 * 8); if (lower8 > cap) { cap = lower8; capNote = '2027년 상한액은 아직 고시되지 않아, 하한액(최저임금 80%×8시간)으로 잡았습니다.'; } }
    var raw = avg * 0.6;
    var daily = Math.round(Math.min(Math.max(raw, lower), Math.max(cap, lower)));
    var dd = ubDays(n(o.insuredYears), !!o.over50);
    return { period: p, retire: retire, minWage: mw, avgDaily: avg, raw: raw, lower: lower, cap: cap, capNote: capNote,
      daily: daily, days: dd, total: daily * dd, monthly: daily * 30, hitCap: raw > cap, hitLower: raw < lower };
  }

  // ---- 4대보험 (근로자·사업주) ----
  // o: { month:'YYYY-MM', pay(월 과세 보수), erEmployRate(사업주 고용안정·직업능력 요율), accidentRate }
  function insurance(o) {
    var d = (o.month || '2026-01') + '-01', pay = Math.max(0, Math.floor(n(o.pay)));
    var lim = pick(RATES.npsLimit, d), npsBase = Math.min(Math.max(Math.floor(pay / 1000) * 1000, lim[1]), lim[2]);
    var npsR = pick(RATES.npsRate, d)[1], hiR = pick(RATES.hiRate, d)[1], ltcR = pick(RATES.ltcRate, d)[1];
    var nps = trunc10(npsBase * npsR / 2);
    var hiTotal = trunc10(pay * hiR), hi = trunc10(hiTotal / 2);
    var ltcTotal = trunc10(hiTotal * ltcR / hiR), ltc = trunc10(ltcTotal / 2);
    var ei = trunc10(pay * RATES.eiWorker);
    var erEi = trunc10(pay * (RATES.eiWorker + n(o.erEmployRate)));
    var acc = trunc10(pay * n(o.accidentRate));
    var worker = nps + hi + ltc + ei, employer = nps + (hiTotal - hi) + (ltcTotal - ltc) + erEi + acc;
    return { pay: pay, npsBase: npsBase, npsLimit: lim, rates: { nps: npsR, hi: hiR, ltc: ltcR, ltcOfHi: ltcR / hiR },
      worker: { nps: nps, hi: hi, ltc: ltc, ei: ei, total: worker },
      employer: { nps: nps, hi: hiTotal - hi, ltc: ltcTotal - ltc, ei: erEi, acc: acc, total: employer } };
  }

  // ---- 근로소득 간이세액 (소득세법 시행령 별표 2, 2026-02-27 개정) ----
  // 표(월급여 구간 × 공제대상가족 수)를 만든 식으로 계산한다. 공식 표 164칸과 대조: tests/calc-wage-tax.test.mjs
  // 연금보험료공제는 표가 쓰는 값(4.5%, 월 449만원 상한)이라 실제 국민연금 요율과 다르다.
  function wageDeduction(x) { // 근로소득공제
    if (x <= 5000000) return x * 0.7;
    if (x <= 15000000) return 3500000 + (x - 5000000) * 0.4;
    if (x <= 45000000) return 7500000 + (x - 15000000) * 0.15;
    if (x <= 100000000) return 12000000 + (x - 45000000) * 0.05;
    return Math.min(20000000, 14750000 + (x - 100000000) * 0.02);
  }
  var WAGE_SPECIAL = [[3100000, 0.04, 0.015, 0.005], [3600000, 0.04, 0.02, 0.01], [5000000, 0.07, 0.05, 0.03]]; // 가족 1명·2명·3명 이상
  function wageTableTax(mid, k) { // mid: 월급여 구간의 가운데 값
    var x = mid * 12, r = WAGE_SPECIAL[Math.min(k, 3) - 1], sp;
    if (x <= 30000000) sp = r[0] + x * r[1];
    else if (x <= 45000000) sp = r[0] + x * r[1] - (x - 30000000) * 0.05;
    else if (x <= 70000000) sp = r[0] + x * r[2];
    else sp = r[0] + x * r[3];
    if (k >= 3 && x > 40000000) sp += (x - 40000000) * 0.04;
    var t = incomeTax(x - wageDeduction(x) - 1500000 * k - Math.min(mid, 4490000) * 0.045 * 12 - sp);
    var credit = t <= 500000 ? t * 0.55 : 275000 + (t - 500000) * 0.3;
    var cap = x <= 55000000 ? 660000 : x <= 70000000 ? 630000 : 500000;
    var v = trunc10((t - Math.min(credit, cap)) / 12);
    return v < 1000 ? 0 : v;
  }
  // monthly: 비과세를 뺀 월급여, family: 공제대상가족 수(본인 포함), kids: 그중 8세 이상 20세 이하 자녀 수
  function wageTax(monthly, family, kids) {
    var m = Math.max(0, Math.floor(n(monthly))), k = Math.min(11, Math.max(1, Math.floor(n(family)) || 1)), c = Math.min(k - 1, Math.max(0, Math.floor(n(kids)))), v;
    if (m < 10000000) {
      var step = m < 1500000 ? 5000 : m < 3000000 ? 10000 : 20000;
      v = wageTableTax(Math.floor(m / step) * step + step / 2, k);
    } else {
      v = wageTableTax(10000000, k);
      if (m > 87000000) v += 31034600 + (m - 87000000) * 0.45;
      else if (m > 45000000) v += 13394600 + (m - 45000000) * 0.42;
      else if (m > 30000000) v += 7394600 + (m - 30000000) * 0.40;
      else if (m > 28000000) v += 6610600 + (m - 28000000) * 0.98 * 0.40;
      else if (m > 14000000) v += 1397000 + (m - 14000000) * 0.98 * 0.38;
      else if (m > 10000000) v += 25000 + (m - 10000000) * 0.98 * 0.35;
      v = trunc10(v);
    }
    var kidOff = c === 0 ? 0 : c === 1 ? 20830 : 45830 + (c - 2) * 33330;
    var tax = Math.max(0, v - kidOff);
    return { tax: tax, local: trunc10(tax * 0.1), table: v, kidOff: kidOff, family: k, kids: c };
  }
  // 월급 실수령액. o: { month:'YYYY-MM', gross(세전 월급), taxFree(비과세), family, kids }
  function netPay(o) {
    var gross = Math.max(0, Math.floor(n(o.gross))), free = Math.min(gross, Math.max(0, Math.floor(n(o.taxFree)))), taxable = gross - free;
    var ins = insurance({ month: o.month, pay: taxable }), w = taxable > 0 ? ins.worker : { nps: 0, hi: 0, ltc: 0, ei: 0, total: 0 };
    var t = wageTax(taxable, o.family, o.kids), ded = w.total + t.tax + t.local;
    return { gross: gross, taxFree: free, taxable: taxable, nps: w.nps, hi: w.hi, ltc: w.ltc, ei: w.ei, tax: t.tax, local: t.local, deduction: ded, net: gross - ded, rates: ins.rates, npsLimit: ins.npsLimit, npsBase: ins.npsBase };
  }

  // ---- 연차 ----
  // o: { start, last(기준일 또는 마지막 근무일), small(5인 미만) }
  function annualLeave(o) {
    var s = D(o.start), l = D(o.last); if (s == null || l == null || l < s) return { error: '입사일과 기준일을 확인해 주세요.' };
    if (o.small) return { small: true, rows: [], total: 0 };
    var rows = [], monthly = 0;
    for (var m = 1; m <= 11; m++) { var md = addMonths(s, m); if (md <= l && md < addYears(s, 1) + DAY) monthly++; }
    if (monthly) rows.push({ label: '입사 첫해(1개월 개근마다 1일)', days: monthly });
    for (var k = 1; k < 60; k++) {
      var ad = addYears(s, k); if (ad > l) break; // 1년+1일째 근로관계가 있어야 생김
      var dd = Math.min(25, 15 + Math.floor((k - 1) / 2));
      rows.push({ label: k + '년 차 근무를 마친 뒤(' + S(ad) + ')', days: dd });
    }
    var total = rows.reduce(function (a, r) { return a + r.days; }, 0);
    var t = tenure(o.start, o.last);
    return { small: false, rows: rows, total: total, monthly: monthly, years: t ? t.years : 0, current: rows.length ? rows[rows.length - 1].days : 0 };
  }

  // ---- 건설 일용직 퇴직공제금 ----
  // o: { oldDays, newDays, otherDays, otherRate, age, quit(건설업 퇴직), dead }
  function constructionMutual(o) {
    var a = Math.max(0, Math.floor(n(o.oldDays))), b = Math.max(0, Math.floor(n(o.newDays))), c = Math.max(0, Math.floor(n(o.otherDays)));
    var r = RATES.cwDaily, total = a + b + c;
    var principal = a * r.old.retire + b * r.now.retire + c * n(o.otherRate);
    var age = n(o.age), ok, why;
    if (total >= 252) { ok = !!o.quit || age >= 60 || !!o.dead; why = ok ? '적립일수 252일 이상' + (age >= 60 ? '·만 60세 이상' : o.dead ? '·사망' : '·건설업 퇴직') : '252일은 채웠지만, 건설업을 그만두거나 만 60세가 되어야 청구할 수 있습니다.'; }
    else { ok = age >= 65 || !!o.dead; why = ok ? '252일 미만이지만 ' + (age >= 65 ? '만 65세 이상' : '사망') + '이라 청구할 수 있습니다.' : '적립일수가 ' + (252 - total) + '일 모자랍니다(252일 필요).'; }
    return { days: total, oldDays: a, newDays: b, otherDays: c, principal: principal, eligible: ok, reason: why, need: Math.max(0, 252 - total), rate: r };
  }
  function constructionSeverance(o) { // 같은 사업주에 1년 이상 계속 고용된 경우의 법정 퇴직금
    var t = tenure(o.start, o.last); if (!t) return { error: '같은 회사에서 처음 일한 날과 마지막 근무일을 확인해 주세요.' };
    var p = avgPeriod(o.last);
    var wage3m = n(o.dailyWage) * n(o.workDays3m);
    var avg = wage3m / p.days;
    // 근로기준법 제2조②: 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 본다. 일용직 1일 통상임금 ≈ 연장수당을 뺀 일당.
    var ord = n(o.ordinaryDaily) || n(o.dailyWage);
    var daily = Math.max(avg, ord);
    var pay = t.days >= 365 ? Math.floor(daily * 30 * t.days / 365) : 0;
    return { tenure: t, period: p, wage3m: wage3m, avgDaily: avg, daily: daily, usedFloor: ord > avg, eligible: t.days >= 365, pay: pay, tax: retirementTax(pay, t.taxYears) };
  }

  // ===== 2차: 생활·금융 계산 =====
  // 시급 ↔ 일·주·월·연 (주휴 포함 월 소정근로시간: 40시간이면 209시간)
  function monthHours(weekHours) { var h = Math.min(n(weekHours), 52); var hol = h >= 15 ? Math.min(h, 40) / 40 * 8 : 0; var raw = (h + hol) * 365 / 7 / 12; return h === 40 ? 209 : Math.round(raw * 100) / 100; } // 주 40시간은 고용노동부 기준 209시간
  function hourlyConvert(o) {
    var w = n(o.hourly), dh = n(o.dayHours), wd = n(o.weekDays), wh = dh * wd;
    var hol = weeklyHoliday(w, wh), mh = monthHours(wh);
    return { hourly: w, dayPay: Math.round(w * dh), weekPay: Math.round(w * wh), holiday: hol, weekWithHoliday: Math.round(w * wh + hol.pay),
      monthHours: mh, monthPay: Math.round(w * mh), yearPay: Math.round(w * mh * 12), weekHours: wh };
  }
  function hourlyFromMonthly(monthly, weekHours) { var mh = monthHours(weekHours || 40); return { monthHours: mh, hourly: mh ? n(monthly) / mh : 0 }; }
  // 부가세 10%
  function vat(amount, mode) {
    var a = Math.floor(n(amount));
    if (mode === 'total') { var supply = Math.round(a / 1.1); return { supply: supply, vat: a - supply, total: a }; }
    var v = Math.floor(Math.round(a * 0.1 * 1e6) / 1e6); return { supply: a, vat: v, total: a + v };
  }
  // 날짜
  function dateDiff(a, b, includeStart) {
    var x = D(a), y = D(b); if (x == null || y == null) return null;
    var sign = y >= x ? 1 : -1, lo = Math.min(x, y), hi = Math.max(x, y);
    var d = days(lo, hi) + (includeStart ? 1 : 0);
    var yy = 0; while (addYears(lo, yy + 1) <= hi) yy++;
    var mm = 0; while (addMonths(addYears(lo, yy), mm + 1) <= hi) mm++;
    var rest = days(addMonths(addYears(lo, yy), mm), hi);
    return { sign: sign, days: d, weeks: Math.floor(d / 7), weekRest: d % 7, years: yy, months: mm, restDays: rest, totalMonths: yy * 12 + mm };
  }
  function addDays(a, k) { var x = D(a); return x == null ? null : S(x + Math.round(n(k)) * DAY); }
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function weekday(a) { var x = D(a); return x == null ? '' : WEEK[new Date(x).getUTCDay()]; }
  // 나이
  function age(birth, ref) {
    var b = D(birth), r = D(ref); if (b == null || r == null || r < b) return null;
    var bd = new Date(b), rd = new Date(r);
    var man = rd.getUTCFullYear() - bd.getUTCFullYear();
    var passed = rd.getUTCMonth() > bd.getUTCMonth() || (rd.getUTCMonth() === bd.getUTCMonth() && rd.getUTCDate() >= bd.getUTCDate());
    if (!passed) man--;
    var yearAge = rd.getUTCFullYear() - bd.getUTCFullYear();
    var next = Date.UTC(rd.getUTCFullYear() + (passed ? 1 : 0), bd.getUTCMonth(), bd.getUTCDate());
    if (bd.getUTCMonth() === 1 && bd.getUTCDate() === 29 && new Date(next).getUTCMonth() !== 1) next = Date.UTC(new Date(next).getUTCFullYear(), 2, 1); // 윤일생: 평년엔 3월 1일
    return { man: man, yearAge: yearAge, korean: yearAge + 1, daysLived: days(b, r), nextBirthday: S(next), toNext: days(r, next), birthdayToday: passed && rd.getUTCMonth() === bd.getUTCMonth() && rd.getUTCDate() === bd.getUTCDate() };
  }
  // 대출 상환
  function loan(o) {
    var P = Math.floor(n(o.principal)), r = n(o.rate) / 100 / 12, m = Math.max(1, Math.floor(n(o.months))), g = Math.min(Math.max(0, Math.floor(n(o.grace))), m - 1);
    var rows = [], bal = P, totalInt = 0, k;
    for (k = 1; k <= m; k++) {
      var it = Math.round(bal * r), pr = 0;
      if (k <= g) pr = 0;
      else if (o.method === 'bullet') pr = k === m ? bal : 0;
      else if (o.method === 'equalPrincipal') { var left = m - g; pr = k === m ? bal : Math.round(P / left); }
      else { var nn = m - g; var pay = r ? P * r / (1 - Math.pow(1 + r, -nn)) : P / nn; pr = k === m ? bal : Math.round(pay - bal * r); }
      pr = Math.min(pr, bal); bal -= pr; totalInt += it;
      rows.push({ k: k, pay: pr + it, principal: pr, interest: it, balance: bal });
    }
    return { rows: rows, totalInterest: totalInt, totalPay: P + totalInt, first: rows[0], last: rows[rows.length - 1], firstAfterGrace: rows[g] || rows[0] };
  }
  // 예금·적금
  var TAX = { normal: 0.154, favored: 0.095, free: 0 };
  function savings(o) {
    var amt = Math.floor(n(o.amount)), r = n(o.rate) / 100, m = Math.max(1, Math.floor(n(o.months))), mr = r / 12, principal, interest, k;
    if (o.kind === 'deposit') { principal = amt; interest = o.compound ? amt * (Math.pow(1 + mr, m) - 1) : amt * r * m / 12; }
    else { principal = amt * m; interest = 0; for (k = 1; k <= m; k++) interest += o.compound ? amt * (Math.pow(1 + mr, m - k + 1) - 1) : amt * mr * (m - k + 1); }
    interest = Math.floor(interest);
    var tr = TAX[o.tax] == null ? 0.154 : TAX[o.tax];
    var incomeTax = trunc10(interest * (tr === 0.154 ? 0.14 : tr === 0.095 ? 0.09 : 0)), local = trunc10(incomeTax * 0.1);
    if (tr === 0.095) { incomeTax = trunc10(interest * 0.09); local = trunc10(interest * 0.005); } // 세금우대: 소득세 9% + 농특세 0.5%
    var tax = incomeTax + local;
    return { principal: principal, interest: interest, tax: tax, taxRate: tr, net: principal + interest - tax, netInterest: interest - tax };
  }
  // 평수
  var M2_PER_PYEONG = 400 / 121; // 3.305785…㎡
  function pyeong(v, from) { var x = n(v); return from === 'm2' ? { m2: x, pyeong: x / M2_PER_PYEONG } : { pyeong: x, m2: x * M2_PER_PYEONG }; }
  // 할인
  function discount(price, rate, sale) {
    var p = n(price);
    if (sale !== undefined && sale !== null && String(sale) !== '') { var sv = n(sale); return { price: p, sale: sv, off: p - sv, rate: p ? (p - sv) / p * 100 : 0 }; }
    var rr = n(rate), s2 = Math.round(p * (1 - rr / 100)); return { price: p, sale: s2, off: p - s2, rate: rr };
  }

  var api = { RATES: RATES, D: D, S: S, addMonths: addMonths, tenure: tenure, avgPeriod: avgPeriod, incomeTax: incomeTax,
    tenureDeduction: tenureDeduction, convDeduction: convDeduction, retirementTax: retirementTax, severance: severance,
    weeklyHoliday: weeklyHoliday, minWageFor: minWageFor, partTimeSeverance: partTimeSeverance, withholding: withholding,
    grossFromNet: grossFromNet, freelancerSeverance: freelancerSeverance, WORKER_SIGNS: WORKER_SIGNS, workerScore: workerScore,
    ubDays: ubDays, unemployment: unemployment, insurance: insurance, wageTax: wageTax, netPay: netPay, annualLeave: annualLeave,
    constructionMutual: constructionMutual, constructionSeverance: constructionSeverance, n: n, won: won,
    monthHours: monthHours, hourlyConvert: hourlyConvert, hourlyFromMonthly: hourlyFromMonthly, vat: vat, dateDiff: dateDiff, addDays: addDays, weekday: weekday,
    age: age, loan: loan, savings: savings, pyeong: pyeong, discount: discount, M2_PER_PYEONG: M2_PER_PYEONG };

  // ---- 화면 도우미 (브라우저에서만) ----
  if (typeof document !== 'undefined') {
    api.$ = function (id) { return document.getElementById(id); };
    api.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    // 금액 칸: 숫자만 받아 천 단위 쉼표
    api.moneyInputs = function (rootEl) {
      (rootEl || document).querySelectorAll('input[data-money]').forEach(function (el) {
        el.setAttribute('inputmode', 'numeric');
        el.addEventListener('input', function () {
          var pos = el.value.length - el.selectionStart, raw = el.value.replace(/[^\d]/g, '');
          el.value = raw ? Number(raw).toLocaleString('ko-KR') : '';
          try { var p = Math.max(0, el.value.length - pos); el.setSelectionRange(p, p); } catch (e) { /* 일부 브라우저 */ }
        });
      });
    };
    // 숫자 칸: 최소값이 0 이상인 칸에 음수를 넣으면 부호를 떼고, 칸을 벗어날 때 최소·최대 범위로 맞춘다
    document.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el || el.type !== 'number' || el.min === '' || Number(el.min) < 0) return;
      if (el.valueAsNumber < 0) el.value = String(-el.valueAsNumber);
    }, true);
    document.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || el.type !== 'number' || el.value === '' || isNaN(el.valueAsNumber)) return;
      var v = el.valueAsNumber, lo = el.min === '' ? -Infinity : Number(el.min), hi = el.max === '' ? Infinity : Number(el.max), c = Math.min(hi, Math.max(lo, v));
      if (c !== v) { el.value = String(c); el.dispatchEvent(new Event('input', { bubbles: true })); }
    }, true);
    api.val = function (id) { var el = document.getElementById(id); if (!el) return ''; return (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value; };
    api.today = function () { var d = new Date(Date.now() + 9 * 3600000); return d.toISOString().slice(0, 10); };
    // 결과 표: rows = [[이름, 값, 강조?]]
    api.table = function (rows) {
      return '<table class="cx-t"><tbody>' + rows.map(function (r) {
        return '<tr' + (r[2] ? ' class="on"' : '') + '><th>' + api.esc(r[0]) + '</th><td>' + api.esc(r[1]) + '</td></tr>';
      }).join('') + '</tbody></table>';
    };
    api.big = function (label, value, sub) {
      return '<div class="cx-big"><span>' + api.esc(label) + '</span><b>' + api.esc(value) + '</b>' + (sub ? '<small>' + api.esc(sub) + '</small>' : '') + '</div>';
    };
    api.note = function (text, kind) { return '<p class="cx-note' + (kind ? ' ' + kind : '') + '">' + api.esc(text) + '</p>'; };
    // 결과 복사(숫자 표를 글로)
    api.copyBtn = function (boxId) {
      var box = document.getElementById(boxId); if (!box) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cx-copy'; b.textContent = '결과 복사';
      b.addEventListener('click', function () {
        var txt = Array.prototype.map.call(box.querySelectorAll('.cx-big, tr'), function (r) { return r.innerText.replace(/\s*\n\s*/g, ' : '); }).join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { b.textContent = '복사했습니다'; setTimeout(function () { b.textContent = '결과 복사'; }, 1500); }, function () { b.textContent = '복사가 막혀 있습니다'; });
      });
      box.appendChild(b);
    };
    // 입력값을 주소(#)에 담아 링크로 공유·새로고침 유지 (서버로 보내지 않음)
    api.bindHash = function (ids, run) {
      try { var q = new URLSearchParams(location.hash.slice(1)); ids.forEach(function (id) { var el = document.getElementById(id); if (!el || !q.has(id)) return; if ((el.type === 'checkbox' || el.type === 'radio')) el.checked = q.get(id) === '1'; else el.value = q.get(id); }); } catch (e) { /* 무시 */ }
      var save = function () { var q = new URLSearchParams(); ids.forEach(function (id) { var el = document.getElementById(id); if (!el) return; var v = (el.type === 'checkbox' || el.type === 'radio') ? (el.checked ? '1' : '') : el.value; if (v) q.set(id, v); }); try { history.replaceState(null, '', '#' + q.toString()); } catch (e) { /* 무시 */ } };
      ids.forEach(function (id) { var el = document.getElementById(id); if (el) { el.addEventListener('input', function () { run(); save(); }); el.addEventListener('change', function () { run(); save(); }); } });
      run();
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DGC = api;
})(typeof window !== 'undefined' ? window : this);
