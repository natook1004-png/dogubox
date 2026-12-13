import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).parent.parent

class TestKeywordExtractor(unittest.TestCase):
    def test_tools_json_entry(self):
        cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        tools = cfg.get('tools', [])
        extractor = next((t for t in tools if t['slug'] == 'keyword-extractor'), None)
        self.assertIsNotNone(extractor, 'keyword-extractor 도구가 tools.json에 등록되어 있어야 합니다.')
        self.assertEqual(extractor['category'], '글쓰기')
        self.assertTrue(len(extractor['desc']) > 10)

    def test_html_and_after_exist(self):
        html_file = ROOT / 'tools' / 'keyword-extractor.html'
        after_file = ROOT / 'tools' / 'keyword-extractor.after.html'
        self.assertTrue(html_file.exists(), 'tools/keyword-extractor.html 파일이 존재해야 합니다.')
        self.assertTrue(after_file.exists(), 'tools/keyword-extractor.after.html 파일이 존재해야 합니다.')

        content = html_file.read_text(encoding='utf-8')
        self.assertIn('ke-input', content)
        self.assertIn('analyzeText', content)
        self.assertIn('recommendTools', content)

if __name__ == '__main__':
    unittest.main()
