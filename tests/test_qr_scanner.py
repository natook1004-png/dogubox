import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).parent.parent

class TestQrScanner(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_path = ROOT / 'tools.json'
        self.assertTrue(tools_path.exists(), 'tools.json 파일이 존재해야 합니다.')
        data = json.loads(tools_path.read_text(encoding='utf-8'))
        tools = data.get('tools', [])
        qr = next((t for t in tools if t.get('slug') == 'qr-scanner'), None)
        self.assertIsNotNone(qr, 'tools.json에 qr-scanner 도구가 정의되어 있어야 합니다.')
        self.assertEqual(qr['category'], '변환')
        self.assertIn('QR', qr['title'])

    def test_html_fragment_format(self):
        html_path = ROOT / 'tools' / 'qr-scanner.html'
        self.assertTrue(html_path.exists(), 'tools/qr-scanner.html 파일이 존재해야 합니다.')
        content = html_path.read_text(encoding='utf-8')
        self.assertNotIn('<html', content.lower())
        self.assertNotIn('<head', content.lower())
        self.assertNotIn('<body', content.lower())
        self.assertIn('BarcodeDetector', content)
        self.assertIn('qr-result-box', content)

    def test_after_html_exists(self):
        after_path = ROOT / 'tools' / 'qr-scanner.after.html'
        self.assertTrue(after_path.exists(), 'tools/qr-scanner.after.html 파일이 존재해야 합니다.')
        content = after_path.read_text(encoding='utf-8')
        self.assertIn('QR 코드 스캐너', content)
        self.assertIn('id="faq"', content)

if __name__ == '__main__':
    unittest.main()
