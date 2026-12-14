import subprocess, json, pathlib, sys

def test_build_inventory():
    # Ensure build succeeds and inventory tool is included in output
    result = subprocess.run([sys.executable, 'build.py'], cwd=pathlib.Path(__file__).parent.parent, capture_output=True, text=True)
    assert result.returncode == 0, f'Build failed: {result.stderr}'
    dist_html = pathlib.Path('dist/inventory.html').read_text(encoding='utf-8')
    assert 'AI 기반 물품 재고 관리' in dist_html
    assert '품목명' in dist_html
