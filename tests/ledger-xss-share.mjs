// Grok 4차 높음: 링크로 보내기 창의 일정 제목 이스케이프 + 5차: 글자와 그림을 함께 붙여 넣으면 글자가 먼저
import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/'); const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const evil = '<img src=x onerror="window.__x=1">회의';
const seed = {meta: {name: '도구상회', schema: '1'}, partners: [{id: 'C1', kind: 'sale', name: '한빛', st: ''}], products: [], docs: [], lines: [], pays: [], adj: [], ex: [], cal: [{id: 'K1', date: '2026-11-20', kind: 'etc', title: evil, st: '', share: 'A'.repeat(22) + '.' + 'B'.repeat(43) + '.' + 'c'.repeat(32)}]};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const ctx = await b.newContext({viewport: {width: 1366, height: 900}}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await ctx.route('**/api/share/**', r => r.fulfill({json: {state: 'OK'}}));
await ctx.addInitScript(([s]) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); sessionStorage.setItem('s', 1); } }, [JSON.stringify(seed)]);
await p.goto(BASE + '/ledger/#home'); await p.waitForTimeout(1200);
await p.evaluate(() => { const x = document.createElement('button'); x.setAttribute('data-act', 'item-share'); x.setAttribute('data-tab', 'cal'); x.setAttribute('data-id', 'K1'); document.querySelector('#lg').appendChild(x); x.click(); });
await p.waitForTimeout(800);
const html = await p.locator('.lg-modal .lg-dlg').innerHTML();
ok(!(await p.evaluate(() => window.__x)) && await p.locator('.lg-modal img[src="x"]').count() === 0 && html.includes('&lt;img'), '보내기 창: 일정 제목의 HTML이 실행되지 않고 글자로 보임');
// 붙여넣기: 글자+그림이 함께 오면 입력칸에는 글자만
await p.keyboard.press('Escape'); await p.goto(BASE + '/ledger/#sales'); await p.waitForTimeout(800);
await p.locator('button[data-act="doc-new"][data-type="quote"]').first().click(); await p.waitForTimeout(1000);
const before = await p.locator('#lg-df [name=pics]').inputValue();
await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 20; c.height = 20; const blob = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([blob], 'a.png', {type: 'image/png'})); dt.setData('text/plain', '석고보드 9.5T'); const el = document.querySelector('#lg-df [name=memo]'); el.focus(); el.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); });
await p.waitForTimeout(1200);
ok(await p.locator('#lg-df [name=pics]').inputValue() === before, '엑셀 칸처럼 글자+그림을 붙이면 사진으로 넣지 않음');
ok(errs.length === 0, '오류 0 ' + errs.join('|'));
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
