# 작업 기록: BMI 및 칼로리 계산기 도구 구현 (2026-12-09)

### 1. 요청
- 이슈 #242: 사용자가 키, 몸무게, 성별, 나이 등을 입력하여 BMI 및 칼로리 소모/섭취를 계산하고 시각화할 수 있는 계산기 도구 구현.
- 조사 출처: Show HN: ToolDexo – 29 free online tools (calculator, converter, generator) https://news.ycombinator.com/item?id=46148540
- 사용자 이점: 브라우저 로컬에서 개인정보 유출 없이 빠르게 건강 지표(BMI, BMR, TDEE, 에너지 밸런스)를 확인하고 그래프로 비교할 수 있음.

### 2. 바꾼 것
- `tools/bmi-calorie.html`: 신체 정보 기반 BMI, 기초대사량(BMR), 유지칼로리(TDEE) 계산 기능 및 식사 섭취/운동 소모 칼로리 비교 SVG 차트 시각화 도구 구현.
- `tests/test_bmi_calorie.py`: BMI 공식, BMR 공식, TDEE 공식 정확도 검증 및 생성된 HTML 페이지 내 필수 DOM 요소 검사 단위 테스트 작성.

### 3. 시험
- 단위 테스트: `python3 -m unittest tests/test_bmi_calorie.py` 실행 완료 (모든 테스트 통과).

### 4. 남은 일·위험
- 순수 프론트엔드 Vanilla JS와 SVG로 구현되어 서버 부하 및 개인정보 전송 위험 없음.
