import json
import pathlib

def test_tip_calculator_registered():
    root = pathlib.Path(__file__).parent.parent
    tools_cfg = json.loads((root / "tools.json").read_text(encoding="utf-8"))
    slugs = [t["slug"] for t in tools_cfg["tools"]]
    assert "tip-calculator" in slugs

def test_tip_calculator_file_exists():
    root = pathlib.Path(__file__).parent.parent
    tool_file = root / "tools" / "tip-calculator.html"
    assert tool_file.exists()
    content = tool_file.read_text(encoding="utf-8")
    assert "cx-tp" in content
