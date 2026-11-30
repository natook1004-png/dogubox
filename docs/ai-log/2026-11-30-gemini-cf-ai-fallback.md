# 2026-11-30 Gemini Fallback 적용 요청 관련 문의 및 기록

## 요청 내용
- 이슈 #214: 외부 API 키 추가 발급 없이 기존 자산만으로 2단 무료 Fallback 적용
  1. 1순위: Google AI Studio 다중 무료 모델 (`gemini-flash-latest` -> `gemini-2.5-flash-lite` -> `gemini-2.0-flash`)
  2. 2순위: Cloudflare Workers AI (`wrangler` `AI` 바인딩/무료 모델)

## 검토 및 제약 사항
- `/gemini-pr` 작업 규칙: `.github/` 디렉터리 및 `wrangler.toml` 등 설정/비밀값/키 파일은 변경이 금지되어 있습니다 (수정 시 자동 거절됨).
- Gemini Review 및 Cloudflare Workers AI Fallback 구현은 `.github/workflows/` 워크플로 및 `wrangler.toml` (또는 worker 배포 스크립트) 수정이 필요합니다.

## 소유자 확인 필요 사항
1. `.github/workflows/` 워크플로 수정 권한 또는 소유자 직접 적용 여부
2. Cloudflare Workers AI 무료 모델 바인딩 명세 및 워크플로 적용 방식 확인
