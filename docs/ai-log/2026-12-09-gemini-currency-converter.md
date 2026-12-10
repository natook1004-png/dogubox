# 2026-12-09 Gemini 작업 기록: 통화 환율 변환기 구현

- 요청: 사용자가 다양한 통화(달러, 엔화, 유로 등) 간의 금액을 쉽게 변환할 수 있는 환율 변환기 기능 추가 (#287).
- 바꾼 것:
  - `tools/currency-converter.html`: 환율 변환기 도구 조각 신규 작성
  - `tools/loan-interest.html`: 연관 계산기 링크에 환율 변환기 추가
  - `tests/test_currency_converter.py`: 환율 변환기 파일 존재 확인 테스트 작성
- 시험: `pytest tests/test_currency_converter.py` 수행
- 남은 일·위험: 없음
