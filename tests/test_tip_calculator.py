import json
import pathlib

def test_tip_calculator_in_tools_json():
    root = pathlib.Path(__file__).parent.parent
    data = json.loads((root / "tools.json").read_text(encoding="utf-8"))
    slugs = [t["slug"] for t in data["tools"]]
    assert "tip-calculator" in slugs

def test_tip_calculator_html_exists():
    root = pathlib.Path(__file__).parent.parent
    html_file = root / "tools" / "tip-calculator.html"
    assert html_file.exists()
