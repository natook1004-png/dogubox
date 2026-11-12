# 내부 AI (운영자 전용)

도구박스 운영자만 쓰는 초안 도구다. 방문자 화면이 아니고, 장부·구글 시트·회원(`USERS`) 데이터는 읽지도 쓰지도 않는다. 번역·블로그·Q&A·실시간 요약·SEO, 그리고 사이트 점검·오류 로그·이용 통계·키워드 기회·도구 문구·서식 검수·대체 텍스트는 **초안**만 만든다. 파일을 고치거나, 글을 올리거나, 질문을 지우거나, 알림을 보내거나, 공개 페이지를 바꾸지 않는다.

화면: `/admin/ai/` (검색 제외, `noindex`, `robots.txt`의 `Disallow: /admin/`에 포함, 사이트맵에서 `/admin`으로 시작하는 주소를 뺀다).  
API: `/api/admin/ai/*`. 토큰이 설정되지 않았으면 404, 토큰이 없거나 틀리면 401.

## 1. 운영자가 한 번만 하는 설정

1. 저장소의 `wrangler.toml`에 Workers AI 바인딩이 있다.

   ```toml
   [ai]
   binding = "AI"
   ```

   배포는 `main`에 머지된 뒤 Cloudflare Workers Builds가 한다. 이 브랜치를 직접 배포하지 않는다.

2. 관리 토큰을 비밀값으로만 넣는다. 코드·채팅·커밋에 적지 않는다. 16자 이상으로 만든다.

   ```bash
   npx wrangler secret put ADMIN_TOKEN
   ```

3. 실시간 요약 크론은 **기본 꺼짐**이다. 하루 한 번 초안을 KV에만 남기려면 대시보드 변수로 `ADMIN_AI_CRON` = `1`을 넣는다. `wrangler.toml`에는 넣지 않는다. 공개 페이지는 그대로다.
4. 사이트 점검 크론도 **기본 꺼짐**이다. 기존 크론 시각에 주요 페이지를 읽어 KV에만 남기려면 대시보드 변수 `ADMIN_AI_HEALTH_CRON` = `1`을 넣는다. 이 파일에는 넣지 않는다. `ADMIN_AI_CRON`과 따로 끈다.
5. 알림은 **기본 꺼짐**이다. `ADMIN_AI_NOTIFY` = `1`이어도 채널이 없으면 보내지 않는다. `IAI_NOTIFIERS`는 비어 있다. 메일만 `ADMIN_AI_NOTIFY_CHANNEL` = `email`일 때 `src/admin/internal-workflows.mjs`가 연결한다. Slack·웹훅 주소는 이 저장소에 적지 않는다.
6. 호출 상한을 바꾸려면 변수 `ADMIN_AI_DAY_CAP`(1~200, 기본 40)을 대시보드에만 둔다.
7. 점검 주소만 바꾸려면 대시보드 변수 `ADMIN_AI_HEALTH_PATHS`(쉼표로 구분한 경로, 최대 16개)를 둔다. 없으면 코드의 기본 목록을 쓴다. `/admin`은 빼 둔다.
8. 자동화 메일을 쓰려면 아래 8절을 따른다. 변수를 이 파일이나 `wrangler.toml`에 넣지 않는다.

`/admin/ai/`를 열고 토큰을 입력한 뒤 **이 탭에만 기억**을 누른다. 값은 그 탭의 `sessionStorage`(`dgb-admin-ai-token`)에만 있고 서버로 다시 저장하지 않는다. 요청은 `Authorization: Bearer`로만 나간다.

## 2. 모델

모델 아이디는 `src/admin/internal-ai.mjs`의 `IAI_MODELS`만 쓴다. 2026-10-20 Workers AI 요금 문서와 2026-11-10 모델 문서를 기준으로 골랐다. `llama-3.2-3b-instruct`는 2026-11-20 폐기 예정이라 쓰지 않는다.

