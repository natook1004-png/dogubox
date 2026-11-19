// E2E: 견적요청서 → 받은 업체 견적서 작성 → 회신 → 요청 업체 장부에 발주서 / 일정·수금 보내기 / 사진대지 연결
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require = createRequire(process.env.PW_DIR || '/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const src = readFileSync(new URL('../src/esign/esign.js', import.meta.url), 'utf8');
const handleEsign = new Function(src + '\nreturn handleEsign;')();
const store = new Map();
const env = {USERS: {get: async k => store.has(k) ? store.get(k).v : null, put: async (k, v, o) => { store.set(k, {v, o}); }, delete: async k => { store.delete(k); }}};
const BASE = process.env.BASE || 'http://127.0.0.1:8811'; // dist 폴더를 python3 -m http.server 8811 로 띄운 뒤 실행
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('실패:', m); } else console.log('통과:', m); };

const META = (name, brn) => ({name, brn, ceo: name + '대표', addr: '서울', biz: '', item: '', tel: '010-1111-2222', email: '', bank: '국민 123', schema: '1'});
function book(meta, partners) { return {meta, partners, products: [], docs: [], lines: [], pays: [], adj: [], cal: [], ex: [], hist: [], staff: [], classes: [], students: [], attn: [], fees: [], slog: []}; }
const A = book(META('에이건설', '1018200019'), [{id: 'CB', kind: 'buy', name: '비자재', brn: '2208162517', ceo: '', contact: '', tel: '', email: '', addr: '', term: 30, memo: '', st: '', at: '2026-11-01', biz: '', item: ''}]);
const B = book(META('비자재', '2208162517'), []);

const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox']});
async function ctxFor(seed, vp) {
  const ctx = await browser.newContext({viewport: vp || {width: 1280, height: 900}, acceptDownloads: true});
  await ctx.addInitScript(([s]) => { try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('dgb-ledger-demo-v1', s); localStorage.setItem('dgb-ledger-mode', 'demo'); sessionStorage.setItem('__seeded', '1'); } } catch (e) {} }, [JSON.stringify(seed)]);
  await ctx.route('**/api/esign/**', async route => {
    const req = route.request(); const u = new URL(req.url()); const url = new URL('https://dogubox.kr' + u.pathname + u.search);
    const init = req.method() === 'POST' ? {method: 'POST', headers: {'content-type': 'application/json', origin: 'https://dogubox.kr', 'cf-connecting-ip': '1.2.3.4'}, body: req.postData()} : {headers: {'cf-connecting-ip': '1.2.3.4'}};
    const res = await handleEsign(new Request(url, init), env, url);
    route.fulfill({status: res.status, headers: {'content-type': 'application/json'}, body: await res.text()});
  });
  await ctx.route('**/api/**', r => r.request().url().includes('/api/esign/') ? r.fallback() : r.fulfill({status: 200, body: '{}'}));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('dialog', d => d.accept());
  return {ctx, page, errs};
}
const S = page => page.evaluate(() => JSON.parse(localStorage.getItem('dgb-ledger-demo-v1')));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function clickText(page, sel, text) { await page.locator(sel, {hasText: text}).first().click(); }

