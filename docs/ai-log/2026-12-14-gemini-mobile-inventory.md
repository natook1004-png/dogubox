# 작업 기록: 모바일 전용 재고 관리 PWA 구현 (2026-12-14)

## 요청
소상공인이 복잡한 설정 없이 브라우저/모바일에서 즉시 상품을 등록하고 입출고 및 재고 자산 가치를 관리하며 ERP 장부 전표로 연동할 수 있는 모바일 재고 관리 도구 구현 (이슈 #358).

## 바꾼 것
- `tools/mobile-inventory.json`: 도구 메타데이터 정의 (slug: `mobile-inventory`)
- `tools/mobile-inventory.html`: 상품명·단위·옵션(규격) 등록, 간편 증감 입출고 버튼, 총 재고 및 평가액 실시간 계산, ERP 전표 JSON 내보내기 UI 구현
- `tools/loan-interest.html`: 계산기/도구 목록 내 `모바일 재고` 링크 연결
- `tests/test_mobile_inventory.py`: 메타데이터 및 재고 가치 집계 계산 단위 시험 추가
- `docs/learning/rules.jsonl`: 소상공인 모바일 재고 관리 PWA 구현 규칙 추가

## 시험
- `python3 -m unittest tests/test_mobile_inventory.py` 통과
- `python3 build.py` 도구 메타 로드 및 빌드 정합성 확인

## 남은 일·위험
- 브라우저 로컬 저장소(localStorage)에 저장되므로, 브라우저 캐시 삭제 시 소실 위험 방지를 위해 장부 ERP JSON 전표 복사 안내 제공
