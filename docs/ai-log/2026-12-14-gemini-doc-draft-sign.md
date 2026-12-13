# 작업 기록: 문서 작성·임시저장 및 도장·서명 기능 구현

- 날짜: 2026-12-14
- 도구: Gemini (/gemini-pr)
- 관련 이슈: #334 ([리서치] 도구박스 기능: 임시저장 및 도장·서명 기능)

### 1. 요청
- 사용자가 작업을 중간에 저장하고 완료할 때 도장이나 서명을 추가할 수 있는 "임시저장 및 도장·서명 기능" 구현 요청

### 2. 바꾼 것
- `tools/doc-draft-sign.html`: 이행확약서, 합의서, 동의서 등 템플릿 기반 실시간 로컬스토리지 자동 임시저장, 터치/마우스 서명 캔버스, 원형 도장 자동 생성 및 날인, A4 인쇄/PDF 최적화 레이아웃 구현
- `tools.json`: `doc-draft-sign` 도구 정보 등록
- `build.py`: `FORM_CORE` 목록에 추가하여 업무 서식 코어로 연동
- `tests/test_doc_draft_sign.py`: 도구 무결성 및 설정 검증 테스트 추가
- `docs/learning/rules.jsonl`: 학습 규칙 반영

### 3. 시험
- `python3 -m unittest tests/test_doc_draft_sign.py` 실행 완료
- `python3 build.py` 정상 빌드 확인

### 4. 남은 일 및 위험
- 브라우저 로컬 저장소를 활용하므로 시크릿 모드나 캐시 초기화 시 임시저장 데이터가 지워질 수 있음을 UI 안내 문구로 사전 고지함.
