import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const seed = {meta: {name: '에이건설', brn: '1018200019', ceo: '김대표', addr: '서울', tel: '010-1', schema: '1'},
  partners: [{id: 'C1', kind: 'sale', name: '한빛개발', brn: '', term: 30, st: ''}], products: [], docs: [{id: 'D1', type: 'quote', no: 'Q-1', date: '2026-11-10', pid: 'C1', pname: '한빛개발', vat: 'ex', sup: 1000000, tax: 100000, total: 1100000, src: '', st: '', title: 'OO빌딩 3층 인테리어 공사 견적'}], lines: [], pays: [], adj: [], cal: [],
  ex: [{id: 'X1', date: '2026-11-15', side: 'buy', kind: 'none', cat: '노무비(일용직)', pname: 'OO빌딩 3층 인테리어 공사', sup: 450000, tax: 0, ded: 'n', memo: '', st: ''}], hist: [],
  staff: [{id: 'W1', name: '본사김', tel: '', job: '경리', ctype: 'reg', start: '2026-01-01', end: '', paytype: '월급', pay: 3000000, place: '본사', signed: '', cid: '', memo: '', st: ''},
          {id: 'W2', name: '목공박', tel: '', job: '목공', ctype: 'day', start: '2026-11-01', end: '', paytype: '일급', pay: 200000, place: 'OO빌딩 3층 인테리어 공사', signed: '2026-11-01', cid: '', memo: '', st: ''}]};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