| 용도 | 상수 | 모델 | 문서에 적힌 단가 |
|---|---|---|---|
| 번역, 요약, SEO 문장, 분류에 가까운 짧은 JSON | `IAI_MODELS.fast` | `@cf/ibm-granite/granite-4.0-h-micro` | 입력 100만 토큰당 $0.017, 출력 $0.112 |
| 블로그 글, Q&A 답변 초안, 새 도구 문구. 실패하면 위 모델로 한 번 더 | `IAI_MODELS.draft` | `@cf/mistralai/mistral-small-3.1-24b-instruct` | 입력 100만 토큰당 $0.351, 출력 $0.555 |
| 이미지 대체 텍스트. 요청에 이미지 바이트가 있을 때만. 실패하면 빠른 모델로 주변 문장을 쓴다 | `IAI_MODELS.vision` | `@cf/meta/llama-3.2-11b-vision-instruct` | 입력 100만 토큰당 $0.049, 출력 $0.676 |

`@cf/llava-hf/llava-1.5-7b-hf`는 2026-11-20 폐기 목록에 있어 쓰지 않는다. 비전 모델은 계정에서 한 번 `{"prompt":"agree"}`로 Meta 라이선스에 동의한 뒤에 응답한다. 그 동의 호출은 이 코드가 대신하지 않는다. 바이트가 없거나 비전 호출이 실패하면 주변 제목·캡션으로 초안을 만든다.

바인딩 호출은 `env.AI.run(model, { messages, max_tokens, temperature })`다. 비전은 같은 바인딩에 `image`(data URL)를 더한다.

## 3. 한도

- Cloudflare 무료 할당: **하루 10,000 뉴런**. 매일 **00:00 UTC**에 초기화된다. 그 이상은 Workers Paid에서 1,000 뉴런당 $0.011이다. 출처: [Workers AI Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) (2026-10-20).
- 뉴런은 GPU 사용량 단위다. 위 단가를 1,000 뉴런당 $0.011로 나누면, Granite 출력은 약 1만 뉴런/100만 토큰, Mistral Small 출력은 약 5만 뉴런/100만 토큰이다. 초안 한 건(출력 1,500토큰)은 Mistral 기준으로 대략 80뉴런 안쪽이다.
- 우리 쪽 상한: 성공 여부와 상관없이 모델을 부른 횟수를 UTC 날짜로 센다. 기본 40회. KV `BLOG`의 `iai:calls:YYYY-MM-DD`에 숫자만 남긴다. 글 키(`post:`, `idx`)는 쓰지 않는다.
- 한도를 넘기면 `429`와 `DAY_CAP`. 뉴런 한도·429류 오류는 `429`와 `QUOTA`. 바인딩이 없으면 `503` `AI_NOT_CONFIGURED`. 모델이 비거나 JSON이 아니면 `502` `MODEL`. 이때도 초안을 게시하지 않는다.

## 4. 쓰는 법

모두 검토용이다. 받은 파일을 저장소에 넣거나 화면에 올리기 전에 사람이 읽는다.

1. **다국어 번역.** 문구 JSON `[{ "id", "ko" }]`를 넣으면 `en`, `es`, `hi`, `id`, `ja`, `pt`, `zh-cn`, `zh-tw` 초안과 패치 형식 텍스트를 받는다. `i18n/edits.*.json`은 수정하지 않는다. **남은 한국어 검사**는 모델을 부르지 않고, `i18n/edits_src.json`과 `assets/pdf-tools.js`·`img-tools.js`를 비교한다. 이슈 #62처럼 PDF 합치기 안내(`쪽 칸에 "1-3, 5"처럼…`)가 번역 원문보다 길어져 8개 언어 `/xx/pdf-merge/`에 남는 경우를 목록으로 보여 준다.
2. **블로그 초안.** 키워드, 선택적인 월간 검색수(이미 있는 숫자만), 실제 도구 슬러그를 넣는다. 글 형식은 기존 블로그 편집 텍스트(제목, 설명, 요약, `##` 절, 도구, FAQ, 출처)다. 링크는 `BLOG_TOOLS`에 있는 `https://dogubox.kr/<slug>/`만 남긴다. 파일로 받고 KV 글 목록에는 넣지 않는다.
3. **Q&A.** 질문 번호가 있으면 D1에서 제목·본문만 `SELECT`한다. 번호 없이 제목·본문을 붙여 넣을 수도 있다. 분류와 스팸 여부, 답변 초안, 도구 링크를 보여 준다. `INSERT`/`UPDATE`/`DELETE`는 하지 않는다. 광고·도박으로 보이는 질문은 답변을 비운다.
4. **실시간·유튜브 요약.** 오늘 KV 스냅샷 `yt:snap:0:<KST날짜>` 또는 요청에 실은 순위로 한국어 요약과 태그를 만든다. 검색수는 스냅샷에 있는 값만 쓴다. 크론이 켜져 있을 때만 `iai:draft:yt:<날짜>`에 초안을 남긴다. 홈·랭킹 페이지 문구는 바꾸지 않는다.
5. **SEO 점검.** 빌드된 페이지에서 title 없음·60자 초과·중복, meta description 없음·160자 초과·중복, h1 없음, hreflang이 있어야 하는 경로(홈과 `i18n/lang_head.py`의 도구)에 hreflang 없음을 찾는다. 이어서 고칠 문장 초안을 최대 8개 제안한다.

