import json
from pathlib import Path

def test_receivables_dashboard_files_exist():
    root = Path(__file__).parent.parent
    json_path = root / 'tools' / 'receivables-dashboard.json'
    html_path = root / 'tools' / 'receivables-dashboard.html'
    
    assert json_path.exists(), 'tools/receivables-dashboard.json file should exist'
    assert html_path.exists(), 'tools/receivables-dashboard.html file should exist'
    
    data = json.loads(json_path.read_text(encoding='utf-8'))
    assert data['slug'] == 'receivables-dashboard'
    assert 'title' in data
    assert 'category' in data
