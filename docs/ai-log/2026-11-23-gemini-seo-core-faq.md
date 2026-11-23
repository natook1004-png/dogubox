owner: gemini

- 요청: dogubox의 색인 보류 핵심 도구(`pdf-sign`, `dojang`, `hwp-to-pdf`)에 본문(`intro`), 사용 순서(`steps`), `faq` 데이터를 추가해 PR로 반영 요청.
- 바꾼 것: `seo.json`의 `tools.pdf-sign`, `tools.dojang`, `tools.hwp-to-pdf`에 `intro`, `steps`, `faq` 필드 추가 및 `docs/ai-log/2026-11-23-gemini-seo-core-faq.md` 작성.
- 시험: 안 함 (웹 편집기에서 JSON 문법만 맞춰 반영했으며, 로컬 `python3 build.py` 및 `tests/`는 실행하지 않음).
- 남은 일·위험: `build.py`에서 `intro`/`steps`/`faq`를 정적 HTML 및 `FAQPage` JSON-LD로 렌더링하는 로직 추가와 `python3 build.py` 빌드 후 `deploy/worker.js` 갱신 필요.
