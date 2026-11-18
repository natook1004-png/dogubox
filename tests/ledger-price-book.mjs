// 단가표 불러오기: 품명·규격·단위·단가(자재단가 등) 머리글을 읽는지 (2026-11-18)
import {createRequire} from 'module';
const require = createRequire(import.meta.url);
const F = require('../assets/ledger-fill.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok ' : 'FAIL ') + m); if (!c) fail++; };
const d = F.draftFromRows([
  ['○○자재 2026년 11월 단가표'],
  ['품명', '규격', '단위', '자재단가', '비고'],
  ['석고보드', '9.5T 900x1800', '장', '4,850', ''],
  ['경량 스터드', '50형', 'm', '1,320', '아연'],
  ['합계', '', '', '', '']
]);
ok(d.lines.length === 2, '두 줄 읽음 (합계에서 멈춤) ' + d.lines.length);
ok(d.lines[0].name === '석고보드' && d.lines[0].spec === '9.5T 900x1800', '품명·규격');
ok(d.lines[0].unit === '장' && d.lines[1].unit === 'm', '단위 ' + d.lines.map(l => l.unit).join(','));
ok(d.lines[0].price === 4850 && d.lines[1].price === 1320, '자재단가 → 단가 ' + d.lines.map(l => l.price).join(','));
const d2 = F.draftFromRows([['품명', '단위', '납품단가'], ['타일본드', '포', '12000']]);
ok(d2.lines.length === 1 && d2.lines[0].price === 12000 && d2.lines[0].unit === '포', '납품단가·수량 없음');
console.log(fail ? 'FAILED ' + fail : 'all passed'); process.exit(fail ? 1 : 0);
