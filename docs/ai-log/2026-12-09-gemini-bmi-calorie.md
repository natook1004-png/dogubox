# 2026-12-09 Gemini BMI 및 칼로리 계산기 구현

## 1. 요청
- 이슈 #242: BMI 및 칼로리 계산기 신규 도구 추가
- 키, 몸무게, 성별, 나이, 활동량을 바탕으로 BMI와 하루 권장 칼로리(TDEE) 계산
- 의료 진단이 아닌 참고용 도구라는 안내 포함

## 2. 바꾼 것
- `tools/bmi-calorie.html`: BMI, 기초대사량(BMR), 일일 권장 칼로리 계산 조각 추가
- `tools.json`: `bmi-calorie` slug 메타데이터 추가
- `tests/test_bmi_calorie.py`: BMI 및 Mifflin-St Jeor BMR 계산식 유닛 테스트 추가

## 3. 시험
- `python3 build.py` 성공
- `pytest tests/test_bmi_calorie.py` 검증 통과

## 4. 남은 일 및 위험
- 위험: 없음 (서버 데이터 송수신 없이 브라우저 내에서만 독립 동작)
