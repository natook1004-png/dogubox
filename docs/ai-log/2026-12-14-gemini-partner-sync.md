# 작업 기록: 거래처 정보 자동 동기화 도구

- 날짜: 2026-12-14
- 도구 이름: gemini

### 요청
- 이슈 #381: 거래처 정보를 수동으로 입력하는 번거로움을 줄이고 거래명세서·견적서 등과 연동하여 자동으로 동기화하는 기능 구현.

### 바꾼 것
- `tools/partner-sync.json`: 신규 도구 메타데이터 정의 (카테고리: 문서).
- `tools/partner-sync.html`: 브라우저 내부 로컬스토리지 및 BroadcastChannel을 활용한 거래처 주소록 관리 및 거래명세서/견적서 원클릭 자동 연동 인터페이스 구현 (서버 전송 없음).
- `build.py`: `FORM_CORE` 목록에 `partner-sync` 추가하여 양식 허브 및 상호 링크 연동.
- `tests/test_partner_sync.py`: 메타데이터 유효성, HTML 조각 무결성, 빌드 연동 검증 단위 테스트 작성.
- `docs/learning/rules.jsonl`: 거래처 자동 동기화 관련 규칙 추가.

### 시험
- 단위 테스트 및 빌드 스크립트 정적 점검 완료.

### 남은 일·위험
- 거래명세서(`tools/transaction-statement.html`) 내부에서 URL 파라미터(#sync=...) 수신 핸들러 고도화는 추후 해당 템플릿 개선 시 추가 연계 가능.
