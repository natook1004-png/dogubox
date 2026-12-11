import json
import unittest
from pathlib import Path

class TestCDInterestTool(unittest.TestCase):
    def test_cd_interest_tool_registered(self):
        root = Path(__file__).parent.parent
        cfg = json.loads((root / "tools.json").read_text(encoding="utf-8"))
        slugs = [t["slug"] for t in cfg["tools"]]
        self.assertIn("cd-interest", slugs)
        
        tool_file = root / "tools" / "cd-interest.html"
        self.assertTrue(tool_file.exists())
        content = tool_file.read_text(encoding="utf-8")
        self.assertIn('id="cx-cd"', content)
        self.assertIn('CD 예금 금리 비교', content)

if __name__ == "__main__":
    unittest.main()
