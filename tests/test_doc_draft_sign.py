import unittest
import json
from pathlib import Path

ROOT = Path(__file__).parent.parent

class TestDocDraftSign(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_json = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in tools_json.get('tools', [])]
        self.assertIn('doc-draft-sign', slugs, "doc-draft-sign must be registered in tools.json")

    def test_html_file_exists_and_valid(self):
        tool_file = ROOT / 'tools' / 'doc-draft-sign.html'
        self.assertTrue(tool_file.exists(), "tools/doc-draft-sign.html should exist")
        content = tool_file.read_text(encoding='utf-8')
        self.assertLess(len(content.encode('utf-8')), 90000, "doc-draft-sign.html should be under 90KB")
        self.assertIn('dds-pad', content, "Canvas signature pad should be present")
        self.assertIn('dds-stamp-circle', content, "Stamp generator preview should be present")
        self.assertIn('DRAFT_KEY', content, "Draft key for localStorage should be present")
        self.assertIn('window.print', content, "Print function should be bound")

    def test_build_integration(self):
        build_py = (ROOT / 'build.py').read_text(encoding='utf-8')
        self.assertIn("'doc-draft-sign'", build_py, "doc-draft-sign must be in FORM_CORE")

if __name__ == '__main__':
    unittest.main()
