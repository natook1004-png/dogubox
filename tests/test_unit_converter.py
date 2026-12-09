import unittest
import json
import pathlib

class TestUnitConverter(unittest.TestCase):
    def setUp(self):
        self.root = pathlib.Path(__file__).parent.parent
        self.tools_json_path = self.root / 'tools.json'
        self.html_path = self.root / 'tools' / 'unit-converter.html'

    def test_tools_json_contains_unit_converter(self):
        self.assertTrue(self.tools_json_path.exists())
        data = json.loads(self.tools_json_path.read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in data.get('tools', [])]
        self.assertIn('unit-converter', slugs)

    def test_unit_converter_html_exists(self):
        self.assertTrue(self.html_path.exists())
        content = self.html_path.read_text(encoding='utf-8')
        self.assertIn('cx-uc', content)
        self.assertIn('uc-cat', content)

if __name__ == '__main__':
    unittest.main()