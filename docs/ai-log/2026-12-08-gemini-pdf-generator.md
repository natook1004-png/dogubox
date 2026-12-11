# [질문/검토] 자동화된 PDF 문서 생성기 기능 구현 검토

## 1. 개요
이슈 #294에서 요청한 "자동화된 PDF 문서 생성기(템플릿 선택 및 PDF 생성)" 기능 검토 결과입니다.

## 2. 현황 및 기존 기능과의 중복
현재 도구박스(dogubox.kr)에는 이미 각 용도별로 최적화된 PDF 문서 생성기 도구 12종 이상이 구현되어 운영 중입니다:
- 견적서 양식 자동 작성 (`/quotation/`)
- 거래명세서 양식 자동 작성 (`/transaction-statement/`)
- 발주서 양식 자동 작성 (`/purchase-order/`)
- 사직서 양식 무료 작성 (`/resignation-letter/`)
- 휴가신청서 양식 무료 작성 (`/leave-request/`)
- 경위서 양식 무료 작성 (`/incident-report/`)
- 재직증명서 양식 무료 발급 (`/employment-certificate/`)
- 경력증명서 양식 무료 발급 (`/career-certificate/`)
- 차용증 양식 무료 작성 (`/loan-agreement/`)
- 위임장 양식 무료 작성 (`/power-of-attorney/`)
- 시말서 양식 무료 작성 (`/written-apology/`)
- 내용증명 양식 무료 작성 (`/certified-letter/`)

## 3. 검토 결과 및 제안
구현 안 함: 기존 서식 생성 도구들과 기능이 중복됩니다. MagicCV.ai와 같은 이력서/자기소개서 작성 도구가 필요한 것이라면 `/resume/` (무료 이력서 작성기) 등 명확한 신규 서식 도구로 지정하여 요청하시는 것을 권장합니다.
