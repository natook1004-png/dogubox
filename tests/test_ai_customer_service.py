import subprocess, sys, pathlib, json

def test_build_contains_ai_customer_service():
    # Ensure build.py runs without error
    result = subprocess.run([sys.executable, 'build.py'], cwd=pathlib.Path('.'), capture_output=True, text=True)
    assert result.returncode == 0, f'build.py failed: {result.stderr}'
    # Check that the generated HTML for the new tool exists in dist (if applicable)
    dist_path = pathlib.Path('dist') / 'ai-customer-service.html'
    assert dist_path.exists(), 'Generated ai-customer-service.html not found in dist/'

def test_tool_page_loads():
    # Simple sanity check: the tool HTML contains the expected element IDs
    html_path = pathlib.Path('tools') / 'ai-customer-service.html'
    content = html_path.read_text(encoding='utf-8')
    assert 'id="acs-q"' in content
    assert 'id="acs-submit"' in content
    assert 'id="acs-a"' in content
