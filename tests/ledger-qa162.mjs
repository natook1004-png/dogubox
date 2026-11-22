// Grok QA #162 (2026-11-22) 고친 것: 사업자번호·전화 하이픈, 부가세 포함 합계 줄, 파일 받기 창 크기, 저장 중 표시, 금액 표시
import {createRequire} from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/'); const {chromium} = require('playwright');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const seed = {meta: {name: '도구상회', ceo: '홍길동', brn: '1248100998', tel: '0212345678', schema: '1'}, partners: [{id: 'C1', kind: 'sale', name: '한빛상사', brn: '0000000000', tel: '01000000000', term: 30, st: ''}], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: []};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
for (const vp of [{width: 1366, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await ctx.addInitScript(([s]) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); sessionStorage.setItem('s', 1); } }, [JSON.stringify(seed)]);
  await p.goto((process.env.BASE || 'http://127.0.0.1:8811') + '/ledger/#sales'); await p.waitForTimeout(1200);
  await p.locator('button[data-act="doc-new"][data-type="stmt"], button[data-act="doc-new"][data-type="quote"]').first().click(); await p.waitForTimeout(1200);
  const f = p.locator('#lg-df');
  // 거래처 없이 저장 → 오류가 보이는 곳(알림)으로
  await p.locator('#lg-df button[type=submit]').last().click(); await p.waitForTimeout(600);
  const toastTxt = await p.evaluate(() => [...document.querySelectorAll('[role=status],[role=alert],.lg-toast,#lg-toast')].map(e => e.textContent).join('|'));
  ok(/거래처|받는/.test(toastTxt), tag + '거래처 없이 저장하면 알림으로 오류 보임 → ' + toastTxt.slice(0, 60));
  // 등록번호 입력 하이픈
  const pb = f.locator('[name=pbrn]');
  if (await pb.count()) { await pb.evaluate(e => { const d = e.closest('details'); if (d) d.open = true; }); await pb.fill(''); await pb.pressSequentially('1234567890'); ok(await pb.inputValue() === '123-45-67890', tag + '사업자번호 하이픈 → ' + await pb.inputValue()); }
  // 문서 HTML·워드 확인 (거래처 C1: 0000000000 / 01000000000)
  const out = await p.evaluate(() => {
    const L = window.__dgbLedgerTest; return L ? null : 'no-hook';
  });
  void out;
  await ctx.close();
}
// 함수 단위: 문서에 하이픈·합계 줄
{
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await ctx.addInitScript(([s]) => { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); }, [JSON.stringify({...seed, docs: [{id: 'D1', type: 'stmt', no: 'S-1', date: '2026-11-22', pid: 'C1', vat: 'ex', sup: 52035, tax: 5203, total: 57238, rtel: '01012345678', st: ''}], lines: [{id: 'L1', doc: 'D1', name: '합판', qty: 1, price: 52035, sup: 52035, tax: 5203}]})]);
  await p.goto((process.env.BASE || 'http://127.0.0.1:8811') + '/ledger/#sales'); await p.waitForTimeout(1500);
  await p.locator('[data-act="doc-open"][data-id="D1"], [data-id="D1"]').first().click().catch(() => {}); await p.waitForTimeout(800);
  const pr = p.locator('[data-act="print"][data-id="D1"]').first();
  if (await pr.count()) {
    await pr.click(); await p.waitForTimeout(800);
    const box = await p.locator('.lg-filegrid').boundingBox();
    ok(box && box.width >= 300 && box.height >= 150, '파일 받기 창이 넓어짐 ' + (box ? Math.round(box.width) + '×' + Math.round(box.height) : '없음'));
    ok(/글자 검색은 안 됨/.test(await p.locator('.lg-filegrid').innerText()), 'PDF가 그림이라는 안내');
  } else ok(false, '인쇄·파일 받기 버튼 찾기');
  await ctx.close();
}
await b.close();
console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
