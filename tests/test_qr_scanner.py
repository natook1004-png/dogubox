import json
from pathlib import Path

def test_qr_scanner_tool_file_exists():
    root = Path(__file__).parent.parent
    tool_file = root / "tools" / "qr-scanner.html"
    assert tool_file.exists(), "tools/qr-scanner.html 파일이 존재해야 합니다."
    content = tool_file.read_text(encoding="utf-8")
    assert 'id="cx-qr"' in content
    assert 'id="qr-file"' in content

def test_qr_scanner_registered_in_tools_json():
    root = Path(__file__).parent.parent
    cfg = json.loads((root / "tools.json").read_text(encoding="utf-8"))
    slugs = [t["slug"] for t in cfg["tools"]]
    assert "qr-scanner" in slugs, "tools.json 에 qr-scanner 도구가 등록되어야 합니다."
