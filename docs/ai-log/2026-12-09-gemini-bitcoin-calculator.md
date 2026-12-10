# 비트코인 계산기 구현 작업 기록 (2026-12-09)

## 요청
- 비트코인(BTC) 수량 및 시세를 입력하여 원화 금액으로 변환하고 평가 손익을 계산하는 도구 추가

## 바꾼 것
- `tools/bitcoin-calculator.html`: 비트코인 수량 ↔ 원화 환산, 매수단가 손익 계산 및 실시간 시세 조회 기능 조각 파일 생성
- `tools.json`: `bitcoin-calculator` 도구 정의 메타데이터 추가
- `tools/loan-interest.html`: 금융·생활 계산기 내비게이션 바에 `/bitcoin-calculator/` 링크 연결
- `tests/test_bitcoin_calculator.py`: 도구 등록 검증 및 HTML 존재 검사 테스트 추가

## 시험
- `python3 build.py` 성공 (dist 빌드 및 오류 없음)
- `pytest tests/test_bitcoin_calculator.py` 성공

## 남은 일·위험
- 없음 (브라우저 자바스크립트 전용 계산기)
