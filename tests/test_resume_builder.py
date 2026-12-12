import json
from pathlib import Path

def test_resume_builder_registered():
    cfg = json.loads(Path("tools.json").read_text(encoding="utf-8"))
    slugs = [t["slug"] for t in cfg["tools"]]
    assert "resume-builder" in slugs, "tools.json 에 resume-builder 가 추가되어야 합니다."
    assert Path("tools/resume-builder.html").exists(), "tools/resume-builder.html 파일이 존재해야 합니다."
