import os

def test_mortgage_calculator_html_exists():
    path = os.path.join(os.path.dirname(__file__), '..', 'tools', 'mortgage-calculator.html')
    assert os.path.exists(path), "mortgage-calculator.html 파일이 존재해야 합니다."

def test_mortgage_calculator_content():
    path = os.path.join(os.path.dirname(__file__), '..', 'tools', 'mortgage-calculator.html')
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    assert "주택담보대출 계산기" in content
    assert "esc(" in content
    assert "calculateLoan" in content
