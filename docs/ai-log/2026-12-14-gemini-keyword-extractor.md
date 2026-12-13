# 작업 기록: 텍스트 분석 및 키워드 추출·도구 추천 기능 추가

- 날짜: 2026-12-14
- 도구: gemini (/gemini-pr)

### 요청
- 이슈 #336: 사용자가 입력한 내용을 분석하여 주요 키워드를 추출하고, 이를 기반으로 관련 도구를 추천하는 기능 구현

### 바꾼 것
- `tools/keyword-extractor.html`: 텍스트 불용어 제거 및 형태소/단어 빈도수 분석, 키워드 랭킹 표시, 도구박스 양식/도구 자동 추천 클라이언트 UI 작성
- `tools/keyword-extractor.after.html`: 로컬 실행 안내, 주요 특징 및 자주 묻는 질문(FAQ) 작성
- `tools.json`: 신규 도구 `keyword-extractor` 메타데이터 등록 (글쓰기 카테고리)
- `tests/test_keyword_extractor.py`: 도구 설정 및 파일 구성 유효성 검증 테스트 추가
- `docs/learning/rules.jsonl`: 텍스트 분석 및 도구 연동 규칙 추가

### 시험
- `python3 -m unittest tests/test_keyword_extractor.py` 실행 완료 및 성공
- `python3 build.py` 빌드 에러 없이 정상 완료

### 남은 일·위험
- 대량의 특수 형태소(한국어 어미 변화 등) 대응을 위해 향후 사전 기반 불용어 목록을 보강할 수 있습니다.
