# #303 학점 평균 계산기 구현 전 질문

- 요청: 도구박스에 학점 평균 계산기(tools/gpa-calculator.html)를 추가하고 tools.json에 등록해 python3 build.py로 페이지가 생성되게 하려 합니다.
- 막힌 점: [현재 파일]의 tools.json이 길이 제한으로 일부 생략되어 있습니다. tools.json 전체 내용(특히 tools 배열 전체)을 확인하지 못해, 전체 내용으로 수정하는 파일 변경을 만들 수 없습니다.
- 요청 사항: tools.json 전체 내용을 제공하거나, tools 배열 전체를 붙여 주세요. 그러면 tools/gpa-calculator.html 추가와 tools.json 항목 추가, 관련 계산기 링크 연결, 시험 방법을 담은 PR을 만들겠습니다.
- 시험: 안 함.
- 위험: tools.json을 일부만 수정하면 기존 도구 항목이 누락되어 build.py 실패 또는 운영 화면에서 기존 도구가 사라질 수 있습니다.
