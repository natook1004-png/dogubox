# 작업 기록: 개인 재무 관리 장부 기능 검토

## 요청
이슈 #255: 개인 재무 관리 장부 기능 추가 요청

## 판단
구현 안 함: 이미 도구박스에 장부(웹 ERP / 개인·사업자 재무 관리 장부, https://dogubox.kr/ledger/) 기능(`tools/ledger.html`, `assets/ledger.js`, `tools/ledger.after.html`)이 구현 및 운영 중입니다.

## 시험
- `python3 build.py` 빌드 확인

## 위험 및 남은 일
- 중복 기능이므로 기존 장부 기능(/ledger/)을 유지하고 새 도구를 추가하지 않습니다.
