// ---- 블로그 키워드 랭킹 (/api/blog-rank?cat=) — 2026-10-18 ----
// 블로그 주제 10개. 주제 대표 키워드 5개를 검색광고 키워드도구에 넣어 연관 키워드 중 월 검색수 상위 30개를 후보로 고르고(주제와 무관한 키워드는 제외),
// 키워드마다 네이버 블로그 글 수를 세어 '블로그 기회 지수'로 순위를 매긴다.
//   기회 지수(0~100) = 검색수 점수 40% + 글 1개당 검색수 점수 60%
//     검색수 점수: 월 1,000회=0 ~ 10만 회 이상=1 (로그)
//     글 점수: 글 수 ÷ 월 검색수(경쟁률)가 30 이상=0 ~ 0.1 이하=1 (로그) — 검색에 비해 글이 적을수록 높음
// 하루 한 번 주제별 스냅샷을 KV(BLOG)에 30일 보관 → 직전 스냅샷과 순위 비교. 무료 요금제 하위 요청 한도(50) 안: 광고 1 + 블로그 검색 30.
// 공식 순위가 아니며 화면에 방법 공개. 입력값 없음(사용자 키워드 저장 안 함).
const BR_CATS = [
  ['life', '생활·살림', ['살림템', '청소', '정리정돈', '세탁', '주방용품'], '살림 청소 정리 수납 세탁 세제 빨래 주방 냄비 프라이팬 수건 욕실 화장실 곰팡이 얼룩 건조 제습 소다 구연산 식기 행주 이불 침구 생활용품 음식물 분리수거 탈취 방향제 물티슈 휴지'],
  ['food', '맛집·요리', ['레시피', '맛집', '밀키트', '반찬', '에어프라이어요리'], '레시피 만들기 요리 맛집 반찬 밀키트 볶음 찌개 국 탕 찜 구이 무침 조림 김치 디저트 베이킹 에어프라이어 도시락 카페 식당 브런치 파스타 떡볶이 김밥 국수 고기 갈비 삼겹살 치킨 피자 빵 케이크 소스 양념 간식'],
  ['travel', '여행', ['국내여행', '제주도여행', '일본여행', '캠핑장', '호캉스'], '여행 가볼만한곳 관광 호텔 리조트 펜션 캠핑 글램핑 숙소 항공 공항 온천 해수욕장 투어 코스 축제 섬 제주 일본 오사카 도쿄 후쿠오카 삿포로 베트남 다낭 나트랑 태국 방콕 괌 사이판 대만 유럽 호캉스 여권 환전 렌트카 기차 ktx'],
  ['health', '건강·운동', ['다이어트', '영양제', '헬스', '필라테스', '건강검진'], '다이어트 운동 헬스 필라테스 요가 러닝 영양제 비타민 유산균 오메가 건강 검진 병원 의원 내과 이비인후과 정형외과 한의원 통증 효능 부작용 칼로리 단백질 혈압 당뇨 콜레스테롤 수면 예방접종 독감 감기 비만 체지방 근육 스트레칭 레깅스 위고비'],
  ['parent', '육아·교육', ['육아', '유아식', '초등학생', '어린이집', '육아용품'], '육아 아기 유아 신생아 아이 어린이 초등 중학생 유치원 어린이집 분유 기저귀 이유식 유아식 유모차 카시트 젖병 돌 백일 임신 출산 산후 태교 베이비 키즈 장난감 체온계 돌봄 학습 교육 학원 수학 영어 독서 홈캠'],
  ['beauty', '뷰티·패션', ['화장품추천', '피부관리', '헤어스타일', '코디', '네일'], '화장품 피부 스킨 토너 로션 크림 세럼 앰플 선크림 쿠션 파운데이션 립 틴트 마스카라 향수 헤어 머리 펌 염색 컷 단발 네일 코디 패션 옷 룩 원피스 니트 코트 패딩 가방 신발 뷰티 메이크업 피부과 글루타치온 여드름 모공 탈모 클렌징 마스크팩 디바이스'],
  ['it', 'IT·디지털', ['노트북추천', '스마트폰', '아이폰', '갤럭시', '무선이어폰'], '노트북 컴퓨터 pc 모니터 키보드 마우스 스마트폰 휴대폰 폰 아이폰 갤럭시 아이패드 태블릿 맥북 이어폰 헤드폰 버즈 에어팟 워치 충전기 케이블 usb ssd 그래픽카드 tv 티비 프린터 카메라 공유기 앱 윈도우 가전 세탁기 냉장고 에어컨 청소기 블루투스 스피커 요금제 자급제'],
  ['money', '재테크·경제', ['재테크', '적금', '주식', '청약', '연말정산'], '재테크 적금 예금 금리 주식 주가 etf 코덱스 타이거 펀드 청약 아파트 부동산 대출 환율 달러 엔화 유로 비트코인 코인 연금 세금 연말정산 카드 신용 isa 배당 금값 시세 지원금 환급 경제 투자 증권 은행 파킹통장'],
  ['car', '자동차', ['자동차보험', '중고차', '전기차', '신차', '타이어'], '자동차 차량 중고차 신차 전기차 하이브리드 suv 세단 보험 타이어 엔진오일 블랙박스 주유 충전 렌트 리스 현대 기아 제네시스 gv ev bmw 벤츠 테슬라 렉서스 byd 볼보 아우디 캐스퍼 그랜저 쏘렌토 카니발 싼타페 아반떼 쏘나타 모델 세차 정비'],
  ['pet', '반려동물', ['강아지', '고양이', '강아지사료', '고양이간식', '반려동물'], '강아지 고양이 반려 애견 애묘 펫 사료 간식 동물병원 견 냥 캣 독 말티즈 푸들 포메 비숑 시츄 리트리버 보더콜리 웰시코기 진돗개 치와와 닥스훈트 말티푸 비글 시바 러시안블루 코숏 먼치킨 랙돌 페르시안 심장사상충 중성화 배변 하네스 캣타워 모래 츄르']];
