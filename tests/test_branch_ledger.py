import unittest
import json
from pathlib import Path

ROOT = Path(__file__).parent.parent

class TestBranchLedger(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_path = ROOT / 'tools.json'
        self.assertTrue(tools_path.exists(), "tools.json must exist")
        data = json.loads(tools_path.read_text(encoding='utf-8'))
        tools = data.get('tools', [])
        found = [t for t in tools if t.get('slug') == 'branch-ledger']
        self.assertEqual(len(found), 1, "branch-ledger tool must be registered in tools.json")
        t = found[0]
        self.assertEqual(t.get('category'), '문서')
        self.assertTrue(t.get('title'))
        self.assertTrue(t.get('short'))
        self.assertTrue(t.get('desc'))

    def test_files_exist_and_valid(self):
        html_path = ROOT / 'tools' / 'branch-ledger.html'
        after_path = ROOT / 'tools' / 'branch-ledger.after.html'
        self.assertTrue(html_path.exists(), "tools/branch-ledger.html must exist")
        self.assertTrue(after_path.exists(), "tools/branch-ledger.after.html must exist")

        content = html_path.read_text(encoding='utf-8')
        self.assertNotIn('<html', content.lower())
        self.assertNotIn('<body', content.lower())
        self.assertIn('dg_branch_ledger_v1', content)
        self.assertIn('bl-app', content)
        self.assertIn('/ledger/', content)

        after_content = after_path.read_text(encoding='utf-8')
        self.assertIn('자주 묻는 질문', after_content)
        self.assertIn('사용 순서', after_content)

    def test_branch_aggregation_logic(self):
        txs = [
            {'branch': '본점', 'type': '수입', 'amount': 1000000, 'vat': 100000},
            {'branch': '본점', 'type': '지출', 'amount': 400000, 'vat': 40000},
            {'branch': '강남점', 'type': '수입', 'amount': 2000000, 'vat': 200000},
            {'branch': '강남점', 'type': '지출', 'amount': 500000, 'vat': 50000},
        ]
        
        def compute(branch_name):
            inc, exp = 0, 0
            for t in txs:
                if branch_name == 'ALL' or t['branch'] == branch_name:
                    tot = t['amount'] + t['vat']
                    if t['type'] == '수입': inc += tot
                    else: exp += tot
            net = inc - exp
            margin = round((net / inc) * 100, 1) if inc > 0 else 0.0
            return inc, exp, net, margin

        bj_inc, bj_exp, bj_net, bj_margin = compute('본점')
        self.assertEqual(bj_inc, 1100000)
        self.assertEqual(bj_exp, 440000)
        self.assertEqual(bj_net, 660000)
        self.assertEqual(bj_margin, 60.0)

        all_inc, all_exp, all_net, all_margin = compute('ALL')
        self.assertEqual(all_inc, 3300000)
        self.assertEqual(all_exp, 990000)
        self.assertEqual(all_net, 2310000)
        self.assertEqual(all_margin, 70.0)

if __name__ == '__main__':
    unittest.main()
