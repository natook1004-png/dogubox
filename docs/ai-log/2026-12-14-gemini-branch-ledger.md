# 작업 기록: 지점·프로젝트별 웹 장부 재무 관리 확장 기능

- 요청: 이슈 #338 [리서치] 도구박스 기능: 웹 장부 확장 기능 (다중 지점/프로젝트 컨텍스트 및 재무 관리 확장)
- 바꾼 것:
  1. `tools/branch-ledger.json`: 도구 등록 메타데이터 작성
  2. `tools/branch-ledger.html`: 다중 사업장/프로젝트 등록 및 공통비 배부(매출비례, 인원비례, 균등), 손익 요약 및 장부 JSON 연동 UI
  3. `tools/loan-interest.html`: 계산 도구 허브 링크 연동
  4. `tests/test_branch_ledger.py`: 배부 계산 로직 단위 테스트 구현
  5. `docs/learning/rules.jsonl`: 배운 규칙 추가
- 시험: `python3 -m unittest tests/test_branch_ledger.py` 테스트 통과 및 `python3 build.py` 도구 자동 인식 및 빌드 확인
- 남은 일·위험: 장부 ERP 내부(/ledger/) UI와의 심층 통합(원클릭 가져오기)은 추후 장부 모듈 업그레이드 시 연계 가능.
