owner: gemini

- 요청: dogubox.kr의 기존 수정 사항 라이브 검증 및 미점검 핵심 도구(`/hwp-to-pdf/`, `/pdf-merge/`, `/image-compress/`) 품질·UX 개선점을 2차 작업 기록 PR로 정리 요청.
- 바꾼 것: `docs/ai-log/2026-11-23-gemini-dogubox-ux-polish.md` 추가 (라이브 검증 확인 및 2차 UI/UX 개선 항목 정리).
- 시험: dogubox.kr 라이브 페이지(`/percent-calculator/`, `/pdf-sign/`, `/ledger/`, `/hwp-to-pdf/`, `/pdf-merge/`, `/image-compress/`) 직접 확인 완료. 문서 추가 PR이므로 로컬 `python3 build.py`·`tests/` 실행은 안 함.
- 남은 일·위험: 실제 UI/HTML 수정 및 `python3 build.py`·`tests/` 검증은 후속 PR에서 진행 필요.

## 1. 기존 수정 라이브 검증 결과 (정상 반영 확인)
- `/percent-calculator/`: ③ 증감률 `-100 -> 92000` 입력 시 `+92,100%`로 `+-` 이중 부호 버그 해결 확인.
- `/pdf-sign/`: 하단 `#faq`에 8개 질문·답변 정상 출력 확인.
- `/ledger/`: 품목 테이블 깨진 기호(`▯`) 및 `파일 받기` 모달 가로 넘침 해결 확인.

## 2. 2차 품질·UX 개선 요청 목록
- **높음 — `/image-compress/` 레이아웃 깨짐 및 옵션 과밀:**
  - `저장 형식` 버튼 중 `WebP`만 혼자 다음 줄 전체 너비로 떨어지는 현상 수정(4개 1줄 정렬).
  - `색상 수 줄이기 (TinyPNG 방식)` 라벨 중간 줄바꿈(`방 / 식)`) 수정.
  - 8개 설정 영역 중 세부 옵션(`품질` 슬라이더, 크기 바꾸기, PNG 세부 옵션, 파일명 접미사)을 `고급 설정` 아코디언으로 접고, `목표 용량` 칩과 `목표 용량 KB` 입력칸의 관계가 직관적으로 보이도록 정리.
- **중간 — FAQ 내 CTA 박스 위치 & 비활성 버튼 대비:**
  - `/pdf-sign/` 및 `/hwp-to-pdf/`에서 `↑ 위에서 바로 해 보기` CTA 박스가 FAQ 목록 중간에 끼어 흐름이 끊기므로 `#faq` 맨 아래로 이동(통일).
  - `/pdf-merge/` 및 `/image-compress/`의 비활성 주버튼(연분홍 배경 + 흰 글씨) 명암 대비 개선.
- **중간 — `/hwp-to-pdf/` · `/pdf-merge/` 상단 안내 및 기대치 일치:**
  - `/hwp-to-pdf/`: 파일 업로드 전에도 출력 형식(`PDF · 워드 · TXT · 인쇄`)과 핵심 제약(PDF 이미지 저장·워드 표 제외) 요약 안내 및 샘플 파일 체험 버튼 검토.
  - `/pdf-merge/`: 상단 안내(`JPG·PNG`)와 FAQ(`JPG·PNG·WEBP`) 표기 통일, 암호 PDF·HEIC 미지원 안내 상단 표기, `쪽 칸` 안내를 파일 추가 후 문맥과 맞추거나 예시 보강.
