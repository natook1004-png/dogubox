# 작업 기록: Slack 웹훅 알림 자동 전송 도구 구현

- 날짜: 2026-12-12
- 작성자: gemini
- 관련 이슈: #321

## 1. 요청
- Slack Webhook URL을 설정하여 신규 리드/문의(리드명, 연락처, 예상 매출 등)를 슬랙 채널에 POST 전송하는 기능 구현.
- 로컬 테스트용 가짜 Webhook URL을 통한 HTTP 200 OK 확인 및 간편한 웹훅 메시지 생성 지원.

## 2. 바꾼 것
- `tools/slack-webhook.html`: Slack Incoming Webhook 알림 생성기 조각 템플릿 구현 (Slack Block Kit JSON 페이로드 생성, 모의 Webhook HTTP 200 테스트, 브라우저 발송 및 cURL 복사 기능).
- `tools.json`: `slack-webhook` 도구 정보 메타데이터 추가.
- `tests/test_slack_webhook.py`: 도구 등록 및 HTML 규격, `python3 build.py` 빌드 정상 수행 여부를 검증하는 테스트 추가.
- `docs/learning/rules.jsonl`: 웹훅 연동 도구 시 모의 URL 지원과 cURL 복사 제공 규칙 추가.

## 3. 시험
- `python3 -m unittest tests/test_slack_webhook.py` 통과 (build.py 정상 빌드 확인).

## 4. 남은 일·위험
- 브라우저 환경에서 실제 외부 Slack Webhook URL로 fetch 시 CORS 정책으로 응답 헤더 확인이 제한될 수 있으나, no-cors 모드 요청 및 cURL 명령 복사 안내로 안정적인 사용이 가능하도록 보완됨.
