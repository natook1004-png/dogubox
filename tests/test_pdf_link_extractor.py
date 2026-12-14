import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

def test_pdf_link_extractor_metadata():
    meta_path = ROOT / "tools" / "pdf-link-extractor.json"
    assert meta_path.exists(), "pdf-link-extractor.json file must exist"
    data = json.loads(meta_path.read_text(encoding="utf-8"))
    assert data["slug"] == "pdf-link-extractor"
    assert data["category"] == "PDF"
    assert "title" in data
    assert "desc" in data

def test_pdf_link_extractor_html():
    html_path = ROOT / "tools" / "pdf-link-extractor.html"
    assert html_path.exists(), "pdf-link-extractor.html file must exist"
    content = html_path.read_text(encoding="utf-8")
    assert "cx-pdf-link" in content
    assert "<script>" in content
