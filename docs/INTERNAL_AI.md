# 내부 AI (운영자 전용)

도구박스 운영자만 쓰는 초안 도구다. 방문자 화면이 아니고, 장부·구글 시트·회원(`USERS`) 데이터는 읽지도 쓰지도 않는다. 번역·블로그·Q&A·실시간 요약·SEO 제안은 **초안**만 만든다. 파일을 고치거나, 글을 올리거나, 질문을 지우거나, 공개 페이지를 바꾸지 않는다.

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
4. 호출 상한을 바꾸려면 변수 `ADMIN_AI_DAY_CAP`(1~200, 기본 40)을 대시보드에만 둔다.

`/admin/ai/`를 열고 토큰을 입력한 뒤 **이 탭에만 기억**을 누른다. 값은 그 탭의 `sessionStorage`(`dgb-admin-ai-token`)에만 있고 서버로 다시 저장하지 않는다. 요청은 `Authorization: Bearer`로만 나간다.

## 2. 모델

모델 아이디는 `src/admin/internal-ai.mjs`의 `IAI_MODELS`만 쓴다. 2026-10-20 Workers AI 요금 문서와 2026-11-10 모델 문서를 기준으로 골랐다. `llama-3.2-3b-instruct`는 2026-11-20 폐기 예정이라 쓰지 않는다.

| 용도 | 상수 | 모델 | 문서에 적힌 단가 |
|---|---|---|---|
| 번역, 요약, SEO 문장, 분류에 가까운 짧은 JSON | `IAI_MODELS.fast` | `@cf/ibm-granite/granite-4.0-h-micro` | 입력 100만 토큰당 $0.017, 출력 $0.112 |
| 블로그 글, Q&A 답변 초안. 실패하면 위 모델로 한 번 더 | `IAI_MODELS.draft` | `@cf/mistralai/mistral-small-3.1-24b-instruct` | 입력 100만 토큰당 $0.351, 출력 $0.555 |

바인딩 호출은 `env.AI.run(model, { messages, max_tokens, temperature })`다.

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
node --test --test-concurrency=1 tests/internal-ai.mjs
```

AI 바인딩은 가짜다. 인증(토큰 없음 404·401), 하루 상한, 이스케이프, `noindex`, 사이트맵에서 `/admin` 제외를 포함한다.
