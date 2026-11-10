# 도구박스 AI 작업 로그

이 문서는 도구박스(https://dogubox.kr)를 고치는 AI 도우미(Claude·Cursor·Grok·Gemini 등)가 서로 이어받기 위한 작업 로그다. 앱 동작 코드가 아니고 사이트에 공개되지 않는다(`build.py`가 `docs/`를 빌드하지 않음).

**작업 시작 전에 이 문서 4절(최근 기록)과 5절(열린 일)을 먼저 읽는다. 작업이 끝나면 4절 맨 위에 한 덩어리를 추가한다.** 같은 내용의 사본이 구글 드라이브 "도구박스 AI 작업 로그"에도 있다(정본은 이 파일).

## 1. 목적과 역할

1~5인 사업자가 업종과 상관없이 쓰는 무료 도구·ERP를 만든다. 견적부터 수금·재고·매입까지 한 장부에서 되고, 사람이 반복해서 옮기거나 계산하는 일을 줄인다.

역할(사용자 결정, 2026-11-09 지침 v7.7):

| 담당 | 하는 일 |
|---|---|
| 사용자(이영학) | 방향·승인, 로그인·키 입력·결제 |
| Claude | 검증·시험·**main Merge(=배포)**·운영 확인·배포 기록. 다른 AI가 쓴 코드의 검토자 |
| Cursor | 주 구현자. 작업 브랜치(`cursor-`)와 PR까지만. PR 첫 줄 `owner: cursor` |
| Grok | 독립 검토(특히 Claude가 쓴 코드)·보조 구현. 저장소 쓰기 권한 없음 |
| Gemini | 보안·개인정보 기능 독립 검토 |

- 작성자와 검토자는 달라야 한다. Cursor·Grok 코드 → Claude 검증, Claude 코드 → Grok 검토.
- 작업 하나에 실행자 하나. 같은 파일을 두 AI가 동시에 고치지 않는다. 시작 전 5절의 열린 PR과 겹치는지 본다.
- 검증 실패는 원래 작성한 AI의 같은 대화로 돌려보낸다(Claude가 대신 고치지 않음).

저장소 규칙(자세한 문은 `AGENTS.md`):

- `main`에 직접 커밋·푸시하지 않는다. 작업 브랜치와 PR까지만. 머지·배포는 Claude가 시험한 뒤 한다.
- 비밀값·API 키를 코드나 커밋에 넣지 않는다. 사용자 장부 내용을 도구박스 서버로 보내는 코드를 새로 만들지 않는다.
- 화면에 넣는 값은 `esc()`(워드는 `xmlEsc()`)로 이스케이프한다. 외부 스크립트는 버전을 고정하고 SRI를 쓴다.
- PR은 최신 `main` 기준이어야 한다. `main`이 바뀌었으면 merge로 맞춘다(force-push 금지).

## 2. 장부(웹 ERP) 구조

장부 본체는 `assets/ledger.js` 한 파일이다. 화면 껍데기는 `tools/ledger.html`, 사용 안내는 `tools/ledger.after.html`이다. `build.py`가 이 조각을 `/ledger/`로 묶는다. `main`에 머지되면 Cloudflare Workers Builds가 `build.py`로 `dist/`와 Worker를 만들어 배포한다. `deploy/worker.js`는 예전 파일이라 배포에 쓰이지 않는다(그 파일로 운영 상태를 판단하지 말 것). 홈 화면은 `build.py`의 `HOME_*` 조각이다.

데이터는 두 곳에만 있다.

- 구글 시트: 권한은 `drive.file`(이 앱이 만든 파일만). 사용자 드라이브 "도구박스 장부" 폴더. 탭은 정보, 거래처, 품목, 전표, 전표품목, 수금지급, 재고조정, 일정, 비용·영수증. 1행 제목은 한국어. **열은 맨 끝에만 추가**한다(기존 시트는 제목 줄 끝 자동 추가 로직이 있음). 중간에 끼우면 기존 시트가 깨진다.
- 체험 모드: 이 브라우저의 `localStorage`(`dgb-ledger-demo-v1`). 익명 사용 횟수(`/api/ev`)만 서버로 나간다.

전표 종류: 견적서(`quote`)·거래명세서(`stmt`)는 판매, 발주서(`po`)·입고(`rcpt`)는 구매. 재고를 바꾸는 것은 거래명세서(감소), 입고(증가), 재고 조정뿐. 현재 재고 = 기초 재고 + 입고 − 거래명세서 ± 조정. 취소는 `st === 'void'`, 전환된 원본은 `st === 'done'`. 원가는 입고 단가 이동평균.

문서 출력(견적서·거래명세서·발주서 공통): `docHtml()`이 인쇄·미리보기·JPG·PDF의 원본 HTML이다. `docCanvas()`(html2canvas) → JPG·PDF·클립보드 그림, `docXlsx()`(SheetJS), `docDocx()`(내장 ZIP+OOXML). 보내기 창은 `sendDoc()` → `sendDocOpen()`.

날인: `ensureSealThen(fn)`이 발행(인쇄·파일 받기·보내기) 전에 날인을 확인한다. 없으면 만들기 창(회사 직인·대표 도장·사진). 저장은 드라이브 장부 폴더 `도구박스장부_날인.png`(정보 탭 `날인파일ID`), 체험은 `localStorage` `dgb-ledger-seal`. 이미지는 `sealSafeDataUrl()` 검사 후에만 HTML에 넣는다.

화면 시험용으로 `window.__dgbLedger.state()` 등을 열어 둔다(화면 동작 영향 없음).

## 3. 알려진 빈칸

- 역할·결재·감사 로그 없음(장부를 만든 구글 계정 한 명 기준).
- 여러 기기 동시 수정 잠금·버전 관리 없음. 못 저장한 변경은 그 브라우저 캐시에 두었다가 다시 씀.
- 은행 내역 중복은 날짜·금액·입출 방향·`은행` 메모 접두로만 판단.
- 문서 번호는 메모리의 최댓값 + 1(시트 밖 예약 없음).
- 구글 계정에서 주소록 바로 읽기(People API)는 코드만 있고 꺼져 있음(`CONTACTS_API = false`).
- Gmail 자동 발송 없음: 보내기는 Gmail 작성 창·메일 앱·문자·공유를 여는 것까지.

## 4. 최근 기록 (최신이 위)

### 2026-11-10 — Grok (구현, 운영자 자동화 메일, PR #68 열림, #66 위에 쌓음)

운영자 전용 자동화 다섯 가지(매일 점검, 새 질문 초안, 오류 급증, 월요일 주간 보고, 새 글 초안). 기본 꺼짐. 메일은 Email Routing `send_email`(주석) 또는 `RESEND_API_KEY`. 승인해도 공개·답변하지 않음. 시험 `node --test --test-concurrency=1 tests/internal-ai.mjs tests/internal-ai-ext.mjs tests/internal-workflows.mjs` 42건 통과. 브랜치 `cursor-internal-workflows-email-690e`. [PR #68](https://github.com/natook1004-png/dogubox/pull/68). Claude가 머지할 순서: **#65 → #66 → #68**. 그 다음 운영자가 Email Routing·받는 주소 검증·`ADMIN_NOTIFY_EMAIL`/`ADMIN_NOTIFY_FROM`·`ADMIN_WORKFLOWS=1`과 워크플로별 변수를 넣어야 메일이 나간다. 머지·배포 안 함.

### 2026-11-10 — Grok (구현, 내부 AI 7기능, PR #66 열림, #65 위에 쌓음)

운영자 전용 AI에 사이트 점검·오류 로그·이용 통계·키워드 기회·도구 문구·서식 검수·이미지 대체 텍스트 탭을 추가. 초안만 만들고 공개·발송하지 않음. 점검 크론 `ADMIN_AI_HEALTH_CRON`과 알림 `ADMIN_AI_NOTIFY`는 기본 꺼짐. 알림 채널은 아직 없음. 장부·공개 글은 건드리지 않음. 시험 `node --test --test-concurrency=1 tests/internal-ai.mjs tests/internal-ai-ext.mjs`. 문서 `docs/INTERNAL_AI.md`. [PR #66](https://github.com/natook1004-png/dogubox/pull/66). #65 뒤에 머지. 머지·배포 안 함.

### 2026-11-10 — Grok (구현, 내부 AI 초안, PR #65 열림)

운영자 전용 Workers AI 초안. `/admin/ai/`, `/api/admin/ai/*`. 번역·블로그·Q&A·실시간 요약·SEO는 초안만 만들고 장부·공개 글은 건드리지 않음. 비밀값 `ADMIN_TOKEN`은 커밋하지 않음. 시험 `node --test --test-concurrency=1 tests/internal-ai.mjs`. 문서 `docs/INTERNAL_AI.md`. [PR #65](https://github.com/natook1004-png/dogubox/pull/65). 머지·배포 안 함.

### 2026-11-10 — Grok (리서치, 이슈 #59, PR #60 열림)

코드 변경·머지·배포 없음. 다음에 넣을 ERP 기능은 새 메뉴를 늘리기보다, 매달 손으로 반복하는 일을 버튼 하나로 줄이는 쪽을 권함. [이슈 #59](https://github.com/natook1004-png/dogubox/issues/59).

당장 후보: ① 연체 거래처 수금 독촉 모음(기존 보내기 창, 자동 발송 없음), ② 안전재고 미만 품목을 기본 매입처별 발주서 초안(PR #52 머지 뒤에만), ③ 거래처별 최근 단가와 새 문서로 복사, ④ 세금계산서 발급 체크·홈택스 일괄발급 엑셀·다음 달 10일 달력 알림. 도구박스는 전자세금계산서를 직접 발행·전송하지 않음(국세청 표준인증 필요). 다음: 정기 문서 서식, 은행 내역 거래별 지문, 견적 진행 상태. 오픈뱅킹 자동 수집·카카오 알림톡 자동 발송·Gmail 자동 발송·전자세금계산서 직접 발행은 만들지 않음.

### 2026-11-09 — Claude (검증·배포)

현재 운영 `main` = `30d3912`. 장부 `assets/ledger.js` sha256 앞 8자리 `0c81df20`.

| PR | owner | 내용 | Merge |
|---|---|---|---|
| #54 | cursor | 홈: 키워드 랭킹 3열(쇼핑 `/api/rank`·유튜브 `/api/yt-rank`·블로그 `/api/blog-rank` 각 TOP 5), 업무 서식 카드 줄보다 위로 | `7848488` |
| #53 | cursor | 장부 문서 2차: 받는분 앞·작성자 뒤, 품목 표 비고 열(세액 오른쪽), 품목 표 추가 칸(최대 3)·문서 아래 추가 항목(최대 6), 긴 품명·규격 줄바꿈, 날인(드라이브 저장·만들기 창), 보내기 미리보기 스크롤 | `30d3912` |
| #51 | cursor | 장부 문서 1차: 작성자·받는분·제목·부제목 입력, 파일 받기(JPG·PDF·엑셀·워드), 내용 복사(문서 그림+글) | `4c4c8a7` |
| #50 | claude | `AGENTS.md`·`.cursor/rules/dogubox.mdc` 추가 | `4298c6f` |
| #49 | claude | 보내기 PDF 첨부(Gmail·휴대폰 공유), 날짜 이스케이프 | `424ddfc` |
| #48 | claude | 보내기 창(받는 사람·문서 미리보기·Gmail 작성 창) | `88d4cc3` |
| #47 | grok | 문서 보내기(메일·문자·복사)·구글 주소록 CSV로 거래처 가져오기 | `212e40b` |
| #46 | claude | 보안 보강(SheetJS 0.20.3·pdf.js 안전 옵션·SRI·공용 PC 지우기), Gemini 검토 반영 | `2a5b7f4` |

#53이 시트에 추가한 열(맨 끝): 전표 `추가칸`·`추가항목`, 전표품목 `비고`·`추가값`, 정보 `날인파일ID`·`기본추가칸`·`날인끄기`.

검증 방식: Claude가 바뀐 파일 전부 읽기 → 자동 시험(PC 1280·휴대폰 390) → 미리보기 주소(`https://<브랜치>-dogubox.map2017-eea.workers.dev/`)에서 실제 CDN 시험(저장·게시 시험 금지, 다운로드·클립보드 가로채기) → 브랜치 해시 = 시험본 확인 → Merge → 운영 readback.

이번에 자주 나온 결함(다음 작업 때 미리 확인): 표 열 수를 늘린 뒤 빈 줄·합계 줄의 칸 수·colspan을 안 맞춤, 큰 금액(10자리 이상)이 고정 폭 칸을 넘침, 모바일 CSS를 기본 규칙보다 앞에 두어 덮어써짐, 워드 표에 `w:tblGrid` 누락.

### 2026-11-09 — Cursor (PR #52, 열림)

운영 체험 모드 점검에서 문제 둘을 찾음: ① 재고 2인 품목을 3개짜리 견적서에서 거래명세서로 바꿔도 경고 없이 재고 −1, ② 전환 뒤 판매·구매 목록이 원본과 결과를 둘 다 세어 합계 중복(홈·보고서는 한 번만 셈). PR #52가 재고 부족 확인 창과 목록 합계 제외(취소선)로 고침. 시험 `node tests/ledger-stock-list.mjs`. 머지·배포 안 됨.

## 5. 열린 일

- **PR #68** (grok, `cursor-internal-workflows-email-690e`, #66 위에 쌓음): 운영자 자동화 메일. `src/admin/internal-ai.mjs`, `internal-ai-ext.mjs`, `internal-workflows.mjs`, `build.py`, `wrangler.toml`, `docs/INTERNAL_AI.md`. 머지 순서는 #65 → #66 → #68. 머지·배포 안 함. 메일 발송 전에 운영자 설정(`docs/INTERNAL_AI.md` 8절)이 필요하다.
- **PR #52** (cursor, `cursor-ledger-stock-list-totals-6971`): #53 이전 `main` 기준. #53과 같은 저장·전환 경로(`docForm` 저장, 견적→명세서 전환)를 고쳤으므로 **최신 `main`(30d3912)을 merge한 뒤** Claude 검증 필요. 이 브랜치가 같은 경로에 `docs/AI_WORKLOG.md`를 만들었다면 `main`의 이 파일을 살리고 4절에 자기 기록을 추가할 것. 확인할 것: 재고 확인 창에서 "취소"하면 날인 만들기 창도 뜨지 않고 저장도 안 됨, 추가 칸·비고 값 유지.
- 날인 구글 드라이브 업로드·불러오기 실제 확인(로그인 필요, 사용자).
- 다음 후보(우선순위 미정): 안전재고 미만 품목으로 발주서 초안, 연체 거래처 수금 독촉 모음, 은행 내역 거래별 지문.

규칙을 바꾸면 해당 절을 날짜와 함께 고친다. 운영에 반영된 뒤에만 4절의 배포 상태를 적는다.
