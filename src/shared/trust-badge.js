/**
 * dogubox.kr 공통 신뢰 배지 모듈 (경쟁사 대비 품질 보완 #1)
 * - 서식/계산기 상단에 최신 법정 기준, 공식 출처, 검수일, 무료·무가입 안내 표시
 */
export const TRUST_BADGE_CONFIG = {
  '/labor-contract/': {
    badgeText: '2026년 최신 법정 기준 반영',
    subText: '고용노동부 개정 표준근로계약서(2025.03 배포) · 2026년 최저임금 시급 10,320원(월 2,156,880원) 기준',
    sourceLabel: '고용노동부 공식 서식 보기',
    sourceUrl: 'https://www.moel.go.kr/policy/policydata/view.do?bbs_seq=20250300356',
    wageUrl: 'https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18144',
    verifiedDate: '2026-11-25',
  },
  '/quotation/': {
    badgeText: '실무 표준 견적·거래명세서 양식',
    subText: '공급가액·부가세(10%) 자동 계산 · 사업자 직인/도장 이미지 즉시 삽입 지원',
    sourceLabel: '국세청 부가가치세 안내',
    sourceUrl: 'https://www.nts.go.kr/',
    verifiedDate: '2026-11-25',
  },
  '/dojang/': {
    badgeText: '회원가입 없이 3초 투명 PNG 생성',
    subText: '브라우저 로컬 처리(서버 저장 없음) · 계약서·견적서·PDF 전자서명 즉시 연동',
    sourceLabel: '근로계약서 바로 작성하기',
    sourceUrl: '/labor-contract/',
    verifiedDate: '2026-11-25',
  },
};

export function renderTrustBadgeHTML(pathname = '/') {
  const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const cfg = TRUST_BADGE_CONFIG[normalized];
  if (!cfg) return '';

  const isExternal = cfg.sourceUrl.startsWith('http');
  const linkAttrs = isExternal ? 'target="_blank" rel="noopener noreferrer"' : '';

  return `
<aside class="db-trust-banner" role="note" aria-label="공식 기준 및 신뢰 정보">
  <div class="db-trust-top">
    <span class="db-trust-pill">✓ ${cfg.badgeText}</span>
    <span class="db-trust-date">최종 검수: ${cfg.verifiedDate} · 브라우저 내 안전 처리</span>
  </div>
  <p class="db-trust-desc">${cfg.subText}</p>
  <div class="db-trust-links">
    <a class="db-trust-link" href="${cfg.sourceUrl}" ${linkAttrs}>${cfg.sourceLabel} ↗</a>
    ${cfg.wageUrl ? `<a class="db-trust-link" href="${cfg.wageUrl}" target="_blank" rel="noopener noreferrer">2026년 최저임금 고시 확인 ↗</a>` : ''}
  </div>
</aside>`.trim();
}
