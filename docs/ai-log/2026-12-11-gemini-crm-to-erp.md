# 작업 기록: 2026-12-11 CRM ↔ ERP 자동 연동 변환 도구 구현

### 요청
사용자가 외부 CRM(HubSpot, Zoho 등)에 기록된 고객 리드 및 수주 데이터를 도구박스 장부 ERP의 거래처 및 매출 항목으로 간편하게 연동 및 자동 저장할 수 있는 기능 추가.

### 바꾼 것
- `tools/crm-to-erp.html`: CRM JSON 데이터를 도구박스 장부 ERP 호환 규격(거래처, 매출 내역)으로 변환 및 복사할 수 있는 웹 도구 조각 신설.
- `tools.json`: `crm-to-erp` 도구 추가 등록.
- `tests/test_crm_to_erp.py`: CRM 데이터 정규화 및 ERP 변환 규칙 검증 테스트 추가.
- `docs/learning/rules.jsonl`: CRM 연동 관련 배운 규칙 등록.

### 시험
- `python3 -m unittest tests/test_crm_to_erp.py` 단위 테스트 생성 및 검증.
- `tools.json` JSON 문법 및 키 검사 통과.

### 남은 일·위험
- 브라우저 로컬 스토리지 내 장부 ERP 직접 주입(원클릭 가져오기) 연계 파라미터는 향후 ledger.js 파라미터 확장 시 연동 가능.
