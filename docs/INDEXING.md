# 검색 등록과 AI 검색 노출

도구박스(https://dogubox.kr)가 검색에 들어가고, ChatGPT 검색·Perplexity·Gemini·Claude·네이버 AI 브리핑이 이 사이트를 인용할 수 있게 하는 설정이다. 배포는 main에 합쳐진 뒤에만 된다. 이 문서는 운영자가 한 번만 하면 되는 일을 적는다.

정식 주소는 `https://dogubox.kr` 이다. `www.dogubox.kr` 은 이 주소로 넘어간다. IndexNow와 사이트맵은 넘어간 뒤의 주소를 쓴다.

## 이미 있던 것

- 페이지를 만들 때 언어 링크(hreflang)를 넣었다. 실제 번역은 한국어와 8개 언어(영어·일본어·중국어 간체·번체·스페인어·포르투갈어·인도네시아어·힌디어)이고, 번역이 있는 화면은 홈과 PDF·이미지 도구다.
- 네이버 사이트 소유 확인 파일, 다음 웹마스터 확인 줄이 있다.
- 블로그 글을 공개하면 검색엔진에 알리려는 코드가 있었다. 알림 키가 저장소 안에 적혀 있었고, 네이버·Bing·공용 주소로 각각 보냈다.
- 사이트맵은 있었으나 번역 페이지가 빠져 있었고, 수정일은 페이지마다 같지 않았다.
- 도구 화면에는 보이는 질문·답과 구조화 데이터(WebApplication, 빵부스러기, 질문이 있는 곳의 FAQ)가 이미 있었다.

## 이번에 넣은 것

- IndexNow 키는 대시보드 변수 `INDEXNOW_KEY` 가 있으면 그것을 쓴다. 없으면 이미 공개된 키 파일 값으로 계속 보낸다. 둘 다 없을 때만 끈다. 관리 화면에 어느 쪽을 쓰는지 보인다.
- 네이버 직접 주소(`searchadvisor.naver.com/indexnow`)로 보내고, Bing·공용 주소는 한 번에 50개만 보낸다. 운영에서는 네이버 직접 주소만 200이었다.
- 보낸 기록은 예전 KV 이름 `idxn_site` 를 그대로 쓴다. 이미 보낸 주소는 다시 보내지 않는다.
- 사이트맵에는 한국어 공개 페이지만 넣는다. 번역 페이지는 2026-10-30 결정대로 빼되, 한국어 항목에 hreflang 대체 링크는 붙인다. 수정일은 그 파일을 마지막으로 고친 날(또는 내용이 바뀐 날)이다. 블로그는 글의 고친 날이다.
- `/llms.txt`, `/llms-full.txt`, AI 크롤러를 허용하는 robots.txt, 키워드 화면의 짧은 질문·답.

구글에는 주소를 하나씩 넣어 달라는 공개 API가 없다(예전에 있던 핑은 종료됐다). 채용·실시간 영상용 Indexing API는 쓰지 않는다. 사이트맵을 한 번 등록하면 그 다음 수집은 검색엔진이 한다.

## 1. IndexNow 키 (한 번)

32자리 16진수 키를 만든다.

```
python3 -c "import secrets; print(secrets.token_hex(16))"
```

Cloudflare에만 넣는다. 둘 중 하나면 된다.

```
npx wrangler secret put INDEXNOW_KEY
```

또는 대시보드의 Worker 변수(Secret)에 이름 `INDEXNOW_KEY` 로 넣는다. 채팅·커밋·이 문서에 새 비밀값을 붙이지 않는다.

변수를 넣기 전에도 사이트는 예전 공개 키 파일로 IndexNow를 보낸다. 변수를 넣으면 그 키가 우선이고, 키 파일 주소도 그 키로 바뀐다. 관리 화면 `/admin/blog/` 에 `키 출처: 대시보드 INDEXNOW_KEY` 또는 `기본 공개 키` 가 보인다. 미리보기 주소(workers.dev)는 검색에 안 나가도록 noindex가 붙어 있다.

## 2. 사이트맵 등록 (한 번)

등록할 주소는 `https://dogubox.kr/sitemap.xml` 하나다. 페이지가 4만 5천 개를 넘기 전에는 목록을 나누지 않는다. 지금 공개 페이지는 그 한도보다 훨씬 적다.

1. [Google Search Console](https://search.google.com/search-console) 에서 속성 `dogubox.kr`(또는 도메인 속성)을 연다. 사이트맵에 `https://dogubox.kr/sitemap.xml` 을 넣는다. 이후 수정일이 바뀐 페이지는 구글이 다시 가져간다.
2. [네이버 서치어드바이저](https://searchadvisor.naver.com) 에서도 같은 사이트맵을 제출한다. 요청 메뉴에서 주소마다 수집을 누를 필요는 없다.

robots.txt 는 이 사이트맵 주소를 이미 가리킨다.

## 3. 그 다음부터 자동으로 되는 일

- 블로그 글이 공개되거나, 공개된 글을 고치면 그 글 주소와 `/blog/` 를 네이버·Bing·공용 주소로 보낸다. 블로그 글의 번역 페이지는 없다.
- 이미 있는 일정(한국시간 07:15, 10:15, 13:15, 17:15)이 `idxn_site` 에 엔진별로 적어 둔 주소와 수정일을 비교해, 그 엔진에 아직 없거나 수정일이 바뀐 주소만 보낸다. 네이버는 한 번에 최대 1만 개, Bing과 공용 주소는 50개다. 이미 기록된 주소는 첫 실행에서 다시 보내지 않는다.
- 같은 주소는 한 번만 넣고, 물음표가 붙은 주소·`/admin`·`/api`·체험용 `demo` 경로는 뺀다. 200·202면 보낸 것으로 기록한다. 429면 다음 일정에 다시 시도한다. 그 외 4xx는 기록만 하고 보낸 것으로 치지 않는다.
- 배포 직후 사람이 한 번 더 보내려면, 키를 환경 변수로만 주고 실행한다.

```
INDEXNOW_KEY=키 node scripts/indexnow-submit.mjs
```

연습만 할 때는 `--dry-run` 을 붙인다. 키가 없으면 아무것도 보내지 않고 끝난다. 어떤 주소를 보냈는지는 `scripts/.indexnow-state.json` 에 남고, 이 파일은 저장소에 올리지 않는다. 키는 이 파일에 들어가지 않는다.

운영자 화면 `/admin/blog/` 에 마지막 시각, 보낸 개수, 응답이 보인다. 그 세 줄은 읽기 전용이다. 같은 화면의 보내기 단추는 예전부터 있던 수동 실행이다.

## 4. 사이트맵에 들어가는 것

들어간다: 한국어 공개 도구, 안내 페이지, 공개 블로그 글, 답변이 있는 Q&A. 번역 페이지(en·ja·zh-cn·zh-tw·es·pt·id·hi)는 사이트에 두되 사이트맵에는 넣지 않는다. 한국어 주소의 hreflang 링크는 번역 주소를 가리킨다.

빠진다: `/admin`, `/api`, `/auth`, 블로그 초안·검토 목록, noindex 페이지, `?demo=1` 같은 물음표 주소.

수정일: 그 화면의 원본 파일을 마지막으로 고친 날. 배포할 때마다 모든 페이지를 오늘로 바꾸지 않는다. 얕은 복제 빌드에서는 git 날짜를 믿을 수 없어 수정일을 비우고, 전역 템플릿 변경으로 대부분 페이지 해시가 바뀌어도 수정일을 오늘로 올리지 않는다. 사용법·FAQ 없는 ERP 위성 페이지는 채워지기 전까지 사이트맵에서 빼고, 중복 블로그 옛 글은 삭제하지 않고 대표 글로 canonical을 건다. 블로그는 글의 고친 날이다.

번역이 있는 주소에는 같은 hreflang 짝을 사이트맵에도 넣는다.

## 5. AI 검색 (GEO)

ChatGPT 검색은 Bing 색인을 많이 쓴다. Perplexity·Claude·Gemini도 페이지를 직접 읽거나 Bing·구글 결과를 본다. 네이버 AI 브리핑은 네이버 수집에 기대므로 위 사이트맵 등록이 먼저다.

### robots.txt

다음 봇은 공개 페이지를 허용하고, `/admin` `/api` `/auth` 와 블로그 초안은 막는다.

OAI-SearchBot, GPTBot, ChatGPT-User, PerplexityBot, Perplexity-User, ClaudeBot, Claude-SearchBot, Google-Extended, Applebot-Extended, Bingbot, Yeti, NaverBot, Daumoa.

Worker 코드는 User-Agent를 보고 막거나 문제를 내지 않는다. 이 점은 저장소를 읽어 확인했다.

**Cloudflare 대시보드 설정은 저장소만으로 확인할 수 없다.** 운영자가 직접 봐야 한다. 봇 항목의 “Block AI bots”, AI Crawl Control, 관리형 robots.txt가 켜져 있으면 이 파일보다 먼저 막힐 수 있다. 도구박스를 AI 검색에 노출하려면 그 차단을 끈다. Bot Fight Mode가 위 봇에 문제를 내면 공개 페이지에서는 예외로 둔다.

### llms.txt

`/llms.txt` 와 `/llms-full.txt` 는 빌드할 때 도구 목록에서 다시 만든다. 한국어·영어 소개, 도구 이름과 한 줄 설명, 정식 주소, 8개 언어 주소를 담는다.

파일 처리 문구는 코드와 맞춘다.

- PDF·이미지·도장·글자 수·서식 파일은 브라우저에서 처리하고 도구박스 서버로 올리지 않는다.
- 키워드 화면은 파일을 받지 않는다. 입력한 키워드만 네이버 API 또는 YouTube Data API 조회에 쓴다.
- 장부를 저장하면 사용자 본인 구글 드라이브에 들어간다. 체험은 그 브라우저에만 남는다. 도구박스 서버에 장부 내용을 저장하지 않는다.

### 구조화 데이터와 질문·답

도구 화면은 WebApplication(웹에서 무료, 가격 0원 KRW)과 빵부스러기를 낸다. 홈은 WebSite와 Organization을 낸다. FAQ 표시는 화면에 보이는 질문만 넣는다. 숨은 질문은 넣지 않는다.

도구 본문(`tools/*.after.html`)에는 질문·답이 이미 있어서 같은 내용을 다시 붙이지 않았다. 질문·답이 없던 키워드 화면(블로그·쇼핑·유튜브·선택 비교)에만 짧은 질문 3개를 붙였다. 이 화면의 번역 페이지는 없으므로 한국어만 둔다. PDF·이미지 도구의 8개 언어 페이지에는 원래 번역된 질문·답이 있어 그대로 둔다.

### 결과 확인

- [Bing 웹마스터 도구](https://www.bing.com/webmasters): 사이트맵과 IndexNow 수신, URL 검사를 본다. ChatGPT 검색은 여기를 많이 탄다.
- [네이버 서치어드바이저](https://searchadvisor.naver.com): 사이트맵 상태와 수집 현황을 본다.
- Google Search Console: 사이트맵 상태와 페이지 색인을 본다. 주소를 하나씩 요청하지 않아도 된다.
- `https://dogubox.kr/robots.txt`, `https://dogubox.kr/llms.txt`, `https://dogubox.kr/sitemap.xml` 이 열리는지 본다.
