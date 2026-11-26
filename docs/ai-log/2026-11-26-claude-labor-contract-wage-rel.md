# 2026-11-26 Claude — 근로계약서 최저임금(2026·2027)·관련 도구 (Gemini #187 대체)

- owner: claude (제안 gemini #187)
- #187 검토 결과
  - 새 모듈(trust-badge·next-tool-cta·css)이 build.py·템플릿 어디에도 연결 안 됨 → Merge해도 화면 변화 0.
  - 다음 도구 카드는 기존 "함께 쓰면 좋은 도구"(seo.json rel, 양방향)와 같은 일을 두 번 함. 색 왼쪽 테두리 4px·장식 문자(✓↗)는 화면 규칙(ui-craft-check)과 어긋남.
  - 고용노동부 링크 2개는 실제 페이지로 확인(news_seq=18144 2026 최저임금, bbs_seq=20250300356 개정 표준근로계약서). /contact/는 사이트 안 어디서도 링크하지 않아 404 영향 없음.
  - 실제로 비어 있던 곳: 근로계약서 페이지에 관련 도구 0개, 최저임금 안내 없음.
- 바꾼 것
  - `seo.json`: labor-contract rel = dojang·pdf-sign·weekly-holiday-pay·hourly-wage, dojang rel에 labor-contract 추가(양방향이라 견적서 등 역방향 카드도 자동).
  - `tools/labor-contract.after.html`: "최저임금 기준 (2026·2027년)" 절(표·업종 무관·월급제 확인법·출처 3개·계산기 링크), 목차, FAQ "12월에 쓰는 계약서, 시급은 얼마로".
  - 2027년 10,700원(월 2,236,300원)은 고용노동부 보도자료 news_seq=19659(2026.7.14 의결) + 8.5 고시 보도로 확인.
- 시험: build 통과, 관련 카드 8개 표시, PC 1280·휴대폰 390 가로 넘침 0·오류 0, 표 숫자 한 줄. tests/*.py 중 i18n_coverage는 main에서도 같은 실패(pdf-tools.js 번역 누락 2문구, 이번 변경과 무관).
