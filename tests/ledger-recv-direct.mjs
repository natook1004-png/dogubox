import {createRequire} from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/'); const {chromium} = require('playwright');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const seed = {meta: {name: '도구상회', ceo: '홍길동', schema: '1'}, partners: [{id: 'C1', kind: 'sale', name: '한빛상사', term: 30, st: ''}], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: []};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
for (const vp of [{width: 1366, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await ctx.addInitScript(([s]) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); localStorage.setItem('dgb-ledger-gemini-key', 'AIza' + 'x'.repeat(35)); sessionStorage.setItem('s', 1); } }, [JSON.stringify(seed)]);
  // Gemini 응답 흉내
  await ctx.route('https://generativelanguage.googleapis.com/**', r => r.fulfill({json: {candidates: [{content: {parts: [{text: JSON.stringify({readable: true, name: '바르고오르다', brn: '1248100998', ceo: '이영학', addr: '서울특별시 중구 세종대로 110', biz: '건설업', item: '실내건축', open: '2020-01-02'})}]}}]}}));
  await p.goto((process.env.BASE || 'http://127.0.0.1:8811') + '/ledger/#sales'); await p.waitForTimeout(1200);
  await p.locator('button[data-act="doc-new"][data-type="quote"]').first().click(); await p.waitForTimeout(1200);
  const f = p.locator('#lg-df');
  // 문서 칸에서 상호 그대로 쓰기
  const fr = p.frameLocator('#lg-pvpane iframe');
  await fr.locator('[data-pick="pid"]').first().click(); await p.waitForTimeout(300);
  await fr.locator('.pvpop input[type=search]').fill('아키원'); await p.waitForTimeout(200);
  ok(await fr.locator('.pvpop [data-raw]').count() === 1, tag + '없는 거래처는 "그대로 쓰기"가 보임');
  await fr.locator('.pvpop [data-raw]').click(); await p.waitForTimeout(900);
  ok(await f.locator('[name=pnm]').inputValue() === '아키원', tag + '상호가 직접 쓰기 칸에 들어감');
  // 문서 칸에서 등록번호·대표 바로 쓰기
  const brn = fr.locator('[data-f="pbrn"]'); await brn.click(); await p.keyboard.type('124-81-00998'); await brn.evaluate(e => e.blur()); await p.waitForTimeout(500);
  ok(await f.locator('[name=pbrn]').inputValue() === '124-81-00998', tag + '문서의 등록번호 칸에 바로 씀');
  // 단가 쉼표
  const pr = fr.locator('[data-f="n:0:price"]'); await pr.click(); await p.keyboard.type('1000000'); await p.waitForTimeout(200);
  ok((await pr.innerText()).trim() === '1,000,000', tag + '문서 단가 칸 1,000,000 쉼표 → ' + (await pr.innerText()).trim());
  await pr.evaluate(e => e.blur());
  const nm = fr.locator('[data-f="n:0:name"]').first(); if (await nm.count()) { await nm.click(); await p.keyboard.type('합판'); await nm.evaluate(e => e.blur()); }
  const qt = fr.locator('[data-f$=":qty"]').first(); await qt.click(); await p.keyboard.type('2'); await qt.evaluate(e => e.blur()); await p.waitForTimeout(600);
  // 사업자등록증 → AI
  await f.locator('#lg-df-brc').setInputFiles({name: 'biz.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9])}); await p.waitForTimeout(1500);
  ok(await f.locator('[name=pceo]').inputValue() === '이영학' && await f.locator('[name=paddr]').inputValue() !== '' && await f.locator('[name=pitem]').inputValue() === '실내건축', tag + '사업자등록증 AI로 대표·주소·업태·종목까지 채움');
  await f.locator('[name=pbiz]').fill('');
  // 저장
  await p.locator('#lg-df button[type=submit]').last().click(); await p.waitForTimeout(1200);
  let S = await p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  const d = S.docs[S.docs.length - 1];
  ok(d && !d.pid && d.pname === '바르고오르다' && d.pceo === '이영학' && S.partners.length === 1, tag + '거래처 등록 없이 견적서 저장(받는 곳 정보 문서에 남음)');
  // 인쇄 HTML: 빈 업태 칸 연한 노랑
  const html = await p.evaluate(() => new Promise(res => { const o = window.print; const mo = new MutationObserver(() => { const f = [...document.querySelectorAll('iframe')].find(x => x.style.width === '0px' || x.style.cssText.includes('width:0')); if (f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerHTML.length > 100) { mo.disconnect(); res(f.contentDocument.documentElement.outerHTML); } }); mo.observe(document.body, {childList: true, subtree: true}); setTimeout(() => res(''), 4000); document.querySelector('.lg-modal [data-act="print"]') && document.querySelector('.lg-modal [data-act="print"]').click(); setTimeout(() => { const x = document.querySelector('.lg-modal [data-dl="print"]'); if (x) x.click(); }, 500); }));
  ok(/class="blk"/.test(html) && /바르고오르다/.test(html) && /이영학/.test(html), tag + '인쇄본: 받는 곳 정보 + 빈 칸 연한 노랑 표시');
  // 거래명세서는 직접 쓴 곳을 거래처로 자동 등록
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.goto((process.env.BASE || 'http://127.0.0.1:8811') + '/ledger/#sales'); await p.waitForTimeout(1000);
  await p.locator('button[data-act="doc-new"][data-type="stmt"]').first().click(); await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.querySelector('#lg-df details.lg-pman'); if (d) d.open = true; });
  await f.locator('[name=pnm]').fill('새업체'); const r0 = f.locator('#lg-lb tr').nth(0); await r0.locator('.l-name').fill('박스'); await r0.locator('.l-qty').fill('1'); await r0.locator('.l-price').fill('5000');
  ok(await r0.locator('.l-price').inputValue() === '5,000', tag + '입력칸 단가도 쉼표');
  await p.locator('#lg-df button[type=submit]').last().click(); await p.waitForTimeout(1000);
  S = await p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  ok(S.partners.some(x => x.name === '새업체') && S.docs.find(x => x.type === 'stmt' && x.pname === '새업체' && x.pid), tag + '거래명세서는 직접 쓴 곳을 거래처로 함께 등록(받을 돈)');
  ok(errs.length === 0, tag + '오류 0 ' + errs.join('|'));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과');
