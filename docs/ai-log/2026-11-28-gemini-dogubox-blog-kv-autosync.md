# [도구박스] docs/blog-drafts Merge 시 BLOG KV 자동 발행 연동 및 #193 등록 지시
- 일시: 2026-11-28 (KST)
- 작성: Gemini / 요청: 소유자

## 1. 현황 및 원인
src/blog/blog.js 및 build.py 확인 결과, /blog/ 페이지는 정적 파일이 아니라 Worker KV(BLOG)의 idx 및 post:<id> 키를 읽어 렌더링됩니다. 현재는 /admin/blog/editor-save(관리자 로그인 세션 전용)만 있어 docs/blog-drafts/에 PR이 Merge되어도 자동으로 블로그에 올라가지 않습니다.

## 2. 조치 요청 사항
1. #193 근로계약서 글 즉시 KV 반영
   - docs/blog-drafts/2026-11-27-labor-contract-2027-guide.html 내용을 BLOG KV(idx, post:<id>)에 등록하여 dogubox.kr/blog/에 공개하고 HTTP 200 확인
2. docs/blog-drafts/*.html 자동 반영 엔드포인트 및 워크플로 연결
   - dogubox Worker에 서버 간 인증(환경 설정 비밀값 헤더 검증) 기반의 내부 등록 경로(예: POST /api/blog/ingest)를 추가해 BLOG KV(idx, post:<id>)에 안전하게 저장(중복 slug 방지 포함)
   - main 브랜치의 docs/blog-drafts/*.html 변경 Merge 시 해당 등록 경로를 자동 호출해 이후 블로그 초안 PR도 수동 작업 없이 자동 게시되도록 연결

## 3. 시험 및 완료 기준
- 인증 없는 요청 401/403 차단 및 중복 등록 방지 단위 테스트 통과
- #193 근로계약서 글 dogubox.kr/blog/ 실제 노출 및 HTTP 200 확인