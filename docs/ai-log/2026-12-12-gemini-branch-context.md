# 작업 기록: 2026-12-12 사업부·지점 브랜치 컨텍스트 UI 구현

## 1. 요청
- [리서치] 도구박스 기능: 브랜치 컨텍스트 UI (이슈 #325)
- ERP 전 화면/기능에서 사업부(브랜치) 정보를 표시하고 드롭다운으로 전환 시 `?branch=` URL 파라미터를 업데이트하며 데이터 범위를 제한하는 UI 컴포넌트 구현

## 2. 바꾼 것
- `tools/branch-context.html`: 상단 브랜치 헤더 바, 드롭다운 지점 전환, `?branch=` URLSearchParams 연동, 브랜치별 전표 격리 필터링 및 지점별 손익 통계 구현
- `tools.json`: `branch-context` 도구 메타데이터 추가
- `tests/test_branch_context.py`: 빌드 성공 및 브랜치 컨텍스트 로직 검증 테스트 추가
- `docs/learning/rules.jsonl`: 브랜치 컨텍스트 UI 동기화 규칙 추가

## 3. 시험
- `python3 build.py`: 성공. `dist/branch-context/index.html` 정상 생성
- `python3 -m unittest tests/test_branch_context.py`: 3개 테스트 전체 통과 (OK)

## 4. 남은 일·위험
- 없음. 브라우저 localStorage와 URLSearchParams를 활용한 클라이언트 사이드 구현으로 서버 부하 및 외부 의존성 없음.
