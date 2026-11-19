import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const seed = {meta: {name: '도구상회', ceo: '홍길동', schema: '1'}, partners: [{id: 'C1', kind: 'sale', name: '한빛상사', term: 30, st: ''}], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: []};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const paste = (target, sel) => target.evaluate(async sel => {
  const c = document.createElement('canvas'); c.width = 80; c.height = 50; const x = c.getContext('2d'); x.fillStyle = '#0a7'; x.fillRect(0, 0, 80, 50);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', {type: 'image/png'}));
  const el = document.querySelector(sel); el.focus(); el.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}));
}, sel);
// 끌기: 사진 가운데에서 dy만큼
const drag = (loc, dx, dy) => loc.evaluate((el, [dx, dy]) => { const r = el.getBoundingClientRect(), o = {bubbles: true, cancelable: true, pointerId: 9, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2}; el.dispatchEvent(new PointerEvent('pointerdown', o)); const d = el.ownerDocument; for (let k = 1; k <= 8; k++) d.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, {clientX: o.clientX + dx * k / 8, clientY: o.clientY + dy * k / 8}))); d.dispatchEvent(new PointerEvent('pointerup', o)); }, [dx, dy]);
for (const vp of [{width: 1366, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await ctx.addInitScript(([s]) => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); sessionStorage.setItem('s', 1); } } catch (e) {} }, [JSON.stringify(seed)]);
  await p.goto(BASE + '/ledger/#sales'); await p.waitForTimeout(1200);
  await p.locator('button[data-act="doc-new"][data-type="stmt"]').first().click(); await p.waitForTimeout(1200);
  const f = p.locator('#lg-df'); await f.locator('select[name=pid]').selectOption('C1');
  const r0 = f.locator('#lg-lb tr').nth(0); await r0.locator('.l-name').fill('종이박스 대'); await r0.locator('.l-qty').fill('1'); await r0.locator('.l-price').fill('2200');
  await paste(p, '#lg-df [name=memo]'); await p.waitForTimeout(1500);
  const fr = p.frameLocator('#lg-pvpane iframe'), fig = fr.locator('figure[data-pi]');
  ok(await fig.count() === 1, tag + '문서 사진 들어감(품목표 아래)');
  await drag(fig.locator('img'), 40, -260); await p.waitForTimeout(900);
  let pics = JSON.parse(await f.locator('[name=pics]').inputValue());
  ok(pics[0].pos === 'free' && pics[0].y > 0, tag + '사진을 끌어 위(품목표 쪽)로 옮김 → 끌어 놓은 자리 (y=' + pics[0].y + 'px, x=' + pics[0].x + '%)');
  ok(await fr.locator('.pfree figure[data-pi]').count() === 1, tag + '미리보기에 옮긴 자리로 표시');
  const y1 = pics[0].y;
  await drag(fr.locator('.pfree figure[data-pi] img'), 0, 60); await p.waitForTimeout(900);
  pics = JSON.parse(await f.locator('[name=pics]').inputValue());
  ok(pics[0].y > y1, tag + '다시 끌면 그만큼 이동 (' + y1 + '→' + pics[0].y + ')');
  // 합계 줄 위에 놓으면 가리지 않는 자리로 붙는다
  const totY = await fr.locator('table.items tr.tot').evaluate(e => e.getBoundingClientRect().top);
  const figY = await fr.locator('.pfree figure[data-pi]').evaluate(e => e.getBoundingClientRect().top);
  await drag(fr.locator('.pfree figure[data-pi] img'), 0, totY - figY); await p.waitForTimeout(900);
  const ov = await fr.locator('.pfree figure[data-pi]').evaluate(f => { const d = f.ownerDocument, a = f.getBoundingClientRect(); return ['table.items tr.tot', '.memo', '.sum'].some(sel => [...d.querySelectorAll(sel)].some(e => { const b = e.getBoundingClientRect(); return a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2; })) || [...d.querySelectorAll('table.items tbody tr:not(.tot)')].some(tr => { if (![...tr.querySelectorAll('td')].slice(1).some(td => td.textContent.trim())) return false; const b = tr.getBoundingClientRect(); return a.top < b.bottom - 2 && a.bottom > b.top + 2 && a.left < b.right && a.right > b.left; }); });
  console.log('DBG', JSON.stringify(await fr.locator('.pfree figure[data-pi]').evaluate(f=>{const d=f.ownerDocument;const a=f.getBoundingClientRect();const t=d.querySelector('table.items tr.tot').getBoundingClientRect();const m=d.querySelector('.memo');return {fig:[a.top,a.bottom,a.left,a.right],tot:[t.top,t.bottom],memo:m?[m.getBoundingClientRect().top,m.getBoundingClientRect().bottom]:null,style:f.getAttribute('style')}})));
  ok(!ov, tag + '합계 줄에 놓아도 합계·메모·품목 줄을 가리지 않음');
  await fr.locator('.pfree [data-pvpic="down"]').click(); await p.waitForTimeout(700);
  pics = JSON.parse(await f.locator('[name=pics]').inputValue()); ok(pics[0].pos === 'after', tag + '↓ 누르면 다시 품목표 아래 칸으로');
  await drag(fr.locator('figure[data-pi] img'), 0, -200); await p.waitForTimeout(900);
  await p.locator('#lg-df button[type=submit]').last().click(); await p.waitForTimeout(1200);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  ok(JSON.parse(st.docs[0].pics)[0].pos === 'free', tag + '저장: 끌어 놓은 자리 유지');
  await p.evaluate(() => { window.__ph = ''; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.tagName === 'IFRAME') setTimeout(() => { try { n.contentWindow.print = () => {}; window.__ph = n.contentDocument.documentElement.outerHTML; } catch (e) {} }, 120); }))).observe(document.body, {childList: true}); });
  await p.locator('.lg-modal [data-act="print"]').first().click(); await p.waitForTimeout(600);
  await p.locator('.lg-modal [data-dl="print"]').first().click(); await p.waitForTimeout(1500);
  const ph = await p.evaluate(() => window.__ph);
  ok(await p.locator('.lg-modal:not([hidden]) [data-act="print"]').count() >= 1, tag + '인쇄 뒤에도 문서 화면이 꺼지지 않음');
  ok(/class="pfree"><figure style="width: ?\d+%; ?left: ?[\d.]+%; ?top: ?\d+px;?"/.test(ph) && !ph.includes('data-pvrz'), tag + '인쇄 문서에 끌어 놓은 자리 그대로, 손잡이 없음');
  // 품의서도 같은 방식
  await p.goto(BASE + '/ledger/#site'); await p.waitForTimeout(1000);
  await p.locator('#lg [data-act="appr-new"]').first().click(); await p.waitForTimeout(600);
  await p.locator('#lg-apf input[name=title]').fill('자재'); await paste(p, '#lg-apf textarea[name=body]'); await p.waitForTimeout(1500);
  await drag(p.locator('#lg-appv figure[data-pi] img'), 30, -120); await p.waitForTimeout(800);
  const ap = JSON.parse(await p.locator('#lg-apf [name=pics]').inputValue());
  console.log('AP', JSON.stringify(ap), await p.locator('#lg-appv .pfree figure').count(), await p.locator('#lg-appv figure[data-pi]').count());
  ok(ap[0].pos === 'free' && await p.locator('#lg-appv .pfree figure').count() === 1, tag + '품의서도 사진 끌어 옮김');
  await p.screenshot({path: `/tmp/move-${vp.width}.png`});
  ok(!errs.length, tag + '오류 0 ' + JSON.stringify(errs));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
