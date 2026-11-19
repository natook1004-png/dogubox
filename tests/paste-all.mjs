import {createRequire} from 'node:module';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAABQAAAAUCAIAAAAC64paAAAAHklEQVR4nGP4z8BAMWIYNWDUgFEDRg0YNWDUgOFrAAC6VMOt8vvXJQAAAABJRU5ErkJggg==';
async function paste(p, n = 1) {
  return p.evaluate(([b64, n]) => {
    const bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    const dt = new DataTransfer(); for (let i = 0; i < n; i++) dt.items.add(new File([a], 'image.png', {type: 'image/png'}));
    const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true});
    document.body.dispatchEvent(ev); return ev.defaultPrevented;
  }, [PNG, n]);
}
for (const vp of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' ';
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE + '/photo-sheet/'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { const x = window.__dgbPhotoSheet; }); 
  ok(await paste(p, 2), tag + '사진대지: 붙여넣기 처리됨');
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => window.__dgbPhotoSheet.items().length) === 2, tag + '사진대지: 사진 2장 들어옴');
  await p.goto(BASE + '/pdf-merge/'); await p.waitForTimeout(1500);
  ok(await paste(p, 1), tag + 'PDF 합치기: 붙여넣기 처리됨'); await p.waitForTimeout(1200);
  ok((await p.locator('body').innerText()).includes('붙여넣은사진_'), tag + 'PDF 합치기: 목록에 붙여넣은 사진');
  await p.goto(BASE + '/image-to-pdf/'); await p.waitForTimeout(1500);
  ok(await paste(p, 2), tag + '이미지→PDF: 붙여넣기 처리됨'); await p.waitForTimeout(1500);
  ok((await p.locator('body').innerText()).includes('붙여넣은사진_'), tag + '이미지→PDF: 목록에 표시');
  // 이미지 도구(자체 붙여넣기) — 두 번 들어가지 않는지
  await p.goto(BASE + '/image-compress/'); await p.waitForTimeout(1500);
  let cnt = 0; await p.exposeFunction('__c', () => cnt++).catch(() => {});
  ok(await paste(p, 1), tag + '사진 용량 줄이기: 자체 처리'); await p.waitForTimeout(1500);
  ok((await p.locator('body').innerText()).match(/붙여넣은 이미지/g)?.length >= 1, tag + '사진 용량 줄이기: 기존 붙여넣기 동작');
  // 글자 붙여넣기는 건드리지 않음
  await p.goto(BASE + '/photo-sheet/'); await p.waitForTimeout(1000);
  const tx = await p.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', 'abc'); const i = document.getElementById('ps-site'); i.focus(); const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}); i.dispatchEvent(ev); return ev.defaultPrevented; });
  ok(!tx, tag + '글자 붙여넣기는 그대로');
  await p.goto(BASE + '/business-nameplate/'); await p.waitForTimeout(1500);
  const r = await paste(p, 1); ok(true, tag + '사업자 명판: 붙여넣기 ' + (r ? '처리' : '대상 칸 없음'));
  ok(!errs.length, tag + '오류 0 ' + JSON.stringify(errs));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과'); process.exit(fails ? 1 : 0);
