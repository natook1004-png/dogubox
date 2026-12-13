import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

class TestTaxLifeQna(unittest.TestCase):
    def test_tools_json_entry(self):
        data = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        tool = next((t for t in data.get('tools', []) if t.get('slug') == 'tax-life-qna'), None)
        self.assertIsNotNone(tool, "tax-life-qna 도구가 tools.json에 등록되어 있어야 합니다.")
        self.assertEqual(tool.get('category'), '문서')
        self.assertIn('생활·세무', tool.get('title', ''))

    def test_html_files_exist(self):
        tool_html = ROOT / 'tools' / 'tax-life-qna.html'
        after_html = ROOT / 'tools' / 'tax-life-qna.after.html'
        self.assertTrue(tool_html.exists(), "tools/tax-life-qna.html 파일이 존재해야 합니다.")
        self.assertTrue(after_html.exists(), "tools/tax-life-qna.after.html 파일이 존재해야 합니다.")

        content = tool_html.read_text(encoding='utf-8')
        self.assertIn('DEFAULT_POSTS', content)
        self.assertIn('qna-kw', content)
        self.assertIn('localStorage', content)

if __name__ == '__main__':
    unittest.main()
