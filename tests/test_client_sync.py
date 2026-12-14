import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent

class TestClientSync(unittest.TestCase):
    def test_json_meta(self):
        meta_file = ROOT / 'tools' / 'client-sync.json'
        self.assertTrue(meta_file.exists(), 'client-sync.json must exist')
        data = json.loads(meta_file.read_text(encoding='utf-8'))
        required_keys = ['slug', 'title', 'short', 'icon', 'category', 'desc', 'lead', 'card', 'added']
        for k in required_keys:
            self.assertIn(k, data, f'Key {k} missing in metadata')
        self.assertEqual(data['slug'], 'client-sync')
        self.assertEqual(data['category'], '문서')

    def test_html_fragment(self):
        html_file = ROOT / 'tools' / 'client-sync.html'
        self.assertTrue(html_file.exists(), 'client-sync.html must exist')
        content = html_file.read_text(encoding='utf-8')
        self.assertNotIn('<html', content.lower())
        self.assertNotIn('<body', content.lower())
        self.assertIn('dogubox_clients', content)

    def test_biz_no_validator_logic(self):
        def validate_biz_no(num_str):
            clean = ''.join(c for c in num_str if c.isdigit())
            if len(clean) != 10:
                return False
            multipliers = [1, 3, 7, 1, 3, 7, 1, 3, 5]
            total = 0
            for i in range(9):
                total += int(clean[i]) * multipliers[i]
            total += (int(clean[8]) * 5) // 10
            chk = (10 - (total % 10)) % 10
            return chk == int(clean[9])

        self.assertTrue(validate_biz_no('120-81-47521'))
        self.assertFalse(validate_biz_no('120-81-47522'))

if __name__ == '__main__':
    unittest.main()
