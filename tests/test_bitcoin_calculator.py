import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

class TestBitcoinCalculator(unittest.TestCase):
    def test_tools_json_has_bitcoin_calculator(self):
        tools_data = json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))
        tools = tools_data.get("tools", [])
        slugs = [t["slug"] for t in tools]
        self.assertIn("bitcoin-calculator", slugs)
        btc_tool = next(t for t in tools if t["slug"] == "bitcoin-calculator")
        self.assertEqual(btc_tool["category"], "계산기")

    def test_bitcoin_calculator_html_exists(self):
        html_path = ROOT / "tools" / "bitcoin-calculator.html"
        self.assertTrue(html_path.exists())
        content = html_path.read_text(encoding="utf-8")
        self.assertIn("btc-qty", content)
        self.assertIn("btc-price", content)

if __name__ == "__main__":
    unittest.main()
