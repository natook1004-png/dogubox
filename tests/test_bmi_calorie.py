import pytest

def calculate_bmi(height_cm, weight_kg):
    height_m = height_cm / 100.0
    return weight_kg / (height_m * height_m)

def calculate_bmr(height_cm, weight_kg, age, is_male):
    # Mifflin-St Jeor Formula
    return 10 * weight_kg + 6.25 * height_cm - 5 * age + (5 if is_male else -161)

def test_bmi_calculation():
    # 175cm, 70kg -> BMI 22.857... (22.9)
    bmi = calculate_bmi(175, 70)
    assert round(bmi, 1) == 22.9

def test_bmr_calculation():
    # Male 175cm, 70kg, 30yo -> 10*70 + 6.25*175 - 5*30 + 5 = 1648.75
    bmr_male = calculate_bmr(175, 70, 30, True)
    assert round(bmr_male) == 1649

    # Female 160cm, 50kg, 25yo -> 10*50 + 6.25*160 - 5*25 - 161 = 1214
    bmr_female = calculate_bmr(160, 50, 25, False)
    assert round(bmr_female) == 1214
