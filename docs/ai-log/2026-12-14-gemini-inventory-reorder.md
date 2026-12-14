# 작업 기록: 2026-12-14 발주서 자동 생성 및 재고 발주 관리 도구 추가

- 요청: 이슈 #384 발주서 자동 생성 및 관리 도구 구현
- 바꾼 것:
  1. `tools/inventory-reorder.json`: 발주서 자동 생성 메타데이터 정의
  2. `tools/inventory-reorder.html`: ROP 자동 계산 및 발주서 자동 생성 UI 구현
  3. `tools/loan-interest.html`: 연관 계산기/도구 목록에 발주서 자동 생성 링크 연결
  4. `tests/test_inventory_reorder.py`: 메타데이터 및 HTML 조각 안전성 테스트 추가
  5. `docs/learning/rules.jsonl`: 재고 발주점 및 발주서 자동 생성 구현 규칙 등록
- 시험: `python3 -m unittest tests/test_inventory_reorder.py` 통과, `python3 build.py` 성공
- 남은 일·위험: 서버 전송 없는 순수 프론트엔드 연산으로 보안 및 부하 위험 없음
