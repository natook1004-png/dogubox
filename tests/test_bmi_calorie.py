# python3 tests/test_bmi_calorie.py — 도구 페이지의 실제 계산식이 미플린-세인트 지어 식과 같은지 확인
import json
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
html = open(os.path.join(ROOT, "tools", "bmi-calorie.html"), encoding="utf-8").read()
assert "<html" not in html and "<body" not in html, "조각 형식이어야 함"
assert "10*w + 6.25*h - 5*a + (isMale?5:-161)" in html, "BMR 식이 바뀜"
assert "bmi<18.5" in html and "bmi<23" in html and "bmi<25" in html, "BMI 구간(대한비만학회)이 바뀜"
assert "진단" in html, "의료 진단 아님 안내 필요"
for v in ("1.2", "1.375", "1.55", "1.725", "1.9"):
    assert f'value="{v}"' in html, f"활동 계수 {v} 없음"


def bmr(h, w, a, male):
    return 10 * w + 6.25 * h - 5 * a + (5 if male else -161)


assert round(70 / 1.75 ** 2, 1) == 22.9
assert round(bmr(175, 70, 30, True)) == 1649
assert round(bmr(160, 50, 25, False)) == 1214
assert round(bmr(175, 70, 30, True) * 1.375) == 2267

tools = json.load(open(os.path.join(ROOT, "tools.json"), encoding="utf-8"))["tools"]
assert sum(t["slug"] == "bmi-calorie" for t in tools) == 1
print("test_bmi_calorie OK")
