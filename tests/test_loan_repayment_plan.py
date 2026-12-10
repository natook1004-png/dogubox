import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

class TestLoanRepaymentPlan(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in tools_cfg['tools']]
        self.assertIn('loan-repayment-plan', slugs)

    def test_template_exists(self):
        html_file = ROOT / 'tools' / 'loan-repayment-plan.html'
        self.assertTrue(html_file.exists())
        content = html_file.read_text(encoding='utf-8')
        self.assertIn('cx-lrp', content)
        self.assertIn('window.print', content)

if __name__ == '__main__':
    unittest.main()
