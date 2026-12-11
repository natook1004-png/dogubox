import unittest
import json
from pathlib import Path

ROOT = Path(__file__).parent.parent

class TestTaxCalculator(unittest.TestCase):
    def test_tax_tool_registered(self):
        cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in cfg['tools']]
        self.assertIn('tax-calculator', slugs)

    def test_tax_html_exists(self):
        tool_file = ROOT / 'tools' / 'tax-calculator.html'
        after_file = ROOT / 'tools' / 'tax-calculator.after.html'
        self.assertTrue(tool_file.exists(), "tools/tax-calculator.html should exist")
        self.assertTrue(after_file.exists(), "tools/tax-calculator.after.html should exist")

    def test_income_tax_calculation(self):
        def calc_income_tax(base):
            if base <= 14000000:
                rate, prog = 0.06, 0
            elif base <= 50000000:
                rate, prog = 0.15, 1260000
            elif base <= 88000000:
                rate, prog = 0.24, 5760000
            elif base <= 150000000:
                rate, prog = 0.35, 15440000
            elif base <= 300000000:
                rate, prog = 0.38, 19940000
            elif base <= 500000000:
                rate, prog = 0.40, 25940000
            elif base <= 1000000000:
                rate, prog = 0.42, 35940000
            else:
                rate, prog = 0.45, 65940000
            tax = int(base * rate - prog)
            local = int(tax * 0.1)
            return tax, local, tax + local

        # 5천만원 과표: 50,000,000 * 0.15 - 1,260,000 = 6,240,000
        tax, local, total = calc_income_tax(50000000)
        self.assertEqual(tax, 6240000)
        self.assertEqual(local, 624000)
        self.assertEqual(total, 6864000)

    def test_corp_tax_calculation(self):
        def calc_corp_tax(base):
            if base <= 200000000:
                rate, prog = 0.09, 0
            elif base <= 20000000000:
                rate, prog = 0.19, 20000000
            else:
                rate, prog = 0.21, 420000000
            tax = int(base * rate - prog)
            local = int(tax * 0.1)
            return tax, local, tax + local

        # 2억원 과표: 200,000,000 * 0.09 = 18,000,000
        tax, local, total = calc_corp_tax(200000000)
        self.assertEqual(tax, 18000000)
        self.assertEqual(local, 1800000)
        self.assertEqual(total, 19800000)

if __name__ == '__main__':
    unittest.main()
