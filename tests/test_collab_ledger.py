import unittest
import json
import pathlib

class TestCollabLedger(unittest.TestCase):
    def setUp(self):
        self.root = pathlib.Path(__file__).parent.parent
        self.tools_cfg = json.loads((self.root / 'tools.json').read_text(encoding='utf-8'))

    def test_tool_registered(self):
        slugs = [t['slug'] for t in self.tools_cfg['tools']]
        self.assertIn('collab-ledger', slugs, 'collab-ledger should be registered in tools.json')

    def test_tool_files_exist(self):
        tool_file = self.root / 'tools' / 'collab-ledger.html'
        after_file = self.root / 'tools' / 'collab-ledger.after.html'
        self.assertTrue(tool_file.exists(), 'tools/collab-ledger.html must exist')
        self.assertTrue(after_file.exists(), 'tools/collab-ledger.after.html must exist')

    def test_tool_content_logic(self):
        html = (self.root / 'tools' / 'collab-ledger.html').read_text(encoding='utf-8')
        self.assertIn('dgbx_collab_ledger', html, 'Storage key must be present')
        self.assertIn('MAX_ITEMS = 20', html, 'Max items limit of 20 must be present')
        self.assertIn('clDeleteRecord', html, 'Record deletion logic must be present')
        self.assertIn('merge', html, 'merge tag must be supported')
        self.assertIn('review', html, 'review tag must be supported')

if __name__ == '__main__':
    unittest.main()
