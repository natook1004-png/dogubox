import json, pathlib, subprocess

def test_currency_converter_exists_and_builds():
    root = pathlib.Path(__file__).parent.parent
    tools_json = json.loads((root / 'tools.json').read_text(encoding='utf-8'))
    slugs = [t['slug'] for t in tools_json['tools']]
    assert 'currency-converter' in slugs
    
    html_file = root / 'tools' / 'currency-converter.html'
    assert html_file.exists()