// 주제와 무관한 키워드 거르기: (1) 일반·생활 정보·포털 검색어 제외, (2) 주제 관련어나 대표 키워드를 포함하거나, 대표 키워드 2개 이상의 연관 목록에 함께 나오거나,
// 대표 키워드 하나의 연관 목록 앞쪽(관련도 상위 25)에 있으면 통과. 단, 다른 주제 관련어만 포함한 키워드는 제외.
const BR_STOP_EXACT = new Set(['계산기', '날씨', '시계', '달력', '지도', '번역', '번역기', '네이버', '다음', '구글', '유튜브', '쿠팡', '카카오톡', '카톡', '인스타', '로또', '운세', '세탁소', '시간', '타이머']);
const BR_STOP_PART = ['디데이', '세탁소', '근처', '로또', '운세', '날씨', '닷컴', '고객센터', '전화번호', '로그인', '홈페이지', '영업시간', '수능', '모의고사', '시험일정'];
const BR_TERMS = {}; BR_CATS.forEach(c => { BR_TERMS[c[0]] = c[3].split(' ').filter(w => w.length >= 2); });
function brRelevant(cat, kw, hits, pos) {
  const k = kw.toLowerCase().replace(/\s+/g, ''), c = BR_CATS.find(x => x[0] === cat);
  if (BR_STOP_EXACT.has(k) || BR_STOP_PART.some(w => k.includes(w))) return false;
  const own = BR_TERMS[cat].some(w => k.includes(w)) || c[2].some(w => k.includes(w.toLowerCase()));
  if (own) return true;
  const other = BR_CATS.some(x => x[0] !== cat && BR_TERMS[x[0]].some(w => k.includes(w)));
  if (other) return false;
  return hits >= 2 || pos < 25;
}
const BR_POOL = 30, BR_SNAP_TTL = 30 * 86400, BR_LOCK = new Map();
function brKST(off) { return new Date(Date.now() + 9 * 3600000 + (off || 0) * 86400000).toISOString().slice(0, 10); }
function brDay(d, off) { return new Date(Date.parse(d + 'T00:00:00Z') + off * 86400000).toISOString().slice(0, 10); }
function brIdx(total, docs) {
  if (total == null || docs == null || total <= 0) return null;
  const ratio = docs / total, cl = x => Math.max(0, Math.min(1, x));
  const v = cl((Math.log10(total) - 3) / 2), s = cl((Math.log10(30) - Math.log10(Math.max(ratio, 1e-6))) / (Math.log10(30) - Math.log10(0.1)));
  return {idx: Math.round((0.4 * v + 0.6 * s) * 1000) / 10, ratio: Math.round(ratio * 100) / 100};
}
async function brSnap(env, cat, date) { if (!env.BLOG) return null; try { return await env.BLOG.get('br2:snap:' + cat + ':' + date, 'json'); } catch (e) { return null; } }
async function brBuild(env, cat) {
  const c = BR_CATS.find(x => x[0] === cat), norm = s => String(s).replace(/\s+/g, '').toUpperCase();
  // 대표 키워드마다 따로 조회해 '몇 개 대표 키워드에 함께 나오는지'와 '관련도 순서'를 기록 (광고 API 5회)
  const lists = [];   // 동시에 보내면 검색광고 API가 거절 → 하나씩 차례로
  for (const h of c[2]) { try { lists.push({status: 'fulfilled', value: await kwAdTool(env, [h])}); } catch (e) { lists.push({status: 'rejected', reason: e}); } }
  if (!lists.some(l => l.status === 'fulfilled')) throw lists[0].reason || new Error('AD_FAILED');
  const info = new Map();
  lists.forEach(l => { if (l.status !== 'fulfilled') return; l.value.forEach((r, i) => { const k = norm(r.kw); const o = info.get(k);
    if (o) { o.hits++; o.pos = Math.min(o.pos, i); } else info.set(k, {r, hits: 1, pos: i}); }); });
  const all = [...info.values()].filter(o => o.r.kw && o.r.kw.length <= 20 && o.r.total >= 1000);
  const keep = all.filter(o => brRelevant(cat, o.r.kw, o.hits, o.pos));
  const cands = keep.sort((a, b) => b.r.total - a.r.total).slice(0, BR_POOL).map(o => o.r);
  const rows = [];
  for (let i = 0; i < cands.length; i += 6) {   // 6개씩 나눠 조회(검색 API 순간 한도 대비)
    const part = cands.slice(i, i + 6);
    const res = await Promise.allSettled(part.map(r => kwNaver(env, '/search/v1/blog?display=1&sort=sim&query=' + encodeURIComponent(r.kw)).then(j => j.total)));
    part.forEach((r, k) => rows.push({kw: r.kw, total: r.total, pc: r.pc, mobile: r.mobile, lt10: r.lt10, comp: r.comp, docs: res[k].status === 'fulfilled' && typeof res[k].value === 'number' ? res[k].value : null}));
  }
  const snap = {cat, date: brKST(), at: new Date().toISOString(), seeds: c[2], rows, failed: rows.filter(r => r.docs == null).length, pool: all.length, dropped: all.length - keep.length};
  if (env.BLOG && rows.length && snap.failed < rows.length / 2) { try { await env.BLOG.put('br2:snap:' + cat + ':' + snap.date, JSON.stringify(snap), {expirationTtl: BR_SNAP_TTL}); } catch (e) {} }
  return snap;
}
function brRank(snap) {
  return snap.rows.map(r => { const s = brIdx(r.total, r.docs); return {...r, idx: s ? s.idx : null, ratio: s ? s.ratio : null}; })
    .filter(r => r.idx != null).sort((a, b) => b.idx - a.idx || b.total - a.total).map((r, i) => ({...r, rank: i + 1}));
}
async function handleBlogRank(request, env, url) {
  if (request.method !== 'GET') return kwJson({state: 'BAD_REQUEST'}, 405);
  const cat = url.searchParams.get('cat') || BR_CATS[0][0], c = BR_CATS.find(x => x[0] === cat);
  if (!c) return kwJson({state: 'BAD_REQUEST', message: '주제를 고르세요.', cats: BR_CATS.map(x => ({cat: x[0], name: x[1]}))}, 400);
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET || !env.NAVER_AD_CUSTOMER_ID || !env.NAVER_AD_API_KEY || !env.NAVER_AD_SECRET)
    return kwJson({state: 'NOT_CONFIGURED', message: '데이터 연결 준비 중입니다.'}, 503);
  const today = brKST();
  let snap = await brSnap(env, cat, today);
  if (!snap) {
    const ip = request.headers.get('cf-connecting-ip') || 'x';
    if (kwLimited(ip)) return kwJson({state: 'RATE_LIMITED', message: '잠시 후 다시 시도하세요 (1분 20회).'}, 429);
    if (!BR_LOCK.has(cat)) BR_LOCK.set(cat, brBuild(env, cat).finally(() => BR_LOCK.delete(cat)));
    try { snap = await BR_LOCK.get(cat); } catch (e) { return kwJson({state: 'PROVIDER_ERROR', reason: e.message || 'ERROR'}, 502); }
  }
  const ranked = brRank(snap);
  if (!ranked.length) return kwJson({state: 'PROVIDER_ERROR', reason: 'NO_DATA'}, 502);
  // 직전 스냅샷(1~7일 전 중 가장 가까운 날)과 순위 비교
  let prev = null; for (let i = 1; i <= 7 && !prev; i++) prev = await brSnap(env, cat, brDay(snap.date, -i));
  const pr = {}; if (prev) brRank(prev).forEach(r => { pr[r.kw] = r.rank; });
  const rows = ranked.slice(0, 30).map(r => ({rank: r.rank, kw: r.kw, idx: r.idx, total: r.total, pc: r.pc, mobile: r.mobile, lt10: r.lt10, comp: r.comp, docs: r.docs, ratio: r.ratio,
    prevRank: prev ? (pr[r.kw] || null) : undefined}));
  return kwJson({state: 'OK', cat, name: c[1], asOf: snap.date, at: snap.at, prevAsOf: prev ? prev.date : null, seeds: c[2], candidates: snap.rows.length, ranked: ranked.length, failed: snap.failed || 0, pool: snap.pool || null, dropped: snap.dropped || 0, rows,
    method: '주제 대표 키워드 5개(' + c[2].join(', ') + ')의 연관 키워드 중 월 검색수 상위 ' + snap.rows.length + '개를 후보로, 네이버 블로그 글 수를 세어 계산한 블로그 기회 지수 순위입니다. 주제와 무관한 검색어(일반 생활정보·포털·다른 주제 키워드)는 뺐습니다. 기회 지수(0~100) = 검색수 점수 40% + 글 1개당 검색수 점수 60%. 네이버 공식 순위가 아닙니다.',
    source: '네이버 검색광고 키워드도구(최근 한 달 월 검색수) · NAVER API HUB 블로그 검색(글 수)'}, 200, {'cache-control': 'public, max-age=600'});
}
