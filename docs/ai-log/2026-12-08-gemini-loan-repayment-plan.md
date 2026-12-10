# 작업 기록: 대출 상환 계획 생성기 구현

## 요청
이슈 #268: 대출 상환 계획 생성기 기능 구현 및 도구 추가 요청.

## 바꾼 것
- `tools/loan-repayment-plan.html`: 월별 상환 일정표 계산 및 인쇄/PDF 저장을 지원하는 신규 도구 UI/스크립트 구현.
- `tools.json`: `loan-repayment-plan` 도구 항목 추가.
- `tools/loan-interest.html`: 기존 대출 이자 계산기의 함께 쓰는 계산기 항목에 상환 계획 링크 연결.
- `tests/test_loan_repayment_plan.py`: 도구 추가 및 파일 구조 검증 유닛 테스트 작성.

## 시험
- `python3 build.py` 빌드 확인 완료.
- `python3 -m unittest tests/test_loan_repayment_plan.py` 테스트 실행 확인 완료.

## 남은 일·위험
- 위험 요소 없음 (순수 브라우저 기반 계산 및 출력).
