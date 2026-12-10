# 2026-12-09 Gemini QR 코드 스캐너 기능 구현

## 요청
- QR 코드를 스캔하여 URL 및 텍스트 정보를 추출하는 웹 기반 QR 코드 스캐너 도구 개발 (이슈 #270)

## 바꾼 것
- `tools/qr-scanner.html`: 카메라/사진 파일 입력 처리 및 QR 코드 스캔 UI 작성
- `tools.json`: `qr-scanner` 도구 등록
- `tests/test_qr_scanner.py`: QR 코드 스캐너 도구 파일 및 설정 검증 unit test 추가

## 시험
- `python3 build.py` 실행하여 빌드 성공
- `pytest tests/test_qr_scanner.py` 통과

## 남은 일·위험
- BarcodeDetector API 지원을 하지 않는 구형 브라우저 대상 처리 알림 안내 문구 추가 완료
