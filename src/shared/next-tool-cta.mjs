/**
 * dogubox.kr 작업 완료 후 다음 도구 교차 연결 CTA 모듈 (경쟁사 대비 품질 보완 #2)
 * - 도장 생성, 계약서 작성, PDF 변환 직후 이탈을 줄이고 페이지뷰·체류시간 확대
 */
export const NEXT_TOOL_FLOWS = {
  '/dojang/': {
    heading: '방금 만든 도장, 어디에 바로 찍을까요?',
    subheading: '투명 PNG로 저장한 도장을 아래 서식·문서 도구에 바로 불러와 사용할 수 있습니다.',
    items: [
      {
        title: '근로계약서 작성·전자서명',
        desc: '2026년 최저임금·표준근로계약서에 방금 만든 도장 바로 날인',
        href: '/labor-contract/',
        tag: '가장 많이 이어쓰는 도구',
      },
      {
        title: '견적서 · 거래명세서 작성',
        desc: '사업자 직인·개인 도장을 넣고 PDF로 즉시 저장·인쇄',
        href: '/quotation/',
        tag: '소상공인 추천',
      },
      {
        title: 'PDF 도장 · 서명 합치기',
        desc: '기존 PDF 계약서 위에 도장 이미지를 원하는 위치에 배치',
        href: '/pdf-sign/',
        tag: '원클릭 PDF 날인',
      },
    ],
  },
  '/labor-contract/': {
    heading: '계약서 작성 후 함께 많이 쓰는 도구',
    subheading: '도장이 없다면 3초 만에 만들고, 서류는 PDF로 한 번에 묶어 보관하세요.',
    items: [
      {
        title: '무료 도장 만들기',
        desc: '한글·한자 막도장, 사업자 직인 투명 PNG 즉시 생성',
        href: '/dojang/',
        tag: '도장 없을 때',
      },
      {
        title: '통장사본 · 신분증 PDF 합치기',
        desc: '입사 서류(계약서·통장사본·신분증)를 한 파일로 정리',
        href: '/blog/bankbook-id-card-image-to-pdf/',
        tag: '입사 서류 패키지',
      },
      {
        title: '견적서 · 거래명세서 작성',
        desc: '프리랜서·외주 계약 시 견적서·명세서까지 함께 발급',
        href: '/quotation/',
        tag: '프리랜서·사업자',
      },
    ],
  },
};

export function renderNextToolCTAHTML(pathname = '/') {
  const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const flow = NEXT_TOOL_FLOWS[normalized];
  if (!flow) return '';

  const cards = flow.items
    .map(
      (item) => `
    <a class="db-next-card" href="${item.href}">
      <span class="db-next-tag">${item.tag}</span>
      <strong class="db-next-title">${item.title}</strong>
      <span class="db-next-desc">${item.desc}</span>
      <span class="db-next-go">바로 이동 →</span>
    </a>`.trim()
    )
    .join('\n');

  return `
<section class="db-next-flow" aria-label="다음 추천 도구">
  <div class="db-next-head">
    <h2>${flow.heading}</h2>
    <p>${flow.subheading}</p>
  </div>
  <div class="db-next-grid">
    ${cards}
  </div>
</section>`.trim();
}
