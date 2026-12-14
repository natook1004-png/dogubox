import json, pathlib, subprocess, sys

def test_build_contains_ai_solution():
    # Run build script
    result = subprocess.run([sys.executable, 'build.py'], cwd=pathlib.Path(__file__).parent.parent, capture_output=True, text=True)
    assert result.returncode == 0, f'build.py failed: {result.stderr}'
    # Load generated tools list from build runtime (tools are loaded from tools.json and individual json files)
    tools_json = pathlib.Path('tools.json').read_text(encoding='utf-8')
    cfg = json.loads(tools_json)
    slugs = [t.get('slug') for t in cfg.get('tools', [])]
    assert 'ai-solution' in slugs, 'ai-solution not registered in tools.json after build'
