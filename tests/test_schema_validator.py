import unittest
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

class TestSchemaValidator(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_data = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in tools_data['tools']]
        self.assertIn('schema-validator', slugs, "schema-validator 도구가 tools.json에 등록되어 있어야 합니다.")
        entry = next(t for t in tools_data['tools'] if t['slug'] == 'schema-validator')
        self.assertEqual(entry['category'], '변환')
        self.assertIn('스키마', entry['title'])

    def test_tool_html_exists_and_valid(self):
        tool_html = ROOT / 'tools' / 'schema-validator.html'
        self.assertTrue(tool_html.exists(), "tools/schema-validator.html 파일이 존재해야 합니다.")
        content = tool_html.read_text(encoding='utf-8')
        self.assertIn('DB 스키마 변경 사전 검증 마법사', content)
        self.assertIn('NOT NULL', content)
        self.assertIn('svRunPreflight', content)
        self.assertIn('svLoadPreset', content)
        self.assertNotIn('<html>', content)
        self.assertNotIn('<body>', content)

if __name__ == '__main__':
    unittest.main()
