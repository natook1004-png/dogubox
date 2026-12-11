import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

def test_grade_calculator_registered():
    tools_json = json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))
    slugs = [t["slug"] for t in tools_json["tools"]]
    assert "grade-calculator" in slugs, "grade-calculator must be registered in tools.json"

def test_grade_calculator_html_structure():
    html_path = ROOT / "tools" / "grade-calculator.html"
    assert html_path.exists(), "tools/grade-calculator.html must exist"
    content = html_path.read_text(encoding="utf-8")
    assert "cx-grade" in content
    assert "g-scale45" in content
    assert "grade-tbody" in content
