# 2026-12-09 비트코인 계산기 도구 추가

- **요청**: 비트코인 수량과 시세를 입력하여 원화 금액 및 수익률을 계산하고, 업비트 실시간 시세를 조회하는 비트코인 계산기 도구 추가.
- **바꾼 것**:
  - `tools/bitcoin-calculator.html`: 비트코인 계산기 UI 및 스크립트 작성 (업비트 실시간 시세 연동 포함).
  - `tools/loan-interest.html`: 계산기 상호 링크에 비트코인 계산기 연동.
  - `tools.json`: `bitcoin-calculator` 메타데이터 항목 추가.
  - `tests/test_bitcoin_calculator.py`: 비트코인 계산기 정합성 유닛 테스트 추가.
- **시험**: `python3 -m unittest tests/test_bitcoin_calculator.py` 및 `python3 build.py` 빌드 정상 실행 확인.
- **남은 일·위험**: 외부 시세 API 응답 실패 시 수동 입력값으로 정상 동작하도록 대체 처리 적용됨.
