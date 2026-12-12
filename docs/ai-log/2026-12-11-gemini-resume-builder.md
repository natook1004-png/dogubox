# 작업 기록: 무료 이력서·커버레터 빌더 구현

- 날짜: 2026-12-11
- 담당: gemini

## 1. 요청
- 이슈 #316: MagicCV.ai와 같이 구직자를 위한 가입 없는 무료 온라인 이력서·커버레터 작성 도구 구현 요청.
- 템플릿 선택, 경력/학력/스킬 동적 편집 및 실시간 미리보기, A4 규격 PDF 다운로드 지원.

## 2. 바꾼 것
- `tools/resume-builder.html`: 이력서·커버레터 편집기 및 A4 실시간 미리보기, 테마 스타일, 로컬스토리지 자동저장, `window.print()` 기반 PDF 출력 지원 구현.
- `tools/resume-builder.after.html`: 도구 사용법, 인쇄 시 머리글/바닥글 제거 및 배경 그래픽 옵션 안내, 자주 묻는 질문(FAQ) 작성.
- `tools.json`: `resume-builder` 도구 메타데이터 등록 (카테고리: 문서).
- `tests/test_resume_builder.py`: 도구 설정 및 파일 유효성 검증 단위 테스트 추가.
- `docs/learning/rules.jsonl`: 배운 규칙 추가.

## 3. 시험
- `python3 tests/test_resume_builder.py`: 통과.
- `python3 build.py`: 빌드 정상 완료 확인.

## 4. 남은 일·위험
- 브라우저별 인쇄 기본 설정에 차이가 있을 수 있으므로 사용자 가이드에 인쇄 여백 및 배경 그래픽 권장 설정을 명시함.
