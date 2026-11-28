# 블로그 초안 쓰는 법 (Gemini·Grok·사람 공통, 2026-11-28 기본 방식)

이 폴더에 넣은 초안은 main 에 Merge 되면 **자동으로 dogubox.kr/blog 에 등록**됩니다(.github/workflows/blog-ingest.yml).
등록될 때 **매일 AI 글과 같은 품질 검사**를 거칩니다. 통과 못 하면 공개되지 않고 관리 화면(/admin/blog/)에 보류로 남습니다.

## 1. 파일 이름과 형식 — JSON 을 기본으로

- `docs/blog-drafts/YYYY-MM-DD-<영문-slug>.json` ← **기본**. 사진·단계 그림·FAQ·구조화 데이터가 자동으로 붙습니다.
- `.html` 도 받지만 h2·목록·FAQ 만 뽑아 다시 만듭니다(꾸밈·스타일은 버려짐). 새 글은 JSON 으로 쓰세요.

```json
{
  "title": "핵심 검색어로 시작, 45자 이내",
  "desc": "검색결과 설명 80~150자",
  "slug": "labor-contract-minimum-wage-guide",
  "cat": "서류·민원",
  "summary": ["핵심 1 (60자 이내)", "핵심 2", "핵심 3"],
  "sections": [
    { "h2": "어떤 경우에 필요한가", "p": ["문단 120~300자", "문단", "문단"], "steps": [], "tip": "", "tool": "" },
    { "h2": "작성 순서", "p": ["…"], "steps": ["1단계 …", "2단계 …", "3단계 …"], "tip": "한 문장", "tool": "labor-contract" },
    { "h2": "…", "p": ["…"] },
    { "h2": "자주 하는 실수와 확인할 것", "p": ["…"] }
  ],
  "faq": [{ "q": "질문", "a": "답 60~200자" }, { "q": "…", "a": "…" }, { "q": "…", "a": "…" }],
  "sources": [{ "name": "고용노동부", "url": "https://www.moel.go.kr/" }, { "name": "국가법령정보센터", "url": "https://www.law.go.kr/" }],
  "tools": ["labor-contract", "dojang"],
  "photo_queries": ["employment contract signing desk", "office paperwork", "calculator payroll"]
}
```

- `cat`: `서류·민원` · `PDF·문서` · `사진·이미지` · `온라인 판매` · `경제` 중 하나
- `tools`: 도구박스 도구 slug (예: labor-contract, quotation, dojang, pdf-merge, pdf-sign). 주소의 `/<slug>/` 부분
- `photo_queries`: 무료 사진 검색용 **영어** 검색어 3개(상표·로고·특정 인물 금지). 사진은 등록할 때 자동으로 넣습니다

## 2. 통과 기준 (못 넘으면 보류)

| 항목 | 기준 |
|---|---|
| 본문 | 1,500자 이상(공백 제외). **자동 공개는 3,000자 이상** |
| 섹션 | 4개 이상(권장 5~7개), 섹션마다 문단 3~4개 |
| FAQ | 3개 이상 |
| 공식 출처 | 1개 이상 — `go.kr`·`gov.kr`·`or.kr` 공공기관 등 **첫 화면 주소**만 (블로그·뉴스 제외) |
| 도구 연결 | 1개 이상(경제 분류는 예외) |
| 숫자 | 금액·요율·기한을 쓰면 바로 뒤에 "(변경될 수 있으니 공식 안내 확인)", 가능하면 계산 예시 |
| 금지 | 건강·투자 추천·대출·도박, 과장("100%", "무조건"), 상투어 반복, 기존 글과 같은 제목 틀 |
| 점수 | 80점 이상 |

## 3. 공개되는 조건

검사 통과 **그리고** (관리 화면 '자동 공개' 켜짐 **또는** 소유자가 blog-ingest 를 publish=true 로 수동 실행).
그 밖에는 /admin/blog/ 에서 사람이 확인 후 공개합니다. 같은 파일을 고쳐 다시 Merge 하면 같은 글이 고쳐집니다.
