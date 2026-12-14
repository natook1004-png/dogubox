import unittest
import json
import pathlib
import re

class TestEmailNotifier(unittest.TestCase):
    def setUp(self):
        self.root = pathlib.Path(__file__).parent.parent

    def test_meta_json_validity(self):
        meta_file = self.root / 'tools' / 'email-notifier.json'
        self.assertTrue(meta_file.exists(), "email-notifier.json이 존재해야 합니다.")
        data = json.loads(meta_file.read_text(encoding='utf-8'))
        req_keys = ['slug', 'title', 'short', 'icon', 'category', 'desc', 'lead', 'card', 'added']
        for k in req_keys:
            self.assertIn(k, data, f"{k} 속성이 메타에 존재해야 합니다.")
        self.assertEqual(data['slug'], 'email-notifier')
        self.assertEqual(data['category'], '문서')

    def test_tool_html_exists_and_safe(self):
        html_file = self.root / 'tools' / 'email-notifier.html'
        self.assertTrue(html_file.exists(), "email-notifier.html이 존재해야 합니다.")
        content = html_file.read_text(encoding='utf-8')
        self.assertNotIn('<html', content.lower())
        self.assertNotIn('<body', content.lower())
        self.assertIn('SMTP', content)
        self.assertIn('evTemplates', content)
        self.assertIn('btn-test-send', content)

    def test_template_substitution(self):
        template_subject = "[경고] {{client}} 미수금 {{amount}}원 연체 알림"
        vars_map = {"client": "(주)테스트", "amount": "1,000,000"}
        res = template_subject
        for k, v in vars_map.items():
            res = res.replace(f"{{{{{k}}}}}", v)
        self.assertEqual(res, "[경고] (주)테스트 미수금 1,000,000원 연체 알림")

if __name__ == '__main__':
    unittest.main()
