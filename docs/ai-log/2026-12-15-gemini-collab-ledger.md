# 작업 기록: 팀 협업 레저드(CML) 기능 구현

- 요청: 팀 협업 레저드(Coordination Merge Ledger)를 추가하여 동시 작업 시 PR 및 작업 상태(merge, review 등)를 기록하고 로컬 DB 기반으로 최신 20개를 관리하며 충돌을 방지하는 기능 구현.
- 바꾼 것:
  - `tools.json`: 'collab-ledger' 도구 메타데이터 추가.
  - `tools/collab-ledger.html`: 로컬 스토리지 기반 협업 레저드 UI 및 태그 필터링, 최신 20개 저장·삭제 구현.
  - `tests/test_collab_ledger.py`: 도구 등록 및 20개 기록 유지/삭제 검증 테스트 추가.
  - `docs/learning/rules.jsonl`: 협업 레저드 로컬 상태 동기화 및 20개 유지 규칙 등록.
- 시험: `python3 -m pytest tests/test_collab_ledger.py` 및 도구 등록 유효성 검증.
- 남은 일·위험: 없음 (서버 없는 독립 브라우저 유틸리티로 안전함).
