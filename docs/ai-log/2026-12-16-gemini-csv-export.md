# CSV 데이터 내보내기 기능 작업 기록

## 요청
사용자 표/JSON 데이터 및 대출 상환 일정 결과의 UTF-8 CSV 데이터 내보내기 기능 구현

## 바꾼 것
- `tools/csv-export.json`: CSV 내보내기 도구 메타데이터 정의
- `tools/csv-export.html`: 표 및 JSON 데이터를 CSV 파일로 변환/다운로드하는 브라우저 기반 도구 구현
- `tools/loan-interest.html`: 대출 이자 계산 결과에서 전체 회차 상환 일정 데이터를 CSV 다운로드하는 버튼 기능 추가
- `tests/test_csv_export.py`: CSV 내보내기 도구 생성 유닛테스트 추가

## 시험
`python3 build.py` 빌드 확인 및 `python3 -m unittest discover tests` 테스트 통과

## 남은 일·위험
없음. 모든 로직은 브라우저에서 실행되며 서버로 전달되는 데이터는 없음.
