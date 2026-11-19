import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const seed = {meta: {name: '도구상회', ceo: '홍길동', schema: '1'}, partners: [{id: 'C1', kind: 'sale', name: '바다식품', term: 30, st: ''}], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: []};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const pasteJs = async (target, sel, color) => target.evaluate(async ([sel, color]) => {
  const c = document.createElement('canvas'); c.width = 60; c.height = 40; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 60, 40);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', {type: 'image/png'}));
  const el = document.querySelector(sel); el.focus(); const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}); el.dispatchEvent(ev); return ev.defaultPrevented;
}, [sel, color]);
for (const vp of [{width: 1366, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp, hasTouch: vp.width < 500}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await ctx.addInitScript(([s]) => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); sessionStorage.setItem('s', 1); } } catch (e) {} }, [JSON.stringify(seed)]);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  await p.goto(BASE + '/ledger/#sales'); await p.waitForTimeout(1200);
  await p.locator('button[data-act="doc-new"][data-type="quote"]').first().click(); await p.waitForTimeout(1200);
  const f = p.locator('#lg-df');
  await f.locator('select[name=pid]').selectOption('C1');
  const rows = f.locator('#lg-lb tr');
  await rows.nth(0).locator('.l-name').fill('OPP 테이프 48mm'); await rows.nth(0).locator('.l-qty').fill('1'); await rows.nth(0).locator('.l-price').fill('1500');
  ok(await pasteJs(p, '#lg-lb tr:nth-child(2) .l-name', '#c00'), tag + '빈 둘째 줄 품명에 사진 붙여넣기');
  await p.waitForTimeout(1500);
  const fr = () => p.frameLocator('#lg-pvpane iframe');
  ok(await fr().locator('img.lpic').count() === 1, tag + '미리보기에 줄 사진 보임(품명 없는 줄도)');
  // 문서 사진(품목표 아래) 추가: 메모칸 근처 붙여넣기
  ok(await pasteJs(p, '#lg-df [name=memo]', '#06c'), tag + '문서 사진 붙여넣기'); await p.waitForTimeout(1500);
  ok(await fr().locator('figure[data-pi]').count() === 1, tag + '미리보기에 문서 사진 + 조절 손잡이');
  // ↑ 누르면 품목표 위로
  await fr().locator('figure[data-pi] [data-pvpic="up"]').click(); await p.waitForTimeout(800);
  let pics = JSON.parse(await f.locator('[name=pics]').inputValue());
  ok(pics[0].pos === 'top', tag + '↑ 누르면 품목표 위로 이동 (' + pics[0].pos + ')');
  // 크기 끌기
  const h = fr().locator('figure[data-pi] [data-pvrz]');
  const bb = await h.boundingBox();
  if (vp.width > 500) {
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x - 150, bb.y, {steps: 8}); await p.mouse.up();
  } else {
    // 손가락: pointer 이벤트를 직접 보냄
    await fr().locator('figure[data-pi] [data-pvrz]').evaluate(el => { const r = el.getBoundingClientRect(), o = {bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5}; el.dispatchEvent(new PointerEvent('pointerdown', o)); const d = el.ownerDocument; for (let k = 1; k <= 6; k++) d.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, {clientX: r.x + 5 - k * 15}))); d.dispatchEvent(new PointerEvent('pointerup', o)); });
  }
  await p.waitForTimeout(800);
  pics = JSON.parse(await f.locator('[name=pics]').inputValue());
  ok(pics[0].w < 100 && pics[0].w >= 10, tag + '동그라미 끌어 크기 줄임 (' + pics[0].w + '%)');
  // 줄 사진 높이
  const lh = fr().locator('[data-lp] [data-pvrz]');
  await lh.evaluate(el => { const r = el.getBoundingClientRect(), o = {bubbles: true, cancelable: true, pointerId: 8, clientX: r.x + 5, clientY: r.y + 5}; el.dispatchEvent(new PointerEvent('pointerdown', o)); const d = el.ownerDocument; for (let k = 1; k <= 5; k++) d.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, {clientY: r.y + 5 + k * 20}))); d.dispatchEvent(new PointerEvent('pointerup', o)); });
  await p.waitForTimeout(800);
  const dh = await rows.nth(1).locator('.l-pic').getAttribute('data-h');
  ok(+dh > 90, tag + '줄 사진 높이 끌어 키움 (' + dh + 'px)');
  await p.locator('#lg-df button[type=submit]').last().click(); await p.waitForTimeout(1200);
  const s = await S(); const d = s.docs[0]; const L = s.lines.filter(l => l.did === d.id);
  ok(L.length === 2 && L[1].pic && +L[1].pich > 90, tag + '저장: 사진만 있는 줄 + 높이 (' + L.length + '줄)');
  ok(JSON.parse(d.pics)[0].pos === 'top' && JSON.parse(d.pics)[0].w < 100, tag + '저장: 문서 사진 위치·크기');
  // 인쇄 화면(문서 HTML)에 사진
  await p.evaluate(() => { window.__ph = ''; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.tagName === 'IFRAME') setTimeout(() => { try { n.contentWindow.print = () => {}; window.__ph = n.contentDocument.documentElement.outerHTML; } catch (e) {} }, 120); }))).observe(document.body, {childList: true}); });
  await p.locator('.lg-modal [data-act="print"]').first().click(); await p.waitForTimeout(600);
  await p.locator('.lg-modal [data-dl="print"]').first().click(); await p.waitForTimeout(1500);
  const ph = await p.evaluate(() => window.__ph);
  ok(/class="lpic"[^>]*height:1[0-9]{2}px/.test(ph) && /<figure style="width:\d+%"><img/.test(ph) && !ph.includes('data-pvrz'), tag + '인쇄 문서에 줄 사진(높이)·문서 사진(크기), 조절 손잡이 없음');
  await p.screenshot({path: `/tmp/pic-${vp.width}.png`});
  ok(!errs.length, tag + '오류 0 ' + JSON.stringify(errs));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
