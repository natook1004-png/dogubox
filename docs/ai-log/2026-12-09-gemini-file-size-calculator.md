# 파일 크기 변환기 기능 추가 작업 기록

## 1. 요청
- 사용자가 파일 크기(B, KB, MB, GB, TB, KiB, MiB 등)를 입력하고 단위 간 실시간으로 변환 및 비교할 수 있는 도구를 구현 요청 (#262).

## 2. 바꾼 것
- `tools.json`: `file-size-calculator` 도구 메타데이터 추가.
- `tools/file-size-calculator.html`: 파일 크기 입력, 단위 선택, SI(1000)/IEC(1024) 계산 및 표 출력 인터페이스 구현.
- `tools/file-size-calculator.after.html`: 변환기 사용법 안내 및 FAQ 문서 작성.
- `tests/test_filesize.py`: 파일 크기 단위 변환 로직 검증용 단위 테스트 추가.

## 3. 시험
- `python3 -m unittest tests/test_filesize.py` 실행하여 테스트 통과.

## 4. 남은 일·위험
- 위험 없음: 순수 클라이언트 전용 JS 단위 계산 도구.
