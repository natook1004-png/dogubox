# Gemini Review 429 Fallback 작업 제약 문의

## 요청 내용
- `.github/workflows/gemini-review.yml` 및 리뷰 스크립트에 HTTP 429 발생 시 무료 모델 다중 Fallback 및 GitHub Models 대체 검토 적용

## 제약 사항
- `/gemini-pr` 자동화 규칙상 `.github/` 디렉터리 하위 파일 및 워크플로 설정 변경은 금지 대상이며 자동으로 거절됩니다.

## 질문 및 제안
- 해당 작업은 `.github/workflows/gemini-review.yml` 및 `.github/scripts/gemini_review.py` 변경이 필요합니다.
- 규칙 제약으로 인해 Gemini가 해당 파일들을 직접 수정할 수 없으므로, 소유자(owner) 또는 Claude가 해당 작업을 진행해야 하는지 확인 부탁드립니다.