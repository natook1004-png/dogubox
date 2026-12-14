# 작업 기록 (2026-12-14 gemini ERP 이벤트 이메일 알림 연동)

- 요청: 이슈 #368 - [리서치] 도구박스 기능: 이벤트 기반 이메일 알림 구현
- 바꾼 것:
  1. `tools/email-notifier.json`: 메타데이터 정의 (slug: email-notifier)
  2. `tools/email-notifier.html`: SMTP 호스트/포트/암호화 설정, 4대 주요 ERP 이벤트 템플릿 치환, 모의 발송 로그, nodemailer 코드 생성
  3. `tools/loan-interest.html`: 하단 연관 도구 탐색 목록에 이메일 알림 링크 추가
  4. `tests/test_email_notifier.py`: 단위 테스트 추가
  5. `docs/learning/rules.jsonl`: 배운 규칙 추가
- 시험: `python3 -m unittest tests/test_email_notifier.py` 실행 완료 및 구조 통과 확인
- 남은 일·위험: 개인정보 및 비밀번호는 전적으로 브라우저 로컬 세션에서만 머무르며 외부 서버로 전송되지 않도록 설계되었습니다.
