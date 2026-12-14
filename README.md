# 도구박스 (dogubox.kr)

무료 PDF·이미지·도장 도구와 블로그·쇼핑·유튜브 키워드 분석·랭킹을 제공하는 Cloudflare Worker.

## 배포 방식 (GitHub 자동 배포)
1. 소스 수정 → `python3 build.py` → `deploy/worker.js` 생성 (직접 수정 금지)
2. 작업 브랜치에 커밋 → main 으로 병합 요청(PR)
3. 운영자가 PR 을 **병합**하면 Cloudflare Workers Builds 가 `npx wrangler deploy --no-bundle` 로 자동 배포
4. 배포 후 대시보드에서 올라간 코드의 SHA-256 앞 8자리가 PR 에 적힌 값과 같은지 확인

## 지켜야 할 것
- 이 저장소는 공개(2026-12-14)입니다. 코드·이슈·PR 댓글·Actions 로그를 누구나 봅니다. 비밀값·개인정보·로그 원문을 이슈나 댓글에 붙이지 않는다
- 셀프 호스티드 러너는 쓰지 않는다(공개 저장소는 GitHub 표준 러너만)
- API 키·비밀번호 등 비밀값은 저장소에 넣지 않는다 (Cloudflare 대시보드의 Secret 으로만 관리, 배포해도 유지됨)
- 바인딩·크론·도메인은 `wrangler.toml` 이 기준. 대시보드에서 바꾸면 다음 배포 때 덮어써지므로 여기도 같이 고친다
- 무료 요금제 한도: 압축 후 3MB (현재 약 2.6MB)

- 2026-10-19: Cloudflare Workers Builds 연결 (main → 자동 배포)
