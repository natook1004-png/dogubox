import json, pathlib

def test_cost_calculator_metadata():
    data = json.loads((pathlib.Path(__file__).parent.parent / 'tools' / 'cost-calculator.json').read_text(encoding='utf-8'))
    assert data['slug'] == 'cost-calculator'
    assert '원가' in data['desc']
    assert data['category'] == '계산기'