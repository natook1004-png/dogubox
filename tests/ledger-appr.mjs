import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const seed = {meta: {name: '에이건설', ceo: '김대표', schema: '1'}, partners: [], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: [], sites: [{id: 'T1', name: '우리마트 시설공사', pid: '', pname: '', addr: '', start: '2026-11-01', end: '', mgr: '', state: 'run', memo: '', at: '2026-11-01', st: ''}]};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
for (const vp of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await ctx.addInitScript(([s]) => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); sessionStorage.setItem('s', 1); } } catch (e) {} }, [JSON.stringify(seed)]);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  await p.goto(BASE + '/ledger/#site'); await p.waitForTimeout(1200);
  await p.locator('#lg [data-act="appr-new"]').first().click(); await p.waitForTimeout(600);
  ok(await p.locator('#lg-appv .lg-apdoc h1').count() === 1, tag + '품의서 작성 창에 문서 미리보기');
  await p.locator('#lg-apf select[name=sid]').selectOption('T1');
  await p.locator('#lg-apf input[name=title]').fill('경량천정자재');
  await p.locator('#lg-apf textarea[name=body]').fill('1. 경량자재');
  await p.locator('#lg-apf input[name=amt]').fill('880000'); await p.waitForTimeout(400);
  const pvt = await p.locator('#lg-appv').innerText();
  ok(pvt.includes('경량천정자재') && pvt.includes('팔십팔만') && pvt.includes('우리마트 시설공사'), tag + '미리보기가 입력대로 바뀜(제목·한글 금액·현장)');
  const pasted = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 30; const x = c.getContext('2d'); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 30);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', {type: 'image/png'}));
    const ta = document.querySelector('#lg-apf textarea[name=body]'); ta.focus(); const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}); ta.dispatchEvent(ev); return ev.defaultPrevented;
  });
  await p.waitForTimeout(1500);
  ok(pasted && await p.locator('#lg-appv .lg-apdoc img').count() === 1, tag + '내용 칸에 Ctrl+V 사진 → 미리보기에 사진');
  if (vp.width === 1280) {
    const r = await p.evaluate(() => { const a = document.querySelector('#lg-appv').getBoundingClientRect(), f = document.querySelector('#lg-apf').getBoundingClientRect(); return [Math.round(a.left), Math.round(f.left)]; });
    ok(r[0] < r[1], tag + 'PC: 왼쪽 문서·오른쪽 입력칸 ' + r);
  } else {
    const r = await p.evaluate(() => { const a = document.querySelector('#lg-appv').getBoundingClientRect(), f = document.querySelector('#lg-apf').getBoundingClientRect(); return [Math.round(a.top), Math.round(f.top)]; });
    ok(r[0] < r[1], tag + '휴대폰: 위 문서·아래 입력칸 ' + r);
  }
  await p.screenshot({path: `/tmp/appr-${vp.width}.png`});
  ok(await p.evaluate(() => document.documentElement.scrollWidth) <= vp.width, tag + '가로 넘침 없음');
  await p.locator('#lg-apf button[type=submit]').click(); await p.waitForTimeout(800);
  const s = await S(); const a = s.appr[0];
  ok(a && JSON.parse(a.pics).length === 1 && a.amt === 880000, tag + '저장: 사진 1장·금액');
  await p.locator('.lg-modal [data-act="appr-edit"]').first().click(); await p.waitForTimeout(800);
  ok(await p.locator('#lg-appv .lg-apdoc img').count() === 1, tag + '다시 열면 사진 보임');
  const [pop] = await Promise.all([ctx.waitForEvent('page'), p.locator('[data-act="appr-print"]').click()]);
  await pop.waitForTimeout(1500); await pop.evaluate(() => { window.print = () => {}; });
  ok(await pop.locator('.lg-apdoc img').count() === 1 && (await pop.locator('body').innerText()).includes('경량천정자재'), tag + '인쇄 창에 사진·내용');
  await pop.close();
  ok(!errs.length, tag + '오류 0 ' + JSON.stringify(errs));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