화면의 받기 버튼은 응답의 파일 내용을 내려받는다. API에 `?download=1`(패치는 `?download=patch`)을 붙여도 된다.

## 5. 시험

```bash
node --test --test-concurrency=1 tests/internal-ai.mjs tests/internal-ai-ext.mjs tests/internal-workflows.mjs
```

AI 바인딩은 가짜다. 인증(토큰 없음 404·401), 하루 상한, 이스케이프, `noindex`, 사이트맵에서 `/admin` 제외, 점검 크론·알림이 기본으로 꺼져 있는지를 포함한다.

## 6. 추가 초안 (탭)

모두 `/admin/ai/`의 탭이고 `/api/admin/ai/*`다. 초안만 만들고 파일·공개 글·알림을 바꾸지 않는다. 장부와 `USERS`는 읽지 않는다.

1. **사이트 자동 점검.** `POST /api/admin/ai/health`. 기본 주소(홈, PDF 합치기, 장부, 견적, 서식, 키워드, 블로그·쇼핑·유튜브 랭킹, 사직서·재직·경력증명, 블로그, Q&A)를 `https://dogubox.kr` 또는 허용된 미리보기 주소에서만 읽는다. 다른 호스트는 무시한다. HTTP 상태, title, h1, main을 본다. 홈 `#yt-o`가 `hm-rsk` 스켈레톤만 있고 오늘 KV `yt:snap:0:<KST날짜>`가 비어 있으면 이슈 #62(홈 유튜브 TOP 5가 빈 칸)로 적는다. 스냅샷은 있는데 원본 HTML만 스켈레톤이면 지켜볼 항목이다. 이 점검은 브라우저를 실행하지 않으므로, 화면에서 빈 칸을 봤으면 요청에 `seenEmpty: true`를 보낸다. `/api/yt-rank`나 네이버·유튜브 API는 호출하지 않는다. 최신 보고서는 KV `iai:report:health`에만 둔다. `GET /api/admin/ai/health`로 다시 읽는다. 모델 바인딩이 없어도 점검 결과만 200으로 남기고 요약은 비운다. 다른 초안 API는 바인딩이 없으면 503이다.
2. **오류 로그 분석.** `POST /api/admin/ai/errors`. 붙여 넣은 텍스트나 JSON만 묶는다. 저장소에는 오류 로그 저장소가 없고, Analytics Engine `EV`는 익명 사용 횟수라 읽지 않는다. Cloudflare API용 비밀값은 쓰지 않는다. 원인 후보의 파일은 로그에 실제로 나온 `src/`, `assets/`, `tools/`, `build.py`만 남긴다.
3. **이용 통계 해석.** `POST /api/admin/ai/stats`. 방문 통계 화면과 같은 읽기(`read`) 또는 요청에 붙인 통계 JSON으로 주간 초안을 쓴다. 최근 7일 하루평균과 그 앞(30일−7일)을 비교해 오른 도구·내린 도구를 고르고, 방문 → 도구 조회 → 파일 선택 → 시작 → 성공 → 다운로드에서 숫자가 60% 밑으로 줄어든 지점을 적는다. 단위가 달라 전환율로 쓰지 않는다. 통계 토큰은 모델에 넘기지 않는다.
4. **키워드 기회.** `POST /api/admin/ai/keywords`. KV에 이미 있는 `br2:snap:<주제>:<날짜>`(it·life·money)와 `yt:snap:0:<날짜>`의 검색수만 읽고, 사이트맵 제목·도구 이름에 없는 말을 고른다. 월 검색수 100 미만은 빼 둔다. 네이버 검색광고·데이터랩은 새로 호출하지 않는다. 결과는 `iai:cache:kwgap:<KST날짜>`에 하루 캐시한다. 요청에 `keywords`를 넣으면 그 목록만 쓰고 캐시하지 않는다.
5. **새 도구 페이지 문구.** `POST /api/admin/ai/tool-copy`. 이름과 설명으로 `title`, `desc`, `lead`, `tools/<slug>.after.html`과 같은 `h2#howto` 단계와 `h2#faq` 질문 초안을 만든다. 파일로 저장하지 않는다.
6. **서식 문구 검수.** `POST /api/admin/ai/forms`. `assets/docsimple.js`와 사직서·재직·경력증명 등 `tools/*.after.html`에서 한국어 줄을 골라, 맞춤법·어색한 표현을 파일 이름과 줄 번호로 제안한다. 입력에 없는 줄은 버린다. 원본은 고치지 않는다.
7. **이미지 대체 텍스트.** `POST /api/admin/ai/alt`. 빌드된 페이지의 `img` 가운데 alt가 없거나 빈 것과, 공개 블로그 목록·글의 빈 alt를 찾는다. 글은 읽기만 한다. 요청에 이미지 data URL이 있으면 비전 모델로, 없으면 주변 제목으로 초안을 만든다. 외부 사진 주소는 받아서 다시 받지 않는다. 페이지에 넣지 않는다.

