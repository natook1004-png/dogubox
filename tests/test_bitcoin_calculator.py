import json
from pathlib import Path

def test_bitcoin_calculator_tools_json():
    tools_path = Path(__file__).parent.parent / 'tools.json'
    data = json.loads(tools_path.read_text(encoding='utf-8'))
    slugs = [tool['slug'] for tool in data['tools']]
    assert 'bitcoin-calculator' in slugs

def test_bitcoin_calculator_file_exists():
    html_path = Path(__file__).parent.parent / 'tools' / 'bitcoin-calculator.html'
    assert html_path.exists()
    content = html_path.read_text(encoding='utf-8')
    assert 'cx-btc' in content
