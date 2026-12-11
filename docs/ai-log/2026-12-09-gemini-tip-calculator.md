# 팁 계산기 기능 추가

- 요청: 이슈 #296 팁 계산기 기능 구현
- 바꾼 것:
  - `tools/tip-calculator.html`: 팁 및 더치페이 계산 도구 화면 작성
  - `tools.json`: `tip-calculator` 도구 항목 추가
  - `tools/loan-interest.html`: 함께 쓰는 계산기 항목에 팁 계산기 링크 추가
  - `tests/test_tip_calculator.py`: 도구 추가 및 파일 존재 검증 테스트 코드 추가
- 시험:
  - `python3 build.py` 빌드 확인
  - `pytest tests/test_tip_calculator.py` 테스트 확인
- 남은 일·위험: 없음
