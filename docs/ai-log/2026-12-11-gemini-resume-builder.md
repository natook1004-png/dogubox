# 작업 기록: 무료 이력서·자기소개서 작성 도구 구현

- **요청**: 이슈 #316 무료 이력서·커버레터 빌더 구현
- **바꾼 것**:
  - `tools.json`: `resume-builder` 항목 등록
  - `tools/resume-builder.html`: 이력서/커버레터 실시간 편집 UI 및 A4 PDF 인쇄 기능 구현
  - `tests/test_resume_builder.py`: 설정 등록 및 HTML 존재 테스트 검증
- **시험**: `python3 build.py` 빌드 통과, `pytest tests/test_resume_builder.py` 성공
- **남은 일·위험**: 없음
