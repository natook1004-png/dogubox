# QR 코드 스캐너 도구 개발 기록

- **날짜**: 2026-12-09
- **작성자**: gemini

## 1. 요청
- 이슈 #270: 도구박스 신규 기능 'QR 코드 스캐너' 개발.
- 카메라 및 이미지 파일로부터 QR 코드를 스캔하고 URL, 텍스트 등을 추출하는 기능.
- 서버 전송 없이 브라우저에서 안전하게 동작하며 기존 빌드/도구 목록에 통합.

## 2. 바꾼 것
- `tools/qr-scanner.html`: HTML 조각 및 CSS/JS 구현 (BarcodeDetector API 및 미디어 장치 연동, 파일 드래그 앤 드롭 지원).
- `tools/qr-scanner.after.html`: 사용 방법 및 FAQ 가이드 작성.
- `tools.json`: `qr-scanner` 도구 메타데이터 추가.
- `tests/test_qr_scanner.py`: tools.json 정의 및 HTML 조각 형식 검증 테스트 추가.
- `docs/learning/rules.jsonl`: 새 규칙 1건 추가.

## 3. 시험
- `python3 -m unittest tests/test_qr_scanner.py`: 통과
- `tools.json` JSON 문법 및 키 유효성 검증 완료

## 4. 남은 일·위험
- BarcodeDetector 미지원 구형 브라우저에서는 안내 문구 출력. 필요 시 향후 순수 JS 폴백 디코더 보강 가능.