for (const vp of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + 'px ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await ctx.addInitScript(([s]) => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-att-sites', JSON.stringify([{id: 'AAAAAAAAAAAAAAAAAAAAAA', k: 'k', a: 'a', n: 'OO빌딩 3층 인테리어 공사', d: '2026-11-12'}, {id: 'BBBBBBBBBBBBBBBBBBBBBB', k: 'k', a: 'a', n: '다른현장', d: '2026-11-13'}])); sessionStorage.setItem('s', 1); } } catch (e) {} }, [JSON.stringify(seed)]);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  await p.goto(BASE + '/ledger/#hr'); await wait(1500);
  const navs = await p.$$eval('.lg-nav a span', a => a.map(x => x.textContent));
  ok(navs.includes('인사') && navs.includes('현장') && !navs.includes('인사·현장'), tag + '메뉴: 인사 / 현장 분리');
  await p.goto(BASE + '/ledger/#site'); await wait(1200);
  ok((await p.locator('#lg').innerText()).includes('현장에 연결되지 않은 출퇴근 링크'), tag + '현장: 연결 안 된 출퇴근 링크 2개 표시');
  await p.locator('[data-act="site-new"]').first().click(); await wait(500);
  await p.locator('#lg-stf input[name=name]').fill('OO빌딩 3층 인테리어 공사');
  await p.locator('#lg-stf select[name=pid]').selectOption('C1');
  await p.locator('#lg-stf input[name=addr]').fill('서울시 중구');
  await p.locator('#lg-stf button[type=submit]').click(); await wait(800);
  let s = await S(); const t = s.sites.find(x => x.name === 'OO빌딩 3층 인테리어 공사');
  ok(t && t.pid === 'C1' && t.state === 'run', tag + '현장 개설 저장(발주처·진행)');
  let dv = await p.locator('.lg-modal').first().innerText();
  ok(dv.includes('목공박') && dv.includes('1개 링크') && dv.includes('OO빌딩 3층 인테리어 공사 견적') === false, tag + '현장 화면: 근로자(근무장소 일치)·출퇴근 링크 묶임');
  ok(dv.includes('Q-1') && dv.includes('450,000'), tag + '현장 화면: 제목에 현장명 든 견적·노무비 모임');
  await p.keyboard.press('Escape'); await wait(300);
  await p.goto(BASE + '/ledger/#hr'); await wait(1200);
  let body = await p.locator('#lg').innerText();
  ok(body.includes('본사김') && !body.includes('목공박'), tag + '인사 기본 = 본사 직원만');
  await p.locator('[data-act="hr-f"][data-v="site"]').click(); await wait(400);
  body = await p.locator('#lg').innerText(); ok(body.includes('목공박') && !body.includes('본사김'), tag + '인사: 현장 근로자 칩');
  await p.goto(BASE + '/ledger/#site'); await wait(1000); await p.locator('[data-act="site-open"]').first().click(); await wait(600);
  // 품의서
  await p.locator('.lg-modal [data-act="appr-new"]').first().click(); await wait(500);
  await p.locator('#lg-apf input[name=title]').fill('3층 경량천장 자재 추가 구입');
  await p.locator('#lg-apf textarea[name=body]').fill('1. 목적: 천장 보강\n2. 품목: M-BAR 100본');
  await p.locator('#lg-apf input[name=amt]').fill('1250000');
  await p.locator('#lg-apf select[name=state]').selectOption('ok');
  await p.locator('#lg-apf button[type=submit]').click(); await wait(800);
  s = await S(); const a = s.appr[0];
  ok(a && /^A-\d{6}-01$/.test(a.no) && a.sid === t.id && a.amt === 1250000 && a.state === 'ok', tag + '품의서 저장(번호·현장·금액·승인)');
  dv = await p.locator('.lg-modal').first().innerText(); ok(dv.includes('1,250,000원') && dv.includes('3층 경량천장'), tag + '현장 화면: 품의서·승인 금액');
  // 품의서 인쇄 창
  await p.locator('[data-act="appr-edit"]').first().click(); await wait(400);
  await p.evaluate(() => { window.print = () => {}; });
  const [pop] = await Promise.all([ctx.waitForEvent('page'), p.locator('[data-act="appr-print"]').click()]);
  await pop.waitForLoadState(); await pop.evaluate(() => { window.print = () => {}; }); const pt = await pop.locator('body').innerText();
  ok(pt.includes('품의서') && pt.includes('담당') && pt.includes('승인') && pt.includes('일백이십오만') && pt.includes('OO빌딩'), tag + '품의서 인쇄: 결재란·한글 금액·현장');
  await pop.close(); await p.keyboard.press('Escape'); await wait(300);
  // 사진대지 연결 (현장만)
  await p.evaluate(() => localStorage.setItem('dgb-ps-log', JSON.stringify([{id: 'Gtest1', at: '2026-11-19', pid: '', sid: JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')).sites[0].id, pname: 'x', site: 'OO빌딩 3층 인테리어 공사', n: 12, pages: 6, kind: 'pdf'}])));
  await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await wait(800);
  s = await S(); ok(s.psheets.some(g => g.sid === t.id && g.pcnt === 12), tag + '사진대지 기록이 현장에 연결');
  // 근로계약서 근무장소 채움
  await p.goto(BASE + '/ledger/#site'); await wait(1200);
  await p.locator('[data-act="site-open"]').first().click(); await wait(600);
  ok((await p.locator('.lg-modal').first().innerText()).includes('12장'), tag + '현장 화면에 사진대지 12장');
  await p.locator('[data-act="site-lc"]').click(); await wait(2500);
  ok(await p.frameLocator('.lg-dlg.embed iframe').locator('input[name=place]').inputValue() === 'OO빌딩 3층 인테리어 공사', tag + '근로계약서(장부 안) 근무장소 채움');
  await p.locator('.lg-dlg.embed [data-act="close"]').last().click(); await wait(1000);
  await p.locator('[data-act="site-att"]').click(); await wait(2500);
  ok(await p.frameLocator('.lg-dlg.embed iframe').locator('input[name=site]').inputValue() === 'OO빌딩 3층 인테리어 공사', tag + '출퇴근(장부 안) 현장명 채움');
  await p.locator('.lg-dlg.embed [data-act="close"]').last().click(); await wait(1000);
  await p.screenshot({path: `/tmp/site-${vp.width}.png`});
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); ok(sw <= vp.width, tag + '가로 넘침 없음 ' + sw);
  // 완료로
  await p.locator('[data-act="site-state"]').click(); await wait(600); s = await S(); ok(s.sites[0].state === 'done' && s.sites[0].end, tag + '공사 완료로 바꾸기');
  ok(!errs.length, tag + '페이지 오류 0 ' + JSON.stringify(errs));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
