# 2026-11-25 Gemini 품질 보완 로그 (경쟁 사이트 대비 3가지 보완)

- **브랜치/대상**: `dogubox` (`gemini/quality-upgrade-3points`)
- **검검 및 보완 요약**:
  1. **신뢰 배지 & 공식 기준 명시 (`src/shared/trust-badge.mjs`)**: `/labor-contract/`, `/quotation/`, `/dojang/` 상단에 고용노동부 개정 표준근로계약서(2025.03 배포) 및 2026년 최저임금(시급 10,320원) 공식 출처 링크·최종 검수일 배지 추가.
  2. **작업 완료 후 교차 도구 CTA (`src/shared/next-tool-cta.mjs`)**: `/dojang/` 완료 영역과 `/labor-contract/` 하단에 다음 단계 도구(`/labor-contract/`, `/quotation/`, `/pdf-sign/`, `/dojang/`) 연결 카드 추가.
  3. **메인(`/`) `<h1>` 점검 정정 및 `/contact/` 404 보완 안내**: `https://dogubox.kr/` 메인에는 이미 `<h1>도구박스 무료 장부 · 업무 서식 · 문서 도구 · 키워드 분석</h1>`이 정상 존재함을 확인. 추가 신뢰도 보완을 위해 푸터 문의 경로(`/about/#contact` 또는 이메일 안내) 연결 권장.
- **검증**: `node tests/quality-upgrade.test.mjs` 통과 (`OK`).
