import {createRequire} from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/'); const {chromium} = require('playwright');
const {webcrypto: wc} = await import('node:crypto');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const raw = wc.getRandomValues(new Uint8Array(32)); const K = b64u(raw); const key = await wc.subtle.importKey('raw', raw, {name:'AES-GCM'}, false, ['encrypt']);
const seal = async o => { const iv = wc.getRandomValues(new Uint8Array(12)); const ct = await wc.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(o))); return {ct: b64u(new Uint8Array(ct)), iv: b64u(iv)}; };
const ID = 'A'.repeat(22), ADM = 'b'.repeat(32);
const day0 = Math.floor(Date.parse(new Date(Date.now()+9*3600e3).toISOString().slice(0,10)+'T00:00:00+09:00')/1000);
const cfg = await seal({site: '빌딩', co: '도구상회', tin: '07:00', tout: '17:00', unit: 8, brk: 60});
const ROWS0 = [ {ts: day0 + 7*3600 + 50*60, o: {t:'in', name:'홍길동', job:'목공', note:''}}, {ts: day0 + 8*3600 + 20*60, o: {t:'in', name:'김철수', job:'전기', note:'자재 부족'}} ];
let rows = ROWS0.slice();
const sealedRows = async () => Promise.all(rows.map(async r => Object.assign({ts: r.ts}, await seal(r.o))));
const seed = {meta: {name: '도구상회', ceo: '홍길동', schema: '1'}, partners: [], products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: [], sites: [{id: 'T1', name: '빌딩', state: 'run', at: '2026-11-01', st: ''}], staff: []};
const b = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
for (const vp of [{width: 1366, height: 900}, {width: 390, height: 844}]) {
  const tag = vp.width + ' '; rows = ROWS0.slice();
  const ctx = await b.newContext({viewport: vp}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  let listCalls = 0;
  await ctx.route('**/api/att/site?*', r => r.fulfill({json: Object.assign({state: 'OK', exp: 0}, cfg)}));
  await ctx.route('**/api/att/list', async r => { listCalls++; const body = JSON.parse(r.request().postData()); ok(body.admin === ADM, tag + '관리자 열쇠로 조회'); r.fulfill({json: {state: 'OK', rows: await sealedRows()}}); });
  await ctx.addInitScript(([s, L]) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); localStorage.setItem('dgb-ledger-seal-skip', '1'); localStorage.setItem('dgb-att-sites', L); sessionStorage.setItem('s', 1); } }, [JSON.stringify(seed), JSON.stringify([{n: '빌딩', d: '2026.11.19', id: ID, k: K, a: ADM}])]);
  await p.goto((process.env.BASE || 'http://127.0.0.1:8811') + '/ledger/#site'); await p.waitForTimeout(1200);
  await p.locator('#lg [data-act="site-view"][data-id="T1"], #lg [data-id="T1"]').first().click(); await p.waitForTimeout(1500);
  const body = p.locator('#lg-attd .lg-attbody');
  ok((await body.innerText()).includes('홍길동') && (await body.innerText()).includes('김철수'), tag + '근로자가 누른 출근이 현장 화면에 바로 보임');
  await p.locator('#lg-attd [data-att="ok"]').first().click(); await p.waitForTimeout(400);
  let S = await p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  ok(S.daily && S.daily.length === 1 && S.daily[0].name === '홍길동' && S.daily[0].tin === '07:50', tag + '승인 → 출력일보에 들어감');
  ok(S.staff.some(w => w.name === '홍길동' && w.sid === 'T1'), tag + '승인한 근로자는 현장 근로자에 자동 등록');
  // 퇴근 → 바뀜 → 다시 승인
  rows.push({ts: day0 + 17*3600 + 5*60, o: {t:'out', name:'홍길동', job:'목공', note:''}});
  await p.locator('#lg-attd [data-att="reload"]').click(); await p.waitForTimeout(1200);
  ok((await body.innerText()).includes('바뀜'), tag + '퇴근하면 "바뀜"으로 다시 승인 요청');
  await p.locator('#lg-attd [data-att="okall"]').click(); await p.waitForTimeout(400);
  S = await p.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
  const h = S.daily.find(x => x.name === '홍길동' && x.st !== 'void');
  ok(S.daily.filter(x => x.st !== 'void').length === 2 && h.tout === '17:05' && +h.gong === 1.05, tag + '모두 승인: 2명, 공수 1.05 (9시간15분−휴게1시간=8시간15분)/8, 0.05 단위 → ' + (h && h.gong));
  // 다시 열어도 승인 유지
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.locator('#lg [data-id="T1"]').first().click(); await p.waitForTimeout(1500);
  ok((await p.locator('#lg-attd .lg-attbody').innerText()).match(/승인됨/g).length === 2, tag + '다시 열어도 승인됨 2명');
  // 노무비로
  await p.locator('#lg-attd [data-att="labor"]').click(); await p.waitForTimeout(600);
  ok(await p.locator('#lg-lbf').count() === 1, tag + '이 달 노무비로 넣기 창 열림');
  ok(errs.length === 0, tag + '오류 0 ' + errs.join('|'));
  await ctx.close();
}
await b.close(); console.log(fails ? '실패 ' + fails : '모두 통과');
