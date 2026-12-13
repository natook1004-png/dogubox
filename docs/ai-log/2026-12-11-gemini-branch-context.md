# 2026-12-11 Gemini 작업 기록: 브랜치 컨텍스트 UI

## 요청
- 이슈 #325: 브랜치 컨텍스트 UI 구현
- ERP 및 헤더 컴포넌트에 현재 사업부(브랜치)명 표시 및 전환 드롭다운 제공, `?branch=` URL 파라미터 동기화

## 바꾼 것
- `build_branch.py`: 브랜치 셀렉터 HTML 렌더러 및 스타일 정의 모듈 신규 추가 (큰 파일 규칙 준수)
- `assets/branch-context.js`: 브라우저 내 브랜치 컨텍스트 관리(`window.BranchContext`), URL `?branch=` 파라미터 및 localStorage 동기화, `branchchange` 커스텀 이벤트 처리
- `build.py`: 헤더 영역에 `branch_menu()` 및 `branch-context.js` 자산 연동
- `tests/test_branch_context.py`: 브랜치 메뉴 렌더링, CSS 및 자산 검증 단위 테스트 추가
- `docs/learning/rules.jsonl`: ERP 브랜치 컨텍스트 제공 규칙 추가

## 시험
- `python3 -m unittest tests/test_branch_context.py`: 통과
- `python3 build.py`: 빌드 정상 동작 확인

## 남은 일·위험
- 기본 지점 목록(본점, 지점 1, 지점 2) 외에 사용자 정의 사업부 추가 기능은 추후 필요시 확장 가능.
