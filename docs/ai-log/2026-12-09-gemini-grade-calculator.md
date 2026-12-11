# 작업 일지 (2026-12-09) — 학점 평균 계산기 구현

## 요청
- 이슈 #303: 학점 평균 계산기 도구 구현 (4.5만점/4.0만점 기준, 동적 과목 행 추가/삭제, 가중평균 GPA 및 총 취득 학점 계산).

## 바꾼 것
- `tools/grade-calculator.html`: 학점 평균 계산기 HTML 조각 및 스크립트 신규 구현
- `tools.json`: `grade-calculator` 도구 항목 추가
- `tools/loan-interest.html`: 하단 연관 계산기 링크에 `/grade-calculator/` 추가
- `tests/test_grade_calculator.py`: 학점 평균 계산기 도구 등록 및 파일 구성 검증 테스트 추가
- `docs/learning/rules.jsonl`: 학습 규칙 기록 추가

## 시험
- `python3 build.py` 실행 및 빌드 오류 없음 확인
- `pytest tests/test_grade_calculator.py` 실행 통과

## 남은 일·위험
- 없음 (서버 연동이 없는 순수 브라우저 단독 계산기)
