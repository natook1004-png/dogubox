import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).parent.parent

class TestPartnerSync(unittest.TestCase):
    def test_meta_json(self):
        meta_file = ROOT / 'tools' / 'partner-sync.json'
        self.assertTrue(meta_file.exists(), 'partner-sync.json 파일이 존재해야 합니다.')
        meta = json.loads(meta_file.read_text(encoding='utf-8'))
        for field in ['slug', 'title', 'short', 'icon', 'category', 'desc', 'lead', 'card', 'added']:
            self.assertIn(field, meta, f'{field} 필드가 누락되었습니다.')
        self.assertEqual(meta['slug'], 'partner-sync')
        self.assertEqual(meta['category'], '문서')

    def test_html_fragment(self):
        html_file = ROOT / 'tools' / 'partner-sync.html'
        self.assertTrue(html_file.exists(), 'partner-sync.html 파일이 존재해야 합니다.')
        content = html_file.read_text(encoding='utf-8')
        self.assertNotIn('<html>', content)
        self.assertNotIn('<body>', content)
        self.assertIn('dogubox_partners_v1', content)
        self.assertIn('BroadcastChannel', content)
        self.assertIn('/transaction-statement/', content)
        self.assertIn('/quotation/', content)

    def test_build_integration(self):
        build_file = ROOT / 'build.py'
        content = build_file.read_text(encoding='utf-8')
        self.assertIn("'partner-sync'", content, 'build.py의 FORM_CORE 목록에 partner-sync가 포함되어야 합니다.')

if __name__ == '__main__':
    unittest.main()
