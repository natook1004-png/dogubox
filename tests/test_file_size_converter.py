import json
import pathlib
import subprocess

def test_file_size_converter_in_tools_json():
    root = pathlib.Path(__file__).parent.parent
    cfg = json.loads((root / 'tools.json').read_text(encoding='utf-8'))
    slugs = [t['slug'] for t in cfg['tools']]
    assert 'file-size-converter' in slugs

def test_file_size_converter_files_exist():
    root = pathlib.Path(__file__).parent.parent
    assert (root / 'tools' / 'file-size-converter.html').exists()
    assert (root / 'tools' / 'file-size-converter.after.html').exists()

def test_build_script_generates_file_size_converter():
    root = pathlib.Path(__file__).parent.parent
    res = subprocess.run(['python3', 'build.py'], cwd=root, capture_output=True, text=True)
    assert res.returncode == 0
    assert (root / 'dist' / 'file-size-converter' / 'index.html').exists()
