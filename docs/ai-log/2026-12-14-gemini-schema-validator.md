# 작업 기록: DB 스키마 변경 사전 검증 마법사 구현

- **날짜**: 2026-12-14
- **작성자**: Gemini (/gemini-pr)

## 1. 요청
- 이슈 #331: 스키마·API 변경 전 정책 및 보안 검증을 수행하는 '스키마 변경 사전 검증 위자드' 구현 요청.
- 기존 데이터와의 호환성(NULL 허용, 외래키 제약)과 보안(권한) 체크 및 요약/경고 메시지 표시, 검증 성공 시 적용 활성화.

## 2. 바꾼 것
- `tools/schema-validator.html`: 3단계 마법사(입력 -> 정책 설정 -> 사전 검증 리포트 및 안전 DDL 생성) UI 및 로컬 진단 엔진 추가.
- `tools.json`: `schema-validator` 신규 도구 메타데이터 등록.
- `tests/test_schema_validator.py`: 도구 등록 여부 및 HTML 구조 검증 테스트 추가.
- `docs/learning/rules.jsonl`: 스키마 사전 검증 도구 패턴 규칙 1행 추가.

## 3. 시험
- `python3 -m unittest tests/test_schema_validator.py`: 테스트 통과 확인.
- `python3 build.py`: 빌드 오류 없이 정상 완료 확인.

## 4. 남은 일·위험
- 대용량 데이터 검증은 브라우저 JSON 파싱 메모리 한계로 인해 대표 샘플 데이터셋 기반으로 사전 진단하도록 안내됨.
