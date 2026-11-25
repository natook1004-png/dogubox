owner: gemini

- 요청: 이슈 #178(블로그·Q&A 페이지의 중복 canonical 및 og:url 태그) 수정 및 재발 방지 테스트 추가.
- 바꾼 것:
  - `src/blog/blog.js` (`bShell`): `BLOG_SHELL`에 이미 포함된 `<link rel="canonical">`과 `<meta property="og:url">`을 제거한 뒤 현재 페이지 주소 1개만 삽입하도록 수정.
  - `src/qna/qna.js` (`qShell`): `QNA_SHELL`에 이미 포함된 `<link rel="canonical">`과 `<meta property="og:url">`을 제거한 뒤 현재 페이지 주소 1개만 삽입하도록 수정.
  - `tests/canonical.test.mjs`: `bShell`(`/blog/`, `/blog/c/pdf/`, `/blog/<slug>/`, `/blog/draft/<id>/`)과 `qShell`(`/qna/`, `/qna/42/`, `/qna/?cat=pdf`) 출력에서 canonical 및 `og:url`이 각각 1개이며 자기 주소와 일치하는지 검증하는 회귀 테스트 추가.
- 시험: `node tests/canonical.test.mjs` 통과, `node tests/blog-editor.test.mjs`, `node tests/blog-quality.test.mjs`, `node tests/indexing.test.mjs` 통과. (로컬 환경에 Python3가 없어 `python3 build.py`는 PR의 `Workers Builds: dogubox` 자동 검사를 통해 검증 필요)
- 남은 일·위험: 머지 후 `dogubox.kr/blog/<slug>/` 및 `dogubox.kr/qna/` 실응답에서 `<link rel="canonical">`이 1개인지 확인하고, 다음 `index-diagnose` 실행에서 "대표주소 다름: 68" 해소 여부 확인 필요.