// ---------- A: 견적요청서 작성 ----------
const a = await ctxFor(A);
await a.page.goto(BASE + '/ledger/#buy'); await wait(1200);
await a.page.locator('button[data-act="doc-new"][data-type="rfq"]').first().click();
await wait(500);
const form = a.page.locator('#lg-df');
await form.locator('select[name=pid]').selectOption('CB');
const row = form.locator('#lg-lb tr').first();
await row.locator('.l-name').fill('석고보드 9.5T');
await row.locator('.l-qty').fill('120');
await form.locator('button[type=submit]').last().click(); await wait(800);
let sa = await S(a.page);
const rfq = sa.docs.find(d => d.type === 'rfq');
ok(rfq && /^K-/.test(rfq.no) && rfq.total === 0, '견적요청서 저장(단가 비움, 번호 K-)');
ok(await a.page.locator('.lg-modal, #lg-dlg').getByText('회신 대기').count() > 0, '견적요청서 화면 배지 회신 대기');
await clickText(a.page, 'button', '링크로 견적 요청'); await wait(1500);
const link1 = await a.page.locator('.lg-share-in').inputValue();
ok(/\/ledger\/#in=[\w-]{22}\.[\w-]{43}$/.test(link1), '견적요청 링크 생성');
const txt1 = await a.page.locator('[data-act="share-copy"]').getAttribute('data-v');
ok(txt1.includes('견적서를 작성해 회신'), '보낼 문구: 견적서 작성 회신 요청');

// ---------- B: 받은 견적요청서 → 견적서 작성 → 회신 링크 ----------
const b = await ctxFor(B, {width: 390, height: 844});
await b.page.goto(link1.replace('http://127.0.0.1:8811', BASE)); await wait(2000);
ok(await b.page.getByText('받은 견적요청서').count() > 0, 'B: 받은 견적요청서 화면');
await b.page.locator('#lg-inf input[name=name]').fill('비대표');
await clickText(b.page, 'button[data-act="in-ans"]', '승인'); await wait(1500);
await clickText(b.page, 'button', '내 장부에 견적서로 넣기'); await wait(1000);
const bf = b.page.locator('#lg-df');
ok(await bf.count() === 1, 'B: 견적서 작성 화면 열림');
const brow = bf.locator('#lg-lb tr').first();
ok(await brow.locator('.l-name').inputValue() === '석고보드 9.5T' && (await brow.locator('.l-qty').inputValue()).replace(/,/g, '') === '120', 'B: 품목·수량 채워짐');
await brow.locator('.l-price').fill('5000');
await bf.locator('button[type=submit]').last().click(); await wait(1000);
let sb = await S(b.page);
const q = sb.docs.find(d => d.type === 'quote');
ok(q && q.req && q.total === 660000, 'B: 견적서 저장 + 요청링크 기록 (660,000원)');
ok(sb.partners.some(p => p.name === '에이건설' && p.kind === 'sale'), 'B: 에이건설 매출처로 추가');
const replyBtn = b.page.locator('button', {hasText: '견적 회신 링크 보내기'});
ok(await replyBtn.count() === 1, 'B: 견적 회신 버튼');
await replyBtn.click(); await wait(1500);
const link2 = await b.page.locator('.lg-share-in').inputValue();

// ---------- A: 회신 견적 → 발주서, 견적요청서 '견적 받음' ----------
await a.page.goto('about:blank'); await a.page.goto(link2); await wait(2000);
ok(await a.page.getByText('받은 견적서').count() > 0, 'A: 받은 견적서 화면');
await clickText(a.page, 'button', '내 장부에 발주서로 넣기'); await wait(1000);
const af = a.page.locator('#lg-df');
ok((await af.locator('input[name=memo], textarea[name=memo]').inputValue()).includes('회신'), 'A: 메모에 내 견적요청 회신 표시');
await af.locator('button[type=submit]').last().click(); await wait(1000);
sa = await S(a.page);
const po = sa.docs.find(d => d.type === 'po');
const rfq2 = sa.docs.find(d => d.type === 'rfq');
ok(po && po.total === 660000 && po.pid === 'CB', 'A: 발주서 660,000원, 기존 거래처 비자재로 연결');
ok(rfq2.st === 'done' && po.src === rfq2.id, 'A: 견적요청서 견적 받음 + 발주서와 연결');

// ---------- A: 일정 보내기 ----------
await a.page.evaluate(() => { location.hash = '#cal'; }); await wait(600);
await a.page.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('dgb-ledger-demo-v1'));
  d.cal.push({id: 'E1', date: '2026-12-03', kind: 'buy', title: '석고보드 납품', amt: 660000, done: '', memo: '오전', st: '', pid: 'CB', pname: '비자재', share: ''});
  d.pays.push({id: 'Y1', date: '2026-11-19', kind: 'out', pid: 'CB', pname: '비자재', amt: 300000, method: '계좌이체', did: '', memo: '계약금', st: '', share: ''});
  localStorage.setItem('dgb-ledger-demo-v1', JSON.stringify(d));
});
await a.page.reload(); await wait(1500);
await a.page.evaluate(() => document.querySelector('[data-act="cal-edit"][data-id="E1"]') ? 0 : 1);
await a.page.locator('#lg-root, body').evaluate(() => {});
// 일정 고치기 화면 직접 열기 (거래처 한눈에 보기에서)
await a.page.evaluate(() => { location.hash = '#partners'; }); await wait(600);
await a.page.locator('text=비자재').first().click(); await wait(800);
ok(await a.page.locator('.lg-tl').getByText('일정').count() > 0, 'A: 거래처 한눈에 보기에 일정');
await a.page.locator('tr[data-act="cal-edit"][data-id="E1"]').click(); await wait(600);
await clickText(a.page, 'button', '거래처에 일정 보내기'); await wait(1500);
const link3 = await a.page.locator('.lg-share-in').inputValue();
ok(/#in=/.test(link3), 'A: 일정 링크 생성');
sa = await S(a.page); ok(sa.cal.find(c => c.id === 'E1').share, 'A: 일정 보낸링크 저장');
// 지급 알림
await a.page.keyboard.press('Escape'); await wait(300);
await a.page.evaluate(() => { location.hash = '#pays'; }); await wait(800);
await a.page.locator('[data-act="pay-edit"][data-id="Y1"]').first().click(); await wait(600);
await clickText(a.page, 'button', '지급 알림 링크로 보내기'); await wait(1500);
const link4 = await a.page.locator('.lg-share-in').inputValue();
ok(/#in=/.test(link4), 'A: 지급 알림 링크 생성');

// ---------- B: 일정·지급 받기 ----------
await b.page.goto('about:blank'); await b.page.goto(link3); await wait(2000);
ok(await b.page.getByText('받은 일정').count() > 0, 'B: 받은 일정 화면');
await b.page.locator('#lg-inf input[name=name]').fill('비대표');
await clickText(b.page, 'button[data-act="in-ans"]', '승인'); await wait(1500);
await clickText(b.page, 'button', '내 장부에 일정(으)로 넣기'); await wait(800);
const cf = b.page.locator('#lg-cf');
ok(await cf.locator('select[name=kind]').inputValue() === 'sale', 'B: 매입 일정 → 매출 일정으로');
await cf.locator('button[type=submit]').click(); await wait(800);
sb = await S(b.page);
const bc = sb.cal.find(c => c.title === '석고보드 납품');
ok(bc && bc.date === '2026-12-03' && bc.amt === 660000 && sb.partners.find(p => p.id === bc.pid).name === '에이건설', 'B: 일정 저장(날짜·금액·거래처)');
await b.page.goto('about:blank'); await b.page.goto(link4); await wait(2000);
ok(await b.page.getByText('받은 지급 알림').count() > 0, 'B: 받은 지급 알림 화면');
await clickText(b.page, 'button', '내 장부에 수금(으)로 넣기'); await wait(800);
await b.page.locator('#lg-yf button[type=submit]').click(); await wait(800);
sb = await S(b.page);
const by = sb.pays.find(y => y.kind === 'in');
ok(by && by.amt === 300000 && by.date === '2026-11-19' && by.method === '계좌이체', 'B: 수금 300,000원 저장');

// A: 일정 회신 표시
await a.page.goto(BASE + '/ledger/#partners'); await wait(1500);
await a.page.locator('text=비자재').first().click(); await wait(800);
await a.page.locator('tr[data-act="cal-edit"][data-id="E1"]').click(); await wait(1500);
ok((await a.page.locator('#lg-share-st').innerText()).includes('승인'), 'A: 일정 화면에 업체 회신 승인 표시');
await a.page.keyboard.press('Escape'); await wait(300);

// ---------- 사진대지 ----------
await a.page.evaluate(() => { location.hash = '#partners'; }); await wait(600);
await a.page.locator('text=비자재').first().click(); await wait(800);
const [psPage] = await Promise.all([a.ctx.waitForEvent('page'), (async () => { await clickText(a.page, 'button', '사진대지'); await wait(400); await a.page.locator('#lg-psf input[name=site]').fill('OO빌딩 3층'); await a.page.locator('#lg-psf button[type=submit]').click(); })()]);
await psPage.waitForLoadState(); await wait(1200);
ok(await psPage.getByText('장부 거래처').count() > 0, '사진대지: 장부 거래처 연결 표시');
ok(await psPage.locator('#ps-site').inputValue() === 'OO빌딩 3층', '사진대지: 현장명 채움');
// 사진 1장 추가 후 JPG 저장
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC', 'base64');
await psPage.locator('#ps-pick').setInputFiles({name: 'a.png', mimeType: 'image/png', buffer: png}); await wait(2500);
await psPage.locator('button[data-a="jpg"]').click(); await wait(4000);
ok((await psPage.locator('.ps-msg').innerText()).includes('기록에도'), '사진대지: 저장 뒤 장부 기록 안내');
await a.page.bringToFront(); await a.page.evaluate(() => window.dispatchEvent(new Event('focus'))); await wait(800);
sa = await S(a.page);
const g = (sa.psheets || []).find(x => x.pid === 'CB');
ok(g && g.site === 'OO빌딩 3층' && g.pcnt === 1 && g.kind === 'JPG', '장부: 사진대지 기록(현장·1장·JPG)');
await a.page.keyboard.press('Escape'); await wait(300);
await a.page.locator('text=비자재').first().click(); await wait(800);
ok(await a.page.locator('.lg-tl').getByText('사진대지').count() > 0, '거래처 한눈에 보기: 사진대지 줄');

ok(!a.errs.length && !b.errs.length, '페이지 오류 0 ' + JSON.stringify(a.errs.concat(b.errs)));
await a.page.screenshot({path: '/tmp/e2e-a.png'});
await browser.close();
console.log(fails ? '실패 ' + fails : '모두 통과');
process.exit(fails ? 1 : 0);
