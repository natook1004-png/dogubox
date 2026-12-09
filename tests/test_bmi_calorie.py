import unittest
from pathlib import Path


def calculate_bmi(weight_kg, height_cm):
    height_m = height_cm / 100.0
    return round(weight_kg / (height_m * height_m), 1)


def calculate_bmr(gender, weight_kg, height_cm, age):
    bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age)
    if gender == 'male':
        bmr += 5
    else:
        bmr -= 161
    return round(bmr)


def calculate_tdee(bmr, activity_factor):
    return round(bmr * activity_factor)


class TestBmiCalorie(unittest.TestCase):
    def test_bmi_calculation(self):
        # 175cm, 70kg -> 70 / (1.75^2) = 22.857 -> 22.9
        self.assertEqual(calculate_bmi(70, 175), 22.9)
        # 160cm, 50kg -> 50 / (1.6^2) = 19.531 -> 19.5
        self.assertEqual(calculate_bmi(50, 160), 19.5)

    def test_bmr_calculation(self):
        # 남성 70kg, 175cm, 30세
        # 10*70 + 6.25*175 - 5*30 + 5 = 700 + 1093.75 - 150 + 5 = 1648.75 -> 1649
        self.assertEqual(calculate_bmr('male', 70, 175, 30), 1649)

        # 여성 55kg, 165cm, 28세
        # 10*55 + 6.25*165 - 5*28 - 161 = 550 + 1031.25 - 140 - 161 = 1280.25 -> 1280
        self.assertEqual(calculate_bmr('female', 55, 165, 28), 1280)

    def test_tdee_calculation(self):
        bmr = 1649
        # 보통 활동 (1.55)
        tdee = calculate_tdee(bmr, 1.55)
        self.assertEqual(tdee, round(1649 * 1.55))

    def test_html_file_exists_and_contains_core_elements(self):
        html_path = Path("tools/bmi-calorie.html")
        self.assertTrue(html_path.exists(), "tools/bmi-calorie.html 파일이 존재해야 합니다.")

        content = html_path.read_text(encoding="utf-8")
        self.assertIn("BMI 및 칼로리 계산기", content)
        self.assertIn("id=\"bmiVal\"", content)
        self.assertIn("id=\"bmrVal\"", content)
        self.assertIn("id=\"tdeeVal\"", content)
        self.assertIn("id=\"calorieChart\"", content)


if __name__ == "__main__":
    unittest.main()