## 7. 알림 인터페이스

`iaiNotify(env, report)`가 점검 보고서의 출구다. `ADMIN_AI_NOTIFY`가 `1`이 아니면 `{ sent: false, reason: 'off' }`를 반환한다. `IAI_NOTIFIERS`는 여전히 비어 있다. `ADMIN_AI_NOTIFY_CHANNEL`이 `email`이고 8절의 주소·전송 수단이 있을 때만 메일을 보낸다. 그 외 채널은 `{ sent: false, reason: 'no-channel' }`이다. 문제를 찾지 못한 점검(지켜볼 항목만 있는 경우 포함)은 메일을 보내지 않는다. 보고서를 KV에 남기는 것과 사람에게 보내는 것은 별개다.

## 8. 자동화 (운영자 메일)

화면은 `/admin/ai/`의 **자동화** 탭이다. API는 `GET /api/admin/ai/workflows`, `POST /api/admin/ai/workflows/run`, `POST /api/admin/ai/workflows/test-email`, `POST /api/admin/ai/workflows/queue`다. 토큰이 없으면 404, 틀리면 401이다. 공개 글·Q&A 답변·번역 파일을 바꾸지 않는다. 승인해도 복사할 초안만 보여 주고 올리지 않는다. 장부와 `USERS`는 읽지 않는다.

전체 스위치와 워크플로별 스위치는 **기본 꺼짐**이다. 크론은 `ADMIN_WORKFLOWS`가 `1`일 때만 들어간다.

| 아이디 | 변수 | 하는 일 |
|---|---|---|
| `daily-health` | `ADMIN_WF_HEALTH` | 기존 사이트 점검. 실패·누락이 있으면 원인 요약을 메일로 보낸다. 지켜볼 항목만 있으면 보내지 않는다. |
| `new-qna` | `ADMIN_WF_QNA` | D1 `QNA`의 질문 표 `q`에서 새 글을 찾는다. 제목·본문·분류만 읽고 비밀번호·접속값은 읽지 않는다. 분류와 답변 초안을 메일로 보낸다. |
| `error-spike` | `ADMIN_WF_ERRORS` | 같은 오류가 기준(기본 5건, `ADMIN_WF_ERROR_THRESHOLD`는 2~100) 이상이면 고칠 요약을 보낸다. |
| `weekly-report` | `ADMIN_WF_WEEKLY` | 월요일 오전(KST)에 이용 통계와 키워드 격차를 보낸다. |
| `new-blog-post` | `ADMIN_WF_BLOG` | 새 블로그 글의 8개 언어 번역, 이미지 대체 텍스트, SEO 초안을 만들고 준비되었다고 알린다. |

