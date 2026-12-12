import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

def test_pokemon_sleep_tool_registered():
    cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
    slugs = [t['slug'] for t in cfg['tools']]
    assert 'pokemon-sleep-score' in slugs

def test_pokemon_sleep_html_exists():
    html_path = ROOT / 'tools' / 'pokemon-sleep-score.html'
    assert html_path.exists()
    content = html_path.read_text(encoding='utf-8')
    assert 'id="cx-pks"' in content
    assert 'pks-h' in content
