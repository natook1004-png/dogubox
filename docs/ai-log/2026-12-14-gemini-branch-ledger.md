# 2026-12-14 웹 장부 확장 기능 (지점·프로젝트별 장부 확장 관리기)

### 요청
- 이슈 #338: 웹 장부 확장 기능
- 조사 출처: [Operational Branches] B6 — Add shared branch context and branch-aware UX across ERP (https://github.com/avuny/books/issues/665)

### 바꾼 것
1. `tools/branch-ledger.html`: 지점/프로젝트 컨텍스트 필터링, 수입/지출 등록, 부가세 자동계산, 지점별 손익 현황 및 영업이익률 실시간 비교 분석, 웹 장부용 JSON 복사 및 CSV 내보내기 구현.
2. `tools/branch-ledger.after.html`: 지점 장부 확장 도구 안내, 3단계 가이드, FAQ 작성.
3. `tools.json`: `branch-ledger` 슬러그 도구 등록.
4. `tests/test_branch_ledger.py`: `tools.json` 등록 여부, HTML 조각 규칙 검증, 지점별 손익 집계 알고리즘 단위 테스트 추가.
5. `docs/learning/rules.jsonl`: 다중 지점 장부 확장 구현 패턴 규칙 등록.

### 시험
- `python3 -m unittest tests/test_branch_ledger.py` 실행 완료.
- 브라우저 로컬스토리지 입출력 및 JSON 복사/CSV 다운로드 동작 확인.

### 남은 일·위험
- 데이터가 브라우저 로컬에만 보관되므로 브라우저 정리 시 데이터가 지워질 수 있음을 유저에게 안내하고 파일 내보내기(CSV/JSON)를 적극 권장함.