처음 실행은 지금 있는 질문 번호와 글 목록만 기록하고 메일을 보내지 않는다. 그 다음부터 새 항목만 다룬다. 같은 알림은 냉각 시간 동안 다시 보내지 않는다. 지금 실행은 요일 조건을 건너뛰지만, 직전 1분 안에 같은 알림을 다시 보내지는 않는다. 모델 호출은 기존 하루 상한을 같이 쓴다.

### 운영자가 메일을 켜는 순서

1. Cloudflare에서 dogubox.kr **Email Routing**을 켠다. 받는 주소를 목적지 주소로 검증한다. 그 주소만 받을 수 있다.
2. `wrangler.toml`의 `[[send_email]]` / `name = "EMAIL"` 주석을 푼 뒤 배포한다. Email Routing이 아직이면 주석을 그대로 둔다. 빌드가 그 바인딩 없이 깨지지 않게 주석으로 두었다.
3. 대시보드 변수 `ADMIN_NOTIFY_EMAIL`(검증된 받는 주소), `ADMIN_NOTIFY_FROM`(dogubox.kr에서 보내는 주소)을 넣는다. 저장소·채팅·커밋에 적지 않는다.
4. `send_email` 바인딩이 없으면 비밀값 `RESEND_API_KEY`가 있을 때만 Resend로 보낸다. 바인딩이 있으면 Resend는 쓰지 않는다.
5. 대시보드 변수 `ADMIN_WORKFLOWS` = `1`과, 쓸 워크플로만 `ADMIN_WF_HEALTH`, `ADMIN_WF_QNA`, `ADMIN_WF_ERRORS`, `ADMIN_WF_WEEKLY`, `ADMIN_WF_BLOG` = `1`을 넣는다.
6. `/admin/ai/` 자동화 탭에서 **시험 메일 보내기**로 도착을 확인한다. 메일의 링크는 `https://dogubox.kr/admin/ai/` 뿐이고 `ADMIN_TOKEN`은 넣지 않는다.
7. 점검 훅만 메일을 받게 하려면 `ADMIN_AI_NOTIFY` = `1`, `ADMIN_AI_NOTIFY_CHANNEL` = `email`도 둔다. 자동화 스위치와 별개다.

상태 저장은 `WORKFLOWS` KV가 있으면 그 바인딩, 없으면 `BLOG`의 `iai:wf:` 키다. 둘 다 없으면 그 실행 안의 메모리만 쓰고 격리 환경이 끝나면 사라진다. `wrangler.toml`의 `WORKFLOWS` 바인딩은 주석이다. 호출 횟수 키 `iai:calls:`는 그대로 `BLOG`에 둔다.

### 크론 (KST와 UTC)

기존 크론 `15 22,1,4,8 * * *`만 쓴다. 새 크론은 넣지 않았다.

| UTC | KST | 월요일 주간 보고 |
|---|---|---|
| 22:15 | 다음날 07:15 | 월요일 07:15 KST = 일요일 22:15 UTC. 보낸다. |
| 01:15 | 10:15 | 월요일 10:15 KST. 같은 주면 냉각으로 한 번만 보낸다. |
| 04:15 | 13:15 | 보내지 않는다. |
| 08:15 | 17:15 | 보내지 않는다. |

월요일 오전은 KST 요일=월요일이고 KST 시각이 12시 미만일 때다. 지금 실행은 이 시각이 아니어도 주간 보고를 만들 수 있다.

### 데이터 한계

- 새 질문: Worker에 `QNA` 바인딩이 있을 때만 질문 표에서 찾는다. 바인딩이 없으면 메일을 보내지 않고 그 이유를 자동화 탭에 남긴다.
- 오류: 오류 전용 저장소는 없다. Analytics Engine `EV`와 Cloudflare API는 읽지 않는다. 크론은 블로그 운영 로그(KV `log`)의 오류 문구만 본다. 탭의 입력칸이나 지금 실행의 `logs`는 그 글만 분석한다.
- 새 글: KV `idx`와 `post:<id>`를 읽기만 한다. 글을 고치거나 공개하지 않는다. 대체 텍스트는 주변 제목으로 쓰고, 사진 주소를 다시 받지 않는다.
- 키워드: 이미 있는 `br2:snap`·`yt:snap`만 읽는다. 네이버 API를 새로 부르지 않는다.
