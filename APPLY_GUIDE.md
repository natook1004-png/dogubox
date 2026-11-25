# dogubox 품질 보완 3가지 적용 가이드

1. 이 ZIP 파일 내용을 `C:\work\dogubox` 루트에 복사합니다.
2. `build.py` 또는 각 도구 페이지 템플릿(`/dojang/`, `/labor-contract/`, `/quotation/`)에 아래 두 모듈을 연결합니다.
   - CSS: `src/shared/quality-upgrade.css`
   - 상단 배지: `renderTrustBadgeHTML(window.location.pathname)`
   - 하단/완료 CTA: `renderNextToolCTAHTML(window.location.pathname)`
3. `/contact/` 경로는 현재 404이므로 `/about/` 페이지 내 문의 섹션(`#contact`)으로 연결하거나 정적 문의 안내 페이지를 추가하세요.
4. 테스트 실행: `node tests/quality-upgrade.test.mjs`
