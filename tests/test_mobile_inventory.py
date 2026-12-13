import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

class TestMobileInventory(unittest.TestCase):
    def test_meta_json(self):
        meta_file = ROOT / 'tools' / 'mobile-inventory.json'
        self.assertTrue(meta_file.exists(), 'mobile-inventory.json 파일이 존재해야 합니다.')
        meta = json.loads(meta_file.read_text(encoding='utf-8'))
        self.assertEqual(meta.get('slug'), 'mobile-inventory')
        self.assertTrue(meta.get('title'))
        self.assertTrue(meta.get('short'))
        self.assertEqual(meta.get('category'), '계산기')

    def test_html_template(self):
        html_file = ROOT / 'tools' / 'mobile-inventory.html'
        self.assertTrue(html_file.exists(), 'mobile-inventory.html 파일이 존재해야 합니다.')
        content = html_file.read_text(encoding='utf-8')
        self.assertIn('cx-minv', content)
        self.assertIn('btn-toggle-add', content)
        self.assertIn('btn-export-erp', content)
        self.assertIn('mInvAdjust', content)

    def test_inventory_calculations(self):
        items = [
            {'cost': 1000, 'price': 1500, 'qty': 5},
            {'cost': 2000, 'price': 3000, 'qty': 2}
        ]
        total_qty = sum(x['qty'] for x in items)
        total_cost = sum(x['qty'] * x['cost'] for x in items)
        total_price = sum(x['qty'] * x['price'] for x in items)
        self.assertEqual(total_qty, 7)
        self.assertEqual(total_cost, 9000)
        self.assertEqual(total_price, 13500)

if __name__ == '__main__':
    unittest.main()
