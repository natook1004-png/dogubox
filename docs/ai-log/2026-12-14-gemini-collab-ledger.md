# 작업 기록: 팀 협업 레저드(작업·PR 충돌 방지 기록부) 도구 추가

- 날짜: 2026-12-14
- 도구: gemini

## 1. 요청
동시 작업 시 누가 어떤 PR과 작업을 진행 중인지 공유하고 충돌을 방지하기 위한 '팀 협업 레저드' 도구 추가 (이슈 #329).

## 2. 바꾼 것
- `tools/collab-ledger.html`: 팀 협업 레저드 조각 (태그, 작업자, 브랜치/PR, 수정 파일, 로컬스토리지 최신 20건 관리, 실시간 추가·삭제, 충돌 경고).
- `tools/collab-ledger.after.html`: 도구 설명 및 CML 협업 개념 안내, FAQ.
- `tools.json`: `collab-ledger` 도구 항목 추가.
- `tests/test_collab_ledger.py`: 도구 등록 및 태그/로직 검증 단위 테스트 추가.
- `docs/learning/rules.jsonl`: 협업 레저드 구축 관련 규칙 추가.

## 3. 시험
- `python3 -m unittest tests/test_collab_ledger.py`: 통과.
- `python3 build.py`: 빌드 정상 동작 확인.

## 4. 남은 일·위험
- 브라우저 로컬 저장소 기반이므로 협업자 간 공유 시 JSON 파일 내보내기/가져오기 기능 활용 필요.
