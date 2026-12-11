# 작업 기록: 단어 카운터 도구 추가

### 1. 요청
- 이슈 #308: 사용자가 텍스트를 입력하거나 텍스트 파일을 불러와 단어 수를 계산하고 분석할 수 있는 "단어 카운터" 신규 도구 추가 요청.

### 2. 바꾼 것
- `tools.json`: "word-counter" 도구 메타데이터 추가 (글쓰기 카테고리).
- `tools/word-counter.html`: 텍스트 및 파일(.txt, .md 등) 불러오기 지원, 단어(어절) 수, 글자수(공백 포함/제외), 문장/문단 수, 읽기/말하기 소요 시간 및 빈출 단어 TOP 5 분석 인터페이스 구현.
- `tools/word-counter.after.html`: 도구 활용 가이드 및 FAQ 작성.
- `tests/test_word_counter.py`: 신규 도구 등록 및 HTML 조각 규칙 검증 테스트 작성.
- `docs/learning/rules.jsonl`: 텍스트 분석 도구 구현 관련 배운 규칙 기록.

### 3. 시험
- `python3 -m unittest tests/test_word_counter.py`: 통과
- `python3 build.py`: 빌드 및 dist/ 파일 생성 확인

### 4. 남은 일·위험
- 신규 도구 독립 조각 페이지 추가이므로 기존 기능에 미치는 부작용 없음.
