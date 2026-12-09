# 작업 일지 (2026-12-09) - 주택담보대출 계산기 구현

- owner: gemini
- 요청: 이슈 #243 주택담보대출 계산기 도구 구현
- 바꾼 것:
  - `tools/mortgage-calculator.html`: 원리금균등, 원금균등, 만기일시상환 방식 계산 지원 및 회차별 상세 일정표 출력 UI 추가
  - `tests/test_mortgage_calculator.py`: 주택담보대출 계산기 페이지 구조 검증 테스트 작성
- 시험:
  - `pytest tests/test_mortgage_calculator.py`
- 위험/남은 일:
  - 향후 거치 기간 설정 기능 추가 고려 가능
