import unittest
import pathlib
import json

class TestCsvExport(unittest.TestCase):
    def test_csv_export_json_exists(self):
        p = pathlib.Path(__file__).parent.parent / "tools" / "csv-export.json"
        self.assertTrue(p.exists(), "csv-export.json should exist")
        data = json.loads(p.read_text(encoding="utf-8"))
        self.assertEqual(data.get("slug"), "csv-export")

    def test_csv_export_html_exists(self):
        p = pathlib.Path(__file__).parent.parent / "tools" / "csv-export.html"
        self.assertTrue(p.exists(), "csv-export.html should exist")

if __name__ == "__main__":
    unittest.main()
