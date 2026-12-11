# 도구박스(dogubox) 작업 규칙 — 모든 AI 코딩 도구 공통

이 저장소는 운영 중인 사이트 https://dogubox.kr 의 원본입니다. Cursor·Grok 등 AI 도구는 아래 규칙을 지킵니다.

0. **작업 전에 `docs/AI_WORKLOG.md`를 읽습니다.** 최근 기록(4절)과 열린 일(5절)을 보고, 열린 PR과 같은 파일·같은 기능을 겹쳐 고치지 않습니다. 작업 기록(날짜·도구 이름·한 일·시험)은 **PR 본문**에 씁니다. `docs/AI_WORKLOG.md`는 PR에서 고치지 않습니다 — 여러 PR이 같은 곳을 고쳐 머지할 때마다 충돌이 나므로, Claude가 머지할 때 PR 본문을 그 문서 4절에 옮깁니다(2026-11-12). PR은 최신 main 기준(필요하면 main을 merge, force-push 금지).

1. **main에 직접 커밋·푸시 금지(누구도).** 언제나 작업 브랜치 → PR → Merge 순서입니다. **Merge(=배포)는 Claude와 Gemini만** 합니다(소유자 결정 2026-11-23). Cursor·Grok 등은 PR까지만 만듭니다. Merge 조건: PR 자동 검사(Workers Builds) 성공 + `python3 build.py`와 관련 시험 통과 + Merge 뒤 실제 사이트 확인 + PR 본문에 `owner:`와 시험 결과. 자기가 쓴 PR을 자기가 Merge했다면 다른 AI가 사후 검토합니다(Claude는 작업할 때마다 main 커밋을 확인).
2. **배포 방식:** main에 Merge되면 Cloudflare Workers Builds가 `build.py`로 `dist/`와 Worker를 새로 만들어 배포합니다. `deploy/worker.js`는 예전 파일이라 배포에 쓰이지 않습니다(그 파일로 운영 상태를 판단하지 마세요). 운영본 = main.
3. **장부(웹 ERP) 핵심 파일:** `assets/ledger.js`, `tools/ledger.html`, `tools/ledger.after.html`, `legal/privacy.html`. 운영 확인은 https://dogubox.kr/ledger/ (체험: `?demo=1`).
4. **PR 설명:** 첫 줄에 `owner: <도구 이름>`(예: `owner: cursor`), 바꾼 파일, 시험 방법, 위험을 적습니다.
5. **비밀값·API 키**를 요청하거나 코드·커밋에 넣지 않습니다. 사용자 데이터를 서버로 보내는 코드를 새로 만들지 않습니다(개인정보처리방침 먼저).
6. 바꿀 부분만 고칩니다. 화면에 넣는 값은 `esc()`로 이스케이프하고, 외부 스크립트는 버전 고정 + SRI를 씁니다.
7. 공통 오픈소스 도구(REA·Crawl4AI·Stagehand·Browser Use·OpenHands)는 `docs/OPEN_SOURCE_TOOLS.md` 기준을 따릅니다(어디서 돌리나·무료 모델만·경쟁 사이트는 공개 동작만 보고 코드·문구 복사 금지·OpenHands 보류).
8. **배운 규칙(LEARNED_RULES):** 작업·검토 전에 `learning-data` 브랜치의 `data/LEARNED_RULES.md`(매일 06:41 자동, 최대 40개)를 먼저 읽습니다. 실패에서 배운 규칙은 같은 PR에서 `docs/learning/rules.jsonl`에 한 줄 추가합니다: `{"date","tag","if","then","src"}`. 운영실 업무 결과에 `규칙: ...` 줄을 쓰면 그것도 모입니다.

- Gemini 독립 검토: PR에 `/gemini-review` 댓글을 달면 GitHub Actions가 무료 사용량으로 검토해 댓글로 남깁니다(배포 설정·생성물은 보내지 않음, 과부하 시 다른 무료 모델로 자동 전환). 참고 의견이며 Merge는 Claude 검증 후 합니다.

## 공통 스킬 (2026-11-23)
작업 전에 `.claude/skills/INDEX.md`에서 맞는 스킬을 찾아 읽습니다. AI끼리 일을 주고받을 때는 `.claude/skills/agent-handoff/SKILL.md` 형식을 씁니다. 원본은 younghak-ai 저장소 `skills/`이고 여기는 복사본입니다(여기서 고치지 말고 원본을 고친 뒤 다시 복사).

## 큰 파일 규칙 (공통, 2026-12-11)
- 90 KB(90,000 B) 넘는 파일에는 새 기능을 덧붙이지 않습니다. 새 기능·함수·상수는 새 모듈(`build_<영역>.py`(예: `build_kw.py`·`build_home.py`))에 만들고 큰 파일에는 import와 호출만 넣습니다.
- `/gemini-pr` 계획이 90 KB 넘는 파일을 더 키우면 PR을 만들지 않습니다(`.github/scripts/large_file_guard.py`, 세 저장소 같은 사본 — 원본 younghak-ai).
- 저장소 시험 `tests/test_large_files.py`이 모든 PR에서 크기를 잽니다. 90 KB를 넘는 파일, 이미 큰 파일은 `large-files.json` 상한(caps)을 넘으면 실패합니다. 상한은 이유 없이 올리지 않습니다.
- 큰 파일 분리(모듈 나누기)는 Claude 담당입니다. 분리 전후 빌드·시험 결과가 같아야 합니다. 영학AI 큰 파일 신호도 Gemini가 아니라 Claude 업무로 갑니다.
