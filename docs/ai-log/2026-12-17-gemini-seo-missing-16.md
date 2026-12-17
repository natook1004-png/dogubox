# dogubox seo.json 누락 도구 16개 메타데이터 보강 (2026-12-17)

## 요청
- 2026-12-17 실시간 정합성 점검에서 확인된 `tools.json` 89개 중 `seo.json` 누락 도구 16개 채우기.

## 바꾼 것
- `seo.json`: 누락 16개 도구(`attend`, `unit-converter`, `loan-repayment-plan`, `file-size-converter`, `bitcoin-calculator`, `qr-scanner`, `tip-calculator`, `word-counter`, `tax-calculator`, `cd-interest`, `pokemon-sleep-score`, `resume-builder`, `slack-webhook`, `crm-erp-sync`, `schema-validator`, `keyword-extractor`)의 `title`, `uses`, `kw`, `rel` 추가 (`89/89` 100% 커버리지).

## 검증
- JSON 파싱 성공, 모든 `rel` 슬러그 `tools.json` 실존 확인, 파일 크기 100 KB 미만 유지.
