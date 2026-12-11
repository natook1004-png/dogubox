# 2026-12-09 gemini 팁 계산기 개발

- 요청: 이슈 #296 팁 계산기 기능 구현 (식당·여행 팁 및 더치페이 인원별 계산)
- 바꾼 것:
  - `tools/tip-calculator.html`: 팁 계산기 조각 페이지 작성
  - `tools.json`: `tip-calculator` 도구 항목 추가
  - `tools/loan-interest.html`: 연관 계산기 링크에 팁 계산기 연결
  - `tests/test_tip_calculator.py`: 팁 계산기 검증 단위 테스트 추가
- 시험: `python3 build.py` 및 `pytest tests/test_tip_calculator.py` 실행
- 남은 일·위험: 없음
