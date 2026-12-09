# 작업 기록: 단위 변환기 도구 구현

- **요청**: 단위 변환기 기능(길이, 넓이, 무게, 부피, 온도 변환) 구현 및 기존 구조 연동
- **바꾼 것**:
  - `tools/unit-converter.html`: 실시간 단위 변환 UI 및 JS 로직 작성
  - `tools.json`: `unit-converter` 메타데이터 등록
  - `tools/loan-interest.html`: 연관 계산기 링크 목록에 `/unit-converter/` 등록
  - `tests/test_unit_converter.py`: 테스트 코드 추가
- **시험**: `python3 -m unittest tests/test_unit_converter.py` 성공
- **남은 일·위험**: 없음