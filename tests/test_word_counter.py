import unittest
import json
from pathlib import Path

class TestWordCounter(unittest.TestCase):
    def setUp(self):
        self.root = Path(__file__).resolve().parent.parent
        self.tools_path = self.root / "tools.json"
        self.html_path = self.root / "tools" / "word-counter.html"
        self.after_path = self.root / "tools" / "word-counter.after.html"

    def test_tools_json_entry(self):
        data = json.loads(self.tools_path.read_text(encoding="utf-8"))
        slugs = [t["slug"] for t in data.get("tools", [])]
        self.assertIn("word-counter", slugs)
        tool = next(t for t in data["tools"] if t["slug"] == "word-counter")
        self.assertEqual(tool["category"], "글쓰기")
        self.assertTrue(tool["title"])
        self.assertTrue(tool["desc"])

    def test_html_fragment(self):
        self.assertTrue(self.html_path.exists())
        content = self.html_path.read_text(encoding="utf-8")
        self.assertNotIn("<html", content.lower())
        self.assertNotIn("<body", content.lower())
        self.assertIn("wc-input", content)
        self.assertIn("wc-words", content)

    def test_after_html(self):
        self.assertTrue(self.after_path.exists())
        content = self.after_path.read_text(encoding="utf-8")
        self.assertIn("자주 묻는 질문", content)

if __name__ == "__main__":
    unittest.main()
