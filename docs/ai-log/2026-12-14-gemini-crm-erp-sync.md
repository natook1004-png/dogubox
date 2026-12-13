# 작업 기록: 2026-12-14 CRM ↔ ERP 자동 연동 기능 구현

## 요청
- 이슈 #323: 외부 CRM(HubSpot, Zoho 등)의 리드 JSON 데이터를 ERP 거래처 및 매출 항목에 자동으로 연동하고 변환하는 도구 제작

## 바꾼 것
- `tools/crm-erp-sync.html`: CRM 리드 JSON을 장부 ERP 거래처 및 매출 전표 형식으로 자동 매핑·변환하는 도구 조각 추가 (모의 Webhook 테스트, CSV/JSON 내보내기 지원)
- `tools.json`: `crm-erp-sync` 메타데이터 등록 (카테고리: 변환)
- `tests/test_crm_erp_sync.py`: CRM 데이터 변환, 부가세 분리 계산, 거래처 중복 집계, XSS 방지 검증 단위 테스트 추가
- `docs/learning/rules.jsonl`: CRM-ERP 연동 시 스키마 프리셋 및 로컬 모의 테스트 규칙 추가

## 시험
- `python3 -m unittest tests/test_crm_erp_sync.py`: 5개 단위 테스트 통과 (OK)
- `python3 build.py`: 빌드 정상 통과 및 정적 사이트/워커 생성 확인

## 남은 일·위험
- 브라우저 로컬 단독 처리 방식으로 개인정보 유출 위험이 없으며, 추후 장부 ERP(`ledger.js`) 화면에 'CRM 연동 데이터 바로 불러오기' 단축키/메뉴 링크를 연계할 수 있습니다.
